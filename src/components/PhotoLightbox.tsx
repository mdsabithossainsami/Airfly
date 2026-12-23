import React, { useEffect } from 'react';
import { X, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import { SharedFile } from '../types';
import { formatBytes } from '../utils/device';

interface MediaViewerProps {
  files: SharedFile[];
  activeFileId: string | null;
  onChange: (id: string | null) => void;
  onDownload: (file: SharedFile) => void;
  /** Extra query string (e.g. the access PIN) for preview URLs */
  previewQuery?: string;
}

/** Full-screen viewer for photos, videos and music, with previous / next. */
export const PhotoLightbox: React.FC<MediaViewerProps> = ({ files, activeFileId, onChange, onDownload, previewQuery = '' }) => {
  const media = files.filter((f) => f.category === 'image' || f.category === 'video' || f.category === 'audio');
  const index = media.findIndex((f) => f.id === activeFileId);
  const current = index >= 0 ? media[index] : null;

  const go = (step: number) => {
    if (media.length < 2 || index < 0) return;
    onChange(media[(index + step + media.length) % media.length].id);
  };

  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChange(null);
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // The file was deleted while open
  useEffect(() => {
    if (activeFileId && !current) onChange(null);
  }, [activeFileId, current, onChange]);

  if (!current) return null;
  const src = `/api/files/${current.id}/preview${previewQuery}`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 backdrop-blur" onClick={() => onChange(null)}>
      <div className="flex items-center gap-3 p-3 sm:p-4" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{current.originalName}</p>
          <p className="text-xs text-slate-400">
            {formatBytes(current.size)} · {current.uploaderName}
            {media.length > 1 && ` · ${index + 1} of ${media.length}`}
          </p>
        </div>
        <button onClick={() => onDownload(current)} className="cursor-pointer rounded-xl bg-indigo-600 p-2.5 text-white hover:bg-indigo-500" title="Download">
          <Download className="h-4 w-4" />
        </button>
        <button onClick={() => onChange(null)} className="cursor-pointer rounded-xl bg-slate-800 p-2.5 text-slate-200 hover:bg-slate-700" title="Close">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4">
        <div onClick={(e) => e.stopPropagation()} className="flex max-h-full max-w-full items-center justify-center">
          {current.category === 'image' && <img key={current.id} src={src} alt={current.originalName} className="max-h-[80vh] max-w-full rounded-xl object-contain" />}
          {current.category === 'video' && <video key={current.id} src={src} controls autoPlay playsInline className="max-h-[80vh] max-w-full rounded-xl bg-black" />}
          {current.category === 'audio' && (
            <div className="w-[min(90vw,28rem)] rounded-2xl bg-slate-900 p-6 text-center">
              <p className="mb-4 truncate text-sm text-slate-300">{current.originalName}</p>
              <audio key={current.id} src={src} controls autoPlay className="w-full" />
            </div>
          )}
        </div>
        {media.length > 1 && (
          <>
            <button
              onClick={(e) => (e.stopPropagation(), go(-1))}
              className="absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-slate-900/80 p-3 text-white hover:bg-slate-800 sm:left-4"
              title="Previous"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={(e) => (e.stopPropagation(), go(1))}
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-slate-900/80 p-3 text-white hover:bg-slate-800 sm:right-4"
              title="Next"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
