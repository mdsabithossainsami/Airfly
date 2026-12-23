import { DeviceType } from '../types';

export function detectDeviceDetails(): {
  id: string;
  name: string;
  deviceType: DeviceType;
  os: string;
} {
  const userAgent = navigator.userAgent || '';
  let deviceType: DeviceType = 'pc';
  let os = 'Unknown OS';

  // Detect OS
  if (/android/i.test(userAgent)) {
    os = 'Android';
    deviceType = /tablet/i.test(userAgent) ? 'tablet' : 'mobile';
  } else if (/iPad|iPhone|iPod/.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    os = /iPad/.test(userAgent) ? 'iPadOS' : 'iOS';
    deviceType = /iPad/.test(userAgent) ? 'tablet' : 'mobile';
  } else if (/Mac/i.test(userAgent)) {
    os = 'macOS';
    deviceType = 'pc';
  } else if (/Win/i.test(userAgent)) {
    os = 'Windows';
    deviceType = 'pc';
  } else if (/Linux/i.test(userAgent)) {
    os = 'Linux';
    deviceType = 'pc';
  }

  // Get or generate persistent unique device ID from localStorage
  let savedId = localStorage.getItem('lanshare_device_id');
  const appId = /DeviceId\/([A-Za-z0-9_]+)/.exec(userAgent);
  if (appId) {
    savedId = appId[1];
    localStorage.setItem('lanshare_device_id', savedId);
  }
  if (!savedId) {
    savedId = 'dev_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
    localStorage.setItem('lanshare_device_id', savedId);
  }

  // Get or generate default name. The Airfly Android app tells its phone's name
  // in the user agent ("AirflyAndroid/1.3.0 DeviceName/<name>").
  let savedName = localStorage.getItem('lanshare_device_name');
  const appName = /DeviceName\/([^\s;)]+)/.exec(userAgent);
  if (!savedName && appName) {
    try {
      savedName = decodeURIComponent(appName[1]).slice(0, 40);
      localStorage.setItem('lanshare_device_name', savedName);
    } catch {
      // ignore a malformed name
    }
  }
  if (!savedName) {
    if (deviceType === 'mobile') {
      savedName = os === 'iOS' ? 'iPhone' : 'Android Phone';
    } else if (deviceType === 'tablet') {
      savedName = os === 'iPadOS' ? 'iPad' : 'Android Tablet';
    } else {
      savedName = `${os} PC`;
    }
    localStorage.setItem('lanshare_device_name', savedName);
  }

  return {
    id: savedId,
    name: savedName,
    deviceType,
    os,
  };
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

export function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 10) return 'Just now';
  if (seconds < 60) return `${seconds}s ago`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!bytesPerSec || bytesPerSec < 1) return '0 B/s';
  return `${formatBytes(bytesPerSec)}/s`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.max(1, Math.round(ms))} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0)} s`;
  const m = Math.floor(s / 60);
  return `${m}m ${Math.round(s % 60)}s`;
}

/**
 * Copies text to the clipboard. Phones open Airfly over plain http on the
 * local network, where navigator.clipboard does not exist, so this falls back
 * to a hidden text field.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (window.isSecureContext && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/** True when the browser can read the clipboard (only on https or this computer). */
export const canReadClipboard = (): boolean =>
  typeof window !== 'undefined' && window.isSecureContext && Boolean(navigator.clipboard?.readText);

/** True when a live camera preview is possible (only on https or this computer). */
export const canUseLiveCamera = (): boolean =>
  typeof window !== 'undefined' && window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia);

/** True when this browser runs inside the Airfly Android app. */
export const isAndroidApp = (): boolean => /AirflyAndroid\//.test(navigator.userAgent);
