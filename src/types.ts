export type ArtworkKey =
  | 'rain_night'
  | 'focus_mono'
  | 'drive_highway'
  | 'dawn_clear'
  | 'vinyl_studio';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  releaseYear: number;
  genre: string;
  bpm: number;
  musicalKey: string;
  durationSec: number;
  energy: number;
  valence: number;
  matchReason: string;
  rootNoteMidi: number;
}

export interface CuratedSession {
  playlistTitle: string;
  playlistSubtitle: string;
  mood: string;
  weather: string;
  activity: string;
  energyLevel: number;
  yearStart: number;
  yearEnd: number;
  artworkKey: ArtworkKey;
  tracks: Track[];
}

export interface PlaylistRecord {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerHandle: string;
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
  trackCount: number;
  spotifyUrl: string;
  tracks: Track[];
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface MusicProfile {
  id: string;
  ownerId: string;
  displayName: string;
  handle: string;
  bio: string;
  favoriteMood: string;
  favoriteEra: string;
  photoUrl?: string;
  isPublic: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface FollowRecord {
  id: string;
  followerId: string;
  targetUserId: string;
  createdAt?: Date | null;
}

export interface ListeningEvent {
  id: string;
  ownerId: string;
  trackTitle: string;
  artist: string;
  genre: string;
  releaseYear: number;
  mood: string;
  weather: string;
  activity: string;
  energyLevel: number;
  durationSec: number;
  listenedMinutes: number;
  playedAt: Date;
}

export interface OfflineTrackMeta {
  id: string;
  title: string;
  artist: string;
  album: string;
  releaseYear: number;
  genre: string;
  bpm: number;
  musicalKey: string;
  durationSec: number;
  energy: number;
  valence: number;
  rootNoteMidi: number;
  mimeType: string;
  sizeBytes: number;
  savedAt: number;
  source: 'preview' | 'upload';
}

export interface SpotifyStatus {
  connected: boolean;
  configured: boolean;
  displayName?: string;
  spotifyUserId?: string;
}

export interface WeatherInfo {
  condition: string;
  temperatureC: number;
  windKmh: number;
  isDay: boolean;
}

export type AppView = 'discover' | 'library' | 'analytics' | 'social' | 'offline';
