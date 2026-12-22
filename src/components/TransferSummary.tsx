import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Gauge, Zap, Files, Activity } from 'lucide-react';
import { TransferStats } from '../types';
import { formatBytes, formatSpeed } from '../utils/device';

interface TransferSummaryProps {
  stats: TransferStats | null;
  /** Combined speed of the uploads running in this browser right now */
  liveSpeedBps: number;
  activeUploads: number;
  sharedFilesCount: number;
  sharedBytes: number;
}

interface StatProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
  accent: string;
}

const Stat: React.FC<StatProps> = ({ icon, label, value, hint, accent }) => (
  <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-slate-900/60 p-3 backdrop-blur sm:p-4">
    <div className={`absolute -right-6 -top-6 h-20 w-20 rounded-full blur-2xl opacity-30 ${accent}`} />
    <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:text-[11px]">
      {icon}
      <span>{label}</span>
    </div>
    <div className="mt-1.5 text-lg font-bold tracking-tight text-white sm:mt-2 sm:text-2xl">{value}</div>
    {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
  </div>
);

export const TransferSummary: React.FC<TransferSummaryProps> = ({
  stats,
  liveSpeedBps,
  activeUploads,
  sharedFilesCount,
  sharedBytes,
}) => {
  const s = stats;
  return (
    <section aria-label="Transfer summary" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-6">
      <Stat
        icon={<ArrowUpRight className="h-3.5 w-3.5 text-indigo-400" />}
        label="Sent to Airfly"
        value={formatBytes(s?.uploadedBytes ?? 0)}
        hint={`${s?.uploads ?? 0} upload${s?.uploads === 1 ? '' : 's'}`}
        accent="bg-indigo-500"
      />
      <Stat
        icon={<ArrowDownLeft className="h-3.5 w-3.5 text-emerald-400" />}
        label="Downloaded"
        value={formatBytes(s?.downloadedBytes ?? 0)}
        hint={`${s?.downloads ?? 0} download${s?.downloads === 1 ? '' : 's'}`}
        accent="bg-emerald-500"
      />
      <Stat
        icon={<Activity className="h-3.5 w-3.5 text-sky-400" />}
        label="Total transferred"
        value={formatBytes(s?.totalBytes ?? 0)}
        hint={`${s?.transfers ?? 0} transfers`}
        accent="bg-sky-500"
      />
      <Stat
        icon={<Gauge className="h-3.5 w-3.5 text-amber-400" />}
        label="Average speed"
        value={formatSpeed(s?.averageSpeedBps ?? 0)}
        hint="across all transfers"
        accent="bg-amber-500"
      />
      <Stat
        icon={<Zap className="h-3.5 w-3.5 text-fuchsia-400" />}
        label={activeUploads > 0 ? 'Live speed' : 'Peak speed'}
        value={formatSpeed(activeUploads > 0 ? liveSpeedBps : s?.peakSpeedBps ?? 0)}
        hint={activeUploads > 0 ? `${activeUploads} upload${activeUploads === 1 ? '' : 's'} running` : 'fastest transfer'}
        accent="bg-fuchsia-500"
      />
      <Stat
        icon={<Files className="h-3.5 w-3.5 text-rose-400" />}
        label="Shared now"
        value={`${sharedFilesCount} file${sharedFilesCount === 1 ? '' : 's'}`}
        hint={formatBytes(sharedBytes)}
        accent="bg-rose-500"
      />
    </section>
  );
};
