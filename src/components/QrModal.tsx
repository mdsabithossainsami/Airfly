import React, { useEffect, useRef, useState } from 'react';
import { copyText } from '../utils/device';
import QRCode from 'qrcode';
import { X, Copy, Check, Wifi, Smartphone, Laptop } from 'lucide-react';
import { NetworkInfo } from '../types';

interface QrModalProps {
  isOpen: boolean;
  onClose: () => void;
  networkInfo: NetworkInfo | null;
}

export const QrModal: React.FC<QrModalProps> = ({ isOpen, onClose, networkInfo }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedIp, setSelectedIp] = useState<string>('');
  const [copied, setCopied] = useState(false);

  // Set default selected IP when networkInfo changes
  useEffect(() => {
    if (networkInfo && networkInfo.ips.length > 0) {
      setSelectedIp(networkInfo.ips[0]);
    }
  }, [networkInfo]);

  // Construct target URL for mobile phone
  const port = networkInfo?.port || 3000;
  const lanUrl = selectedIp ? `http://${selectedIp}:${port}` : window.location.origin;

  // Generate QR Code onto canvas
  useEffect(() => {
    if (isOpen && canvasRef.current) {
      const urlToEncode = lanUrl;
      QRCode.toCanvas(
        canvasRef.current,
        urlToEncode,
        {
          width: 240,
          margin: 2,
          color: {
            dark: '#0f172a',
            light: '#ffffff',
          },
        },
        (error) => {
          if (error) console.error('Failed to render QR Code:', error);
        }
      );
    }
  }, [isOpen, lanUrl]);

  if (!isOpen) return null;

  const handleCopy = (text: string) => {
    void copyText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/30">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base tracking-tight">
                Connect Mobile Phone
              </h3>
              <p className="text-xs text-slate-400">
                Direct LAN Connection • No Internet Needed
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* LAN Instructions */}
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 flex items-start gap-3 text-amber-300 text-xs leading-relaxed">
            <Wifi className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-200">Same Wi-Fi Network:</span> Ensure your PC and mobile phone are connected to the same Wi-Fi router or Phone Hotspot.
            </div>
          </div>

          {/* QR Display */}
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="p-3.5 bg-white border border-slate-700 rounded-2xl shadow-xl">
              <canvas ref={canvasRef} className="w-56 h-56 rounded-xl"></canvas>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              Scan with your Phone's Camera to join LAN session
            </p>
          </div>

          {/* Network Address Selector */}
          {networkInfo && networkInfo.ips.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Select Local Network IP
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {networkInfo.ips.map((ip) => (
                  <button
                    key={ip}
                    onClick={() => setSelectedIp(ip)}
                    className={`px-3.5 py-2.5 text-xs font-mono rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                      selectedIp === ip
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300 font-bold'
                        : 'bg-slate-800/40 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span>{ip}:{port}</span>
                    {selectedIp === ip && <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse"></span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Manual URL Link */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Or open in Mobile Browser
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={lanUrl}
                className="flex-1 px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-xs font-mono text-white focus:outline-none"
              />
              <button
                onClick={() => handleCopy(lanUrl)}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md shadow-indigo-600/30 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-1.5 font-mono">
            <Laptop className="w-3.5 h-3.5 text-slate-500" />
            <span>Host: {networkInfo?.hostname || 'Local Node'}</span>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 text-white font-bold hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
