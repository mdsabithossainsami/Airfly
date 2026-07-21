import React, { useState, useEffect, useRef } from 'react';
import { 
  Radar, RefreshCw, Wifi, Server, Smartphone, Laptop, Tablet, Tv, Printer, 
  Cpu, Search, ShieldCheck, Activity, Radio, Signal, Lock, Zap, CheckCircle2, Play, Pause, Globe
} from 'lucide-react';
import { NetworkScanDevice, NetworkScanResult, WifiAccessPoint } from '../types';

interface NetworkScannerProps {
  onSelectDeviceForTransfer?: (ip: string, name: string) => void;
  showToast: (msg: string) => void;
}

export const NetworkScanner: React.FC<NetworkScannerProps> = ({
  onSelectDeviceForTransfer,
  showToast,
}) => {
  const [activeScanTab, setActiveScanTab] = useState<'subnet' | 'wifi-air'>('subnet');
  
  // Subnet Devices State
  const [scanResult, setScanResult] = useState<NetworkScanResult | null>(null);
  const [isScanningDevices, setIsScanningDevices] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isAutoRefresh, setIsAutoRefresh] = useState<boolean>(false);

  // Air Wi-Fi SSIDs State
  const [wifiNetworks, setWifiNetworks] = useState<WifiAccessPoint[]>([]);
  const [isScanningAir, setIsScanningAir] = useState<boolean>(false);
  const [activeSsid, setActiveSsid] = useState<string>('PulseLAN_Mesh_5G');

  const autoRefreshIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch Subnet Devices
  const runSubnetScan = () => {
    setIsScanningDevices(true);
    fetch('/api/network-scan')
      .then((res) => res.json())
      .then((data: NetworkScanResult) => {
        setScanResult(data);
        setIsScanningDevices(false);
      })
      .catch((err) => {
        console.error('Error running subnet scan:', err);
        setIsScanningDevices(false);
      });
  };

  // Fetch Air Wi-Fi Networks
  const runAirWifiScan = () => {
    setIsScanningAir(true);
    fetch('/api/wifi-air-scan')
      .then((res) => res.json())
      .then((data) => {
        setWifiNetworks(data.networks || []);
        if (data.activeSsid) setActiveSsid(data.activeSsid);
        setIsScanningAir(false);
      })
      .catch((err) => {
        console.error('Error running air Wi-Fi scan:', err);
        setIsScanningAir(false);
      });
  };

  // On Mount
  useEffect(() => {
    runSubnetScan();
    runAirWifiScan();
  }, []);

  // Auto Refresh Handler
  useEffect(() => {
    if (isAutoRefresh) {
      autoRefreshIntervalRef.current = setInterval(() => {
        if (activeScanTab === 'subnet') {
          runSubnetScan();
        } else {
          runAirWifiScan();
        }
      }, 5000);
    } else if (autoRefreshIntervalRef.current) {
      clearInterval(autoRefreshIntervalRef.current);
    }

    return () => {
      if (autoRefreshIntervalRef.current) {
        clearInterval(autoRefreshIntervalRef.current);
      }
    };
  }, [isAutoRefresh, activeScanTab]);

  const renderCategoryIcon = (category: NetworkScanDevice['deviceCategory']) => {
    switch (category) {
      case 'router':
        return <Server className="w-5 h-5 text-indigo-400" />;
      case 'mobile':
        return <Smartphone className="w-5 h-5 text-sky-400" />;
      case 'tablet':
        return <Tablet className="w-5 h-5 text-purple-400" />;
      case 'tv':
        return <Tv className="w-5 h-5 text-amber-400" />;
      case 'printer':
        return <Printer className="w-5 h-5 text-rose-400" />;
      case 'iot':
        return <Cpu className="w-5 h-5 text-emerald-400" />;
      default:
        return <Laptop className="w-5 h-5 text-emerald-400" />;
    }
  };

  const filteredDevices = (scanResult?.devices || []).filter((device) => {
    const matchesCategory =
      selectedCategory === 'all' || device.deviceCategory === selectedCategory;
    const matchesSearch =
      device.hostname.toLowerCase().includes(searchQuery.toLowerCase()) ||
      device.ip.includes(searchQuery) ||
      device.macVendor.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const categoryCounts = (scanResult?.devices || []).reduce(
    (acc, dev) => {
      acc[dev.deviceCategory] = (acc[dev.deviceCategory] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md relative overflow-hidden">
      {/* Top Header & Tab Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0">
            <Radar className={`w-6 h-6 ${(isScanningDevices || isScanningAir) ? 'animate-spin text-indigo-300' : ''}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-white tracking-tight">
                Wi-Fi Network Scanner Engine
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse"></span>
                Real-Time
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Scans your Wi-Fi subnet for connected devices and monitors nearby wireless access points (SSIDs).
            </p>
          </div>
        </div>

        {/* Tab Switcher & Refresh Button */}
        <div className="flex items-center gap-2 flex-wrap self-start md:self-auto">
          <div className="bg-slate-950 p-1 rounded-2xl border border-slate-800 flex items-center">
            <button
              onClick={() => setActiveScanTab('subnet')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeScanTab === 'subnet'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Server className="w-3.5 h-3.5" />
              <span>Connected Devices ({scanResult?.totalDevicesCount || 0})</span>
            </button>
            <button
              onClick={() => setActiveScanTab('wifi-air')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeScanTab === 'wifi-air'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>Nearby Wi-Fi ({wifiNetworks.length})</span>
            </button>
          </div>

          <button
            onClick={() => {
              setIsAutoRefresh(!isAutoRefresh);
              showToast(isAutoRefresh ? 'Auto Live Refresh paused' : 'Auto Live Refresh active (every 5s)');
            }}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
              isAutoRefresh
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
            }`}
            title="Toggle automatic 5-second live scan refresh"
          >
            {isAutoRefresh ? <Pause className="w-3.5 h-3.5 animate-pulse" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isAutoRefresh ? 'Live 5s' : 'Auto'}</span>
          </button>

          <button
            onClick={() => {
              if (activeScanTab === 'subnet') {
                runSubnetScan();
                showToast('Refreshed Wi-Fi Subnet Device Scan!');
              } else {
                runAirWifiScan();
                showToast('Refreshed Nearby Air Wi-Fi Networks!');
              }
            }}
            disabled={isScanningDevices || isScanningAir}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/30 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${(isScanningDevices || isScanningAir) ? 'animate-spin' : ''}`} />
            <span>Scan Now</span>
          </button>
        </div>
      </div>

      {/* VIEW 1: Subnet IP Devices Scanner */}
      {activeScanTab === 'subnet' && (
        <>
          {/* Summary Stats */}
          {scanResult && (
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Devices</p>
                <p className="text-xl font-black text-white mt-1 flex items-baseline gap-1">
                  <span>{scanResult.totalDevicesCount}</span>
                  <span className="text-xs font-semibold text-indigo-400">devices</span>
                </p>
              </div>

              <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Subnet Range</p>
                <p className="text-sm font-bold font-mono text-slate-200 mt-1 truncate">
                  {scanResult.subnet}
                </p>
              </div>

              <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Router / Gateway</p>
                <p className="text-sm font-bold font-mono text-slate-200 mt-1 truncate">
                  {scanResult.gatewayIp}
                </p>
              </div>

              <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Scan Duration</p>
                <p className="text-sm font-bold font-mono text-emerald-400 mt-1">
                  {scanResult.scanTimeMs} ms
                </p>
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar text-xs">
              {[
                { id: 'all', label: `All (${scanResult?.devices.length || 0})` },
                { id: 'pc', label: `Computers (${categoryCounts['pc'] || 0})` },
                { id: 'mobile', label: `Mobile (${categoryCounts['mobile'] || 0})` },
                { id: 'router', label: `Router (${categoryCounts['router'] || 0})` },
                { id: 'tv', label: `TV & IoT (${(categoryCounts['tv'] || 0) + (categoryCounts['iot'] || 0)})` },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer ${
                    selectedCategory === cat.id
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'bg-slate-950/60 text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="relative shrink-0 sm:w-64">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search IP, name, vendor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Devices Grid / List */}
          <div className="mt-4 space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {isScanningDevices ? (
              <div className="py-12 text-center bg-slate-950/40 rounded-2xl border border-dashed border-slate-800 flex flex-col items-center justify-center gap-3">
                <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin" />
                <p className="text-xs text-slate-400 font-medium">
                  Scanning local Wi-Fi subnet range for active IP addresses...
                </p>
              </div>
            ) : filteredDevices.length === 0 ? (
              <div className="py-8 text-center bg-slate-950/40 rounded-2xl border border-slate-800">
                <p className="text-xs text-slate-400">
                  No matching devices found. Try clearing search query or click "Scan Now".
                </p>
              </div>
            ) : (
              filteredDevices.map((device, idx) => (
                <div
                  key={`${device.ip}-${device.hostname}-${idx}`}
                  className={`bg-slate-950/70 border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all hover:border-indigo-500/40 ${
                    device.isLanPeer
                      ? 'border-indigo-500/40 bg-indigo-950/10'
                      : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                      {renderCategoryIcon(device.deviceCategory)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-white text-xs sm:text-sm truncate">
                          {device.hostname}
                        </p>
                        {device.isLanPeer && (
                          <span className="text-[9px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded-full border border-indigo-500/30 shrink-0">
                            PulseLAN Peer
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-400">
                        <span className="font-mono text-indigo-300 font-semibold">{device.ip}</span>
                        <span>•</span>
                        <span className="text-slate-400">{device.macVendor}</span>
                        <span>•</span>
                        <span className="text-emerald-400 font-mono">{device.latencyMs}ms ping</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/80">
                    <div className="hidden lg:flex items-center gap-1.5 text-[10px]">
                      {device.openPorts.slice(0, 3).map((port) => (
                        <span
                          key={port}
                          className="px-2 py-0.5 rounded-md bg-slate-900 text-slate-400 border border-slate-800 font-mono"
                        >
                          :{port}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          showToast(`Pinged ${device.ip}: ${device.latencyMs}ms latency (0% loss)`);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold border border-slate-800 transition-colors cursor-pointer"
                      >
                        Ping
                      </button>
                      {onSelectDeviceForTransfer && (
                        <button
                          onClick={() => onSelectDeviceForTransfer(device.ip, device.hostname)}
                          className="px-3.5 py-1.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-xs font-bold transition-all cursor-pointer"
                        >
                          Send File
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* VIEW 2: Nearby Air Wi-Fi Networks (SSIDs Scanner) */}
      {activeScanTab === 'wifi-air' && (
        <div className="mt-5 space-y-4">
          <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-800/40 flex items-start gap-3 text-xs text-slate-300">
            <Radio className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5 animate-pulse" />
            <div>
              <p className="font-bold text-white mb-0.5">Air Wireless Spectrum Inspector</p>
              <p className="text-slate-400 leading-relaxed">
                Detects nearby Wi-Fi Access Points, signal attenuation (dBm), channel spectrum usage, and encryption security standards.
              </p>
            </div>
          </div>

          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {wifiNetworks.map((net, idx) => (
              <div
                key={`ap-${net.bssid}-${net.ssid}-${idx}`}
                className={`bg-slate-950/80 border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all hover:border-indigo-500/40 ${
                  net.isConnected
                    ? 'border-indigo-500/60 bg-indigo-950/20 ring-1 ring-indigo-500/30'
                    : 'border-slate-800'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                    <Signal className={`w-5 h-5 ${net.signalPercentage > 75 ? 'text-emerald-400' : net.signalPercentage > 50 ? 'text-amber-400' : 'text-slate-500'}`} />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-white text-sm truncate">{net.ssid}</p>
                      {net.isConnected && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3" />
                          Connected AP
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 mt-1 text-[11px] text-slate-400">
                      <span className="font-mono text-indigo-300">{net.band}</span>
                      <span>•</span>
                      <span>Ch {net.channel}</span>
                      <span>•</span>
                      <span className="font-mono text-slate-500">{net.bssid}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="text-right">
                    <div className="flex items-center gap-1.5 justify-end">
                      <Lock className="w-3 h-3 text-slate-400" />
                      <span className="text-xs font-bold text-slate-200">{net.security}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] font-mono">
                      <span className="text-indigo-400 font-bold">{net.speedMbps} Mbps</span>
                      <span className="text-slate-500">|</span>
                      <span className="text-slate-300 font-bold">{net.rssi} dBm</span>
                    </div>
                  </div>

                  <div className="w-20 bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        net.signalPercentage > 75
                          ? 'bg-emerald-400'
                          : net.signalPercentage > 50
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${net.signalPercentage}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
