import React, { useEffect, useState } from 'react';
import { HardDrive, FolderOpen, RefreshCw } from 'lucide-react';
import { FileCategory, StorageInfo } from '../types';
import { formatBytes } from '../utils/device';

interface StorageStatsProps {
  /** Changes whenever shared files change, so the numbers refresh */
  refreshKey: string;
}

const CATEGORY_STYLE: Record<FileCategory, { label: string; color: string }> = {
  image: { label: 'Photos', color: 'bg-amber-400' },
  video: { label: 'Videos', color: 'bg-rose-400' },
  audio: { label: 'Music', color: 'bg-fuchsia-400' },
  document: { label: 'Documents', color: 'bg-sky-400' },
  archive: { label: 'Archives', color: 'bg-emerald-400' },
  other: { label: 'Other', color: 'bg-slate-400' },
};

export const StorageStats: React.FC<StorageStatsProps> = ({ refreshKey }) => {
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    fetch('/api/storage')
      .then((res) => res.json())
      .then((data: StorageInfo) => setInfo(data))
      .catch(() => setInfo(null))
      .finally(() => setLoading(false));
  };

  useEffect(load, [refreshKey]);

  const usedPct = info && info.total > 0 ? (info.used / info.total) * 100 : 0;
  const sharedPct = info && info.total > 0 ? (info.sharedBytes / info.total) * 100 : 0;
  const categories = (Object.keys(CATEGORY_STYLE) as FileCategory[]).filter((c) => info?.byCategory[c]);

  return (
    <section className="rounded-3xl border border-white/5 bg-slate-900/60 p-5 shadow-xl backdrop-blur sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-sky-500/30 bg-sky-600/20 text-sky-300">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">Storage</h2>
            <p className="text-xs text-slate-400">Disk space on the computer running Airfly.</p>
          </div>
        </div>
        <button
          onClick={load}
          className="cursor-pointer rounded-xl border border-slate-800 bg-slate-950/60 p-2 text-slate-400 transition hover:text-white"
          title="Refresh"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {info && info.total > 0 && (
        <div className="mt-6">
          <div className="flex items-end justify-between text-sm">
            <span className="font-semibold text-white">
              {formatBytes(info.free)} free <span className="font-normal text-slate-400">of {formatBytes(info.total)}</span>
            </span>
            <span className="text-xs text-slate-400">{usedPct.toFixed(0)}% used</span>
          </div>
          <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full bg-slate-500" style={{ width: `${Math.max(0, usedPct - sharedPct)}%` }} />
            <div className="h-full bg-indigo-500" style={{ width: `${Math.max(sharedPct, info.sharedBytes > 0 ? 0.5 : 0)}%` }} />
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-500" /> Other data</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-indigo-500" /> Airfly shared ({formatBytes(info.sharedBytes)})</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-800 ring-1 ring-slate-600" /> Free</span>
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {categories.length === 0 ? (
          <p className="col-span-full text-sm text-slate-500">No files shared yet.</p>
        ) : (
          categories.map((c) => {
            const entry = info!.byCategory[c]!;
            return (
              <div key={c} className="rounded-2xl border border-white/5 bg-slate-950/50 p-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <span className={`h-2 w-2 rounded-full ${CATEGORY_STYLE[c].color}`} />
                  {CATEGORY_STYLE[c].label}
                </div>
                <p className="mt-1.5 text-base font-bold text-white">{formatBytes(entry.bytes)}</p>
                <p className="text-xs text-slate-500">{entry.count} file{entry.count === 1 ? '' : 's'}</p>
              </div>
            );
          })
        )}
      </div>

      {info?.folder && (
        <div className="mt-5 flex items-center gap-2 rounded-xl border border-white/5 bg-slate-950/50 px-3 py-2 text-xs text-slate-400">
          <FolderOpen className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="truncate">Files are saved in <span className="font-mono text-slate-300">{info.folder}</span></span>
        </div>
      )}
    </section>
  );
};
