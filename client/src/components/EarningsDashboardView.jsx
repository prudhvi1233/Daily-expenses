import React, { useMemo, useState } from 'react';
import {
  MdToday,
  MdDateRange,
  MdCalendarMonth,
  MdAnalytics,
  MdArrowForward,
  MdTrendingUp,
  MdAccountBalanceWallet,
  MdEmojiEvents,
  MdCategory
} from 'react-icons/md';
import {
  format,
  parseISO,
  startOfWeek,
  endOfWeek,
  addDays,
  subWeeks,
  eachMonthOfInterval,
  startOfYear,
  endOfYear
} from 'date-fns';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie
} from 'recharts';
import SummaryCard from './SummaryCard';

const CATEGORY_COLORS = ['#10b981', '#14b8a6', '#f59e0b', '#3b82f6', '#8b5cf6', '#ec4899', '#ef4444'];

const getDateKey = (rawDate) => {
  if (!rawDate) return '';
  if (typeof rawDate === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(rawDate)) return rawDate.slice(0, 10);
    return format(parseISO(rawDate), 'yyyy-MM-dd');
  }
  return format(new Date(rawDate), 'yyyy-MM-dd');
};

const getDailyEarningsBarColor = (amount) => {
  if (!amount) return '#334155';
  if (amount < 300) return '#ef4444';
  if (amount <= 500) return '#f59e0b';
  return '#10b981';
};

const getDailyEarningsTextClass = (amount) => {
  if (!amount) return 'text-slate-800 dark:text-slate-100';
  if (amount < 300) return 'text-red-500 dark:text-red-400';
  if (amount <= 500) return 'text-amber-500 dark:text-amber-400';
  return 'text-emerald-500 dark:text-emerald-400';
};

