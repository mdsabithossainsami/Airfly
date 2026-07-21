import React, { useState, useEffect } from 'react';
import { Wifi, QrCode, Smartphone, Laptop, Tablet, Edit3, Check, HardDrive, Bluetooth, Clock, Volume2, VolumeX, Lock, ShieldCheck, Minimize2, Layout } from 'lucide-react';
import { ConnectedDevice, ConnectionMode, DeviceType } from '../types';

interface HeaderProps {
  currentDevice: { id: string; name: string; deviceType: DeviceType; os: string };
  onUpdateDeviceName: (newName: string) => void;
  connectedDevices: ConnectedDevice[];
  onOpenQrModal: () => void;
  totalSharedFilesCount: number;
  totalSharedSizeFormatted: string;
  isConnected: boolean;
  connectionMode: ConnectionMode;
  onToggleConnectionMode: (mode: ConnectionMode) => void;
  onOpenNetworkScanner?: () => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  pinProtected?: boolean;
  onOpenPinSettings?: () => void;
  isMinimalMode?: boolean;
  onToggleMinimalMode?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentDevice,
  onUpdateDeviceName,
  connectedDevices,
  onOpenQrModal,
  totalSharedFilesCount,
  totalSharedSizeFormatted,
  isConnected,
  connectionMode,
  onToggleConnectionMode,
  soundEnabled = true,
  onToggleSound,
  pinProtected = false,
  onOpenPinSettings,
  isMinimalMode = false,
  onToggleMinimalMode,
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState(currentDevice.name);
  const [dhakaTime, setDhakaTime] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      try {
        const timeStr = new Date().toLocaleTimeString('en-US', {
          timeZone: 'Asia/Dhaka',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        });
        setDhakaTime(timeStr);
      } catch (e) {
        setDhakaTime(new Date().toLocaleTimeString());
      }
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleSaveName = () => {
    if (editedName.trim()) {
      onUpdateDeviceName(editedName.trim());
      setIsEditingName(false);
    }
  };

  const renderDeviceIcon = (type: DeviceType) => {
    switch (type) {
      case 'mobile':
        return <Smartphone className="w-4 h-4 text-indigo-400" />;
      case 'tablet':
        return <Tablet className="w-4 h-4 text-purple-400" />;
      default:
        return <Laptop className="w-4 h-4 text-emerald-400" />;
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-slate-950/80 backdrop-blur-md border-b border-slate-800/80 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand & Connection Status */}
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg transition-all ${
              connectionMode === 'bluetooth'
                ? 'bg-blue-600 shadow-blue-600/30'
                : 'bg-indigo-600 shadow-indigo-600/30'
            }`}
          >
            {connectionMode === 'bluetooth' ? (
              <Bluetooth className="w-5 h-5 animate-pulse" />
            ) : (
              <Wifi className="w-5 h-5 animate-pulse" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-white text-xl tracking-tight bg-gradient-to-r from-indigo-400 to-indigo-200 bg-clip-text text-transparent">
                Airfly
              </h1>
              {connectionMode === 'bluetooth' ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-pulse"></span>
                  Bluetooth Mode
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                  LAN Active
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest hidden sm:block">
              {connectionMode === 'bluetooth' ? 'Direct P2P Transfer' : 'High Speed Share'}
            </p>
          </div>
        </div>

        {/* Top Right Actions & Dhaka Time */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Sound Effect Switcher */}
          {onToggleSound && (
            <button
              onClick={onToggleSound}
              className={`p-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                soundEnabled
                  ? 'bg-indigo-600/20 text-indigo-400 border-indigo-500/30'
                  : 'bg-slate-900 text-slate-500 border-slate-800'
              }`}
              title={soundEnabled ? 'Audio Chimes Enabled' : 'Audio Chimes Muted'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          )}

          {/* PIN Protection Switcher */}
          {onOpenPinSettings && (
            <button
              onClick={onOpenPinSettings}
              className={`p-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                pinProtected
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
              title={pinProtected ? 'PIN Security Active' : 'Set 4-Digit Security PIN'}
            >
              <Lock className="w-4 h-4" />
            </button>
          )}

          {/* Minimal Mode View Toggle */}
          {onToggleMinimalMode && (
            <button
              onClick={onToggleMinimalMode}
              className={`px-2.5 py-2 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                isMinimalMode
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
              }`}
              title={isMinimalMode ? 'Expand Full Dashboard' : 'Switch to Minimal Floating Mode'}
            >
              <Minimize2 className="w-4 h-4 text-indigo-300" />
              <span className="hidden md:inline">Minimal Mode</span>
            </button>
          )}

          {/* Current Device Profile */}
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/60 border border-slate-800 text-xs">
            {renderDeviceIcon(currentDevice.deviceType)}
            {isEditingName ? (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                  className="px-2 py-0.5 bg-slate-800 border border-indigo-500 rounded-lg text-xs text-white focus:outline-none w-28"
                  autoFocus
                />
                <button
                  onClick={handleSaveName}
                  className="p-1 text-emerald-400 hover:text-emerald-300 font-bold"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-200">
                  {currentDevice.name}
                </span>
                <button
                  onClick={() => {
                    setEditedName(currentDevice.name);
                    setIsEditingName(true);
                  }}
                  className="text-slate-400 hover:text-slate-200 p-0.5"
                  title="Edit device nickname"
                >
                  <Edit3 className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Dhaka, Bangladesh Live Clock */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs font-mono text-indigo-300 shadow-inner">
            <Clock className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
            <div className="flex flex-col items-end leading-tight">
              <span className="font-bold text-[11px] text-indigo-200">{dhakaTime || '12:00:00 PM'}</span>
              <span className="text-[9px] text-slate-400 font-sans tracking-wide">Dhaka, BD</span>
            </div>
          </div>

          {/* Mobile Connect Icon Button (Compact QR Icon Button) */}
          <button
            onClick={onOpenQrModal}
            className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-lg shadow-indigo-600/30 active:scale-95 cursor-pointer flex items-center justify-center"
            title="Connect Phone via QR Code"
          >
            <QrCode className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};

