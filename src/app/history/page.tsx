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
  Edit2,
  Trash2,
  Plus,
  Save,
  X,
  Check,
  ChevronLeft,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';

interface SetLog {
  id?: string;
  setNumber: number;
  targetReps?: number;
  targetWeight?: number;
  actualReps: number | string;
  actualWeight: number | string;
  completed: boolean;
}

interface ExerciseLog {
  id?: string;
  exerciseName: string;
  targetSets?: number;
  notes?: string;
  setLogs?: SetLog[];
  sets?: SetLog[];
}

interface WorkoutLog {
  id: string;
  blockName: string;
  blockCategory?: string;
  startedAt: string;
  completedAt?: string;
  status: string;
  notes?: string;
  totalVolume?: number;
  exerciseLogs: ExerciseLog[];
}

interface EditFormState {
  blockName: string;
  startedAt: string;
  notes: string;
  exercises: {
    exerciseName: string;
    notes?: string;
    sets: {
      setNumber: number;
      actualWeight: number | string;
      actualReps: number | string;
      completed: boolean;
    }[];
  }[];
}

export default function HistoryPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit State
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<EditFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  const startEditing = (log: WorkoutLog) => {
    let formattedDate = '';
    try {
      formattedDate = format(parseISO(log.startedAt), 'yyyy-MM-dd');
    } catch {
      formattedDate = format(new Date(), 'yyyy-MM-dd');
    }

    setEditingLogId(log.id);
    setEditForm({
      blockName: log.blockName || 'Workout Session',
      startedAt: formattedDate,
      notes: log.notes || '',
      exercises: (log.exerciseLogs || []).map((ex) => {
        const rawSets = ex.setLogs || ex.sets || [];
        return {
          exerciseName: ex.exerciseName || '',
          notes: ex.notes || '',
          sets: rawSets.map((s, idx) => ({
            setNumber: s.setNumber || idx + 1,
            actualWeight: s.actualWeight !== undefined && s.actualWeight !== null ? s.actualWeight : '',
            actualReps: s.actualReps !== undefined && s.actualReps !== null ? s.actualReps : '',
            completed: s.completed !== undefined ? s.completed : true,
          })),
        };
      }),
    });
  };

  const cancelEditing = () => {
    setEditingLogId(null);
    setEditForm(null);
  };

  const handleUpdateExerciseName = (exIdx: number, value: string) => {
    if (!editForm) return;
    const updatedEx = [...editForm.exercises];
    updatedEx[exIdx] = { ...updatedEx[exIdx], exerciseName: value };
    setEditForm({ ...editForm, exercises: updatedEx });
  };

  const handleAddExercise = () => {
    if (!editForm) return;
    setEditForm({
      ...editForm,
      exercises: [
        ...editForm.exercises,
        {
          exerciseName: `Exercise ${editForm.exercises.length + 1}`,
          notes: '',
          sets: [
            { setNumber: 1, actualWeight: '', actualReps: '', completed: true },
            { setNumber: 2, actualWeight: '', actualReps: '', completed: true },
            { setNumber: 3, actualWeight: '', actualReps: '', completed: true },
          ],
        },
      ],
    });
  };

  const handleRemoveExercise = (exIdx: number) => {
    if (!editForm) return;
    const updatedEx = editForm.exercises.filter((_, idx) => idx !== exIdx);
    setEditForm({ ...editForm, exercises: updatedEx });
  };

  const handleUpdateSet = (
    exIdx: number,
    setIdx: number,
    field: 'actualWeight' | 'actualReps' | 'completed',
    value: any
  ) => {
    if (!editForm) return;
    const updatedEx = [...editForm.exercises];
    const updatedSets = [...updatedEx[exIdx].sets];
    updatedSets[setIdx] = {
      ...updatedSets[setIdx],
      [field]: value,
    };
    updatedEx[exIdx] = { ...updatedEx[exIdx], sets: updatedSets };
    setEditForm({ ...editForm, exercises: updatedEx });
  };

  const handleAddSet = (exIdx: number) => {
    if (!editForm) return;
    const updatedEx = [...editForm.exercises];
    const prevSet = updatedEx[exIdx].sets[updatedEx[exIdx].sets.length - 1];
    updatedEx[exIdx].sets.push({
      setNumber: updatedEx[exIdx].sets.length + 1,
      actualWeight: prevSet?.actualWeight || '',
      actualReps: prevSet?.actualReps || '',
      completed: true,
    });
    setEditForm({ ...editForm, exercises: updatedEx });
  };

  const handleRemoveSet = (exIdx: number, setIdx: number) => {
    if (!editForm) return;
    const updatedEx = [...editForm.exercises];
    updatedEx[exIdx].sets = updatedEx[exIdx].sets
      .filter((_, idx) => idx !== setIdx)
      .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
    setEditForm({ ...editForm, exercises: updatedEx });
  };

  const handleSaveEdit = async (logId: string) => {
    if (!editForm) return;
    setSaving(true);
    try {
      const res = await fetch('/api/workout/history', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workoutLogId: logId,
          blockName: editForm.blockName,
          startedAt: editForm.startedAt,
          notes: editForm.notes,
          exercises: editForm.exercises,
        }),
      });

      if (res.ok) {
        await fetchHistory();
        setEditingLogId(null);
        setEditForm(null);
      } else {
        alert('Failed to save workout log changes. Please try again.');
      }
    } catch (err) {
      console.error('Save edit error:', err);
      alert('Error updating workout log.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    if (!confirm('Are you sure you want to delete this workout log from your history?')) {
      return;
    }
    setDeletingId(logId);
    try {
      const res = await fetch(`/api/workout/history?id=${logId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setLogs((prev) => prev.filter((l) => l.id !== logId));
        if (editingLogId === logId) {
          setEditingLogId(null);
          setEditForm(null);
        }
      } else {
        alert('Failed to delete workout log.');
      }
    } catch (err) {
      console.error('Delete log error:', err);
      alert('Error deleting workout log.');
    } finally {
      setDeletingId(null);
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
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/calendar"
              className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-400 hover:text-white transition-colors"
            >
              <ChevronLeft className="w-4 h-4 text-red-500" />
              Back to Calendar
            </Link>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-3">
            <HistoryIcon className="w-7 h-7 text-red-500" />
            Workout History
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Review and edit your logged workouts, sets, reps, and weights.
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
          <span className="text-xs text-zinc-500">recorded sessions with completed sets</span>
        </div>
        <div className="w-12 h-12 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-emerald-400">
          <CheckCircle2 className="w-6 h-6" />
        </div>
      </div>

      {/* History Log Feed */}
      <div className="space-y-4">
        {logs.map((log) => {
          const isEditing = editingLogId === log.id;

          let dateStr = '';
          try {
            dateStr = format(parseISO(log.startedAt), 'EEEE, MMMM do, yyyy');
          } catch {
            dateStr = 'Completed Session';
          }

          if (isEditing && editForm) {
            return (
              <div
                key={log.id}
                className="bg-zinc-900 border-2 border-red-500/50 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl shadow-red-950/20"
              >
                {/* Editing Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-red-600/20 text-red-400 border border-red-500/30">
                      Editing Workout Log
                    </span>
                    <p className="text-xs text-zinc-400 mt-1">
                      Modify session details, exercises, weights, reps, or completed status.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cancelEditing}
                      disabled={saving}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors flex items-center gap-1.5"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(log.id)}
                      disabled={saving}
                      className="px-4 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-500 text-white transition-colors flex items-center gap-1.5 shadow-sm"
                    >
                      {saving ? (
                        <Dumbbell className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </div>

                {/* Session Meta Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                      Workout Title
                    </label>
                    <input
                      type="text"
                      value={editForm.blockName}
                      onChange={(e) =>
                        setEditForm({ ...editForm, blockName: e.target.value })
                      }
                      placeholder="e.g. Chest & Triceps"
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-red-500 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                      Session Date
                    </label>
                    <input
                      type="date"
                      value={editForm.startedAt}
                      onChange={(e) =>
                        setEditForm({ ...editForm, startedAt: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-red-500"
                    />
                  </div>
                </div>

                {/* Exercises Edit Section */}
                <div className="space-y-4 pt-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                      Exercises & Sets
                    </h4>
                    <button
                      type="button"
                      onClick={handleAddExercise}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition-colors flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5 text-red-400" />
                      Add Exercise
                    </button>
                  </div>

                  {editForm.exercises.map((ex, exIdx) => (
                    <div
                      key={exIdx}
                      className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1">
                          <input
                            type="text"
                            value={ex.exerciseName}
                            onChange={(e) =>
                              handleUpdateExerciseName(exIdx, e.target.value)
                            }
                            placeholder="Exercise Name (e.g. Bench Press)"
                            className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-bold text-white focus:outline-none focus:border-red-500"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveExercise(exIdx)}
                          title="Remove Exercise"
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Sets Table */}
                      <div className="space-y-2">
                        <div className="grid grid-cols-12 gap-2 text-[10px] font-bold text-zinc-400 uppercase tracking-wider px-1">
                          <span className="col-span-2">Set</span>
                          <span className="col-span-4 text-center">Weight (lbs)</span>
                          <span className="col-span-3 text-center">Reps</span>
                          <span className="col-span-2 text-center">Done</span>
                          <span className="col-span-1 text-center"></span>
                        </div>

                        {ex.sets.map((set, setIdx) => (
                          <div
                            key={setIdx}
                            className="grid grid-cols-12 gap-2 items-center"
                          >
                            <span className="col-span-2 text-xs font-mono font-bold text-zinc-400 pl-1">
                              #{set.setNumber}
                            </span>

                            <div className="col-span-4">
                              <input
                                type="number"
                                step="any"
                                value={set.actualWeight}
                                onChange={(e) =>
                                  handleUpdateSet(
                                    exIdx,
                                    setIdx,
                                    'actualWeight',
                                    e.target.value
                                  )
                                }
                                placeholder="0"
                                className="w-full px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-center text-xs font-mono text-white focus:outline-none focus:border-red-500"
                              />
                            </div>

                            <div className="col-span-3">
                              <input
                                type="number"
                                value={set.actualReps}
                                onChange={(e) =>
                                  handleUpdateSet(
                                    exIdx,
                                    setIdx,
                                    'actualReps',
                                    e.target.value
                                  )
                                }
                                placeholder="0"
                                className="w-full px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-center text-xs font-mono text-white focus:outline-none focus:border-red-500"
                              />
                            </div>

                            <div className="col-span-2 flex justify-center">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateSet(
                                    exIdx,
                                    setIdx,
                                    'completed',
                                    !set.completed
                                  )
                                }
                                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                                  set.completed
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-zinc-900 border border-zinc-800 text-zinc-600 hover:text-zinc-400'
                                }`}
                              >
                                <Check className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="col-span-1 flex justify-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveSet(exIdx, setIdx)}
                                title="Remove Set"
                                className="p-1 rounded text-zinc-600 hover:text-red-400 transition-colors"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => handleAddSet(exIdx)}
                          className="text-xs font-semibold text-red-400 hover:text-red-300 flex items-center gap-1 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Set
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Notes Input */}
                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                    Session Notes
                  </label>
                  <textarea
                    rows={2}
                    value={editForm.notes}
                    onChange={(e) =>
                      setEditForm({ ...editForm, notes: e.target.value })
                    }
                    placeholder="Add any notes about this session..."
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-red-500"
                  />
                </div>

                {/* Bottom Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-zinc-800">
                  <button
                    type="button"
                    onClick={() => handleDeleteLog(log.id)}
                    disabled={saving || deletingId === log.id}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-400 hover:bg-red-500/10 border border-red-500/20 transition-colors flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {deletingId === log.id ? 'Deleting...' : 'Delete Log'}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cancelEditing}
                      disabled={saving}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(log.id)}
                      disabled={saving}
                      className="px-4 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-500 text-white transition-colors flex items-center gap-1.5"
                    >
                      {saving ? (
                        <Dumbbell className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div
              key={log.id}
              className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4 hover:border-zinc-700 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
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

                {/* Edit & Delete Action Buttons */}
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => startEditing(log)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 hover:border-zinc-600 transition-all"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-red-400" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteLog(log.id)}
                    disabled={deletingId === log.id}
                    title="Delete workout log"
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Exercises and Sets Breakdown */}
              <div className="space-y-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {log.exerciseLogs?.map((ex, exIdx) => {
                    const sets = ex.setLogs || ex.sets || [];
                    return (
                      <div
                        key={ex.id || exIdx}
                        className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-zinc-200">
                            {exIdx + 1}. {ex.exerciseName}
                          </span>
                          <span className="text-[11px] text-zinc-500 font-mono">
                            {sets.length} {sets.length === 1 ? 'set' : 'sets'}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {sets.map((set, sIdx) => (
                            <span
                              key={set.id || sIdx}
                              className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                                set.completed
                                  ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                  : 'bg-zinc-900/50 border-zinc-800/50 text-zinc-500 line-through'
                              }`}
                            >
                              Set {set.setNumber}:{' '}
                              {Number(set.actualWeight) > 0
                                ? `${set.actualWeight} lbs × `
                                : ''}
                              {set.actualReps} reps
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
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
              Start a workout session and save your completed sets to build your history log. Workouts will appear here once at least one set is marked as done.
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
