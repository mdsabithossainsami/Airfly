import React, { useRef, useState } from 'react';
import { Upload, Camera, FileUp, Image as ImageIcon, CheckCircle2, AlertCircle, FolderPlus, FolderArchive } from 'lucide-react';
import { UploadProgress } from '../types';
import { formatBytes } from '../utils/device';

interface UploadZoneProps {
  onUploadFiles: (files: FileList | File[]) => void;
  uploadsProgress: UploadProgress[];
}

export const UploadZone: React.FC<UploadZoneProps> = ({
  onUploadFiles,
  uploadsProgress,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const items = e.dataTransfer.items;
    if (items && items.length > 0) {
      const extractedFiles: File[] = [];

      const readEntry = async (entry: any): Promise<void> => {
        if (entry.isFile) {
          return new Promise((resolve) => {
            entry.file((f: File) => {
              extractedFiles.push(f);
              resolve();
            });
          });
        } else if (entry.isDirectory) {
          const dirReader = entry.createReader();
          return new Promise((resolve) => {
            dirReader.readEntries(async (entries: any[]) => {
              for (const childEntry of entries) {
                await readEntry(childEntry);
              }
              resolve();
            });
          });
        }
      };

      const promises: Promise<void>[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.webkitGetAsEntry) {
          const entry = item.webkitGetAsEntry();
          if (entry) promises.push(readEntry(entry));
        } else {
          const file = item.getAsFile();
          if (file) extractedFiles.push(file);
        }
      }

      await Promise.all(promises);
      if (extractedFiles.length > 0) {
        onUploadFiles(extractedFiles);
      }
    } else if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(e.target.files);
    }
  };

  const activeUploads = uploadsProgress.filter((p) => p.status === 'uploading');

  return (
    <div className="space-y-4">
      {/* Hidden File & Folder Inputs */}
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
      <input
        type="file"
        ref={photoInputRef}
        onChange={handleFileChange}
        accept="image/*,video/*"
        multiple
        className="hidden"
      />
      <input
        type="file"
        ref={cameraInputRef}
        onChange={handleFileChange}
        accept="image/*"
        capture="environment"
        className="hidden"
      />

      {/* Primary Dropzone - Bento Highlight Card */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative cursor-pointer rounded-3xl border transition-all p-8 text-center flex flex-col items-center justify-center gap-4 ${
          isDragOver
            ? 'bg-indigo-600 border-indigo-400 text-white scale-[1.01] shadow-2xl shadow-indigo-600/40'
            : 'bg-indigo-600/20 border-indigo-500/30 text-white hover:bg-indigo-600/30 hover:border-indigo-500/60'
        }`}
      >
        <div className="w-16 h-16 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-600/40">
          <Upload className="w-8 h-8" />
        </div>

        <div className="space-y-1.5">
          <h3 className="font-bold text-white text-lg tracking-tight">
            Drag & Drop Files or <span className="text-amber-400 font-extrabold">Folders</span>
          </h3>
          <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
            Drop entire directories or select files for auto-archived zero-cost P2P LAN sharing.
          </p>
        </div>

        {/* Quick Capture Actions */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex flex-wrap items-center justify-center gap-2.5 pt-2 w-full max-w-lg"
        >
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="flex-1 min-w-[120px] px-3.5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-amber-400" />
            <span>Folder Drop</span>
          </button>

          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className="flex-1 min-w-[120px] px-3.5 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-all border border-slate-700/60 hover:border-indigo-500/50 cursor-pointer"
          >
            <ImageIcon className="w-4 h-4 text-emerald-400" />
            <span>Photos</span>
          </button>

          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="flex-1 min-w-[120px] px-3.5 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-all border border-slate-700/60 hover:border-indigo-500/50 cursor-pointer"
          >
            <Camera className="w-4 h-4 text-indigo-400" />
            <span>Camera</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 min-w-[120px] px-3.5 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-all border border-slate-700/60 hover:border-indigo-500/50 cursor-pointer"
          >
            <FileUp className="w-4 h-4 text-purple-400" />
            <span>Files</span>
          </button>
        </div>
      </div>

      {/* Upload Progress Tracker */}
      {uploadsProgress.length > 0 && (
        <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-5 space-y-3 backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest">
              Live Transfers ({uploadsProgress.length})
            </h4>
            {activeUploads.length > 0 && (
              <span className="text-xs font-semibold text-indigo-400 animate-pulse flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                Transferring P2P...
              </span>
            )}
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {uploadsProgress.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-slate-800/40 border border-slate-700/50 text-xs space-y-2"
              >
                <div className="flex items-center justify-between font-semibold text-slate-200">
                  <span className="truncate max-w-[220px] sm:max-w-md">{item.fileName}</span>
                  <div className="flex items-center gap-2 text-slate-400 shrink-0 font-mono text-[11px]">
                    <span>{formatBytes(item.bytesUploaded)} / {formatBytes(item.fileSize)}</span>
                    {item.status === 'completed' && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    )}
                    {item.status === 'error' && (
                      <AlertCircle className="w-4 h-4 text-rose-400" />
                    )}
                  </div>
                </div>

                {item.status === 'uploading' && (
                  <div>
                    <div className="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 transition-all duration-200 rounded-full"
                        style={{ width: `${item.percentage}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-400 mt-1 font-mono">
                      <span>{item.percentage}%</span>
                      <span>{formatBytes(item.speedBytesPerSec)}/s</span>
                    </div>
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
