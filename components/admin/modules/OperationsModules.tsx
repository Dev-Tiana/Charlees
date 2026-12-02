'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  Check,
  CloudUpload,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { HousekeepingTask, MaintenanceIssue, MediaAsset, PermissionCode, RoleSlug } from '@/lib/types';
import { roleHasPermission } from '@/lib/auth/permissions';
import { AdminSnapshotData } from '@/components/admin/admin-types';
import { useFirebase } from '@/components/firebase/FirebaseProvider';
import {
  FIREBASE_CONSOLE_FIRESTORE_URL,
  FIREBASE_CONSOLE_STORAGE_URL,
  firebaseConfig,
} from '@/lib/firebase/client';
import {
  checkFirebaseStorageBucketStatus,
  deleteMediaFromFirebase,
  FirebaseStorageStatus,
  migrateAbrakaTurfToFirebaseStorage,
  migrateHeroVideosToFirebaseStorage,
  migrateLuxuryRoomToFirebaseStorage,
  migrateMcCarthyBeachToFirebaseStorage,
  migrateStandardRoomToFirebaseStorage,
  seedOrSyncMediaToFirestore,
  toBlueprintMediaDoc,
  updateMediaAssetInFirestore,
  uploadMediaToFirebaseStorage,
} from '@/lib/firebase/media';
import { syncCatalogAndMediaToFirestore } from '@/lib/firebase/hotel-store';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';

