import type { Track } from '../types';

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export function formatTracklistText(title: string, tracks: Track[]): string {
  const header = `${title}\n${'—'.repeat(Math.min(48, title.length + 4))}\n`;
  const lines = tracks.map(
    (t, i) => `${String(i + 1).padStart(2, '0')}. ${t.title} — ${t.artist} (${t.releaseYear}) · ${t.bpm} BPM`,
  );
  return `${header}${lines.join('\n')}`;
}

export function downloadPlaylistCSV(title: string, tracks: Track[]) {
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const header = ['Index', 'Title', 'Artist', 'Album', 'Release Year', 'Genre', 'BPM', 'Key', 'Duration (s)'].join(',');
  const rows = tracks.map((t, i) =>
    [i + 1, t.title, t.artist, t.album, t.releaseYear, t.genre, t.bpm, t.musicalKey, t.durationSec]
      .map(escape)
      .join(','),
  );
  const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, `${slugify(title)}.csv`);
}

export function downloadPlaylistM3U(title: string, tracks: Track[]) {
  const lines = ['#EXTM3U', `#PLAYLIST:${title}`];
  for (const t of tracks) {
    lines.push(`#EXTINF:${t.durationSec},${t.artist} - ${t.title}`);
    lines.push(`${slugify(t.artist)} - ${slugify(t.title)}.mp3`);
  }
  const blob = new Blob([lines.join('\n')], { type: 'audio/x-mpegurl;charset=utf-8' });
  triggerDownload(blob, `${slugify(title)}.m3u`);
}

function slugify(str: string): string {
  return (
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'nocturne-playlist'
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
