'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  PlayCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Plus,
  Calendar as CalendarIcon,
  Check,
  RotateCcw,
  Loader2,
  Layers,
} from 'lucide-react';
import { format } from 'date-fns';

interface SetState {
  setNumber: number;
  targetReps?: number;
  targetWeight?: number;
  actualReps: string | number;
  actualWeight: string | number;
  prevReps?: number | null;
  prevWeight?: number | null;
  completed: boolean;
}

interface ExerciseState {
  id: string;
  name: string;
  order: number;
  notes?: string;
  restTimeSeconds: number;
  targetSets: number;
  weightUnit: string;
  isExpanded: boolean;
  sets: SetState[];
}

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
  notes?: string;
  block: Block;
}

interface BlockSession {
  blockId: string;
  scheduledWorkoutId: string | null;
  blockName: string;
  blockCategory: string;
  blockColor: string;
  status: string; // 'SCHEDULED' | 'COMPLETED'
  workoutLogId: string | null;
  autoSaveStatus: 'idle' | 'saving' | 'saved' | 'error';
  lastSavedTime: string | null;
  notes: string;
  exercises: ExerciseState[];
}

function WorkoutContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const blockIdParam = searchParams.get('blockId');
  const scheduledIdParam = searchParams.get('scheduledId');

  const [availableBlocks, setAvailableBlocks] = useState<Block[]>([]);
  const [blockSessions, setBlockSessions] = useState<BlockSession[]>([]);

  const [loading, setLoading] = useState(true);
  const [savingBlockIdx, setSavingBlockIdx] = useState<number | null>(null);
  const [completedModalOpen, setCompletedModalOpen] = useState(false);
  const [completedBlockName, setCompletedBlockName] = useState<string>('');
  const [quickAddModalOpen, setQuickAddModalOpen] = useState(false);
  const [addingBlock, setAddingBlock] = useState(false);

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const todayFormatted = format(new Date(), 'EEEE, MMMM do, yyyy');

  const debounceTimers = React.useRef<{ [key: number]: NodeJS.Timeout }>({});

  useEffect(() => {
    return () => {
      // Clear all debounce timers on unmount
      Object.values(debounceTimers.current).forEach((t) => clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    } else if (user) {
      initWorkoutPage();
    }
  }, [user, authLoading, blockIdParam, scheduledIdParam, router]);

  const loadSessionDataForBlock = async (bId: string, sId?: string | null, sStatus?: string): Promise<BlockSession | null> => {
    try {
      const res = await fetch('/api/workout/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blockId: bId,
          scheduledWorkoutId: sId || null,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const s = data.session;
        return {
          blockId: bId,
          scheduledWorkoutId: s.scheduledWorkoutId || sId || null,
          blockName: s.blockName,
          blockCategory: s.blockCategory || 'General',
          blockColor: s.blockColor || '#ef4444',
          status: s.status || sStatus || 'SCHEDULED',
          workoutLogId: s.workoutLogId || null,
          autoSaveStatus: s.workoutLogId ? 'saved' : 'idle',
          lastSavedTime: s.lastSavedTime || null,
          notes: s.notes || '',
          exercises: s.exercises.map((ex: any, idx: number) => ({
            ...ex,
            isExpanded: idx === 0 || ex.sets.some((st: any) => st.completed), // expand first exercise or exercises with progress
            sets: ex.sets.map((setObj: any) => ({
              ...setObj,
              actualReps: setObj.actualReps !== undefined && setObj.actualReps !== null ? setObj.actualReps : '',
              actualWeight: setObj.actualWeight !== undefined && setObj.actualWeight !== null ? setObj.actualWeight : '',
            })),
          })),
        };
      }
    } catch (e) {
      console.error('Failed to load session for block', bId, e);
    }
    return null;
  };

  const initWorkoutPage = async () => {
    setLoading(true);
    try {
      const [blocksRes, calendarRes] = await Promise.all([
        fetch('/api/blocks'),
        fetch(`/api/calendar?start=${todayStr}&end=${todayStr}`),
      ]);

      let userBlocks: Block[] = [];
      if (blocksRes.ok) {
        const bData = await blocksRes.json();
        userBlocks = bData.blocks || [];
        setAvailableBlocks(userBlocks);
      }

      let todayWorkouts: ScheduledWorkout[] = [];
      if (calendarRes.ok) {
        const cData = await calendarRes.json();
        todayWorkouts = cData.scheduledWorkouts || [];
      }

      // If a blockId or scheduledId was requested via URL and not in today's list, auto-schedule it for today
      if (scheduledIdParam) {
        const match = todayWorkouts.find((sw) => sw.id === scheduledIdParam);
        if (!match && blockIdParam) {
          try {
            const addRes = await fetch('/api/calendar', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                blockId: blockIdParam,
                scheduledDate: todayStr,
              }),
            });
            if (addRes.ok) {
              const addData = await addRes.json();
              todayWorkouts.push(addData.scheduledWorkout);
            }
          } catch (e) {
            console.error('Auto-schedule failed:', e);
          }
        }
      } else if (blockIdParam) {
        const match = todayWorkouts.find((sw) => sw.blockId === blockIdParam);
        if (!match) {
          try {
            const addRes = await fetch('/api/calendar', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                blockId: blockIdParam,
                scheduledDate: todayStr,
              }),
            });
            if (addRes.ok) {
              const addData = await addRes.json();
              todayWorkouts.push(addData.scheduledWorkout);
            }
          } catch (e) {
            console.error('Auto-schedule failed:', e);
          }
        }
      }

      // Load session details for all scheduled blocks of today
      const sessionPromises = todayWorkouts.map((sw) =>
        loadSessionDataForBlock(sw.blockId, sw.id, sw.status)
      );

      const loadedSessions = await Promise.all(sessionPromises);
      const validSessions = loadedSessions.filter((s): s is BlockSession => s !== null);

      setBlockSessions(validSessions);
    } catch (err) {
      console.error('Error initializing today workouts:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddBlockToToday = async (blockId: string) => {
    setAddingBlock(true);
    try {
      const res = await fetch('/api/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blockId,
          scheduledDate: todayStr,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const newScheduled = data.scheduledWorkout;
        const newSession = await loadSessionDataForBlock(newScheduled.blockId, newScheduled.id, newScheduled.status);
        if (newSession) {
          setBlockSessions((prev) => [...prev, newSession]);
        }
        setQuickAddModalOpen(false);
      }
    } catch (err) {
      console.error('Failed to add block to today:', err);
    } finally {
      setAddingBlock(false);
    }
  };

  const toggleExpandExercise = (blockIdx: number, exIdx: number) => {
    setBlockSessions((prev) => {
      const updated = [...prev];
      const targetSession = { ...updated[blockIdx] };
      const updatedExercises = [...targetSession.exercises];
      updatedExercises[exIdx] = {
        ...updatedExercises[exIdx],
        isExpanded: !updatedExercises[exIdx].isExpanded,
      };
      targetSession.exercises = updatedExercises;
      updated[blockIdx] = targetSession;
      return updated;
    });
  };

  const triggerDebouncedAutoSave = (blockIdx: number, sessionToSave: BlockSession) => {
    if (debounceTimers.current[blockIdx]) {
      clearTimeout(debounceTimers.current[blockIdx]);
    }
    debounceTimers.current[blockIdx] = setTimeout(() => {
      saveBlockProgress(blockIdx, sessionToSave, false);
    }, 600);
  };

  const handleSetChange = (
    blockIdx: number,
    exIdx: number,
    setIdx: number,
    field: 'actualWeight' | 'actualReps',
    value: string
  ) => {
    setBlockSessions((prev) => {
      const updated = [...prev];
      const targetSession = { ...updated[blockIdx] };
      const updatedExercises = [...targetSession.exercises];
      const ex = { ...updatedExercises[exIdx] };
      const sets = [...ex.sets];
      sets[setIdx] = { ...sets[setIdx], [field]: value };
      ex.sets = sets;
      updatedExercises[exIdx] = ex;
      targetSession.exercises = updatedExercises;
      updated[blockIdx] = targetSession;

      triggerDebouncedAutoSave(blockIdx, targetSession);

      return updated;
    });
  };

  const saveBlockProgress = async (
    blockIdx: number,
    sessionToSave: BlockSession,
    isComplete: boolean = false
  ) => {
    // Set auto-save status
    setBlockSessions((prev) => {
      const updated = [...prev];
      if (updated[blockIdx]) {
        updated[blockIdx] = { ...updated[blockIdx], autoSaveStatus: 'saving' };
      }
      return updated;
    });

    if (isComplete) {
      setSavingBlockIdx(blockIdx);
    }

    try {
      const res = await fetch('/api/workout/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workoutLogId: sessionToSave.workoutLogId || undefined,
          blockId: sessionToSave.blockId,
          scheduledWorkoutId: sessionToSave.scheduledWorkoutId || undefined,
          blockName: sessionToSave.blockName,
          status: isComplete ? 'COMPLETED' : 'IN_PROGRESS',
          notes: sessionToSave.notes,
          exercises: sessionToSave.exercises,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

        setBlockSessions((prev) => {
          const updated = [...prev];
          if (updated[blockIdx]) {
            updated[blockIdx] = {
              ...updated[blockIdx],
              workoutLogId: data.log?.id || updated[blockIdx].workoutLogId,
              autoSaveStatus: 'saved',
              lastSavedTime: timeStr,
              status: isComplete ? 'COMPLETED' : updated[blockIdx].status,
            };
          }
          return updated;
        });

        if (isComplete) {
          setCompletedBlockName(sessionToSave.blockName);
          setCompletedModalOpen(true);
        }
      } else {
        setBlockSessions((prev) => {
          const updated = [...prev];
          if (updated[blockIdx]) {
            updated[blockIdx] = { ...updated[blockIdx], autoSaveStatus: 'error' };
          }
          return updated;
        });
      }
    } catch (err) {
      console.error('Error auto-saving block workout log:', err);
      setBlockSessions((prev) => {
        const updated = [...prev];
        if (updated[blockIdx]) {
          updated[blockIdx] = { ...updated[blockIdx], autoSaveStatus: 'error' };
        }
        return updated;
      });
    } finally {
      if (isComplete) {
        setSavingBlockIdx(null);
      }
    }
  };

  const toggleSetComplete = (blockIdx: number, exIdx: number, setIdx: number) => {
    // Clear any pending debounced save for this block
    if (debounceTimers.current[blockIdx]) {
      clearTimeout(debounceTimers.current[blockIdx]);
    }

    setBlockSessions((prev) => {
      const updated = [...prev];
      const targetSession = { ...updated[blockIdx] };
      const updatedExercises = [...targetSession.exercises];
      const ex = { ...updatedExercises[exIdx] };
      const sets = [...ex.sets];
      const currentSet = sets[setIdx];
      const isNowCompleted = !currentSet.completed;

      let newActualWeight = currentSet.actualWeight;
      let newActualReps = currentSet.actualReps;
      if (isNowCompleted) {
        if (newActualWeight === '' && currentSet.prevWeight !== null && currentSet.prevWeight !== undefined) {
          newActualWeight = currentSet.prevWeight;
        }
        if (newActualReps === '' && currentSet.prevReps !== null && currentSet.prevReps !== undefined) {
          newActualReps = currentSet.prevReps;
        }
      }

      sets[setIdx] = {
        ...currentSet,
        actualWeight: newActualWeight,
        actualReps: newActualReps,
        completed: isNowCompleted,
      };
      ex.sets = sets;
      updatedExercises[exIdx] = ex;
      targetSession.exercises = updatedExercises;
      updated[blockIdx] = targetSession;

      // Immediately auto-save
      saveBlockProgress(blockIdx, targetSession, false);

      return updated;
    });
  };

  const handleAddSet = (blockIdx: number, exIdx: number) => {
    setBlockSessions((prev) => {
      const updated = [...prev];
      const targetSession = { ...updated[blockIdx] };
      const updatedExercises = [...targetSession.exercises];
      const ex = { ...updatedExercises[exIdx] };
      const nextNum = ex.sets.length + 1;
      const lastSet = ex.sets[ex.sets.length - 1];

      ex.sets = [
        ...ex.sets,
        {
          setNumber: nextNum,
          targetReps: lastSet?.targetReps || 0,
          targetWeight: lastSet?.targetWeight || 0,
          actualReps: '',
          actualWeight: '',
          prevReps: lastSet?.prevReps,
          prevWeight: lastSet?.prevWeight,
          completed: false,
        },
      ];
      updatedExercises[exIdx] = ex;
      targetSession.exercises = updatedExercises;
      updated[blockIdx] = targetSession;

      saveBlockProgress(blockIdx, targetSession, false);

      return updated;
    });
  };

  const handleRemoveSet = (blockIdx: number, exIdx: number, setIdx: number) => {
    setBlockSessions((prev) => {
      const updated = [...prev];
      const targetSession = { ...updated[blockIdx] };
      const updatedExercises = [...targetSession.exercises];
      const ex = { ...updatedExercises[exIdx] };
      if (ex.sets.length <= 1) return prev;
      ex.sets = ex.sets
        .filter((_, idx) => idx !== setIdx)
        .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
      updatedExercises[exIdx] = ex;
      targetSession.exercises = updatedExercises;
      updated[blockIdx] = targetSession;

      saveBlockProgress(blockIdx, targetSession, false);

      return updated;
    });
  };

  const handleNotesChange = (blockIdx: number, value: string) => {
    setBlockSessions((prev) => {
      const updated = [...prev];
      if (updated[blockIdx]) {
        const targetSession = { ...updated[blockIdx], notes: value };
        updated[blockIdx] = targetSession;
        triggerDebouncedAutoSave(blockIdx, targetSession);
      }
      return updated;
    });
  };

  if (authLoading || loading) {
    return (
      <div className="text-center py-20 text-zinc-400">
        <Dumbbell className="w-8 h-8 animate-spin mx-auto text-red-500 mb-2" />
        <p>Loading today&apos;s workout tracker...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-red-500">
          <PlayCircle className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-white tracking-tight">
          Workout Tracker
        </h2>
        <p className="text-sm text-zinc-400">
          Please sign in to log workouts.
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
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-200">
      {/* Today's Workout Tracker Header */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-red-500 block">
              Today&apos;s Workout Tracker
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
              {todayFormatted}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/calendar"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 text-xs font-semibold transition-colors"
            >
              <CalendarIcon className="w-3.5 h-3.5 text-red-500" />
              Calendar
            </Link>

            <button
              onClick={() => setQuickAddModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/10 border border-red-500/30 text-red-400 hover:bg-red-600/20 text-xs font-bold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Block
            </button>
          </div>
        </div>

        {/* Overview of today's blocks */}
        <div className="flex items-center justify-between text-xs text-zinc-400 pt-1 border-t border-zinc-800/80">
          <span>
            {blockSessions.length} {blockSessions.length === 1 ? 'block' : 'blocks'} scheduled for today
          </span>
          {blockSessions.length > 0 && (
            <span className="text-zinc-500 text-[11px]">
              Sets automatically save upon checking
            </span>
          )}
        </div>
      </div>

      {/* RENDER ALL BLOCKS SEQUENTIALLY ON THE SAME PAGE (ONE RIGHT AFTER THE OTHER) */}
      {blockSessions.length > 0 ? (
        <div className="space-y-8">
          {blockSessions.map((session, blockIdx) => {
            const isBlockCompleted = session.status === 'COMPLETED';
            const isSavingThis = savingBlockIdx === blockIdx;

            return (
              <section
                key={session.scheduledWorkoutId || session.blockId || blockIdx}
                className={`bg-zinc-900 border rounded-2xl overflow-hidden transition-all shadow-md ${
                  isBlockCompleted
                    ? 'border-emerald-500/40 bg-zinc-900/90'
                    : 'border-zinc-800'
                }`}
              >
                {/* Block Header Banner */}
                <div className="p-5 sm:p-6 bg-zinc-950/60 border-b border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-red-500">
                        {session.blockCategory || 'Workout'}
                      </span>
                      {isBlockCompleted && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          Block Completed
                        </span>
                      )}
                      {session.autoSaveStatus === 'saving' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20 animate-pulse">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Saving set...
                        </span>
                      )}
                      {session.autoSaveStatus === 'saved' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                          <Check className="w-3 h-3 stroke-[3]" />
                          Auto-saved {session.lastSavedTime ? `(${session.lastSavedTime})` : ''}
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold text-white mt-1 flex items-center gap-2">
                      <span className="text-zinc-500 font-mono text-sm font-normal">#{blockIdx + 1}</span>
                      {session.blockName}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => saveBlockProgress(blockIdx, session, true)}
                      disabled={isSavingThis}
                      className={`px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-sm ${
                        isBlockCompleted
                          ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
                          : 'bg-red-600 hover:bg-red-500 text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {isSavingThis
                        ? 'Saving...'
                        : isBlockCompleted
                        ? 'Review / Update'
                        : 'Finish Block'}
                    </button>
                  </div>
                </div>

                {/* Exercises in this block */}
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Dumbbell className="w-4 h-4 text-zinc-400" />
                      Exercises ({session.exercises.length})
                    </h3>
                    <span className="text-xs text-zinc-500">
                      Click an exercise to view sets
                    </span>
                  </div>

                  <div className="space-y-3">
                    {session.exercises.map((ex, exIdx) => {
                      const isAllSetsDone = ex.sets.length > 0 && ex.sets.every((s) => s.completed);

                      return (
                        <div
                          key={ex.id || exIdx}
                          className={`rounded-2xl border transition-colors overflow-hidden ${
                            isAllSetsDone
                              ? 'bg-zinc-950/80 border-emerald-500/30'
                              : 'bg-zinc-950 border-zinc-800'
                          }`}
                        >
                          {/* Exercise Header Card (Clickable to Dropdown Sets) */}
                          <div
                            onClick={() => toggleExpandExercise(blockIdx, exIdx)}
                            className="p-4 sm:p-5 cursor-pointer hover:bg-zinc-900/50 transition-colors flex items-center justify-between gap-4 select-none"
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                                  isAllSetsDone
                                    ? 'bg-emerald-500 text-zinc-950'
                                    : 'bg-zinc-800 text-zinc-200 border border-zinc-700'
                                }`}
                              >
                                {isAllSetsDone ? <Check className="w-4 h-4 stroke-[3]" /> : exIdx + 1}
                              </div>

                              <div>
                                <h4 className="text-base font-bold text-white flex items-center gap-2">
                                  {ex.name}
                                  {isAllSetsDone && (
                                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                      Done
                                    </span>
                                  )}
                                </h4>
                                <p className="text-xs text-zinc-400 mt-0.5">
                                  {ex.sets.length} {ex.sets.length === 1 ? 'set' : 'sets'}
                                  {ex.notes ? ` • ${ex.notes}` : ''}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <div className="p-1 rounded-md bg-zinc-800 text-zinc-400">
                                {ex.isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </div>
                            </div>
                          </div>

                          {/* DROPDOWN SECTION (Sets, Reps, and Weight amount inputs) */}
                          {ex.isExpanded && (
                            <div className="p-4 sm:p-5 bg-zinc-950 border-t border-zinc-800/80 space-y-3 animate-in slide-in-from-top-1 duration-150">
                              <div className="grid grid-cols-12 gap-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 px-1">
                                <span className="col-span-3 sm:col-span-2">Set</span>
                                <span className="col-span-4 sm:col-span-4 text-center">Weight</span>
                                <span className="col-span-4 sm:col-span-4 text-center">Reps</span>
                                <span className="col-span-1 sm:col-span-2 text-right">Log</span>
                              </div>

                              {/* Set Rows */}
                              <div className="space-y-2">
                                {ex.sets.map((s, setIdx) => {
                                  const weightPlaceholder = s.prevWeight !== null && s.prevWeight !== undefined
                                    ? `Weight (prev ${s.prevWeight})`
                                    : 'Weight (lbs)';

                                  const repsPlaceholder = s.prevReps !== null && s.prevReps !== undefined
                                    ? `Reps (prev ${s.prevReps})`
                                    : 'Reps';

                                  return (
                                    <div
                                      key={setIdx}
                                      className={`p-2.5 rounded-xl border grid grid-cols-12 gap-2 items-center transition-colors ${
                                        s.completed
                                          ? 'bg-emerald-500/10 border-emerald-500/30'
                                          : 'bg-zinc-900 border-zinc-800'
                                      }`}
                                    >
                                      <div className="col-span-3 sm:col-span-2 flex items-center">
                                        <span className="text-xs font-semibold text-zinc-300">
                                          Set {s.setNumber}
                                        </span>
                                      </div>

                                      <div className="col-span-4 sm:col-span-4 flex justify-center">
                                        <input
                                          type="number"
                                          step="0.5"
                                          min="0"
                                          placeholder={weightPlaceholder}
                                          value={s.actualWeight}
                                          onChange={(e) =>
                                            handleSetChange(blockIdx, exIdx, setIdx, 'actualWeight', e.target.value)
                                          }
                                          className="w-full max-w-[140px] px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-center text-xs font-mono text-white placeholder:text-zinc-500 placeholder:text-[11px] focus:outline-none focus:border-red-500"
                                        />
                                      </div>

                                      <div className="col-span-4 sm:col-span-4 flex justify-center">
                                        <input
                                          type="number"
                                          min="0"
                                          max="200"
                                          placeholder={repsPlaceholder}
                                          value={s.actualReps}
                                          onChange={(e) =>
                                            handleSetChange(blockIdx, exIdx, setIdx, 'actualReps', e.target.value)
                                          }
                                          className="w-full max-w-[140px] px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-center text-xs font-mono text-white placeholder:text-zinc-500 placeholder:text-[11px] focus:outline-none focus:border-red-500"
                                        />
                                      </div>

                                      <div className="col-span-1 sm:col-span-2 flex items-center justify-end">
                                        <button
                                          type="button"
                                          onClick={() => toggleSetComplete(blockIdx, exIdx, setIdx)}
                                          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                                            s.completed
                                              ? 'bg-emerald-500 text-zinc-950'
                                              : 'bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700'
                                          }`}
                                          title={s.completed ? 'Mark Incomplete' : 'Mark Set Done'}
                                        >
                                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              {/* Add / Remove Set Controls */}
                              <div className="flex items-center justify-between pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleAddSet(blockIdx, exIdx)}
                                  className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-700 text-xs font-medium"
                                >
                                  <Plus className="w-3.5 h-3.5 text-red-500" />
                                  Add Set
                                </button>

                                {ex.sets.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSet(blockIdx, exIdx, ex.sets.length - 1)}
                                    className="text-xs text-zinc-500 hover:text-red-400"
                                  >
                                    Remove Set
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Optional Notes for this Block */}
                  <div className="pt-2">
                    <input
                      type="text"
                      value={session.notes || ''}
                      onChange={(e) => handleNotesChange(blockIdx, e.target.value)}
                      placeholder={`Notes for ${session.blockName} (optional)...`}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs focus:outline-none focus:border-red-500"
                    />
                  </div>
                </div>
              </section>
            );
          })}

          {/* Action to Add Another Block below */}
          <div className="text-center pt-2">
            <button
              onClick={() => setQuickAddModalOpen(true)}
              className="px-5 py-2.5 rounded-xl border border-dashed border-zinc-700 hover:border-red-500/50 bg-zinc-900/50 hover:bg-zinc-900 text-zinc-300 hover:text-white text-xs font-bold transition-all inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4 text-red-500" />
              Add Another Block to Today&apos;s Workout
            </button>
          </div>
        </div>
      ) : (
        /* Empty State */
        <div className="py-16 px-6 rounded-2xl bg-zinc-900 border border-dashed border-zinc-800 text-center space-y-4">
          <Dumbbell className="w-12 h-12 text-zinc-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">
              No Workouts Scheduled for Today
            </h3>
            <p className="text-xs text-zinc-400 max-w-sm mx-auto">
              Add workout blocks to today&apos;s tracker to begin logging your training session.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setQuickAddModalOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-500 text-white shadow-sm flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add Block to Today
            </button>
            <Link
              href="/calendar"
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center gap-1.5"
            >
              <CalendarIcon className="w-4 h-4 text-red-500" />
              Open Calendar
            </Link>
          </div>
        </div>
      )}

      {/* Quick Add Block Modal */}
      {quickAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Add Block to Today
                </h3>
                <p className="text-xs text-zinc-400">
                  Select a workout block to schedule for today ({todayFormatted}).
                </p>
              </div>
              <button
                onClick={() => setQuickAddModalOpen(false)}
                className="text-zinc-500 hover:text-white p-1"
              >
                ✕
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
              {availableBlocks.length > 0 ? (
                availableBlocks.map((b) => (
                  <button
                    key={b.id}
                    disabled={addingBlock}
                    onClick={() => handleAddBlockToToday(b.id)}
                    className="w-full p-3 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-red-500/50 hover:bg-zinc-800/50 transition-all text-left flex items-center justify-between group"
                  >
                    <div>
                      <span className="text-sm font-bold text-white group-hover:text-red-400 transition-colors block">
                        {b.name}
                      </span>
                      <span className="text-xs text-zinc-400">
                        {b.category} • {b.exercises.length} exercises
                      </span>
                    </div>
                    <Plus className="w-4 h-4 text-zinc-500 group-hover:text-red-400" />
                  </button>
                ))
              ) : (
                <div className="text-center py-6 text-zinc-500 text-xs">
                  No workout blocks found. Create one in Workout Blocks first.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Completed Block Celebration Modal */}
      {completedModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-6 text-center shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Check className="w-8 h-8 stroke-[3]" />
            </div>

            <div className="space-y-1">
              <h3 className="text-xl font-bold text-white">
                {completedBlockName || 'Workout Block'} Completed!
              </h3>
              <p className="text-xs text-zinc-400">
                Your sets, reps, and weights have been saved to your workout history.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setCompletedModalOpen(false)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold bg-zinc-800 hover:bg-zinc-700 text-white text-xs"
              >
                Continue Workout
              </button>
              <Link
                href="/history"
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold bg-red-600 hover:bg-red-500 text-white text-xs flex items-center justify-center gap-1.5"
              >
                View History
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WorkoutPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-20 text-zinc-400">
          <Dumbbell className="w-8 h-8 animate-spin mx-auto text-red-500 mb-2" />
          <p>Loading workout session...</p>
        </div>
      }
    >
      <WorkoutContent />
    </Suspense>
  );
}
