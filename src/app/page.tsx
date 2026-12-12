'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Dumbbell,
  Calendar as CalendarIcon,
  LayoutGrid,
  PlayCircle,
  PlusCircle,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { format } from 'date-fns';

interface Block {
  id: string;
  name: string;
  category: string;
  description?: string;
  color: string;
  exercises: {
    id: string;
    name: string;
    targetSets: number;
    weightUnit?: string;
  }[];
}

interface ScheduledWorkout {
  id: string;
  blockId: string;
  scheduledDate: string;
  status: string;
  block: Block;
}

interface WorkoutLog {
  id: string;
  blockName: string;
  startedAt: string;
  status: string;
}

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [scheduledToday, setScheduledToday] = useState<ScheduledWorkout[]>([]);
  const [recentLogs, setRecentLogs] = useState<WorkoutLog[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (user) {
      fetchDashboardData();
    }
  }, [user, loading, router]);

  const fetchDashboardData = async () => {
    setLoadingData(true);
    try {
      const [blocksRes, calendarRes, historyRes] = await Promise.all([
        fetch('/api/blocks'),
        fetch(`/api/calendar?start=${todayStr}&end=${todayStr}`),
        fetch('/api/workout/history'),
      ]);

      if (blocksRes.ok) {
        const data = await blocksRes.json();
        setBlocks(data.blocks || []);
      }

      if (calendarRes.ok) {
        const data = await calendarRes.json();
        setScheduledToday(data.scheduledWorkouts || []);
      }

      if (historyRes.ok) {
        const data = await historyRes.json();
        setRecentLogs(data.logs?.slice(0, 5) || []);
      }
    } catch (err) {
      console.error('Error loading dashboard data:', err);
    } finally {
      setLoadingData(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex items-center gap-3 text-zinc-400 text-sm font-semibold">
          <div className="w-5 h-5 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
          Loading dashboard...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header Banner */}
      <section className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 sm:p-8">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-red-500">
            Gym Block System & Planner
          </span>

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white uppercase font-display">
            GET BIG <span className="text-red-500">OR GO HOME</span>
          </h1>

          <p className="text-sm text-zinc-300 leading-relaxed">
            Welcome back, <span className="text-white font-semibold">{user.name}</span>. Create modular workout blocks, schedule them on your calendar, and log your sets at workout time.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/calendar"
              className="flex items-center gap-2 px-4 py-2 rounded-lg font-bold bg-red-600 hover:bg-red-500 text-white transition-colors text-sm shadow-sm"
            >
              <CalendarIcon className="w-4 h-4" />
              Calendar
            </Link>
            <Link
              href="/blocks"
              className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition-colors text-sm"
            >
              <LayoutGrid className="w-4 h-4 text-red-500" />
              Workout Blocks
            </Link>
          </div>
        </div>
      </section>

      {/* Main Grid: Today's Workout & Quick Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Workout Widget */}
        <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Today&apos;s Workout</h2>
              <p className="text-xs text-zinc-400">
                {format(new Date(), 'EEEE, MMMM do, yyyy')}
              </p>
            </div>

            <Link
              href="/calendar"
              className="text-xs font-semibold text-red-400 hover:text-red-300 flex items-center gap-1"
            >
              Calendar
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {scheduledToday.length > 0 ? (
            <div className="space-y-3">
              {scheduledToday.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-white">
                        {item.block?.name || 'Scheduled Workout'}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                          item.status === 'COMPLETED'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : 'bg-red-500/20 text-red-400 border border-red-500/30'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {item.block?.exercises?.map((ex) => (
                        <span
                          key={ex.id}
                          className="text-[11px] bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded"
                        >
                          {ex.name} ({ex.targetSets} sets)
                        </span>
                      ))}
                    </div>
                  </div>

                  <Link
                    href={`/workout?blockId=${item.blockId}&scheduledId=${item.id}`}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold bg-red-600 hover:bg-red-500 text-white text-xs shrink-0 shadow-sm"
                  >
                    <PlayCircle className="w-4 h-4" />
                    {item.status === 'COMPLETED' ? 'Review Workout' : 'Start Workout'}
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center space-y-3 border border-dashed border-zinc-800 rounded-xl bg-zinc-950/40">
              <Dumbbell className="w-8 h-8 text-zinc-600 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-zinc-300">No workout scheduled for today</p>
                <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                  Drag and drop a workout block onto today in your calendar to schedule.
                </p>
              </div>
              <Link
                href="/calendar"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-500 text-white shadow-sm"
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                Schedule on Calendar
              </Link>
            </div>
          )}
        </div>

        {/* Sidebar Info Cards */}
        <div className="space-y-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Lifter Profile
              </h3>
              <Link href="/profile" className="text-xs text-red-400 hover:underline">
                Edit
              </Link>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-zinc-400">Name</span>
                <span className="font-semibold text-white">{user.name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-400">Current Weight</span>
                <span className="font-semibold text-red-400">{user.weight ? `${user.weight} lbs` : '—'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-400">Goal Weight</span>
                <span className="font-semibold text-white">{user.goalWeight ? `${user.goalWeight} lbs` : '—'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-400">Workout Blocks</span>
                <span className="font-semibold text-white">{blocks.length}</span>
              </div>
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center justify-between">
              <span>Recent Sessions</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </h3>
            <div className="space-y-2">
              {recentLogs.length > 0 ? (
                recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800/80 flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-zinc-200">{log.blockName}</span>
                    <span className="text-zinc-400">{format(new Date(log.startedAt), 'MMM d')}</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-zinc-500 py-2 text-center">No workouts completed yet</p>
              )}
            </div>
            <Link
              href="/history"
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors"
            >
              View Full History
            </Link>
          </div>
        </div>
      </div>

      {/* Available Workout Blocks Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-red-500" />
              Workout Blocks
            </h2>
            <p className="text-xs text-zinc-400">
              Templates ready to be scheduled on your calendar
            </p>
          </div>
          <Link
            href="/blocks"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 text-red-400 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Manage Blocks
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {blocks.map((block) => (
            <div
              key={block.id}
              className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-colors space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-red-500">
                    {block.category || 'General'}
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    {block.exercises.length} exercises
                  </span>
                </div>
                <h3 className="text-base font-bold text-white">{block.name}</h3>
                {block.description && (
                  <p className="text-xs text-zinc-400 line-clamp-2">
                    {block.description}
                  </p>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-zinc-800">
                <div className="text-xs text-zinc-400 space-y-1">
                  {block.exercises.slice(0, 3).map((ex) => (
                    <div key={ex.id} className="flex justify-between">
                      <span className="truncate max-w-[140px] text-zinc-300">{ex.name}</span>
                      <span className="text-zinc-400 font-mono text-[11px]">
                        {ex.targetSets} sets
                      </span>
                    </div>
                  ))}
                  {block.exercises.length > 3 && (
                    <p className="text-[10px] text-zinc-500">
                      +{block.exercises.length - 3} more
                    </p>
                  )}
                </div>

                <div className="pt-1">
                  <Link
                    href={`/calendar?scheduleBlock=${block.id}`}
                    className="w-full py-2 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <CalendarIcon className="w-3.5 h-3.5" />
                    Schedule on Calendar
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
