'use client';

import React from 'react';
import { Modal } from '@/components/ui/Modal';

interface DeleteConfirmProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  loading?: boolean;
}

export function DeleteConfirm({ isOpen, onClose, onConfirm, title, loading = false }: DeleteConfirmProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Confirm Delete">
      <p className="text-sm text-[var(--text-secondary)] mb-6 leading-relaxed">
        Are you sure you want to delete <strong className="text-[var(--text-primary)]">{title}</strong>? This action cannot be undone.
      </p>
      <div className="flex flex-wrap gap-2.5 justify-end">
        <button
          type="button"
          onClick={onClose}
          className="btn-tactile-secondary min-h-[42px] px-5 py-2 text-sm cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className="btn-accent min-h-[42px] text-sm py-2 px-5 cursor-pointer"
        >
          {loading ? 'Deleting...' : 'Delete'}
        </button>
      </div>
    </Modal>
  );
}
