import React, { useContext, useState, useMemo, useEffect, useRef } from 'react';
import { ExpenseContext } from '../context/ExpenseContext';
import {
  format,
  eachMonthOfInterval,
  startOfYear,
  endOfYear,
  eachDayOfInterval,
  startOfMonth,
  endOfMonth,
  getDay,
  eachWeekOfInterval,
  startOfWeek,
  endOfWeek,
  isSameWeek,
  addDays,
  parseISO,
} from 'date-fns';
import {
  MdTrendingUp,
  MdAdd,
  MdArrowUpward,
  MdEdit,
  MdDelete,
  MdSearch,
  MdCategory,
  MdReceipt,
  MdChevronLeft,
  MdChevronRight,
  MdCalendarToday,
  MdViewWeek,
  MdCalendarMonth,
  MdList,
  MdClose,
} from 'react-icons/md';
import { formatTime12Hour } from '../utils/formatTime';
import AddMoneyModal from '../components/AddMoneyModal';
import ConfirmModal from '../components/ConfirmModal';

const Earnings = () => {
  const { expenses, loading, deleteExpense } = useContext(ExpenseContext);
  const [viewMode, setViewMode] = useState(null); // null | 'calendar' | 'weekly' | 'monthly' | 'list'
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSource, setSelectedSource] = useState('All');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState(null); // { title, subtitle, items }

  const currentMonthRef = useRef(null);
  const currentWeekRef = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (viewMode === 'calendar' && currentMonthRef.current) {
      const timer = setTimeout(() => {
        currentMonthRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
      return () => clearTimeout(timer);
    }
    if (viewMode === 'weekly' && currentWeekRef.current) {
      const timer = setTimeout(() => {
        currentWeekRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [viewMode, currentYear]);

  // All valid earnings (exclude Outside Money)
  const allEarnings = useMemo(() => {
    return expenses
      .filter((t) => t.type === 'income' && t.category !== 'Outside Money')
      .sort((a, b) => {
        const dateDiff = new Date(b.date) - new Date(a.date);
        if (dateDiff !== 0) return dateDiff;
        if (a.time && b.time) return b.time.localeCompare(a.time);
        return 0;
      });
  }, [expenses]);

  const yearEarnings = useMemo(() => {
    return allEarnings.filter((t) => parseISO(t.date).getFullYear() === currentYear);
  }, [allEarnings, currentYear]);

  const { totalForYear, topSourceYear } = useMemo(() => {
    let yrTotal = 0;
    const bySource = {};
    yearEarnings.forEach((t) => {
      yrTotal += t.amount;
      const cat = t.category || 'Other';
      bySource[cat] = (bySource[cat] || 0) + t.amount;
    });
    const top = Object.entries(bySource).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';
    return { totalForYear: yrTotal, topSourceYear: top };
  }, [yearEarnings]);

  const { runningWeekTotal, runningWeekRange } = useMemo(() => {
    const now = new Date();
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
    const total = allEarnings
      .filter((t) => {
        const d = parseISO(t.date);
        return d >= weekStart && d <= weekEnd;
      })
      .reduce((sum, t) => sum + t.amount, 0);
    return {
      runningWeekTotal: total,
      runningWeekRange: `${format(weekStart, 'MMM d')} - ${format(weekEnd, 'MMM d, yyyy')}`,
    };
  }, [allEarnings]);

  // Daily totals map for calendar view
  const { dailyTotals, dailyItems } = useMemo(() => {
    const totals = {};
    const items = {};
    yearEarnings.forEach((exp) => {
      const dateStr = format(parseISO(exp.date), 'yyyy-MM-dd');
      totals[dateStr] = (totals[dateStr] || 0) + exp.amount;
      if (!items[dateStr]) items[dateStr] = [];
      items[dateStr].push(exp);
    });
    return { dailyTotals: totals, dailyItems: items };
  }, [yearEarnings]);

  const months = useMemo(() => {
    const start = startOfYear(new Date(currentYear, 0, 1));
    const end = endOfYear(new Date(currentYear, 0, 1));
    return eachMonthOfInterval({ start, end });
  }, [currentYear]);

  // Monthly data for Monthly view
  const monthlyData = useMemo(() => {
    return months.map((monthDate) => {
      const monthIndex = monthDate.getMonth();
      const items = yearEarnings.filter((t) => parseISO(t.date).getMonth() === monthIndex);
      const total = items.reduce((sum, t) => sum + t.amount, 0);
      const bySource = {};
      items.forEach((t) => {
        const cat = t.category || 'Other';
        bySource[cat] = (bySource[cat] || 0) + t.amount;
      });
      const topSource = Object.entries(bySource).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
      return {
        monthDate,
        name: format(monthDate, 'MMMM'),
        total,
        count: items.length,
        topSource,
        items,
      };
    });
  }, [months, yearEarnings]);

  // Weekly data grouped by month for Weekly view
  const weeklyGroupedByMonth = useMemo(() => {
    const start = startOfYear(new Date(currentYear, 0, 1));
    const end = endOfYear(new Date(currentYear, 0, 1));
    const weeks = eachWeekOfInterval({ start, end }, { weekStartsOn: 1 });
    const grouped = {};

    weeks.forEach((weekStart, index) => {
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
      const weekIncomes = allEarnings.filter((exp) => {
        const expDate = parseISO(exp.date);
        return expDate >= weekStart && expDate <= weekEnd;
      });

      const weekTotal = weekIncomes.reduce((sum, exp) => sum + exp.amount, 0);
      const middleDay = addDays(weekStart, 3);
      const monthName = format(middleDay, 'MMMM');

      if (!grouped[monthName]) grouped[monthName] = [];
      grouped[monthName].push({
        weekStart,
        weekEnd,
        total: weekTotal,
        count: weekIncomes.length,
        items: weekIncomes,
        weekNumber: index + 1,
      });
    });

    return grouped;
  }, [currentYear, allEarnings]);

  // Sources & filtered list for All History view
  const sources = useMemo(() => {
    const unique = new Set(allEarnings.map((t) => t.category || 'Other'));
    return ['All', ...Array.from(unique)];
  }, [allEarnings]);

  const filteredEarnings = useMemo(() => {
    return allEarnings.filter((t) => {
      const cat = t.category || 'Other';
      if (selectedSource !== 'All' && cat !== selectedSource) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const descMatch = (t.description || '').toLowerCase().includes(q);
        const catMatch = cat.toLowerCase().includes(q);
        if (!descMatch && !catMatch) return false;
      }
      return true;
    });
  }, [allEarnings, selectedSource, searchQuery]);

  // Keep selectedPeriod items in sync after edits/deletes
  const activePeriodItems = useMemo(() => {
    if (!selectedPeriod) return [];
    const idSet = new Set(selectedPeriod.items.map((i) => i._id));
    return allEarnings.filter((t) => {
      if (selectedPeriod.dateStr) {
        return format(parseISO(t.date), 'yyyy-MM-dd') === selectedPeriod.dateStr;
      }
      if (selectedPeriod.startDate && selectedPeriod.endDate) {
        const d = parseISO(t.date);
        return d >= selectedPeriod.startDate && d <= selectedPeriod.endDate;
      }
      return idSet.has(t._id);
    });
  }, [selectedPeriod, allEarnings]);

  const getEarningColorClass = (amount) => {
    if (!amount) {
      return 'bg-black/5 dark:bg-black/20 hover:bg-black/10 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300';
    }
    if (amount < 500) {
      return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30';
    }
    if (amount <= 2000) {
      return 'bg-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/40 border border-emerald-500/45';
    }
    return 'bg-emerald-500/45 text-emerald-900 dark:text-emerald-100 hover:bg-emerald-500/55 border border-emerald-500/60 font-semibold';
  };

  const formatCompactAmount = (amount) => {
    if (!amount) return '';
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
    if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}k`;
    return `₹${Math.round(amount)}`;
  };

  const formatDateLabel = (dateStr) => {
    const d = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const renderEarningRow = (tx) => (
    <div
      key={tx._id}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/5 hover:bg-black/[0.04] dark:hover:bg-white/[0.04] transition-colors"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500 shrink-0">
          <MdArrowUpward size={20} />
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">{tx.description}</p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium">
              {tx.category || 'Other'}
            </span>
            <span>•</span>
            <span>{formatDateLabel(tx.date)}</span>
            {tx.time && (
              <>
                <span>•</span>
                <span>{formatTime12Hour(tx.time)}</span>
              </>
            )}
            {tx.paymentMethod && (
              <>
                <span>•</span>
                <span>{tx.paymentMethod}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-12 sm:pl-0">
        <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
          +₹{tx.amount.toFixed(2)}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setEditingItem(tx)}
            className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-500/10 rounded-lg transition-colors"
            title="Edit"
          >
            <MdEdit size={18} />
          </button>
          <button
            onClick={() => setItemToDelete(tx)}
            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
            title="Delete"
          >
            <MdDelete size={18} />
          </button>
        </div>
      </div>
    </div>
  );

  const renderCalendarMonth = (monthDate) => {
    const start = startOfMonth(monthDate);
    const end = endOfMonth(monthDate);
    const days = eachDayOfInterval({ start, end });
    const startDayOfWeek = getDay(start);

    const monthTotal = days.reduce((sum, day) => {
      const dateStr = format(day, 'yyyy-MM-dd');
      return sum + (dailyTotals[dateStr] || 0);
    }, 0);

    const padding = Array(startDayOfWeek).fill(null);
    const isCurrentMonth = format(monthDate, 'yyyy-MM') === format(new Date(), 'yyyy-MM');

    return (
      <div
        key={monthDate.toISOString()}
        ref={isCurrentMonth ? currentMonthRef : null}
        className={`glass-panel p-4 transition-colors ${
          isCurrentMonth
            ? 'border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.15)] bg-emerald-500/5'
            : 'hover:border-black/20 dark:hover:border-white/20'
        }`}
      >
        <div className="mb-3 text-center">
          <h3
            onClick={() =>
              setSelectedPeriod({
                title: format(monthDate, 'MMMM yyyy'),
                subtitle: 'Monthly Earnings',
                startDate: start,
                endDate: end,
                items: monthlyData[monthDate.getMonth()]?.items || [],
              })
            }
            className={`text-lg font-bold cursor-pointer hover:underline ${
              isCurrentMonth ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'
            }`}
          >
            {format(monthDate, 'MMMM')}
          </h3>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
            Total: ₹{monthTotal.toFixed(2)}
          </p>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-2 text-center text-xs text-slate-600 dark:text-slate-500 font-medium">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {padding.map((_, i) => (
            <div key={`pad-${i}`} className="aspect-square"></div>
          ))}
          {days.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const amount = dailyTotals[dateStr];
            const isToday = dateStr === format(new Date(), 'yyyy-MM-dd');
            const compactAmount = formatCompactAmount(amount);

            return (
              <button
                key={dateStr}
                onClick={() =>
                  setSelectedPeriod({
                    title: format(day, 'MMMM d, yyyy'),
                    subtitle: 'Daily Earnings',
                    dateStr,
                    items: dailyItems[dateStr] || [],
                  })
                }
                className={`aspect-square rounded-md flex flex-col items-center justify-center transition-all duration-200 hover:scale-110 ${getEarningColorClass(
                  amount
                )} ${
                  isToday
                    ? 'ring-2 ring-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.5)] z-10 font-bold'
                    : ''
                }`}
                title={`${format(day, 'MMM d, yyyy')}${amount ? `: +₹${amount.toFixed(2)}` : ''}${
                  isToday ? ' (Today)' : ''
                }`}
              >
                <span className={`text-sm sm:text-base leading-none ${amount ? 'mb-0.5' : ''}`}>
                  {format(day, 'd')}
                </span>
                {amount > 0 && (
                  <span className="text-[9px] sm:text-[10px] leading-tight px-1 font-medium opacity-90">
                    {compactAmount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  if (loading) {
    return <div className="text-center py-10 text-slate-500 dark:text-slate-400 animate-pulse">Loading earnings...</div>;
  }

  const tabs = [
    { id: 'calendar', label: 'Calendar (Day)', icon: <MdCalendarToday size={18} /> },
    { id: 'weekly', label: 'Weekly', icon: <MdViewWeek size={18} /> },
    { id: 'monthly', label: 'Monthly', icon: <MdCalendarMonth size={18} /> },
    { id: 'list', label: 'All History', icon: <MdList size={18} /> },
  ];

  return (
    <div className="pb-12 max-w-7xl mx-auto">
      {/* Header Section */}
      <div className="glass-panel p-6 sm:p-8 mb-6 relative overflow-hidden flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <MdTrendingUp size={28} className="text-emerald-500" />
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-slate-100">Earnings</h1>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-5">
            Day, weekly, and monthly earnings history (excluding Outside Money).
          </p>

          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              This Week ({runningWeekRange})
            </p>
            <h2 className="text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
              ₹{runningWeekTotal.toFixed(2)}
            </h2>
          </div>
        </div>

        <div className="relative z-10 w-full sm:w-auto flex flex-col sm:items-end gap-3">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-xl font-semibold transition-all shadow-lg shadow-emerald-500/30 hover:shadow-emerald-500/40 hover:-translate-y-0.5"
          >
            <MdAdd size={22} />
            <span>Add Money</span>
          </button>

          {viewMode !== 'list' && (
            <div className="flex items-center justify-center gap-4 glass-panel p-1 self-stretch sm:self-auto">
              <button
                onClick={() => setCurrentYear((y) => y - 1)}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-black/10 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 rounded-md transition-colors"
              >
                <MdChevronLeft size={22} />
              </button>
              <span className="text-lg font-bold text-slate-800 dark:text-slate-200 w-14 text-center">
                {currentYear}
              </span>
              <button
                onClick={() => setCurrentYear((y) => y + 1)}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-black/10 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 rounded-md transition-colors"
              >
                <MdChevronRight size={22} />
              </button>
            </div>
          )}
        </div>

        <div className="absolute -right-20 -top-20 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -left-20 -bottom-20 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-6">
        <div className="glass-panel p-5 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500">
            <MdArrowUpward size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mb-1">{currentYear} Earnings</p>
            <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">₹{totalForYear.toFixed(2)}</h3>
          </div>
        </div>

        <div className="glass-panel p-5 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500">
            <MdReceipt size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mb-1">{currentYear} Entries</p>
            <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">{yearEarnings.length}</h3>
          </div>
        </div>

        <div className="glass-panel p-5 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-purple-500/10 text-purple-500">
            <MdCategory size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mb-1">Top Source ({currentYear})</p>
            <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 capitalize">{topSourceYear}</h3>
          </div>
        </div>
      </div>

      {/* View Mode Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 glass-panel p-1.5 w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setViewMode((prev) => (prev === tab.id ? null : tab.id))}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              viewMode === tab.id
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                : 'text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 1. CALENDAR (DAY-WISE) VIEW */}
      {viewMode === 'calendar' && (
        <div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {months.map(renderCalendarMonth)}
          </div>

          <div className="mt-8 p-4 glass-panel flex flex-wrap items-center justify-center gap-x-8 gap-y-4 text-sm text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-black/5 dark:bg-black/20 border border-black/10 dark:border-white/10"></div>
              No Earnings
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-emerald-500/15 border border-emerald-500/30"></div>
              &lt; ₹500
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-emerald-500/30 border border-emerald-500/45"></div>
              ₹500 - ₹2,000
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-emerald-500/45 border border-emerald-500/60"></div>
              &gt; ₹2,000
            </div>
          </div>
        </div>
      )}

      {/* 2. WEEKLY VIEW */}
      {viewMode === 'weekly' && (
        <div className="space-y-8">
          {Object.entries(weeklyGroupedByMonth).map(([month, monthWeeks]) => (
            <div
              key={month}
              className="glass-panel p-6 md:p-8 rounded-2xl shadow-sm border border-black/10 dark:border-white/10"
            >
              <div className="flex items-center mb-6">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">{month}</h2>
                <div className="ml-6 h-px bg-black/10 dark:bg-white/10 flex-grow"></div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                {monthWeeks.map((week) => {
                  const today = new Date();
                  const isCurrent = isSameWeek(week.weekStart, today, { weekStartsOn: 1 });
                  const isFuture = week.weekStart > endOfWeek(today, { weekStartsOn: 1 });
                  const hasEarnings = week.total > 0;

                  return (
                    <button
                      key={week.weekStart.toISOString()}
                      ref={isCurrent ? currentWeekRef : null}
                      onClick={() =>
                        setSelectedPeriod({
                          title: `${format(week.weekStart, 'MMM d')} - ${format(week.weekEnd, 'MMM d, yyyy')}`,
                          subtitle: `Week ${week.weekNumber} Earnings`,
                          startDate: week.weekStart,
                          endDate: week.weekEnd,
                          items: week.items,
                        })
                      }
                      className={`text-left glass-panel p-5 shadow-sm relative overflow-hidden flex justify-between items-center transition-all hover:-translate-y-0.5 ${
                        isCurrent
                          ? 'bg-emerald-500/5 border-emerald-500/40 shadow-[0_0_15px_rgba(16,185,129,0.12)]'
                          : isFuture
                          ? 'opacity-60 border-dashed border-black/10 dark:border-white/10'
                          : 'border-black/5 dark:border-white/5 hover:border-emerald-500/30'
                      }`}
                    >
                      {isCurrent && (
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-emerald-500 text-white text-[10px] font-bold px-3 py-0.5 rounded-b-lg shadow-sm">
                          CURRENT WEEK
                        </div>
                      )}

                      <div>
                        <p
                          className={`text-sm font-medium mb-1.5 ${
                            isCurrent ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {format(week.weekStart, 'MMM d')} - {format(week.weekEnd, 'MMM d, yyyy')}
                        </p>
                        {hasEarnings ? (
                          <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                            +₹{week.total.toFixed(2)}
                          </h3>
                        ) : (
                          <h3 className="text-base font-medium text-slate-500 dark:text-slate-400">
                            {isFuture ? 'Yet to earn' : 'No earnings'}
                          </h3>
                        )}
                      </div>

                      <div className="text-right">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {week.count} {week.count === 1 ? 'entry' : 'entries'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. MONTHLY VIEW */}
      {viewMode === 'monthly' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {monthlyData.map((m) => {
            const isCurrentMonth = format(m.monthDate, 'yyyy-MM') === format(new Date(), 'yyyy-MM');
            const start = startOfMonth(m.monthDate);
            const end = endOfMonth(m.monthDate);

            return (
              <button
                key={m.name}
                onClick={() =>
                  setSelectedPeriod({
                    title: `${m.name} ${currentYear}`,
                    subtitle: 'Monthly Earnings',
                    startDate: start,
                    endDate: end,
                    items: m.items,
                  })
                }
                className={`text-left glass-panel p-5 transition-all hover:-translate-y-0.5 ${
                  isCurrentMonth
                    ? 'border-emerald-500/50 bg-emerald-500/5 shadow-[0_0_15px_rgba(16,185,129,0.15)]'
                    : 'hover:border-emerald-500/30'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <h3
                    className={`text-lg font-bold ${
                      isCurrentMonth ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {m.name}
                  </h3>
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                    {m.count} {m.count === 1 ? 'entry' : 'entries'}
                  </span>
                </div>

                <p
                  className={`text-2xl font-bold mb-2 ${
                    m.total > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  +₹{m.total.toFixed(2)}
                </p>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Top source: <span className="font-medium text-slate-700 dark:text-slate-300">{m.topSource}</span>
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* 4. ALL HISTORY LIST VIEW */}
      {viewMode === 'list' && (
        <div>
          {allEarnings.length > 0 && (
            <div className="glass-panel p-4 mb-6 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <MdSearch size={20} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by description or source..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-slate-800 dark:text-slate-100 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <select
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
                className="px-4 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-slate-800 dark:text-slate-100 text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {sources.map((src) => (
                  <option key={src} value={src} className="bg-white dark:bg-slate-900">
                    {src === 'All' ? 'All Sources' : src}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="glass-panel p-4 sm:p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <MdTrendingUp size={24} className="text-emerald-500" />
                <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">All Earnings History</h2>
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {filteredEarnings.length} {filteredEarnings.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {allEarnings.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-4 text-emerald-500">
                  <MdTrendingUp size={32} />
                </div>
                <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-200 mb-2">No earnings recorded yet</h3>
                <p className="text-slate-500 dark:text-slate-400 mb-6 max-w-sm mx-auto">
                  Money you add to your wallet (except Outside Money) will appear here.
                </p>
                <button
                  onClick={() => setIsAddModalOpen(true)}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-medium transition-colors"
                >
                  Add Money
                </button>
              </div>
            ) : filteredEarnings.length === 0 ? (
              <div className="text-center py-10 text-slate-500 dark:text-slate-400">
                No earnings match your current filter.
              </div>
            ) : (
              <div className="space-y-3">{filteredEarnings.map(renderEarningRow)}</div>
            )}
          </div>
        </div>
      )}

      {/* Period Detail Modal (when clicking a day, week, or month) */}
      {selectedPeriod && (
        <div
          onClick={() => setSelectedPeriod(null)}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-40"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel bg-white/95 dark:bg-[#131722]/95 w-full max-w-2xl max-h-[85vh] flex flex-col p-6 relative"
          >
            <div className="flex items-start justify-between gap-4 mb-4 pb-4 border-b border-black/10 dark:border-white/10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  {selectedPeriod.subtitle}
                </p>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                  {selectedPeriod.title}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Total:{' '}
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    +₹{activePeriodItems.reduce((sum, t) => sum + t.amount, 0).toFixed(2)}
                  </span>{' '}
                  • {activePeriodItems.length} {activePeriodItems.length === 1 ? 'entry' : 'entries'}
                </p>
              </div>
              <button
                onClick={() => setSelectedPeriod(null)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-black/5 dark:hover:bg-white/5"
              >
                <MdClose size={22} />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 pr-1">
              {activePeriodItems.length === 0 ? (
                <div className="text-center py-10 text-slate-500 dark:text-slate-400">
                  No earnings recorded for this period.
                </div>
              ) : (
                activePeriodItems.map(renderEarningRow)
              )}
            </div>
          </div>
        </div>
      )}

      {isAddModalOpen && <AddMoneyModal onClose={() => setIsAddModalOpen(false)} />}
      {editingItem && <AddMoneyModal income={editingItem} onClose={() => setEditingItem(null)} />}
      <ConfirmModal
        isOpen={Boolean(itemToDelete)}
        onClose={() => setItemToDelete(null)}
        onConfirm={() => {
          if (itemToDelete) deleteExpense(itemToDelete._id);
        }}
        title="Delete Earning Entry"
        message={
          itemToDelete
            ? `Are you sure you want to delete "${itemToDelete.description}" (₹${itemToDelete.amount.toFixed(2)})?`
            : ''
        }
      />
    </div>
  );
};

export default Earnings;
