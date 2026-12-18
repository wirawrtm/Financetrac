import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowDownRight,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Layers,
  PieChart,
  RotateCcw,
  Search,
  Wallet,
} from 'lucide-react';
import {
  Category,
  CustomCalendarPeriod,
  DriveImageItem,
  TabKey,
  Transaction,
  WeeklyDateRanges,
} from '../../types/finance';
import {
  formatCurrency,
  formatDateID,
  formatNumberID,
} from '../../utils/formatters';
import { isSavingCategoryTransaction } from '../../db/dummyDb';
import { CategoryIcon } from '../CategoryIcon';

interface CategoryAnalyticsTabProps {
  transactions: Transaction[];
  categories: Category[];
  weeklyDateRanges: WeeklyDateRanges;
  customCalendarPeriod?: CustomCalendarPeriod;
  currency?: 'IDR' | 'USD';
  gallery: DriveImageItem[];
  isMobileLayout: boolean;
  onNavigateTab: (tab: TabKey) => void;
  onEditTransaction: (trx: Transaction) => void;
}

type PeriodMode = 'ALL' | 'CUSTOM' | 'DATE_RANGE' | 'Week 1' | 'Week 2' | 'Week 3' | 'Week 4';
type AnalysisTypeMode = 'expense' | 'income' | 'all';
type SortMode = 'amount_desc' | 'count_desc' | 'name_asc';
type TrxSortMode = 'date_desc' | 'date_asc' | 'price_desc' | 'price_asc';
type RightChartMode = 'subcategories' | 'weekly';

interface SubcategoryStat {
  key: string;
  name: string;
  total: number;
  count: number;
  avg: number;
  maxTrx: number;
  pctOfCategory: number;
  pctOfGrandTotal: number;
  weekTotals: Record<'Week 1' | 'Week 2' | 'Week 3' | 'Week 4', number>;
  transactions: Transaction[];
}

interface CategoryStat {
  categoryId: string;
  categoryName: string;
  color: string;
  barColor: string;
  themeStyle: ThemeChartSlot;
  categoryObj?: Category;
  total: number;
  count: number;
  avg: number;
  pctOfGrandTotal: number;
  weekTotals: Record<'Week 1' | 'Week 2' | 'Week 3' | 'Week 4', number>;
  subcategories: SubcategoryStat[];
}

interface ThemeChartSlot {
  fill: string;
  solidColor: string;
  barColor: string;
  textClass: string;
  hasShadow: boolean;
  dotBorder: string;
  radius: number;
}

const WEEK_KEYS: ('Week 1' | 'Week 2' | 'Week 3' | 'Week 4')[] = [
  'Week 1',
  'Week 2',
  'Week 3',
  'Week 4',
];

const COXCOMB_ICE_GRAD_ID = 'analyticsCoxcombIceGrad';
const COXCOMB_SHADOW_ID = 'analyticsCoxcombShadow';

const THEME_CHART_SLOTS: ThemeChartSlot[] = [
  {
    fill: `url(#${COXCOMB_ICE_GRAD_ID})`,
    solidColor: '#DCE8EC',
    barColor: '#5B8694',
    textClass: 'fill-slate-900',
    hasShadow: true,
    dotBorder: 'border-slate-300',
    radius: 108,
  },
  {
    fill: '#E71D46',
    solidColor: '#E71D46',
    barColor: '#E71D46',
    textClass: 'fill-white',
    hasShadow: false,
    dotBorder: 'border-transparent',
    radius: 92,
  },
  {
    fill: '#37B198',
    solidColor: '#37B198',
    barColor: '#37B198',
    textClass: 'fill-white',
    hasShadow: false,
    dotBorder: 'border-transparent',
    radius: 82,
  },
  {
    fill: '#2A373E',
    solidColor: '#2A373E',
    barColor: '#2A373E',
    textClass: 'fill-white',
    hasShadow: false,
    dotBorder: 'border-transparent',
    radius: 76,
  },
  {
    fill: '#0D3984',
    solidColor: '#0D3984',
    barColor: '#0D3984',
    textClass: 'fill-white',
    hasShadow: false,
    dotBorder: 'border-transparent',
    radius: 72,
  },
  {
    fill: '#6B3E24',
    solidColor: '#6B3E24',
    barColor: '#6B3E24',
    textClass: 'fill-white',
    hasShadow: false,
    dotBorder: 'border-transparent',
    radius: 70,
  },
  {
    fill: '#475569',
    solidColor: '#475569',
    barColor: '#475569',
    textClass: 'fill-white',
    hasShadow: false,
    dotBorder: 'border-transparent',
    radius: 68,
  },
  {
    fill: '#0F766E',
    solidColor: '#0F766E',
    barColor: '#0F766E',
    textClass: 'fill-white',
    hasShadow: false,
    dotBorder: 'border-transparent',
    radius: 66,
  },
];

