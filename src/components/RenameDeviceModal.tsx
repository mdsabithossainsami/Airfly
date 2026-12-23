import React, { useEffect, useState } from 'react';
import { X, Smartphone, Laptop, Tablet, Check } from 'lucide-react';
import { DeviceType } from '../types';

interface RenameDeviceModalProps {
  isOpen: boolean;
  currentName: string;
  deviceType: DeviceType;
  os: string;
  onClose: () => void;
  onSave: (name: string) => void;
  /** First start: ask for a name instead of offering a rename */
  welcome?: boolean;
}

const SUGGESTIONS: Record<DeviceType, string[]> = {
  pc: ['My Laptop', 'Office PC', 'Home Desktop'],
  mobile: ['My Phone', 'Work Phone'],
  tablet: ['My Tablet', 'Family iPad'],
};

export const RenameDeviceModal: React.FC<RenameDeviceModalProps> = ({
  isOpen,
  currentName,
  deviceType,
  os,
  onClose,
  onSave,
  welcome = false,
}) => {
  const [name, setName] = useState(currentName);

  useEffect(() => {
    if (isOpen) setName(currentName);
  }, [isOpen, currentName]);

  if (!isOpen) return null;

  const trimmed = name.trim();
  const valid = trimmed.length >= 1 && trimmed.length <= 40;
  const Icon = deviceType === 'mobile' ? Smartphone : deviceType === 'tablet' ? Tablet : Laptop;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onSave(trimmed);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md" onClick={onClose}>
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
      >
        <button type="button" onClick={onClose} className="absolute right-4 top-4 cursor-pointer rounded-full p-2 text-slate-400 hover:bg-slate-800 hover:text-white">
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-600/20 text-indigo-300">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">{welcome ? 'Welcome to Airfly!' : 'Rename this device'}</h3>
            <p className="text-xs text-slate-400">
              {welcome ? 'What should other devices call this ' + (deviceType === 'pc' ? 'computer' : deviceType === 'tablet' ? 'tablet' : 'phone') + '?' : `Other devices see this name (${os}).`}
            </p>
          </div>
        </div>
        <div>
          <input
            autoFocus
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-base text-white focus:border-indigo-500 focus:outline-none"
            placeholder="e.g. Living Room Laptop"
          />
          <div className="mt-1 text-right text-[11px] text-slate-500">{trimmed.length}/40</div>
        </div>
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS[deviceType].map((s) => (
            <button
              type="button"
              key={s}
              onClick={() => setName(s)}
              className="cursor-pointer rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300 hover:bg-slate-700"
            >
              {s}
            </button>
          ))}
        </div>
        <button
          type="submit"
          disabled={!valid}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Check className="h-4 w-4" /> {welcome ? 'Continue' : 'Save name'}
        </button>
      </form>
    </div>
  );
};
