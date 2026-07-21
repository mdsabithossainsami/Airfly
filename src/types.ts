export type DeviceType = 'pc' | 'mobile' | 'tablet';

export type FileCategory = 'image' | 'video' | 'audio' | 'document' | 'archive' | 'other';

export type ConnectionMode = 'wifi' | 'bluetooth';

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
  ips: string[];
  port: number;
  appUrl: string;
  timestamp: string;
}

export interface UploadProgress {
  id: string;
  fileName: string;
  fileSize: number;
  bytesUploaded: number;
  percentage: number;
  speedBytesPerSec: number;
  status: 'uploading' | 'completed' | 'error';
  errorMessage?: string;
}

export type FilterTab = 'all' | FileCategory | 'clipboard';

// Bluetooth Device Types
export interface BluetoothDevice {
  id: string;
  name: string;
  rssi?: number;
  deviceType: DeviceType;
  connected: boolean;
  batteryLevel?: number;
  pairedAt?: string;
  vendor?: string;
}

// Network Subnet Scan Types
export interface NetworkScanDevice {
  ip: string;
  hostname: string;
  macVendor: string;
  deviceCategory: 'router' | 'pc' | 'mobile' | 'tablet' | 'tv' | 'iot' | 'printer' | 'other';
  latencyMs: number;
  isLanPeer: boolean;
  openPorts: number[];
  status: 'online' | 'active' | 'idle';
  lastSeen: string;
}

export interface NetworkScanResult {
  subnet: string;
  localIp: string;
  gatewayIp: string;
  totalDevicesCount: number;
  scanTimeMs: number;
  timestamp: string;
  devices: NetworkScanDevice[];
}

export interface WifiAccessPoint {
  ssid: string;
  bssid: string;
  rssi: number;
  signalPercentage: number;
  band: '2.4 GHz' | '5 GHz' | '6 GHz';
  channel: number;
  security: 'WPA3-Personal' | 'WPA2-PSK' | 'WPA2/WPA3 Hybrid' | 'Open';
  speedMbps: number;
  isConnected?: boolean;
}

export interface ShareHistoryItem {
  id: string;
  title: string;
  sizeBytes?: number;
  type: 'file' | 'photo' | 'clip' | 'bluetooth';
  direction: 'sent' | 'received';
  channel: 'Wi-Fi LAN' | 'Bluetooth BLE';
  timestamp: string;
  targetDeviceName?: string;
  status: 'completed' | 'failed';
}

