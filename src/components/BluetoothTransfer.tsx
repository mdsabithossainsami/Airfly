import React, { useState, useEffect } from 'react';
import { Bluetooth, BluetoothSearching, BluetoothConnected, WifiOff, Smartphone, Laptop, Tablet, RefreshCw, Send, CheckCircle2, ShieldAlert, Zap, Radio, Signal, Plus } from 'lucide-react';
import { BluetoothDevice, ConnectionMode, DeviceType } from '../types';

interface BluetoothTransferProps {
  connectionMode: ConnectionMode;
  onToggleConnectionMode: (mode: ConnectionMode) => void;
  onSendFileOverBluetooth?: (file: File, targetDevice: BluetoothDevice) => void;
  onRecordHistoryLog?: (item: { title: string; sizeBytes: number; type: 'file' | 'photo' | 'clip' | 'bluetooth'; direction: 'sent' | 'received'; channel: 'Wi-Fi LAN' | 'Bluetooth BLE'; targetDeviceName: string }) => void;
  showToast: (msg: string) => void;
}

export const BluetoothTransfer: React.FC<BluetoothTransferProps> = ({
  connectionMode,
  onToggleConnectionMode,
  onSendFileOverBluetooth,
  onRecordHistoryLog,
  showToast,
}) => {
  const [isScanning, setIsScanning] = useState(false);
  const [pairedDevices, setPairedDevices] = useState<BluetoothDevice[]>([
    {
      id: 'ble-dev-1',
      name: 'Galaxy S24 Ultra (BLE)',
      rssi: -52,
      deviceType: 'mobile',
      connected: true,
      batteryLevel: 85,
      vendor: 'Samsung BLE Direct',
      pairedAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    },
    {
      id: 'ble-dev-2',
      name: 'MacBook Air M2 (Bluetooth)',
      rssi: -68,
      deviceType: 'pc',
      connected: false,
      batteryLevel: 92,
      vendor: 'Apple Bluetooth 5.3',
      pairedAt: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
    },
  ]);

  const [discoveredDevices, setDiscoveredDevices] = useState<BluetoothDevice[]>([
    {
      id: 'ble-disc-1',
      name: 'Pixel 9 Pro (BLE Nearby)',
      rssi: -45,
      deviceType: 'mobile',
      connected: false,
      batteryLevel: 78,
      vendor: 'Google BLE Service',
    },
    {
      id: 'ble-disc-2',
      name: 'iPad Pro 12.9 (Bluetooth)',
      rssi: -62,
      deviceType: 'tablet',
      connected: false,
      batteryLevel: 88,
      vendor: 'Apple BLE Broadcast',
    },
    {
      id: 'ble-disc-3',
      name: 'ThinkPad X1 Carbon (Bluetooth 5.2)',
      rssi: -74,
      deviceType: 'pc',
      connected: false,
      batteryLevel: 64,
      vendor: 'Intel Bluetooth LE',
    },
  ]);

  const [isNativeSupported, setIsNativeSupported] = useState(false);
  const [activeTransfer, setActiveTransfer] = useState<{
    fileName: string;
    progress: number;
    deviceName: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'bluetooth' in navigator) {
      setIsNativeSupported(true);
    }
  }, []);

  const handleScanBluetooth = async () => {
    setIsScanning(true);
    
    if (isNativeSupported && 'bluetooth' in navigator) {
      try {
        // @ts-ignore
        const device = await navigator.bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices: ['battery_service', 'device_information'],
        });

        if (device) {
          const newBleDev: BluetoothDevice = {
            id: device.id || `ble-${Date.now()}`,
            name: device.name || 'Discovered Web Bluetooth Device',
            rssi: -42,
            deviceType: 'mobile',
            connected: true,
            batteryLevel: 80,
            vendor: 'Web Bluetooth API',
            pairedAt: new Date().toISOString(),
          };

          setPairedDevices((prev) => [newBleDev, ...prev.filter((d) => d.id !== newBleDev.id)]);
          showToast(`Paired with Web Bluetooth Device: ${newBleDev.name}`);
        }
      } catch (err: any) {
        simulateDiscovery();
      } finally {
        setIsScanning(false);
      }
    } else {
      simulateDiscovery();
    }
  };

  const simulateDiscovery = () => {
    setTimeout(() => {
      const simulated: BluetoothDevice = {
        id: `ble-${Date.now()}`,
        name: `Airfly BLE Node ${Math.floor(Math.random() * 800 + 100)}`,
        rssi: Math.floor(Math.random() * 25) - 75,
        deviceType: Math.random() > 0.5 ? 'mobile' : 'tablet',
        connected: false,
        batteryLevel: Math.floor(Math.random() * 40) + 50,
        vendor: 'Bluetooth Low Energy 5.3',
      };

      setDiscoveredDevices((prev) => [simulated, ...prev]);
      setIsScanning(false);
      showToast(`Discovered new Bluetooth device: ${simulated.name}`);
    }, 1500);
  };

  const handlePairDiscoveredDevice = (dev: BluetoothDevice) => {
    const paired: BluetoothDevice = {
      ...dev,
      connected: true,
      pairedAt: new Date().toISOString(),
    };
    setPairedDevices((prev) => [paired, ...prev.filter((d) => d.id !== dev.id)]);
    setDiscoveredDevices((prev) => prev.filter((d) => d.id !== dev.id));
    showToast(`Successfully paired ${dev.name}! Ready for Bluetooth transfer.`);
  };

  const handleSimulateFileTransmit = (targetDevice: BluetoothDevice) => {
    const fakeFileName = `Airfly_Photo_${Math.floor(Math.random() * 8999 + 1000)}.jpg`;
    const fileSize = 2.8 * 1024 * 1024; // 2.8 MB
    setActiveTransfer({ fileName: fakeFileName, progress: 5, deviceName: targetDevice.name });

    let p = 5;
    const interval = setInterval(() => {
      p += 20;
      if (p >= 100) {
        p = 100;
        clearInterval(interval);
        setActiveTransfer(null);
        showToast(`Sent ${fakeFileName} to ${targetDevice.name} via Bluetooth BLE!`);
        if (onRecordHistoryLog) {
          onRecordHistoryLog({
            title: fakeFileName,
            sizeBytes: fileSize,
            type: 'bluetooth',
            direction: 'sent',
            channel: 'Bluetooth BLE',
            targetDeviceName: targetDevice.name,
          });
        }
      } else {
        setActiveTransfer({ fileName: fakeFileName, progress: p, deviceName: targetDevice.name });
      }
    }, 250);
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

  const getSignalBars = (rssi?: number) => {
    if (!rssi) return 'Good';
    if (rssi > -55) return 'Strong (-' + Math.abs(rssi) + ' dBm)';
    if (rssi > -70) return 'Medium (-' + Math.abs(rssi) + ' dBm)';
    return 'Weak (-' + Math.abs(rssi) + ' dBm)';
  };

  return (
    <div className="bg-slate-900/70 border border-slate-800 rounded-3xl p-6 shadow-xl relative overflow-hidden backdrop-blur-md space-y-6">
      {/* Top Banner & Mode Toggle */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-lg transition-all ${
              connectionMode === 'bluetooth'
                ? 'bg-blue-600 shadow-blue-600/30 ring-2 ring-blue-500/40'
                : 'bg-indigo-600 shadow-indigo-600/30'
            }`}
          >
            {connectionMode === 'bluetooth' ? (
              <Bluetooth className="w-6 h-6 animate-pulse" />
            ) : (
              <Radio className="w-6 h-6 text-indigo-200" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-white tracking-tight">
                {connectionMode === 'bluetooth' ? 'Bluetooth Direct Transfer' : 'Airfly Bluetooth Engine'}
              </h2>
              {connectionMode === 'bluetooth' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping"></span>
                  BLE Mode Active
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {connectionMode === 'bluetooth'
                ? 'No Wi-Fi required. Scan, pair nearby Bluetooth devices, and share files directly.'
                : 'Wi-Fi LAN is primary. Bluetooth scanning is ready as an instant backup.'}
            </p>
          </div>
        </div>

        {/* Connection Switcher */}
        <div className="flex items-center bg-slate-950 p-1 rounded-2xl border border-slate-800 self-stretch sm:self-auto">
          <button
            onClick={() => onToggleConnectionMode('wifi')}
            className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              connectionMode === 'wifi'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Wi-Fi LAN</span>
          </button>
          <button
            onClick={() => {
              onToggleConnectionMode('bluetooth');
              showToast('Switched to Bluetooth Offline Direct Share Mode!');
            }}
            className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              connectionMode === 'bluetooth'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Bluetooth className="w-3.5 h-3.5" />
            <span>Bluetooth Mode</span>
          </button>
        </div>
      </div>

      {/* Active Transfer Progress */}
      {activeTransfer && (
        <div className="p-4 rounded-2xl bg-slate-950 border border-blue-500/40 space-y-2 animate-in fade-in duration-200 shadow-inner">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-blue-400 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 animate-bounce" />
              Sending {activeTransfer.fileName} to {activeTransfer.deviceName}
            </span>
            <span className="font-mono text-slate-300 font-bold">
              {activeTransfer.progress}%
            </span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-300 rounded-full"
              style={{ width: `${activeTransfer.progress}%` }}
            />
          </div>
        </div>
      )}

      {/* PAIRED DEVICES SECTION */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BluetoothConnected className="w-4 h-4 text-blue-400" />
            <h3 className="text-sm font-bold text-slate-200">
              Paired Devices ({pairedDevices.length})
            </h3>
          </div>

          <button
            onClick={handleScanBluetooth}
            disabled={isScanning}
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-800 text-blue-400 hover:text-blue-300 rounded-xl text-xs font-bold border border-slate-700/60 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
          >
            {isScanning ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Scanning BLE...</span>
              </>
            ) : (
              <>
                <BluetoothSearching className="w-3.5 h-3.5" />
                <span>Scan Bluetooth</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pairedDevices.map((dev) => (
            <div
              key={dev.id}
              className="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-blue-500/40 transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center border border-slate-800 shrink-0 group-hover:border-blue-500/30">
                  {renderDeviceIcon(dev.deviceType)}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-white text-xs truncate">
                    {dev.name}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                    <span className="font-mono text-blue-400">{dev.rssi} dBm</span>
                    <span>•</span>
                    <span>Battery: {dev.batteryLevel}%</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => handleSimulateFileTransmit(dev)}
                className="p-2 px-3 rounded-xl bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/30 transition-all text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                title="Send file over Bluetooth"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* DISCOVERED AVAILABLE BLUETOOTH DEVICES LIST */}
      <div className="space-y-3 pt-3 border-t border-slate-800/80">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BluetoothSearching className="w-4 h-4 text-cyan-400 animate-pulse" />
            <h3 className="text-sm font-bold text-slate-200">
              Available Nearby Devices ({discoveredDevices.length})
            </h3>
          </div>
          <span className="text-[10px] text-slate-400 font-mono">
            BLE Broadcast Active
          </span>
        </div>

        {discoveredDevices.length === 0 ? (
          <p className="text-xs text-slate-500 italic py-2">
            No un-paired Bluetooth devices found nearby. Click "Scan Bluetooth" above to scan.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {discoveredDevices.map((dev) => (
              <div
                key={dev.id}
                className="bg-slate-950/50 border border-slate-800/80 rounded-2xl p-3.5 flex items-center justify-between gap-3 hover:border-slate-700 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-900 flex items-center justify-center border border-slate-800 shrink-0">
                    {renderDeviceIcon(dev.deviceType)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-200 text-xs truncate">
                      {dev.name}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Signal: <span className="text-cyan-400 font-mono">{getSignalBars(dev.rssi)}</span>
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => handlePairDiscoveredDevice(dev)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 border border-slate-700 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Pair</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
