import React from 'react';
import { Smartphone, Laptop, Tablet, Send, Users } from 'lucide-react';
import { ConnectedDevice, DeviceType } from '../types';

interface DeviceRadarProps {
  devices: ConnectedDevice[];
  currentDeviceId: string;
  onSelectDeviceForTransfer?: (device: ConnectedDevice) => void;
}

export const DeviceRadar: React.FC<DeviceRadarProps> = ({
  devices,
  currentDeviceId,
  onSelectDeviceForTransfer,
}) => {
  const renderDeviceIcon = (type: DeviceType) => {
    switch (type) {
      case 'mobile':
        return <Smartphone className="w-6 h-6 text-indigo-400" />;
      case 'tablet':
        return <Tablet className="w-6 h-6 text-purple-400" />;
      default:
        return <Laptop className="w-6 h-6 text-emerald-400" />;
    }
  };

  return (
    <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-6 shadow-sm backdrop-blur-xs flex flex-col">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">
              Connected devices
            </h2>
            <p className="text-xs text-slate-400">
              {devices.length} device{devices.length !== 1 ? 's' : ''} online on this Wi-Fi
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 font-semibold">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>Live</span>
        </div>
      </div>

      {/* Grid of Devices */}
      {devices.length === 0 ? (
        <div className="py-8 text-center bg-slate-900/60 rounded-2xl border border-dashed border-slate-800">
          <p className="text-xs text-slate-400">
            No other devices yet. Open Airfly on a phone or computer on the same Wi-Fi to see it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
          {devices.map((device) => {
            const isSelf = device.id === currentDeviceId;
            return (
              <div
                key={device.id}
                className={`bg-slate-800/40 border border-slate-700/50 min-w-0 rounded-2xl p-5 flex flex-col items-center justify-center text-center gap-3 transition-all hover:border-indigo-500/50 ${
                  isSelf ? 'ring-1 ring-indigo-500/40 bg-indigo-950/20' : ''
                }`}
              >
                <div className="w-14 h-14 bg-slate-800/80 rounded-2xl flex items-center justify-center border border-slate-700/60 shadow-inner">
                  {renderDeviceIcon(device.deviceType)}
                </div>
                <div className="w-full min-w-0">
                  <div className="flex min-w-0 items-center justify-center gap-1.5">
                    <p className="min-w-0 truncate text-sm font-bold text-white">{device.name}</p>
                    {isSelf && (
                      <span className="text-[10px] bg-indigo-500/20 text-indigo-400 font-bold px-1.5 py-0.5 rounded border border-indigo-500/30">
                        YOU
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{device.os} • <span className="font-mono text-[11px] text-slate-400">{device.ip}</span></p>
                </div>

                {!isSelf && onSelectDeviceForTransfer ? (
                  <button
                    onClick={() => onSelectDeviceForTransfer(device)}
                    className="mt-1 w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send File</span>
                  </button>
                ) : (
                  <div className="mt-1 w-full py-1.5 bg-slate-800/60 rounded-xl text-[11px] font-semibold text-slate-400 border border-slate-700/40">
                    {isSelf ? 'This device' : 'Online'}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
