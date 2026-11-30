import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Landmark,
  Layers,
  PiggyBank,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  Category,
  QuickNotePrefill,
  Transaction,
  TransactionType,
  WeeklyDateRanges,
} from '../../types/finance';
import {
  detectWeekFromDate,
  formatCurrency,
  generateId,
} from '../../utils/formatters';
import { PROTECTED_SAVING_SUBCATEGORY_ID } from '../../db/dummyDb';
import { ThousandInput } from '../ThousandInput';

interface InputTransactionTabProps {
  categories: Category[];
  weeklyDateRanges: WeeklyDateRanges;
  currency: 'IDR' | 'USD';
  editingTransaction: Transaction | null;
  quickNotePrefill?: QuickNotePrefill | null;
  isMobileLayout?: boolean;
  onCancelEdit: () => void;
  onClearQuickNotePrefill?: () => void;
  onSaveSingle: (trx: Transaction, openPortalAfter?: boolean) => void;
  onSaveBatch: (trxs: Transaction[]) => void;
  onDeleteTransaction: (trx: Transaction) => void;
  onInlineAddSubcategory: (categoryId: string, subName: string) => {
    id: string;
    name: string;
  } | null;
}

const PRESET_AMOUNTS = [25000, 50000, 100000, 250000, 500000, 1000000];

interface BatchRow {
  id: string;
  date: string;
  time: string;
  type: TransactionType;
  amount: string;
  categoryId: string;
  subcategoryId: string;
  notes: string;
}

