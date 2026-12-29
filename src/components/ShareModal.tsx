import React, { useState } from 'react';
import { X, Copy, Check, Share2, Globe, Lock } from 'lucide-react';
import { ARTWORK_MAP } from '../constants';
import { formatTracklistText } from '../lib/playlistExport';
import type { ArtworkKey, Track } from '../types';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  playlistId?: string;
  title: string;
  subtitle: string;
  mood: string;
  weather: string;
  activity: string;
  energyLevel: number;
  yearStart: number;
  yearEnd: number;
  artworkKey: ArtworkKey;
  visibility?: 'public' | 'private';
  tracks: Track[];
  onMakePublicAndSave?: () => Promise<string | null>;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  onClose,
  playlistId,
  title,
  subtitle,
  mood,
  weather,
  activity,
  energyLevel,
  yearStart,
  yearEnd,
  artworkKey,
  visibility = 'public',
  tracks,
  onMakePublicAndSave,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [savingPublic, setSavingPublic] = useState(false);
  const [activeId, setActiveId] = useState<string | undefined>(playlistId);

  React.useEffect(() => {
    setActiveId(playlistId);
  }, [playlistId, open]);

  if (!open) return null;

  const shareUrl = activeId
    ? `${window.location.origin}/?playlist=${encodeURIComponent(activeId)}`
    : null;

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleCopySummary = async () => {
    const summary = `${formatTracklistText(title, tracks)}\n\nContext: ${mood} · ${weather} · ${activity} · Level ${energyLevel} · ${yearStart}–${yearEnd}${shareUrl ? `\nListen: ${shareUrl}` : ''}`;
    await navigator.clipboard.writeText(summary);
    setCopiedText(true);
    window.setTimeout(() => setCopiedText(false), 1800);
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: `${title} — Nocturne`,
        text: `${mood} · ${weather} · ${activity} · ${yearStart}–${yearEnd}`,
        url: shareUrl || window.location.origin,
      });
    } catch {
      // User dismissed native share sheet
    }
  };

  const handlePublish = async () => {
    if (!onMakePublicAndSave) return;
    setSavingPublic(true);
    try {
      const id = await onMakePublicAndSave();
      if (id) setActiveId(id);
    } finally {
      setSavingPublic(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-xl bg-[#111114] border border-white/[0.1] overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <h2 className="font-display text-lg font-semibold text-zinc-100">Share Playlist</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="text-zinc-400 hover:text-zinc-100 p-1 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Share Preview Card */}
        <div className="p-5 space-y-4">
          <div className="relative rounded-lg overflow-hidden border border-white/[0.08] bg-[#09090b]">
            <div className="flex gap-4 p-4">
              <img
                src={ARTWORK_MAP[artworkKey]}
                alt={title}
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-md object-cover shrink-0 border border-white/[0.08]"
              />
              <div className="min-w-0 flex flex-col justify-between py-0.5">
                <div>
                  <h3 className="font-display text-base font-semibold text-zinc-100 truncate">
                    {title}
                  </h3>
                  <p className="text-xs text-zinc-400 line-clamp-2 mt-0.5">{subtitle}</p>
                </div>
                <div className="text-[11px] text-zinc-400 font-mono tabular-nums">
                  {mood} · {weather} · {yearStart}–{yearEnd}
                </div>
              </div>
            </div>
            <div className="border-t border-white/[0.06] px-4 py-2.5 flex items-center justify-between text-xs text-zinc-400">
              <span>{activity} · Level {energyLevel}</span>
              <span className="inline-flex items-center gap-1">
                {visibility === 'public' ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {visibility === 'public' ? 'Public link' : 'Private'}
              </span>
            </div>
          </div>

          {shareUrl ? (
            <div className="space-y-2">
              <div className="text-xs text-zinc-400">Shareable link</div>
              <div className="flex items-center gap-2 bg-[#09090b] border border-white/[0.1] rounded-lg px-3 py-2">
                <span className="text-xs font-mono text-zinc-300 truncate flex-1">{shareUrl}</span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-100 hover:text-white shrink-0"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          ) : onMakePublicAndSave ? (
            <button
              type="button"
              onClick={handlePublish}
              disabled={savingPublic}
              className="w-full py-2.5 px-4 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-medium hover:bg-white disabled:opacity-50 transition-colors"
            >
              {savingPublic ? 'Publishing...' : 'Publish Playlist & Create Share Link'}
            </button>
          ) : (
            <p className="text-xs text-zinc-400">
              Sign in and save this playlist as public to generate a live share link for friends.
            </p>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCopySummary}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-white/[0.1] text-sm text-zinc-200 hover:bg-white/[0.05] transition-colors"
            >
              {copiedText ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copiedText ? 'Copied Tracklist' : 'Copy Tracklist'}
            </button>
            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg border border-white/[0.1] text-sm text-zinc-200 hover:bg-white/[0.05] transition-colors"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
