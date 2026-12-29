import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { sanitizeHandle } from '../constants';
import type {
  ArtworkKey,
  FollowRecord,
  ListeningEvent,
  MusicProfile,
  PlaylistRecord,
  Track,
} from '../types';

function toDate(val: unknown): Date | null {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return null;
}

function mapProfile(id: string, data: Record<string, unknown>): MusicProfile {
  return {
    id,
    ownerId: String(data.ownerId || id),
    displayName: String(data.displayName || 'Listener'),
    handle: String(data.handle || 'listener'),
    bio: String(data.bio || ''),
    favoriteMood: String(data.favoriteMood || 'Focused'),
    favoriteEra: String(data.favoriteEra || '2010s'),
    photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : '',
    isPublic: Boolean(data.isPublic ?? true),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapPlaylist(id: string, data: Record<string, unknown>): PlaylistRecord {
  const rawTracks = Array.isArray(data.tracks) ? (data.tracks as Track[]) : [];
  return {
    id,
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'Listener'),
    ownerHandle: String(data.ownerHandle || 'listener'),
    title: String(data.title || 'Untitled Playlist'),
    subtitle: String(data.subtitle || ''),
    mood: String(data.mood || 'Focused'),
    weather: String(data.weather || 'Rain'),
    activity: String(data.activity || 'Deep Work'),
    energyLevel: Number(data.energyLevel || 3),
    yearStart: Number(data.yearStart || 1995),
    yearEnd: Number(data.yearEnd || 2026),
    artworkKey: (data.artworkKey as ArtworkKey) || 'rain_night',
    visibility: data.visibility === 'private' ? 'private' : 'public',
    trackCount: Number(data.trackCount || rawTracks.length),
    spotifyUrl: String(data.spotifyUrl || ''),
    tracks: rawTracks,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapListeningEvent(id: string, data: Record<string, unknown>): ListeningEvent {
  return {
    id,
    ownerId: String(data.ownerId || ''),
    trackTitle: String(data.trackTitle || ''),
    artist: String(data.artist || ''),
    genre: String(data.genre || 'Ambient'),
    releaseYear: Number(data.releaseYear || 2020),
    mood: String(data.mood || 'Focused'),
    weather: String(data.weather || 'Rain'),
    activity: String(data.activity || 'Deep Work'),
    energyLevel: Number(data.energyLevel || 3),
    durationSec: Number(data.durationSec || 210),
    listenedMinutes: Number(data.listenedMinutes || 3.5),
    playedAt: toDate(data.playedAt) || new Date(),
  };
}

export async function ensureUserProfile(user: User): Promise<MusicProfile> {
  const profileRef = doc(db, 'profiles', user.uid);
  const privateRef = doc(db, 'usersPrivate', user.uid);

  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      return mapProfile(snap.id, snap.data() as Record<string, unknown>);
    }

    const baseName = (user.displayName || user.email?.split('@')[0] || 'Nocturne Listener').slice(0, 60);
    const handle = sanitizeHandle(`${baseName.replace(/\s+/g, '')}_${user.uid.slice(0, 4)}`);
    const photoUrl = (user.photoURL || '').slice(0, 400);

    const newProfilePayload = {
      ownerId: user.uid,
      displayName: baseName,
      handle,
      bio: 'Curating sounds for late hours, quiet rooms, and shifting weather.',
      favoriteMood: 'Focused',
      favoriteEra: '2010s',
      photoUrl,
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(profileRef, newProfilePayload);
    if (user.email) {
      batch.set(privateRef, {
        ownerId: user.uid,
        email: user.email.slice(0, 180),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    return {
      id: user.uid,
      ownerId: user.uid,
      displayName: baseName,
      handle,
      bio: newProfilePayload.bio,
      favoriteMood: newProfilePayload.favoriteMood,
      favoriteEra: newProfilePayload.favoriteEra,
      photoUrl,
      isPublic: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `profiles/${user.uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    handle: string;
    bio: string;
    favoriteMood: string;
    favoriteEra: string;
    isPublic: boolean;
  },
): Promise<void> {
  const path = `profiles/${uid}`;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      displayName: updates.displayName.trim().slice(0, 60) || 'Listener',
      handle: sanitizeHandle(updates.handle),
      bio: updates.bio.trim().slice(0, 220),
      favoriteMood: updates.favoriteMood.trim().slice(0, 32) || 'Focused',
      favoriteEra: updates.favoriteEra.trim().slice(0, 32) || '2010s',
      isPublic: updates.isPublic,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchPublicProfiles(): Promise<MusicProfile[]> {
  const path = 'profiles';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapProfile(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchUserPlaylists(uid: string): Promise<PlaylistRecord[]> {
  const path = 'playlists';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPlaylist(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.updatedAt?.getTime() || 0) - (a.updatedAt?.getTime() || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPublicPlaylists(): Promise<PlaylistRecord[]> {
  const path = 'playlists';
  try {
    const q = query(collection(db, path), where('visibility', '==', 'public'), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPlaylist(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.updatedAt?.getTime() || 0) - (a.updatedAt?.getTime() || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPlaylistById(playlistId: string): Promise<PlaylistRecord | null> {
  const path = `playlists/${playlistId}`;
  try {
    const snap = await getDoc(doc(db, 'playlists', playlistId));
    if (!snap.exists()) return null;
    return mapPlaylist(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function savePlaylistToFirestore(
  profile: MusicProfile,
  payload: {
    title: string;
    subtitle: string;
    mood: string;
    weather: string;
    activity: string;
    energyLevel: number;
    yearStart: number;
    yearEnd: number;
    artworkKey: ArtworkKey;
    visibility: 'public' | 'private';
    spotifyUrl?: string;
    tracks: Track[];
  },
): Promise<PlaylistRecord> {
  const playlistId = `pl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const compactTracks = payload.tracks.slice(0, 25).map((t) => ({
    id: String(t.id).slice(0, 64),
    title: String(t.title).slice(0, 120),
    artist: String(t.artist).slice(0, 100),
    album: String(t.album || 'Single').slice(0, 120),
    releaseYear: Math.max(1950, Math.min(2026, Math.round(Number(t.releaseYear) || 2020))),
    genre: String(t.genre || 'Ambient').slice(0, 50),
    bpm: Math.max(50, Math.min(190, Math.round(Number(t.bpm) || 96))),
    musicalKey: String(t.musicalKey || 'A minor').slice(0, 20),
    durationSec: Math.max(60, Math.min(900, Math.round(Number(t.durationSec) || 210))),
    energy: Math.max(0.05, Math.min(1, Number(t.energy) || 0.5)),
    valence: Math.max(0.05, Math.min(1, Number(t.valence) || 0.5)),
    matchReason: String(t.matchReason || '').slice(0, 180),
    rootNoteMidi: Math.max(45, Math.min(67, Math.round(Number(t.rootNoteMidi) || 57))),
  }));

  const docData = {
    ownerId: profile.ownerId,
    ownerName: profile.displayName.slice(0, 60),
    ownerHandle: sanitizeHandle(profile.handle),
    title: payload.title.trim().slice(0, 80) || 'Untitled Session',
    subtitle: payload.subtitle.trim().slice(0, 200),
    mood: payload.mood.slice(0, 40),
    weather: payload.weather.slice(0, 40),
    activity: payload.activity.slice(0, 40),
    energyLevel: Math.max(1, Math.min(5, Math.round(payload.energyLevel))),
    yearStart: Math.max(1950, Math.min(2026, Math.round(payload.yearStart))),
    yearEnd: Math.max(payload.yearStart, Math.min(2026, Math.round(payload.yearEnd))),
    artworkKey: payload.artworkKey,
    visibility: payload.visibility,
    trackCount: compactTracks.length,
    spotifyUrl: (payload.spotifyUrl || '').slice(0, 240),
    tracks: compactTracks,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'playlists', playlistId), docData);
    return {
      id: playlistId,
      ...docData,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `playlists/${playlistId}`);
  }
}

export async function updatePlaylistMetadata(
  playlistId: string,
  updates: Partial<{
    title: string;
    subtitle: string;
    visibility: 'public' | 'private';
    artworkKey: ArtworkKey;
    spotifyUrl: string;
  }>,
): Promise<void> {
  const path = `playlists/${playlistId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) clean.title = updates.title.trim().slice(0, 80);
    if (updates.subtitle !== undefined) clean.subtitle = updates.subtitle.trim().slice(0, 200);
    if (updates.visibility !== undefined) clean.visibility = updates.visibility;
    if (updates.artworkKey !== undefined) clean.artworkKey = updates.artworkKey;
    if (updates.spotifyUrl !== undefined) clean.spotifyUrl = updates.spotifyUrl.slice(0, 240);
    await updateDoc(doc(db, 'playlists', playlistId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePlaylistById(playlistId: string): Promise<void> {
  const path = `playlists/${playlistId}`;
  try {
    await deleteDoc(doc(db, 'playlists', playlistId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchFollowsForUser(uid: string): Promise<{
  following: FollowRecord[];
  followers: FollowRecord[];
}> {
  try {
    const [followingSnap, followersSnap] = await Promise.all([
      getDocs(query(collection(db, 'follows'), where('followerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'follows'), where('targetUserId', '==', uid), limit(100))),
    ]);

    const following: FollowRecord[] = followingSnap.docs.map((d) => ({
      id: d.id,
      followerId: String(d.data().followerId),
      targetUserId: String(d.data().targetUserId),
      createdAt: toDate(d.data().createdAt),
    }));
    const followers: FollowRecord[] = followersSnap.docs.map((d) => ({
      id: d.id,
      followerId: String(d.data().followerId),
      targetUserId: String(d.data().targetUserId),
      createdAt: toDate(d.data().createdAt),
    }));
    return { following, followers };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'follows');
  }
}

export async function followUser(followerId: string, targetUserId: string): Promise<void> {
  const followId = `${followerId}_${targetUserId}`;
  try {
    await setDoc(doc(db, 'follows', followId), {
      followerId,
      targetUserId,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `follows/${followId}`);
  }
}

export async function unfollowUser(followerId: string, targetUserId: string): Promise<void> {
  const followId = `${followerId}_${targetUserId}`;
  try {
    await deleteDoc(doc(db, 'follows', followId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `follows/${followId}`);
  }
}

export async function logListeningEvent(
  uid: string,
  payload: {
    track: Track;
    mood: string;
    weather: string;
    activity: string;
    energyLevel: number;
  },
): Promise<ListeningEvent> {
  const eventId = `ev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const durationSec = Math.max(10, Math.min(3600, Math.round(payload.track.durationSec || 210)));
  const listenedMinutes = Number(Math.max(0.5, Math.min(60, durationSec / 60)).toFixed(2));
  const data = {
    ownerId: uid,
    trackTitle: payload.track.title.slice(0, 120),
    artist: payload.track.artist.slice(0, 100),
    genre: payload.track.genre.slice(0, 50),
    releaseYear: Math.max(1950, Math.min(2026, Math.round(payload.track.releaseYear || 2020))),
    mood: payload.mood.slice(0, 40),
    weather: payload.weather.slice(0, 40),
    activity: payload.activity.slice(0, 40),
    energyLevel: Math.max(1, Math.min(5, Math.round(payload.energyLevel))),
    durationSec,
    listenedMinutes,
    playedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'listeningEvents', eventId), data);
    return {
      id: eventId,
      ...data,
      playedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `listeningEvents/${eventId}`);
  }
}

export async function fetchListeningEvents(uid: string): Promise<ListeningEvent[]> {
  const path = 'listeningEvents';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapListeningEvent(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function seedSampleListeningHistory(uid: string): Promise<void> {
  const sampleItems = [
    { trackTitle: 'Everything In Its Right Place', artist: 'Radiohead', genre: 'Electronic', releaseYear: 2000, mood: 'Focused', weather: 'Rain', activity: 'Deep Work', energyLevel: 2, durationSec: 251 },
    { trackTitle: 'Nightcall', artist: 'Kavinsky', genre: 'Synthwave', releaseYear: 2010, mood: 'Confident', weather: 'Clear Night', activity: 'Late Drive', energyLevel: 4, durationSec: 258 },
    { trackTitle: 'Avril 14th', artist: 'Aphex Twin', genre: 'Ambient', releaseYear: 2001, mood: 'Calm', weather: 'Overcast', activity: 'Reading', energyLevel: 1, durationSec: 125 },
    { trackTitle: 'Nude', artist: 'Radiohead', genre: 'Art Rock', releaseYear: 2007, mood: 'Melancholic', weather: 'Rain', activity: 'Wind Down', energyLevel: 2, durationSec: 255 },
    { trackTitle: 'Blue in Green', artist: 'Miles Davis', genre: 'Jazz', releaseYear: 1959, mood: 'Nostalgic', weather: 'Fog', activity: 'Reading', energyLevel: 1, durationSec: 327 },
    { trackTitle: 'Midnight City', artist: 'M83', genre: 'Indie Electronic', releaseYear: 2011, mood: 'Euphoric', weather: 'Clear Night', activity: 'Late Drive', energyLevel: 5, durationSec: 243 },
    { trackTitle: 'Dreams', artist: 'Fleetwood Mac', genre: 'Soft Rock', releaseYear: 1977, mood: 'Dreamy', weather: 'Sunny', activity: 'Commute', energyLevel: 3, durationSec: 257 },
    { trackTitle: 'Teardrop', artist: 'Massive Attack', genre: 'Trip Hop', releaseYear: 1998, mood: 'Melancholic', weather: 'Storm', activity: 'Deep Work', energyLevel: 3, durationSec: 329 },
  ];

  const batch = writeBatch(db);
  sampleItems.forEach((item, idx) => {
    const id = `ev_sample_${Date.now()}_${idx}`;
    batch.set(doc(db, 'listeningEvents', id), {
      ownerId: uid,
      ...item,
      listenedMinutes: Number((item.durationSec / 60).toFixed(2)),
      playedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'listeningEvents');
  }
}