function getLocalIsoDate(d = new Date()): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getLocalTimeHHMM(d = new Date()): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${min}`;
}

function combineDateAndTime(
  dateStr: string,
  timeStr: string,
  seconds = 0
): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  if (
    Number.isFinite(y) &&
    Number.isFinite(m) &&
    Number.isFinite(d) &&
    Number.isFinite(hh) &&
    Number.isFinite(mm)
  ) {
    return new Date(y, m - 1, d, hh, mm, seconds, 0).getTime();
  }
  return Date.now();
}

export const InputTransactionTab: React.FC<InputTransactionTabProps> = ({
  categories,
  weeklyDateRanges,
  currency,
  editingTransaction,
  quickNotePrefill = null,
  isMobileLayout = false,
  onCancelEdit,
  onClearQuickNotePrefill,
  onSaveSingle,
  onSaveBatch,
  onDeleteTransaction,
  onInlineAddSubcategory,
}) => {
  const [mode, setMode] = useState<'single' | 'multiple'>('single');

  // Single / Edit form state
  const todayIso = getLocalIsoDate();
  const [type, setType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(todayIso);
  const [time, setTime] = useState(() => getLocalTimeHHMM());
  const [periodMode, setPeriodMode] = useState<'auto' | 'Monthly'>('auto');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [notes, setNotes] = useState('');

  // Inline subcategory creator
  const [showAddSub, setShowAddSub] = useState(false);
  const [newSubName, setNewSubName] = useState('');

  // Batch rows state
  const createEmptyRow = (): BatchRow => {
    const defaultCat = categories[0];
    return {
      id: generateId('row'),
      date: getLocalIsoDate(),
      time: getLocalTimeHHMM(),
      type: 'expense',
      amount: '',
      categoryId: defaultCat?.id || '',
      subcategoryId: defaultCat?.subcategories[0]?.id || '',
      notes: '',
    };
  };

  const [batchRows, setBatchRows] = useState<BatchRow[]>(() => [
    createEmptyRow(),
    createEmptyRow(),
  ]);

  // Populate form when editingTransaction changes
  useEffect(() => {
    if (editingTransaction) {
      setMode('single');
      setType(editingTransaction.type);
      setAmountStr(String(editingTransaction.amount));
      setDate(editingTransaction.date);
      setTime(getLocalTimeHHMM(new Date(editingTransaction.createdAt)));
      setPeriodMode(editingTransaction.week === 'Monthly' ? 'Monthly' : 'auto');
      setCategoryId(editingTransaction.categoryId);
      setSubcategoryId(editingTransaction.subcategoryId || '');
      setNotes(editingTransaction.notes);
    } else {
      setTime(getLocalTimeHHMM());
      setPeriodMode('auto');
      const defaultCat = categories[0];
      if (!categoryId && defaultCat) {
        setCategoryId(defaultCat.id);
        setSubcategoryId(defaultCat.subcategories[0]?.id || '');
      }
    }
  }, [editingTransaction]);

  // Populate form when processing a QuickNote into Add Transaction
  useEffect(() => {
    if (!quickNotePrefill || editingTransaction) return;
    const noteDate = new Date(quickNotePrefill.createdAt);
    const validDate = !Number.isNaN(noteDate.getTime()) ? noteDate : new Date();
    setMode('single');
    setType('expense');
    setAmountStr(
      quickNotePrefill.amount > 0 ? String(quickNotePrefill.amount) : ''
    );
    setDate(getLocalIsoDate(validDate));
    setTime(getLocalTimeHHMM(validDate));
    setPeriodMode('auto');
    setNotes(quickNotePrefill.notes);

    const defaultCat =
      categories.find((c) => c.id === 'cat-food') || categories[0];
    if (defaultCat) {
      setCategoryId(defaultCat.id);
      setSubcategoryId(defaultCat.subcategories[0]?.id || '');
    }
  }, [quickNotePrefill, editingTransaction, categories]);

  const availableCategories = categories;

  const selectedCategory = useMemo(
    () =>
      availableCategories.find((c) => c.id === categoryId) ||
      availableCategories[0],
    [availableCategories, categoryId]
  );

  // Switch transaction type while preserving selected category
  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
  };

  const detectedWeek = useMemo(
    () => detectWeekFromDate(date, weeklyDateRanges),
    [date, weeklyDateRanges]
  );

  const resolvedWeek = periodMode === 'Monthly' ? 'Monthly' : detectedWeek;

  const handleShortcutSaving = () => {
    const savingCat = categories.find(
      (c) => c.id === 'cat-saving' || c.name.toLowerCase() === 'saving'
    );
    if (savingCat) {
      const savingSub =
        savingCat.subcategories.find(
          (s) =>
            s.id === PROTECTED_SAVING_SUBCATEGORY_ID ||
            s.name.trim().toLowerCase() === 'saving'
        ) || savingCat.subcategories[0];
      setCategoryId(savingCat.id);
      setSubcategoryId(savingSub?.id || '');
    }
  };

  const handleAddInlineSub = () => {
    if (!selectedCategory || !newSubName.trim()) return;
    const created = onInlineAddSubcategory(selectedCategory.id, newSubName.trim());
    if (created) {
      setSubcategoryId(created.id);
      setNewSubName('');
      setShowAddSub(false);
    }
  };

  const handleMultiplyThousand = () => {
    const numeric = Number(amountStr.replace(/[^\d]/g, '')) || 0;
    if (numeric > 0) {
      setAmountStr(String(numeric * 1000));
    }
  };

  const handleSubmitSingle = (openPortalAfter = false) => {
    const amount = Number(amountStr.replace(/[^\d]/g, '')) || 0;
    if (amount <= 0) return;

    const cat = selectedCategory || categories[0];
    const sub = cat?.subcategories.find((s) => s.id === subcategoryId);

    const resolvedCreatedAt = editingTransaction
      ? time === getLocalTimeHHMM(new Date(editingTransaction.createdAt)) &&
        date === editingTransaction.date
        ? editingTransaction.createdAt
        : combineDateAndTime(
            date,
            time || getLocalTimeHHMM(new Date(editingTransaction.createdAt)),
            new Date(editingTransaction.createdAt).getSeconds()
          )
      : combineDateAndTime(
          date,
          time || getLocalTimeHHMM(),
          new Date().getSeconds()
        );

    const payload: Transaction = {
      id: editingTransaction ? editingTransaction.id : generateId('trx'),
      date,
      amount,
      type,
      week: resolvedWeek,
      categoryId: cat?.id || 'cat-other',
      categoryName: cat?.name || 'Lain-lain',
      subcategoryId: sub?.id,
      subcategoryName: sub?.name,
      notes: notes.trim() || sub?.name || cat?.name || 'Transaksi',
      channel: editingTransaction?.channel || 'Manual',
      createdAt: resolvedCreatedAt,
    };

    onSaveSingle(payload, openPortalAfter);
    if (!editingTransaction) {
      setAmountStr('');
      setNotes('');
      setTime(getLocalTimeHHMM());
      setPeriodMode('auto');
    }
  };

  const handleSaveMultiple = (e: React.FormEvent) => {
    e.preventDefault();
    const valid: Transaction[] = [];
    const nowSec = new Date().getSeconds();

    batchRows.forEach((row, idx) => {
      const amt = Number(row.amount.replace(/[^\d]/g, '')) || 0;
      if (amt <= 0) return;
      const cat =
        categories.find((c) => c.id === row.categoryId) || categories[0];
      const sub = cat?.subcategories.find((s) => s.id === row.subcategoryId);

      valid.push({
        id: generateId(`trx${idx}`),
        date: row.date,
        amount: amt,
        type: row.type,
        week: detectWeekFromDate(row.date, weeklyDateRanges),
        categoryId: cat?.id || 'cat-other',
        categoryName: cat?.name || 'Lain-lain',
        subcategoryId: sub?.id,
        subcategoryName: sub?.name,
        notes: row.notes.trim() || sub?.name || cat?.name || 'Transaksi Batch',
        channel: 'Manual',
        createdAt: combineDateAndTime(
          row.date,
          row.time || getLocalTimeHHMM(),
          nowSec
        ) + idx,
      });
    });

    if (valid.length === 0) return;
    onSaveBatch(valid);
    setBatchRows([createEmptyRow(), createEmptyRow()]);
  };

  return (
    <div className="space-y-6">
      <div
        className={`flex justify-between gap-3 ${
          isMobileLayout
            ? 'flex-col'
            : 'flex-col sm:flex-row sm:items-center'
        }`}
      >
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {editingTransaction ? 'Edit Transaksi' : 'Input Transaksi'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {editingTransaction
              ? 'Perbarui detail, tanggal, maupun jam transaksi'
              : 'Catat transaksi tunggal atau banyak baris sekaligus'}
          </p>
        </div>

        {!editingTransaction && (
          <div className="max-w-full overflow-x-auto flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'single'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Single Transaction
            </button>
            <button
              type="button"
              onClick={() => setMode('multiple')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'multiple'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Multiple Transaction
            </button>
          </div>
        )}
      </div>

      {mode === 'single' ? (
        <div
          className={`rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4 sm:p-6 ${
            isMobileLayout ? '' : 'max-w-3xl'
          }`}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitSingle(false);
            }}
            className="space-y-5"
          >
            {!editingTransaction && quickNotePrefill && (
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900">
                <span className="truncate">
                  Dari Note: <strong>"{quickNotePrefill.rawText}"</strong> ·
                  otomatis ditandai selesai saat disimpan
                </span>
                {onClearQuickNotePrefill && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearQuickNotePrefill();
                      setAmountStr('');
                      setNotes('');
                    }}
                    className="font-semibold text-amber-800 hover:text-amber-950 shrink-0 underline underline-offset-2"
                  >
                    Batal
                  </button>
                )}
              </div>
            )}

            {/* Type Switch */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                className={`py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  type === 'expense'
                    ? 'bg-[#D9463E] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('income')}
                className={`py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  type === 'income'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pemasukan
              </button>
            </div>

            {/* Amount + Presets + 000 */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nominal Transaksi (IDR)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                  <ThousandInput
                    required
                    value={amountStr}
                    onValueChange={(raw) => setAmountStr(raw)}
                    placeholder="0"
                    ariaLabel="Nominal transaksi"
                    className="w-full min-w-0 rounded-xl border border-slate-200 px-3.5 sm:px-4 py-3 text-lg font-bold font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleMultiplyThousand}
                  className="px-3.5 sm:px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-mono font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  +000
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {PRESET_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountStr(String(val))}
                    className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-mono tabular-nums text-slate-700"
                  >
                    {formatCurrency(val, currency)}
                  </button>
                ))}
              </div>
            </div>

            {/* Date, Time & Detected Week / Monthly Override */}
            <div>
              <div
                className={`grid gap-3 ${
                  isMobileLayout ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tanggal Transaksi
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Jam Transaksi
                  </label>
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-500">
                  Otomatis masuk ke:{' '}
                  <strong className="text-slate-800">
                    {resolvedWeek === 'Monthly' ? 'Bulanan' : resolvedWeek}
                  </strong>
                </p>
                <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPeriodMode('auto')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      periodMode === 'auto'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {detectedWeek}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodMode('Monthly')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      periodMode === 'Monthly'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Bulanan
                  </button>
                </div>
              </div>
            </div>

            {/* Category + Saving Shortcut + Subcategory */}
            <div
              className={`grid gap-4 ${
                isMobileLayout ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Kategori Utama
                  </label>
                  <button
                    type="button"
                    onClick={handleShortcutSaving}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800"
                  >
                    <PiggyBank className="w-3 h-3" />
                    Pilih Saving
                  </button>
                </div>
                <select
                  value={selectedCategory?.id || ''}
                  onChange={(e) => {
                    const nextCat = availableCategories.find(
                      (c) => c.id === e.target.value
                    );
                    setCategoryId(e.target.value);
                    setSubcategoryId(nextCat?.subcategories[0]?.id || '');
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {availableCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Sub-Kategori
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAddSub((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                  >
                    <Plus className="w-3 h-3" />
                    Tambah Baru
                  </button>
                </div>
                <select
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="">-- Umum / Tanpa Sub-Kategori --</option>
                  {(selectedCategory?.subcategories || []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>

                {showAddSub && (
                  <div className="mt-2 flex gap-1.5">
                    <input
                      type="text"
                      value={newSubName}
                      onChange={(e) => setNewSubName(e.target.value)}
                      placeholder="Nama sub-kategori baru..."
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddInlineSub}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddSub(false)}
                      className="px-2 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Notes / Merchant (Optional) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catatan / Nama Merchant{' '}
                <span className="font-normal text-slate-400">(Opsional)</span>
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Opsional — Contoh: Kopi Susu Fore Coffee, Belanja Bulanan..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            {/* Actions */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              {editingTransaction ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onCancelEdit}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium"
                  >
                    Batal Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTransaction(editingTransaction)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold"
                  >
                    <Trash2 className="w-4 h-4" />
                    Hapus
                  </button>
                </div>
              ) : (
                <div />
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                {!editingTransaction && (
                  <button
                    type="button"
                    onClick={() => handleSubmitSingle(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0A3D91] text-sm font-semibold transition-colors"
                  >
                    <Landmark className="w-4 h-4" />
                    Mybca
                  </button>
                )}
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
                >
                  {editingTransaction ? 'Simpan Perubahan' : 'Add'}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : (
        /* Multiple Batch Transaction Mode */
        <form
          onSubmit={handleSaveMultiple}
          className="rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Layers className="w-4 h-4 shrink-0" />
              <span>Input Banyak Transaksi ({batchRows.length} baris)</span>
            </div>
            <button
              type="button"
              onClick={() => setBatchRows([...batchRows, createEmptyRow()])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Baris
            </button>
          </div>

          <div className="space-y-2.5">
            {!isMobileLayout && (
              <div className="hidden lg:grid lg:grid-cols-[32px_132px_98px_88px_124px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)_36px] gap-2 px-3 text-[11px] font-semibold text-slate-500">
                <span>#</span>
                <span>Tanggal</span>
                <span>Jam</span>
                <span>Tipe</span>
                <span>Nominal</span>
                <span>Kategori</span>
                <span>Sub-Kategori</span>
                <span>Catatan</span>
                <span className="sr-only">Aksi</span>
              </div>
            )}
            {batchRows.map((row, idx) => {
              const rowCats = categories;
              const activeCat =
                rowCats.find((c) => c.id === row.categoryId) || rowCats[0];

              return (
                <div
                  key={row.id}
                  className={`grid gap-2 items-center p-3 rounded-xl bg-slate-50 border border-slate-100 ${
                    isMobileLayout
                      ? 'grid-cols-1'
                      : 'grid-cols-1 lg:grid-cols-[32px_132px_98px_88px_124px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)_36px]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold text-slate-500">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      disabled={batchRows.length <= 1}
                      onClick={() =>
                        setBatchRows((prev) =>
                          prev.filter((r) => r.id !== row.id)
                        )
                      }
                      aria-label="Hapus baris"
                      className={`${
                        isMobileLayout ? 'inline-flex' : 'inline-flex lg:hidden'
                      } p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <input
                    type="date"
                    aria-label={`Tanggal baris ${idx + 1}`}
                    value={row.date}
                    onChange={(e) =>
                      setBatchRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, date: e.target.value } : r
                        )
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-mono"
                  />

                  <input
                    type="time"
                    aria-label={`Jam baris ${idx + 1}`}
                    value={row.time}
                    onChange={(e) =>
                      setBatchRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, time: e.target.value } : r
                        )
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-mono"
                  />

                  <select
                    aria-label={`Tipe baris ${idx + 1}`}
                    value={row.type}
                    onChange={(e) => {
                      const nextType = e.target.value as TransactionType;
                      setBatchRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id
                            ? {
                                ...r,
                                type: nextType,
                              }
                            : r
                        )
                      );
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"
                  >
                    <option value="expense">Keluar</option>
                    <option value="income">Masuk</option>
                  </select>

                  <ThousandInput
                    placeholder="Nominal"
                    ariaLabel={`Nominal baris ${idx + 1}`}
                    value={row.amount}
                    onValueChange={(raw) =>
                      setBatchRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, amount: raw } : r
                        )
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-mono tabular-nums"
                  />

                  <select
                    aria-label={`Kategori baris ${idx + 1}`}
                    value={activeCat?.id || ''}
                    onChange={(e) => {
                      const nextCat = rowCats.find(
                        (c) => c.id === e.target.value
                      );
                      setBatchRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id
                            ? {
                                ...r,
                                categoryId: e.target.value,
                                subcategoryId:
                                  nextCat?.subcategories[0]?.id || '',
                              }
                            : r
                        )
                      );
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"
                  >
                    {rowCats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`Sub-Kategori baris ${idx + 1}`}
                    value={
                      activeCat?.subcategories.some(
                        (s) => s.id === row.subcategoryId
                      )
                        ? row.subcategoryId
                        : ''
                    }
                    onChange={(e) =>
                      setBatchRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id
                            ? { ...r, subcategoryId: e.target.value }
                            : r
                        )
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"
                  >
                    <option value="">-- Tanpa Sub-Kategori --</option>
                    {(activeCat?.subcategories || []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    aria-label={`Catatan baris ${idx + 1}`}
                    placeholder="Catatan / Merchant (opsional)"
                    value={row.notes}
                    onChange={(e) =>
                      setBatchRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, notes: e.target.value } : r
                        )
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                  />

                  <div
                    className={`${
                      isMobileLayout ? 'hidden' : 'hidden lg:flex justify-end'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={batchRows.length <= 1}
                      onClick={() =>
                        setBatchRows((prev) =>
                          prev.filter((r) => r.id !== row.id)
                        )
                      }
                      aria-label="Hapus baris"
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
            >
              Simpan Semua Transaksi Valid
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
