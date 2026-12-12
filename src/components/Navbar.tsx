'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Dumbbell,
  Calendar,
  LayoutGrid,
  PlayCircle,
  History,
  QrCode,
  User as UserIcon,
  LogOut,
  LogIn,
  UserPlus,
  Menu,
  X,
  Flame,
} from 'lucide-react';

export default function Navbar() {
  const pathname = usePathname();
  const { user, logout, loading } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { name: 'Dashboard', href: '/', icon: Flame },
    { name: 'Workout Blocks', href: '/blocks', icon: LayoutGrid },
    { name: 'Calendar', href: '/calendar', icon: Calendar },
    { name: 'Workout Tracker', href: '/workout', icon: PlayCircle },
    { name: 'History', href: '/history', icon: History },
    { name: 'QR Code', href: '/qr', icon: QrCode },
  ];

  const isActive = (href: string) => {
    if (href === '/' && pathname === '/') return true;
    if (href !== '/' && pathname.startsWith(href)) return true;
    return false;
  };

  return (
    <header className="sticky top-0 z-50 bg-zinc-900/95 backdrop-blur-md border-b border-zinc-800 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-4">
          {/* Logo & Main Title (Fixed for non-fullscreen viewports) */}
          <Link
            href={user ? '/' : '/login'}
            className="flex items-center gap-2.5 sm:gap-3 group focus:outline-none flex-shrink-0"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-red-600 p-0.5 shadow-md shadow-red-950/40 flex-shrink-0">
              <div className="w-full h-full bg-zinc-950 rounded-[10px] flex items-center justify-center">
                <Dumbbell className="w-5 h-5 text-red-500 group-hover:rotate-12 transition-transform duration-200" />
              </div>
            </div>
            <div className="flex flex-col justify-center min-w-0">
              <span className="text-base sm:text-lg lg:text-xl font-black tracking-wider text-white uppercase flex items-center gap-1.5 font-display whitespace-nowrap leading-none">
                GET BIG <span className="text-red-500">OR</span> GO HOME
              </span>
              <p className="text-[10px] text-zinc-400 font-semibold tracking-wider uppercase hidden sm:block whitespace-nowrap pt-1">
                Gym System & Planner
              </p>
            </div>
          </Link>

          {/* Desktop Navigation Links (Visible only when logged in on large screens) */}
          {user && (
            <nav className="hidden lg:flex items-center space-x-1">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                      active
                        ? 'bg-red-600/15 text-red-400 border border-red-500/30'
                        : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-red-400' : 'text-zinc-400'}`} />
                    {link.name}
                  </Link>
                );
              })}
            </nav>
          )}

          {/* Desktop Right Side / Auth Actions */}
          <div className="hidden sm:flex items-center gap-3 flex-shrink-0">
            {!loading && user ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/profile"
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all ${
                    pathname === '/profile'
                      ? 'bg-zinc-800 text-red-400 border-red-500/40'
                      : 'bg-zinc-900 text-zinc-200 border-zinc-700 hover:border-zinc-600 hover:bg-zinc-800'
                  }`}
                >
                  <div className="w-7 h-7 rounded-full bg-red-600 flex items-center justify-center text-xs font-bold text-white uppercase shadow">
                    {user.name.charAt(0)}
                  </div>
                  <span className="max-w-[120px] truncate">{user.name}</span>
                </Link>

                <button
                  onClick={() => logout()}
                  title="Sign out"
                  className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : !loading ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800 transition-all"
                >
                  <LogIn className="w-4 h-4" />
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold bg-red-600 text-white hover:bg-red-500 transition-all shadow-sm"
                >
                  <UserPlus className="w-4 h-4" />
                  Sign Up
                </Link>
              </div>
            ) : null}
          </div>

          {/* Mobile / Tablet menu button */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 focus:outline-none"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile / Tablet Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-zinc-900 border-b border-zinc-800 px-4 pt-2 pb-6 space-y-3 animate-in slide-in-from-top-2">
          {user ? (
            <>
              <nav className="flex flex-col space-y-1">
                {navLinks.map((link) => {
                  const Icon = link.icon;
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.name}
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-base font-semibold transition-all ${
                        active
                          ? 'bg-red-600/15 text-red-400 border border-red-500/30'
                          : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${active ? 'text-red-400' : 'text-zinc-400'}`} />
                      {link.name}
                    </Link>
                  );
                })}
              </nav>

              <div className="pt-3 border-t border-zinc-800 space-y-2">
                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-zinc-200 bg-zinc-800 font-medium"
                >
                  <UserIcon className="w-5 h-5 text-red-500" />
                  <span>Profile ({user.name})</span>
                </Link>
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-red-400 bg-red-500/10 font-medium hover:bg-red-500/20"
                >
                  <LogOut className="w-5 h-5" />
                  Sign Out
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2 pt-2">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-zinc-200 bg-zinc-800 font-semibold"
              >
                <LogIn className="w-4 h-4" />
                Sign In
              </Link>
              <Link
                href="/signup"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-red-600 text-white font-bold"
              >
                <UserPlus className="w-4 h-4" />
                Sign Up
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
