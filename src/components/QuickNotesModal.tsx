import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { QuickNoteItem, QuickNotePrefill } from '../types/finance';

function parseNumericToken(rawNum: string, multiplier: number): number {
  const cleaned = rawNum.trim();
  if (!cleaned) return 0;

  if (multiplier === 1 && /^\d{1,3}([.,]\d{3})+$/.test(cleaned)) {
    return Number(cleaned.replace(/[.,]/g, '')) || 0;
  }

  if (/^\d+[.,]\d{1,2}$/.test(cleaned)) {
    const val = Number(cleaned.replace(',', '.'));
    return Number.isFinite(val) ? Math.round(val * multiplier) : 0;
  }

  const intVal = Number(cleaned.replace(/[.,]/g, ''));
  return Number.isFinite(intVal) ? Math.round(intVal * multiplier) : 0;
}

export function parseQuickNoteToDraft(note: QuickNoteItem): QuickNotePrefill {
  const input = note.text.trim();
  let matchedText: string | null = null;
  let amount = 0;

  const unitRegex =
    /(?:^|\s)((?:rp\.?\s*)?\d+(?:[.,]\d{1,3})*\s*(jt|juta|rb|ribu|k))(?=\s|$)/i;
  const unitMatch = input.match(unitRegex);

  if (unitMatch && unitMatch[1]) {
    matchedText = unitMatch[1];
    const unit = unitMatch[2].toLowerCase();
    const multiplier = unit === 'jt' || unit === 'juta' ? 1_000_000 : 1_000;
    const numPart = unitMatch[1]
      .replace(/^rp\.?\s*/i, '')
      .replace(/(jt|juta|rb|ribu|k)$/i, '')
      .trim();
    amount = parseNumericToken(numPart, multiplier);
  } else {
    const rpOrThousandsRegex =
      /(?:^|\s)((?:rp\.?\s*)\d+(?:[.,]\d+)*|\d{1,3}(?:[.,]\d{3})+|\d{3,})(?=\s|$)/i;
    const rpMatch = input.match(rpOrThousandsRegex);
    if (rpMatch && rpMatch[1]) {
      matchedText = rpMatch[1];
      const numPart = rpMatch[1].replace(/^rp\.?\s*/i, '').trim();
      amount = parseNumericToken(numPart, 1);
    }
  }

  let remainingNotes = input;
  if (matchedText) {
    const idx = remainingNotes.indexOf(matchedText);
    if (idx !== -1) {
      remainingNotes =
        remainingNotes.slice(0, idx) +
        ' ' +
        remainingNotes.slice(idx + matchedText.length);
    }
  }

  remainingNotes = remainingNotes
    .replace(/^[\s\-:]+|[\s\-:]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const formattedNotes = remainingNotes
    ? remainingNotes.charAt(0).toUpperCase() + remainingNotes.slice(1)
    : input;

  return {
    noteId: note.id,
    rawText: note.text,
    amount: Math.max(0, amount),
    notes: formattedNotes,
    createdAt: note.createdAt,
  };
}

interface QuickNotesModalProps {
  open: boolean;
  notes: QuickNoteItem[];
  autoOpenEnabled: boolean;
  onToggleAutoOpen: (enabled: boolean) => void;
  onClose: () => void;
  onAddNote: (text: string) => void;
  onToggleNote: (id: string) => void;
  onUpdateNote: (id: string, text: string) => void;
  onDeleteNote: (id: string) => void;
  onClearDoneNotes: () => void;
  onProcessToTransaction: (note: QuickNoteItem) => void;
}

function formatNoteTime(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  return `${hh}:${mm} · ${day} ${months[d.getMonth()] ?? ''}`;
}

export const QuickNotesModal: React.FC<QuickNotesModalProps> = ({
  open,
  notes,
  autoOpenEnabled,
  onToggleAutoOpen,
  onClose,
  onAddNote,
  onToggleNote,
  onUpdateNote,
  onDeleteNote,
  onClearDoneNotes,
  onProcessToTransaction,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setEditingText('');
      return;
    }
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingId) {
          setEditingId(null);
          setEditingText('');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, editingId, onClose]);

  if (!open) return null;

  const pendingCount = notes.filter((n) => !n.done).length;
  const doneCount = notes.length - pendingCount;

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onAddNote(cleaned);
    setDraft('');
    inputRef.current?.focus();
  };

  const handleStartEdit = (note: QuickNoteItem) => {
    setEditingId(note.id);
    setEditingText(note.text);
  };

  const handleCommitEdit = (id: string) => {
    const cleaned = editingText.trim();
    if (cleaned) {
      onUpdateNote(id, cleaned);
    }
    setEditingId(null);
    setEditingText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs px-3.5 pt-8 pb-4 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-notes-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[82vh] sm:max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="px-5 pt-5 pb-3.5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <StickyNote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="quick-notes-title"
                className="text-base font-bold text-slate-900 leading-snug"
              >
                Note Pengeluaran
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Catatan cepat sementara agar tidak lupa (misal: 15rb sayur)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup catatan"
            className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Input Row */}
        <form
          onSubmit={handleSubmitNew}
          className="px-5 pt-4 pb-3 border-b border-slate-100 flex items-center gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={300}
            placeholder="Ketik catatan... (misal: 15rb sayur)"
            autoComplete="off"
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 focus:outline-none text-sm text-slate-900 placeholder:text-slate-400 transition-colors"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah
          </button>
        </form>

        {/* Notes List */}
        <div className="flex-1 overflow-y-auto px-5 py-2">
          {notes.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <p className="text-sm font-medium text-slate-600">
                Belum ada catatan
              </p>
              <p className="text-xs text-slate-400">
                Tulis pengeluaran apa saja di atas supaya tidak kelupaan.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {notes.map((note) => {
                const isEditing = editingId === note.id;
                return (
                  <li
                    key={note.id}
                    className="py-3 flex items-start gap-3 group"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleNote(note.id)}
                      aria-label={
                        note.done
                          ? `Tandai belum selesai: ${note.text}`
                          : `Tandai selesai: ${note.text}`
                      }
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        note.done
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'border-slate-300 hover:border-slate-500 bg-white'
                      }`}
                    >
                      {note.done && <Check className="w-3.5 h-3.5" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            maxLength={300}
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleCommitEdit(note.id);
                              }
                            }}
                            onBlur={() => handleCommitEdit(note.id)}
                            className="w-full px-2.5 py-1 rounded-lg border border-slate-300 focus:border-slate-900 focus:outline-none text-sm text-slate-900"
                          />
                        </div>
                      ) : (
                        <>
                          <p
                            onClick={() => handleStartEdit(note)}
                            title="Klik untuk ubah catatan"
                            className={`text-sm leading-snug break-words cursor-text ${
                              note.done
                                ? 'line-through text-slate-400'
                                : 'text-slate-800 font-medium'
                            }`}
                          >
                            {note.text}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                            {formatNoteTime(note.createdAt)}
                          </p>
                        </>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onProcessToTransaction(note)}
                          title="Proses ke Add Transaction"
                          aria-label={`Proses ke tambah transaksi: ${note.text}`}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            note.done
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                              : 'bg-slate-900 hover:bg-slate-800 text-white'
                          }`}
                        >
                          <span>Catat</span>
                          <ArrowUpRight className="w-3 h-3 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(note)}
                          aria-label={`Ubah ${note.text}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.id)}
                          aria-label={`Hapus ${note.text}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 space-y-2.5">
          {notes.length > 0 && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="tabular-nums">
                {pendingCount} belum selesai · {doneCount} selesai
              </span>
              {doneCount > 0 && (
                <button
                  type="button"
                  onClick={onClearDoneNotes}
                  className="font-semibold text-rose-600 hover:text-rose-700 transition-colors"
                >
                  Hapus selesai
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoOpenEnabled}
                onChange={(e) => onToggleAutoOpen(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>Muncul otomatis saat buka aplikasi</span>
            </label>

            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
