import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { db, firebaseConfig, storage } from './client';
import { handleFirestoreError, OperationType, sanitizeId, truncateString } from './errors';
import { MediaAsset } from '@/lib/types';
import { INITIAL_MEDIA_ASSETS } from '@/lib/db/seed-data';
import { STANDARD_ROOM_MEDIA } from '@/lib/media/standard-room-media';
import { LUXURY_ROOM_MEDIA } from '@/lib/media/luxury-room-media';
import { MCCARTHY_BEACH_MEDIA } from '@/lib/media/mccarthy-beach-media';
import { ABRAKA_TURF_MEDIA } from '@/lib/media/abraka-turf-media';

export interface FirebaseStorageStatus {
  available: boolean;
  bucket: string;
  message: string;
}

export function toBlueprintMediaDoc(asset: MediaAsset): Record<string, unknown> {
  return {
    id: sanitizeId(asset.id),
    title: truncateString(asset.title || 'Charlees Hotel Media', 255),
    alt_text: truncateString(asset.alt_text || asset.title || 'Charlees Hotel & Suites', 500),
    media_type: asset.media_type === 'video' ? 'video' : 'image',
    section_key: asset.section_key,
    category_slug: asset.category_slug ?? null,
    storage_path: truncateString(asset.storage_path || asset.public_url, 500),
    public_url: truncateString(asset.public_url, 1000),
    ...(asset.poster_url ? { poster_url: truncateString(asset.poster_url, 1000) } : {}),
    ...(asset.object_position ? { object_position: asset.object_position } : {}),
    drive_file_id: asset.drive_file_id ?? null,
    sort_order: Number.isFinite(asset.sort_order) ? asset.sort_order : 0,
    is_published: Boolean(asset.is_published),
    uploaded_by_staff_id: asset.uploaded_by_staff_id ?? null,
    created_at: asset.created_at || new Date().toISOString(),
  };
}

export async function checkFirebaseStorageBucketStatus(): Promise<FirebaseStorageStatus> {
  const bucket = firebaseConfig.storageBucket;
  try {
    const res = await fetch(
      `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o?maxResults=1&key=${encodeURIComponent(firebaseConfig.apiKey)}`
    );
    if (res.status === 404) {
      return {
        available: false,
        bucket,
        message: `Firebase Storage bucket (${bucket}) is not enabled yet. Open Firebase Console -> Storage -> Get started to activate it, then publish storage.rules.`,
      };
    }
    return {
      available: res.ok || res.status === 401 || res.status === 403,
      bucket,
      message: res.ok
        ? `Firebase Storage bucket (${bucket}) is active.`
        : `Firebase Storage bucket (${bucket}) responded with status ${res.status}.`,
    };
  } catch {
    return {
      available: false,
      bucket,
      message: `Unable to verify Firebase Storage bucket (${bucket}). Check network connectivity.`,
    };
  }
}

export async function fetchPublishedMediaFromFirestore(): Promise<MediaAsset[] | null> {
  const path = 'media_assets';
  try {
    const q = query(collection(db, path), where('is_published', '==', true));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const rows = snapshot.docs.map((d) => d.data() as MediaAsset);
    return rows.sort((a, b) => a.sort_order - b.sort_order);
  } catch (error) {
    console.warn('Published Firestore media query fell back to app catalog:', error);
    return null;
  }
}