export function HousekeepingModule({
  data,
  role,
  permissions,
  onRefresh,
}: {
  data: AdminSnapshotData;
  role: RoleSlug;
  permissions?: PermissionCode[];
  onRefresh: () => Promise<void>;
}) {
  const canManage = roleHasPermission(role, 'housekeeping:manage', permissions);
  const [roomId, setRoomId] = useState(data.rooms[0]?.id || '');
  const [taskType, setTaskType] = useState<HousekeepingTask['task_type']>('daily_refresh');
  const [notes, setNotes] = useState('');

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/admin/housekeeping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        physicalRoomId: roomId,
        taskType,
        status: 'pending',
        notes,
      }),
    });
    setNotes('');
    await onRefresh();
  };

  const handleStatusChange = async (taskId: string, status: HousekeepingTask['status']) => {
    await fetch('/api/admin/housekeeping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: taskId, status }),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {canManage ? (
        <form onSubmit={handleCreateTask} className="bg-white border border-[#E5DFD5] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#171614]">Queue Housekeeping Task</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6] font-mono"
            >
              {data.rooms.map((r) => (
                <option key={r.id} value={r.id}>Room {r.room_number}</option>
              ))}
            </select>
            <select
              value={taskType}
              onChange={(e) => setTaskType(e.target.value as HousekeepingTask['task_type'])}
              className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            >
              <option value="turnover">Turnover Clean</option>
              <option value="daily_refresh">Daily Refresh</option>
              <option value="deep_clean">Deep Clean</option>
              <option value="inspection">Inspection</option>
            </select>
            <input
              type="text"
              placeholder="Housekeeping notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            />
            <button type="submit" className="h-9 bg-[#0D0D0E] text-[#FAF9F6] text-xs font-medium hover:bg-[#24211D]">
              Add to Queue
            </button>
          </div>
        </form>
      ) : null}

      <div className="bg-white border border-[#E5DFD5] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF8F4] border-b border-[#E5DFD5] text-[#5C574F]">
            <tr>
              <th className="py-3 px-4 font-medium">Room</th>
              <th className="py-3 px-4 font-medium">Task Type</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium">Notes</th>
              <th className="py-3 px-4 font-medium">Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2EDE4]">
            {data.housekeeping.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[#6B6459]">
                  No active housekeeping tasks. Tasks are automatically queued on guest check out or added above.
                </td>
              </tr>
            ) : (
              data.housekeeping.map((task) => {
                const room = data.rooms.find((r) => r.id === task.physical_room_id);
                return (
                  <tr key={task.id} className="hover:bg-[#FAF8F4]">
                    <td className="py-3 px-4 font-mono font-medium text-[#171614]">Room {room?.room_number}</td>
                    <td className="py-3 px-4 capitalize text-[#3F3A32]">{task.task_type.replace(/_/g, ' ')}</td>
                    <td className="py-3 px-4 capitalize font-medium text-[#171614]">{task.status.replace(/_/g, ' ')}</td>
                    <td className="py-3 px-4 text-[#5C574F]">{task.notes}</td>
                    <td className="py-3 px-4">
                      {canManage ? (
                        <select
                          aria-label={`Housekeeping status for Room ${room?.room_number}`}
                          value={task.status}
                          onChange={(e) => handleStatusChange(task.id, e.target.value as HousekeepingTask['status'])}
                          className="h-8 px-2 text-xs border border-[#D8D1C5] bg-white"
                        >
                          <option value="pending">Pending</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="inspected">Inspected</option>
                        </select>
                      ) : null}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MaintenanceModule({
  data,
  role,
  permissions,
  onRefresh,
}: {
  data: AdminSnapshotData;
  role: RoleSlug;
  permissions?: PermissionCode[];
  onRefresh: () => Promise<void>;
}) {
  const canManage = roleHasPermission(role, 'maintenance:manage', permissions);
  const [physicalRoomId, setPhysicalRoomId] = useState<string>('');
  const [areaLabel, setAreaLabel] = useState('Guest Room');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<MaintenanceIssue['priority']>('normal');
  const [blocksRoom, setBlocksRoom] = useState(false);

  const handleLogIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/admin/maintenance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        physicalRoomId: physicalRoomId || null,
        areaLabel: physicalRoomId
          ? `Room ${data.rooms.find((r) => r.id === physicalRoomId)?.room_number || ''}`
          : areaLabel,
        title,
        priority,
        blocksRoom,
        status: 'open',
      }),
    });
    setTitle('');
    setBlocksRoom(false);
    await onRefresh();
  };

  const handleResolve = async (issueId: string) => {
    await fetch('/api/admin/maintenance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: issueId,
        status: 'resolved',
        resolutionNotes: 'Resolved and verified by operations.',
      }),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {canManage ? (
        <form onSubmit={handleLogIssue} className="bg-white border border-[#E5DFD5] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#171614]">Record Maintenance Issue</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={physicalRoomId}
              onChange={(e) => setPhysicalRoomId(e.target.value)}
              className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            >
              <option value="">Common Area / Pool / Rooftop</option>
              {data.rooms.map((r) => (
                <option key={r.id} value={r.id}>Room {r.room_number}</option>
              ))}
            </select>
            {!physicalRoomId ? (
              <input
                type="text"
                placeholder="Area (e.g. Swimming Pool, Rooftop)"
                value={areaLabel}
                onChange={(e) => setAreaLabel(e.target.value)}
                className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
              />
            ) : null}
            <input
              type="text"
              required
              placeholder="Issue description"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as MaintenanceIssue['priority'])}
              className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            >
              <option value="low">Low Priority</option>
              <option value="normal">Normal Priority</option>
              <option value="high">High Priority</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {physicalRoomId ? (
              <label className="inline-flex items-center gap-2 text-xs text-[#3F3A32]">
                <input
                  type="checkbox"
                  checked={blocksRoom}
                  onChange={(e) => setBlocksRoom(e.target.checked)}
                />
                <span>Block physical room from booking availability</span>
              </label>
            ) : null}
            <button type="submit" className="bg-[#0D0D0E] text-[#FAF9F6] px-4 py-2 text-xs font-medium hover:bg-[#24211D]">
              Log Issue
            </button>
          </div>
        </form>
      ) : null}

      <div className="bg-white border border-[#E5DFD5] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF8F4] border-b border-[#E5DFD5] text-[#5C574F]">
            <tr>
              <th className="py-3 px-4 font-medium">Area / Room</th>
              <th className="py-3 px-4 font-medium">Issue</th>
              <th className="py-3 px-4 font-medium">Priority</th>
              <th className="py-3 px-4 font-medium">Blocks Booking</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2EDE4]">
            {data.maintenance.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#6B6459]">
                  No maintenance tickets logged.
                </td>
              </tr>
            ) : (
              data.maintenance.map((issue) => (
                <tr key={issue.id} className="hover:bg-[#FAF8F4]">
                  <td className="py-3 px-4 font-medium text-[#171614]">{issue.area_label}</td>
                  <td className="py-3 px-4 text-[#3F3A32]">{issue.title}</td>
                  <td className="py-3 px-4 capitalize text-[#3F3A32]">{issue.priority}</td>
                  <td className="py-3 px-4 text-[#5C574F]">{issue.blocks_room ? 'Yes (Blocked)' : 'No'}</td>
                  <td className="py-3 px-4 capitalize text-[#171614]">{issue.status.replace(/_/g, ' ')}</td>
                  <td className="py-3 px-4">
                    {canManage && issue.status !== 'resolved' ? (
                      <button
                        type="button"
                        onClick={() => handleResolve(issue.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-800 text-white text-[11px] hover:bg-emerald-900 whitespace-nowrap"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>Mark Resolved</span>
                      </button>
                    ) : (
                      <span className="text-[#6B6459]">Closed</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function optimizeImageForUpload(source: File): Promise<File> {
  if (!source.type.startsWith('image/') || source.size <= 350 * 1024) {
    return source;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(source);
    const img = new window.Image();

    img.onload = () => {
      try {
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(source);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob || blob.size >= source.size) {
              resolve(source);
              return;
            }
            const baseName = source.name.replace(/\.[^.]+$/, '');
            resolve(new File([blob], `${baseName}.webp`, { type: 'image/webp' }));
          },
          'image/webp',
          0.84
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(source);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(source);
    };

    img.src = objectUrl;
  });
}

export function MediaManagementModule({
  data,
  role,
  permissions,
  onRefresh,
}: {
  data: AdminSnapshotData;
  role: RoleSlug;
  permissions?: PermissionCode[];
  onRefresh: () => Promise<void>;
}) {
  const canManage = roleHasPermission(role, 'media:manage', permissions);
  const { user, signInWithGoogle } = useFirebase();

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [altText, setAltText] = useState('');
  const [sectionKey, setSectionKey] = useState<MediaAsset['section_key']>('hero');
  const [filterSection, setFilterSection] = useState<string>('all');
  const [driveFileId, setDriveFileId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [storageStatus, setStorageStatus] = useState<FirebaseStorageStatus | null>(null);
  const [checkingStorage, setCheckingStorage] = useState(true);
  const [syncingFirestore, setSyncingFirestore] = useState(false);
  const [migratingStandard, setMigratingStandard] = useState(false);
  const [migratingLuxury, setMigratingLuxury] = useState(false);
  const [migratingHero, setMigratingHero] = useState(false);
  const [migratingBeach, setMigratingBeach] = useState(false);
  const [migratingTurf, setMigratingTurf] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAltText, setEditAltText] = useState('');
  const [editSortOrder, setEditSortOrder] = useState(0);
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    checkFirebaseStorageBucketStatus()
      .then((res) => {
        if (active) setStorageStatus(res);
      })
      .finally(() => {
        if (active) setCheckingStorage(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshStorageCheck = async () => {
    setCheckingStorage(true);
    try {
      const res = await checkFirebaseStorageBucketStatus();
      setStorageStatus(res);
    } finally {
      setCheckingStorage(false);
    }
  };

  const filteredMedia = (
    filterSection === 'all'
      ? data.media
      : data.media.filter((m) => m.section_key === filterSection)
  )
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order);

  const handleSyncToFirestore = async () => {
    setError('');
    setStatusMessage('');
    setSyncingFirestore(true);
    try {
      if (!user) {
        await signInWithGoogle();
      }
      const counts = await syncCatalogAndMediaToFirestore(data);
      setStatusMessage(
        `Synced ${counts.categories} room categories, ${counts.rooms} physical rooms, ${counts.facilities} facilities, and ${counts.media} media assets to Firestore (${firebaseConfig.projectId}).`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sync catalog and media to Firestore.'
      );
    } finally {
      setSyncingFirestore(false);
    }
  };

  const handleMigrateStandardRoom = async () => {
    setError('');
    setStatusMessage('');
    setMigratingStandard(true);
    try {
      if (!user) {
        await signInWithGoogle();
      }
      const result = await migrateStandardRoomToFirebaseStorage((msg) => {
        setStatusMessage(msg);
      });
      for (const asset of result.assets) {
        await fetch('/api/admin/media', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: asset.id,
            public_url: asset.public_url,
            storage_path: asset.storage_path,
            ...(asset.poster_url ? { poster_url: asset.poster_url } : {}),
          }),
        });
      }
      setStatusMessage(
        `Migrated all ${result.uploaded} edited Standard Room assets (video first, then 9 photos) to Firebase Storage and Firestore.`
      );
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to migrate Standard Room assets to Firebase Storage.'
      );
    } finally {
      setMigratingStandard(false);
    }
  };

  const handleMigrateLuxuryRoom = async () => {
    setError('');
    setStatusMessage('');
    setMigratingLuxury(true);
    try {
      if (!user) {
        await signInWithGoogle();
      }
      const result = await migrateLuxuryRoomToFirebaseStorage((msg) => {
        setStatusMessage(msg);
      });
      for (const asset of result.assets) {
        await fetch('/api/admin/media', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: asset.id,
            public_url: asset.public_url,
            storage_path: asset.storage_path,
            ...(asset.poster_url ? { poster_url: asset.poster_url } : {}),
          }),
        });
      }
      setStatusMessage(
        `Uploaded all ${result.uploaded} authentic Luxury Room files (1 video first, then 5 photos) to Firebase Storage and Firestore.`
      );
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to upload Luxury Room assets to Firebase Storage.'
      );
    } finally {
      setMigratingLuxury(false);
    }
  };

  const handleMigrateHeroVideos = async () => {
    setError('');
    setStatusMessage('');
    setMigratingHero(true);
    try {
      if (!user) {
        await signInWithGoogle();
      }
      const result = await migrateHeroVideosToFirebaseStorage((msg) => {
        setStatusMessage(msg);
      });
      for (const asset of result.assets) {
        await fetch('/api/admin/media', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: asset.id,
            public_url: asset.public_url,
            storage_path: asset.storage_path,
            ...(asset.poster_url ? { poster_url: asset.poster_url } : {}),
          }),
        });
      }
      setStatusMessage(
        `Uploaded all ${result.uploaded} Homepage Hero walkthrough videos to Firebase Storage and Firestore.`
      );
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to upload Hero videos to Firebase Storage.'
      );
    } finally {
      setMigratingHero(false);
    }
  };

  const handleMigrateMcCarthyBeach = async () => {
    setError('');
    setStatusMessage('');
    setMigratingBeach(true);
    try {
      if (!user) {
        await signInWithGoogle();
      }
      const result = await migrateMcCarthyBeachToFirebaseStorage((msg) => {
        setStatusMessage(msg);
      });
      for (const asset of result.assets) {
        await fetch('/api/admin/media', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: asset.id,
            public_url: asset.public_url,
            storage_path: asset.storage_path,
            ...(asset.poster_url ? { poster_url: asset.poster_url } : {}),
          }),
        });
      }
      setStatusMessage(
        `Uploaded all ${result.uploaded} McCarthy Beach assets to Firebase Storage and Firestore.`
      );
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to upload McCarthy Beach assets to Firebase Storage.'
      );
    } finally {
      setMigratingBeach(false);
    }
  };

  const handleMigrateAbrakaTurf = async () => {
    setError('');
    setStatusMessage('');
    setMigratingTurf(true);
    try {
      if (!user) {
        await signInWithGoogle();
      }
      const result = await migrateAbrakaTurfToFirebaseStorage((msg) => {
        setStatusMessage(msg);
      });
      for (const asset of result.assets) {
        await fetch('/api/admin/media', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: asset.id,
            public_url: asset.public_url,
            storage_path: asset.storage_path,
            ...(asset.poster_url ? { poster_url: asset.poster_url } : {}),
          }),
        });
      }
      setStatusMessage(
        `Uploaded all ${result.uploaded} Abraka Turf & Country Club assets to Firebase Storage and Firestore.`
      );
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to upload Abraka Turf assets to Firebase Storage.'
      );
    } finally {
      setMigratingTurf(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setUploadProgress(0);
    setError('');
    setStatusMessage('');
    try {
      const preparedFile = await optimizeImageForUpload(file);

      if (storageStatus?.available && user) {
        const fbAsset = await uploadMediaToFirebaseStorage(
          preparedFile,
          sectionKey,
          title,
          altText,
          null,
          (pct) => setUploadProgress(pct)
        );
        await fetch('/api/admin/media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: fbAsset.id,
            title: fbAsset.title,
            alt_text: fbAsset.alt_text,
            media_type: fbAsset.media_type,
            section_key: fbAsset.section_key,
            category_slug: fbAsset.category_slug,
            storage_path: fbAsset.storage_path,
            public_url: fbAsset.public_url,
            drive_file_id: driveFileId || null,
            sort_order: fbAsset.sort_order,
          }),
        });
        setStatusMessage(`Uploaded "${fbAsset.title}" directly to Firebase Storage and Firestore.`);
      } else {
        const fd = new FormData();
        fd.append('file', preparedFile);
        fd.append('title', title);
        fd.append('alt_text', altText);
        fd.append('section_key', sectionKey);
        if (driveFileId) fd.append('drive_file_id', driveFileId);

        const created = await new Promise<MediaAsset>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', '/api/admin/media');
          xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable) {
              setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
            }
          };
          xhr.onload = () => {
            try {
              const parsed = JSON.parse(xhr.responseText);
              if (xhr.status >= 200 && xhr.status < 300 && parsed.asset) {
                resolve(parsed.asset as MediaAsset);
              } else {
                reject(new Error(parsed.error || 'Upload failed.'));
              }
            } catch {
              reject(new Error('Upload failed.'));
            }
          };
          xhr.onerror = () => reject(new Error('Network error during media upload.'));
          xhr.send(fd);
        });

        if (user && canManage) {
          try {
            await setDoc(doc(db, 'media_assets', created.id), toBlueprintMediaDoc(created), {
              merge: true,
            });
            setStatusMessage(
              `Uploaded "${created.title}" to app storage and synced metadata to Firestore.`
            );
          } catch {
            setStatusMessage(
              `Uploaded "${created.title}" to app storage. Enable Firebase Storage in Console for binary cloud storage.`
            );
          }
        } else {
          setStatusMessage(
            `Uploaded "${created.title}" to app storage. Sign in with an authorized Firebase staff account and enable Firebase Storage to store binaries in cloud storage.`
          );
        }
      }

      setFile(null);
      setTitle('');
      setAltText('');
      setDriveFileId('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error during media upload.');
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const startEdit = (asset: MediaAsset) => {
    setEditingId(asset.id);
    setEditTitle(asset.title);
    setEditAltText(asset.alt_text);
    setEditSortOrder(asset.sort_order);
  };

  const handleSaveEdit = async (asset: MediaAsset) => {
    setSavingEdit(true);
    setError('');
    try {
      const updates = {
        title: editTitle.trim() || asset.title,
        alt_text: editAltText.trim() || asset.alt_text,
        sort_order: Number.isFinite(editSortOrder) ? editSortOrder : asset.sort_order,
      };
      const res = await fetch('/api/admin/media', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: asset.id, ...updates }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || 'Failed to update media metadata.');
      }
      if (user && canManage) {
        await updateMediaAssetInFirestore(asset.id, updates).catch(async () => {
          await seedOrSyncMediaToFirestore([{ ...asset, ...updates }]);
        });
      }
      setEditingId(null);
      setStatusMessage(`Updated "${updates.title}".`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save media changes.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleTogglePublished = async (asset: MediaAsset) => {
    setError('');
    const nextPublished = !asset.is_published;
    try {
      const res = await fetch('/api/admin/media', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: asset.id, is_published: nextPublished }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || 'Failed to update publish state.');
      }
      if (user && canManage) {
        await updateMediaAssetInFirestore(asset.id, { is_published: nextPublished }).catch(
          async () => {
            await seedOrSyncMediaToFirestore([{ ...asset, is_published: nextPublished }]);
          }
        );
      }
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to toggle publish status.');
    }
  };

  const handleDelete = async (asset: MediaAsset) => {
    setError('');
    try {
      await fetch(`/api/admin/media?id=${encodeURIComponent(asset.id)}`, { method: 'DELETE' });
      if (user && canManage) {
        await deleteMediaFromFirebase(asset.id, asset.storage_path).catch(() => undefined);
      }
      setConfirmDeleteId(null);
      setStatusMessage(`Removed "${asset.title}".`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete media asset.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#FAF6EE] border border-[#E2D5BE] p-4 sm:p-5 text-xs text-[#3F3A32] leading-relaxed space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-[#171614]">
              Authentic Hotel Media Library &amp; Firebase Integration
            </p>
            <p className="mt-1">
              Connected Firebase Project:{' '}
              <span className="font-mono font-semibold text-[#171614]">
                {firebaseConfig.projectId}
              </span>{' '}
              · Auth:{' '}
              <span className="font-mono text-[#171614]">
                {user ? user.email : 'Not signed in with Google'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!user ? (
              <button
                type="button"
                onClick={() => signInWithGoogle().catch((e) => setError(e.message))}
                className="inline-flex items-center gap-1.5 bg-[#0D0D0E] text-[#FAF9F6] px-3 py-1.5 text-[11px] font-medium hover:bg-[#24211D]"
              >
                <span>Sign In with Google (Firebase)</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleSyncToFirestore}
              disabled={syncingFirestore}
              className="inline-flex items-center gap-1.5 border border-[#C6B79D] bg-white px-3 py-1.5 text-[11px] font-medium text-[#171614] hover:border-[#8C6822] disabled:opacity-60"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {syncingFirestore ? 'Syncing Firestore...' : 'Sync Catalog & Media to Firestore'}
              </span>
            </button>
          </div>
        </div>

        <div className="border-t border-[#E2D5BE] pt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="font-medium text-[#171614]">
              Firebase Storage Bucket ({firebaseConfig.storageBucket}):{' '}
              <span
                className={
                  checkingStorage
                    ? 'text-[#6B6459]'
                    : storageStatus?.available
                    ? 'text-emerald-800 font-semibold'
                    : 'text-amber-800 font-semibold'
                }
              >
                {checkingStorage
                  ? 'Checking bucket...'
                  : storageStatus?.available
                  ? 'Active & Ready'
                  : 'Not Activated in Console (404)'}
              </span>
            </p>
            {storageStatus && !storageStatus.available ? (
              <p className="text-[11px] text-[#5C574F]">{storageStatus.message}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refreshStorageCheck}
              className="inline-flex items-center gap-1 border border-[#D8D1C5] bg-white px-2.5 py-1.5 text-[11px] text-[#171614] hover:bg-[#FAF9F6]"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>Recheck Storage</span>
            </button>
            <a
              href={FIREBASE_CONSOLE_STORAGE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 border border-[#D8D1C5] bg-white px-2.5 py-1.5 text-[11px] text-[#171614] hover:bg-[#FAF9F6]"
            >
              <span>Open Firebase Storage</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a
              href={FIREBASE_CONSOLE_FIRESTORE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 border border-[#D8D1C5] bg-white px-2.5 py-1.5 text-[11px] text-[#171614] hover:bg-[#FAF9F6]"
            >
              <span>Open Firestore</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={handleMigrateStandardRoom}
              disabled={migratingStandard || !storageStatus?.available}
              className="inline-flex items-center gap-1.5 bg-[#8C6822] text-white px-3 py-1.5 text-[11px] font-medium hover:bg-[#73541A] disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {migratingStandard
                  ? 'Migrating Standard Room...'
                  : 'Migrate Standard Room to Firebase Storage'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleMigrateLuxuryRoom}
              disabled={migratingLuxury || !storageStatus?.available}
              className="inline-flex items-center gap-1.5 bg-[#0D0D0E] text-[#FAF9F6] px-3 py-1.5 text-[11px] font-medium hover:bg-[#24211D] disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {migratingLuxury
                  ? 'Uploading Luxury Room...'
                  : 'Upload Luxury Room to Firebase Storage'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleMigrateHeroVideos}
              disabled={migratingHero || !storageStatus?.available}
              className="inline-flex items-center gap-1.5 border border-[#8C6822] bg-white text-[#171614] px-3 py-1.5 text-[11px] font-medium hover:bg-[#FAF8F4] disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5 text-[#8C6822]" aria-hidden="true" />
              <span>
                {migratingHero
                  ? 'Uploading Hero Videos...'
                  : 'Upload Hero Videos'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleMigrateMcCarthyBeach}
              disabled={migratingBeach || !storageStatus?.available}
              className="inline-flex items-center gap-1.5 border border-[#D8D1C5] bg-white text-[#171614] px-3 py-1.5 text-[11px] font-medium hover:bg-[#FAF8F4] disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5 text-[#8C6822]" aria-hidden="true" />
              <span>
                {migratingBeach
                  ? 'Uploading McCarthy Beach...'
                  : 'Upload McCarthy Beach'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleMigrateAbrakaTurf}
              disabled={migratingTurf || !storageStatus?.available}
              className="inline-flex items-center gap-1.5 border border-[#D8D1C5] bg-white text-[#171614] px-3 py-1.5 text-[11px] font-medium hover:bg-[#FAF8F4] disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5 text-[#8C6822]" aria-hidden="true" />
              <span>
                {migratingTurf
                  ? 'Uploading Abraka Turf...'
                  : 'Upload Abraka Turf'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {statusMessage ? (
        <div className="bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900">
          {statusMessage}
        </div>
      ) : null}

      {error ? (
        <div className="bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      ) : null}

      {canManage ? (
        <form onSubmit={handleUpload} className="bg-white border border-[#E5DFD5] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#171614]">Upload Hotel Media Asset</h2>
            <span className="text-[11px] font-mono text-[#6B6459]">
              Target:{' '}
              {storageStatus?.available && user
                ? 'Firebase Storage + Firestore'
                : 'Local App Media Store (until Storage bucket enabled)'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="file"
              required
              accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="text-xs border border-[#D8D1C5] p-2 bg-[#FAF9F6]"
            />
            <select
              value={sectionKey}
              onChange={(e) => setSectionKey(e.target.value as MediaAsset['section_key'])}
              className="h-10 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            >
              <option value="logo">Official Brand Logo</option>
              <option value="hero">Homepage Hero</option>
              <option value="exterior">White Building Exterior</option>
              <option value="room_standard">Standard Room</option>
              <option value="room_twin">Twin Room</option>
              <option value="room_deluxe">Deluxe Room</option>
              <option value="room_luxury">Luxury Room</option>
              <option value="pool">Swimming Pool</option>
              <option value="rooftop">Rooftop Lounge</option>
              <option value="dining">Dining Space</option>
              <option value="exp_river_ethiope">Experience · River Ethiope</option>
              <option value="exp_mccarthy_beach">Experience · McCarthy Beach</option>
              <option value="exp_abraka_turf">Experience · Abraka Turf and Country Club</option>
              <option value="gallery">General Gallery</option>
            </select>
            <input
              type="text"
              required
              placeholder="Media Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Descriptive Alternative Text (Accessibility & SEO)"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              className="h-10 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            />
            <input
              type="text"
              placeholder="Source Google Drive File ID (Optional)"
              value={driveFileId}
              onChange={(e) => setDriveFileId(e.target.value)}
              className="h-10 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6] font-mono"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 bg-[#0D0D0E] text-[#FAF9F6] px-5 py-2.5 text-xs font-medium hover:bg-[#24211D] disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {uploading
                  ? uploadProgress !== null
                    ? `Uploading ${uploadProgress}%...`
                    : 'Preparing...'
                  : 'Publish Media Asset'}
              </span>
            </button>
            {uploading && uploadProgress !== null ? (
              <progress
                value={uploadProgress}
                max={100}
                className="flex-1 max-w-xs h-2 bg-[#EAE4D9] [&::-webkit-progress-bar]:bg-[#EAE4D9] [&::-webkit-progress-value]:bg-[#0D0D0E]"
              />
            ) : null}
          </div>
        </form>
      ) : null}

      <div className="bg-white border border-[#E5DFD5] p-4 flex items-center justify-between gap-4">
        <span className="text-xs text-[#5C574F] font-mono tabular-nums">
          Showing {filteredMedia.length} of {data.media.length} assets
        </span>
        <select
          aria-label="Filter media by section"
          value={filterSection}
          onChange={(e) => setFilterSection(e.target.value)}
          className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
        >
          <option value="all">All Sections</option>
          <option value="hero">Homepage Hero</option>
          <option value="exterior">Exterior</option>
          <option value="room_standard">Standard Room</option>
          <option value="room_twin">Twin Room</option>
          <option value="room_deluxe">Deluxe Room</option>
          <option value="room_luxury">Luxury Room</option>
          <option value="pool">Swimming Pool</option>
          <option value="rooftop">Rooftop Lounge</option>
          <option value="dining">Dining Space</option>
          <option value="exp_river_ethiope">Experience · River Ethiope</option>
          <option value="exp_mccarthy_beach">Experience · McCarthy Beach</option>
          <option value="exp_abraka_turf">Experience · Abraka Turf and Country Club</option>
          <option value="gallery">General Gallery</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredMedia.length === 0 ? (
          <div className="col-span-full bg-white border border-[#E5DFD5] p-8 text-center text-xs text-[#6B6459]">
            No media files match this section.
          </div>
        ) : (
          filteredMedia.map((asset) => {
            const isEditing = editingId === asset.id;
            const isConfirmingDelete = confirmDeleteId === asset.id;
            return (
              <div key={asset.id} className="bg-white border border-[#E5DFD5] p-3 space-y-2.5">
                <div className="relative aspect-[4/3] bg-[#EAE4D9] overflow-hidden">
                  {asset.media_type === 'video' ? (
                    <video
                      src={asset.public_url}
                      poster={asset.poster_url}
                      controls
                      preload="metadata"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Image
                      src={asset.public_url}
                      alt={asset.alt_text}
                      fill
                      className="object-cover"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <span className="absolute top-2 left-2 bg-[#0D0D0E]/80 text-[#FAF9F6] px-2 py-0.5 text-[10px] font-mono">
                    #{asset.sort_order} · {asset.is_published ? 'Published' : 'Hidden'}
                  </span>
                </div>

                {isEditing ? (
                  <div className="space-y-2 text-xs">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Title"
                      className="w-full h-8 px-2 border border-[#D8D1C5] bg-[#FAF9F6]"
                    />
                    <input
                      type="text"
                      value={editAltText}
                      onChange={(e) => setEditAltText(e.target.value)}
                      placeholder="Alt text"
                      className="w-full h-8 px-2 border border-[#D8D1C5] bg-[#FAF9F6]"
                    />
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] text-[#5C574F]">Order:</label>
                      <input
                        type="number"
                        value={editSortOrder}
                        onChange={(e) => setEditSortOrder(Number(e.target.value))}
                        className="w-20 h-8 px-2 border border-[#D8D1C5] bg-[#FAF9F6] font-mono"
                      />
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => handleSaveEdit(asset)}
                        className="ml-auto inline-flex items-center gap-1 bg-[#0D0D0E] text-white px-2.5 py-1 text-[11px]"
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 border border-[#D8D1C5] px-2 py-1 text-[11px]"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#171614] truncate">{asset.title}</p>
                      <p className="text-[11px] font-mono text-[#6B6459] truncate">
                        {asset.section_key} ·{' '}
                        {asset.storage_path.startsWith('media/') ? 'Firebase' : 'Local'}
                      </p>
                    </div>
                    {canManage ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTogglePublished(asset)}
                          className="p-1.5 text-[#3F3A32] hover:bg-[#FAF8F4]"
                          title={asset.is_published ? 'Hide from gallery' : 'Publish to gallery'}
                          aria-label={asset.is_published ? `Hide ${asset.title}` : `Publish ${asset.title}`}
                        >
                          {asset.is_published ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5 text-[#8E867A]" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(asset)}
                          className="p-1.5 text-[#3F3A32] hover:bg-[#FAF8F4]"
                          aria-label={`Edit ${asset.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(asset)}
                              className="px-2 py-1 bg-red-700 text-white text-[10px] font-medium"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-1 border border-[#D8D1C5] text-[10px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(asset.id)}
                            className="p-1.5 text-red-700 hover:bg-red-50"
                            aria-label={`Delete ${asset.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
