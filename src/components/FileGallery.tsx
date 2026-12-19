import React, { useState } from 'react';
import { 
  FileText, Image as ImageIcon, Film, Music, Archive, File, Download, 
  Trash2, Eye, Search, CheckSquare, Square, FolderDown, 
  Grid, List
} from 'lucide-react';
import { FilterTab, SharedFile, FileCategory } from '../types';
import { formatBytes, formatTimeAgo } from '../utils/device';

interface FileGalleryProps {
  files: SharedFile[];
  activeTab: FilterTab;
  onTabChange: (tab: FilterTab) => void;
  onDownloadFile: (file: SharedFile) => void;
  onDownloadZip: (fileIds: string[]) => void;
  onDeleteFile: (id: string) => void;
  onDeleteMultipleFiles: (ids: string[]) => void;
  onOpenPhotoLightbox: (fileId: string) => void;
  /** Extra query string (e.g. the access PIN) for preview URLs */
  previewQuery?: string;
}

export const FileGallery: React.FC<FileGalleryProps> = ({
  files,
  activeTab,
  onTabChange,
  onDownloadFile,
  onDownloadZip,
  onDeleteFile,
  onDeleteMultipleFiles,
  onOpenPhotoLightbox,
  previewQuery = '',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);

  // Filter files by tab and search
  const filteredFiles = files.filter((file) => {
    if (activeTab !== 'all' && activeTab !== 'clipboard' && file.category !== activeTab) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        file.originalName.toLowerCase().includes(q) ||
        file.uploaderName.toLowerCase().includes(q) ||
        file.mimeType.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleSelectAll = () => {
    if (selectedFileIds.length === filteredFiles.length) {
      setSelectedFileIds([]);
    } else {
      setSelectedFileIds(filteredFiles.map((f) => f.id));
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedFileIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const getFileIcon = (category: FileCategory) => {
    switch (category) {
      case 'image':
        return <ImageIcon className="w-5 h-5 text-indigo-400" />;
      case 'video':
        return <Film className="w-5 h-5 text-purple-400" />;
      case 'audio':
        return <Music className="w-5 h-5 text-pink-400" />;
      case 'document':
        return <FileText className="w-5 h-5 text-emerald-400" />;
      case 'archive':
        return <Archive className="w-5 h-5 text-amber-400" />;
      default:
        return <File className="w-5 h-5 text-slate-400" />;
    }
  };

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All Files', count: files.length },
    { id: 'image', label: 'Photos', count: files.filter((f) => f.category === 'image').length },
    { id: 'video', label: 'Videos', count: files.filter((f) => f.category === 'video').length },
    { id: 'document', label: 'Docs', count: files.filter((f) => f.category === 'document').length },
    { id: 'archive', label: 'Archives', count: files.filter((f) => f.category === 'archive').length },
  ];

  return (
    <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-6 shadow-sm backdrop-blur-xs space-y-5">
      {/* Top Filter Tabs & Search */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        {/* Category Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-700/50'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono ${
                  activeTab === tab.id
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-700 text-slate-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search & View Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {filteredFiles.length > 0 && (
            <button
              onClick={() => onDownloadZip(filteredFiles.map((f) => f.id))}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-indigo-600/30 transition-all cursor-pointer"
              title="Download all listed files auto-compressed as a single ZIP archive"
            >
              <FolderDown className="w-4 h-4 text-indigo-200" />
              <span>Download All as ZIP</span>
            </button>
          )}

          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search shared files..."
              className="w-full pl-9 pr-3 py-2 bg-slate-800/80 border border-slate-700/60 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 shrink-0">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bulk Action Toolbar */}
      {filteredFiles.length > 0 && (
        <div className="flex items-center justify-between text-xs bg-slate-800/40 px-4 py-3 rounded-2xl border border-slate-800">
          <button
            onClick={handleSelectAll}
            className="flex items-center gap-2 font-bold text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {selectedFileIds.length === filteredFiles.length ? (
              <CheckSquare className="w-4 h-4 text-indigo-400" />
            ) : (
              <Square className="w-4 h-4 text-slate-500" />
            )}
            <span>
              {selectedFileIds.length > 0
                ? `Selected ${selectedFileIds.length} of ${filteredFiles.length}`
                : 'Select All'}
            </span>
          </button>

          {selectedFileIds.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onDownloadZip(selectedFileIds)}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md shadow-indigo-600/30 transition-colors cursor-pointer"
              >
                <FolderDown className="w-3.5 h-3.5" />
                <span>Download ZIP</span>
              </button>
              <button
                onClick={() => {
                  onDeleteMultipleFiles(selectedFileIds);
                  setSelectedFileIds([]);
                }}
                className="px-3.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Files Display */}
      {filteredFiles.length === 0 ? (
        <div className="py-12 text-center bg-slate-800/20 rounded-2xl border border-dashed border-slate-800 space-y-2">
          <p className="text-sm font-bold text-slate-300">
            No files shared yet
          </p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Drag and drop files from your PC or upload photos directly from your mobile phone!
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredFiles.map((file) => {
            const isSelected = selectedFileIds.includes(file.id);
            const isImage = file.category === 'image';
            const previewUrl = `/api/files/${file.id}/preview${previewQuery}`;

            return (
              <div
                key={file.id}
                className={`group relative rounded-2xl border transition-all overflow-hidden flex flex-col justify-between bg-slate-800/40 backdrop-blur-xs ${
                  isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-500/30 shadow-lg'
                    : 'border-slate-700/50 hover:border-slate-600 hover:bg-slate-800/60'
                }`}
              >
                {/* Checkbox overlay */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleSelect(file.id);
                  }}
                  className="absolute top-2.5 left-2.5 z-10 p-1.5 rounded-xl bg-slate-900/80 backdrop-blur-xs text-slate-200 border border-slate-700 cursor-pointer"
                >
                  {isSelected ? (
                    <CheckSquare className="w-4 h-4 text-indigo-400" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-500 opacity-60 group-hover:opacity-100" />
                  )}
                </button>

                {/* Media Preview or Icon Header */}
                <div
                  onClick={() => {
                    if (isImage) onOpenPhotoLightbox(file.id);
                  }}
                  className={`relative w-full overflow-hidden bg-slate-900/80 flex items-center justify-center cursor-pointer ${
                    isImage ? 'h-44' : 'h-28'
                  }`}
                >
                  {isImage ? (
                    <img
                      src={previewUrl}
                      alt={file.originalName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                  ) : file.category === 'video' ? (
                    <div className="flex flex-col items-center gap-2 text-purple-400">
                      <Film className="w-10 h-10" />
                      <span className="text-[10px] uppercase font-mono font-bold tracking-wider px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/20">
                        Video
                      </span>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-slate-800 border border-slate-700/60">
                      {getFileIcon(file.category)}
                    </div>
                  )}

                  {isImage && (
                    <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="p-3 rounded-full bg-indigo-600 text-white shadow-xl">
                        <Eye className="w-5 h-5" />
                      </span>
                    </div>
                  )}
                </div>

                {/* File Details */}
                <div className="p-4 space-y-2.5">
                  <div className="min-w-0">
                    <h4
                      onClick={() => isImage && onOpenPhotoLightbox(file.id)}
                      className="font-bold text-xs text-white truncate cursor-pointer hover:text-indigo-400 transition-colors"
                      title={file.originalName}
                    >
                      {file.originalName}
                    </h4>
                    <div className="text-[11px] text-slate-400 flex items-center justify-between mt-1 font-mono">
                      <span>{formatBytes(file.size)}</span>
                      <span>{formatTimeAgo(file.uploadedAt)}</span>
                    </div>
                  </div>

                  {/* Uploader Footer */}
                  <div className="pt-2.5 border-t border-slate-700/50 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="truncate max-w-[120px] text-slate-400 font-medium">By {file.uploaderName}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => onDownloadFile(file)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white transition-colors cursor-pointer border border-slate-700/50"
                        title="Download file"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteFile(file.id)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                        title="Delete file"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* LIST VIEW */
        <div className="overflow-x-auto rounded-2xl border border-slate-800">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 uppercase tracking-wider font-bold border-b border-slate-800 text-[11px]">
              <tr>
                <th className="p-3.5 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={selectedFileIds.length === filteredFiles.length && filteredFiles.length > 0}
                    onChange={handleSelectAll}
                    className="rounded"
                  />
                </th>
                <th className="p-3.5">File Name</th>
                <th className="p-3.5">Size</th>
                <th className="p-3.5 hidden sm:table-cell">Uploaded By</th>
                <th className="p-3.5 hidden md:table-cell">Date</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 bg-slate-900/20">
              {filteredFiles.map((file) => {
                const isSelected = selectedFileIds.includes(file.id);
                return (
                  <tr
                    key={file.id}
                    className={`hover:bg-slate-800/40 transition-colors ${
                      isSelected ? 'bg-indigo-950/30' : ''
                    }`}
                  >
                    <td className="p-3.5 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleSelect(file.id)}
                        className="rounded"
                      />
                    </td>
                    <td className="p-3.5 font-bold text-white">
                      <div className="flex items-center gap-3">
                        {getFileIcon(file.category)}
                        <span
                          onClick={() => file.category === 'image' && onOpenPhotoLightbox(file.id)}
                          className="truncate max-w-xs cursor-pointer hover:text-indigo-400 transition-colors"
                        >
                          {file.originalName}
                        </span>
                      </div>
                    </td>
                    <td className="p-3.5 font-mono text-slate-400">{formatBytes(file.size)}</td>
                    <td className="p-3.5 hidden sm:table-cell text-slate-300">{file.uploaderName}</td>
                    <td className="p-3.5 hidden md:table-cell text-slate-400 font-mono">
                      {formatTimeAgo(file.uploadedAt)}
                    </td>
                    <td className="p-3.5 text-right space-x-1">
                      {file.category === 'image' && (
                        <button
                          onClick={() => onOpenPhotoLightbox(file.id)}
                          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
                          title="Preview Photo"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => onDownloadFile(file)}
                        className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
                        title="Download"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteFile(file.id)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
