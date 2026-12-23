import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Share2, MonitorSmartphone, ClipboardList, Activity, Power, Sparkles, X } from 'lucide-react';
import { Header } from './components/Header';
import { QrModal } from './components/QrModal';
import { DeviceRadar } from './components/DeviceRadar';
import { UploadZone } from './components/UploadZone';
import { FileGallery } from './components/FileGallery';
import { LanClipboard } from './components/LanClipboard';
import { PhotoLightbox } from './components/PhotoLightbox';
import { StorageStats } from './components/StorageStats';
import { ShareHistory } from './components/ShareHistory';
import { PinModal } from './components/PinModal';
import { TransferSummary } from './components/TransferSummary';
import { RenameDeviceModal } from './components/RenameDeviceModal';
import { ConnectCard } from './components/ConnectCard';
import {
  ConnectedDevice,
  SharedFile,
  ClipboardItem,
  NetworkInfo,
  UploadProgress,
  TransferRecord,
  TransferStats,
  UpdateInfo,
} from './types';
import { detectDeviceDetails, formatBytes } from './utils/device';
import { playSuccessChime, playPopChime, playAlertChime, setSoundEnabled } from './utils/sound';

type Section = 'files' | 'clipboard' | 'devices' | 'activity';

const MAX_PARALLEL_UPLOADS = 3;
const NAMED_KEY = 'airfly_named';

