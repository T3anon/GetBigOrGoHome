'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Calendar,
  History as HistoryIcon,
  PlayCircle,
  Dumbbell,
  CheckCircle2,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';

interface SetLog {
  id: string;
  setNumber: number;
  targetReps: number;
  targetWeight: number;
  actualReps: number;
  actualWeight: number;
  completed: boolean;
}

interface ExerciseLog {
  id: string;
  exerciseName: string;
  targetSets: number;
  notes?: string;
  setLogs: SetLog[];
}

interface WorkoutLog {
  id: string;
  blockName: string;
  blockCategory?: string;
  startedAt: string;
  completedAt?: string;
  status: string;
  notes?: string;
  exerciseLogs: ExerciseLog[];
}

export default function HistoryPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    } else if (user) {
      fetchHistory();
    }
  }, [user, authLoading, router]);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/workout/history');
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
      }
    } catch (err) {
      console.error('Error fetching workout history:', err);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="text-center py-20 text-zinc-400">
        <Dumbbell className="w-8 h-8 animate-spin mx-auto text-red-500 mb-2" />
        <p>Loading workout history...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-red-500">
          <HistoryIcon className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-white tracking-tight">
          Workout History
        </h2>
        <p className="text-sm text-zinc-400">
          Sign in to view your workout logs.
        </p>
        <Link
          href="/login"
          className="inline-block px-5 py-2.5 rounded-lg font-bold bg-red-600 hover:bg-red-500 text-white text-sm"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-3">
            <HistoryIcon className="w-7 h-7 text-red-500" />
            Workout History
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Logs of your past completed training sessions and logged sets.
          </p>
        </div>

        <Link
          href="/calendar"
          className="self-start sm:self-auto flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium text-xs bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-white border border-zinc-800 transition-colors"
        >
          <Calendar className="w-4 h-4 text-red-500" />
          View Calendar
        </Link>
      </div>

      {/* Summary Stat Card */}
      <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between">
        <div className="space-y-1">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block">
            Workouts Completed
          </span>
          <p className="text-3xl font-bold text-white">{logs.length}</p>
          <span className="text-xs text-zinc-500">total recorded sessions</span>
        </div>
        <div className="w-12 h-12 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-emerald-400">
          <CheckCircle2 className="w-6 h-6" />
        </div>
      </div>

      {/* History Log Feed */}
      <div className="space-y-4">
        {logs.map((log) => {
          let dateStr = '';
          try {
            dateStr = format(parseISO(log.startedAt), 'EEEE, MMMM do, yyyy');
          } catch {
            dateStr = 'Completed Session';
          }

          return (
            <div
              key={log.id}
              className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4 hover:border-zinc-700 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-white">
                      {log.blockName}
                    </h3>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      Completed
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {dateStr}
                  </p>
                </div>
              </div>

              {/* Exercises and Sets Breakdown */}
              <div className="space-y-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {log.exerciseLogs?.map((ex, exIdx) => (
                    <div
                      key={ex.id}
                      className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-200">
                          {exIdx + 1}. {ex.exerciseName}
                        </span>
                        <span className="text-[11px] text-zinc-500 font-mono">
                          {ex.setLogs?.length || 0} {ex.setLogs?.length === 1 ? 'set' : 'sets'}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {ex.setLogs?.map((set) => (
                          <span
                            key={set.id}
                            className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-200"
                          >
                            Set {set.setNumber}: {set.actualWeight > 0 ? `${set.actualWeight} lbs × ` : ''}{set.actualReps} reps
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {log.notes && (
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-400">
                  <strong className="text-zinc-300">Notes:</strong> {log.notes}
                </div>
              )}
            </div>
          );
        })}

        {logs.length === 0 && (
          <div className="text-center py-16 bg-zinc-900 border border-zinc-800 rounded-2xl space-y-3">
            <Dumbbell className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-base font-bold text-white">No Workout History Yet</h3>
            <p className="text-xs text-zinc-400 max-w-sm mx-auto">
              Start a workout session and save your completed sets to build your history log.
            </p>
            <div className="pt-2">
              <Link
                href="/workout"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg font-bold bg-red-600 hover:bg-red-500 text-white text-xs uppercase tracking-wide transition-colors"
              >
                <PlayCircle className="w-4 h-4" />
                Start a Workout
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
