'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Dumbbell,
  User,
  Lock,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const errorParam = searchParams.get('error');
    if (errorParam) {
      if (errorParam === 'google_not_configured') {
        setError('Google authentication is ready! To activate it, set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local');
      } else if (errorParam === 'google_token_exchange_failed') {
        setError('Google login failed during token verification. Please try again.');
      } else if (errorParam === 'google_auth_failed') {
        setError('Google authentication could not be completed. Please try again.');
      } else {
        setError(decodeURIComponent(errorParam));
      }
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await login(email, password);
    setLoading(false);

    if (result.success) {
      router.push('/');
    } else {
      setError(result.error || 'Invalid credentials');
    }
  };

  return (
    <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-8 sm:p-10 shadow-xl space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 mx-auto rounded-xl bg-red-600 p-0.5 shadow-md shadow-red-950/40">
          <div className="w-full h-full bg-zinc-950 rounded-[10px] flex items-center justify-center">
            <Dumbbell className="w-6 h-6 text-red-500" />
          </div>
        </div>
        <h1 className="text-2xl font-black text-white uppercase tracking-tight font-display">
          SIGN <span className="text-red-500">IN</span>
        </h1>
        <p className="text-xs text-zinc-400">
          Sign in with Google or your username to access your training dashboard
        </p>
      </div>

      {/* Admin Credential Banner */}
      <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center gap-3 text-xs text-zinc-300">
        <ShieldCheck className="w-5 h-5 text-red-500 flex-shrink-0" />
        <div>
          <span className="font-bold text-white">Default Account: </span>
          <span className="text-red-400 font-mono">admin123</span> / password: <span className="text-red-400 font-mono">admin123</span>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs text-center font-medium animate-in fade-in flex items-center justify-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Google Authenticate Button */}
      <a
        href="/api/auth/google"
        className="w-full py-2.5 px-4 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/80 text-white font-semibold text-xs flex items-center justify-center gap-3 transition-all shadow-sm group"
      >
        <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          />
        </svg>
        <span className="group-hover:text-red-400 transition-colors">Continue with Google</span>
      </a>

      {/* Divider */}
      <div className="relative flex items-center justify-center">
        <div className="border-t border-zinc-800 w-full" />
        <span className="bg-zinc-900 px-3 text-[11px] font-bold text-zinc-500 uppercase tracking-wider relative">
          or
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-zinc-400" />
            Username or Email
          </label>
          <input
            type="text"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin123 or user@gym.com"
            className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-600 focus:outline-none focus:border-red-500 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-zinc-400" />
            Password
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-600 focus:outline-none focus:border-red-500 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-lg font-bold bg-red-600 text-white hover:bg-red-500 transition-all flex items-center justify-center gap-2 text-xs uppercase tracking-wider mt-4 disabled:opacity-50 shadow-sm"
        >
          {loading ? (
            'Signing In...'
          ) : (
            <>
              Sign In with Credentials
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="pt-2 border-t border-zinc-800 text-center">
        <p className="text-xs text-zinc-400">
          Don&apos;t have an account yet?{' '}
          <Link href="/signup" className="text-red-400 font-bold hover:underline">
            Sign Up here
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center py-6 px-4">
      <Suspense fallback={<div className="text-zinc-500 text-xs">Loading...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