export default function App() {
  const [currentDevice, setCurrentDevice] = useState(() => detectDeviceDetails());
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [connectedDevices, setConnectedDevices] = useState<ConnectedDevice[]>([]);
  const [sharedFiles, setSharedFiles] = useState<SharedFile[]>([]);
  const [clipboardItems, setClipboardItems] = useState<ClipboardItem[]>([]);
  const [uploadsProgress, setUploadsProgress] = useState<UploadProgress[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [transferStats, setTransferStats] = useState<TransferStats | null>(null);
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);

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
  const [isRenameOpen, setIsRenameOpen] = useState(() => !localStorage.getItem(NAMED_KEY));
  const [isWelcome, setIsWelcome] = useState(() => !localStorage.getItem(NAMED_KEY));
  const [hasQuit, setHasQuit] = useState(false);

  const [mainSection, setMainSection] = useState<Section>('files');
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const deviceRef = useRef(currentDevice);
  deviceRef.current = currentDevice;
  const networkRef = useRef(networkInfo);
  networkRef.current = networkInfo;

  const isHost = Boolean(networkInfo?.isHost);
  const isMobile = currentDevice.deviceType !== 'pc';

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMessage(null), 3500);
  }, []);

  /** A system notification when the Airfly desktop window is in the background. */
  const notify = (body: string) => {
    if (!document.hidden || !networkRef.current?.desktopApp || !networkRef.current?.isHost || !('Notification' in window)) return;
    if (Notification.permission === 'granted') new Notification('Airfly', { body, icon: '/icon-192.png' });
    else if (Notification.permission !== 'denied') void Notification.requestPermission();
  };

  const toggleSound = () => {
    const next = !soundEnabledState;
    setSoundEnabledState(next);
    setSoundEnabled(next);
    if (next) playPopChime();
    showToast(next ? 'Sounds on' : 'Sounds muted');
  };

  // ------------------------------------------------------------------ PIN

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
    } else if (verifiedPin) {
      if (window.confirm('Turn off the PIN? Everyone on this Wi-Fi can then open the shared files.')) disablePin(verifiedPin);
    } else {
      setPendingPinCallback(() => (pin: string) => disablePin(pin));
      setIsSettingPinModal(false);
      setIsPinModalOpen(true);
    }
  };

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

  // ------------------------------------------------------------------ Server info and updates

  useEffect(() => {
    fetch('/api/network-info')
      .then((res) => res.json())
      .then((data: NetworkInfo) => {
        setNetworkInfo(data);
        // On the computer running Airfly, suggest its own name
        if (data.isHost && data.name && !localStorage.getItem(NAMED_KEY)) {
          setCurrentDevice((d) => ({ ...d, name: data.name!.slice(0, 40) }));
        }
        if (data.isHost) {
          fetch('/api/update')
            .then((res) => res.json())
            .then((info: UpdateInfo) => setUpdate(info))
            .catch(() => {});
        }
      })
      .catch((err) => console.error('Error fetching network info:', err));
  }, []);

  // ------------------------------------------------------------------ Live connection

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
        ws.send(JSON.stringify({ type: 'device:join', device: deviceRef.current }));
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
            case 'files:added': {
              const incoming = (msg.files as SharedFile[]) || [];
              setSharedFiles((prev) => {
                const known = new Set(prev.map((f) => f.id));
                return [...incoming.filter((f) => !known.has(f.id)), ...prev];
              });
              const fromOthers = incoming.filter((f) => f.uploaderId !== deviceRef.current.id);
              if (fromOthers.length > 0) {
                const text =
                  fromOthers.length === 1
                    ? `${fromOthers[0].uploaderName} shared ${fromOthers[0].originalName}`
                    : `${fromOthers[0].uploaderName} shared ${fromOthers.length} files`;
                showToast(text);
                notify(text);
                playSuccessChime();
              }
              break;
            }
            case 'file:deleted':
              setSharedFiles((prev) => prev.filter((f) => f.id !== msg.fileId));
              break;
            case 'clipboard:added':
              setClipboardItems((prev) => [msg.item, ...prev.filter((c) => c.id !== msg.item.id)]);
              if (msg.item.uploaderName !== deviceRef.current.name) {
                showToast(`New clip from ${msg.item.uploaderName}`);
                notify(`New clip from ${msg.item.uploaderName}`);
                playPopChime();
              }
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
        if (!closedByEffect) reconnectTimer = setTimeout(connect, 2000);
      };
    };

    connect();
    return () => {
      closedByEffect = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentDevice.id]);

  const handleUpdateDeviceName = (newName: string) => {
    setCurrentDevice((prev) => ({ ...prev, name: newName }));
    localStorage.setItem('lanshare_device_name', newName);
    localStorage.setItem(NAMED_KEY, '1');
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'device:update-profile', name: newName, deviceType: currentDevice.deviceType }));
    }
    if (!isWelcome) showToast(`This device is now called "${newName}"`);
    playPopChime();
  };

  const welcomeRef = useRef(isWelcome);
  const closeRename = () => {
    setIsRenameOpen(false);
    if (welcomeRef.current) {
      // Closed without saving: keep the suggested name
      welcomeRef.current = false;
      setIsWelcome(false);
      handleUpdateDeviceName(deviceRef.current.name);
    }
  };

  // ------------------------------------------------------------------ Uploads (3 at a time)

  const queueRef = useRef<{ id: string; file: File }[]>([]);
  const xhrsRef = useRef(new Map<string, XMLHttpRequest>());
  const batchRef = useRef({ files: 0, bytes: 0, failed: 0 });

  const patchUpload = (id: string, patch: Partial<UploadProgress>) =>
    setUploadsProgress((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  const removeUpload = (id: string) => setUploadsProgress((prev) => prev.filter((u) => u.id !== id));

  const finishIfIdle = () => {
    if (xhrsRef.current.size > 0 || queueRef.current.length > 0) return;
    const { files, bytes, failed } = batchRef.current;
    batchRef.current = { files: 0, bytes: 0, failed: 0 };
    if (files > 0) {
      showToast(`Sent ${files === 1 ? '1 file' : `${files} files`} (${formatBytes(bytes)})${failed ? ` · ${failed} failed` : ''}`);
      playSuccessChime();
    } else if (failed > 0) {
      showToast(failed === 1 ? 'The file could not be sent' : `${failed} files could not be sent`);
      playAlertChime();
    }
  };

  const pump = () => {
    while (xhrsRef.current.size < MAX_PARALLEL_UPLOADS && queueRef.current.length > 0) {
      startUpload(queueRef.current.shift()!);
    }
    finishIfIdle();
  };

  const startUpload = ({ id, file }: { id: string; file: File }) => {
    const device = deviceRef.current;
    const formData = new FormData();
    formData.append('uploaderId', device.id);
    formData.append('uploaderName', device.name);
    formData.append('uploaderDevice', device.name);
    formData.append('uploaderDeviceType', device.deviceType);
    formData.append('files', file);

    const xhr = new XMLHttpRequest();
    xhrsRef.current.set(id, xhr);
    const startTime = Date.now();
    patchUpload(id, { status: 'uploading' });

    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const seconds = (Date.now() - startTime) / 1000;
      patchUpload(id, {
        bytesUploaded: e.loaded,
        percentage: Math.round((e.loaded / e.total) * 100),
        speedBytesPerSec: seconds > 0 ? e.loaded / seconds : 0,
      });
    };

    const done = (ok: boolean, message?: string) => {
      if (!xhrsRef.current.has(id)) return; // cancelled
      xhrsRef.current.delete(id);
      if (ok) {
        batchRef.current.files += 1;
        batchRef.current.bytes += file.size;
        patchUpload(id, { status: 'completed', percentage: 100 });
        setTimeout(() => removeUpload(id), 2500);
      } else {
        batchRef.current.failed += 1;
        patchUpload(id, { status: 'error', errorMessage: message });
      }
      pump();
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) done(true);
      else done(false, xhr.status === 413 ? 'Too large' : 'Failed');
    };
    xhr.onerror = () => done(false, 'Network error');
    xhr.open('POST', '/api/upload');
    xhr.send(formData);
  };

  const handleUploadFiles = (files: File[]) => {
    if (files.length === 0) return;
    const jobs = files.map((file, i) => ({ id: `${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 6)}`, file }));
    setUploadsProgress((prev) => [
      ...prev,
      ...jobs.map(({ id, file }) => ({
        id,
        fileName: file.name,
        fileSize: file.size,
        bytesUploaded: 0,
        percentage: 0,
        speedBytesPerSec: 0,
        status: 'queued' as const,
      })),
    ]);
    queueRef.current.push(...jobs);
    pump();
  };

  const handleCancelUpload = (id: string) => {
    queueRef.current = queueRef.current.filter((job) => job.id !== id);
    const xhr = xhrsRef.current.get(id);
    if (xhr) {
      xhrsRef.current.delete(id);
      xhr.abort();
    }
    removeUpload(id);
    pump();
  };

  // ------------------------------------------------------------------ Files

  const openLink = (href: string, downloadName?: string) => {
    const link = document.createElement('a');
    link.href = href;
    if (downloadName) link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadFile = (file: SharedFile) => {
    requirePinProtection((pin) => {
      const params = new URLSearchParams({ device: currentDevice.id });
      if (pin) params.set('pin', pin);
      openLink(`/api/files/${file.id}/download?${params.toString()}`, file.originalName);
      showToast(`Downloading ${file.originalName}`);
    });
  };

  const handleDownloadZip = (fileIds: string[]) => {
    requirePinProtection((pin) => {
      const params = new URLSearchParams({ ids: fileIds.join(','), device: currentDevice.id });
      if (pin) params.set('pin', pin);
      openLink(`/api/zip?${params.toString()}`);
      showToast(`Downloading ${fileIds.length} files as a ZIP`);
    });
  };

  const handleDeleteFiles = (ids: string[]) => {
    requirePinProtection((pin) => {
      ids.forEach((id) => {
        fetch(`/api/files/${id}`, { method: 'DELETE', headers: pin ? { 'x-airfly-pin': pin } : {} })
          .then((res) => {
            if (res.status === 403) handlePinRejected();
            if (res.status === 429) showToast('Too many wrong PIN attempts. Please wait a moment.');
          })
          .catch((err) => console.error('Delete file error:', err));
      });
    });
  };

  const handleOpenFolder = () => {
    fetch('/api/open-folder', { method: 'POST' }).catch(() => showToast('Could not open the folder.'));
  };

  // ------------------------------------------------------------------ Clipboard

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

  // ------------------------------------------------------------------ Quit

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

  const otherDevices = connectedDevices.filter((d) => d.id !== currentDevice.id).length;
  const sections: { id: Section; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'files', label: 'Files', icon: <Share2 className="h-4 w-4" />, badge: sharedFiles.length || undefined },
    { id: 'clipboard', label: 'Clipboard', icon: <ClipboardList className="h-4 w-4" />, badge: clipboardItems.length || undefined },
    { id: 'devices', label: 'Devices', icon: <MonitorSmartphone className="h-4 w-4" />, badge: otherDevices || undefined },
    { id: 'activity', label: 'Activity', icon: <Activity className="h-4 w-4" /> },
  ];

  return (
    <div className="relative flex min-h-screen flex-col bg-slate-950 font-sans text-slate-200 selection:bg-indigo-600 selection:text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[28rem] w-[60rem] -translate-x-1/2 rounded-full bg-indigo-600/15 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-fuchsia-600/10 blur-3xl" />
      </div>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-[60] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/95 px-4 py-3 text-sm font-semibold text-white shadow-2xl backdrop-blur sm:left-auto sm:right-6 sm:translate-x-0"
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
        onQuit={canQuit ? handleQuit : undefined}
      />

      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 space-y-5 px-3 py-5 sm:px-6">
        {update?.available && !updateDismissed && (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-300" />
            <span className="min-w-0 flex-1 text-emerald-100">
              Airfly {update.latest} is available (you have {update.current}).
            </span>
            <a href={update.url} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400">
              Get it
            </a>
            <button onClick={() => setUpdateDismissed(true)} className="shrink-0 cursor-pointer text-emerald-200/70 hover:text-white" title="Later">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-white/5 bg-slate-900/70 p-1.5 backdrop-blur">
          {sections.map((sec) => (
            <button
              key={sec.id}
              onClick={() => setMainSection(sec.id)}
              className={`flex min-w-fit flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                mainSection === sec.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              {sec.icon}
              <span className={mainSection === sec.id ? '' : 'hidden sm:inline'}>{sec.label}</span>
              {sec.badge !== undefined && (
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${mainSection === sec.id ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'}`}>
                  {sec.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        {mainSection === 'files' && (
          <div className="space-y-5">
            <UploadZone onUploadFiles={handleUploadFiles} uploadsProgress={uploadsProgress} onCancelUpload={handleCancelUpload} isMobile={isMobile} />
            <FileGallery
              files={sharedFiles}
              currentDeviceId={currentDevice.id}
              onDownloadFile={handleDownloadFile}
              onDownloadZip={handleDownloadZip}
              onDeleteFiles={handleDeleteFiles}
              onOpenViewer={setViewerId}
              onOpenFolder={isHost ? handleOpenFolder : undefined}
              previewQuery={pinQuery}
            />
          </div>
        )}

        {mainSection === 'clipboard' && <LanClipboard items={clipboardItems} onAddClip={handleAddClip} onDeleteClip={handleDeleteClip} />}

        {mainSection === 'devices' && (
          <div className="space-y-5">
            <DeviceRadar devices={connectedDevices} currentDeviceId={currentDevice.id} />
            <ConnectCard networkInfo={networkInfo} onOpenQr={() => setIsQrModalOpen(true)} />
          </div>
        )}

        {mainSection === 'activity' && (
          <div className="space-y-5">
            <TransferSummary
              stats={transferStats}
              liveSpeedBps={liveSpeed}
              activeUploads={activeUploads.length}
              sharedFilesCount={sharedFiles.length}
              sharedBytes={totalSizeBytes}
            />
            <ShareHistory transfers={transfers} currentDeviceId={currentDevice.id} />
            <StorageStats refreshKey={`${sharedFiles.length}-${totalSizeBytes}`} />
          </div>
        )}
      </main>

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
              if (!data.ok && data.retryAfter) showToast(`Too many wrong attempts. Try again in ${data.retryAfter} seconds.`);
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
          if (pendingPinCallback) {
            pendingPinCallback(pin);
            setPendingPinCallback(null);
          }
        }}
      />

      <RenameDeviceModal
        isOpen={isRenameOpen}
        welcome={isWelcome}
        currentName={currentDevice.name}
        deviceType={currentDevice.deviceType}
        os={currentDevice.os}
        onClose={closeRename}
        onSave={(name) => {
          welcomeRef.current = false;
          setIsWelcome(false);
          handleUpdateDeviceName(name);
        }}
      />

      <QrModal isOpen={isQrModalOpen} onClose={() => setIsQrModalOpen(false)} networkInfo={networkInfo} />

      <PhotoLightbox files={sharedFiles} activeFileId={viewerId} onChange={setViewerId} onDownload={handleDownloadFile} previewQuery={pinQuery} />

      <footer className="relative z-10 py-5 text-center text-xs text-slate-600">
        Airfly{networkInfo?.version ? ` ${networkInfo.version}` : ''} · {currentDevice.name}
      </footer>
    </div>
  );
}
