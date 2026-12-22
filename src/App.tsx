import React, { useEffect, useState, useRef } from 'react';
import { Share2, Wifi, Camera, HardDrive, History } from 'lucide-react';
import { Header } from './components/Header';
import { QrModal } from './components/QrModal';
import { DeviceRadar } from './components/DeviceRadar';
import { UploadZone } from './components/UploadZone';
import { FileGallery } from './components/FileGallery';
import { LanClipboard } from './components/LanClipboard';
import { PhotoLightbox } from './components/PhotoLightbox';
import { StorageStats } from './components/StorageStats';
import { BluetoothTransfer } from './components/BluetoothTransfer';
import { NetworkScanner } from './components/NetworkScanner';
import { CameraShare } from './components/CameraShare';
import { ShareHistory } from './components/ShareHistory';
import { PinModal } from './components/PinModal';
import { MinimalMode } from './components/MinimalMode';
import { 
  ConnectedDevice, SharedFile, ClipboardItem, NetworkInfo, 
  UploadProgress, FilterTab, ConnectionMode, ShareHistoryItem 
} from './types';
import { detectDeviceDetails, formatBytes } from './utils/device';
import { playSuccessChime, playPopChime, playAlertChime, setSoundEnabled } from './utils/sound';

export default function App() {
  const [currentDevice, setCurrentDevice] = useState(() => detectDeviceDetails());
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [connectedDevices, setConnectedDevices] = useState<ConnectedDevice[]>([]);
  const [sharedFiles, setSharedFiles] = useState<SharedFile[]>([]);
  const [clipboardItems, setClipboardItems] = useState<ClipboardItem[]>([]);
  const [uploadsProgress, setUploadsProgress] = useState<UploadProgress[]>([]);
  
  // Sound & PIN Security & Minimal Mode States
  const [soundEnabledState, setSoundEnabledState] = useState(true);
  const [pinProtected, setPinProtected] = useState(false);
  // PIN this browser has verified with the server (kept for the browser session only)
  const [verifiedPin, setVerifiedPinState] = useState<string | null>(() => sessionStorage.getItem('airfly_pin'));
  const setVerifiedPin = (pin: string | null) => {
    if (pin) sessionStorage.setItem('airfly_pin', pin);
    else sessionStorage.removeItem('airfly_pin');
    setVerifiedPinState(pin);
  };
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isSettingPinModal, setIsSettingPinModal] = useState(false);
  const [pendingPinCallback, setPendingPinCallback] = useState<((pin: string) => void) | null>(null);
  const [isMinimalMode, setIsMinimalMode] = useState(false);

  const [historyItems, setHistoryItems] = useState<ShareHistoryItem[]>([]);

  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('wifi');
  const [mainSection, setMainSection] = useState<'files' | 'devices' | 'tools' | 'storage' | 'history'>('files');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState<boolean>(false);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const scannerRef = useRef<HTMLDivElement | null>(null);

  const toggleSound = () => {
    const next = !soundEnabledState;
    setSoundEnabledState(next);
    setSoundEnabled(next);
    if (next) playPopChime();
    showToast(next ? 'Sound push notifications enabled' : 'Sound notifications muted');
  };

  const disablePin = (currentPin: string) => {
    fetch('/api/pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: null, currentPin }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('PIN rejected');
        setPinProtected(false);
        setVerifiedPin(null);
        showToast('PIN Protection disabled for LAN transfers');
        playPopChime();
      })
      .catch(() => {
        setVerifiedPin(null);
        showToast('Could not disable PIN. Please verify the PIN again.');
        playAlertChime();
      });
  };

  const handleOpenPinSettings = () => {
    if (!pinProtected) {
      setIsSettingPinModal(true);
      setIsPinModalOpen(true);
      playAlertChime();
    } else if (verifiedPin) {
      disablePin(verifiedPin);
    } else {
      // Ask for the current PIN first, then turn protection off
      playAlertChime();
      setPendingPinCallback(() => (pin: string) => disablePin(pin));
      setIsSettingPinModal(false);
      setIsPinModalOpen(true);
    }
  };

  // Called when the server rejects a request because the PIN is missing or wrong
  const handlePinRejected = () => {
    setVerifiedPin(null);
    showToast('PIN required. Please enter the Airfly PIN.');
    playAlertChime();
  };

  const recordHistoryItem = (item: Omit<ShareHistoryItem, 'id' | 'timestamp' | 'status'>) => {
    const newLog: ShareHistoryItem = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toISOString(),
      status: 'completed',
      ...item,
    };
    setHistoryItems((prev) => [newLog, ...prev]);
  };

  // Show auto-expiring toast notifications
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Check PIN if protection active
  // `action` receives the PIN to send to the server (null when protection is off)
  const requirePinProtection = (action: (pin: string | null) => void) => {
    if (pinProtected && !verifiedPin) {
      playAlertChime();
      setPendingPinCallback(() => action);
      setIsSettingPinModal(false);
      setIsPinModalOpen(true);
    } else {
      action(pinProtected ? verifiedPin : null);
    }
  };

  const pinQuery = pinProtected && verifiedPin ? `?pin=${encodeURIComponent(verifiedPin)}` : '';

  // Auto detect offline state & fallback to Bluetooth mode
  useEffect(() => {
    const handleOffline = () => {
      setConnectionMode('bluetooth');
      showToast('Wi-Fi connection unavailable — switched to Bluetooth Mode!');
    };

    const handleOnline = () => {
      setConnectionMode('wifi');
      showToast('Wi-Fi reconnected — LAN Mode restored.');
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Scroll to network scanner
  const handleScrollToScanner = () => {
    setMainSection('devices');
    setTimeout(() => {
      if (scannerRef.current) {
        scannerRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  };

  // 1. Fetch LAN Network Info
  useEffect(() => {
    fetch('/api/network-info')
      .then((res) => res.json())
      .then((data: NetworkInfo) => setNetworkInfo(data))
      .catch((err) => console.error('Error fetching network info:', err));
  }, []);

  // 2. Establish WebSocket Connection
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let closedByEffect = false;

    const connect = () => {
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      // Join device profile
      ws.send(
        JSON.stringify({
          type: 'device:join',
          device: currentDevice,
        })
      );
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);

        switch (msg.type) {
          case 'init:state':
            setConnectedDevices(msg.devices || []);
            setSharedFiles(msg.files || []);
            setClipboardItems(msg.clipboard || []);
            setPinProtected(Boolean(msg.pinEnabled));
            if (!msg.pinEnabled) setVerifiedPin(null);
            break;

          case 'pin:updated':
            setPinProtected(Boolean(msg.enabled));
            if (!msg.enabled) setVerifiedPin(null);
            break;

          case 'devices:updated':
            setConnectedDevices(msg.devices || []);
            break;

          case 'files:added':
            setSharedFiles((prev) => {
              const newFiles = msg.files as SharedFile[];
              const existingIds = new Set(prev.map((f) => f.id));
              const filtered = newFiles.filter((f) => !existingIds.has(f.id));
              if (filtered.length > 0) {
                showToast(`New file shared over LAN: ${filtered[0].originalName}`);
                playSuccessChime();
              }
              return [...filtered, ...prev];
            });
            break;

          case 'file:deleted':
            setSharedFiles((prev) => prev.filter((f) => f.id !== msg.fileId));
            break;

          case 'clipboard:added':
            setClipboardItems((prev) => [msg.item, ...prev.filter((c) => c.id !== msg.item.id)]);
            showToast(`New LAN clip shared by ${msg.item.uploaderName}`);
            playPopChime();
            break;

          case 'clipboard:deleted':
            setClipboardItems((prev) => prev.filter((c) => c.id !== msg.id));
            break;

          case 'direct:incoming-transfer':
            showToast(`Direct transfer request from ${msg.fromDevice?.name || 'LAN device'}`);
            playAlertChime();
            break;

          default:
            break;
        }
      } catch (err) {
        console.error('Error processing WS message:', err);
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      // Try to reconnect if the server restarted or the network dropped
      if (!closedByEffect) {
        reconnectTimer = setTimeout(connect, 2000);
      }
    };
    };

    connect();

    return () => {
      closedByEffect = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [currentDevice.id]);

  // Update profile handler
  const handleUpdateDeviceName = (newName: string) => {
    const updated = { ...currentDevice, name: newName };
    setCurrentDevice(updated);
    localStorage.setItem('lanshare_device_name', newName);

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'device:update-profile',
          name: newName,
          deviceType: currentDevice.deviceType,
        })
      );
    }
  };

  // Upload Files Handler with XHR Progress
  const handleUploadFiles = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    fileArray.forEach((file) => {
      const uploadId = Date.now().toString() + Math.random().toString(36).substring(2, 6);
      
      const newProgress: UploadProgress = {
        id: uploadId,
        fileName: file.name,
        fileSize: file.size,
        bytesUploaded: 0,
        percentage: 0,
        speedBytesPerSec: 0,
        status: 'uploading',
      };

      setUploadsProgress((prev) => [newProgress, ...prev]);

      const formData = new FormData();
      formData.append('files', file);
      formData.append('uploaderId', currentDevice.id);
      formData.append('uploaderName', currentDevice.name);
      formData.append('uploaderDevice', currentDevice.name);
      formData.append('uploaderDeviceType', currentDevice.deviceType);

      const xhr = new XMLHttpRequest();
      let startTime = Date.now();

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const elapsedTime = (Date.now() - startTime) / 1000;
          const speed = elapsedTime > 0 ? e.loaded / elapsedTime : 0;
          const percentage = Math.round((e.loaded / e.total) * 100);

          setUploadsProgress((prev) =>
            prev.map((item) =>
              item.id === uploadId
                ? {
                    ...item,
                    bytesUploaded: e.loaded,
                    percentage,
                    speedBytesPerSec: speed,
                  }
                : item
            )
          );
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          setUploadsProgress((prev) =>
            prev.map((item) =>
              item.id === uploadId ? { ...item, status: 'completed', percentage: 100 } : item
            )
          );
          playSuccessChime();
          recordHistoryItem({
            title: file.name,
            sizeBytes: file.size,
            type: file.type.startsWith('image/') ? 'photo' : 'file',
            direction: 'sent',
            channel: connectionMode === 'bluetooth' ? 'Bluetooth BLE' : 'Wi-Fi LAN',
            targetDeviceName: 'LAN Connected Peers',
          });
          setTimeout(() => {
            setUploadsProgress((prev) => prev.filter((item) => item.id !== uploadId));
          }, 3000);
        } else {
          setUploadsProgress((prev) =>
            prev.map((item) =>
              item.id === uploadId ? { ...item, status: 'error', errorMessage: 'Upload failed' } : item
            )
          );
        }
      };

      xhr.onerror = () => {
        setUploadsProgress((prev) =>
          prev.map((item) =>
            item.id === uploadId ? { ...item, status: 'error', errorMessage: 'Network error' } : item
          )
        );
      };

      xhr.open('POST', '/api/upload');
      xhr.send(formData);
    });
  };

  // Download single file
  const handleDownloadFile = (file: SharedFile) => {
    requirePinProtection((pin) => {
      const link = document.createElement('a');
      link.href = `/api/files/${file.id}/download${pin ? `?pin=${encodeURIComponent(pin)}` : ''}`;
      link.download = file.originalName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      playSuccessChime();
    });
  };

  // Bulk ZIP download
  const handleDownloadZip = (fileIds: string[]) => {
    requirePinProtection((pin) => {
      fetch('/api/zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(pin ? { 'x-airfly-pin': pin } : {}) },
        body: JSON.stringify({ fileIds }),
      })
        .then((res) => {
          if (res.status === 403) {
            handlePinRejected();
            throw new Error('PIN required');
          }
          if (!res.ok) throw new Error(`ZIP request failed (${res.status})`);
          return res.blob();
        })
        .then((blob) => {
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `Airfly_Files_${Date.now()}.zip`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
          playSuccessChime();
        })
        .catch((err) => console.error('ZIP download error:', err));
    });
  };

  // Delete file
  const deleteFiles = (ids: string[], pin: string | null) => {
    ids.forEach((id) => {
      fetch(`/api/files/${id}`, {
        method: 'DELETE',
        headers: pin ? { 'x-airfly-pin': pin } : {},
      })
        .then((res) => {
          if (res.status === 403) handlePinRejected();
        })
        .catch((err) => console.error('Delete file error:', err));
    });
  };

  const handleDeleteFile = (id: string) => {
    requirePinProtection((pin) => deleteFiles([id], pin));
  };

  // Delete multiple files
  const handleDeleteMultipleFiles = (ids: string[]) => {
    requirePinProtection((pin) => deleteFiles(ids, pin));
  };

  // Add Clipboard item
  const handleAddClip = (text: string) => {
    fetch('/api/clipboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        uploaderName: currentDevice.name,
        uploaderDeviceType: currentDevice.deviceType,
      }),
    }).then(() => playPopChime())
    .catch((err) => console.error('Add clip error:', err));
  };

  // Delete Clipboard item
  const handleDeleteClip = (id: string) => {
    fetch(`/api/clipboard/${id}`, { method: 'DELETE' }).catch((err) =>
      console.error('Delete clip error:', err)
    );
  };

  const totalSizeBytes = sharedFiles.reduce((acc, f) => acc + f.size, 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col font-sans selection:bg-indigo-600 selection:text-white">
      {/* Toast Notification Popup */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl text-xs font-bold border border-indigo-500/40 animate-in slide-in-from-bottom-5 duration-200 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping"></span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <Header
        currentDevice={currentDevice}
        onUpdateDeviceName={handleUpdateDeviceName}
        connectedDevices={connectedDevices}
        onOpenQrModal={() => setIsQrModalOpen(true)}
        totalSharedFilesCount={sharedFiles.length}
        totalSharedSizeFormatted={formatBytes(totalSizeBytes)}
        isConnected={isConnected}
        connectionMode={connectionMode}
        onToggleConnectionMode={(mode) => setConnectionMode(mode)}
        onOpenNetworkScanner={handleScrollToScanner}
        soundEnabled={soundEnabledState}
        onToggleSound={toggleSound}
        pinProtected={pinProtected}
        onOpenPinSettings={handleOpenPinSettings}
        isMinimalMode={isMinimalMode}
        onToggleMinimalMode={() => setIsMinimalMode(!isMinimalMode)}
      />

      {/* MINIMAL MODE OR FULL BENTO DASHBOARD */}
      {isMinimalMode ? (
        <MinimalMode
          onUploadFiles={handleUploadFiles}
          connectedDevices={connectedDevices}
          currentDeviceName={currentDevice.name}
          connectionMode={connectionMode}
          pinProtected={pinProtected}
          onOpenPinSettings={handleOpenPinSettings}
          soundEnabled={soundEnabledState}
          onToggleSound={toggleSound}
          onExpandFullMode={() => setIsMinimalMode(false)}
          uploadsProgress={uploadsProgress}
          totalFilesCount={sharedFiles.length}
          showToast={showToast}
        />
      ) : (
        /* Bento Grid Layout Main Body */
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Navigation Category Switcher Bar */}
          <div className="flex items-center justify-between bg-slate-900/90 border border-slate-800 p-1.5 rounded-2xl backdrop-blur-md overflow-x-auto no-scrollbar gap-1.5 shadow-xl">
            <button
              onClick={() => setMainSection('files')}
              className={`flex-1 min-w-[140px] px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                mainSection === 'files'
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Share2 className="w-4 h-4" />
              <span>Files & Upload</span>
              {sharedFiles.length > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-indigo-950 text-indigo-300 rounded-full font-mono font-semibold">
                  {sharedFiles.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setMainSection('devices')}
              className={`flex-1 min-w-[140px] px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                mainSection === 'devices'
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Wifi className="w-4 h-4" />
              <span>Network & Devices</span>
              <span className="px-2 py-0.5 text-[10px] bg-slate-800 text-emerald-400 rounded-full font-mono font-semibold">
                {connectedDevices.length}
              </span>
            </button>

            <button
              onClick={() => setMainSection('tools')}
              className={`flex-1 min-w-[140px] px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                mainSection === 'tools'
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Camera & Clipboard</span>
              {clipboardItems.length > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-purple-950 text-purple-300 rounded-full font-mono font-semibold">
                  {clipboardItems.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setMainSection('storage')}
              className={`flex-1 min-w-[140px] px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                mainSection === 'storage'
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <HardDrive className="w-4 h-4" />
              <span>Storage Meter</span>
            </button>

            <button
              onClick={() => setMainSection('history')}
              className={`flex-1 min-w-[140px] px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                mainSection === 'history'
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Transfer History</span>
              {historyItems.length > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-slate-800 text-indigo-300 rounded-full font-mono font-semibold">
                  {historyItems.length}
                </span>
              )}
            </button>
          </div>

          {/* SECTION 1: FILES & UPLOAD */}
          {mainSection === 'files' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Upload Zone & Device Radar */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7">
                  <UploadZone
                    onUploadFiles={handleUploadFiles}
                    uploadsProgress={uploadsProgress}
                  />
                </div>
                <div className="lg:col-span-5 flex flex-col">
                  <DeviceRadar
                    devices={connectedDevices}
                    currentDeviceId={currentDevice.id}
                    onSelectDeviceForTransfer={(targetDev) => {
                      showToast(`Selected ${targetDev.name} for direct transfer!`);
                    }}
                  />
                </div>
              </div>

              {/* Shared Files Gallery */}
              <FileGallery
                files={sharedFiles}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                onDownloadFile={handleDownloadFile}
                onDownloadZip={handleDownloadZip}
                onDeleteFile={handleDeleteFile}
                onDeleteMultipleFiles={handleDeleteMultipleFiles}
                onOpenPhotoLightbox={(id) => setActivePhotoId(id)}
                previewQuery={pinQuery}
              />
            </div>
          )}

          {/* SECTION 2: NETWORK & DEVICES */}
          {mainSection === 'devices' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div ref={scannerRef}>
                <NetworkScanner
                  onSelectDeviceForTransfer={(ip, hostname) => {
                    showToast(`Targeted ${hostname} (${ip}) for direct LAN transfer`);
                  }}
                  showToast={showToast}
                />
              </div>

              <BluetoothTransfer
                connectionMode={connectionMode}
                onToggleConnectionMode={(mode) => setConnectionMode(mode)}
                onRecordHistoryLog={(item) => recordHistoryItem(item)}
                showToast={showToast}
              />

              <DeviceRadar
                devices={connectedDevices}
                currentDeviceId={currentDevice.id}
                onSelectDeviceForTransfer={(targetDev) => {
                  showToast(`Selected ${targetDev.name} for direct transfer!`);
                }}
              />
            </div>
          )}

          {/* SECTION 3: CAMERA & CLIPBOARD */}
          {mainSection === 'tools' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <CameraShare
                onSharePhotoFile={(file) => {
                  handleUploadFiles([file]);
                  showToast(`Shared camera photo over LAN!`);
                }}
                onAddClipboardText={handleAddClip}
                showToast={showToast}
              />

              <LanClipboard
                items={clipboardItems}
                onAddClip={handleAddClip}
                onDeleteClip={handleDeleteClip}
              />
            </div>
          )}

          {/* SECTION 4: STORAGE METER */}
          {mainSection === 'storage' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <StorageStats
                totalFilesCount={sharedFiles.length}
                totalSizeBytes={totalSizeBytes}
                activeDevicesCount={connectedDevices.length}
                sharedFiles={sharedFiles}
                showToast={showToast}
              />
            </div>
          )}

          {/* SECTION 5: TRANSFER HISTORY */}
          {mainSection === 'history' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <ShareHistory
                historyItems={historyItems}
                onClearHistory={() => setHistoryItems([])}
                showToast={showToast}
              />
            </div>
          )}
        </main>
      )}

      {/* PIN Verification & Configuration Modal */}
      <PinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onVerify={(pin) =>
          fetch('/api/pin/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin }),
          })
            .then((res) => res.json())
            .then((data) => Boolean(data.ok))
        }
        isSettingPin={isSettingPinModal}
        title={isSettingPinModal ? 'Set 4-Digit Security PIN' : 'Enter Airfly Security PIN'}
        description={
          isSettingPinModal
            ? 'Set a 4-digit PIN required before downloading or receiving files.'
            : 'PIN verification active. Enter your PIN to proceed.'
        }
        onPinConfigured={(newPin) => {
          fetch('/api/pin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: newPin, currentPin: verifiedPin }),
          })
            .then((res) => {
              if (!res.ok) throw new Error('PIN not saved');
              setVerifiedPin(newPin);
              setPinProtected(true);
              showToast('4-Digit Security PIN active on all devices!');
              playSuccessChime();
            })
            .catch(() => {
              showToast('Could not save the PIN. Please try again.');
              playAlertChime();
            });
        }}
        onSuccess={(pin) => {
          setVerifiedPin(pin);
          showToast('PIN Verified!');
          playSuccessChime();
          if (pendingPinCallback) {
            pendingPinCallback(pin);
            setPendingPinCallback(null);
          }
        }}
      />

      {/* Mobile QR Connection Modal */}
      <QrModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        networkInfo={networkInfo}
      />

      {/* Photo Lightbox Preview */}
      <PhotoLightbox
        files={sharedFiles}
        activeFileId={activePhotoId}
        onClose={() => setActivePhotoId(null)}
        onDownload={handleDownloadFile}
        previewQuery={pinQuery}
      />

      {/* Footer */}
      <footer className="border-t border-slate-900 py-8 text-center text-xs text-slate-500 font-mono uppercase tracking-widest">
        <p>Airfly • Ultra-Fast Offline P2P File, Photo & Clipboard Share</p>
      </footer>
    </div>
  );
}
