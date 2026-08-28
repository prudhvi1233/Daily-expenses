import React, { useState, useContext, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ExpenseContext } from '../context/ExpenseContext';
import { format, eachWeekOfInterval, startOfYear, endOfYear, endOfWeek, parseISO, isSameWeek, addDays } from 'date-fns';
import { MdChevronLeft, MdChevronRight, MdArrowBack, MdArrowUpward } from 'react-icons/md';

const IncomeHistory = () => {
  const { expenses } = useContext(ExpenseContext);
  const navigate = useNavigate();
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const currentWeekRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (currentWeekRef.current) {
        currentWeekRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [currentYear]);

  const weeks = useMemo(() => {
    const start = startOfYear(new Date(currentYear, 0, 1));
    const end = endOfYear(new Date(currentYear, 0, 1));
    return eachWeekOfInterval({ start, end }, { weekStartsOn: 1 });
  }, [currentYear]);

  // Group income expenses per month
  const groupedByMonth = useMemo(() => {
    const grouped = {};
    
    weeks.forEach((weekStart, index) => {
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
      const weekIncomes = expenses.filter(exp => {
        if (exp.type !== 'income') return false;
        const expDate = parseISO(exp.date);
        return expDate >= weekStart && expDate <= weekEnd;
      });
      
      const categoryTotals = {};
      let weekTotal = 0;

      weekIncomes.forEach(exp => {
        const cat = exp.category || 'Other';
        categoryTotals[cat] = (categoryTotals[cat] || 0) + exp.amount;
        weekTotal += exp.amount;
      });
      
      const weekData = {
        weekStart,
        weekEnd,
        total: weekTotal,
        categories: categoryTotals,
        count: weekIncomes.length,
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
  }, [weeks, expenses]);

  return (
    <div className="pb-12 max-w-5xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <button 
          onClick={() => navigate('/dashboard/wallet')}
          className="p-2 -ml-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors rounded-full hover:bg-black/5 dark:hover:bg-white/5"
        >
          <MdArrowBack size={24} />
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-slate-100">Money Added History</h1>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <p className="text-sm text-slate-500 dark:text-slate-400">Track your weekly income and added funds</p>
        <div className="flex items-center gap-4 glass-panel p-1">
          <button onClick={() => setCurrentYear(y => y - 1)} className="p-2 text-slate-500 hover:text-slate-900 hover:bg-black/10 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 rounded-md transition-colors"><MdChevronLeft size={24} /></button>
          <span className="text-xl font-bold text-slate-800 dark:text-slate-200 w-16 text-center">{currentYear}</span>
          <button onClick={() => setCurrentYear(y => y + 1)} className="p-2 text-slate-500 hover:text-slate-900 hover:bg-black/10 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 rounded-md transition-colors"><MdChevronRight size={24} /></button>
        </div>
      </div>

      {Object.keys(groupedByMonth).length === 0 ? (
        <div className="text-center py-12 glass-panel">
          <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-4 text-emerald-500">
            <MdArrowUpward size={32} />
          </div>
          <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-200 mb-2">No money added in {currentYear}</h3>
          <p className="text-slate-500 dark:text-slate-400">Your income history for this year is empty.</p>
        </div>
      ) : (
        <div className="space-y-10">
          {Object.entries(groupedByMonth).map(([month, monthWeeks]) => (
            <div key={month} className="glass-panel p-6 md:p-8 rounded-2xl shadow-sm border border-black/10 dark:border-white/10">
              <div className="flex items-center mb-6">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">{month}</h2>
                <div className="ml-6 h-px bg-black/10 dark:bg-white/10 flex-grow"></div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                {monthWeeks.map((week, index) => {
                  const today = new Date();
                  const isCurrent = isSameWeek(week.weekStart, today, { weekStartsOn: 1 });
                  const isFuture = week.weekStart > endOfWeek(today, { weekStartsOn: 1 });
                  const hasEarnings = week.total > 0;

                  return (
                    <motion.div 
                      key={week.weekStart.toISOString()}
                      ref={isCurrent ? currentWeekRef : null}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className={`glass-panel p-5 shadow-sm relative overflow-hidden h-full flex flex-col ${
                        isCurrent 
                        ? 'bg-emerald-500/5 border-emerald-500/30 dark:border-emerald-500/40 shadow-[0_0_15px_rgba(16,185,129,0.1)]' 
                        : isFuture 
                          ? 'opacity-60 border-dashed border-black/10 dark:border-white/10'
                          : 'border-black/5 dark:border-white/5'
                      }`}
                    >
                      {isCurrent && (
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-emerald-500 text-white text-[10px] font-bold px-3 py-1 rounded-b-lg shadow-sm z-10">
                          CURRENT WEEK
                        </div>
                      )}
                      
                      <div className="flex justify-between items-center h-full">
                        <div>
                          <p className={`text-sm font-medium mb-2 ${isCurrent ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'}`}>
                            {format(week.weekStart, 'MMM d')} - {format(week.weekEnd, 'MMM d, yyyy')}
                          </p>
                          {hasEarnings ? (
                            <h3 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                              +₹{week.total.toFixed(2)}
                            </h3>
                          ) : (
                            <h3 className="text-lg font-medium text-slate-500 dark:text-slate-400 mt-1">
                              {isFuture ? 'Yet to earn' : 'No earnings'}
                            </h3>
                          )}
                        </div>
                        {hasEarnings ? (
                          <button 
                            onClick={() => navigate(`/dashboard/wallet/income-history/${currentYear}/${week.weekNumber}`)}
                            className={`p-3 rounded-xl transition-all cursor-pointer hover:scale-110 flex-shrink-0 ${isCurrent ? 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-md' : 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white'}`}
                            title="View Category Breakdown"
                          >
                            <MdArrowUpward size={24} className="transform rotate-45" />
                          </button>
                        ) : (
                          <div className={`p-3 rounded-xl bg-black/5 dark:bg-white/5 text-slate-400 flex-shrink-0`}>
                            <MdArrowUpward size={24} className="opacity-50" />
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default IncomeHistory;
