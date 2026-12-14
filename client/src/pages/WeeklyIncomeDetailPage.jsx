import React, { useContext, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ExpenseContext } from '../context/ExpenseContext';
import { format, parseISO, eachWeekOfInterval, startOfYear, endOfYear, endOfWeek, eachDayOfInterval } from 'date-fns';
import { MdArrowBack, MdReceipt, MdCategory, MdTrendingUp, MdArrowUpward } from 'react-icons/md';

const WeeklyIncomeDetailPage = () => {
  const { year, week } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { expenses } = useContext(ExpenseContext);

  const parsedYear = parseInt(year, 10);
  const weekIndex = parseInt(week, 10) - 1; // 0-indexed

  const weekInfo = useMemo(() => {
    const start = startOfYear(new Date(parsedYear, 0, 1));
    const end = endOfYear(new Date(parsedYear, 0, 1));
    const weeks = eachWeekOfInterval({ start, end }, { weekStartsOn: 1 });
    const weekStart = weeks[weekIndex];
    if (!weekStart) return null;
    const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
    return { weekStart, weekEnd };
  }, [parsedYear, weekIndex]);

  const { weekIncomes, summary, categoryTotals, dailySubtotals } = useMemo(() => {
    if (!weekInfo) return { weekIncomes: [], summary: {}, categoryTotals: {}, dailySubtotals: [] };
    
    const { weekStart, weekEnd } = weekInfo;
    const filtered = expenses.filter(exp => {
      if (exp.type !== 'income') return false;
      const d = parseISO(exp.date);
      return d >= weekStart && d <= weekEnd;
    });

    const total = filtered.reduce((sum, exp) => sum + exp.amount, 0);
    const count = filtered.length;
    
    const categories = {};
    const dailyTotals = {};
    
    filtered.forEach(exp => {
      const cat = exp.category || 'Other';
      categories[cat] = (categories[cat] || 0) + exp.amount;
      const dStr = format(parseISO(exp.date), 'yyyy-MM-dd');
      dailyTotals[dStr] = (dailyTotals[dStr] || 0) + exp.amount;
    });

    const topCategory = Object.entries(categories).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';
    const highestDayStr = Object.entries(dailyTotals).sort((a, b) => b[1] - a[1])[0]?.[0];
    const highestDay = highestDayStr ? format(parseISO(highestDayStr), 'EEEE') : 'N/A';

    const days = eachDayOfInterval({ start: weekStart, end: weekEnd });
    const subtotals = days.map(d => ({
      date: d,
      dateStr: format(d, 'yyyy-MM-dd'),
      dayName: format(d, 'EEEE'),
      amount: dailyTotals[format(d, 'yyyy-MM-dd')] || 0
    }));

    return { 
      weekIncomes: filtered, 
      summary: { total, count, topCategory, highestDay },
      categoryTotals: categories,
      dailySubtotals: subtotals
    };
  }, [expenses, weekInfo]);

  if (!weekInfo) return <div className="text-slate-900 dark:text-white">Week not found</div>;

  return (
    <div className="pb-8 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate(location.state?.from || '/dashboard/wallet/income-history')} 
            className="p-2 -ml-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition-colors"
          >
            <MdArrowBack size={24} />
          </button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-slate-100">
              {format(weekInfo.weekStart, 'MMMM d')} - {format(weekInfo.weekEnd, 'MMM d, yyyy')}
            </h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1">Week {weekIndex + 1} of {parsedYear}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 mb-8">
        <div className="glass-panel p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
          <div className="p-3 sm:p-4 rounded-xl bg-emerald-500/10 text-emerald-500">
            <MdArrowUpward className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mb-1 truncate">Total Added</p>
            <h3 className="text-lg sm:text-2xl font-bold text-slate-800 dark:text-slate-100 truncate">₹{summary.total?.toFixed(2)}</h3>
          </div>
        </div>
        <div className="glass-panel p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
          <div className="p-3 sm:p-4 rounded-xl bg-blue-500/10 text-blue-500">
            <MdReceipt className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mb-1 truncate">Transactions</p>
            <h3 className="text-lg sm:text-2xl font-bold text-slate-800 dark:text-slate-100 truncate">{summary.count}</h3>
          </div>
        </div>
        <div className="glass-panel p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
          <div className="p-3 sm:p-4 rounded-xl bg-purple-500/10 text-purple-500">
            <MdCategory className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="min-w-0 w-full">
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mb-1 truncate">Top Source</p>
            <h3 className="text-sm sm:text-xl font-bold text-slate-800 dark:text-slate-100 truncate capitalize">{summary.topCategory}</h3>
          </div>
        </div>
        <div className="glass-panel p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
          <div className="p-3 sm:p-4 rounded-xl bg-orange-500/10 text-orange-500">
            <MdTrendingUp className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="min-w-0 w-full">
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mb-1 truncate">Best Day</p>
            <h3 className="text-sm sm:text-xl font-bold text-slate-800 dark:text-slate-100 truncate">{summary.highestDay}</h3>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="glass-panel p-6">
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-6 flex items-center gap-2">
            <MdCategory className="text-slate-500" /> Category Breakdown
          </h2>
          {Object.keys(categoryTotals).length === 0 ? (
            <p className="text-slate-500 text-center py-6">No income this week.</p>
          ) : (
            <div className="space-y-4">
              {Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]).map(([category, amount]) => (
                <div key={category} className="flex justify-between items-center p-4 rounded-lg bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5">
                  <span className="text-slate-800 dark:text-slate-200 font-medium capitalize">{category}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">₹{amount.toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel p-6">
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-6 flex items-center gap-2">
            <MdTrendingUp className="text-slate-500" /> Daily Breakdown
          </h2>
          <div className="space-y-3">
            {dailySubtotals.map(day => (
              <div 
                key={day.dateStr} 
                className="flex justify-between items-center p-3 sm:p-4 rounded-lg bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5"
              >
                <div>
                  <p className="text-slate-800 dark:text-slate-200 font-medium">{day.dayName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{format(day.date, 'MMM d')}</p>
                </div>
                <div>
                  <span className={`font-bold text-base sm:text-lg ${day.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`}>
                    ₹{day.amount.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WeeklyIncomeDetailPage;