export async function fetchAllMediaForAdminFromFirestore(): Promise<MediaAsset[]> {
  const path = 'media_assets';
  try {
    const snapshot = await getDocs(collection(db, path));
    const rows = snapshot.docs.map((d) => d.data() as MediaAsset);
    return rows.sort((a, b) => a.sort_order - b.sort_order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function uploadMediaToFirebaseStorage(
  file: File,
  sectionKey: MediaAsset['section_key'],
  title: string,
  altText?: string,
  staffId?: string | null,
  onProgress?: (pct: number) => void
): Promise<MediaAsset> {
  const safeName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const storagePath = `media/${sectionKey}/${Date.now()}-${safeName}`;
  const storageRef = ref(storage, storagePath);

  const uploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type || undefined,
  });

  await new Promise<void>((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snap) => {
        if (onProgress && snap.totalBytes > 0) {
          onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('storage/unknown') || msg.includes('404') || msg.includes('not found')) {
          reject(
            new Error(
              `Firebase Storage bucket (${firebaseConfig.storageBucket}) is not activated in Firebase Console yet. Enable Storage -> Get started in your Firebase Console first.`
            )
          );
          return;
        }
        reject(err);
      },
      () => resolve()
    );
  });

  const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
  const mediaId = sanitizeId(`media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const mediaAsset: MediaAsset = {
    id: mediaId,
    title: truncateString(title || file.name, 255),
    alt_text: truncateString(altText || title || file.name, 500),
    media_type: file.type.startsWith('video/') ? 'video' : 'image',
    section_key: sectionKey,
    category_slug: sectionKey.startsWith('room_') ? `${sectionKey.replace('room_', '')}-room` : null,
    storage_path: storagePath,
    public_url: downloadUrl,
    drive_file_id: null,
    sort_order: Date.now() % 10000,
    is_published: true,
    uploaded_by_staff_id: staffId ?? null,
    created_at: new Date().toISOString(),
  };

  const docPath = `media_assets/${mediaId}`;
  try {
    await setDoc(doc(db, 'media_assets', mediaId), toBlueprintMediaDoc(mediaAsset));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  return mediaAsset;
}

export async function updateMediaAssetInFirestore(
  mediaId: string,
  updates: Partial<Pick<MediaAsset, 'title' | 'alt_text' | 'section_key' | 'category_slug' | 'sort_order' | 'is_published' | 'public_url' | 'storage_path' | 'poster_url'>>
): Promise<void> {
  const path = `media_assets/${mediaId}`;
  try {
    const cleanUpdates: Record<string, unknown> = {};
    if (updates.title !== undefined) cleanUpdates.title = truncateString(updates.title, 255);
    if (updates.alt_text !== undefined) cleanUpdates.alt_text = truncateString(updates.alt_text, 500);
    if (updates.section_key !== undefined) cleanUpdates.section_key = updates.section_key;
    if (updates.category_slug !== undefined) cleanUpdates.category_slug = updates.category_slug;
    if (updates.sort_order !== undefined) cleanUpdates.sort_order = updates.sort_order;
    if (updates.is_published !== undefined) cleanUpdates.is_published = updates.is_published;
    if (updates.public_url !== undefined) cleanUpdates.public_url = truncateString(updates.public_url, 1000);
    if (updates.storage_path !== undefined) cleanUpdates.storage_path = truncateString(updates.storage_path, 500);
    if (updates.poster_url !== undefined) cleanUpdates.poster_url = truncateString(updates.poster_url, 1000);
    await updateDoc(doc(db, 'media_assets', mediaId), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedOrSyncMediaToFirestore(assets: MediaAsset[] = INITIAL_MEDIA_ASSETS): Promise<number> {
  let count = 0;
  for (const asset of assets) {
    const id = sanitizeId(asset.id);
    try {
      await setDoc(doc(db, 'media_assets', id), toBlueprintMediaDoc(asset), { merge: true });
      count++;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `media_assets/${id}`);
    }
  }
  return count;
}

export async function migrateStandardRoomToFirebaseStorage(
  onStatus?: (msg: string) => void
): Promise<{ uploaded: number; assets: MediaAsset[] }> {
  const status = await checkFirebaseStorageBucketStatus();
  if (!status.available) {
    throw new Error(status.message);
  }

  const migrated: MediaAsset[] = [];
  for (let i = 0; i < STANDARD_ROOM_MEDIA.length; i++) {
    const item = STANDARD_ROOM_MEDIA[i];
    onStatus?.(`Uploading ${i + 1}/${STANDARD_ROOM_MEDIA.length}: ${item.title}...`);

    const resp = await fetch(item.public_url);
    if (!resp.ok) {
      throw new Error(`Could not fetch local asset ${item.public_url}`);
    }
    const blob = await resp.blob();
    const filename = item.public_url.split('/').pop() || `${item.id}.${item.media_type === 'video' ? 'mp4' : 'webp'}`;
    const storagePath = `media/rooms/standard/edited/${filename}`;
    const storageRef = ref(storage, storagePath);
    const task = uploadBytesResumable(storageRef, blob, {
      contentType: item.media_type === 'video' ? 'video/mp4' : 'image/webp',
    });
    await task;
    const downloadUrl = await getDownloadURL(storageRef);

    let posterDownloadUrl = item.poster_url;
    if (item.poster_url && item.poster_url.startsWith('/')) {
      const pResp = await fetch(item.poster_url);
      if (pResp.ok) {
        const pBlob = await pResp.blob();
        const pRef = ref(storage, `media/rooms/standard/edited/charlees-standard-room-poster.jpg`);
        await uploadBytesResumable(pRef, pBlob, { contentType: 'image/jpeg' });
        posterDownloadUrl = await getDownloadURL(pRef);
      }
    }

    const updated: MediaAsset = {
      ...item,
      storage_path: storagePath,
      public_url: downloadUrl,
      poster_url: posterDownloadUrl,
    };

    try {
      await setDoc(doc(db, 'media_assets', updated.id), toBlueprintMediaDoc(updated));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `media_assets/${updated.id}`);
    }
    migrated.push(updated);
  }

  return { uploaded: migrated.length, assets: migrated };
}

export async function migrateLuxuryRoomToFirebaseStorage(
  onStatus?: (msg: string) => void
): Promise<{ uploaded: number; assets: MediaAsset[] }> {
  const status = await checkFirebaseStorageBucketStatus();
  if (!status.available) {
    throw new Error(status.message);
  }

  const migrated: MediaAsset[] = [];
  for (let i = 0; i < LUXURY_ROOM_MEDIA.length; i++) {
    const item = LUXURY_ROOM_MEDIA[i];
    onStatus?.(`Uploading ${i + 1}/${LUXURY_ROOM_MEDIA.length}: ${item.title}...`);

    const resp = await fetch(item.public_url);
    if (!resp.ok) {
      throw new Error(`Could not fetch local asset ${item.public_url}`);
    }
    const blob = await resp.blob();
    const filename =
      item.public_url.split('/').pop() ||
      `${item.id}.${item.media_type === 'video' ? 'mp4' : 'webp'}`;
    const storagePath = `media/rooms/luxury/${filename}`;
    const storageRef = ref(storage, storagePath);
    const task = uploadBytesResumable(storageRef, blob, {
      contentType: item.media_type === 'video' ? 'video/mp4' : 'image/webp',
    });
    await task;
    const downloadUrl = await getDownloadURL(storageRef);

    const stableId = sanitizeId(item.id);
    const docRef = doc(db, 'media_assets', stableId);
    let existingCreatedAt: string | null = null;
    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        const data = existingSnap.data() as Partial<MediaAsset>;
        if (typeof data.created_at === 'string' && data.created_at) {
          existingCreatedAt = data.created_at;
        }
      }
    } catch {
      // Proceed with upload timestamp if doc does not yet exist
    }

    const updated: MediaAsset = {
      ...item,
      id: stableId,
      section_key: 'room_luxury',
      category_slug: 'luxury-room',
      storage_path: storagePath,
      public_url: downloadUrl,
      created_at: existingCreatedAt || new Date().toISOString(),
    };

    try {
      await setDoc(docRef, toBlueprintMediaDoc(updated));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `media_assets/${stableId}`);
    }
    migrated.push(updated);
  }

  return { uploaded: migrated.length, assets: migrated };
}

export async function migrateMcCarthyBeachToFirebaseStorage(
  onStatus?: (msg: string) => void
): Promise<{ uploaded: number; assets: MediaAsset[] }> {
  const status = await checkFirebaseStorageBucketStatus();
  if (!status.available) {
    throw new Error(status.message);
  }

  const migrated: MediaAsset[] = [];
  for (let i = 0; i < MCCARTHY_BEACH_MEDIA.length; i++) {
    const item = MCCARTHY_BEACH_MEDIA[i];
    onStatus?.(`Uploading ${i + 1}/${MCCARTHY_BEACH_MEDIA.length}: ${item.title}...`);

    const resp = await fetch(item.public_url);
    if (!resp.ok) {
      throw new Error(`Could not fetch local asset ${item.public_url}`);
    }
    const blob = await resp.blob();
    const filename =
      item.public_url.split('/').pop() ||
      `${item.id}.${item.media_type === 'video' ? 'mp4' : 'webp'}`;
    const storagePath = `media/mccarthy-beach/edited/${filename}`;
    const storageRef = ref(storage, storagePath);
    const task = uploadBytesResumable(storageRef, blob, {
      contentType: item.media_type === 'video' ? 'video/mp4' : 'image/webp',
    });
    await task;
    const downloadUrl = await getDownloadURL(storageRef);

    let posterDownloadUrl = item.poster_url;
    if (item.poster_url && item.poster_url.startsWith('/')) {
      const pResp = await fetch(item.poster_url);
      if (pResp.ok) {
        const pBlob = await pResp.blob();
        const posterName = item.poster_url.split('/').pop() || `${item.id}-poster.jpg`;
        const pRef = ref(storage, `media/mccarthy-beach/edited/${posterName}`);
        await uploadBytesResumable(pRef, pBlob, { contentType: 'image/jpeg' });
        posterDownloadUrl = await getDownloadURL(pRef);
      }
    }

    const stableId = sanitizeId(item.id);
    const docRef = doc(db, 'media_assets', stableId);
    let existingCreatedAt: string | null = null;
    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        const data = existingSnap.data() as Partial<MediaAsset>;
        if (typeof data.created_at === 'string' && data.created_at) {
          existingCreatedAt = data.created_at;
        }
      }
    } catch {
      // Proceed with initial timestamp if doc does not yet exist
    }

    const updated: MediaAsset = {
      ...item,
      id: stableId,
      section_key: 'exp_mccarthy_beach',
      storage_path: storagePath,
      public_url: downloadUrl,
      ...(posterDownloadUrl ? { poster_url: posterDownloadUrl } : {}),
      created_at: existingCreatedAt || item.created_at,
    };

    try {
      await setDoc(docRef, toBlueprintMediaDoc(updated));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `media_assets/${stableId}`);
    }
    migrated.push(updated);
  }

  return { uploaded: migrated.length, assets: migrated };
}

export async function migrateAbrakaTurfToFirebaseStorage(
  onStatus?: (msg: string) => void
): Promise<{ uploaded: number; assets: MediaAsset[] }> {
  const status = await checkFirebaseStorageBucketStatus();
  if (!status.available) {
    throw new Error(status.message);
  }

  const migrated: MediaAsset[] = [];
  for (let i = 0; i < ABRAKA_TURF_MEDIA.length; i++) {
    const item = ABRAKA_TURF_MEDIA[i];
    onStatus?.(`Uploading ${i + 1}/${ABRAKA_TURF_MEDIA.length}: ${item.title}...`);

    const resp = await fetch(item.public_url);
    if (!resp.ok) {
      throw new Error(`Could not fetch local asset ${item.public_url}`);
    }
    const blob = await resp.blob();
    const filename =
      item.public_url.split('/').pop() ||
      `${item.id}.${item.media_type === 'video' ? 'mp4' : 'webp'}`;
    const storagePath = `media/abraka-turf/edited/${filename}`;
    const storageRef = ref(storage, storagePath);
    const task = uploadBytesResumable(storageRef, blob, {
      contentType: item.media_type === 'video' ? 'video/mp4' : 'image/webp',
    });
    await task;
    const downloadUrl = await getDownloadURL(storageRef);

    let posterDownloadUrl = item.poster_url;
    if (item.poster_url && item.poster_url.startsWith('/')) {
      const pResp = await fetch(item.poster_url);
      if (pResp.ok) {
        const pBlob = await pResp.blob();
        const posterName = item.poster_url.split('/').pop() || `${item.id}-poster.jpg`;
        const pRef = ref(storage, `media/abraka-turf/edited/${posterName}`);
        await uploadBytesResumable(pRef, pBlob, { contentType: 'image/jpeg' });
        posterDownloadUrl = await getDownloadURL(pRef);
      }
    }

    const stableId = sanitizeId(item.id);
    const docRef = doc(db, 'media_assets', stableId);
    let existingCreatedAt: string | null = null;
    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        const data = existingSnap.data() as Partial<MediaAsset>;
        if (typeof data.created_at === 'string' && data.created_at) {
          existingCreatedAt = data.created_at;
        }
      }
    } catch {
      // Proceed with initial timestamp if doc does not yet exist
    }

    const updated: MediaAsset = {
      ...item,
      id: stableId,
      section_key: 'exp_abraka_turf',
      storage_path: storagePath,
      public_url: downloadUrl,
      ...(posterDownloadUrl ? { poster_url: posterDownloadUrl } : {}),
      created_at: existingCreatedAt || item.created_at,
    };

    try {
      await setDoc(docRef, toBlueprintMediaDoc(updated));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `media_assets/${stableId}`);
    }
    migrated.push(updated);
  }

  return { uploaded: migrated.length, assets: migrated };
}

export async function migrateHeroVideosToFirebaseStorage(
  onStatus?: (msg: string) => void
): Promise<{ uploaded: number; assets: MediaAsset[] }> {
  const status = await checkFirebaseStorageBucketStatus();
  if (!status.available) {
    throw new Error(status.message);
  }

  const heroAssets = INITIAL_MEDIA_ASSETS.filter(
    (m) => m.section_key === 'hero' && m.media_type === 'video'
  ).sort((a, b) => a.sort_order - b.sort_order);

  const migrated: MediaAsset[] = [];
  for (let i = 0; i < heroAssets.length; i++) {
    const item = heroAssets[i];
    onStatus?.(`Uploading ${i + 1}/${heroAssets.length}: ${item.title}...`);

    const resp = await fetch(item.public_url);
    if (!resp.ok) {
      throw new Error(`Could not fetch local asset ${item.public_url}`);
    }
    const blob = await resp.blob();
    const filename = item.public_url.split('/').pop() || `${item.id}.mp4`;
    const storagePath = `media/hero/edited/${filename}`;
    const storageRef = ref(storage, storagePath);
    const task = uploadBytesResumable(storageRef, blob, {
      contentType: 'video/mp4',
    });
    await task;
    const downloadUrl = await getDownloadURL(storageRef);

    let posterDownloadUrl = item.poster_url;
    if (item.poster_url && item.poster_url.startsWith('/')) {
      const pResp = await fetch(item.poster_url);
      if (pResp.ok) {
        const pBlob = await pResp.blob();
        const posterName = item.poster_url.split('/').pop() || `${item.id}-poster.jpg`;
        const pRef = ref(storage, `media/hero/edited/${posterName}`);
        await uploadBytesResumable(pRef, pBlob, { contentType: 'image/jpeg' });
        posterDownloadUrl = await getDownloadURL(pRef);
      }
    }

    const stableId = sanitizeId(item.id);
    const docRef = doc(db, 'media_assets', stableId);
    let existingCreatedAt: string | null = null;
    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        const data = existingSnap.data() as Partial<MediaAsset>;
        if (typeof data.created_at === 'string' && data.created_at) {
          existingCreatedAt = data.created_at;
        }
      }
    } catch {
      // Proceed with initial timestamp if doc does not yet exist
    }

    const updated: MediaAsset = {
      ...item,
      id: stableId,
      section_key: 'hero',
      storage_path: storagePath,
      public_url: downloadUrl,
      ...(posterDownloadUrl ? { poster_url: posterDownloadUrl } : {}),
      created_at: existingCreatedAt || item.created_at,
    };

    try {
      await setDoc(docRef, toBlueprintMediaDoc(updated));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `media_assets/${stableId}`);
    }
    migrated.push(updated);
  }

  return { uploaded: migrated.length, assets: migrated };
}

export async function deleteMediaFromFirebase(mediaId: string, storagePath?: string): Promise<void> {
  if (storagePath && !storagePath.startsWith('/')) {
    try {
      await deleteObject(ref(storage, storagePath));
    } catch {
      // Ignore missing Storage object when cleaning up record
    }
  }
  const path = `media_assets/${mediaId}`;
  try {
    await deleteDoc(doc(db, 'media_assets', mediaId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
