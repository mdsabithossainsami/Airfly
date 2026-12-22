import React, { useState } from 'react';
import { X, Download, ZoomIn, ZoomOut, RotateCw, Image as ImageIcon, Calendar } from 'lucide-react';
import { SharedFile } from '../types';
import { formatBytes, formatTimeAgo } from '../utils/device';

interface PhotoLightboxProps {
  files: SharedFile[];
  activeFileId: string | null;
  onClose: () => void;
  onDownload: (file: SharedFile) => void;
  /** Extra query string (e.g. the access PIN) for preview URLs */
  previewQuery?: string;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  files,
  activeFileId,
  onClose,
  onDownload,
  previewQuery = '',
}) => {
  const photoFiles = files.filter((f) => f.category === 'image');
  const currentIndex = photoFiles.findIndex((f) => f.id === activeFileId);
  const currentPhoto = photoFiles[currentIndex];

  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  if (!activeFileId || !currentPhoto) return null;

  const previewUrl = `/api/files/${currentPhoto.id}/preview${previewQuery}`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 animate-in fade-in duration-200">
      {/* Top Bar */}
      <div className="flex items-center justify-between text-white z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 rounded-xl">
            <ImageIcon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-sm sm:text-base truncate max-w-xs sm:max-w-md text-white">
              {currentPhoto.originalName}
            </h3>
            <p className="text-xs text-slate-400 flex items-center gap-2">
              <span>{formatBytes(currentPhoto.size)}</span>
              <span>•</span>
              <span>By {currentPhoto.uploaderName} ({currentPhoto.uploaderDevice})</span>
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setZoom((z) => Math.min(z + 0.25, 3))}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(z - 0.25, 0.5))}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
            title="Rotate"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDownload(currentPhoto)}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-md shadow-indigo-600/30 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Save Photo</span>
          </button>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Image Container */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden my-4">
        <img
          src={previewUrl}
          alt={currentPhoto.originalName}
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
            transition: 'transform 0.2s ease-out',
          }}
          className="max-h-full max-w-full object-contain rounded-2xl shadow-2xl select-none"
        />
      </div>

      {/* Bottom Bar / Gallery Navigation */}
      <div className="flex items-center justify-between text-slate-400 text-xs z-10">
        <div className="flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5" />
          <span>Shared {formatTimeAgo(currentPhoto.uploadedAt)}</span>
        </div>

        <div className="flex items-center gap-1 font-mono bg-slate-900/80 px-3.5 py-1.5 rounded-full border border-slate-800 text-slate-300">
          <span>{currentIndex + 1}</span>
          <span>/</span>
          <span>{photoFiles.length}</span>
        </div>
      </div>
    </div>
  );
};