const EarningsDashboardView = ({ expenses, summaries, navigate }) => {
  const [chartPeriod, setChartPeriod] = useState('daily'); // 'daily' | 'weekly' | 'monthly' | 'yearly'

  const earningsRecords = useMemo(() => {
    return (expenses || [])
      .filter((t) => t.type === 'income' && t.category !== 'Outside Money')
      .sort((a, b) => {
        const dA = `${getDateKey(a.date)}T${a.time || '00:00'}`;
        const dB = `${getDateKey(b.date)}T${b.time || '00:00'}`;
        return dB.localeCompare(dA);
      });
  }, [expenses]);

  const dailySeries = useMemo(() => {
    const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(weekStart, i);
      const key = format(d, 'yyyy-MM-dd');
      const total = earningsRecords
        .filter((r) => getDateKey(r.date) === key)
        .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
      return { name: format(d, 'EEE'), amount: total };
    });
  }, [earningsRecords]);

  const weeklySeries = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, idx) => {
      const offset = 5 - idx;
      const wStart = startOfWeek(subWeeks(now, offset), { weekStartsOn: 1 });
      const wEnd = endOfWeek(wStart, { weekStartsOn: 1 });
      const startKey = format(wStart, 'yyyy-MM-dd');
      const endKey = format(wEnd, 'yyyy-MM-dd');
      const total = earningsRecords
        .filter((r) => {
          const k = getDateKey(r.date);
          return k >= startKey && k <= endKey;
        })
        .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
      return { name: format(wStart, 'MMM d'), amount: total };
    });
  }, [earningsRecords]);

  const monthlySeries = useMemo(() => {
    const now = new Date();
    const months = eachMonthOfInterval({ start: startOfYear(now), end: endOfYear(now) });
    return months.map((m) => {
      const prefix = format(m, 'yyyy-MM');
      const total = earningsRecords
        .filter((r) => getDateKey(r.date).startsWith(prefix))
        .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
      return { name: format(m, 'MMM'), amount: total };
    });
  }, [earningsRecords]);

  const yearlySeries = useMemo(() => {
    const byYear = {};
    earningsRecords.forEach((r) => {
      const yr = getDateKey(r.date).slice(0, 4);
      if (!yr) return;
      byYear[yr] = (byYear[yr] || 0) + (Number(r.amount) || 0);
    });
    const currentYr = String(new Date().getFullYear());
    if (!byYear[currentYr]) byYear[currentYr] = 0;
    return Object.keys(byYear)
      .sort()
      .map((yr) => ({ name: yr, amount: byYear[yr] }));
  }, [earningsRecords]);

  const activeChart = useMemo(() => {
    if (chartPeriod === 'weekly') return { data: weeklySeries, subtitle: 'Last 6 Weeks' };
    if (chartPeriod === 'monthly') return { data: monthlySeries, subtitle: `${new Date().getFullYear()} Monthly` };
    if (chartPeriod === 'yearly') return { data: yearlySeries, subtitle: 'Yearly Totals' };
    return { data: dailySeries, subtitle: 'This Week (Mon - Sun)' };
  }, [chartPeriod, dailySeries, weeklySeries, monthlySeries, yearlySeries]);

  const activeChartTotal = useMemo(
    () => activeChart.data.reduce((sum, item) => sum + item.amount, 0),
    [activeChart]
  );

  const categoryBreakdown = useMemo(() => {
    const totals = {};
    let grandTotal = 0;
    earningsRecords.forEach((r) => {
      const cat = r.category || 'Other';
      const amt = Number(r.amount) || 0;
      totals[cat] = (totals[cat] || 0) + amt;
      grandTotal += amt;
    });
    return Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value], idx) => ({
        name,
        value,
        percent: grandTotal > 0 ? Math.round((value / grandTotal) * 100) : 0,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
      }));
  }, [earningsRecords]);

  const stats = useMemo(() => {
    const count = earningsRecords.length;
    const total = earningsRecords.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const highest = earningsRecords.reduce((m, r) => Math.max(m, Number(r.amount) || 0), 0);
    const average = count > 0 ? total / count : 0;
    const topSource = categoryBreakdown[0]?.name || 'N/A';
    return { count, highest, average, topSource };
  }, [earningsRecords, categoryBreakdown]);

  const recentEarnings = earningsRecords.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* 4 Earnings Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
        <SummaryCard
          title="Today"
          amount={summaries.earningsToday}
          icon={<MdToday className="text-emerald-400" />}
          colorClass="bg-emerald-500/10 border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)]"
          amountClass={getDailyEarningsTextClass(summaries.earningsToday)}
        />
        <SummaryCard
          title="This Week"
          amount={summaries.earningsWeek}
          icon={<MdDateRange className="text-teal-400" />}
          colorClass="bg-teal-500/10 border border-teal-500/20 shadow-[0_0_15px_rgba(20,184,166,0.1)]"
          amountClass="text-emerald-600 dark:text-emerald-400"
        />
        <SummaryCard
          title="This Month"
          amount={summaries.earningsMonth}
          icon={<MdCalendarMonth className="text-amber-400" />}
          colorClass="bg-amber-500/10 border border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.1)]"
          amountClass="text-emerald-600 dark:text-emerald-400"
        />
        <SummaryCard
          title="This Year"
          amount={summaries.earningsYear}
          icon={<MdAnalytics className="text-emerald-400" />}
          colorClass="bg-emerald-500/10 border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)]"
          amountClass="text-emerald-600 dark:text-emerald-400"
        />
      </div>

      {/* Earnings Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Earnings Trend Graph (Daily / Weekly / Monthly / Yearly) */}
        <div className="glass-panel p-4 sm:p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100">Earnings Overview</h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{activeChart.subtitle}</p>
            </div>
            <div className="inline-flex items-center p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 self-start sm:self-auto">
              {['daily', 'weekly', 'monthly', 'yearly'].map((period) => (
                <button
                  key={period}
                  type="button"
                  onClick={() => setChartPeriod(period)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-colors ${
                    chartPeriod === period
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between mb-3 px-1">
            {chartPeriod === 'daily' ? (
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>&lt; ₹300</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>₹300 - ₹500</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>&gt; ₹500</span>
              </div>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">Period Total</span>
            )}
            <p className="text-sm sm:text-base font-bold text-emerald-500">₹{activeChartTotal.toFixed(2)}</p>
          </div>

          <div className="w-full h-[210px] sm:h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeChart.data} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff15" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} dy={8} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} tickFormatter={(v) => `₹${v}`} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)' }}
                  itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                  formatter={(value) => [`₹${Number(value).toFixed(2)}`, 'Earned']}
                />
                <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={38}>
                  {activeChart.data.map((entry, idx) => (
                    <Cell
                      key={`bar-${idx}`}
                      fill={chartPeriod === 'daily' ? getDailyEarningsBarColor(entry.amount) : '#10b981'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Earnings Category Breakdown */}
        <div className="glass-panel p-4 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100">Earnings by Source</h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Category distribution</p>
            </div>
            <MdCategory size={20} className="text-emerald-400" />
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-10 text-sm text-slate-500 dark:text-slate-400">
              No earnings recorded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center flex-1">
              <div className="h-[180px] sm:h-[210px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {categoryBreakdown.map((entry, idx) => (
                        <Cell key={`slice-${idx}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '10px', color: '#fff' }}
                      itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                      formatter={(val) => [`₹${Number(val).toFixed(2)}`, 'Earned']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1 custom-scrollbar">
                {categoryBreakdown.map((cat) => (
                  <div key={cat.name} className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }}></span>
                      <span className="text-slate-700 dark:text-slate-200 font-medium truncate">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-slate-400 text-[11px]">{cat.percent}%</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">₹{cat.value.toFixed(0)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Earnings Statistics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="glass-panel p-3.5 sm:p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400"><MdTrendingUp size={18} /></div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Entries</p>
            <p className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">{stats.count}</p>
          </div>
        </div>
        <div className="glass-panel p-3.5 sm:p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400"><MdAccountBalanceWallet size={18} /></div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Average</p>
            <p className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 truncate">₹{stats.average.toFixed(2)}</p>
          </div>
        </div>
        <div className="glass-panel p-3.5 sm:p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400"><MdEmojiEvents size={18} /></div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Highest</p>
            <p className="text-sm sm:text-base font-bold text-emerald-500 truncate">₹{stats.highest.toFixed(2)}</p>
          </div>
        </div>
        <div className="glass-panel p-3.5 sm:p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400"><MdCategory size={18} /></div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Top Source</p>
            <p className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 truncate">{stats.topSource}</p>
          </div>
        </div>
      </div>

      {/* Recent Earnings */}
      <div className="glass-panel p-4 sm:p-6">
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-lg sm:text-2xl font-bold text-slate-800 dark:text-slate-100">Recent Earnings</h2>
          <button
            type="button"
            onClick={() => navigate('/dashboard/earnings')}
            className="text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 transition-colors flex items-center gap-1"
          >
            View All <MdArrowForward size={16} />
          </button>
        </div>

        {recentEarnings.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-slate-500 dark:text-slate-400 text-sm">No recent earnings found.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentEarnings.map((item) => {
              const dateKey = getDateKey(item.date);
              return (
                <div
                  key={item._id}
                  className="flex items-center justify-between p-3 sm:p-4 rounded-xl bg-white/50 dark:bg-black/20 border border-black/5 dark:border-white/5"
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-emerald-500/10 text-emerald-500 flex-shrink-0">
                      <MdTrendingUp size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 dark:text-slate-100 truncate text-sm sm:text-base">{item.description}</p>
                      <p className="text-[10px] sm:text-xs text-slate-500 truncate flex gap-1 items-center mt-0.5">
                        <span className="bg-black/5 dark:bg-white/5 px-1.5 py-0.5 rounded font-medium">{item.category || 'Other'}</span>
                        <span className="opacity-50">•</span>
                        <span>{dateKey ? format(parseISO(dateKey), 'MMM dd') : 'Today'}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex-shrink-0 text-right ml-3">
                    <p className={`font-black text-sm sm:text-base ${getDailyEarningsTextClass(item.amount)}`}>
                      +₹{Number(item.amount).toFixed(2)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default EarningsDashboardView;
