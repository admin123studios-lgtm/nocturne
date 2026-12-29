import type { OfflineTrackMeta, Track } from '../types';

const DB_NAME = 'nocturne_offline_db';
const DB_VERSION = 1;
const STORE_TRACKS = 'offline_tracks';

interface StoredOfflineRecord extends OfflineTrackMeta {
  blob: Blob;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open offline database'));
  });
}

export async function saveOfflineTrackBlob(
  track: Track,
  blob: Blob,
  source: 'preview' | 'upload' = 'preview',
): Promise<OfflineTrackMeta> {
  const db = await openOfflineDb();
  const meta: OfflineTrackMeta = {
    id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
    releaseYear: track.releaseYear,
    genre: track.genre,
    bpm: track.bpm,
    musicalKey: track.musicalKey,
    durationSec: track.durationSec,
    energy: track.energy,
    valence: track.valence,
    rootNoteMidi: track.rootNoteMidi,
    mimeType: blob.type || 'audio/wav',
    sizeBytes: blob.size,
    savedAt: Date.now(),
    source,
  };

  const record: StoredOfflineRecord = { ...meta, blob };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readwrite');
    const store = tx.objectStore(STORE_TRACKS);
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Failed to save offline track'));
  });

  db.close();
  return meta;
}

export async function getOfflineTrackBlob(trackId: string): Promise<Blob | null> {
  const db = await openOfflineDb();
  const record = await new Promise<StoredOfflineRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readonly');
    const store = tx.objectStore(STORE_TRACKS);
    const req = store.get(trackId);
    req.onsuccess = () => resolve(req.result as StoredOfflineRecord | undefined);
    req.onerror = () => reject(req.error || new Error('Failed to read offline track'));
  });
  db.close();
  return record?.blob || null;
}

export async function listOfflineTracks(): Promise<OfflineTrackMeta[]> {
  const db = await openOfflineDb();
  const records = await new Promise<StoredOfflineRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readonly');
    const store = tx.objectStore(STORE_TRACKS);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as StoredOfflineRecord[]) || []);
    req.onerror = () => reject(req.error || new Error('Failed to list offline tracks'));
  });
  db.close();
  return records
    .map(({ blob: _blob, ...meta }) => meta)
    .sort((a, b) => b.savedAt - a.savedAt);
}

export async function removeOfflineTrack(trackId: string): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readwrite');
    const store = tx.objectStore(STORE_TRACKS);
    const req = store.delete(trackId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Failed to delete offline track'));
  });
  db.close();
}

export async function clearAllOfflineTracks(): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readwrite');
    const store = tx.objectStore(STORE_TRACKS);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Failed to clear offline library'));
  });
  db.close();
}
