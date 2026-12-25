'use client';

import React, { useState } from 'react';
import { Edit, Trash2, Plus } from 'lucide-react';
import { slugify } from '@/lib/utils';
import { DeleteConfirm } from './DeleteConfirm';
import type { Genre } from '@/lib/firestore';

interface GenreManagerProps {
  genres: Genre[];
  onAdd: (data: { name: string; slug: string; mangaCount: number }) => Promise<void>;
  onUpdate: (id: string, data: Partial<Genre>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function GenreManager({ genres, onAdd, onUpdate, onDelete }: GenreManagerProps) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Genre | null>(null);
  const [loading, setLoading] = useState(false);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setLoading(true);
    try {
      await onAdd({ name: newName.trim(), slug: slugify(newName.trim()), mangaCount: 0 });
      setNewName('');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (id: string) => {
    if (!editName.trim()) return;
    setLoading(true);
    try {
      await onUpdate(id, { name: editName.trim(), slug: slugify(editName.trim()) });
      setEditingId(null);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setLoading(true);
    try {
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Add Genre */}
      <div className="flex flex-col sm:flex-row gap-2.5 mb-7">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New genre name..."
          className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl text-sm outline-none border border-[var(--border-hairline)] bg-[var(--bg-secondary)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] transition-colors"
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={loading || !newName.trim()}
          className="btn-accent min-h-[44px] inline-flex items-center justify-center gap-2 text-sm cursor-pointer shrink-0"
        >
          <Plus size={16} /> Add Genre
        </button>
      </div>

      {/* Table */}
      <div
        className="overflow-x-auto border-y"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--border-hairline)' }}>
              <th className="text-left py-3 px-3 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Name</th>
              <th className="text-left py-3 px-3 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Slug</th>
              <th className="text-left py-3 px-3 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Count</th>
              <th className="text-right py-3 px-3 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {genres.map((genre) => (
              <tr
                key={genre.id}
                className="border-b last:border-0 hover:bg-[var(--bg-subtle)] transition-colors"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <td className="py-2.5 px-3">
                  {editingId === genre.id ? (
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg text-sm outline-none border border-[var(--accent)] bg-[var(--bg-secondary)] text-[var(--text-primary)] w-full max-w-xs"
                      onKeyDown={(e) => e.key === 'Enter' && handleUpdate(genre.id)}
                      autoFocus
                    />
                  ) : (
                    <span className="text-[var(--text-primary)] font-medium">{genre.name}</span>
                  )}
                </td>
                <td className="py-2.5 px-3 font-mono-num text-xs text-[var(--text-muted)]">{genre.slug}</td>
                <td className="py-2.5 px-3 font-mono-num tabular-nums text-[var(--text-secondary)]">{genre.mangaCount}</td>
                <td className="py-2.5 px-3">
                  <div className="flex items-center justify-end gap-1">
                    {editingId === genre.id ? (
                      <button
                        type="button"
                        onClick={() => handleUpdate(genre.id)}
                        className="min-h-[38px] px-3.5 rounded-full text-xs bg-[var(--accent)] text-white font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setEditingId(genre.id); setEditName(genre.name); }}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                        aria-label={`Edit ${genre.name}`}
                      >
                        <Edit size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(genre)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                      aria-label={`Delete ${genre.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <DeleteConfirm
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={deleteTarget?.name || ''}
        loading={loading}
      />
    </div>
  );
}
