import React, { useState } from 'react';
import { copyText } from '../utils/device';
import { QrCode, Copy, Check, Smartphone, Wifi } from 'lucide-react';
import { NetworkInfo } from '../types';

interface ConnectCardProps {
  networkInfo: NetworkInfo | null;
  onOpenQr: () => void;
}

/** Shows the addresses other devices on the Wi-Fi use to open Airfly. */
export const ConnectCard: React.FC<ConnectCardProps> = ({ networkInfo, onOpenQr }) => {
  const [copied, setCopied] = useState<string | null>(null);
  const port = networkInfo?.port ?? 3000;
  const urls = (networkInfo?.ips ?? []).filter((ip) => ip !== '127.0.0.1').map((ip) => `http://${ip}:${port}`);

  const copy = (url: string) => {
    void copyText(url);
    setCopied(url);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/5 bg-gradient-to-br from-indigo-600/25 via-slate-900/70 to-slate-900/70 p-5 shadow-xl backdrop-blur sm:p-6">
      <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/40">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">Connect another device</h2>
            <p className="mt-0.5 max-w-md text-sm text-slate-300">
              On a phone, tablet or computer on the <span className="font-semibold text-white">same Wi-Fi</span>, open this
              address, scan the QR code, or use the Airfly Android app.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 md:items-end">
          {urls.length === 0 && (
            <p className="flex items-center gap-2 text-sm text-amber-300">
              <Wifi className="h-4 w-4" /> This computer is not on a network yet.
            </p>
          )}
          {urls.map((url) => (
            <button
              key={url}
              onClick={() => copy(url)}
              className="group flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 font-mono text-sm text-white transition hover:border-indigo-400"
              title="Copy address"
            >
              {url}
              {copied === url ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4 text-slate-500 group-hover:text-slate-300" />}
            </button>
          ))}
          <button
            onClick={onOpenQr}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-slate-900 transition hover:bg-indigo-100"
          >
            <QrCode className="h-4 w-4" /> Show QR code
          </button>
        </div>
      </div>
    </section>
  );
};
