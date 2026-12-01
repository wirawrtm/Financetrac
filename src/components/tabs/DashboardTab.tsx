import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  Category,
  CustomCalendarPeriod,
  DriveImageItem,
  HistoryAmountIconsConfig,
  TabKey,
  Transaction,
  WeekKey,
  WeeklyBudgets,
  WeeklyDateRanges,
} from '../../types/finance';
import {
  detectWeekFromDate,
  formatCurrency,
  formatDateID,
  formatMonthYearID,
  formatNumberID,
  formatShortDateTime,
} from '../../utils/formatters';
import {
  DEFAULT_HISTORY_AMOUNT_ICONS,
  isProtectedSavingTransaction,
  isSavingCategoryTransaction,
} from '../../db/dummyDb';
import { CategoryIcon } from '../CategoryIcon';
import { LeatherWalletCard } from '../LeatherWalletCard';
import {
  AmountDirectionIcon,
  CustomAmountIconsModal,
} from '../AmountDirectionIcon';

interface DashboardTabProps {
  transactions: Transaction[];
  categories: Category[];
  weeklyBudgets: WeeklyBudgets;
  weeklyDateRanges: WeeklyDateRanges;
  customCalendarPeriod?: CustomCalendarPeriod;
  historyAmountIcons?: HistoryAmountIconsConfig;
  currency?: 'IDR' | 'USD';
  gallery: DriveImageItem[];
  isMobileLayout: boolean;
  onNavigateTab: (tab: TabKey) => void;
  onOpenMyBca: () => void;
  onUpdateHistoryAmountIcons?: (config: HistoryAmountIconsConfig) => void;
  onEditTransaction: (trx: Transaction) => void;
  onDeleteTransaction: (trx: Transaction) => void;
  onAddQuickNote: (text: string) => void;
}

function enumerateIsoDates(
  startIso: string,
  endIso: string,
  maxDays = 45
): string[] {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(startIso) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(endIso)
  ) {
    return [];
  }
  const start = new Date(`${startIso}T00:00:00Z`);
  const end = new Date(`${endIso}T00:00:00Z`);
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    start > end
  ) {
    return [];
  }
  const dates: string[] = [];
  const cursor = new Date(start.getTime());
  while (cursor <= end && dates.length < maxDays) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

