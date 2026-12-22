import React, { useEffect, useRef, useState } from 'react';
import { Share2, MonitorSmartphone, ClipboardList, Activity, HardDrive, Power } from 'lucide-react';
import { Header } from './components/Header';
import { QrModal } from './components/QrModal';
import { DeviceRadar } from './components/DeviceRadar';
import { UploadZone } from './components/UploadZone';
import { FileGallery } from './components/FileGallery';
import { LanClipboard } from './components/LanClipboard';
import { PhotoLightbox } from './components/PhotoLightbox';
import { StorageStats } from './components/StorageStats';
import { CameraShare } from './components/CameraShare';
import { ShareHistory } from './components/ShareHistory';
import { PinModal } from './components/PinModal';
import { MinimalMode } from './components/MinimalMode';
import { TransferSummary } from './components/TransferSummary';
import { RenameDeviceModal } from './components/RenameDeviceModal';
import { ConnectCard } from './components/ConnectCard';
import {
  ConnectedDevice,
  SharedFile,
  ClipboardItem,
  NetworkInfo,
  UploadProgress,
  FilterTab,
  TransferRecord,
  TransferStats,
} from './types';
import { detectDeviceDetails, formatBytes, formatSpeed } from './utils/device';
import { playSuccessChime, playPopChime, playAlertChime, setSoundEnabled } from './utils/sound';

type Section = 'files' | 'devices' | 'tools' | 'activity' | 'storage';

