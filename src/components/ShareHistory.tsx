import React, { useMemo, useState } from 'react';
import { History, ArrowUpRight, ArrowDownLeft, Archive, Search, Clock, Gauge } from 'lucide-react';
import { TransferRecord } from '../types';
import { formatBytes, formatDuration, formatSpeed, formatTimeAgo } from '../utils/device';

interface ShareHistoryProps {
  transfers: TransferRecord[];
  currentDeviceId: string;
}

type Filter = 'all' | 'mine' | 'upload' | 'download';

export const ShareHistory: React.FC<ShareHistoryProps> = ({ transfers, currentDeviceId }) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transfers.filter((t) => {
      if (filter === 'mine' && t.fromId !== currentDeviceId && t.toId !== currentDeviceId) return false;
      if (filter === 'upload' && t.kind !== 'upload') return false;
      if (filter === 'download' && t.kind === 'upload') return false;
      if (!q) return true;
      return [t.fileName, t.fromName, t.toName].some((v) => v.toLowerCase().includes(q));
    });
  }, [transfers, filter, query, currentDeviceId]);

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'mine', label: 'This device' },
    { id: 'upload', label: 'Uploads' },
    { id: 'download', label: 'Downloads' },
  ];

  return (
    <section className="rounded-3xl border border-white/5 bg-slate-900/60 p-5 shadow-xl backdrop-blur sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-600/20 text-indigo-300">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">Transfer history</h2>
            <p className="text-xs text-slate-400">Every upload and download on this Airfly, with size, time and speed.</p>
          </div>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files or devices"
            className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none sm:w-64"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              filter === f.id ? 'bg-indigo-600 text-white' : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-800 py-12 text-center">
          <p className="text-sm font-semibold text-slate-300">No transfers yet</p>
          <p className="mt-1 text-xs text-slate-500">Uploads and downloads will show up here as they happen.</p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-white/5">
          {visible.map((t) => {
            const isUpload = t.kind === 'upload';
            const mine = t.fromId === currentDeviceId || t.toId === currentDeviceId;
            return (
              <li key={t.id} className="flex items-center gap-3 py-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    isUpload ? 'bg-indigo-500/15 text-indigo-300' : t.kind === 'zip' ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {isUpload ? <ArrowUpRight className="h-4 w-4" /> : t.kind === 'zip' ? <Archive className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-white">{t.fileName}</p>
                    {mine && <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-300">You</span>}
                  </div>
                  <p className="truncate text-xs text-slate-400">
                    {t.fromName} → {t.toName}
                    {t.fileCount > 1 && ` · ${t.fileCount} files`}
                  </p>
                </div>
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-semibold text-slate-200">{formatBytes(t.bytes)}</p>
                  <p className="flex items-center justify-end gap-1 text-xs text-slate-500">
                    <Gauge className="h-3 w-3" /> {formatSpeed(t.speedBps)} · {formatDuration(t.durationMs)}
                  </p>
                </div>
                <div className="w-16 shrink-0 text-right text-xs text-slate-500">
                  <Clock className="mb-0.5 ml-auto h-3 w-3" />
                  {formatTimeAgo(t.at)}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