function getCurrentRunningWeek(ranges: WeeklyDateRanges): WeekKey {
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
  const detected = detectWeekFromDate(todayIso, ranges);
  return detected === 'Monthly' ? 'Week 1' : detected;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  transactions,
  categories,
  weeklyBudgets,
  weeklyDateRanges,
  customCalendarPeriod,
  historyAmountIcons = DEFAULT_HISTORY_AMOUNT_ICONS,
  currency = 'IDR',
  gallery,
  isMobileLayout,
  onNavigateTab,
  onOpenMyBca,
  onUpdateHistoryAmountIcons,
  onEditTransaction,
  onDeleteTransaction,
  onAddQuickNote,
}) => {
  const hasUserPickedWeekRef = useRef(false);
  const [quickNoteDraft, setQuickNoteDraft] = useState('');
  const [selectedBudgetWeek, setSelectedBudgetWeek] = useState<WeekKey>(() =>
    getCurrentRunningWeek(weeklyDateRanges)
  );

  useEffect(() => {
    if (!hasUserPickedWeekRef.current) {
      setSelectedBudgetWeek(getCurrentRunningWeek(weeklyDateRanges));
    }
  }, [weeklyDateRanges]);

  const handleSelectBudgetWeek = (
    updater: WeekKey | ((prev: WeekKey) => WeekKey)
  ) => {
    hasUserPickedWeekRef.current = true;
    setSelectedBudgetWeek(updater);
  };

  const [hoveredChartIdx, setHoveredChartIdx] = useState<number | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<
    Record<string, boolean>
  >({});
  const [showIconModal, setShowIconModal] = useState(false);
  const [statusCategoryFilter, setStatusCategoryFilter] = useState<string>('ALL');
  const [focusedIconSide, setFocusedIconSide] = useState<
    'income' | 'expense' | null
  >(null);

  const openIconModal = (focusSide: 'income' | 'expense' | null = null) => {
    if (!onUpdateHistoryAmountIcons) return;
    setFocusedIconSide(focusSide);
    setShowIconModal(true);
  };

  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let allExpense = 0;
    let savingOut = 0;
    let savingIn = 0;

    for (const t of transactions) {
      if (isSavingCategoryTransaction(t)) {
        if (isProtectedSavingTransaction(t)) {
          if (t.type === 'income') savingIn += t.amount;
          else savingOut += t.amount;
        }
        continue;
      }

      if (t.type === 'income') {
        totalIncome += t.amount;
      } else {
        allExpense += t.amount;
        totalExpense += t.amount;
      }
    }

    const currentBalance = totalIncome - allExpense;
    const totalSaving = savingOut - savingIn;

    return {
      currentBalance,
      totalIncome,
      totalExpense,
      totalSaving,
      savingOut,
      savingIn,
    };
  }, [transactions]);

  const isCustomPeriodActive = Boolean(
    customCalendarPeriod?.isActive &&
      customCalendarPeriod.startDate &&
      customCalendarPeriod.endDate
  );

  const periodTransactions = useMemo(() => {
    if (!isCustomPeriodActive || !customCalendarPeriod) return transactions;
    return transactions.filter(
      (t) =>
        t.date >= customCalendarPeriod.startDate &&
        t.date <= customCalendarPeriod.endDate
    );
  }, [transactions, isCustomPeriodActive, customCalendarPeriod]);

  // Weekly stats (Week 1-4) following active custom period & selected category filter
  const weeklyStats = useMemo(() => {
    const keys: ('Week 1' | 'Week 2' | 'Week 3' | 'Week 4')[] = [
      'Week 1',
      'Week 2',
      'Week 3',
      'Week 4',
    ];
    return keys.map((week) => {
      let income = 0;
      let expense = 0;
      for (const t of periodTransactions) {
        if (t.week !== week) continue;
        if (isSavingCategoryTransaction(t)) continue;
        if (statusCategoryFilter !== 'ALL') {
          const matchId = t.categoryId === statusCategoryFilter;
          const matchName =
            t.categoryName.trim().toLowerCase() ===
            statusCategoryFilter.trim().toLowerCase();
          if (!matchId && !matchName) continue;
        }
        if (t.type === 'income') {
          income += t.amount;
        } else {
          expense += t.amount;
        }
      }
      const budget = weeklyBudgets[week] || 0;
      const pct = budget > 0 ? Math.min(100, Math.round((expense / budget) * 100)) : 0;
      const rawPct = budget > 0 ? Math.round((expense / budget) * 100) : 0;
      const remaining = budget - expense;
      return {
        week,
        income,
        expense,
        budget,
        pct,
        rawPct,
        remaining,
        overBudget: budget > 0 && expense > budget,
        range: weeklyDateRanges[week],
      };
    });
  }, [
    periodTransactions,
    weeklyBudgets,
    weeklyDateRanges,
    statusCategoryFilter,
  ]);

  // Selected week budget breakdown by category & subcategory
  const selectedBudgetBreakdown = useMemo(() => {
    const filtered = periodTransactions.filter((t) => {
      if (t.type !== 'expense') return false;
      if (isSavingCategoryTransaction(t)) return false;
      if (selectedBudgetWeek !== 'Monthly' && t.week !== selectedBudgetWeek) {
        return false;
      }
      if (statusCategoryFilter !== 'ALL') {
        const matchId = t.categoryId === statusCategoryFilter;
        const matchName =
          t.categoryName.trim().toLowerCase() ===
          statusCategoryFilter.trim().toLowerCase();
        if (!matchId && !matchName) return false;
      }
      return true;
    });

    const totalSpent = filtered.reduce((acc, t) => acc + t.amount, 0);
    const limit =
      selectedBudgetWeek === 'Monthly'
        ? weeklyBudgets.Monthly ||
          (weeklyBudgets['Week 1'] || 0) +
            (weeklyBudgets['Week 2'] || 0) +
            (weeklyBudgets['Week 3'] || 0) +
            (weeklyBudgets['Week 4'] || 0)
        : weeklyBudgets[selectedBudgetWeek] || 0;

    type SubBreakdownEntry = {
      name: string;
      total: number;
      count: number;
      weekTotals: Record<'Week 1' | 'Week 2' | 'Week 3' | 'Week 4', number>;
    };

    const catMap = new Map<
      string,
      {
        categoryId: string;
        categoryName: string;
        total: number;
        color: string;
        subs: Map<string, SubBreakdownEntry>;
        weekTotals: Record<'Week 1' | 'Week 2' | 'Week 3' | 'Week 4', number>;
      }
    >();

    for (const t of filtered) {
      const cat = categories.find((c) => c.id === t.categoryId);
      const entry = catMap.get(t.categoryId) || {
        categoryId: t.categoryId,
        categoryName: cat?.name || t.categoryName,
        total: 0,
        color: cat?.color || '#64748B',
        subs: new Map<string, SubBreakdownEntry>(),
        weekTotals: {
          'Week 1': 0,
          'Week 2': 0,
          'Week 3': 0,
          'Week 4': 0,
        },
      };
      entry.total += t.amount;
      const isValidWeek =
        t.week === 'Week 1' ||
        t.week === 'Week 2' ||
        t.week === 'Week 3' ||
        t.week === 'Week 4';
      if (isValidWeek) {
        entry.weekTotals[t.week as 'Week 1' | 'Week 2' | 'Week 3' | 'Week 4'] +=
          t.amount;
      }

      const subLabel = t.subcategoryName || 'Umum';
      const subEntry = entry.subs.get(subLabel) || {
        name: subLabel,
        total: 0,
        count: 0,
        weekTotals: {
          'Week 1': 0,
          'Week 2': 0,
          'Week 3': 0,
          'Week 4': 0,
        },
      };
      subEntry.total += t.amount;
      subEntry.count += 1;
      if (isValidWeek) {
        subEntry.weekTotals[
          t.week as 'Week 1' | 'Week 2' | 'Week 3' | 'Week 4'
        ] += t.amount;
      }
      entry.subs.set(subLabel, subEntry);
      catMap.set(t.categoryId, entry);
    }

    const breakdown = Array.from(catMap.values())
      .map((entry) => ({
        ...entry,
        subList: Array.from(entry.subs.values()).sort(
          (a, b) => b.total - a.total
        ),
      }))
      .sort((a, b) => b.total - a.total);

    const dailyMap = new Map<string, number>();
    for (const t of filtered) {
      dailyMap.set(t.date, (dailyMap.get(t.date) || 0) + t.amount);
    }
    const rawRange =
      selectedBudgetWeek === 'Monthly' &&
      isCustomPeriodActive &&
      customCalendarPeriod
        ? {
            startDate: customCalendarPeriod.startDate,
            endDate: customCalendarPeriod.endDate,
          }
        : weeklyDateRanges[selectedBudgetWeek];
    let rangeDates = rawRange
      ? enumerateIsoDates(rawRange.startDate, rawRange.endDate, 45)
      : [];
    if (isCustomPeriodActive && customCalendarPeriod) {
      rangeDates = rangeDates.filter(
        (d) =>
          d >= customCalendarPeriod.startDate &&
          d <= customCalendarPeriod.endDate
      );
    }
    const allDateKeys = Array.from(
      new Set([...rangeDates, ...Array.from(dailyMap.keys())])
    ).sort((a, b) => a.localeCompare(b));

    const dailySeries = allDateKeys.map((dateStr) => {
      const [, , dd] = dateStr.split('-');
      return {
        date: dateStr,
        shortLabel: dd,
        amount: dailyMap.get(dateStr) || 0,
      };
    });

    return {
      totalSpent,
      limit,
      remaining: limit - totalSpent,
      pct: limit > 0 ? Math.round((totalSpent / limit) * 100) : 0,
      breakdown,
      dailySeries,
    };
  }, [
    periodTransactions,
    selectedBudgetWeek,
    weeklyBudgets,
    weeklyDateRanges,
    categories,
    statusCategoryFilter,
    isCustomPeriodActive,
    customCalendarPeriod,
  ]);

  // Grouped recent transactions (latest 3)
  const groupedRecent = useMemo(() => {
    const sorted = [...transactions]
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt - a.createdAt;
      })
      .slice(0, 3);

    const groups: { monthKey: string; label: string; items: Transaction[] }[] =
      [];
    for (const trx of sorted) {
      const monthKey = trx.date.slice(0, 7);
      let grp = groups.find((g) => g.monthKey === monthKey);
      if (!grp) {
        grp = {
          monthKey,
          label: formatMonthYearID(monthKey),
          items: [],
        };
        groups.push(grp);
      }
      grp.items.push(trx);
    }
    return groups;
  }, [transactions]);

  const activeRunningWeek = useMemo(() => {
    if (selectedBudgetWeek !== 'Monthly') return selectedBudgetWeek;
    return getCurrentRunningWeek(weeklyDateRanges);
  }, [selectedBudgetWeek, weeklyDateRanges]);

  const activeRunningStat = useMemo(
    () =>
      weeklyStats.find((w) => w.week === activeRunningWeek) || weeklyStats[0],
    [weeklyStats, activeRunningWeek]
  );

  const walletCardMetrics = useMemo(() => {
    const isCustomActive = Boolean(
      customCalendarPeriod?.isActive &&
        customCalendarPeriod.startDate &&
        customCalendarPeriod.endDate
    );

    let totalIncome = 0;
    let totalExpense = 0;
    let savingOut = 0;
    let savingIn = 0;
    let weeklyExpense = 0;

    for (const t of transactions) {
      if (isCustomActive && customCalendarPeriod) {
        if (
          t.date < customCalendarPeriod.startDate ||
          t.date > customCalendarPeriod.endDate
        ) {
          continue;
        }
      }

      if (isSavingCategoryTransaction(t)) {
        if (isProtectedSavingTransaction(t)) {
          if (t.type === 'income') savingIn += t.amount;
          else savingOut += t.amount;
        }
        continue;
      }

      if (t.type === 'income') {
        totalIncome += t.amount;
      } else {
        totalExpense += t.amount;
        if (t.week === activeRunningWeek) {
          weeklyExpense += t.amount;
        }
      }
    }

    const weeklyBudget = weeklyBudgets[activeRunningWeek] || 0;
    const totalMonthlyPlusWeeklyBudget =
      (weeklyBudgets['Week 1'] || 0) +
      (weeklyBudgets['Week 2'] || 0) +
      (weeklyBudgets['Week 3'] || 0) +
      (weeklyBudgets['Week 4'] || 0) +
      (weeklyBudgets.Monthly || 0);

    const monthlySaving = savingOut - savingIn;

    return {
      balance: totalIncome - totalExpense,
      monthlyBudget: totalMonthlyPlusWeeklyBudget,
      monthlySpending: totalExpense,
      monthlyRemaining:
        totalMonthlyPlusWeeklyBudget - totalExpense - monthlySaving,
      monthlySaving,
      weeklyBudget,
      weeklySpending: weeklyExpense,
      weeklyRemaining: weeklyBudget - weeklyExpense,
    };
  }, [transactions, customCalendarPeriod, activeRunningWeek, weeklyBudgets]);

  const walletCardSection = (
    <div>
      <LeatherWalletCard
        balance={walletCardMetrics.balance}
        monthlyBudget={walletCardMetrics.monthlyBudget}
        monthlySpending={walletCardMetrics.monthlySpending}
        monthlyRemaining={walletCardMetrics.monthlyRemaining}
        monthlySaving={walletCardMetrics.monthlySaving}
        runningWeekLabel={activeRunningWeek}
        budget={walletCardMetrics.weeklyBudget}
        remaining={walletCardMetrics.weeklyRemaining}
        spending={walletCardMetrics.weeklySpending}
        customPeriod={customCalendarPeriod}
        currency={currency}
      />
    </div>
  );

  const handleSubmitQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickNoteDraft.trim();
    if (!cleaned) return;
    onAddQuickNote(cleaned);
    setQuickNoteDraft('');
  };

  const recentTransactionsSection = (
    <div>
      <form
        onSubmit={handleSubmitQuickNote}
        className="mb-4 rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-2.5 sm:p-3 flex items-center gap-2"
      >
        <input
          type="text"
          value={quickNoteDraft}
          onChange={(e) => setQuickNoteDraft(e.target.value)}
          maxLength={300}
          placeholder="Ketik catatan... (misal: 15rb sayur)"
          aria-label="Ketik catatan pengeluaran cepat"
          autoComplete="off"
          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 focus:outline-none text-sm text-slate-900 placeholder:text-slate-400 transition-colors"
        />
        <button
          type="submit"
          disabled={!quickNoteDraft.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah
        </button>
      </form>

      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-bold text-slate-900">
          Transaksi Terbaru
        </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('history')}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
            >
              Lihat Semua
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {groupedRecent.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-8 text-center">
              <Wallet className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="mt-3 text-sm font-semibold text-slate-800">
                Belum ada transaksi tercatat
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Mulai catat pengeluaran atau pemasukan pertama Anda.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('input')}
                className="mt-4 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                Tambah Transaksi
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedRecent.map((grp) => (
                <div key={grp.monthKey}>
                  <p className="text-xs font-semibold text-slate-400 mb-2">
                    {grp.label}
                  </p>
                  <div className="ml-[26px] sm:ml-7 rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] divide-y divide-slate-100 overflow-visible">
                    {grp.items.map((trx) => {
                      const cat =
                        categories.find((c) => c.id === trx.categoryId) ||
                        categories.find(
                          (c) =>
                            c.name.trim().toLowerCase() ===
                            trx.categoryName.trim().toLowerCase()
                        );
                      return (
                        <div
                          key={trx.id}
                          className="group flex items-stretch justify-between gap-2.5 sm:gap-3 pr-3.5 sm:pr-4 pl-0 py-0 overflow-visible first:rounded-t-2xl last:rounded-b-2xl hover:bg-slate-50/70 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => onEditTransaction(trx)}
                            className="flex items-stretch gap-2.5 sm:gap-3 min-w-0 flex-1 text-left"
                          >
                            <CategoryIcon
                              category={cat}
                              gallery={gallery}
                              size="md"
                              variant="card-bleed"
                              bleedOffsetClass="-ml-[26px] sm:-ml-7"
                            />
                            <div className="min-w-0 flex-1 py-3 sm:py-3.5 flex flex-col justify-center">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {trx.notes}
                              </p>
                              <p className="text-xs text-slate-400 truncate mt-0.5 tabular-nums">
                                {formatShortDateTime(trx.date, trx.createdAt)} ·{' '}
                                {trx.channel}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 py-3 sm:py-3.5">
                            <div className="text-right min-w-0">
                              <p
                                className={`inline-flex items-center justify-end gap-1 text-sm font-semibold tabular-nums whitespace-nowrap ${
                                  trx.type === 'expense'
                                    ? 'text-[#D9463E]'
                                    : 'text-slate-900'
                                }`}
                              >
                                {trx.type === 'expense' ? (
                                  <button
                                    type="button"
                                    onClick={() => openIconModal('expense')}
                                    title="Klik untuk ganti ikon pengeluaran"
                                    aria-label="Ganti ikon pengeluaran"
                                    className="inline-flex items-center justify-center rounded hover:bg-rose-50 p-0.5 -m-0.5 transition-transform hover:scale-110 cursor-pointer shrink-0"
                                  >
                                    <AmountDirectionIcon
                                      entry={historyAmountIcons.expense}
                                      gallery={gallery}
                                      className="w-3.5 h-3.5"
                                    />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openIconModal('income')}
                                    title="Klik untuk ganti ikon pemasukan"
                                    aria-label="Ganti ikon pemasukan"
                                    className="inline-flex items-center justify-center rounded hover:bg-slate-100 p-0.5 -m-0.5 transition-transform hover:scale-110 cursor-pointer shrink-0"
                                  >
                                    <AmountDirectionIcon
                                      entry={historyAmountIcons.income}
                                      gallery={gallery}
                                      className="w-3.5 h-3.5"
                                    />
                                  </button>
                                )}
                                <span>
                                  {formatCurrency(trx.amount, currency)}
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-400 truncate max-w-[100px] sm:max-w-[130px] ml-auto">
                                {trx.categoryName}
                                {trx.subcategoryName
                                  ? ` / ${trx.subcategoryName}`
                                  : ''}
                              </p>
                            </div>

                            <div className="flex items-center gap-0.5 sm:gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => onEditTransaction(trx)}
                                aria-label="Edit transaksi"
                                title="Edit transaksi"
                                className={`${
                                  isMobileLayout ? 'hidden' : 'hidden sm:inline-flex'
                                } p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteTransaction(trx)}
                                aria-label="Hapus transaksi"
                                title="Hapus transaksi"
                                className="p-2 sm:p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
    </div>
  );

  const buildWeeklyCoxcombData = (
    entries: {
      week: 'Week 1' | 'Week 2' | 'Week 3' | 'Week 4';
      pct: number;
      amount: number;
      budget?: number;
    }[],
    uid: string
  ) => {
    const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_');
    const gradId = `coxcombIceGrad_${safeUid}`;
    const shadowId = `coxcombShadow_${safeUid}`;
    const slotStyles = [
      {
        startDeg: -90,
        endDeg: 135,
        minR: 88,
        maxR: 110,
        fill: `url(#${gradId})`,
        solidColor: '#DCE8EC',
        textClass: 'fill-slate-900',
        fontSize: 25,
        labelRadiusRatio: 0.44,
        labelAngleDeg: 0,
        hasShadow: true,
        dotBorder: 'border-slate-300',
      },
      {
        startDeg: 180,
        endDeg: 270,
        minR: 72,
        maxR: 92,
        fill: '#E71D46',
        solidColor: '#E71D46',
        textClass: 'fill-white',
        fontSize: 17,
        labelRadiusRatio: 0.56,
        labelAngleDeg: 225,
        hasShadow: false,
        dotBorder: 'border-transparent',
      },
      {
        startDeg: 157,
        endDeg: 180,
        minR: 64,
        maxR: 80,
        fill: '#37B198',
        solidColor: '#37B198',
        textClass: 'fill-white',
        fontSize: 12,
        labelRadiusRatio: 0.68,
        labelAngleDeg: 168.5,
        hasShadow: false,
        dotBorder: 'border-transparent',
      },
      {
        startDeg: 135,
        endDeg: 157,
        minR: 58,
        maxR: 74,
        fill: '#2A373E',
        solidColor: '#2A373E',
        textClass: 'fill-white',
        fontSize: 12,
        labelRadiusRatio: 0.68,
        labelAngleDeg: 146,
        hasShadow: false,
        dotBorder: 'border-transparent',
      },
    ] as const;

    const rankedWeeks = [...entries].sort((a, b) => {
      if (b.pct !== a.pct) return b.pct - a.pct;
      return b.amount - a.amount;
    });
    const maxPct = Math.max(100, ...entries.map((item) => item.pct));

    const cx = 132;
    const cy = 122;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const polar = (r: number, deg: number) => ({
      x: cx + r * Math.cos(toRad(deg)),
      y: cy + r * Math.sin(toRad(deg)),
    });

    const slices = rankedWeeks.map((stat, rankIdx) => {
      const style = slotStyles[rankIdx] || slotStyles[3];
      const ratio = Math.min(1, Math.max(0, stat.pct / maxPct));
      const radius = style.minR + ratio * (style.maxR - style.minR);
      const pStart = polar(radius, style.startDeg);
      const pEnd = polar(radius, style.endDeg);
      const largeArc = style.endDeg - style.startDeg > 180 ? 1 : 0;
      const d = [
        `M ${cx} ${cy}`,
        `L ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)}`,
        `A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${largeArc} 1 ${pEnd.x.toFixed(2)} ${pEnd.y.toFixed(2)}`,
        'Z',
      ].join(' ');
      const labelPos = polar(
        radius * style.labelRadiusRatio,
        style.labelAngleDeg
      );

      return {
        stat,
        style,
        radius,
        d,
        labelPos,
      };
    });

    const colorByWeek = new Map(slices.map((s) => [s.stat.week, s.style]));
    return { slices, colorByWeek, gradId, shadowId };
  };

  const renderCoxcombSvg = (
    data: ReturnType<typeof buildWeeklyCoxcombData>,
    ariaLabel: string
  ) => (
    <svg
      viewBox="0 0 280 252"
      className="w-full h-auto overflow-visible select-none"
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <linearGradient id={data.gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E9F2F5" />
          <stop offset="100%" stopColor="#D3E3E9" />
        </linearGradient>
        <filter
          id={data.shadowId}
          x="-25%"
          y="-25%"
          width="150%"
          height="160%"
        >
          <feDropShadow
            dx="0"
            dy="8"
            stdDeviation="7"
            floodColor="#0F172A"
            floodOpacity="0.12"
          />
        </filter>
      </defs>

      {[...data.slices].reverse().map((slice) => {
        const isSelected = selectedBudgetWeek === slice.stat.week;
        const hasSelection = selectedBudgetWeek !== 'Monthly';
        const isDimmed = hasSelection && !isSelected;

        return (
          <g
            key={slice.stat.week}
            onClick={() =>
              handleSelectBudgetWeek((prev) =>
                prev === slice.stat.week ? 'Monthly' : slice.stat.week
              )
            }
            className="cursor-pointer transition-opacity duration-200"
            style={{
              opacity: isDimmed ? 0.45 : 1,
              filter: slice.style.hasShadow
                ? `url(#${data.shadowId})`
                : undefined,
            }}
          >
            <title>
              {slice.stat.budget !== undefined
                ? `${slice.stat.week}: ${formatNumberID(
                    slice.stat.pct
                  )}% (${formatCurrency(
                    slice.stat.amount,
                    currency
                  )} / ${formatCurrency(slice.stat.budget, currency)})`
                : `${slice.stat.week}: ${formatNumberID(
                    slice.stat.pct
                  )}% (${formatCurrency(slice.stat.amount, currency)})`}
            </title>
            <path
              d={slice.d}
              fill={slice.style.fill}
              stroke={isSelected ? '#0F172A' : '#FFFFFF'}
              strokeWidth={isSelected ? 2.5 : 1}
              strokeLinejoin="round"
            />
            <text
              x={slice.labelPos.x}
              y={slice.labelPos.y}
              textAnchor="middle"
              dominantBaseline="central"
              className={`${slice.style.textClass} font-extrabold tabular-nums pointer-events-none`}
              style={{ fontSize: `${slice.style.fontSize}px` }}
            >
              {slice.style.fontSize >= 20
                ? `${formatNumberID(slice.stat.pct)} %`
                : `${formatNumberID(slice.stat.pct)}%`}
            </text>
          </g>
        );
      })}
    </svg>
  );

  const budgetAndCategorySection = (
    <>
      {/* Budget Status Breakdown by Week/Monthly & Category/Subcategory */}
      <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4 sm:p-5 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Status Anggaran
                </h3>
                {isCustomPeriodActive && customCalendarPeriod && (
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {customCalendarPeriod.label
                      ? `${customCalendarPeriod.label} (${formatDateID(
                          customCalendarPeriod.startDate
                        )} – ${formatDateID(customCalendarPeriod.endDate)})`
                      : `${formatDateID(
                          customCalendarPeriod.startDate
                        )} – ${formatDateID(customCalendarPeriod.endDate)}`}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={statusCategoryFilter}
                  onChange={(e) => setStatusCategoryFilter(e.target.value)}
                  aria-label="Filter kategori status anggaran"
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="ALL">Semua Kategori</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onNavigateTab('budget')}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 whitespace-nowrap"
                >
                  Kelola
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
              {(
                ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Monthly'] as WeekKey[]
              ).map((wk) => (
                <button
                  key={wk}
                  type="button"
                  onClick={() => handleSelectBudgetWeek(wk)}
                  className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    selectedBudgetWeek === wk
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {wk === 'Monthly' ? 'Bulanan' : wk.replace('Week ', 'W')}
                </button>
              ))}
            </div>

            <div className="mt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="text-xs text-slate-500">
                  Terpakai ({formatNumberID(selectedBudgetBreakdown.pct)}%)
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-700">
                  {formatCurrency(
                    selectedBudgetBreakdown.totalSpent,
                    currency
                  )}{' '}
                  /{' '}
                  {formatCurrency(
                    selectedBudgetBreakdown.limit,
                    currency
                  )}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    selectedBudgetBreakdown.pct > 100
                      ? 'bg-red-600'
                      : selectedBudgetBreakdown.pct > 80
                      ? 'bg-amber-500'
                      : 'bg-slate-900'
                  }`}
                  style={{
                    width: `${Math.min(100, selectedBudgetBreakdown.pct)}%`,
                  }}
                />
              </div>
              <p
                className={`mt-1.5 text-xs tabular-nums ${
                  selectedBudgetBreakdown.remaining < 0
                    ? 'text-red-600 font-medium'
                    : 'text-slate-500'
                }`}
              >
                {selectedBudgetBreakdown.remaining >= 0
                  ? `Sisa anggaran: ${formatCurrency(
                      selectedBudgetBreakdown.remaining,
                      currency
                    )}`
                  : `Melebihi anggaran: ${formatCurrency(
                      Math.abs(selectedBudgetBreakdown.remaining),
                      currency
                    )}`}
              </p>
            </div>

            {/* Daily Spend Line Chart (follows selected week / Bulanan) */}
            <div className="mt-4 pt-4 border-t border-slate-100">
              {(() => {
                const series = selectedBudgetBreakdown.dailySeries;
                const activeIdx =
                  hoveredChartIdx !== null && hoveredChartIdx < series.length
                    ? hoveredChartIdx
                    : null;
                const activePoint =
                  activeIdx !== null ? series[activeIdx] : null;
                const peakAmount = Math.max(
                  0,
                  ...series.map((p) => p.amount)
                );
                const maxVal = peakAmount > 0 ? peakAmount : 1;

                const svgW = 360;
                const svgH = 166;
                const padLeft = 22;
                const padRight = 22;
                const padTop = 30;
                const padBottom = 24;
                const plotW = svgW - padLeft - padRight;
                const plotH = svgH - padTop - padBottom;

                const coords = series.map((pt, idx) => {
                  const x =
                    series.length <= 1
                      ? padLeft + plotW / 2
                      : padLeft + (idx / (series.length - 1)) * plotW;
                  const y =
                    padTop + plotH - (pt.amount / maxVal) * plotH;
                  return { ...pt, x, y };
                });

                const linePoints = coords
                  .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
                  .join(' ');
                const areaPath =
                  coords.length > 0
                    ? `M ${coords[0].x.toFixed(1)},${(padTop + plotH).toFixed(
                        1
                      )} ` +
                      coords
                        .map((c) => `L ${c.x.toFixed(1)},${c.y.toFixed(1)}`)
                        .join(' ') +
                      ` L ${coords[coords.length - 1].x.toFixed(1)},${(
                        padTop + plotH
                      ).toFixed(1)} Z`
                    : '';

                // Smart 2D collision-free label placement (highest priority: active point, then largest amounts)
                type PlacedLabel = {
                  idx: number;
                  text: string;
                  boxX: number;
                  boxY: number;
                  boxW: number;
                  boxH: number;
                  textX: number;
                  textY: number;
                  isActive: boolean;
                };

                const placedLabels: PlacedLabel[] = [];
                const candidateIndices: number[] = [];
                if (activeIdx !== null) {
                  candidateIndices.push(activeIdx);
                }
                const nonZeroByValue = coords
                  .map((pt, idx) => ({ idx, amount: pt.amount }))
                  .filter(
                    (item) => item.amount > 0 && item.idx !== activeIdx
                  )
                  .sort((a, b) => b.amount - a.amount);
                for (const item of nonZeroByValue) {
                  candidateIndices.push(item.idx);
                }

                const overlapsAny = (
                  x1: number,
                  y1: number,
                  w1: number,
                  h1: number
                ) =>
                  placedLabels.some((pl) => {
                    const padX = 4;
                    const padY = 3;
                    return !(
                      x1 + w1 + padX <= pl.boxX ||
                      pl.boxX + pl.boxW + padX <= x1 ||
                      y1 + h1 + padY <= pl.boxY ||
                      pl.boxY + pl.boxH + padY <= y1
                    );
                  });

                for (const idx of candidateIndices) {
                  const pt = coords[idx];
                  const isActive = idx === activeIdx;
                  const labelText = formatCurrency(pt.amount, currency, {
                    compact: true,
                  });
                  const charW = isActive ? 6.5 : 5.9;
                  const boxW = Math.max(30, Math.round(labelText.length * charW + 10));
                  const boxH = isActive ? 18 : 16;
                  const minX = 4;
                  const maxX = svgW - boxW - 4;
                  const boxX = Math.max(minX, Math.min(maxX, pt.x - boxW / 2));

                  // Try above point, slightly higher above point, then below point
                  const candidateYs = [
                    pt.y - boxH - 7,
                    pt.y - boxH - 22,
                    pt.y + 8,
                  ].filter(
                    (cy) => cy >= 2 && cy + boxH <= padTop + plotH - 2
                  );

                  let chosenY: number | null = null;
                  for (const cy of candidateYs) {
                    if (isActive || !overlapsAny(boxX, cy, boxW, boxH)) {
                      chosenY = cy;
                      break;
                    }
                  }
                  if (chosenY === null && isActive) {
                    chosenY = Math.max(2, pt.y - boxH - 7);
                  }
                  if (chosenY !== null) {
                    placedLabels.push({
                      idx,
                      text: labelText,
                      boxX,
                      boxY: chosenY,
                      boxW,
                      boxH,
                      textX: boxX + boxW / 2,
                      textY: chosenY + boxH / 2 + 0.5,
                      isActive,
                    });
                  }
                }

                // Draw active label last so it always sits cleanly on top
                placedLabels.sort((a, b) => Number(a.isActive) - Number(b.isActive));

                const xAxisStep =
                  coords.length > 16
                    ? Math.ceil(coords.length / 8)
                    : coords.length > 10
                    ? 2
                    : 1;

                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-700">
                        Tren Spend Harian ·{' '}
                        {selectedBudgetWeek === 'Monthly'
                          ? 'Bulanan'
                          : selectedBudgetWeek}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-600">
                        {activePoint
                          ? `${formatDateID(activePoint.date)}: ${formatCurrency(
                              activePoint.amount,
                              currency
                            )}`
                          : `Maks: ${formatCurrency(peakAmount, currency, {
                              compact: true,
                            })}`}
                      </span>
                    </div>

                    {coords.length === 0 ? (
                      <div className="h-24 rounded-xl bg-slate-50 flex items-center justify-center text-xs text-slate-400">
                        Belum ada data tanggal untuk periode ini.
                      </div>
                    ) : (
                      <div
                        className="rounded-xl bg-slate-50/70 border border-slate-100 px-2 py-2.5"
                        onMouseLeave={() => setHoveredChartIdx(null)}
                      >
                        <svg
                          viewBox={`0 0 ${svgW} ${svgH}`}
                          className="w-full h-40 sm:h-44 overflow-visible select-none"
                          role="img"
                          aria-label={`Grafik garis pengeluaran harian ${selectedBudgetWeek}`}
                        >
                          <defs>
                            <linearGradient
                              id="spendLineGrad"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#D9463E"
                                stopOpacity="0.22"
                              />
                              <stop
                                offset="100%"
                                stopColor="#D9463E"
                                stopOpacity="0.01"
                              />
                            </linearGradient>
                          </defs>

                          {/* Horizontal Gridlines */}
                          {[0, 0.5, 1].map((ratio) => {
                            const y = padTop + plotH - ratio * plotH;
                            return (
                              <line
                                key={ratio}
                                x1={padLeft}
                                y1={y}
                                x2={svgW - padRight}
                                y2={y}
                                stroke="#E2E8F0"
                                strokeWidth="1"
                                strokeDasharray={ratio === 0 ? undefined : '3 3'}
                              />
                            );
                          })}

                          {/* Area Fill */}
                          {areaPath && (
                            <path d={areaPath} fill="url(#spendLineGrad)" />
                          )}

                          {/* Line Path */}
                          {coords.length > 1 && (
                            <polyline
                              fill="none"
                              stroke="#D9463E"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={linePoints}
                            />
                          )}

                          {/* Active Vertical Hairline */}
                          {activeIdx !== null && coords[activeIdx] && (
                            <line
                              x1={coords[activeIdx].x}
                              y1={padTop}
                              x2={coords[activeIdx].x}
                              y2={padTop + plotH}
                              stroke="#94A3B8"
                              strokeWidth="1"
                              strokeDasharray="2 2"
                            />
                          )}

                          {/* Data Points + X-Axis Labels + Hit Targets */}
                          {coords.map((pt, idx) => {
                            const isActive = activeIdx === idx;
                            const showDot =
                              isActive ||
                              pt.amount > 0 ||
                              coords.length <= 10;
                            const showXAxisLabel =
                              isActive ||
                              idx === 0 ||
                              idx === coords.length - 1 ||
                              idx % xAxisStep === 0;

                            return (
                              <g key={pt.date}>
                                {showXAxisLabel && (
                                  <text
                                    x={pt.x}
                                    y={svgH - 5}
                                    textAnchor="middle"
                                    fontSize={9.5}
                                    className={`font-sans tabular-nums ${
                                      isActive
                                        ? 'fill-slate-900 font-bold'
                                        : 'fill-slate-500 font-medium'
                                    }`}
                                  >
                                    {pt.shortLabel}
                                  </text>
                                )}

                                {showDot && (
                                  <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={isActive ? 4.5 : pt.amount > 0 ? 3.2 : 2.2}
                                    fill={
                                      isActive
                                        ? '#0F172A'
                                        : pt.amount > 0
                                        ? '#D9463E'
                                        : '#CBD5E1'
                                    }
                                    stroke="#FFFFFF"
                                    strokeWidth={isActive ? 2 : 1.4}
                                  />
                                )}

                                {/* Invisible wider hover/tap column */}
                                <rect
                                  x={
                                    pt.x -
                                    Math.max(
                                      6,
                                      plotW / Math.max(coords.length * 2, 2)
                                    )
                                  }
                                  y={4}
                                  width={Math.max(
                                    12,
                                    plotW / Math.max(coords.length, 1)
                                  )}
                                  height={svgH - 8}
                                  fill="transparent"
                                  className="cursor-pointer"
                                  onMouseEnter={() => setHoveredChartIdx(idx)}
                                  onClick={() =>
                                    setHoveredChartIdx((prev) =>
                                      prev === idx ? null : idx
                                    )
                                  }
                                />
                              </g>
                            );
                          })}

                          {/* Topmost Value Labels Layer (high-contrast pill badges, non-overlapping) */}
                          <g className="pointer-events-none">
                            {placedLabels.map((lbl) => (
                              <g key={`val-${lbl.idx}`}>
                                <rect
                                  x={lbl.boxX}
                                  y={lbl.boxY}
                                  width={lbl.boxW}
                                  height={lbl.boxH}
                                  rx={4.5}
                                  fill={lbl.isActive ? '#0F172A' : '#FFFFFF'}
                                  stroke={lbl.isActive ? '#0F172A' : '#CBD5E1'}
                                  strokeWidth={lbl.isActive ? 1 : 0.85}
                                  fillOpacity={lbl.isActive ? 0.98 : 0.95}
                                />
                                <text
                                  x={lbl.textX}
                                  y={lbl.textY}
                                  textAnchor="middle"
                                  dominantBaseline="central"
                                  fontSize={lbl.isActive ? 10.5 : 9.8}
                                  className={`font-sans tabular-nums ${
                                    lbl.isActive
                                      ? 'fill-white font-bold'
                                      : 'fill-slate-800 font-semibold'
                                  }`}
                                >
                                  {lbl.text}
                                </text>
                              </g>
                            ))}
                          </g>
                        </svg>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Per-Week Spending Coxcomb Chart (Left) & W1-W4 Summary Cards (Right) */}
            {(() => {
              const coxData = buildWeeklyCoxcombData(
                weeklyStats.map((w) => ({
                  week: w.week as 'Week 1' | 'Week 2' | 'Week 3' | 'Week 4',
                  pct: w.rawPct,
                  amount: w.expense,
                  budget: w.budget,
                })),
                'status_anggaran'
              );
              const { colorByWeek } = coxData;
              return (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <div className="flex items-center gap-3 sm:gap-4">
                    {/* Left: Variable-Radius Coxcomb Pie Chart */}
                    <div className="w-[144px] sm:w-[192px] shrink-0 flex items-center justify-center">
                      {renderCoxcombSvg(
                        coxData,
                        'Diagram arus kas mingguan W1 sampai W4'
                      )}
                    </div>

                    {/* Right: W1-W4 Summary Grid */}
                    <div className="flex-1 min-w-0 grid grid-cols-2 gap-1.5 sm:gap-2">
                      {weeklyStats.map((w) => {
                        const isActiveWk = selectedBudgetWeek === w.week;
                        const weekStyle = colorByWeek.get(w.week);
                        return (
                          <button
                            key={w.week}
                            type="button"
                            onClick={() =>
                              handleSelectBudgetWeek((prev) =>
                                prev === w.week ? 'Monthly' : w.week
                              )
                            }
                            className={`min-w-0 text-left rounded-xl px-2 py-1.5 sm:px-2.5 sm:py-2 transition-colors ${
                              isActiveWk
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-50 hover:bg-slate-100 text-slate-900'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-semibold">
                              <span className="inline-flex items-center gap-1 min-w-0">
                                <span
                                  className={`w-2 h-2 rounded-full shrink-0 border ${
                                    isActiveWk
                                      ? 'border-white/50'
                                      : weekStyle?.dotBorder ||
                                        'border-transparent'
                                  }`}
                                  style={{
                                    backgroundColor:
                                      weekStyle?.solidColor || '#94A3B8',
                                  }}
                                />
                                <span
                                  className={
                                    isActiveWk
                                      ? 'text-slate-200'
                                      : 'text-slate-600'
                                  }
                                >
                                  {w.week.replace('Week ', 'W')}
                                </span>
                              </span>
                              <span
                                className={`font-mono tabular-nums shrink-0 ${
                                  w.overBudget
                                    ? isActiveWk
                                      ? 'text-rose-300'
                                      : 'text-[#D9463E]'
                                    : isActiveWk
                                    ? 'text-slate-300'
                                    : 'text-slate-400'
                                }`}
                              >
                                {formatNumberID(w.rawPct)}%
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] sm:text-xs font-mono font-bold tabular-nums truncate">
                              {formatCurrency(w.expense, currency, {
                                compact: true,
                              })}
                            </p>
                            <div
                              className={`mt-1 h-1.5 w-full rounded-full overflow-hidden ${
                                isActiveWk ? 'bg-white/20' : 'bg-slate-200'
                              }`}
                            >
                              <div
                                className={`h-full rounded-full transition-all ${
                                  w.overBudget
                                    ? 'bg-[#D9463E]'
                                    : isActiveWk
                                    ? 'bg-emerald-300'
                                    : 'bg-slate-900'
                                }`}
                                style={{ width: `${Math.min(100, w.rawPct)}%` }}
                              />
                            </div>
                            <p
                              className={`mt-1 text-[9.5px] sm:text-[10px] tabular-nums truncate ${
                                isActiveWk
                                  ? 'text-slate-300'
                                  : w.remaining < 0
                                  ? 'text-[#D9463E]'
                                  : 'text-slate-400'
                              }`}
                            >
                              / {formatCurrency(w.budget, currency, { compact: true })}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Separate Card: Rincian Kategori & Sub-Kategori */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4 sm:p-5 overflow-hidden space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Rincian Kategori &amp; Sub-Kategori
                </h3>
                <p className="text-[11px] text-slate-500">
                  Periode:{' '}
                  {selectedBudgetWeek === 'Monthly'
                    ? 'Bulanan'
                    : selectedBudgetWeek}
                </p>
              </div>
              {selectedBudgetBreakdown.breakdown.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const allOpen =
                      selectedBudgetBreakdown.breakdown.every(
                        (c) => expandedCategories[c.categoryId] ?? false
                      );
                    const next: Record<string, boolean> = {};
                    for (const c of selectedBudgetBreakdown.breakdown) {
                      next[c.categoryId] = !allOpen;
                    }
                    setExpandedCategories(next);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors shrink-0"
                >
                  {selectedBudgetBreakdown.breakdown.every(
                    (c) => expandedCategories[c.categoryId] ?? false
                  )
                    ? 'Tutup Semua'
                    : 'Buka Semua'}
                </button>
              )}
            </div>

            {selectedBudgetBreakdown.breakdown.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                Belum ada pengeluaran di periode {selectedBudgetWeek}.
              </p>
            ) : (
              <div className="space-y-3">
                {selectedBudgetBreakdown.breakdown.map((item) => {
                  const pctOfSpent =
                    selectedBudgetBreakdown.totalSpent > 0
                      ? Math.round(
                          (item.total / selectedBudgetBreakdown.totalSpent) * 100
                        )
                      : 0;
                  const maxCatWeekVal = Math.max(
                    1,
                    item.weekTotals['Week 1'],
                    item.weekTotals['Week 2'],
                    item.weekTotals['Week 3'],
                    item.weekTotals['Week 4']
                  );
                  const isExpanded =
                    expandedCategories[item.categoryId] ?? false;
                  const catObj =
                    categories.find((c) => c.id === item.categoryId) ||
                    categories.find(
                      (c) =>
                        c.name.trim().toLowerCase() ===
                        item.categoryName.trim().toLowerCase()
                    );

                  return (
                    <div
                      key={item.categoryId}
                      className="rounded-xl border border-slate-100 bg-slate-50/50 p-3 space-y-2.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCategories((prev) => ({
                            ...prev,
                            [item.categoryId]: !(
                              prev[item.categoryId] ?? false
                            ),
                          }))
                        }
                        aria-expanded={isExpanded}
                        className="w-full flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs rounded-lg py-0.5 hover:bg-white/70 transition-colors text-left"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <CategoryIcon
                            category={catObj}
                            gallery={gallery}
                            size="xs"
                          />
                          <span className="font-semibold text-slate-800 truncate">
                            {item.categoryName}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                            ({formatNumberID(item.subList.length)} sub)
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 shrink-0 ml-auto">
                          {formatCurrency(item.total, currency)} ·{' '}
                          {formatNumberID(pctOfSpent)}%
                        </span>
                      </button>

                      {/* Per-Week Coxcomb Chart (Left) & W1-W4 Breakdown (Right) for this Category */}
                      {(() => {
                        const catTotalAllWeeks =
                          item.weekTotals['Week 1'] +
                          item.weekTotals['Week 2'] +
                          item.weekTotals['Week 3'] +
                          item.weekTotals['Week 4'];
                        const catEntries = (
                          ['Week 1', 'Week 2', 'Week 3', 'Week 4'] as const
                        ).map((wk) => {
                          const val = item.weekTotals[wk];
                          const pct =
                            catTotalAllWeeks > 0
                              ? Math.round((val / catTotalAllWeeks) * 100)
                              : 0;
                          return { week: wk, pct, amount: val };
                        });
                        const catCoxData = buildWeeklyCoxcombData(
                          catEntries,
                          `cat_${item.categoryId}`
                        );

                        return (
                          <div className="flex items-center gap-3">
                            <div className="w-[120px] sm:w-[152px] shrink-0 flex items-center justify-center">
                              {renderCoxcombSvg(
                                catCoxData,
                                `Diagram mingguan kategori ${item.categoryName}`
                              )}
                            </div>

                            <div className="flex-1 min-w-0 grid grid-cols-2 gap-1.5 sm:gap-2">
                              {catEntries.map(({ week: wk, pct, amount: val }) => {
                                const isActiveWk = selectedBudgetWeek === wk;
                                const isDimmed =
                                  selectedBudgetWeek !== 'Monthly' &&
                                  !isActiveWk;
                                const weekStyle =
                                  catCoxData.colorByWeek.get(wk);
                                return (
                                  <button
                                    key={wk}
                                    type="button"
                                    onClick={() =>
                                      handleSelectBudgetWeek((prev) =>
                                        prev === wk ? 'Monthly' : wk
                                      )
                                    }
                                    className={`min-w-0 text-left rounded-xl px-2 py-1.5 transition-all ${
                                      isActiveWk
                                        ? 'bg-slate-900 text-white'
                                        : 'bg-white border border-slate-100 hover:bg-slate-50 text-slate-900'
                                    } ${isDimmed ? 'opacity-45' : ''}`}
                                  >
                                    <div className="flex items-center justify-between gap-1 text-[10px] font-semibold">
                                      <span className="inline-flex items-center gap-1 min-w-0">
                                        <span
                                          className={`w-2 h-2 rounded-full shrink-0 border ${
                                            isActiveWk
                                              ? 'border-white/50'
                                              : weekStyle?.dotBorder ||
                                                'border-transparent'
                                          }`}
                                          style={{
                                            backgroundColor:
                                              weekStyle?.solidColor ||
                                              '#94A3B8',
                                          }}
                                        />
                                        <span
                                          className={
                                            isActiveWk
                                              ? 'text-slate-200'
                                              : 'text-slate-600'
                                          }
                                        >
                                          {wk.replace('Week ', 'W')}
                                        </span>
                                      </span>
                                      <span
                                        className={`font-mono tabular-nums shrink-0 ${
                                          isActiveWk
                                            ? 'text-slate-300'
                                            : 'text-slate-400'
                                        }`}
                                      >
                                        {formatNumberID(pct)}%
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-[11px] font-mono font-bold tabular-nums truncate">
                                      {formatCurrency(val, currency, {
                                        compact: true,
                                      })}
                                    </p>
                                    <div
                                      className={`mt-1 h-1.5 w-full rounded-full overflow-hidden ${
                                        isActiveWk
                                          ? 'bg-white/20'
                                          : 'bg-slate-200/70'
                                      }`}
                                    >
                                      <div
                                        className="h-full rounded-full transition-all"
                                        style={{
                                          width: `${
                                            val > 0
                                              ? Math.max(
                                                  16,
                                                  Math.round(
                                                    (val / maxCatWeekVal) * 100
                                                  )
                                                )
                                              : 0
                                          }%`,
                                          backgroundColor: isActiveWk
                                            ? '#FFFFFF'
                                            : item.color,
                                        }}
                                      />
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Collapsible Sub-Category Detail List (separated into individual cards) */}
                      {isExpanded && item.subList.length > 0 && (
                        <div
                          className="pt-1.5 pl-2.5 border-l-2 space-y-2"
                          style={{ borderColor: `${item.color}45` }}
                        >
                          {item.subList.map((sub, subIdx) => {
                            const subPctOfCat =
                              item.total > 0
                                ? Math.round((sub.total / item.total) * 100)
                                : 0;
                            const maxSubWeekVal = Math.max(
                              1,
                              sub.weekTotals['Week 1'],
                              sub.weekTotals['Week 2'],
                              sub.weekTotals['Week 3'],
                              sub.weekTotals['Week 4']
                            );
                            const subTotalAllWeeks =
                              sub.weekTotals['Week 1'] +
                              sub.weekTotals['Week 2'] +
                              sub.weekTotals['Week 3'] +
                              sub.weekTotals['Week 4'];
                            const subEntries = (
                              ['Week 1', 'Week 2', 'Week 3', 'Week 4'] as const
                            ).map((wk) => {
                              const subWkVal = sub.weekTotals[wk];
                              const pct =
                                subTotalAllWeeks > 0
                                  ? Math.round(
                                      (subWkVal / subTotalAllWeeks) * 100
                                    )
                                  : 0;
                              return { week: wk, pct, amount: subWkVal };
                            });
                            const subCoxData = buildWeeklyCoxcombData(
                              subEntries,
                              `sub_${item.categoryId}_${subIdx}`
                            );

                            return (
                              <div
                                key={sub.name}
                                className="rounded-xl bg-white border border-slate-100 px-3 py-2.5 space-y-2 shadow-sm"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px]">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="font-semibold text-slate-700 truncate">
                                      {sub.name}
                                    </span>
                                    <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                                      ({formatNumberID(sub.count)} trx)
                                    </span>
                                  </div>
                                  <span className="font-mono tabular-nums text-slate-700 shrink-0 ml-auto">
                                    <strong className="font-semibold text-slate-900">
                                      {formatCurrency(
                                        sub.total,
                                        currency
                                      )}
                                    </strong>{' '}
                                    · {formatNumberID(subPctOfCat)}%
                                  </span>
                                </div>

                                {/* Per-Week Coxcomb Chart (Left) & W1-W4 Grid (Right) for Sub-Category */}
                                <div className="flex items-center gap-2.5 sm:gap-3">
                                  <div className="w-[106px] sm:w-[136px] shrink-0 flex items-center justify-center">
                                    {renderCoxcombSvg(
                                      subCoxData,
                                      `Diagram mingguan sub-kategori ${sub.name}`
                                    )}
                                  </div>

                                  <div className="flex-1 min-w-0 grid grid-cols-2 gap-1.5">
                                    {subEntries.map(
                                      ({ week: wk, pct, amount: subWkVal }) => {
                                        const isSubWkActive =
                                          selectedBudgetWeek === wk;
                                        const isSubWkDimmed =
                                          selectedBudgetWeek !== 'Monthly' &&
                                          !isSubWkActive;
                                        const subWeekStyle =
                                          subCoxData.colorByWeek.get(wk);
                                        return (
                                          <button
                                            key={wk}
                                            type="button"
                                            onClick={() =>
                                              handleSelectBudgetWeek((prev) =>
                                                prev === wk ? 'Monthly' : wk
                                              )
                                            }
                                            className={`min-w-0 text-left rounded-lg px-2 py-1.5 transition-all ${
                                              isSubWkActive
                                                ? 'bg-slate-900 text-white'
                                                : 'bg-slate-50 hover:bg-slate-100 text-slate-900'
                                            } ${
                                              isSubWkDimmed ? 'opacity-45' : ''
                                            }`}
                                          >
                                            <div className="flex items-center justify-between gap-1 text-[10px] font-semibold">
                                              <span className="inline-flex items-center gap-1 min-w-0">
                                                <span
                                                  className={`w-1.5 h-1.5 rounded-full shrink-0 border ${
                                                    isSubWkActive
                                                      ? 'border-white/50'
                                                      : subWeekStyle?.dotBorder ||
                                                        'border-transparent'
                                                  }`}
                                                  style={{
                                                    backgroundColor:
                                                      subWeekStyle?.solidColor ||
                                                      '#94A3B8',
                                                  }}
                                                />
                                                <span
                                                  className={
                                                    isSubWkActive
                                                      ? 'text-slate-200'
                                                      : 'text-slate-500'
                                                  }
                                                >
                                                  {wk.replace('Week ', 'W')}
                                                </span>
                                              </span>
                                              <span
                                                className={`font-mono tabular-nums shrink-0 ${
                                                  isSubWkActive
                                                    ? 'text-slate-300'
                                                    : 'text-slate-400'
                                                }`}
                                              >
                                                {formatNumberID(pct)}%
                                              </span>
                                            </div>
                                            <p
                                              className={`mt-0.5 text-[10.5px] font-mono tabular-nums truncate ${
                                                isSubWkActive
                                                  ? 'font-bold text-white'
                                                  : subWkVal > 0
                                                  ? 'font-semibold text-slate-700'
                                                  : 'text-slate-300'
                                              }`}
                                            >
                                              {formatCurrency(
                                                subWkVal,
                                                currency,
                                                { compact: true }
                                              )}
                                            </p>
                                            <div
                                              className={`mt-1 h-1 w-full rounded-full overflow-hidden ${
                                                isSubWkActive
                                                  ? 'bg-white/20'
                                                  : 'bg-slate-200/70'
                                              }`}
                                            >
                                              <div
                                                className="h-full rounded-full transition-all"
                                                style={{
                                                  width: `${
                                                    subWkVal > 0
                                                      ? Math.max(
                                                          14,
                                                          Math.round(
                                                            (subWkVal /
                                                              maxSubWeekVal) *
                                                              100
                                                          )
                                                        )
                                                      : 0
                                                  }%`,
                                                  backgroundColor: isSubWkActive
                                                    ? '#FFFFFF'
                                                    : item.color,
                                                  opacity: isSubWkActive
                                                    ? 1
                                                    : 0.8,
                                                }}
                                              />
                                            </div>
                                          </button>
                                        );
                                      }
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
    </>
  );

  const customIconsModal = onUpdateHistoryAmountIcons ? (
    <CustomAmountIconsModal
      open={showIconModal}
      initialIcons={historyAmountIcons}
      focusedSide={focusedIconSide}
      gallery={gallery}
      currency={currency}
      onClose={() => setShowIconModal(false)}
      onSave={onUpdateHistoryAmountIcons}
    />
  ) : null;

  if (isMobileLayout) {
    return (
      <div className="space-y-6">
        {walletCardSection}
        <div className="grid gap-6 grid-cols-1">
          {recentTransactionsSection}
          <div className="space-y-5">
            {budgetAndCategorySection}
          </div>
        </div>
        {customIconsModal}
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-6">
          {walletCardSection}
          {recentTransactionsSection}
        </div>
        <div className="lg:col-span-7 space-y-6">
          {budgetAndCategorySection}
        </div>
      </div>
      {customIconsModal}
    </>
  );
};