export default function App() {
  const [currentDevice, setCurrentDevice] = useState(() => detectDeviceDetails());
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [connectedDevices, setConnectedDevices] = useState<ConnectedDevice[]>([]);
  const [sharedFiles, setSharedFiles] = useState<SharedFile[]>([]);
  const [clipboardItems, setClipboardItems] = useState<ClipboardItem[]>([]);
  const [uploadsProgress, setUploadsProgress] = useState<UploadProgress[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [transferStats, setTransferStats] = useState<TransferStats | null>(null);

  // Sound, PIN and view settings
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
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [hasQuit, setHasQuit] = useState(false);

  const [mainSection, setMainSection] = useState<Section>('files');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState<boolean>(false);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Show auto-expiring toast notifications
  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMessage(null), 3500);
  };

  const toggleSound = () => {
    const next = !soundEnabledState;
    setSoundEnabledState(next);
    setSoundEnabled(next);
    if (next) playPopChime();
    showToast(next ? 'Sounds on' : 'Sounds muted');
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
        showToast('PIN protection turned off');
        playPopChime();
      })
      .catch(() => {
        setVerifiedPin(null);
        showToast('Could not turn off the PIN. Please enter the PIN again.');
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

  // 1. Network info (addresses for other devices, version, desktop app)
  useEffect(() => {
    fetch('/api/network-info')
      .then((res) => res.json())
      .then((data: NetworkInfo) => setNetworkInfo(data))
      .catch((err) => console.error('Error fetching network info:', err));
  }, []);

  // 2. Live connection to the server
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
        ws.send(JSON.stringify({ type: 'device:join', device: currentDevice }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          switch (msg.type) {
            case 'init:state':
              setConnectedDevices(msg.devices || []);
              setSharedFiles(msg.files || []);
              setClipboardItems(msg.clipboard || []);
              setTransfers(msg.transfers || []);
              setTransferStats(msg.transferStats || null);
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

            case 'transfer:logged':
              setTransfers((prev) => [msg.transfer, ...prev.filter((t) => t.id !== msg.transfer.id)].slice(0, 300));
              setTransferStats(msg.stats || null);
              break;

            case 'files:added':
              setSharedFiles((prev) => {
                const newFiles = msg.files as SharedFile[];
                const existingIds = new Set(prev.map((f) => f.id));
                const filtered = newFiles.filter((f) => !existingIds.has(f.id));
                if (filtered.length > 0 && filtered[0].uploaderId !== currentDevice.id) {
                  showToast(`${filtered[0].uploaderName} shared ${filtered[0].originalName}`);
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
              showToast(`New clip from ${msg.item.uploaderName}`);
              playPopChime();
              break;

            case 'clipboard:deleted':
              setClipboardItems((prev) => prev.filter((c) => c.id !== msg.id));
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

  // Rename this device everywhere
  const handleUpdateDeviceName = (newName: string) => {
    setCurrentDevice((prev) => ({ ...prev, name: newName }));
    localStorage.setItem('lanshare_device_name', newName);

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'device:update-profile', name: newName, deviceType: currentDevice.deviceType })
      );
    }
    showToast(`This device is now called "${newName}"`);
    playPopChime();
  };

  // Upload files with progress and speed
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
      formData.append('uploaderId', currentDevice.id);
      formData.append('uploaderName', currentDevice.name);
      formData.append('uploaderDevice', currentDevice.name);
      formData.append('uploaderDeviceType', currentDevice.deviceType);
      formData.append('files', file);

      const xhr = new XMLHttpRequest();
      const startTime = Date.now();

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const elapsedTime = (Date.now() - startTime) / 1000;
          const speed = elapsedTime > 0 ? e.loaded / elapsedTime : 0;
          const percentage = Math.round((e.loaded / e.total) * 100);

          setUploadsProgress((prev) =>
            prev.map((item) =>
              item.id === uploadId ? { ...item, bytesUploaded: e.loaded, percentage, speedBytesPerSec: speed } : item
            )
          );
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const seconds = Math.max((Date.now() - startTime) / 1000, 0.001);
          setUploadsProgress((prev) =>
            prev.map((item) => (item.id === uploadId ? { ...item, status: 'completed', percentage: 100 } : item))
          );
          showToast(`Sent ${file.name} · ${formatBytes(file.size)} at ${formatSpeed(file.size / seconds)}`);
          playSuccessChime();
          setTimeout(() => {
            setUploadsProgress((prev) => prev.filter((item) => item.id !== uploadId));
          }, 3000);
        } else {
          setUploadsProgress((prev) =>
            prev.map((item) => (item.id === uploadId ? { ...item, status: 'error', errorMessage: 'Upload failed' } : item))
          );
        }
      };

      xhr.onerror = () => {
        setUploadsProgress((prev) =>
          prev.map((item) => (item.id === uploadId ? { ...item, status: 'error', errorMessage: 'Network error' } : item))
        );
      };

      xhr.open('POST', '/api/upload');
      xhr.send(formData);
    });
  };

  const openLink = (href: string, downloadName?: string) => {
    const link = document.createElement('a');
    link.href = href;
    if (downloadName) link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download a single file
  const handleDownloadFile = (file: SharedFile) => {
    requirePinProtection((pin) => {
      const params = new URLSearchParams({ device: currentDevice.id });
      if (pin) params.set('pin', pin);
      openLink(`/api/files/${file.id}/download?${params.toString()}`, file.originalName);
      playSuccessChime();
    });
  };

  // Several files as one ZIP: a plain link, so it also works in the Android app
  const handleDownloadZip = (fileIds: string[]) => {
    requirePinProtection((pin) => {
      const params = new URLSearchParams({ ids: fileIds.join(','), device: currentDevice.id });
      if (pin) params.set('pin', pin);
      openLink(`/api/zip?${params.toString()}`);
      playSuccessChime();
    });
  };

  const deleteFiles = (ids: string[], pin: string | null) => {
    ids.forEach((id) => {
      fetch(`/api/files/${id}`, {
        method: 'DELETE',
        headers: pin ? { 'x-airfly-pin': pin } : {},
      })
        .then((res) => {
          if (res.status === 403) handlePinRejected();
          if (res.status === 429) showToast('Too many wrong PIN attempts. Please wait a moment.');
        })
        .catch((err) => console.error('Delete file error:', err));
    });
  };

  const handleDeleteFile = (id: string) => {
    requirePinProtection((pin) => deleteFiles([id], pin));
  };

  const handleDeleteMultipleFiles = (ids: string[]) => {
    requirePinProtection((pin) => deleteFiles(ids, pin));
  };

  const handleAddClip = (text: string) => {
    fetch('/api/clipboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, uploaderName: currentDevice.name, uploaderDeviceType: currentDevice.deviceType }),
    })
      .then((res) => {
        if (res.status === 413) showToast('That text is too long to share.');
        else playPopChime();
      })
      .catch((err) => console.error('Add clip error:', err));
  };

  const handleDeleteClip = (id: string) => {
    fetch(`/api/clipboard/${id}`, { method: 'DELETE' }).catch((err) => console.error('Delete clip error:', err));
  };

  // Quit the desktop app (only offered on the computer running it)
  const canQuit = Boolean(networkInfo?.desktopApp && networkInfo?.isHost);
  const handleQuit = () => {
    if (!window.confirm('Quit Airfly? Other devices will be disconnected.')) return;
    fetch('/api/shutdown', { method: 'POST' })
      .then(() => {
        setHasQuit(true);
        setTimeout(() => window.close(), 400);
      })
      .catch(() => showToast('Could not quit Airfly.'));
  };

  const totalSizeBytes = sharedFiles.reduce((acc, f) => acc + f.size, 0);
  const activeUploads = uploadsProgress.filter((u) => u.status === 'uploading');
  const liveSpeed = activeUploads.reduce((acc, u) => acc + u.speedBytesPerSec, 0);

  if (hasQuit) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 p-6 text-center text-slate-300">
        <Power className="h-10 w-10 text-slate-500" />
        <h1 className="text-2xl font-bold text-white">Airfly has stopped</h1>
        <p className="text-sm text-slate-400">You can close this window. Open Airfly again from the Desktop or Start Menu.</p>
      </div>
    );
  }

  const sections: { id: Section; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'files', label: 'Files', icon: <Share2 className="h-4 w-4" />, badge: sharedFiles.length || undefined },
    { id: 'devices', label: 'Devices', icon: <MonitorSmartphone className="h-4 w-4" />, badge: connectedDevices.length || undefined },
    { id: 'tools', label: 'Clipboard & Camera', icon: <ClipboardList className="h-4 w-4" />, badge: clipboardItems.length || undefined },
    { id: 'activity', label: 'Activity', icon: <Activity className="h-4 w-4" />, badge: transfers.length || undefined },
    { id: 'storage', label: 'Storage', icon: <HardDrive className="h-4 w-4" /> },
  ];

  return (
    <div className="relative flex min-h-screen flex-col bg-slate-950 font-sans text-slate-200 selection:bg-indigo-600 selection:text-white">
      {/* Soft background glow */}
      <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[28rem] w-[60rem] -translate-x-1/2 rounded-full bg-indigo-600/15 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-fuchsia-600/10 blur-3xl" />
      </div>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/95 px-4 py-3 text-sm font-semibold text-white shadow-2xl backdrop-blur sm:left-auto sm:right-6 sm:translate-x-0"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-400" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      <Header
        currentDevice={currentDevice}
        onOpenRename={() => setIsRenameOpen(true)}
        connectedCount={connectedDevices.length}
        onOpenQrModal={() => setIsQrModalOpen(true)}
        isConnected={isConnected}
        version={networkInfo?.version}
        soundEnabled={soundEnabledState}
        onToggleSound={toggleSound}
        pinProtected={pinProtected}
        onOpenPinSettings={handleOpenPinSettings}
        isMinimalMode={isMinimalMode}
        onToggleMinimalMode={() => setIsMinimalMode(!isMinimalMode)}
        onQuit={canQuit ? handleQuit : undefined}
      />

      {isMinimalMode ? (
        <MinimalMode
          onUploadFiles={handleUploadFiles}
          connectedDevices={connectedDevices}
          currentDeviceName={currentDevice.name}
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
        <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <nav className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-white/5 bg-slate-900/70 p-1.5 backdrop-blur">
            {sections.map((sec) => (
              <button
                key={sec.id}
                onClick={() => setMainSection(sec.id)}
                className={`flex min-w-fit flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  mainSection === sec.id
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                {sec.icon}
                <span>{sec.label}</span>
                {sec.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      mainSection === sec.id ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {sec.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          {mainSection === 'files' && (
            <div className="space-y-6">
              <TransferSummary
                stats={transferStats}
                liveSpeedBps={liveSpeed}
                activeUploads={activeUploads.length}
                sharedFilesCount={sharedFiles.length}
                sharedBytes={totalSizeBytes}
              />
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <UploadZone onUploadFiles={handleUploadFiles} uploadsProgress={uploadsProgress} />
                </div>
                <div className="flex flex-col lg:col-span-5">
                  <DeviceRadar devices={connectedDevices} currentDeviceId={currentDevice.id} />
                </div>
              </div>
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

          {mainSection === 'devices' && (
            <div className="space-y-6">
              <ConnectCard networkInfo={networkInfo} onOpenQr={() => setIsQrModalOpen(true)} />
              <DeviceRadar devices={connectedDevices} currentDeviceId={currentDevice.id} />
            </div>
          )}

          {mainSection === 'tools' && (
            <div className="space-y-6">
              <LanClipboard items={clipboardItems} onAddClip={handleAddClip} onDeleteClip={handleDeleteClip} />
              <CameraShare
                onSharePhotoFile={(file) => handleUploadFiles([file])}
                onAddClipboardText={handleAddClip}
                showToast={showToast}
              />
            </div>
          )}

          {mainSection === 'activity' && (
            <div className="space-y-6">
              <TransferSummary
                stats={transferStats}
                liveSpeedBps={liveSpeed}
                activeUploads={activeUploads.length}
                sharedFilesCount={sharedFiles.length}
                sharedBytes={totalSizeBytes}
              />
              <ShareHistory transfers={transfers} currentDeviceId={currentDevice.id} />
            </div>
          )}

          {mainSection === 'storage' && (
            <div className="space-y-6">
              <StorageStats refreshKey={`${sharedFiles.length}-${totalSizeBytes}`} />
            </div>
          )}
        </main>
      )}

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
            .then((data: { ok: boolean; retryAfter?: number }) => {
              if (!data.ok && data.retryAfter) {
                showToast(`Too many wrong attempts. Try again in ${data.retryAfter} seconds.`);
              }
              return Boolean(data.ok);
            })
        }
        isSettingPin={isSettingPinModal}
        title={isSettingPinModal ? 'Set a 4-digit PIN' : 'Enter the Airfly PIN'}
        description={
          isSettingPinModal
            ? 'Every device will need this PIN to download, preview or delete files.'
            : 'This Airfly is protected. Enter the PIN to continue.'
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
              showToast('PIN protection is on for all devices');
              playSuccessChime();
            })
            .catch(() => {
              showToast('Could not save the PIN. Please try again.');
              playAlertChime();
            });
        }}
        onSuccess={(pin) => {
          setVerifiedPin(pin);
          showToast('PIN verified');
          playSuccessChime();
          if (pendingPinCallback) {
            pendingPinCallback(pin);
            setPendingPinCallback(null);
          }
        }}
      />

      <RenameDeviceModal
        isOpen={isRenameOpen}
        currentName={currentDevice.name}
        deviceType={currentDevice.deviceType}
        os={currentDevice.os}
        onClose={() => setIsRenameOpen(false)}
        onSave={handleUpdateDeviceName}
      />

      <QrModal isOpen={isQrModalOpen} onClose={() => setIsQrModalOpen(false)} networkInfo={networkInfo} />

      <PhotoLightbox
        files={sharedFiles}
        activeFileId={activePhotoId}
        onClose={() => setActivePhotoId(null)}
        onDownload={handleDownloadFile}
        previewQuery={pinQuery}
      />

      <footer className="relative z-10 border-t border-white/5 py-6 text-center text-xs text-slate-500">
        Airfly{networkInfo?.version ? ` v${networkInfo.version}` : ''} · Fast offline sharing on your Wi-Fi
      </footer>
    </div>
  );
}
