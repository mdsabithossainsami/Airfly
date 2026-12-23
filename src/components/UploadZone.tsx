import React, { useRef, useState } from 'react';
import { Upload, Camera, FolderPlus, Images, CheckCircle2, AlertCircle, X, Clock } from 'lucide-react';
import { UploadProgress } from '../types';
import { formatBytes, formatSpeed } from '../utils/device';

interface UploadZoneProps {
  onUploadFiles: (files: File[]) => void;
  uploadsProgress: UploadProgress[];
  onCancelUpload: (id: string) => void;
  isMobile: boolean;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Reads every file of a dropped folder (browsers return at most 100 entries per call). */
async function readEntry(entry: any, out: File[]): Promise<void> {
  if (entry.isFile) {
    await new Promise<void>((resolve) => entry.file((f: File) => (out.push(f), resolve()), () => resolve()));
  } else if (entry.isDirectory) {
    const reader = entry.createReader();
    for (;;) {
      const batch: any[] = await new Promise((resolve) => reader.readEntries(resolve, () => resolve([])));
      if (batch.length === 0) break;
      for (const child of batch) await readEntry(child, out);
    }
  }
}

export const UploadZone: React.FC<UploadZoneProps> = ({ onUploadFiles, uploadsProgress, onCancelUpload, isMobile }) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const mediaInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // so the same file can be chosen again
    if (files.length) onUploadFiles(files);
  };

  const drop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const items: DataTransferItem[] = e.dataTransfer.items ? Array.from(e.dataTransfer.items) : [];
    const entries = items.map((item) => (item.webkitGetAsEntry ? item.webkitGetAsEntry() : null));
    if (entries.some(Boolean)) {
      const files: File[] = [];
      for (const entry of entries) if (entry) await readEntry(entry, files);
      if (files.length) onUploadFiles(files);
    } else if (e.dataTransfer.files?.length) {
      onUploadFiles(Array.from(e.dataTransfer.files));
    }
  };

  const active = uploadsProgress.filter((u) => u.status === 'uploading' || u.status === 'queued');
  const button =
    'flex flex-1 min-w-[7.5rem] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-indigo-400/50 hover:bg-slate-900';

  return (
    <div className="space-y-3">
      <input ref={fileInput} type="file" multiple className="hidden" onChange={pick} />
      <input ref={mediaInput} type="file" multiple accept="image/*,video/*" className="hidden" onChange={pick} />
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} />
      <input ref={folderInput} type="file" multiple webkitdirectory="" className="hidden" onChange={pick} />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={drop}
        onClick={() => fileInput.current?.click()}
        className={`flex cursor-pointer flex-col items-center gap-4 rounded-3xl border-2 border-dashed p-6 text-center transition sm:p-8 ${
          isDragOver ? 'border-indigo-400 bg-indigo-600/30' : 'border-indigo-500/30 bg-indigo-600/10 hover:border-indigo-400/60 hover:bg-indigo-600/15'
        }`}
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/40">
          <Upload className="h-7 w-7" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-white">{isMobile ? 'Tap to send files' : 'Drop files here to send'}</h3>
          <p className="mt-1 text-sm text-slate-400">Every device on this Wi-Fi can download them right away.</p>
        </div>
        <div className="flex w-full max-w-md flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
          <button type="button" className={button} onClick={() => mediaInput.current?.click()}>
            <Images className="h-4 w-4 text-emerald-400" /> Photos
          </button>
          {isMobile ? (
            <button type="button" className={button} onClick={() => cameraInput.current?.click()}>
              <Camera className="h-4 w-4 text-sky-400" /> Camera
            </button>
          ) : (
            <button type="button" className={button} onClick={() => folderInput.current?.click()}>
              <FolderPlus className="h-4 w-4 text-amber-400" /> Folder
            </button>
          )}
        </div>
      </div>

      {uploadsProgress.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-white/5 bg-slate-900/60 p-3">
          <div className="flex items-center justify-between px-1 text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Sending</span>
            {active.length > 0 && <span>{active.length} left</span>}
          </div>
          <div className="max-h-56 space-y-1.5 overflow-y-auto">
            {uploadsProgress.map((u) => (
              <div key={u.id} className="rounded-xl bg-slate-800/50 px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-200">{u.fileName}</span>
                  <span className="shrink-0 text-slate-400">
                    {u.status === 'uploading' && `${u.percentage}% · ${formatSpeed(u.speedBytesPerSec)}`}
                    {u.status === 'queued' && formatBytes(u.fileSize)}
                    {u.status === 'completed' && formatBytes(u.fileSize)}
                    {u.status === 'error' && (u.errorMessage || 'Failed')}
                  </span>
                  {u.status === 'completed' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
                  {u.status === 'error' && <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />}
                  {u.status === 'queued' && <Clock className="h-4 w-4 shrink-0 text-slate-500" />}
                  {(u.status === 'uploading' || u.status === 'queued' || u.status === 'error') && (
                    <button
                      type="button"
                      onClick={() => onCancelUpload(u.id)}
                      title={u.status === 'error' ? 'Remove' : 'Cancel'}
                      className="shrink-0 cursor-pointer rounded-md p-0.5 text-slate-500 hover:bg-slate-700 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {u.status === 'uploading' && (
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-700">
                    <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${u.percentage}%` }} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
