import React, { useState, useContext, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ExpenseContext } from '../context/ExpenseContext';
import { format, eachWeekOfInterval, startOfYear, endOfYear, endOfWeek, parseISO, isSameWeek, addDays } from 'date-fns';
import { MdChevronLeft, MdChevronRight, MdViewWeek, MdSwapHoriz } from 'react-icons/md';

const WeeklySummaryPage = () => {
  const { expenses } = useContext(ExpenseContext);
  const navigate = useNavigate();
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [summaryMode, setSummaryMode] = useState('expense'); // 'expense' | 'income'
  const currentWeekRef = useRef(null);

  useEffect(() => {
    if (currentWeekRef.current) {
      setTimeout(() => {
        currentWeekRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  }, [currentYear]);

  const weeks = useMemo(() => {
    const start = startOfYear(new Date(currentYear, 0, 1));
    const end = endOfYear(new Date(currentYear, 0, 1));
    return eachWeekOfInterval({ start, end }, { weekStartsOn: 1 });
  }, [currentYear]);

  // Group expenses or earnings per month
  const groupedByMonth = useMemo(() => {
    const grouped = {};
    const isIncomeMode = summaryMode === 'income';
    
    weeks.forEach((weekStart, index) => {
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
      const weekItems = expenses.filter(item => {
        const matchesType = isIncomeMode
          ? item.type === 'income' && item.category !== 'Outside Money'
          : !item.type || item.type === 'expense';
        if (!matchesType || !item.date) return false;
        const itemDate = typeof item.date === 'string' ? parseISO(item.date) : new Date(item.date);
        return itemDate >= weekStart && itemDate <= weekEnd;
      });
      
      const weekData = {
        weekStart,
        weekEnd,
        total: weekItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
        count: weekItems.length,
        weekNumber: index + 1
      };
      
      // Find the month of the middle day of the week (Thursday)
      const middleDay = addDays(weekStart, 3);
      const monthName = format(middleDay, 'MMMM');
      
      if (!grouped[monthName]) {
        grouped[monthName] = [];
      }
      grouped[monthName].push(weekData);
    });
    
    return grouped;
  }, [weeks, expenses, summaryMode]);

  const isIncomeMode = summaryMode === 'income';

  return (
    <div>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Weekly Summary</h1>
        <div className="flex items-center gap-4 glass-panel p-1">
          <button onClick={() => setCurrentYear(y => y - 1)} className="p-2 text-slate-500 hover:text-slate-900 hover:bg-black/10 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 rounded-md transition-colors"><MdChevronLeft size={24} /></button>
          <span className="text-xl font-bold text-slate-800 dark:text-slate-200 w-16 text-center">{currentYear}</span>
          <button onClick={() => setCurrentYear(y => y + 1)} className="p-2 text-slate-500 hover:text-slate-900 hover:bg-black/10 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 rounded-md transition-colors"><MdChevronRight size={24} /></button>
        </div>
      </div>

      <div className="space-y-10">
        {Object.entries(groupedByMonth).map(([month, monthWeeks]) => (
          <div key={month} className="glass-panel p-6 md:p-8 rounded-2xl shadow-sm border border-black/10 dark:border-white/10">
            <div className="flex items-center justify-between gap-3 mb-6">
              <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">{month}</h2>
              <div className="ml-2 sm:ml-4 h-px bg-black/10 dark:bg-white/10 flex-grow"></div>
              <button
                type="button"
                onClick={() => setSummaryMode(prev => (prev === 'expense' ? 'income' : 'expense'))}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border flex-shrink-0 ${
                  isIncomeMode
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                    : 'bg-blue-500/10 text-blue-600 dark:text-blue-300 border-blue-500/25 hover:bg-blue-500/20'
                }`}
                title={isIncomeMode ? 'Switch to Weekly Expenses' : 'Switch to Weekly Earnings'}
              >
                <MdSwapHoriz size={15} />
                <span>{isIncomeMode ? 'Earnings' : 'Expenses'}</span>
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {monthWeeks.map((week, index) => {
                const isCurrent = isSameWeek(week.weekStart, new Date(), { weekStartsOn: 1 });
                return (
                  <motion.div 
                    key={week.weekStart.toISOString()}
                    ref={isCurrent ? currentWeekRef : null}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={() => navigate(
                      isIncomeMode
                        ? `/dashboard/wallet/income-history/${currentYear}/${week.weekNumber}`
                        : `/dashboard/weekly/${currentYear}/${week.weekNumber}`,
                      isIncomeMode ? { state: { from: '/dashboard/weekly' } } : undefined
                    )}
                    className={`glass-panel p-6 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all cursor-pointer flex justify-between items-center group relative overflow-hidden ${
                      isCurrent 
                      ? isIncomeMode
                        ? 'bg-emerald-500/10 border-emerald-500/30 dark:border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.1)] hover:border-emerald-400'
                        : 'bg-blue-500/10 border-blue-500/30 dark:border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.1)] hover:border-blue-400' 
                      : 'hover:border-black/20 dark:hover:border-white/20'
                    }`}
                  >
                    {isCurrent && (
                      <div className={`absolute top-0 right-0 ${isIncomeMode ? 'bg-emerald-500' : 'bg-blue-500'} text-white text-[10px] font-bold px-2 py-1 rounded-bl-lg`}>
                        CURRENT WEEK
                      </div>
                    )}
                    <div>
                      <p className={`text-sm font-medium mb-1 ${
                        isCurrent
                          ? isIncomeMode
                            ? 'text-emerald-600 dark:text-emerald-300'
                            : 'text-blue-600 dark:text-blue-300'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}>
                        {format(week.weekStart, 'MMM d')} - {format(week.weekEnd, 'MMM d, yyyy')}
                      </p>
                      <h3 className={`text-2xl font-bold ${isIncomeMode ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100'}`}>
                        ₹{week.total.toFixed(2)}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {week.count} {isIncomeMode ? 'earnings' : 'transactions'}
                      </p>
                    </div>
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                      isCurrent
                        ? isIncomeMode
                          ? 'bg-emerald-500 text-white'
                          : 'bg-blue-500 text-white'
                        : isIncomeMode
                          ? 'bg-emerald-500/10 text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white'
                          : 'bg-blue-500/10 text-blue-400 group-hover:bg-blue-500 group-hover:text-white'
                    }`}>
                      <MdViewWeek size={24} />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default WeeklySummaryPage;
