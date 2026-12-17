'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  PlayCircle,
  CheckCircle2,
  Trash2,
  Dumbbell,
  X,
  Layers,
  History,
} from 'lucide-react';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addWeeks,
  subWeeks,
  addDays,
  subDays,
  parseISO,
} from 'date-fns';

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
    weightUnit: string;
  }[];
}

interface ScheduledWorkout {
  id: string;
  blockId: string;
  scheduledDate: string;
  status: string;
  notes?: string;
  block: Block;
}

interface WorkoutLog {
  id: string;
  blockName: string;
  startedAt: string;
  status: string;
}

type CalendarView = 'month' | 'week' | 'day';

function CalendarContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectBlockId = searchParams.get('scheduleBlock');

  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<CalendarView>('week');

  const [blocks, setBlocks] = useState<Block[]>([]);
  const [scheduledWorkouts, setScheduledWorkouts] = useState<ScheduledWorkout[]>([]);
  const [historyLogs, setHistoryLogs] = useState<WorkoutLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Drag & Drop State
  const [draggedBlock, setDraggedBlock] = useState<Block | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);

  // Quick Assign Modal for mobile / click
  const [assignModalDate, setAssignModalDate] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    } else if (user) {
      loadCalendarData();
    }
  }, [user, authLoading, router]);

  const loadCalendarData = async () => {
    setLoading(true);
    try {
      const [blocksRes, calendarRes] = await Promise.all([
        fetch('/api/blocks'),
        fetch('/api/calendar'),
      ]);

      if (blocksRes.ok) {
        const data = await blocksRes.json();
        setBlocks(data.blocks || []);

        if (preselectBlockId) {
          setAssignModalDate(format(new Date(), 'yyyy-MM-dd'));
        }
      }

      if (calendarRes.ok) {
        const data = await calendarRes.json();
        setScheduledWorkouts(data.scheduledWorkouts || []);
        setHistoryLogs(data.historyLogs || []);
      }
    } catch (err) {
      console.error('Error loading calendar data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Schedule Workout via Drag/Drop or Direct Click
  const scheduleBlockToDate = async (blockId: string, dateStr: string) => {
    try {
      const res = await fetch('/api/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blockId,
          scheduledDate: dateStr,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setScheduledWorkouts((prev) => [data.scheduledWorkout, ...prev]);
        setAssignModalDate(null);
      }
    } catch (err) {
      console.error('Error scheduling block:', err);
    }
  };

  const handleDeleteScheduled = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/calendar/${id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        setScheduledWorkouts((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (err) {
      console.error('Delete scheduled workout error:', err);
    }
  };

  // Navigation handlers
  const handlePrev = () => {
    if (view === 'month') setCurrentDate(subMonths(currentDate, 1));
    if (view === 'week') setCurrentDate(subWeeks(currentDate, 1));
    if (view === 'day') setCurrentDate(subDays(currentDate, 1));
  };

  const handleNext = () => {
    if (view === 'month') setCurrentDate(addMonths(currentDate, 1));
    if (view === 'week') setCurrentDate(addWeeks(currentDate, 1));
    if (view === 'day') setCurrentDate(addDays(currentDate, 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // Drag & drop handlers
  const handleDragStart = (block: Block) => {
    setDraggedBlock(block);
  };

  const handleDragOver = (e: React.DragEvent, dateStr: string) => {
    e.preventDefault();
    if (dragOverDate !== dateStr) {
      setDragOverDate(dateStr);
    }
  };

  const handleDragLeave = () => {
    setDragOverDate(null);
  };

  const handleDrop = (e: React.DragEvent, dateStr: string) => {
    e.preventDefault();
    setDragOverDate(null);
    if (draggedBlock) {
      scheduleBlockToDate(draggedBlock.id, dateStr);
      setDraggedBlock(null);
    }
  };

  // Helpers for filtering workouts on a specific date
  const getWorkoutsForDate = (dateStr: string) => {
    return scheduledWorkouts.filter((item) => {
      const itemDate = item.scheduledDate.split('T')[0];
      return itemDate === dateStr;
    });
  };

  const getLogsForDate = (dateStr: string) => {
    return historyLogs.filter((log) => {
      const logDate = log.startedAt.split('T')[0];
      return logDate === dateStr;
    });
  };

  // Calendar Calculation for Month View
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 0 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const monthDays = eachDayOfInterval({ start: startDate, end: endDate });

  // Calendar Calculation for Week View
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 0 });
  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });

  if (authLoading || loading) {
    return (
      <div className="text-center py-20 text-zinc-400">
        <Dumbbell className="w-8 h-8 animate-spin mx-auto text-red-500 mb-2" />
        <p>Loading workout calendar...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-red-500">
          <CalendarIcon className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-white tracking-tight">
          Training Calendar
        </h2>
        <p className="text-sm text-zinc-400">
          Please sign in to access your workout calendar and scheduling.
        </p>
        <Link
          href="/login"
          className="inline-block px-5 py-2.5 rounded-lg font-bold bg-red-600 text-white text-sm"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header and Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-red-600/15 text-red-400 border border-red-500/30">
              Drag & Drop Scheduler
            </span>
            <span className="text-xs text-zinc-400">
              {scheduledWorkouts.length} Workouts Scheduled
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            {view === 'month' && format(currentDate, 'MMMM yyyy')}
            {view === 'week' && `Week of ${format(weekStart, 'MMM d')} - ${format(weekEnd, 'MMM d, yyyy')}`}
            {view === 'day' && format(currentDate, 'EEEE, MMMM do, yyyy')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* View Switcher Tabs (Month, Week, Day views) */}
          <div className="flex items-center p-1 rounded-xl bg-zinc-900 border border-zinc-800">
            <button
              onClick={() => setView('month')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${
                view === 'month'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Month View
            </button>
            <button
              onClick={() => setView('week')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${
                view === 'week'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Week View
            </button>
            <button
              onClick={() => setView('day')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${
                view === 'day'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Day View
            </button>
          </div>

          {/* Date Navigation Buttons */}
          <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 p-1 rounded-xl">
            <button
              onClick={handlePrev}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              title="Previous"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={handleToday}
              className="px-3 py-1 rounded-lg text-xs font-bold uppercase text-zinc-300 hover:text-white hover:bg-zinc-800"
            >
              Today
            </button>
            <button
              onClick={handleNext}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              title="Next"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Go to History Quick Button */}
          <Link
            href="/history"
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-500/40 text-xs font-bold uppercase text-zinc-300 hover:text-white hover:bg-zinc-800 transition-all shadow-sm group"
          >
            <History className="w-4 h-4 text-red-500 group-hover:scale-110 transition-transform" />
            <span>Go to History</span>
          </Link>
        </div>
      </div>

      {/* Go to History Banner Box */}
      <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm hover:border-zinc-700 transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-red-500 flex-shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              Workout History
            </h3>
            <p className="text-xs text-zinc-400">
              View, edit, and manage all your past completed workouts, sets, and weights.
            </p>
          </div>
        </div>
        <Link
          href="/history"
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-zinc-950 hover:bg-red-600 text-zinc-200 hover:text-white border border-zinc-800 hover:border-red-500 transition-all shrink-0 shadow-sm"
        >
          <History className="w-4 h-4 text-red-400 group-hover:text-white" />
          Go to History
        </Link>
      </div>

      {/* Draggable Workout Blocks Palette */}
      <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-red-500" />
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-200">
              Drag Workout Blocks onto Calendar:
            </span>
          </div>
          <span className="text-[11px] text-zinc-500 hidden sm:inline">
            Drag any block below onto a calendar day, or click &ldquo;+&rdquo; on any date cell.
          </span>
        </div>

        <div className="flex items-center gap-3 overflow-x-auto pb-2 pt-1 scrollbar-thin">
          {blocks.map((block) => (
            <div
              key={block.id}
              draggable
              onDragStart={() => handleDragStart(block)}
              className="cursor-grab active:cursor-grabbing shrink-0 p-3 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-red-500/50 hover:bg-zinc-900 transition-all flex items-center gap-3 group select-none shadow-sm"
            >
              <div className="w-7 h-7 rounded-lg bg-red-600/15 border border-red-500/20 flex items-center justify-center text-red-400">
                <Dumbbell className="w-3.5 h-3.5" />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-white group-hover:text-red-400 transition-colors whitespace-nowrap">
                  {block.name}
                </p>
                <p className="text-[10px] text-zinc-400">
                  {block.exercises.length} exercises
                </p>
              </div>
            </div>
          ))}

          {blocks.length === 0 && (
            <p className="text-xs text-zinc-500 py-1">
              No workout blocks found. Go to Workout Blocks tab to create your first block.
            </p>
          )}
        </div>
      </div>

      {/* MONTH VIEW */}
      {view === 'month' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-lg">
          {/* Day of Week Headers */}
          <div className="grid grid-cols-7 border-b border-zinc-800 bg-zinc-950 text-center py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
            <span>Sun</span>
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
          </div>

          {/* Month Calendar Grid */}
          <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-zinc-800/80 bg-zinc-900/60">
            {monthDays.map((day) => {
              const dateStr = format(day, 'yyyy-MM-dd');
              const isToday = isSameDay(day, new Date());
              const isCurrentMonth = isSameMonth(day, currentDate);
              const dayWorkouts = getWorkoutsForDate(dateStr);
              const dayLogs = getLogsForDate(dateStr);
              const isDragOver = dragOverDate === dateStr;

              return (
                <div
                  key={dateStr}
                  onDragOver={(e) => handleDragOver(e, dateStr)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, dateStr)}
                  className={`min-h-[120px] sm:min-h-[135px] p-2 flex flex-col justify-between transition-colors relative group ${
                    !isCurrentMonth ? 'bg-zinc-950/40 text-zinc-600' : 'text-zinc-200'
                  } ${isDragOver ? 'bg-red-600/15 ring-2 ring-inset ring-red-500' : ''}`}
                >
                  {/* Date number header */}
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold rounded-lg w-6 h-6 flex items-center justify-center ${
                        isToday
                          ? 'bg-red-600 text-white font-black shadow-sm'
                          : 'text-zinc-400 group-hover:text-white'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>

                    <button
                      onClick={() => setAssignModalDate(dateStr)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-zinc-400 hover:text-red-400 hover:bg-zinc-800 transition-all"
                      title="Add workout block to this day"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Scheduled Workouts / History for this date */}
                  <div className="space-y-1.5 my-1.5 flex-1 overflow-y-auto max-h-[85px] scrollbar-none">
                    {dayWorkouts.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => router.push(`/workout?scheduledId=${item.id}&blockId=${item.blockId}`)}
                        className={`p-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all border flex items-center justify-between gap-1 group/item ${
                          item.status === 'COMPLETED'
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-200 hover:border-red-500/40 hover:text-red-400'
                        }`}
                      >
                        <span className="truncate pr-1 flex items-center gap-1">
                          {item.status === 'COMPLETED' ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                          ) : (
                            <Dumbbell className="w-3 h-3 text-red-500 shrink-0" />
                          )}
                          <span className="truncate">{item.block?.name || 'Workout'}</span>
                        </span>

                        <button
                          onClick={(e) => handleDeleteScheduled(item.id, e)}
                          className="opacity-0 group-hover/item:opacity-100 text-zinc-500 hover:text-red-400 p-0.5 rounded"
                          title="Delete"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}

                    {/* Historical completed logs */}
                    {dayWorkouts.length === 0 && dayLogs.length > 0 && (
                      <div className="p-1.5 rounded-lg text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        <span className="truncate">{dayLogs[0].blockName} (Completed)</span>
                      </div>
                    )}
                  </div>

                  {/* Quick Dropzone indicator */}
                  {dayWorkouts.length === 0 && dayLogs.length === 0 && (
                    <div className="text-[10px] text-zinc-600 text-center py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      Drop block here
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {view === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
          {weekDays.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const isToday = isSameDay(day, new Date());
            const dayWorkouts = getWorkoutsForDate(dateStr);
            const isDragOver = dragOverDate === dateStr;

            return (
              <div
                key={dateStr}
                onDragOver={(e) => handleDragOver(e, dateStr)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, dateStr)}
                className={`p-4 rounded-2xl bg-zinc-900 border transition-all flex flex-col justify-between space-y-4 min-h-[320px] ${
                  isToday ? 'border-red-500/50 shadow-md' : 'border-zinc-800'
                } ${isDragOver ? 'ring-2 ring-red-500 bg-red-600/15' : ''}`}
              >
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                  <div>
                    <p className="text-[11px] font-bold text-zinc-400 uppercase">
                      {format(day, 'EEEE')}
                    </p>
                    <p className="text-lg font-bold text-white">{format(day, 'MMM d')}</p>
                  </div>
                  {isToday && (
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-red-600 text-white">
                      Today
                    </span>
                  )}
                </div>

                {/* Day Workouts List */}
                <div className="space-y-3 flex-1 overflow-y-auto">
                  {dayWorkouts.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{item.block?.name}</span>
                        <button
                          onClick={(e) => handleDeleteScheduled(item.id, e)}
                          className="text-zinc-500 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1 text-[11px] text-zinc-400">
                        {item.block?.exercises?.slice(0, 3).map((ex) => (
                          <div key={ex.id} className="flex justify-between">
                            <span className="truncate pr-1">• {ex.name}</span>
                            <span className="text-zinc-400 font-mono">
                              {ex.targetSets} sets
                            </span>
                          </div>
                        ))}
                      </div>

                      <button
                        onClick={() => router.push(`/workout?scheduledId=${item.id}&blockId=${item.blockId}`)}
                        className="w-full mt-2 py-1.5 px-3 rounded-lg text-xs font-bold uppercase bg-red-600 text-white hover:bg-red-500 flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        {item.status === 'COMPLETED' ? 'Review Workout' : 'Start Session'}
                      </button>
                    </div>
                  ))}

                  {dayWorkouts.length === 0 && (
                    <div className="text-center py-10 text-zinc-600 text-xs">
                      <p>No workout</p>
                      <button
                        onClick={() => setAssignModalDate(dateStr)}
                        className="mt-2 text-red-400 font-bold hover:underline"
                      >
                        + Add Block
                      </button>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setAssignModalDate(dateStr)}
                  className="w-full py-2 rounded-lg text-xs font-bold bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white flex items-center justify-center gap-1.5 uppercase transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Block
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* DAY VIEW */}
      {view === 'day' && (() => {
        const dateStr = format(currentDate, 'yyyy-MM-dd');
        const isDragOver = dragOverDate === dateStr;
        const dayWorkouts = getWorkoutsForDate(dateStr);

        return (
          <div
            onDragOver={(e) => handleDragOver(e, dateStr)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, dateStr)}
            className={`max-w-3xl mx-auto bg-zinc-900 border rounded-2xl p-6 sm:p-8 space-y-6 transition-all ${
              isDragOver ? 'border-red-500 ring-2 ring-red-500/50 bg-red-600/10' : 'border-zinc-800'
            }`}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div>
                <span className="text-xs font-bold uppercase text-red-500">Day View Schedule</span>
                <h2 className="text-2xl font-bold text-white">
                  {format(currentDate, 'EEEE, MMMM do, yyyy')}
                </h2>
              </div>
              <button
                onClick={() => setAssignModalDate(dateStr)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Schedule Block
              </button>
            </div>

            {isDragOver && (
              <div className="p-4 rounded-xl border-2 border-dashed border-red-500 bg-red-500/10 text-center text-red-400 font-bold text-sm animate-pulse">
                Drop block here to schedule for {format(currentDate, 'MMMM do')}
              </div>
            )}

            <div className="space-y-4">
              {dayWorkouts.map((item) => (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-red-500 uppercase">
                        {item.block?.category || 'Workout Block'}
                      </span>
                      <h3 className="text-xl font-bold text-white mt-0.5">
                        {item.block?.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => handleDeleteScheduled(item.id, e)}
                        className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-zinc-900"
                        title="Remove from day"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-900">
                    {item.block?.exercises?.map((ex, exIdx) => (
                      <div
                        key={ex.id || exIdx}
                        className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between text-xs"
                      >
                        <span className="font-semibold text-zinc-200 truncate pr-2">
                          {ex.name}
                        </span>
                        <span className="text-zinc-400 font-mono text-[11px] shrink-0">
                          {ex.targetSets} sets
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2">
                    <button
                      onClick={() => router.push(`/workout?scheduledId=${item.id}&blockId=${item.blockId}`)}
                      className="w-full py-3 rounded-xl font-bold uppercase tracking-wider bg-red-600 hover:bg-red-500 text-white text-xs flex items-center justify-center gap-2 shadow-sm"
                    >
                      <PlayCircle className="w-4 h-4" />
                      {item.status === 'COMPLETED' ? 'Review Workout' : 'Start Workout Session'}
                    </button>
                  </div>
                </div>
              ))}

              {dayWorkouts.length === 0 && (
                <div className="text-center py-16 border border-dashed border-zinc-800 rounded-2xl space-y-3">
                  <Dumbbell className="w-10 h-10 text-zinc-600 mx-auto" />
                  <h4 className="text-base font-bold text-white">No Workouts Scheduled for this Day</h4>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                    Drag and drop a workout block from the tray above onto this area, or click Schedule Block.
                  </p>
                  <button
                    onClick={() => setAssignModalDate(dateStr)}
                    className="px-4 py-2 rounded-lg font-bold bg-red-600 hover:bg-red-500 text-white text-xs shadow-sm"
                  >
                    Schedule a Block
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* QUICK ASSIGN MODAL */}
      {assignModalDate && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  Schedule Workout Block
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Select block for {format(parseISO(assignModalDate), 'EEEE, MMMM do, yyyy')}
                </p>
              </div>
              <button
                onClick={() => setAssignModalDate(null)}
                className="p-1 rounded-md text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {blocks.map((block) => (
                <div
                  key={block.id}
                  onClick={() => scheduleBlockToDate(block.id, assignModalDate)}
                  className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-red-500/50 hover:bg-zinc-900 cursor-pointer transition-all flex items-center justify-between group"
                >
                  <div>
                    <h4 className="text-sm font-bold text-white group-hover:text-red-400">
                      {block.name}
                    </h4>
                    <span className="text-[10px] text-zinc-500">
                      {block.exercises.length} exercises
                    </span>
                  </div>
                  <Plus className="w-4 h-4 text-zinc-400 group-hover:text-red-400" />
                </div>
              ))}

              {blocks.length === 0 && (
                <p className="text-xs text-zinc-500 text-center py-4">
                  No workout blocks available. Please create a block first.
                </p>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setAssignModalDate(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CalendarPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-20 text-zinc-400">
          <Dumbbell className="w-8 h-8 animate-spin mx-auto text-red-500 mb-2" />
          <p>Loading calendar...</p>
        </div>
      }
    >
      <CalendarContent />
    </Suspense>
  );
}
