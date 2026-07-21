import React, { useRef } from 'react';
import { Share2, Upload, Wifi, Bluetooth, Lock, Volume2, VolumeX, Maximize2, ShieldCheck, CheckCircle2, Smartphone, Laptop, Tablet, FolderPlus } from 'lucide-react';
import { ConnectedDevice, ConnectionMode, UploadProgress } from '../types';
import { formatBytes } from '../utils/device';

interface MinimalModeProps {
  onUploadFiles: (files: FileList | File[]) => void;
  connectedDevices: ConnectedDevice[];
  currentDeviceName: string;
  connectionMode: ConnectionMode;
  pinProtected: boolean;
  onOpenPinSettings: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onExpandFullMode: () => void;
  uploadsProgress: UploadProgress[];
  totalFilesCount: number;
  showToast: (msg: string) => void;
}

export const MinimalMode: React.FC<MinimalModeProps> = ({
  onUploadFiles,
  connectedDevices,
  currentDeviceName,
  connectionMode,
  pinProtected,
  onOpenPinSettings,
  soundEnabled,
  onToggleSound,
  onExpandFullMode,
  uploadsProgress,
  totalFilesCount,
  showToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const activeUpload = uploadsProgress.find((u) => u.status === 'uploading');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(e.target.files);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-4">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        multiple
        className="hidden"
      />
      <input
        type="file"
        ref={folderInputRef}
        onChange={handleFileChange}
        // @ts-ignore
        webkitdirectory=""
        // @ts-ignore
        directory=""
        multiple
        className="hidden"
      />

      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl backdrop-blur-xl relative space-y-6 animate-in zoom-in-95 duration-200">
        {/* Top Minimal Toolbar */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-600/30">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight">Airfly Minimal</h2>
              <p className="text-[10px] text-slate-400 font-mono">AirDrop P2P Widget</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Sound Toggle */}
            <button
              onClick={onToggleSound}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                soundEnabled
                  ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-400'
                  : 'bg-slate-800/60 border-slate-700 text-slate-400'
              }`}
              title={soundEnabled ? 'Sound Chimes Enabled' : 'Sound Chimes Muted'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* PIN Protection Toggle */}
            <button
              onClick={onOpenPinSettings}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                pinProtected
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                  : 'bg-slate-800/60 border-slate-700 text-slate-400'
              }`}
              title={pinProtected ? 'PIN Security Active' : 'PIN Protection Disabled'}
            >
              <Lock className="w-4 h-4" />
            </button>

            {/* Expand Full View */}
            <button
              onClick={onExpandFullMode}
              className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-md cursor-pointer"
              title="Expand to Full Airfly Dashboard"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Minimal Circle Target Dropzone */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className="group relative cursor-pointer border-2 border-dashed border-indigo-500/40 hover:border-indigo-400 rounded-3xl p-8 text-center bg-indigo-600/10 hover:bg-indigo-600/20 transition-all flex flex-col items-center justify-center gap-3"
        >
          <div className="w-16 h-16 rounded-2xl bg-indigo-600 group-hover:scale-105 transition-transform flex items-center justify-center text-white shadow-xl shadow-indigo-600/40">
            <Upload className="w-8 h-8" />
          </div>

          <div>
            <p className="font-bold text-white text-base">Tap or Drop Files</p>
            <p className="text-xs text-slate-400 mt-0.5">Instant P2P LAN Transfer</p>
          </div>

          <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => folderInputRef.current?.click()}
              className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Drop Folder</span>
            </button>
          </div>
        </div>

        {/* Live Upload Progress */}
        {activeUpload && (
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-indigo-500/40 space-y-2">
            <div className="flex justify-between text-xs font-bold text-slate-200">
              <span className="truncate max-w-[200px]">{activeUpload.fileName}</span>
              <span className="font-mono text-indigo-400">{activeUpload.percentage}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 transition-all duration-200"
                style={{ width: `${activeUpload.percentage}%` }}
              />
            </div>
          </div>
        )}

        {/* Connected Nearby Peers Avatar Bar */}
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between text-xs text-slate-400 font-bold uppercase tracking-wider">
            <span>Connected Devices ({connectedDevices.length})</span>
            <span className="text-emerald-400 font-mono text-[10px]">
              {connectionMode === 'bluetooth' ? 'Bluetooth BLE' : 'Wi-Fi P2P'}
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {connectedDevices.map((dev) => (
              <button
                key={dev.id}
                onClick={() => {
                  fileInputRef.current?.click();
                  showToast(`Selected ${dev.name} for transfer`);
                }}
                className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-950 border border-slate-800 hover:border-indigo-500/50 text-xs font-bold text-slate-200 shrink-0 cursor-pointer transition-all"
              >
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
                <span className="truncate max-w-[100px]">{dev.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Footer info */}
        <div className="pt-2 text-center text-[10px] text-slate-500 font-mono flex items-center justify-between border-t border-slate-800/80">
          <span>Shared: {totalFilesCount} items</span>
          <button
            onClick={onExpandFullMode}
            className="text-indigo-400 hover:underline cursor-pointer font-bold"
          >
            Switch to Full Dashboard →
          </button>
        </div>
      </div>
    </div>
  );
};
