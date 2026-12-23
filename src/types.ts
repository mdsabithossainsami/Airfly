export type DeviceType = 'pc' | 'mobile' | 'tablet';

export type FileCategory = 'image' | 'video' | 'audio' | 'document' | 'archive' | 'other';


export interface SharedFile {
  id: string;
  name: string;
  originalName: string;
  size: number;
  mimeType: string;
  category: FileCategory;
  uploadedAt: string;
  uploaderId: string;
  uploaderName: string;
  uploaderDevice: string;
  uploaderDeviceType: DeviceType;
  downloads: number;
}

export interface ConnectedDevice {
  id: string;
  name: string;
  deviceType: DeviceType;
  os: string;
  ip: string;
  joinedAt: string;
}

export interface ClipboardItem {
  id: string;
  text: string;
  type: 'text' | 'url' | 'code';
  createdAt: string;
  uploaderName: string;
  uploaderDeviceType: DeviceType;
}

export interface NetworkInfo {
  hostname: string;
  /** Name of the computer running Airfly, as chosen in the app */
  name?: string;
  ips: string[];
  port: number;
  appUrl: string;
  version?: string;
  /** True when Airfly runs as the desktop app */
  desktopApp?: boolean;
  /** True when this browser runs on the computer that hosts Airfly */
  isHost?: boolean;
  timestamp: string;
}

export interface TransferRecord {
  id: string;
  kind: 'upload' | 'download' | 'zip';
  fileName: string;
  fileCount: number;
  bytes: number;
  durationMs: number;
  speedBps: number;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  at: string;
}

export interface TransferStats {
  uploadedBytes: number;
  downloadedBytes: number;
  uploads: number;
  downloads: number;
  totalBytes: number;
  transfers: number;
  averageSpeedBps: number;
  peakSpeedBps: number;
  since: string;
}

export interface StorageInfo {
  total: number;
  free: number;
  used: number;
  sharedBytes: number;
  fileCount: number;
  byCategory: Partial<Record<FileCategory, { count: number; bytes: number }>>;
  folder: string | null;
}

export interface UploadProgress {
  id: string;
  fileName: string;
  fileSize: number;
  bytesUploaded: number;
  percentage: number;
  speedBytesPerSec: number;
  status: 'queued' | 'uploading' | 'completed' | 'error';
  errorMessage?: string;
}

export type FilterTab = 'all' | FileCategory | 'clipboard';

export interface UpdateInfo {
  current: string;
  latest: string | null;
  available: boolean;
  url: string;
}
