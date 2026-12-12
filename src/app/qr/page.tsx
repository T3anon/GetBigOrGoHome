'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  QrCode,
  Upload,
  Trash2,
  RefreshCw,
  Maximize2,
  X,
  AlertCircle,
  CheckCircle2,
  Download,
  Sun,
  Moon,
  Dumbbell,
  ShieldCheck,
  FileImage,
} from 'lucide-react';

const MAX_SIZE_MB = 2;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

export default function QrCodePage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [qrCode, setQrCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [scannerMode, setScannerMode] = useState(true); // Bright white background for scanners
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    } else if (user) {
      fetchQrCode();
    }
  }, [user, authLoading]);

  const fetchQrCode = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/qr');
      if (res.ok) {
        const data = await res.json();
        setQrCode(data.qrCode || null);
      }
    } catch (err) {
      console.error('Error fetching QR code:', err);
    } finally {
      setLoading(false);
    }
  };

  const validateAndProcessFile = (file: File) => {
    setErrorMsg('');
    setSuccessMsg('');

    // Check file type
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Invalid file type. Please upload an image (PNG, JPG, JPEG, WEBP, or GIF).');
      return;
    }

    // Check file size (ensure it is not too big)
    if (file.size > MAX_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      setErrorMsg(
        `Image is too large (${sizeMb} MB). Maximum allowed size is ${MAX_SIZE_MB} MB. Please select a smaller image or screenshot.`
      );
      return;
    }

    // Read and upload image
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = e.target?.result as string;
      if (base64) {
        await uploadQrImage(base64);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Failed to read image file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const uploadQrImage = async (base64String: string) => {
    setUploading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/qr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64String }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload QR code');
      }

      setQrCode(data.qrCode);
      setSuccessMsg('QR code uploaded and saved successfully!');
      if (refreshUser) {
        await refreshUser();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error uploading QR code image.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to remove your uploaded QR code / gym pass?')) {
      return;
    }

    setDeleting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/qr', { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete QR code');
      }

      setQrCode(null);
      setSuccessMsg('QR code removed.');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      if (refreshUser) {
        await refreshUser();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error deleting QR code.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownload = () => {
    if (!qrCode) return;
    const link = document.createElement('a');
    link.href = qrCode;
    link.download = `gym-pass-${user?.name?.toLowerCase().replace(/\s+/g, '-') || 'pass'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="text-center py-20 text-zinc-400">
        <Dumbbell className="w-8 h-8 animate-spin mx-auto text-red-500 mb-2" />
        <p>Loading QR code / Gym Pass...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/png, image/jpeg, image/jpg, image/webp, image/gif"
        className="hidden"
      />

      {/* Header Banner */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-500 shadow-sm flex-shrink-0">
              <QrCode className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                Gym Pass / QR Code
              </h1>
              <p className="text-sm text-zinc-400 mt-0.5">
                Upload and display your membership barcode or QR code for quick check-in at the gym.
              </p>
            </div>
          </div>

          {qrCode && (
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-semibold rounded-lg border border-zinc-700 transition-all flex-shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${uploading ? 'animate-spin' : ''}`} />
              Replace Pass
            </button>
          )}
        </div>
      </div>

      {/* Feedback Messages */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div className="flex-1 font-medium">{errorMsg}</div>
          <button onClick={() => setErrorMsg('')} className="text-red-400 hover:text-red-300">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div className="flex-1 font-medium">{successMsg}</div>
          <button onClick={() => setSuccessMsg('')} className="text-emerald-400 hover:text-emerald-300">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* QR Code Display or Upload Box */}
      {qrCode ? (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4 flex-wrap gap-3">
            <div className="flex items-center gap-2 text-sm text-zinc-300 font-medium">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Member Pass: <span className="text-white font-semibold">{user?.name}</span></span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setScannerMode(!scannerMode)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold border border-zinc-700 transition-all"
                title="Toggle bright scanner background for turnstiles"
              >
                {scannerMode ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-zinc-400" />
                    Dark Frame
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    Scanner Light Mode
                  </>
                )}
              </button>

              <button
                onClick={() => setIsFullscreen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold border border-zinc-700 transition-all"
                title="Fullscreen for check-in"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Fullscreen
              </button>
            </div>
          </div>

          {/* QR Code Image Card Container */}
          <div className="flex flex-col items-center justify-center p-4 sm:p-8">
            <div
              className={`rounded-2xl p-6 sm:p-8 shadow-xl transition-all max-w-md w-full flex flex-col items-center justify-center border ${
                scannerMode
                  ? 'bg-white border-zinc-200 shadow-zinc-950/20'
                  : 'bg-zinc-950 border-zinc-800 shadow-black/40'
              }`}
            >
              <div className="relative group max-w-full flex items-center justify-center">
                {/* Image */}
                <img
                  src={qrCode}
                  alt="Gym Pass / QR Code"
                  className="max-h-80 sm:max-h-96 w-auto object-contain rounded-lg shadow-sm"
                />
              </div>

              <div className="mt-4 pt-3 border-t w-full text-center border-dashed border-zinc-300/40">
                <p className={`text-xs font-bold tracking-wider uppercase ${scannerMode ? 'text-zinc-800' : 'text-zinc-400'}`}>
                  {user?.name} &bull; GET BIG OR GO HOME
                </p>
              </div>
            </div>
          </div>

          {/* Actions Bottom Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-zinc-800">
            <button
              onClick={handleDownload}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-semibold rounded-lg border border-zinc-700 transition-all"
            >
              <Download className="w-4 h-4" />
              Download Image
            </button>

            <button
              onClick={handleDelete}
              disabled={deleting}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-red-600/10 hover:bg-red-600/20 text-red-400 text-sm font-semibold rounded-lg border border-red-500/30 transition-all"
            >
              <Trash2 className="w-4 h-4" />
              {deleting ? 'Removing...' : 'Delete Pass'}
            </button>
          </div>
        </div>
      ) : (
        /* Upload Area */
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-8 sm:p-12 text-center space-y-6">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 transition-all cursor-pointer flex flex-col items-center justify-center gap-4 ${
              isDragging
                ? 'border-red-500 bg-red-500/10'
                : 'border-zinc-700 hover:border-zinc-500 hover:bg-zinc-800/50 bg-zinc-950/40'
            }`}
          >
            <div className="w-16 h-16 rounded-full bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-500 shadow-inner">
              {uploading ? (
                <RefreshCw className="w-8 h-8 animate-spin" />
              ) : (
                <Upload className="w-8 h-8" />
              )}
            </div>

            <div className="space-y-1.5 max-w-sm">
              <h3 className="text-lg font-bold text-white">
                {uploading ? 'Uploading your QR code...' : 'Upload Gym Pass / QR Code'}
              </h3>
              <p className="text-sm text-zinc-400">
                Drag and drop your gym barcode or QR code image here, or{' '}
                <span className="text-red-400 font-medium hover:underline">browse files</span>.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-zinc-400 bg-zinc-800/80 px-3 py-1.5 rounded-full border border-zinc-700/60 mt-2">
              <FileImage className="w-3.5 h-3.5 text-zinc-400" />
              <span>PNG, JPG, WEBP, or GIF &bull; Max {MAX_SIZE_MB} MB</span>
            </div>
          </div>

          <div className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
            Tip: Take a screenshot or photo of your gym membership keytag or app barcode and upload it here so you always have it ready on your phone or browser when entering the gym.
          </div>
        </div>
      )}

      {/* Fullscreen Modal for Easy Turnstile Scanning */}
      {isFullscreen && qrCode && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setIsFullscreen(false)}
        >
          <div
            className="relative bg-white rounded-3xl p-6 sm:p-10 max-w-md w-full flex flex-col items-center justify-center shadow-2xl border-4 border-zinc-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setIsFullscreen(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 transition-all"
              aria-label="Close fullscreen"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="text-center mb-4">
              <span className="text-xs font-black tracking-wider uppercase text-zinc-500">
                Gym Check-In Pass
              </span>
              <h3 className="text-xl font-bold text-zinc-900">{user?.name}</h3>
            </div>

            <div className="p-2 flex items-center justify-center">
              <img
                src={qrCode}
                alt="Gym Pass Fullscreen"
                className="max-h-[60vh] max-w-full object-contain rounded-lg"
              />
            </div>

            <p className="text-xs text-zinc-500 font-medium text-center mt-4">
              Hold this barcode / QR code up to the front desk scanner or turnstile
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
