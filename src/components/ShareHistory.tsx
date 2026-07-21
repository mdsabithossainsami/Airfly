import React, { useState } from 'react';
import { History, ArrowUpRight, ArrowDownLeft, FileText, Camera, Clipboard, Bluetooth, Trash2, Search, CheckCircle2, ShieldCheck, Download, HardDrive } from 'lucide-react';
import { ShareHistoryItem } from '../types';
import { formatBytes } from '../utils/device';

interface ShareHistoryProps {
  historyItems: ShareHistoryItem[];
  onClearHistory: () => void;
  showToast?: (msg: string) => void;
}

export const ShareHistory: React.FC<ShareHistoryProps> = ({
  historyItems,
  onClearHistory,
  showToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'sent' | 'received' | 'bluetooth'>('all');

  const filteredHistory = historyItems.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.targetDeviceName && item.targetDeviceName.toLowerCase().includes(searchQuery.toLowerCase()));
    
    if (filterType === 'sent') return matchesSearch && item.direction === 'sent';
    if (filterType === 'received') return matchesSearch && item.direction === 'received';
    if (filterType === 'bluetooth') return matchesSearch && item.channel === 'Bluetooth BLE';
    return matchesSearch;
  });

  const totalBytesTransferred = historyItems.reduce((acc, item) => acc + (item.sizeBytes || 0), 0);
  const sentCount = historyItems.filter((i) => i.direction === 'sent').length;
  const receivedCount = historyItems.filter((i) => i.direction === 'received').length;

  const renderTypeIcon = (type: ShareHistoryItem['type']) => {
    switch (type) {
      case 'photo':
        return <Camera className="w-4 h-4 text-amber-400" />;
      case 'clip':
        return <Clipboard className="w-4 h-4 text-purple-400" />;
      case 'bluetooth':
        return <Bluetooth className="w-4 h-4 text-blue-400" />;
      default:
        return <FileText className="w-4 h-4 text-indigo-400" />;
    }
  };

  return (
    <div className="bg-slate-900/70 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md space-y-5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0 shadow-lg shadow-indigo-600/10">
            <History className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-white tracking-tight">
                Sharing Activity History
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-800">
                {historyItems.length} Logged
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Total history log of sent/received files, photos, clipboard syncs, and Bluetooth transfers.
            </p>
          </div>
        </div>

        {/* Clear History Button */}
        {historyItems.length > 0 && (
          <button
            onClick={() => {
              onClearHistory();
              if (showToast) showToast('Cleared sharing activity history log!');
            }}
            className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer self-start sm:self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {/* Summary Stat Pill Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3.5 flex flex-col justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Total Traffic
          </span>
          <span className="text-lg font-mono font-bold text-indigo-300 mt-1">
            {formatBytes(totalBytesTransferred)}
          </span>
        </div>

        <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3.5 flex flex-col justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Total Shares
          </span>
          <span className="text-lg font-mono font-bold text-white mt-1">
            {historyItems.length}
          </span>
        </div>

        <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3.5 flex flex-col justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
            <ArrowUpRight className="w-3 h-3" /> Sent
          </span>
          <span className="text-lg font-mono font-bold text-emerald-400 mt-1">
            {sentCount} items
          </span>
        </div>

        <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3.5 flex flex-col justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1">
            <ArrowDownLeft className="w-3 h-3" /> Received
          </span>
          <span className="text-lg font-mono font-bold text-cyan-400 mt-1">
            {receivedCount} items
          </span>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search transfer history..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 w-full sm:w-auto">
          {(['all', 'sent', 'received', 'bluetooth'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilterType(tab)}
              className={`flex-1 sm:flex-initial px-3 py-1 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer ${
                filterType === tab
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* History List */}
      {filteredHistory.length === 0 ? (
        <div className="text-center py-10 border border-dashed border-slate-800 rounded-2xl bg-slate-950/30">
          <History className="w-8 h-8 text-slate-600 mx-auto mb-2 opacity-50" />
          <p className="text-xs font-semibold text-slate-400">No transfer history recorded yet</p>
          <p className="text-[10px] text-slate-500 mt-0.5">Upload a file, capture a photo, or copy text to see history logs here.</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1 no-scrollbar">
          {filteredHistory.map((item) => (
            <div
              key={item.id}
              className="bg-slate-950/70 border border-slate-800/90 rounded-2xl p-3.5 flex items-center justify-between gap-3 hover:border-slate-700 transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                  {renderTypeIcon(item.type)}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-xs text-white truncate max-w-[200px] sm:max-w-xs">
                      {item.title}
                    </p>
                    <span
                      className={`inline-flex items-center gap-0.5 px-2 py-0.2 text-[9px] font-bold rounded-full border ${
                        item.direction === 'sent'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          : 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'
                      }`}
                    >
                      {item.direction === 'sent' ? (
                        <>
                          <ArrowUpRight className="w-2.5 h-2.5" /> Sent
                        </>
                      ) : (
                        <>
                          <ArrowDownLeft className="w-2.5 h-2.5" /> Received
                        </>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400">
                    <span className="font-mono text-indigo-300">
                      {item.sizeBytes ? formatBytes(item.sizeBytes) : 'Text Item'}
                    </span>
                    <span>•</span>
                    <span className="text-slate-400">{item.channel}</span>
                    {item.targetDeviceName && (
                      <>
                        <span>•</span>
                        <span className="text-slate-300">To/From: {item.targetDeviceName}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 text-right">
                <span className="text-[10px] font-mono text-slate-500 hidden sm:inline">
                  {new Date(item.timestamp).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
