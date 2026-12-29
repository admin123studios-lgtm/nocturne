import type { ArtworkKey } from './types';

export const ARTWORK_MAP: Record<ArtworkKey, string> = {
  rain_night: '/src/assets/images/artwork_rain_night_1798549987294.jpg',
  focus_mono: '/src/assets/images/artwork_focus_mono_1798549986923.jpg',
  drive_highway: '/src/assets/images/artwork_drive_highway_1798549988545.jpg',
  dawn_clear: '/src/assets/images/artwork_dawn_clear_1798549987595.jpg',
  vinyl_studio: '/src/assets/images/artwork_vinyl_studio_1798549989207.jpg',
};

export const ARTWORK_LABELS: Record<ArtworkKey, string> = {
  rain_night: 'Rain Glass',
  focus_mono: 'Concrete Light',
  drive_highway: 'Coastal Fog',
  dawn_clear: 'Slate Horizon',
  vinyl_studio: 'Matte Turntable',
};

export const MOODS = [
  'Melancholic',
  'Focused',
  'Calm',
  'Euphoric',
  'Nostalgic',
  'Dreamy',
  'Restless',
  'Confident',
] as const;

export const WEATHERS = [
  'Rain',
  'Clear Night',
  'Overcast',
  'Fog',
  'Storm',
  'Snow',
  'Sunny',
  'Heatwave',
] as const;

export const ACTIVITIES = [
  'Deep Work',
  'Late Drive',
  'Reading',
  'Workout',
  'Commute',
  'Cooking',
  'Wind Down',
  'Gathering',
] as const;

export const ENERGY_LEVELS = [
  { level: 1, label: 'Still', detail: 'Sparse, ambient, quiet' },
  { level: 2, label: 'Gentle', detail: 'Unrushed, warm, soft' },
  { level: 3, label: 'Moderate', detail: 'Steady pulse, balanced' },
  { level: 4, label: 'Elevated', detail: 'Forward momentum, crisp' },
  { level: 5, label: 'Peak', detail: 'High intensity, driving' },
] as const;

export const ERA_PRESETS = [
  { label: 'All Eras', start: 1950, end: 2026 },
  { label: '50s–60s', start: 1950, end: 1969 },
  { label: '70s–80s', start: 1970, end: 1989 },
  { label: '90s–00s', start: 1990, end: 2009 },
  { label: '2010s', start: 2010, end: 2019 },
  { label: '2020s', start: 2020, end: 2026 },
] as const;

export function pickArtworkKey(weather: string, activity: string): ArtworkKey {
  if (weather === 'Rain' || weather === 'Storm') return 'rain_night';
  if (activity === 'Late Drive' || activity === 'Commute') return 'drive_highway';
  if (activity === 'Deep Work' || activity === 'Reading') return 'focus_mono';
  if (weather === 'Sunny' || weather === 'Clear Night' || weather === 'Snow') return 'dawn_clear';
  return 'vinyl_studio';
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function sanitizeHandle(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24);
  return cleaned.length >= 3 ? cleaned : `listener_${Math.random().toString(36).slice(2, 6)}`;
}
