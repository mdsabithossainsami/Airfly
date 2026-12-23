import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText, Image as ImageIcon, Film, Music, Archive, File, Download, Trash2, Search, FolderDown,
  FolderOpen, Play, CheckSquare, Square,
} from 'lucide-react';
import { SharedFile, FileCategory } from '../types';
import { formatBytes, formatTimeAgo } from '../utils/device';

type Filter = 'all' | 'image' | 'video' | 'document' | 'other';

interface FileGalleryProps {
  files: SharedFile[];
  currentDeviceId: string;
  onDownloadFile: (file: SharedFile) => void;
  onDownloadZip: (fileIds: string[]) => void;
  onDeleteFiles: (ids: string[]) => void;
  onOpenViewer: (fileId: string) => void;
  /** Shown on the computer running Airfly */
  onOpenFolder?: () => void;
  /** Extra query string (e.g. the access PIN) for preview URLs */
  previewQuery?: string;
}

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Photos' },
  { id: 'video', label: 'Videos' },
  { id: 'document', label: 'Documents' },
  { id: 'other', label: 'Other' },
];

const matches = (f: SharedFile, filter: Filter) =>
  filter === 'all' || f.category === filter || (filter === 'other' && ['audio', 'archive', 'other'].includes(f.category));

export const isPreviewable = (f: SharedFile) => f.category === 'image' || f.category === 'video' || f.category === 'audio';

const icons: Record<FileCategory, React.ReactNode> = {
  image: <ImageIcon className="h-5 w-5 text-indigo-400" />,
  video: <Film className="h-5 w-5 text-purple-400" />,
  audio: <Music className="h-5 w-5 text-pink-400" />,
  document: <FileText className="h-5 w-5 text-emerald-400" />,
  archive: <Archive className="h-5 w-5 text-amber-400" />,
  other: <File className="h-5 w-5 text-slate-400" />,
};

export const FileGallery: React.FC<FileGalleryProps> = ({
  files,
  currentDeviceId,
  onDownloadFile,
  onDownloadZip,
  onDeleteFiles,
  onOpenViewer,
  onOpenFolder,
  previewQuery = '',
}) => {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Forget selected files that someone deleted
  useEffect(() => {
    setSelected((prev) => {
      const ids = new Set(files.map((f) => f.id));
      const next = new Set([...prev].filter((id) => ids.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [files]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter(
      (f) => matches(f, filter) && (!q || f.originalName.toLowerCase().includes(q) || f.uploaderName.toLowerCase().includes(q))
    );
  }, [files, filter, query]);

  const selectedIds = visible.filter((f) => selected.has(f.id)).map((f) => f.id);
  const allSelected = visible.length > 0 && selectedIds.length === visible.length;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const confirmDelete = (ids: string[]) => {
    const what = ids.length === 1 ? `"${files.find((f) => f.id === ids[0])?.originalName}"` : `${ids.length} files`;
    if (window.confirm(`Delete ${what} for everyone?`)) {
      onDeleteFiles(ids);
      setSelected(new Set());
    }
  };

  return (
    <section className="space-y-4 rounded-3xl border border-white/5 bg-slate-900/50 p-4 backdrop-blur sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-white">
          Shared files <span className="text-sm font-medium text-slate-500">{files.length}</span>
        </h2>
        <div className="flex gap-2">
          {onOpenFolder && (
            <button
              onClick={onOpenFolder}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              title="Open the Airfly Shared folder on this computer"
            >
              <FolderOpen className="h-4 w-4 text-amber-400" /> Open folder
            </button>
          )}
          {visible.length > 1 && (
            <button
              onClick={() => onDownloadZip(visible.map((f) => f.id))}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <FolderDown className="h-4 w-4" /> Download all
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {FILTERS.map((f) => {
            const count = files.filter((file) => matches(file, f.id)).length;
            return (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  filter === f.id ? 'bg-indigo-600 text-white' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {f.label} <span className="opacity-60">{count}</span>
              </button>
            );
          })}
        </div>
        <div className="relative sm:ml-auto sm:w-60">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full rounded-xl border border-white/10 bg-slate-950/60 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {visible.length > 0 && (
        <div className="flex min-h-9 items-center justify-between gap-2 px-1 text-xs">
          <button
            onClick={() => setSelected(allSelected ? new Set() : new Set(visible.map((f) => f.id)))}
            className="flex cursor-pointer items-center gap-2 font-semibold text-slate-400 hover:text-white"
          >
            {allSelected ? <CheckSquare className="h-4 w-4 text-indigo-400" /> : <Square className="h-4 w-4" />}
            {selectedIds.length > 0 ? `${selectedIds.length} selected` : 'Select'}
          </button>
          {selectedIds.length > 0 && (
            <div className="flex gap-2">
              <button
                onClick={() => (selectedIds.length === 1 ? onDownloadFile(files.find((f) => f.id === selectedIds[0])!) : onDownloadZip(selectedIds))}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-500"
              >
                <Download className="h-3.5 w-3.5" /> Download
              </button>
              <button
                onClick={() => confirmDelete(selectedIds)}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-rose-500/10 px-3 py-1.5 font-semibold text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          )}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 py-12 text-center">
          <p className="text-sm font-semibold text-slate-300">{files.length === 0 ? 'No files yet' : 'Nothing matches'}</p>
          <p className="mt-1 text-xs text-slate-500">
            {files.length === 0 ? 'Files sent from any device on this Wi-Fi show up here.' : 'Try another filter or search.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/5">
          {visible.map((f) => {
            const isSelected = selected.has(f.id);
            const preview = isPreviewable(f);
            return (
              <li key={f.id} className={`flex items-center gap-3 px-3 py-2.5 transition ${isSelected ? 'bg-indigo-600/10' : 'hover:bg-white/[0.03]'}`}>
                <button onClick={() => toggle(f.id)} className="shrink-0 cursor-pointer text-slate-500 hover:text-white" title="Select">
                  {isSelected ? <CheckSquare className="h-4 w-4 text-indigo-400" /> : <Square className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => (preview ? onOpenViewer(f.id) : onDownloadFile(f))}
                  className="relative flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl bg-slate-800"
                  title={preview ? 'Open' : 'Download'}
                >
                  {f.category === 'image' ? (
                    <img src={`/api/files/${f.id}/preview${previewQuery}`} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    icons[f.category]
                  )}
                  {f.category === 'video' && <Play className="absolute bottom-1 right-1 h-3 w-3 text-white" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white" title={f.originalName}>
                    {f.originalName}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {formatBytes(f.size)} · {f.uploaderId === currentDeviceId ? 'You' : f.uploaderName} · {formatTimeAgo(f.uploadedAt)}
                  </p>
                </div>
                <button
                  onClick={() => onDownloadFile(f)}
                  className="shrink-0 cursor-pointer rounded-lg p-2 text-slate-300 hover:bg-indigo-600 hover:text-white"
                  title="Download"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  onClick={() => confirmDelete([f.id])}
                  className="hidden shrink-0 cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300 sm:block"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
