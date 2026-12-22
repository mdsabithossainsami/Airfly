import React, { useState } from 'react';
import { ShieldCheck, Lock, KeyRound, X, Check, AlertCircle } from 'lucide-react';

interface PinModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Checks the entered PIN (on the server). Resolves true if it is correct. */
  onVerify: (pin: string) => Promise<boolean>;
  onSuccess: (pin: string) => void;
  title?: string;
  description?: string;
  isSettingPin?: boolean;
  onPinConfigured?: (newPin: string) => void;
}

export const PinModal: React.FC<PinModalProps> = ({
  isOpen,
  onClose,
  onVerify,
  onSuccess,
  title = 'PIN Verification Required',
  description = 'Enter the 4-digit Airfly Security PIN to complete transfer.',
  isSettingPin = false,
  onPinConfigured,
}) => {
  const [pin, setPin] = useState(['', '', '', '']);
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);

  if (!isOpen) return null;

  const handleDigitChange = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    if (!/^\d*$/.test(value)) return;

    const newPin = [...pin];
    newPin[index] = value;
    setPin(newPin);
    setError(false);

    // Auto focus next input
    if (value && index < 3) {
      const nextInput = document.getElementById(`pin-input-${index + 1}`);
      if (nextInput) nextInput.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      const prevInput = document.getElementById(`pin-input-${index - 1}`);
      if (prevInput) prevInput.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking) return;
    const entered = pin.join('');

    if (entered.length < 4) {
      setError(true);
      return;
    }

    if (isSettingPin) {
      if (onPinConfigured) onPinConfigured(entered);
      setPin(['', '', '', '']);
      onClose();
      return;
    }

    setChecking(true);
    const ok = await onVerify(entered).catch(() => false);
    setChecking(false);

    if (ok) {
      onSuccess(entered);
      setPin(['', '', '', '']);
      onClose();
    } else {
      setError(true);
      setPin(['', '', '', '']);
      const firstInput = document.getElementById('pin-input-0');
      if (firstInput) firstInput.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl relative space-y-5">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-full bg-slate-800/50 hover:bg-slate-800 transition-all cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center mx-auto shadow-lg shadow-indigo-600/10">
            {isSettingPin ? <KeyRound className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
          </div>
          <h3 className="text-lg font-bold text-white tracking-tight">{title}</h3>
          <p className="text-xs text-slate-400">{description}</p>
        </div>

        {/* PIN Inputs */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex justify-center items-center gap-3">
            {pin.map((digit, idx) => (
              <input
                key={idx}
                id={`pin-input-${idx}`}
                type="password"
                maxLength={1}
                value={digit}
                onChange={(e) => handleDigitChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                className={`w-12 h-14 text-center font-mono font-black text-2xl bg-slate-950 border ${
                  error
                    ? 'border-red-500 text-red-400'
                    : digit
                    ? 'border-indigo-500 text-indigo-300'
                    : 'border-slate-800 text-white'
                } rounded-2xl focus:outline-none focus:border-indigo-400 transition-all shadow-inner`}
                autoFocus={idx === 0}
              />
            ))}
          </div>

          {error && (
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-red-400 bg-red-500/10 py-2 rounded-xl border border-red-500/20 animate-shake">
              <AlertCircle className="w-4 h-4" />
              <span>{isSettingPin ? 'Please enter a 4-digit PIN' : 'Incorrect Security PIN. Try again.'}</span>
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={checking}
              className="flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-lg shadow-indigo-600/30 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isSettingPin ? 'Save PIN' : 'Verify'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