export const CategoryAnalyticsTab: React.FC<CategoryAnalyticsTabProps> = ({
  transactions,
  categories,
  weeklyDateRanges,
  customCalendarPeriod,
  currency = 'IDR',
  gallery,
  isMobileLayout,
  onNavigateTab,
  onEditTransaction,
}) => {
  const isCustomPeriodAvailable = Boolean(
    customCalendarPeriod?.isActive &&
      customCalendarPeriod.startDate &&
      customCalendarPeriod.endDate
  );

  const [typeMode, setTypeMode] = useState<AnalysisTypeMode>('expense');
  const [periodMode, setPeriodMode] = useState<PeriodMode>(
    isCustomPeriodAvailable ? 'CUSTOM' : 'ALL'
  );
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [channelFilter, setChannelFilter] = useState<string>('ALL');
  const [includeSaving, setIncludeSaving] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('amount_desc');
  const [rightChartMode, setRightChartMode] =
    useState<RightChartMode>('subcategories');

  const [focusedCategoryId, setFocusedCategoryId] = useState<string | null>(
    null
  );
  const [hoveredCategoryId, setHoveredCategoryId] = useState<string | null>(
    null
  );
  const [expandedCategories, setExpandedCategories] = useState<
    Record<string, boolean>
  >({});
  const [expandedSubcategories, setExpandedSubcategories] = useState<
    Record<string, boolean>
  >({});
  const [trxSortBySub, setTrxSortBySub] = useState<
    Record<string, TrxSortMode>
  >({});

  // Available channels dynamically derived from transactions
  const availableChannels = useMemo(() => {
    const set = new Set<string>();
    for (const t of transactions) {
      const ch = (t.channel || '').trim();
      if (ch) set.add(ch);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [transactions]);

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return transactions.filter((t) => {
      if (!includeSaving && isSavingCategoryTransaction(t)) {
        return false;
      }
      if (typeMode !== 'all' && t.type !== typeMode) {
        return false;
      }
      if (periodMode === 'CUSTOM' && customCalendarPeriod) {
        if (
          t.date < customCalendarPeriod.startDate ||
          t.date > customCalendarPeriod.endDate
        ) {
          return false;
        }
      } else if (periodMode === 'DATE_RANGE') {
        if (dateFrom && t.date < dateFrom) return false;
        if (dateTo && t.date > dateTo) return false;
      } else if (
        periodMode === 'Week 1' ||
        periodMode === 'Week 2' ||
        periodMode === 'Week 3' ||
        periodMode === 'Week 4'
      ) {
        if (t.week !== periodMode) return false;
      }
      if (channelFilter !== 'ALL' && t.channel !== channelFilter) {
        return false;
      }
      if (q) {
        const hay = `${t.categoryName} ${t.subcategoryName || ''} ${t.notes} ${t.channel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    transactions,
    includeSaving,
    typeMode,
    periodMode,
    customCalendarPeriod,
    dateFrom,
    dateTo,
    channelFilter,
    searchQuery,
  ]);

  // Aggregate Category -> Subcategory -> Transactions
  const analytics = useMemo(() => {
    const grandTotal = filteredTransactions.reduce((s, t) => s + t.amount, 0);
    const totalCount = filteredTransactions.length;
    const uniqueDays = new Set(filteredTransactions.map((t) => t.date)).size;

    const catMap = new Map<
      string,
      {
        categoryId: string;
        categoryName: string;
        color: string;
        categoryObj?: Category;
        total: number;
        count: number;
        weekTotals: Record<'Week 1' | 'Week 2' | 'Week 3' | 'Week 4', number>;
        subs: Map<
          string,
          {
            key: string;
            name: string;
            total: number;
            count: number;
            maxTrx: number;
            weekTotals: Record<'Week 1' | 'Week 2' | 'Week 3' | 'Week 4', number>;
            transactions: Transaction[];
          }
        >;
      }
    >();

    for (const t of filteredTransactions) {
      const catObj =
        categories.find((c) => c.id === t.categoryId) ||
        categories.find(
          (c) =>
            c.name.trim().toLowerCase() === t.categoryName.trim().toLowerCase()
        );
      const mapKey = catObj?.id || t.categoryId || t.categoryName;

      let catEntry = catMap.get(mapKey);
      if (!catEntry) {
        catEntry = {
          categoryId: mapKey,
          categoryName: catObj?.name || t.categoryName || 'Lain-lain',
          color: '#2A373E',
          categoryObj: catObj,
          total: 0,
          count: 0,
          weekTotals: {
            'Week 1': 0,
            'Week 2': 0,
            'Week 3': 0,
            'Week 4': 0,
          },
          subs: new Map(),
        };
        catMap.set(mapKey, catEntry);
      }

      catEntry.total += t.amount;
      catEntry.count += 1;
      if (
        t.week === 'Week 1' ||
        t.week === 'Week 2' ||
        t.week === 'Week 3' ||
        t.week === 'Week 4'
      ) {
        catEntry.weekTotals[t.week] += t.amount;
      }

      const rawSubName = (t.subcategoryName || '').trim();
      const subName = rawSubName || 'Tanpa Sub-Kategori';
      const subKey = `${mapKey}::${subName.toLowerCase()}`;
      let subEntry = catEntry.subs.get(subKey);
      if (!subEntry) {
        subEntry = {
          key: subKey,
          name: subName,
          total: 0,
          count: 0,
          maxTrx: 0,
          weekTotals: {
            'Week 1': 0,
            'Week 2': 0,
            'Week 3': 0,
            'Week 4': 0,
          },
          transactions: [],
        };
        catEntry.subs.set(subKey, subEntry);
      }

      subEntry.total += t.amount;
      subEntry.count += 1;
      if (t.amount > subEntry.maxTrx) {
        subEntry.maxTrx = t.amount;
      }
      if (
        t.week === 'Week 1' ||
        t.week === 'Week 2' ||
        t.week === 'Week 3' ||
        t.week === 'Week 4'
      ) {
        subEntry.weekTotals[t.week] += t.amount;
      }
      subEntry.transactions.push(t);
    }

    const sortSubs = (subs: SubcategoryStat[]): SubcategoryStat[] =>
      [...subs].sort((a, b) => {
        if (sortMode === 'count_desc') {
          if (b.count !== a.count) return b.count - a.count;
          return b.total - a.total;
        }
        if (sortMode === 'name_asc') {
          return a.name.localeCompare(b.name);
        }
        if (b.total !== a.total) return b.total - a.total;
        return b.count - a.count;
      });

    const rawCategoryStats: CategoryStat[] = Array.from(catMap.values()).map(
      (cat) => {
        const subList: SubcategoryStat[] = Array.from(cat.subs.values()).map(
          (sub) => ({
            ...sub,
            avg: sub.count > 0 ? Math.round(sub.total / sub.count) : 0,
            pctOfCategory:
              cat.total > 0 ? Math.round((sub.total / cat.total) * 100) : 0,
            pctOfGrandTotal:
              grandTotal > 0 ? Math.round((sub.total / grandTotal) * 100) : 0,
            transactions: [...sub.transactions].sort((a, b) => {
              if (a.date !== b.date) return b.date.localeCompare(a.date);
              return b.createdAt - a.createdAt;
            }),
          })
        );

        const defaultSlot = THEME_CHART_SLOTS[0];
        return {
          categoryId: cat.categoryId,
          categoryName: cat.categoryName,
          color: defaultSlot.solidColor,
          barColor: defaultSlot.barColor,
          themeStyle: defaultSlot,
          categoryObj: cat.categoryObj,
          total: cat.total,
          count: cat.count,
          avg: cat.count > 0 ? Math.round(cat.total / cat.count) : 0,
          pctOfGrandTotal:
            grandTotal > 0 ? Math.round((cat.total / grandTotal) * 100) : 0,
          weekTotals: cat.weekTotals,
          subcategories: sortSubs(subList),
        };
      }
    );

    // Rank by amount descending and assign Home theme chart slots (#1 Ice, #2 Crimson, #3 Teal, #4 Slate, ...)
    const rankedByAmount = [...rawCategoryStats]
      .sort((a, b) => b.total - a.total)
      .map((cat, rankIdx) => {
        const slot =
          THEME_CHART_SLOTS[rankIdx % THEME_CHART_SLOTS.length];
        return {
          ...cat,
          color: slot.solidColor,
          barColor: slot.barColor,
          themeStyle: slot,
        };
      });

    const slotByCatId = new Map(
      rankedByAmount.map((c) => [c.categoryId, c.themeStyle])
    );

    const categoryStats = rawCategoryStats.map((cat) => {
      const slot = slotByCatId.get(cat.categoryId) || THEME_CHART_SLOTS[0];
      return {
        ...cat,
        color: slot.solidColor,
        barColor: slot.barColor,
        themeStyle: slot,
      };
    });

    const sortedCategories = [...categoryStats].sort((a, b) => {
      if (sortMode === 'count_desc') {
        if (b.count !== a.count) return b.count - a.count;
        return b.total - a.total;
      }
      if (sortMode === 'name_asc') {
        return a.categoryName.localeCompare(b.categoryName);
      }
      if (b.total !== a.total) return b.total - a.total;
      return b.count - a.count;
    });

    const topCategory = rankedByAmount[0] || null;

    // Flat ranked subcategories across all categories (or focused category)
    const allSubcategories = sortedCategories.flatMap((c) =>
      c.subcategories.map((s) => ({
        ...s,
        categoryId: c.categoryId,
        categoryName: c.categoryName,
        categoryColor: c.barColor,
        categoryDotBorder: c.themeStyle.dotBorder,
        categoryDotColor: c.themeStyle.solidColor,
      }))
    );
    const rankedSubcategoriesByAmount = [...allSubcategories].sort(
      (a, b) => b.total - a.total
    );
    const topSubcategory = rankedSubcategoriesByAmount[0] || null;

    return {
      grandTotal,
      totalCount,
      uniqueDays,
      avgPerTrx: totalCount > 0 ? Math.round(grandTotal / totalCount) : 0,
      avgPerDay: uniqueDays > 0 ? Math.round(grandTotal / uniqueDays) : 0,
      categories: sortedCategories,
      rankedByAmount,
      topCategory,
      allSubcategories,
      rankedSubcategoriesByAmount,
      topSubcategory,
      activeSubcategoryCount: allSubcategories.length,
    };
  }, [filteredTransactions, categories, sortMode]);

  const activeCategory = useMemo(
    () =>
      focusedCategoryId
        ? analytics.categories.find((c) => c.categoryId === focusedCategoryId) ||
          null
        : null,
    [analytics.categories, focusedCategoryId]
  );

  // Visible categories for the deep drilldown section
  const drilldownCategories = useMemo(() => {
    if (activeCategory) return [activeCategory];
    return analytics.categories;
  }, [activeCategory, analytics.categories]);

  // Right chart data: either top subcategories (filtered to activeCategory if selected) or weekly totals
  const topSubcategoriesChartList = useMemo(() => {
    const source = activeCategory
      ? [...activeCategory.subcategories]
          .sort((a, b) => b.total - a.total)
          .map((s, idx) => {
            const slot = THEME_CHART_SLOTS[idx % THEME_CHART_SLOTS.length];
            return {
              ...s,
              categoryId: activeCategory.categoryId,
              categoryName: activeCategory.categoryName,
              categoryColor: slot.barColor,
              categoryDotBorder: slot.dotBorder,
              categoryDotColor: slot.solidColor,
            };
          })
      : analytics.rankedSubcategoriesByAmount;
    return [...source].sort((a, b) => b.total - a.total).slice(0, 8);
  }, [activeCategory, analytics.rankedSubcategoriesByAmount]);

  const weeklyComparisonData = useMemo(() => {
    const sourceCategories = activeCategory
      ? [activeCategory]
      : analytics.rankedByAmount;

    const weekTotals = WEEK_KEYS.map((wk) => {
      const total = sourceCategories.reduce(
        (sum, c) => sum + c.weekTotals[wk],
        0
      );
      return {
        week: wk,
        shortLabel: wk.replace('Week ', 'W'),
        range: weeklyDateRanges[wk],
        total,
      };
    });
    const maxWeekTotal = Math.max(1, ...weekTotals.map((w) => w.total));

    // When a specific category is focused, stack/break down by its top subcategories per week
    const legendItems = activeCategory
      ? activeCategory.subcategories.slice(0, 5).map((sub, idx) => {
          const slot = THEME_CHART_SLOTS[idx % THEME_CHART_SLOTS.length];
          return {
            key: sub.key,
            label: sub.name,
            color: slot.solidColor,
            dotBorder: slot.dotBorder,
            getWeekAmount: (wk: 'Week 1' | 'Week 2' | 'Week 3' | 'Week 4') =>
              sub.weekTotals[wk],
          };
        })
      : analytics.rankedByAmount.slice(0, 5).map((cat) => ({
          key: cat.categoryId,
          label: cat.categoryName,
          color: cat.themeStyle.solidColor,
          dotBorder: cat.themeStyle.dotBorder,
          getWeekAmount: (wk: 'Week 1' | 'Week 2' | 'Week 3' | 'Week 4') =>
            cat.weekTotals[wk],
        }));

    return { weekTotals, maxWeekTotal, legendItems };
  }, [activeCategory, analytics.rankedByAmount, weeklyDateRanges]);

  // Home-style Coxcomb Pie Chart slices
  const pieData = useMemo(() => {
    const items = analytics.rankedByAmount;
    const total = analytics.grandTotal;
    const cx = 132;
    const cy = 122;

    if (total <= 0 || items.length === 0) {
      return { cx, cy, isSingle: false, slices: [] };
    }

    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const polar = (r: number, deg: number) => ({
      x: cx + r * Math.cos(toRad(deg)),
      y: cy + r * Math.sin(toRad(deg)),
    });

    if (items.length === 1) {
      const only = items[0];
      const style = THEME_CHART_SLOTS[0];
      return {
        cx,
        cy,
        isSingle: true,
        slices: [
          {
            ...only,
            style,
            radius: 104,
            d: '',
            labelPos: { x: cx, y: cy },
            showLabel: true,
            fontSize: 24,
            angleSpan: 360,
          },
        ],
      };
    }

    let currentDeg = -90;
    const slices = items.map((item, rankIdx) => {
      const style = item.themeStyle;
      const fraction = item.total / total;
      const angleSpan = Math.max(0.5, fraction * 360);
      const startDeg = currentDeg;
      const endDeg = startDeg + angleSpan;
      currentDeg = endDeg;

      const radius = style.radius;
      const pStart = polar(radius, startDeg);
      const pEnd = polar(radius, endDeg);
      const largeArc = angleSpan > 180 ? 1 : 0;
      const d = [
        `M ${cx} ${cy}`,
        `L ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)}`,
        `A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${largeArc} 1 ${pEnd.x.toFixed(2)} ${pEnd.y.toFixed(2)}`,
        'Z',
      ].join(' ');

      const midDeg = startDeg + angleSpan / 2;
      const labelRatio =
        rankIdx === 0 ? 0.5 : angleSpan >= 60 ? 0.58 : 0.66;
      const labelPos = polar(radius * labelRatio, midDeg);
      const showLabel = angleSpan >= 20 && item.pctOfGrandTotal >= 5;
      const fontSize =
        rankIdx === 0
          ? angleSpan >= 90
            ? 23
            : 17
          : angleSpan >= 55
          ? 16
          : 12;

      return {
        ...item,
        style,
        radius,
        d,
        labelPos,
        showLabel,
        fontSize,
        angleSpan,
      };
    });

    return { cx, cy, isSingle: false, slices };
  }, [analytics.rankedByAmount, analytics.grandTotal]);

  const highlightedCategory = useMemo(() => {
    const targetId = hoveredCategoryId || focusedCategoryId;
    if (!targetId) return null;
    return (
      analytics.rankedByAmount.find((c) => c.categoryId === targetId) || null
    );
  }, [hoveredCategoryId, focusedCategoryId, analytics.rankedByAmount]);

  const hasActiveFilters =
    typeMode !== 'expense' ||
    periodMode !== (isCustomPeriodAvailable ? 'CUSTOM' : 'ALL') ||
    channelFilter !== 'ALL' ||
    includeSaving ||
    searchQuery.trim() !== '' ||
    focusedCategoryId !== null;

  const handleResetFilters = () => {
    setTypeMode('expense');
    setPeriodMode(isCustomPeriodAvailable ? 'CUSTOM' : 'ALL');
    setDateFrom('');
    setDateTo('');
    setChannelFilter('ALL');
    setIncludeSaving(false);
    setSearchQuery('');
    setFocusedCategoryId(null);
  };

  const handleToggleSelectCategory = (categoryId: string) => {
    setFocusedCategoryId((prev) => {
      const next = prev === categoryId ? null : categoryId;
      if (next) {
        setExpandedCategories((exp) => ({ ...exp, [next]: true }));
      }
      return next;
    });
  };

  const periodDescription = useMemo(() => {
    if (periodMode === 'CUSTOM') {
      return customCalendarPeriod
        ? `${customCalendarPeriod.label || 'Periode Kustom'} (${formatDateID(
            customCalendarPeriod.startDate
          )} – ${formatDateID(customCalendarPeriod.endDate)})`
        : 'Periode Kustom';
    }
    if (periodMode === 'DATE_RANGE') {
      if (dateFrom && dateTo) {
        return `${formatDateID(dateFrom)} – ${formatDateID(dateTo)}`;
      }
      if (dateFrom) return `Sejak ${formatDateID(dateFrom)}`;
      if (dateTo) return `Hingga ${formatDateID(dateTo)}`;
      return 'Rentang Tanggal Kustom';
    }
    if (periodMode === 'ALL') return 'Semua Waktu';
    const r = weeklyDateRanges[periodMode];
    return r
      ? `${periodMode} (${formatDateID(r.startDate)} – ${formatDateID(r.endDate)})`
      : periodMode;
  }, [periodMode, customCalendarPeriod, dateFrom, dateTo, weeklyDateRanges]);

  return (
    <div className="space-y-5">
      {/* Header & Filter Toolbar Card */}
      <section className="rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900">
              Analisa Kategori &amp; Sub-Kategori
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {periodDescription} · {formatNumberID(analytics.totalCount)} transaksi
              {activeCategory ? ` · Fokus: ${activeCategory.categoryName}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Type Segmented Control */}
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100">
              {(
                [
                  { key: 'expense', label: 'Pengeluaran' },
                  { key: 'income', label: 'Pemasukan' },
                  { key: 'all', label: 'Semua' },
                ] as { key: AnalysisTypeMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setTypeMode(opt.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    typeMode === opt.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Period Tabs + Search & Secondary Filters */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center pt-1 border-t border-slate-100">
          <div className="lg:col-span-6 flex items-center gap-1 p-1 rounded-xl bg-slate-100 overflow-x-auto">
            {(
              [
                { key: 'ALL', label: 'Semua' },
                ...(isCustomPeriodAvailable
                  ? [{ key: 'CUSTOM' as const, label: 'Kustom' }]
                  : []),
                { key: 'Week 1', label: 'W1' },
                { key: 'Week 2', label: 'W2' },
                { key: 'Week 3', label: 'W3' },
                { key: 'Week 4', label: 'W4' },
                { key: 'DATE_RANGE', label: 'Tanggal' },
              ] as { key: PeriodMode; label: string }[]
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriodMode(p.key)}
                className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                  periodMode === p.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="lg:col-span-6 flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kategori, sub-kategori, catatan..."
                aria-label="Cari kategori atau sub-kategori"
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 focus:outline-none text-xs text-slate-900 placeholder:text-slate-400 transition-colors"
              />
            </div>

            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              aria-label="Filter metode pembayaran"
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900 shrink-0"
            >
              <option value="ALL">Semua Kanal</option>
              {availableChannels.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Urutkan hasil analisa"
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900 shrink-0"
            >
              <option value="amount_desc">Nominal Terbesar</option>
              <option value="count_desc">Transaksi Terbanyak</option>
              <option value="name_asc">Nama A–Z</option>
            </select>
          </div>
        </div>

        {/* Optional Date Range Inputs + Saving Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {periodMode === 'DATE_RANGE' ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                <span>Dari</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                <span>Sampai</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
                />
              </label>
            </div>
          ) : (
            <p className="text-[11px] text-slate-400">
              Klik irisan diagram atau baris kategori untuk memfokuskan analisa sub-kategori.
            </p>
          )}

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeSaving}
              onChange={(e) => setIncludeSaving(e.target.checked)}
              className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <span>Sertakan mutasi Saving</span>
          </label>
        </div>
      </section>

      {/* Empty State */}
      {analytics.totalCount === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-10 text-center space-y-3">
          <Wallet className="w-9 h-9 text-slate-300 mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-800">
              Tidak ada data untuk dianalisa
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {transactions.length === 0
                ? 'Belum ada transaksi yang tercatat di dompet Anda.'
                : 'Tidak ada transaksi yang cocok dengan filter periode, kanal, atau kata kunci saat ini.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap"
              >
                Reset Filter
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('input')}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Catat Transaksi
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 4-Column KPI Summary Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  {typeMode === 'income'
                    ? 'Total Pemasukan'
                    : typeMode === 'all'
                    ? 'Total Volume'
                    : 'Total Pengeluaran'}
                </span>
                {typeMode === 'income' ? (
                  <ArrowUpRight className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <ArrowDownRight className="w-4 h-4 text-[#D9463E] shrink-0" />
                )}
              </div>
              <p className="mt-1.5 text-lg sm:text-xl font-bold text-slate-900 font-mono tabular-nums truncate">
                {formatCurrency(analytics.grandTotal, currency)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {formatNumberID(analytics.categories.length)} kategori ·{' '}
                {formatNumberID(analytics.activeSubcategoryCount)} sub-kategori
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>Rata-rata Transaksi</span>
                <BarChart3 className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <p className="mt-1.5 text-lg sm:text-xl font-bold text-slate-900 font-mono tabular-nums truncate">
                {formatCurrency(analytics.avgPerTrx, currency)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {formatCurrency(analytics.avgPerDay, currency, { compact: true })}
                /hari aktif ({formatNumberID(analytics.uniqueDays)} hari)
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>Kategori Tertinggi</span>
                <PieChart className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <p className="mt-1.5 text-base sm:text-lg font-bold text-slate-900 truncate">
                {analytics.topCategory?.categoryName || '-'}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums truncate">
                {analytics.topCategory
                  ? `${formatCurrency(
                      analytics.topCategory.total,
                      currency
                    )} · ${formatNumberID(
                      analytics.topCategory.pctOfGrandTotal
                    )}%`
                  : '-'}
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>Sub-Kategori Tertinggi</span>
                <Layers className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <p className="mt-1.5 text-base sm:text-lg font-bold text-slate-900 truncate">
                {analytics.topSubcategory?.name || '-'}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 tabular-nums truncate">
                {analytics.topSubcategory
                  ? `${analytics.topSubcategory.categoryName} · ${formatCurrency(
                      analytics.topSubcategory.total,
                      currency
                    )}`
                  : '-'}
              </p>
            </div>
          </section>

          {/* Visual Analytics Split: Category Donut (Left) + Top Subcategories / Weekly Chart (Right) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: Home-Style Coxcomb Pie & Ranked Selector */}
            <div className="lg:col-span-6 rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    Proporsi per Kategori
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5 tabular-nums">
                    {highlightedCategory
                      ? `${highlightedCategory.categoryName} · ${formatCurrency(
                          highlightedCategory.total,
                          currency
                        )} (${formatNumberID(
                          highlightedCategory.pctOfGrandTotal
                        )}% · ${formatNumberID(highlightedCategory.count)} trx)`
                      : `Total ${formatCurrency(
                          analytics.grandTotal,
                          currency
                        )} · ${formatNumberID(analytics.totalCount)} trx`}
                  </p>
                </div>
                {focusedCategoryId && (
                  <button
                    type="button"
                    onClick={() => setFocusedCategoryId(null)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                  >
                    Tampilkan Semua
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
                {/* Interactive Home-Style Variable-Radius Pie Chart */}
                <div className="w-[180px] sm:w-[208px] shrink-0 flex items-center justify-center">
                  <svg
                    viewBox="0 0 264 252"
                    className="w-full h-auto overflow-visible select-none"
                    role="img"
                    aria-label="Diagram pie proporsi kategori"
                  >
                    <defs>
                      <linearGradient
                        id={COXCOMB_ICE_GRAD_ID}
                        x1="0%"
                        y1="0%"
                        x2="100%"
                        y2="100%"
                      >
                        <stop offset="0%" stopColor="#E9F2F5" />
                        <stop offset="100%" stopColor="#D3E3E9" />
                      </linearGradient>
                      <filter
                        id={COXCOMB_SHADOW_ID}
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

                    {pieData.isSingle && pieData.slices[0] ? (
                      <g
                        onClick={() =>
                          handleToggleSelectCategory(pieData.slices[0].categoryId)
                        }
                        className="cursor-pointer transition-opacity duration-200"
                        style={{
                          filter: `url(#${COXCOMB_SHADOW_ID})`,
                        }}
                      >
                        <title>
                          {pieData.slices[0].categoryName}:{' '}
                          {formatCurrency(pieData.slices[0].total, currency)} (100%)
                        </title>
                        <circle
                          cx={pieData.cx}
                          cy={pieData.cy}
                          r={pieData.slices[0].radius}
                          fill={pieData.slices[0].style.fill}
                          stroke={
                            focusedCategoryId === pieData.slices[0].categoryId
                              ? '#0F172A'
                              : '#FFFFFF'
                          }
                          strokeWidth={
                            focusedCategoryId === pieData.slices[0].categoryId
                              ? 2.5
                              : 1.5
                          }
                        />
                        <text
                          x={pieData.cx}
                          y={pieData.cy}
                          textAnchor="middle"
                          dominantBaseline="central"
                          className={`${pieData.slices[0].style.textClass} font-extrabold tabular-nums pointer-events-none`}
                          style={{ fontSize: '24px' }}
                        >
                          100 %
                        </text>
                      </g>
                    ) : (
                      [...pieData.slices].reverse().map((slice) => {
                        const activeId = hoveredCategoryId || focusedCategoryId;
                        const isSelected = activeId === slice.categoryId;
                        const isDimmed = Boolean(activeId && !isSelected);

                        return (
                          <g
                            key={slice.categoryId}
                            onMouseEnter={() =>
                              setHoveredCategoryId(slice.categoryId)
                            }
                            onMouseLeave={() => setHoveredCategoryId(null)}
                            onClick={() =>
                              handleToggleSelectCategory(slice.categoryId)
                            }
                            className="cursor-pointer transition-opacity duration-200"
                            style={{
                              opacity: isDimmed ? 0.45 : 1,
                              filter: slice.style.hasShadow
                                ? `url(#${COXCOMB_SHADOW_ID})`
                                : undefined,
                            }}
                          >
                            <title>
                              {slice.categoryName}:{' '}
                              {formatCurrency(slice.total, currency)} (
                              {formatNumberID(slice.pctOfGrandTotal)}%)
                            </title>
                            <path
                              d={slice.d}
                              fill={slice.style.fill}
                              stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                              strokeWidth={isSelected ? 2.5 : 1.2}
                              strokeLinejoin="round"
                            />
                            {slice.showLabel && (
                              <text
                                x={slice.labelPos.x}
                                y={slice.labelPos.y}
                                textAnchor="middle"
                                dominantBaseline="central"
                                className={`${slice.style.textClass} font-extrabold tabular-nums pointer-events-none`}
                                style={{ fontSize: `${slice.fontSize}px` }}
                              >
                                {slice.fontSize >= 20
                                  ? `${formatNumberID(slice.pctOfGrandTotal)} %`
                                  : `${formatNumberID(slice.pctOfGrandTotal)}%`}
                              </text>
                            )}
                          </g>
                        );
                      })
                    )}
                  </svg>
                </div>

                {/* Ranked Category List */}
                <div className="flex-1 w-full min-w-0 divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1">
                  {analytics.rankedByAmount.map((cat) => {
                    const isFocused = focusedCategoryId === cat.categoryId;
                    const isDimmed =
                      Boolean(focusedCategoryId) && !isFocused;

                    return (
                      <button
                        key={cat.categoryId}
                        type="button"
                        onMouseEnter={() =>
                          setHoveredCategoryId(cat.categoryId)
                        }
                        onMouseLeave={() => setHoveredCategoryId(null)}
                        onClick={() =>
                          handleToggleSelectCategory(cat.categoryId)
                        }
                        className={`w-full py-2 px-2.5 flex items-center justify-between gap-2.5 text-left rounded-xl transition-all ${
                          isFocused
                            ? 'bg-slate-900 text-white'
                            : 'hover:bg-slate-50 text-slate-900'
                        } ${isDimmed ? 'opacity-45' : ''}`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 border ${
                              isFocused
                                ? 'border-white/50'
                                : cat.themeStyle.dotBorder
                            }`}
                            style={{
                              backgroundColor: cat.themeStyle.solidColor,
                            }}
                          />
                          <span className="text-xs font-semibold truncate">
                            {cat.categoryName}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-mono font-semibold tabular-nums">
                            {formatCurrency(cat.total, currency)}
                          </p>
                          <p
                            className={`text-[10.5px] tabular-nums ${
                              isFocused ? 'text-slate-300' : 'text-slate-400'
                            }`}
                          >
                            {formatNumberID(cat.pctOfGrandTotal)}% ·{' '}
                            {formatNumberID(cat.subcategories.length)} sub
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Top Sub-Categories OR Weekly Comparison */}
            <div className="lg:col-span-6 rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    {rightChartMode === 'subcategories'
                      ? activeCategory
                        ? `Sub-Kategori · ${activeCategory.categoryName}`
                        : 'Sub-Kategori Terbesar'
                      : activeCategory
                      ? `Tren Mingguan · ${activeCategory.categoryName}`
                      : 'Perbandingan Mingguan (W1–W4)'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {rightChartMode === 'subcategories'
                      ? 'Peringkat sub-kategori berdasarkan nominal transaksi'
                      : 'Distribusi pengeluaran antar minggu dalam periode aktif'}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 shrink-0">
                  <button
                    type="button"
                    onClick={() => setRightChartMode('subcategories')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      rightChartMode === 'subcategories'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sub-Kategori
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightChartMode('weekly')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      rightChartMode === 'weekly'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Mingguan
                  </button>
                </div>
              </div>

              {rightChartMode === 'subcategories' ? (
                <div className="flex-1 flex flex-col justify-center space-y-3">
                  {topSubcategoriesChartList.map((sub, idx) => {
                    const maxSubTotal = Math.max(
                      1,
                      topSubcategoriesChartList[0]?.total || 1
                    );
                    const widthPct = Math.max(
                      4,
                      Math.round((sub.total / maxSubTotal) * 100)
                    );
                    const shareDenominator = activeCategory
                      ? activeCategory.total
                      : analytics.grandTotal;
                    const sharePct =
                      shareDenominator > 0
                        ? Math.round((sub.total / shareDenominator) * 100)
                        : 0;

                    return (
                      <div key={sub.key} className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <div className="min-w-0 flex items-baseline gap-1.5 truncate">
                            <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span className="font-semibold text-slate-800 truncate">
                              {sub.name}
                            </span>
                            {!activeCategory && (
                              <span className="text-[11px] text-slate-400 truncate">
                                · {sub.categoryName}
                              </span>
                            )}
                          </div>
                          <div className="flex items-baseline gap-2 shrink-0 font-mono tabular-nums">
                            <span className="text-[11px] text-slate-400">
                              {formatNumberID(sharePct)}%
                            </span>
                            <span className="font-semibold text-slate-900">
                              {formatCurrency(sub.total, currency)}
                            </span>
                          </div>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${widthPct}%`,
                              backgroundColor: sub.categoryColor,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex-1 flex flex-col justify-between gap-4">
                  {/* Weekly Vertical Bar Comparison */}
                  <div className="grid grid-cols-4 gap-3 pt-2 flex-1 items-end min-h-[168px]">
                    {weeklyComparisonData.weekTotals.map((wk) => {
                      const heightPct =
                        weeklyComparisonData.maxWeekTotal > 0
                          ? Math.round(
                              (wk.total / weeklyComparisonData.maxWeekTotal) *
                                100
                            )
                          : 0;
                      const isPeakWeek =
                        wk.total > 0 &&
                        wk.total === weeklyComparisonData.maxWeekTotal;
                      const barColor = activeCategory
                        ? activeCategory.barColor
                        : isPeakWeek
                        ? '#E71D46'
                        : '#2A373E';

                      return (
                        <div
                          key={wk.week}
                          className="flex flex-col items-center justify-end h-full gap-1.5"
                        >
                          <span className="text-[11px] font-mono font-semibold text-slate-700 tabular-nums">
                            {formatCurrency(wk.total, currency, {
                              compact: true,
                            })}
                          </span>
                          <div className="w-full max-w-[46px] h-28 rounded-xl bg-slate-100 flex items-end overflow-hidden p-1">
                            <div
                              className="w-full rounded-lg transition-all duration-300"
                              style={{
                                height: `${wk.total > 0 ? Math.max(8, heightPct) : 0}%`,
                                backgroundColor: barColor,
                              }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-slate-700">
                            {wk.shortLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Mini Comparison Table by Top Items across W1-W4 */}
                  {weeklyComparisonData.legendItems.length > 0 && (
                    <div className="border-t border-slate-100 pt-3 overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-[11px] text-slate-400 text-right">
                            <th className="text-left font-medium pb-1.5 pr-2">
                              {activeCategory ? 'Sub-Kategori' : 'Kategori'}
                            </th>
                            <th className="font-medium pb-1.5 px-1.5">W1</th>
                            <th className="font-medium pb-1.5 px-1.5">W2</th>
                            <th className="font-medium pb-1.5 px-1.5">W3</th>
                            <th className="font-medium pb-1.5 pl-1.5">W4</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {weeklyComparisonData.legendItems.map((row) => (
                            <tr key={row.key}>
                              <td className="py-1.5 pr-2 text-slate-700 font-medium max-w-[120px] truncate">
                                <span className="inline-flex items-center gap-1.5 truncate">
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 border ${row.dotBorder}`}
                                    style={{ backgroundColor: row.color }}
                                  />
                                  <span className="truncate">{row.label}</span>
                                </span>
                              </td>
                              {WEEK_KEYS.map((wk) => {
                                const amt = row.getWeekAmount(wk);
                                return (
                                  <td
                                    key={wk}
                                    className={`py-1.5 px-1.5 text-right font-mono tabular-nums ${
                                      amt > 0
                                        ? 'text-slate-700'
                                        : 'text-slate-300'
                                    }`}
                                  >
                                    {amt > 0
                                      ? formatCurrency(amt, currency, {
                                          compact: true,
                                        })
                                      : '-'}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Deep Hierarchical Drilldown: Category -> Sub-Category -> Transactions */}
          <section className="rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_-2px_rgba(15,23,42,0.08)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Hirarki Kategori hingga Sub-Kategori
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Buka kategori untuk melihat porsi sub-kategori, lalu klik sub-kategori untuk memeriksa transaksi detailnya.
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {focusedCategoryId && (
                  <button
                    type="button"
                    onClick={() => setFocusedCategoryId(null)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 whitespace-nowrap"
                  >
                    Semua Kategori
                  </button>
                )}
                {drilldownCategories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const allOpen = drilldownCategories.every(
                        (c) => expandedCategories[c.categoryId] ?? true
                      );
                      const next: Record<string, boolean> = {};
                      for (const c of drilldownCategories) {
                        next[c.categoryId] = !allOpen;
                      }
                      setExpandedCategories(next);
                    }}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 whitespace-nowrap"
                  >
                    {drilldownCategories.every(
                      (c) => expandedCategories[c.categoryId] ?? true
                    )
                      ? 'Tutup Semua'
                      : 'Buka Semua'}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {drilldownCategories.map((cat) => {
                const isExpanded =
                  expandedCategories[cat.categoryId] ??
                  (Boolean(activeCategory) || drilldownCategories.length <= 3);

                return (
                  <div
                    key={cat.categoryId}
                    className="rounded-xl border border-slate-200/80 overflow-hidden bg-white"
                  >
                    {/* Category Header Row */}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCategories((prev) => ({
                          ...prev,
                          [cat.categoryId]: !isExpanded,
                        }))
                      }
                      className="w-full px-3.5 py-3 sm:px-4 sm:py-3.5 flex items-center justify-between gap-3 bg-slate-50/70 hover:bg-slate-100/70 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="text-slate-400 shrink-0">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </span>
                        <CategoryIcon
                          category={cat.categoryObj}
                          gallery={gallery}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {cat.categoryName}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 tabular-nums truncate">
                            {formatNumberID(cat.subcategories.length)} sub-kategori ·{' '}
                            {formatNumberID(cat.count)} transaksi · rata-rata{' '}
                            {formatCurrency(cat.avg, currency)}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
                          {formatCurrency(cat.total, currency)}
                        </p>
                        <p className="text-[11px] font-semibold tabular-nums text-slate-500">
                          {formatNumberID(cat.pctOfGrandTotal)}% dari total
                        </p>
                      </div>
                    </button>

                    {/* Sub-Categories Breakdown */}
                    {isExpanded && (
                      <div className="border-t border-slate-100 divide-y divide-slate-100">
                        {cat.subcategories.map((sub) => {
                          const isSubExpanded =
                            expandedSubcategories[sub.key] ?? false;

                          return (
                            <div key={sub.key} className="bg-white">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSubcategories((prev) => ({
                                    ...prev,
                                    [sub.key]: !isSubExpanded,
                                  }))
                                }
                                className="w-full px-3.5 py-3 sm:px-4 hover:bg-slate-50/70 transition-colors text-left"
                              >
                                <div className="flex items-start sm:items-center justify-between gap-3">
                                  <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                                    <span className="mt-0.5 sm:mt-0 text-slate-400 shrink-0">
                                      {isSubExpanded ? (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      )}
                                    </span>
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                        <span className="text-xs sm:text-sm font-semibold text-slate-800">
                                          {sub.name}
                                        </span>
                                        <span className="text-[11px] text-slate-400 tabular-nums">
                                          {formatNumberID(sub.count)} trx · rata-rata{' '}
                                          {formatCurrency(sub.avg, currency)}
                                          {!isMobileLayout &&
                                            ` · maks ${formatCurrency(
                                              sub.maxTrx,
                                              currency
                                            )}`}
                                        </span>
                                      </div>

                                      {/* Proportion Bar inside Category */}
                                      <div className="flex items-center gap-2 max-w-md">
                                        <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                                          <div
                                            className="h-full rounded-full"
                                            style={{
                                              width: `${Math.max(
                                                3,
                                                sub.pctOfCategory
                                              )}%`,
                                              backgroundColor: cat.barColor,
                                            }}
                                          />
                                        </div>
                                        <span className="text-[10.5px] font-mono tabular-nums text-slate-500 shrink-0">
                                          {formatNumberID(sub.pctOfCategory)}%
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-4 shrink-0">
                                    {!isMobileLayout && (
                                      <div className="hidden md:flex items-center gap-3 text-[11px] font-mono tabular-nums text-slate-500">
                                        {WEEK_KEYS.map((wk) => (
                                          <span
                                            key={wk}
                                            className={`w-14 text-right ${
                                              sub.weekTotals[wk] > 0
                                                ? 'text-slate-600'
                                                : 'text-slate-300'
                                            }`}
                                          >
                                            {sub.weekTotals[wk] > 0
                                              ? formatCurrency(
                                                  sub.weekTotals[wk],
                                                  currency,
                                                  { compact: true }
                                                )
                                              : '-'}
                                          </span>
                                        ))}
                                      </div>
                                    )}

                                    <div className="text-right min-w-[92px]">
                                      <p className="text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900">
                                        {formatCurrency(sub.total, currency)}
                                      </p>
                                      <p className="text-[10.5px] tabular-nums text-slate-400">
                                        {formatNumberID(sub.pctOfGrandTotal)}% total
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </button>

                              {/* 3rd Level Drilldown: Transactions under this Sub-category */}
                              {isSubExpanded && (() => {
                                const trxSort: TrxSortMode =
                                  trxSortBySub[sub.key] ?? 'date_desc';
                                const isDateSort =
                                  trxSort === 'date_desc' ||
                                  trxSort === 'date_asc';
                                const isPriceSort =
                                  trxSort === 'price_desc' ||
                                  trxSort === 'price_asc';

                                const sortedSubTransactions = [
                                  ...sub.transactions,
                                ].sort((a, b) => {
                                  if (trxSort === 'price_desc') {
                                    if (b.amount !== a.amount) {
                                      return b.amount - a.amount;
                                    }
                                    if (a.date !== b.date) {
                                      return b.date.localeCompare(a.date);
                                    }
                                    return b.createdAt - a.createdAt;
                                  }
                                  if (trxSort === 'price_asc') {
                                    if (a.amount !== b.amount) {
                                      return a.amount - b.amount;
                                    }
                                    if (a.date !== b.date) {
                                      return b.date.localeCompare(a.date);
                                    }
                                    return b.createdAt - a.createdAt;
                                  }
                                  if (trxSort === 'date_asc') {
                                    if (a.date !== b.date) {
                                      return a.date.localeCompare(b.date);
                                    }
                                    return a.createdAt - b.createdAt;
                                  }
                                  if (a.date !== b.date) {
                                    return b.date.localeCompare(a.date);
                                  }
                                  return b.createdAt - a.createdAt;
                                });

                                return (
                                  <div className="bg-slate-50/80 border-t border-slate-100 px-4 sm:px-6 py-2 divide-y divide-slate-200/60">
                                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                                      <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                                        {formatNumberID(
                                          sortedSubTransactions.length
                                        )}{' '}
                                        transaksi ·{' '}
                                        {trxSort === 'date_desc'
                                          ? 'Terbaru'
                                          : trxSort === 'date_asc'
                                          ? 'Terlama'
                                          : trxSort === 'price_desc'
                                          ? 'Termahal'
                                          : 'Termurah'}
                                      </span>

                                      <div className="inline-flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setTrxSortBySub((prev) => ({
                                              ...prev,
                                              [sub.key]:
                                                trxSort === 'date_desc'
                                                  ? 'date_asc'
                                                  : 'date_desc',
                                            }))
                                          }
                                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                            isDateSort
                                              ? 'bg-slate-900 text-white'
                                              : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                                          }`}
                                        >
                                          <span>Date</span>
                                          {trxSort === 'date_asc' ? (
                                            <ArrowUp className="w-3 h-3" />
                                          ) : trxSort === 'date_desc' ? (
                                            <ArrowDown className="w-3 h-3" />
                                          ) : (
                                            <ArrowUpDown className="w-3 h-3 opacity-70" />
                                          )}
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() =>
                                            setTrxSortBySub((prev) => ({
                                              ...prev,
                                              [sub.key]:
                                                trxSort === 'price_desc'
                                                  ? 'price_asc'
                                                  : 'price_desc',
                                            }))
                                          }
                                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                            isPriceSort
                                              ? 'bg-slate-900 text-white'
                                              : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                                          }`}
                                        >
                                          <span>Price</span>
                                          {trxSort === 'price_asc' ? (
                                            <ArrowUp className="w-3 h-3" />
                                          ) : trxSort === 'price_desc' ? (
                                            <ArrowDown className="w-3 h-3" />
                                          ) : (
                                            <ArrowUpDown className="w-3 h-3 opacity-70" />
                                          )}
                                        </button>
                                      </div>
                                    </div>

                                    {sortedSubTransactions.map((trx) => (
                                      <button
                                        key={trx.id}
                                        type="button"
                                        onClick={() => onEditTransaction(trx)}
                                        className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 rounded-lg px-2 -mx-2 transition-colors"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs font-medium text-slate-800 truncate">
                                            {trx.notes}
                                          </p>
                                          <p className="text-[11px] text-slate-400 tabular-nums truncate">
                                            {(() => {
                                              const d = new Date(trx.createdAt);
                                              if (Number.isNaN(d.getTime())) {
                                                return formatDateID(trx.date);
                                              }
                                              const hh = String(
                                                d.getHours()
                                              ).padStart(2, '0');
                                              const mm = String(
                                                d.getMinutes()
                                              ).padStart(2, '0');
                                              return `${formatDateID(
                                                trx.date
                                              )} · ${hh}:${mm}`;
                                            })()}
                                          </p>
                                        </div>
                                        <span
                                          className={`text-xs font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                                            trx.type === 'expense'
                                              ? 'text-[#D9463E]'
                                              : 'text-emerald-700'
                                          }`}
                                        >
                                          {trx.type === 'expense'
                                            ? '- '
                                            : '+ '}
                                          {formatCurrency(trx.amount, currency)}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                );
                              })()}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
