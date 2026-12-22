import React from 'react';
import { QrCode, Smartphone, Laptop, Tablet, Pencil, Volume2, VolumeX, Lock, Unlock, Minimize2, Maximize2, Power, Users } from 'lucide-react';
import { DeviceType } from '../types';

interface HeaderProps {
  currentDevice: { id: string; name: string; deviceType: DeviceType; os: string };
  onOpenRename: () => void;
  connectedCount: number;
  onOpenQrModal: () => void;
  isConnected: boolean;
  version?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  pinProtected: boolean;
  onOpenPinSettings: () => void;
  isMinimalMode: boolean;
  onToggleMinimalMode: () => void;
  /** Shown only on the computer running the desktop app */
  onQuit?: () => void;
}

const IconButton: React.FC<{
  onClick: () => void;
  title: string;
  active?: boolean;
  activeClass?: string;
  children: React.ReactNode;
}> = ({ onClick, title, active, activeClass = 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30', children }) => (
  <button
    onClick={onClick}
    title={title}
    aria-label={title}
    className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition ${
      active ? activeClass : 'border-white/5 bg-slate-900/70 text-slate-400 hover:text-white'
    }`}
  >
    {children}
  </button>
);

export const Header: React.FC<HeaderProps> = ({
  currentDevice,
  onOpenRename,
  connectedCount,
  onOpenQrModal,
  isConnected,
  version,
  soundEnabled,
  onToggleSound,
  pinProtected,
  onOpenPinSettings,
  isMinimalMode,
  onToggleMinimalMode,
  onQuit,
}) => {
  const DeviceIcon = currentDevice.deviceType === 'mobile' ? Smartphone : currentDevice.deviceType === 'tablet' ? Tablet : Laptop;

  return (
    <header className="sticky top-0 z-30 border-b border-white/5 bg-slate-950/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5 overflow-hidden sm:gap-3">
          <img src="/icon.svg" alt="" className="h-9 w-9 shrink-0 rounded-xl shadow-lg shadow-indigo-600/30" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-lg font-bold tracking-tight text-white">Airfly</h1>
              {version && <span className="hidden rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 sm:inline">v{version}</span>}
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap text-[11px] text-slate-400">
              <span className={`h-1.5 w-1.5 rounded-full ${isConnected ? 'bg-emerald-400' : 'animate-pulse bg-amber-400'}`} />
              {isConnected ? (
                <span className="flex items-center gap-1">
                  Connected <span className="text-slate-600">·</span> <Users className="h-3 w-3" /> {connectedCount}
                </span>
              ) : (
                'Reconnecting…'
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            onClick={onOpenRename}
            title="Rename this device"
            className="group flex h-9 max-w-[10rem] cursor-pointer items-center gap-2 rounded-xl border border-white/5 bg-slate-900/70 px-2.5 text-xs text-slate-200 transition hover:border-indigo-500/40 sm:max-w-[14rem]"
          >
            <DeviceIcon className="h-4 w-4 shrink-0 text-indigo-300" />
            <span className="hidden truncate font-semibold sm:inline">{currentDevice.name}</span>
            <Pencil className="h-3 w-3 shrink-0 text-slate-500 group-hover:text-slate-300" />
          </button>

          <IconButton onClick={onToggleSound} title={soundEnabled ? 'Mute sounds' : 'Turn sounds on'} active={soundEnabled}>
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </IconButton>

          <IconButton
            onClick={onOpenPinSettings}
            title={pinProtected ? 'PIN protection is on' : 'Set a PIN'}
            active={pinProtected}
            activeClass="bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
          >
            {pinProtected ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
          </IconButton>

          <span className="hidden sm:inline-flex">
            <IconButton onClick={onToggleMinimalMode} title={isMinimalMode ? 'Full view' : 'Compact view'} active={isMinimalMode}>
              {isMinimalMode ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
            </IconButton>
          </span>

          <button
            onClick={onOpenQrModal}
            title="Connect a phone"
            className="flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-500"
          >
            <QrCode className="h-4 w-4" />
            <span className="hidden md:inline">Connect phone</span>
          </button>

          {onQuit && (
            <IconButton onClick={onQuit} title="Quit Airfly">
              <Power className="h-4 w-4" />
            </IconButton>
          )}
        </div>
      </div>
    </header>
  );
};
