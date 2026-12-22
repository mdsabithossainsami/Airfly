import React, { useState, useRef, useEffect } from 'react';
import { canUseLiveCamera } from '../utils/device';
import { Camera, CameraOff, RefreshCw, Send, Sparkles, Image, Video, SwitchCamera, Check, ShieldCheck, Download, Trash2, Eye } from 'lucide-react';

interface CameraShareProps {
  onSharePhotoFile: (file: File) => void;
  onAddClipboardText: (text: string) => void;
  showToast: (msg: string) => void;
}

export const CameraShare: React.FC<CameraShareProps> = ({
  onSharePhotoFile,
  onAddClipboardText,
  showToast,
}) => {
  const [isCameraOn, setIsCameraOn] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [activeFilter, setActiveFilter] = useState<'normal' | 'contrast' | 'cyber' | 'warm' | 'bw'>('normal');
  const [capturedPhotos, setCapturedPhotos] = useState<{ id: string; url: string; blob: Blob; timestamp: string }[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<{ id: string; url: string; blob: Blob } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraRef = useRef<HTMLInputElement | null>(null);

  // Start Camera Stream
  const startCamera = async () => {
    // Phones open Airfly over plain http, where browsers do not allow a live
    // camera preview: use the phone's own camera app instead.
    if (!canUseLiveCamera()) {
      nativeCameraRef.current?.click();
      return;
    }
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraOn(true);
      showToast('Camera active! Snap a photo to broadcast over LAN');
    } catch (err) {
      console.error('Camera access error:', err);
      showToast('Could not access camera. Please check permissions.');
    }
  };

  // Stop Camera Stream
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Switch facing mode
  const handleToggleFacingMode = () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);
    if (isCameraOn) {
      startCamera();
    }
  };

  // Snap Photo
  const handleCapturePhoto = () => {
    if (!videoRef.current) return;

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    // Apply Filter on Canvas
    if (activeFilter === 'bw') ctx.filter = 'grayscale(100%)';
    else if (activeFilter === 'contrast') ctx.filter = 'contrast(140%) saturate(120%)';
    else if (activeFilter === 'cyber') ctx.filter = 'hue-rotate(90deg) contrast(130%)';
    else if (activeFilter === 'warm') ctx.filter = 'sepia(40%) saturate(140%)';
    else ctx.filter = 'none';

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const newPhoto = {
        id: `snap-${Date.now()}`,
        url,
        blob,
        timestamp: new Date().toLocaleTimeString(),
      };

      setCapturedPhotos((prev) => [newPhoto, ...prev]);
      setSelectedPhoto(newPhoto);
      showToast('Photo captured! Click "Share to LAN" to send to all devices.');
    }, 'image/jpeg', 0.92);
  };

  // Broadcast Photo to LAN
  const handleShareToLan = (photo: { id: string; blob: Blob }) => {
    const file = new File([photo.blob], `LAN_Camera_Snap_${Date.now()}.jpg`, {
      type: 'image/jpeg',
    });

    onSharePhotoFile(file);
    showToast('Photo shared with every device on this Wi-Fi');
  };

  const getFilterStyle = () => {
    switch (activeFilter) {
      case 'bw':
        return 'grayscale(100%)';
      case 'contrast':
        return 'contrast(140%) saturate(120%)';
      case 'cyber':
        return 'hue-rotate(90deg) contrast(130%)';
      case 'warm':
        return 'sepia(40%) saturate(140%)';
      default:
        return 'none';
    }
  };

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md space-y-5">
      <input
        ref={nativeCameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onSharePhotoFile(file);
            showToast('Photo shared with every device on this Wi-Fi');
          }
          e.target.value = '';
        }}
      />
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Camera className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Instant LAN Camera Share
            </h3>
            <p className="text-xs text-slate-400">
              Snap photos or clips with your webcam/phone camera and broadcast live to all LAN devices
            </p>
          </div>
        </div>

        {/* Toggle Controls */}
        <div className="flex items-center gap-2">
          {isCameraOn ? (
            <>
              <button
                onClick={handleToggleFacingMode}
                className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all cursor-pointer"
                title="Switch Camera (Front / Back)"
              >
                <SwitchCamera className="w-4 h-4" />
              </button>
              <button
                onClick={stopCamera}
                className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <CameraOff className="w-4 h-4" />
                <span>Turn Off</span>
              </button>
            </>
          ) : (
            <button
              onClick={startCamera}
              className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-lg shadow-amber-600/30 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Start Camera</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Camera Viewport */}
      {isCameraOn ? (
        <div className="relative rounded-2xl overflow-hidden bg-black border border-slate-800 shadow-2xl aspect-video flex items-center justify-center group">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ filter: getFilterStyle() }}
            className="w-full h-full object-cover"
          />

          {/* Filter Bar overlay */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 p-2 bg-slate-950/70 backdrop-blur-md rounded-xl border border-white/10 text-xs">
            <span className="font-bold text-amber-400 text-[11px] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Filter:
            </span>
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(['normal', 'contrast', 'cyber', 'warm', 'bw'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setActiveFilter(filter)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer ${
                    activeFilter === filter
                      ? 'bg-amber-500 text-slate-950 font-black'
                      : 'bg-slate-900/80 text-slate-300 hover:text-white'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {/* Snap Shutter Button */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
            <button
              onClick={handleCapturePhoto}
              className="w-16 h-16 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 flex items-center justify-center shadow-2xl border-4 border-slate-950/80 transition-all cursor-pointer"
              title="Take Photo Snap"
            >
              <Camera className="w-8 h-8" />
            </button>
          </div>
        </div>
      ) : (
        <div className="py-12 bg-slate-950/40 rounded-2xl border border-dashed border-slate-800 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-slate-500 flex items-center justify-center">
            <Camera className="w-6 h-6" />
          </div>
          <p className="text-xs text-slate-400 font-medium max-w-sm">
            Camera is inactive. Click "Start Camera" to take instant photos or scan documents to share directly over local network.
          </p>
        </div>
      )}

      {/* Captured Snaps Bar */}
      {capturedPhotos.length > 0 && (
        <div className="space-y-3 pt-2">
          <p className="text-xs font-bold text-slate-300 flex items-center gap-2">
            <Image className="w-4 h-4 text-amber-400" />
            <span>Captured Camera Snaps ({capturedPhotos.length})</span>
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {capturedPhotos.map((photo) => (
              <div
                key={photo.id}
                className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950 group"
              >
                <img src={photo.url} alt="Snap" className="w-full h-28 object-cover" />
                <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-2 p-2">
                  <button
                    onClick={() => handleShareToLan(photo)}
                    className="p-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 shadow-lg cursor-pointer"
                    title="Share to LAN"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={photo.url}
                    download={`Camera_Snap_${photo.id}.jpg`}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                    title="Download"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
