'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutGrid,
  Plus,
  Trash2,
  Edit2,
  Dumbbell,
  Save,
  X,
  Calendar,
  Check,
} from 'lucide-react';

interface ExerciseInput {
  id?: string;
  name: string;
  targetSets: number;
  restTimeSeconds?: number;
  notes?: string;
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
    order: number;
    targetSets: number;
    restTimeSeconds?: number;
    notes?: string;
  }[];
}

const COLOR_OPTIONS = [
  { name: 'red', label: 'Crimson', bg: 'bg-red-600', border: 'border-red-500/40', text: 'text-red-400' },
  { name: 'emerald', label: 'Emerald', bg: 'bg-emerald-500', border: 'border-emerald-500/40', text: 'text-emerald-400' },
  { name: 'blue', label: 'Blue', bg: 'bg-blue-500', border: 'border-blue-500/40', text: 'text-blue-400' },
  { name: 'amber', label: 'Amber', bg: 'bg-amber-500', border: 'border-amber-500/40', text: 'text-amber-400' },
  { name: 'purple', label: 'Purple', bg: 'bg-purple-500', border: 'border-purple-500/40', text: 'text-purple-400' },
  { name: 'zinc', label: 'Zinc', bg: 'bg-zinc-500', border: 'border-zinc-500/40', text: 'text-zinc-400' },
];

function BlocksContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const editBlockIdParam = searchParams.get('edit');

  const [blocks, setBlocks] = useState<Block[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal / Editor State
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [blockName, setBlockName] = useState('');
  const [blockCategory, setBlockCategory] = useState('Chest');
  const [blockDescription, setBlockDescription] = useState('');
  const [blockColor, setBlockColor] = useState('red');
  const [exercises, setExercises] = useState<ExerciseInput[]>([
    { name: '', targetSets: 3, restTimeSeconds: 90, notes: '' },
  ]);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    } else if (user) {
      fetchBlocks();
    }
  }, [user, authLoading, router]);

  const fetchBlocks = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/blocks');
      if (res.ok) {
        const data = await res.json();
        setBlocks(data.blocks || []);

        if (editBlockIdParam) {
          const found = (data.blocks || []).find((b: Block) => b.id === editBlockIdParam);
          if (found) {
            openEditModal(found);
          }
        }
      }
    } catch (err) {
      console.error('Error fetching blocks:', err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingBlockId(null);
    setBlockName('');
    setBlockCategory('Chest');
    setBlockDescription('');
    setBlockColor('red');
    setExercises([{ name: '', targetSets: 3, restTimeSeconds: 90, notes: '' }]);
    setErrorMsg('');
    setIsEditorOpen(true);
  };

  const openEditModal = (block: Block) => {
    setEditingBlockId(block.id);
    setBlockName(block.name);
    setBlockCategory(block.category || 'Chest');
    setBlockDescription(block.description || '');
    setBlockColor(block.color || 'red');
    setExercises(
      block.exercises.map((ex) => ({
        id: ex.id,
        name: ex.name,
        targetSets: ex.targetSets,
        restTimeSeconds: ex.restTimeSeconds || 90,
        notes: ex.notes || '',
      }))
    );
    setErrorMsg('');
    setIsEditorOpen(true);
  };

  const handleAddExerciseRow = () => {
    setExercises([
      ...exercises,
      { name: '', targetSets: 3, restTimeSeconds: 90, notes: '' },
    ]);
  };

  const handleRemoveExerciseRow = (index: number) => {
    if (exercises.length <= 1) return;
    setExercises(exercises.filter((_, i) => i !== index));
  };

  const handleExerciseChange = (
    index: number,
    field: keyof ExerciseInput,
    value: any
  ) => {
    const updated = [...exercises];
    updated[index] = { ...updated[index], [field]: value };
    setExercises(updated);
  };

  const handleSaveBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!blockName.trim()) {
      setErrorMsg('Please give your block a name');
      return;
    }

    const validExercises = exercises.filter((ex) => ex.name.trim() !== '');
    if (validExercises.length === 0) {
      setErrorMsg('Please add at least one exercise with a name');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: blockName.trim(),
        category: blockCategory.trim() || 'General',
        description: blockDescription.trim(),
        color: blockColor,
        exercises: validExercises.map((ex) => ({
          name: ex.name.trim(),
          targetSets: parseInt(ex.targetSets.toString()) || 3,
          targetReps: 0,
          targetWeight: 0,
          weightUnit: 'lbs',
          restTimeSeconds: parseInt(ex.restTimeSeconds?.toString() || '90') || 90,
          notes: ex.notes?.trim() || '',
        })),
      };

      const url = editingBlockId ? `/api/blocks/${editingBlockId}` : '/api/blocks';
      const method = editingBlockId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save block');
      }

      setIsEditorOpen(false);
      await fetchBlocks();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error saving block');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBlock = async (blockId: string, blockName: string) => {
    if (!confirm(`Are you sure you want to delete the "${blockName}" block?`)) return;

    try {
      const res = await fetch(`/api/blocks/${blockId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        setBlocks(blocks.filter((b) => b.id !== blockId));
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete block');
      }
    } catch (err) {
      console.error('Delete block error:', err);
    }
  };

  const getColorClasses = (colorName: string) => {
    const c = COLOR_OPTIONS.find((opt) => opt.name === colorName) || COLOR_OPTIONS[0];
    return c;
  };

  if (authLoading || loading) {
    return (
      <div className="text-center py-20 text-zinc-400">
        <Dumbbell className="w-8 h-8 animate-spin mx-auto text-red-500 mb-2" />
        <p>Loading workout blocks...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-red-500">
          <LayoutGrid className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-white tracking-tight">
          Workout Blocks
        </h2>
        <p className="text-sm text-zinc-400">
          Please sign in to access your workout blocks.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            href="/login"
            className="px-5 py-2.5 rounded-lg font-bold bg-red-600 hover:bg-red-500 text-white text-sm"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Workout Blocks
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Build customized workout blocks with exercises and set targets. Enter weight and reps during your workout session.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg font-bold bg-red-600 hover:bg-red-500 text-white transition-colors text-sm shrink-0 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Create Block
        </button>
      </div>

      {/* Blocks Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {blocks.map((block) => {
          const colorObj = getColorClasses(block.color);
          return (
            <div
              key={block.id}
              className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between space-y-4 hover:border-zinc-700 transition-colors relative overflow-hidden"
            >
              {/* Top Accent Strip */}
              <div className={`absolute top-0 left-0 right-0 h-1 ${colorObj.bg}`} />

              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 ${colorObj.text}`}>
                    {block.category || 'General'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(block)}
                      title="Edit Block"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteBlock(block.id, block.name)}
                      title="Delete Block"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-white">
                    {block.name}
                  </h3>
                  {block.description && (
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                      {block.description}
                    </p>
                  )}
                </div>

                {/* Exercises list inside block */}
                <div className="space-y-1.5 pt-2 border-t border-zinc-800">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1">
                    <span>Exercise</span>
                    <span>Sets</span>
                  </div>

                  <div className="space-y-1">
                    {block.exercises.map((ex, index) => (
                      <div
                        key={ex.id}
                        className="p-2 rounded-lg bg-zinc-950 border border-zinc-800/80 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 truncate pr-2">
                          <span className="w-4 h-4 rounded bg-zinc-800 text-zinc-400 flex items-center justify-center text-[10px] font-semibold">
                            {index + 1}
                          </span>
                          <span className="font-medium text-zinc-200 truncate">{ex.name}</span>
                        </div>
                        <div className="text-zinc-300 font-semibold whitespace-nowrap text-xs bg-zinc-800 px-2 py-0.5 rounded border border-zinc-700">
                          {ex.targetSets} {ex.targetSets === 1 ? 'set' : 'sets'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="pt-2">
                <button
                  onClick={() => router.push(`/calendar?scheduleBlock=${block.id}`)}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg font-medium text-xs bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-colors"
                  title="Schedule on Calendar"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Schedule on Calendar
                </button>
              </div>
            </div>
          );
        })}

        {blocks.length === 0 && !loading && (
          <div className="col-span-full py-14 px-4 text-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 space-y-3">
            <LayoutGrid className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-base font-bold text-white">No Workout Blocks Created Yet</h3>
            <p className="text-xs text-zinc-400 max-w-sm mx-auto">
              Create a custom block (e.g. &ldquo;Chest&rdquo;) and add exercises with the number of sets you plan to perform.
            </p>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg font-bold bg-red-600 hover:bg-red-500 text-white text-xs shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Create First Block
            </button>
          </div>
        )}
      </div>

      {/* Create / Edit Block Modal */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5 my-8 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <LayoutGrid className="w-5 h-5 text-red-500" />
                  {editingBlockId ? 'Edit Workout Block' : 'Create Workout Block'}
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Set block details and add exercises with target sets.
                </p>
              </div>
              <button
                onClick={() => setIsEditorOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold text-center">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveBlock} className="space-y-5 flex-1 overflow-y-auto pr-1">
              {/* Block Meta Info */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                    Block Name
                  </label>
                  <input
                    type="text"
                    required
                    value={blockName}
                    onChange={(e) => setBlockName(e.target.value)}
                    placeholder="e.g. Chest"
                    className="w-full px-3.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-white text-sm focus:outline-none focus:border-red-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                    Category
                  </label>
                  <input
                    type="text"
                    value={blockCategory}
                    onChange={(e) => setBlockCategory(e.target.value)}
                    placeholder="e.g. Chest"
                    className="w-full px-3.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-white text-sm focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                    Description (optional)
                  </label>
                  <input
                    type="text"
                    value={blockDescription}
                    onChange={(e) => setBlockDescription(e.target.value)}
                    placeholder="e.g. Compound pressing and accessories"
                    className="w-full px-3.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-white text-sm focus:outline-none focus:border-red-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                    Accent Color
                  </label>
                  <div className="flex items-center gap-2 pt-1">
                    {COLOR_OPTIONS.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => setBlockColor(c.name)}
                        className={`w-7 h-7 rounded-lg ${c.bg} transition-all flex items-center justify-center ${
                          blockColor === c.name
                            ? 'ring-2 ring-white scale-110 shadow-lg'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        title={c.label}
                      >
                        {blockColor === c.name && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Exercises in Block */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Dumbbell className="w-4 h-4 text-red-500" />
                      Workouts / Exercises
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Configure target set amounts for each workout inside this block.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddExerciseRow}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-800 text-zinc-200 hover:bg-zinc-700 text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5 text-red-500" />
                    Add Exercise
                  </button>
                </div>

                <div className="space-y-2.5">
                  {exercises.map((ex, index) => (
                    <div
                      key={index}
                      className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-zinc-800 text-zinc-400 flex items-center justify-center text-xs font-bold shrink-0">
                          {index + 1}
                        </span>

                        <div className="flex-1">
                          <input
                            type="text"
                            required
                            value={ex.name}
                            onChange={(e) =>
                              handleExerciseChange(index, 'name', e.target.value)
                            }
                            placeholder="Exercise Name (e.g. Bench Press)"
                            className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-white text-xs font-semibold focus:outline-none focus:border-red-500"
                          />
                        </div>

                        <div className="w-24 shrink-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] uppercase font-bold text-zinc-400">Sets:</span>
                            <input
                              type="number"
                              min="1"
                              max="20"
                              value={ex.targetSets}
                              onChange={(e) =>
                                handleExerciseChange(
                                  index,
                                  'targetSets',
                                  parseInt(e.target.value) || 1
                                )
                              }
                              className="w-12 px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-white text-xs text-center font-bold focus:outline-none focus:border-red-500"
                            />
                          </div>
                        </div>

                        {exercises.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveExerciseRow(index)}
                            className="p-1 rounded text-zinc-500 hover:text-red-400 hover:bg-red-500/10 shrink-0"
                            title="Remove Exercise"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Submit / Cancel Footer */}
              <div className="pt-4 border-t border-zinc-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider bg-red-600 hover:bg-red-500 text-white transition-colors disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : editingBlockId ? 'Save Block Changes' : 'Create Block'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BlocksPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-20 text-zinc-400">
          <Dumbbell className="w-8 h-8 animate-spin mx-auto text-red-500 mb-2" />
          <p>Loading workout blocks...</p>
        </div>
      }
    >
      <BlocksContent />
    </Suspense>
  );
}
