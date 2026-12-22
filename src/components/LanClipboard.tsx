import React, { useState } from 'react';
import { Copy, Check, Send, Link, Code, FileText, Trash2, Sparkles, Clipboard, QrCode, Key, Phone, ArrowDown } from 'lucide-react';
import QRCode from 'qrcode';
import { ClipboardItem } from '../types';
import { formatTimeAgo, copyText, canReadClipboard } from '../utils/device';

interface LanClipboardProps {
  items: ClipboardItem[];
  onAddClip: (text: string) => void;
  onDeleteClip: (id: string) => void;
}

export const LanClipboard: React.FC<LanClipboardProps> = ({
  items,
  onAddClip,
  onDeleteClip,
}) => {
  const [inputText, setInputText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrModalText, setQrModalText] = useState<string | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputText.trim()) {
      onAddClip(inputText.trim());
      setInputText('');
    }
  };

  const handleCopy = (id: string, text: string) => {
    void copyText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Quick read from system clipboard
  const handlePasteSystemClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setInputText(text);
        onAddClip(text);
        setInputText('');
      }
    } catch (err) {
      console.warn('System clipboard read restricted:', err);
    }
  };

  // Generate QR for Clip
  const handleShowQrForClip = async (text: string) => {
    try {
      const dataUrl = await QRCode.toDataURL(text, { width: 280, margin: 2 });
      setQrCodeDataUrl(dataUrl);
      setQrModalText(text);
    } catch (err) {
      console.error('Error generating QR for clip:', err);
    }
  };

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-2xl bg-purple-500/20 text-purple-400 border border-purple-500/30">
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white tracking-tight">
              LAN Live Clipboard Sync
            </h3>
            <p className="text-xs text-slate-400">
              Paste links, codes, or Wi-Fi keys on PC and read on Mobile instantly over LAN
            </p>
          </div>
        </div>

        {/* System Clipboard Quick Paste Button (needs https or this computer) */}
        {canReadClipboard() && (
        <button
          onClick={handlePasteSystemClipboard}
          className="px-3.5 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600 text-purple-300 hover:text-white border border-purple-500/30 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer self-start sm:self-auto"
          title="Paste from your device's system clipboard"
        >
          <Clipboard className="w-4 h-4" />
          <span>Paste System Clipboard</span>
        </button>
        )}
      </div>

      {/* Input Box */}
      <form onSubmit={handleSubmit} className="flex gap-2.5">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Paste URL, code snippet, Wi-Fi password or text to share..."
          className="flex-1 px-4 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          className="px-5 py-3 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-2xl font-bold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-lg shadow-purple-600/30 shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>Share Clip</span>
        </button>
      </form>

      {/* Quick Preset Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs no-scrollbar">
        <span className="text-[10px] text-slate-500 uppercase font-bold shrink-0">Quick Presets:</span>
        <button
          onClick={() => setInputText('WIFI:S:HomeNetwork;P:SuperSecretPass123;;')}
          className="px-2.5 py-1 rounded-lg bg-slate-950 text-slate-300 hover:text-white border border-slate-800 text-[11px] font-mono flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Key className="w-3 h-3 text-amber-400" />
          <span>Wi-Fi Config QR</span>
        </button>
        <button
          onClick={() => setInputText('https://github.com')}
          className="px-2.5 py-1 rounded-lg bg-slate-950 text-slate-300 hover:text-white border border-slate-800 text-[11px] font-mono flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Link className="w-3 h-3 text-indigo-400" />
          <span>URL</span>
        </button>
      </div>

      {/* List of Shared Clips */}
      <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
        {items.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 bg-slate-950/40 rounded-2xl border border-dashed border-slate-800">
            LAN Clipboard is empty. Share a link, snippet or Wi-Fi key above!
          </div>
        ) : (
          items.map((item) => {
            const isUrl = item.type === 'url';
            return (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-start justify-between gap-3 group hover:border-purple-500/40 transition-colors"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    {isUrl ? (
                      <span className="flex items-center gap-1 text-indigo-400">
                        <Link className="w-3 h-3" /> Link
                      </span>
                    ) : item.type === 'code' ? (
                      <span className="flex items-center gap-1 text-amber-400">
                        <Code className="w-3 h-3" /> Code
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-slate-400">
                        <FileText className="w-3 h-3" /> Text
                      </span>
                    )}
                    <span>•</span>
                    <span>By {item.uploaderName}</span>
                    <span>•</span>
                    <span className="font-mono">{formatTimeAgo(item.createdAt)}</span>
                  </div>

                  {isUrl ? (
                    <a
                      href={item.text}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs sm:text-sm font-semibold text-indigo-400 hover:underline break-all block"
                    >
                      {item.text}
                    </a>
                  ) : (
                    <p className="text-xs sm:text-sm font-mono text-slate-200 break-all whitespace-pre-wrap bg-slate-900/90 p-3 rounded-xl border border-slate-800">
                      {item.text}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleShowQrForClip(item.text)}
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-bold transition-colors cursor-pointer"
                    title="Show QR Code for Phone Camera Scan"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleCopy(item.id, item.text)}
                    className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => onDeleteClip(item.id)}
                    className="p-2 rounded-xl hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                    title="Delete clip"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* QR Code Modal for Clip */}
      {qrCodeDataUrl && qrModalText && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl animate-in zoom-in-95 duration-200">
            <h3 className="text-base font-bold text-white">Scan QR with Phone</h3>
            <div className="bg-white p-4 rounded-2xl inline-block shadow-lg border border-slate-200">
              <img src={qrCodeDataUrl} alt="Clip QR Code" className="w-48 h-48 mx-auto" />
            </div>
            <p className="text-xs font-mono text-slate-400 break-all max-h-20 overflow-y-auto p-2 bg-slate-950 rounded-xl border border-slate-800">
              {qrModalText}
            </p>
            <button
              onClick={() => {
                setQrCodeDataUrl(null);
                setQrModalText(null);
              }}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Close QR
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
