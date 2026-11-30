import React, { useContext, useMemo, useState } from 'react';
import { ExpenseContext } from '../context/ExpenseContext';
import { ThemeContext } from '../context/ThemeContext';
import {
  differenceInCalendarDays,
  eachMonthOfInterval,
  startOfYear,
  endOfYear,
  startOfWeek,
  endOfWeek,
  subWeeks,
  format,
  parseISO,
} from 'date-fns';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { MdChevronLeft, MdChevronRight } from 'react-icons/md';

const StatCard = ({ title, value, valueClass = 'text-slate-800 dark:text-slate-100' }) => (
  <div className="glass-panel p-6">
    <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mb-2">{title}</p>
    <h3 className={`text-2xl font-bold ${valueClass}`}>{value}</h3>
  </div>
);

const Analytics = () => {
  const { expenses, loading } = useContext(ExpenseContext);
  const { theme } = useContext(ThemeContext);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const isDark = theme === 'dark';
  const textColor = isDark ? '#f8fafc' : '#1e293b';
  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? '#334155' : '#e2e8f0';
  const tooltipBg = isDark ? '#1e293b' : '#ffffff';
  const tooltipBorder = isDark ? '#334155' : '#e2e8f0';

  const { onlyExpenses, onlyEarnings } = useMemo(() => {
    const exp = expenses.filter((e) => !e.type || e.type === 'expense');
    const earn = expenses.filter((e) => e.type === 'income' && e.category !== 'Outside Money');
    return { onlyExpenses: exp, onlyEarnings: earn };
  }, [expenses]);

  const stats = useMemo(() => {
    if (onlyExpenses.length === 0) return null;

    let total = 0;
    const catMap = {};

    let minDate = new Date(onlyExpenses[0].date);
    let maxDate = new Date(onlyExpenses[0].date);

    onlyExpenses.forEach((exp) => {
      total += exp.amount;
      catMap[exp.category] = (catMap[exp.category] || 0) + exp.amount;

      const expDate = new Date(exp.date);
      if (expDate < minDate) minDate = expDate;
      if (expDate > maxDate) maxDate = expDate;
    });

    const elapsedDays = Math.max(1, differenceInCalendarDays(maxDate, minDate) + 1);
    const avgDaily = total / elapsedDays;
    const avgWeekly = total / (elapsedDays / 7);
    const avgMonthly = avgDaily * 30.44;

    const categoryBreakdown = Object.entries(catMap).sort((a, b) => b[1] - a[1]);

    return {
      avgDaily,
      avgWeekly,
      avgMonthly,
      categoryBreakdown,
    };
  }, [onlyExpenses]);

  // Weekly comparison (last 8 weeks including current week)
  const weeklyComparison = useMemo(() => {
    const now = new Date();
    const currentWeekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weeks = [];

    for (let i = 7; i >= 0; i--) {
      const wStart = subWeeks(currentWeekStart, i);
      const wEnd = endOfWeek(wStart, { weekStartsOn: 1 });

      const expTotal = onlyExpenses
        .filter((e) => {
          const d = parseISO(e.date);
          return d >= wStart && d <= wEnd;
        })
        .reduce((sum, e) => sum + e.amount, 0);

      const earnTotal = onlyEarnings
        .filter((e) => {
          const d = parseISO(e.date);
          return d >= wStart && d <= wEnd;
        })
        .reduce((sum, e) => sum + e.amount, 0);

      weeks.push({
        label: i === 0 ? 'This Week' : format(wStart, 'MMM d'),
        fullRange: `${format(wStart, 'MMM d')} - ${format(wEnd, 'MMM d')}`,
        Earnings: earnTotal,
        Expenses: expTotal,
        Net: earnTotal - expTotal,
      });
    }

    return weeks;
  }, [onlyExpenses, onlyEarnings]);

  // Monthly comparison for selectedYear (Jan - Dec)
  const monthlyComparison = useMemo(() => {
    const months = eachMonthOfInterval({
      start: startOfYear(new Date(selectedYear, 0, 1)),
      end: endOfYear(new Date(selectedYear, 0, 1)),
    });

    return months.map((mDate) => {
      const mIdx = mDate.getMonth();

      const expTotal = onlyExpenses
        .filter((e) => {
          const d = parseISO(e.date);
          return d.getFullYear() === selectedYear && d.getMonth() === mIdx;
        })
        .reduce((sum, e) => sum + e.amount, 0);

      const earnTotal = onlyEarnings
        .filter((e) => {
          const d = parseISO(e.date);
          return d.getFullYear() === selectedYear && d.getMonth() === mIdx;
        })
        .reduce((sum, e) => sum + e.amount, 0);

      return {
        label: format(mDate, 'MMM'),
        fullMonth: format(mDate, 'MMMM yyyy'),
        Earnings: earnTotal,
        Expenses: expTotal,
        Net: earnTotal - expTotal,
      };
    });
  }, [onlyExpenses, onlyEarnings, selectedYear]);

  const yearTotals = useMemo(() => {
    const earnings = monthlyComparison.reduce((s, m) => s + m.Earnings, 0);
    const spent = monthlyComparison.reduce((s, m) => s + m.Expenses, 0);
    return { earnings, spent, net: earnings - spent };
  }, [monthlyComparison]);

  const currentWeekSummary = weeklyComparison[weeklyComparison.length - 1] || {
    Earnings: 0,
    Expenses: 0,
    Net: 0,
    fullRange: '',
  };

  const currentMonthSummary = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    const expTotal = onlyExpenses
      .filter((e) => {
        const d = parseISO(e.date);
        return d.getFullYear() === curYear && d.getMonth() === curMonth;
      })
      .reduce((sum, e) => sum + e.amount, 0);

    const earnTotal = onlyEarnings
      .filter((e) => {
        const d = parseISO(e.date);
        return d.getFullYear() === curYear && d.getMonth() === curMonth;
      })
      .reduce((sum, e) => sum + e.amount, 0);

    return {
      label: format(now, 'MMMM yyyy'),
      Earnings: earnTotal,
      Expenses: expTotal,
      Net: earnTotal - expTotal,
    };
  }, [onlyExpenses, onlyEarnings]);

  if (loading) {
    return <div className="text-center py-10 text-slate-500 dark:text-slate-400 animate-pulse">Loading analytics...</div>;
  }

  if (onlyExpenses.length === 0 && onlyEarnings.length === 0) {
    return <div className="text-center py-10 text-slate-500 dark:text-slate-400">Not enough data for analytics.</div>;
  }

  return (
    <div className="pb-12">
      <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 mb-8">Analytics Insights</h1>

      {/* Averages Section */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <StatCard title="Avg. Daily Expense" value={`₹${stats.avgDaily.toFixed(2)}`} />
          <StatCard title="Avg. Weekly Expense" value={`₹${stats.avgWeekly.toFixed(2)}`} />
          <StatCard title="Avg. Monthly Expense" value={`₹${stats.avgMonthly.toFixed(2)}`} />
        </div>
      )}

      {/* Expenses vs Earnings Section */}
      <div className="mb-10 space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
              Expenses vs Earnings
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Weekly and monthly comparison (excluding Outside Money).
            </p>
          </div>
          <div className="flex items-center gap-3 glass-panel p-1">
            <button
              onClick={() => setSelectedYear((y) => y - 1)}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-black/10 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 rounded-md transition-colors"
            >
              <MdChevronLeft size={22} />
            </button>
            <span className="text-lg font-bold text-slate-800 dark:text-slate-200 w-14 text-center">
              {selectedYear}
            </span>
            <button
              onClick={() => setSelectedYear((y) => y + 1)}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-black/10 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 rounded-md transition-colors"
            >
              <MdChevronRight size={22} />
            </button>
          </div>
        </div>

        {/* Weekly & Monthly Difference Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              title: 'Weekly Difference',
              subtitle: currentWeekSummary.fullRange || 'This Week',
              earnings: currentWeekSummary.Earnings,
              expenses: currentWeekSummary.Expenses,
            },
            {
              title: 'Monthly Difference',
              subtitle: currentMonthSummary.label,
              earnings: currentMonthSummary.Earnings,
              expenses: currentMonthSummary.Expenses,
            },
          ].map((item) => {
            const isExpenseGreater = item.expenses > item.earnings;
            const diff = item.earnings - item.expenses;
            return (
              <div key={item.title} className="glass-panel p-6 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{item.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.subtitle}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Difference
                    </p>
                    <p
                      className={`text-2xl font-black ${
                        isExpenseGreater
                          ? 'text-red-500 dark:text-red-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {diff >= 0 ? '+' : '-'}₹{Math.abs(diff).toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-3 border-t border-black/10 dark:border-white/10">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-0.5">Total Earnings</p>
                    <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                      ₹{item.earnings.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-0.5">Total Expenses</p>
                    <p className="text-base font-bold text-rose-600 dark:text-rose-400">
                      ₹{item.expenses.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Weekly Expenses vs Earnings */}
          <div className="glass-panel p-6 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  Weekly Comparison (Last 8 Weeks)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  This Week: <span className="text-emerald-500 font-semibold">+₹{currentWeekSummary.Earnings.toFixed(2)}</span>{' '}
                  vs <span className="text-rose-500 font-semibold">-₹{currentWeekSummary.Expenses.toFixed(2)}</span>
                </p>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  currentWeekSummary.Net >= 0
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                }`}
              >
                Net: {currentWeekSummary.Net >= 0 ? '+' : '-'}₹{Math.abs(currentWeekSummary.Net).toFixed(2)}
              </span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyComparison} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="label" stroke={axisColor} tick={{ fill: axisColor, fontSize: 12 }} />
                  <YAxis stroke={axisColor} tick={{ fill: axisColor, fontSize: 12 }} />
                  <RechartsTooltip
                    formatter={(value) => `₹${Number(value).toFixed(2)}`}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullRange || ''}
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '10px',
                    }}
                    itemStyle={{ color: textColor }}
                    cursor={{ fill: gridColor, opacity: 0.3 }}
                  />
                  <Legend wrapperStyle={{ color: textColor }} />
                  <Bar dataKey="Earnings" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Monthly Expenses vs Earnings */}
          <div className="glass-panel p-6 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  Monthly Comparison ({selectedYear})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Earned: <span className="text-emerald-500 font-semibold">+₹{yearTotals.earnings.toFixed(2)}</span>{' '}
                  • Spent: <span className="text-rose-500 font-semibold">-₹{yearTotals.spent.toFixed(2)}</span>
                </p>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  yearTotals.net >= 0
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                }`}
              >
                Net: {yearTotals.net >= 0 ? '+' : '-'}₹{Math.abs(yearTotals.net).toFixed(2)}
              </span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyComparison} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="label" stroke={axisColor} tick={{ fill: axisColor, fontSize: 12 }} />
                  <YAxis stroke={axisColor} tick={{ fill: axisColor, fontSize: 12 }} />
                  <RechartsTooltip
                    formatter={(value) => `₹${Number(value).toFixed(2)}`}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullMonth || ''}
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '10px',
                    }}
                    itemStyle={{ color: textColor }}
                    cursor={{ fill: gridColor, opacity: 0.3 }}
                  />
                  <Legend wrapperStyle={{ color: textColor }} />
                  <Bar dataKey="Earnings" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Category Breakdown Section */}
      {stats && (
        <>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">Category Wise Spending</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {stats.categoryBreakdown.map(([category, amount]) => (
              <div
                key={category}
                className="glass-panel p-4 flex justify-between items-center border border-black/5 dark:border-white/5 shadow-sm hover:shadow-md transition-shadow"
              >
                <span className="font-medium text-slate-700 dark:text-slate-300">{category}</span>
                <span className="font-bold text-blue-600 dark:text-blue-400">₹{amount.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default Analytics;
