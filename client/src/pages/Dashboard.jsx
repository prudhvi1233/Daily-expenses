import React, { useState, useContext, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ExpenseContext } from '../context/ExpenseContext';
import { TaskContext } from '../context/TaskContext';
import { calculateSummaries } from '../utils/dashboardUtils';
import SummaryCard from '../components/SummaryCard';
import EarningsDashboardView from '../components/EarningsDashboardView';
import ExpenseForm from '../components/ExpenseForm';
import AddMoneyModal from '../components/AddMoneyModal';
import VoiceExpenseModal from '../components/VoiceExpenseModal';
import TaskList from '../components/TaskList';
import TaskForm from '../components/TaskForm';
import { 
  MdToday, MdDateRange, MdCalendarMonth, MdAnalytics, MdAdd, 
  MdArrowForward, MdRestaurantMenu, MdDirectionsBus, MdLocalHospital, 
  MdShoppingCart, MdAttachMoney, MdMic, MdKeyboardArrowDown,
  MdTrendingUp, MdTrendingDown, MdClose
} from 'react-icons/md';
import { format, parseISO, isSameDay, startOfWeek, addDays } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const Dashboard = () => {
  const { expenses, loading: expensesLoading, error: expensesError, fetchExpenses } = useContext(ExpenseContext);
  const { tasks, loading: tasksLoading, error: tasksError, fetchTasks } = useContext(TaskContext);
  const navigate = useNavigate();
  
  const [dashboardMode, setDashboardMode] = useState('expense'); // 'expense' | 'income'
  const [addModalType, setAddModalType] = useState(null); // null | 'expense' | 'income'
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const [isVoiceExpenseOpen, setIsVoiceExpenseOpen] = useState(false);
  const addMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (addMenuRef.current && !addMenuRef.current.contains(event.target)) {
        setIsAddMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Spending Overview Chart Data (Current Week: Mon - Sun)
  const chartData = useMemo(() => {
    const days = [];
    let totalWeeklySpending = 0;
    
    // Normal expenses only
    const normalExpenses = (expenses || []).filter(t => !t.type || t.type === 'expense');
    
    // Get the start of the current week (Monday)
    const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });

    for (let i = 0; i <= 6; i++) {
      const d = addDays(weekStart, i);
      const dayName = format(d, 'EEE'); 
      
      const spentOnDay = normalExpenses
        .filter(t => {
          if (!t.date) return false;
          return isSameDay(parseISO(t.date), d);
        })
        .reduce((sum, t) => sum + t.amount, 0);

      totalWeeklySpending += spentOnDay;

      days.push({
        name: dayName,
        amount: spentOnDay
      });
    }
    return { days, totalWeeklySpending };
  }, [expenses]);

  // Recent Transactions Data (Normal Expenses only)
  const recentTransactions = useMemo(() => {
    const normalExpenses = (expenses || []).filter(t => !t.type || t.type === 'expense');
    
    return normalExpenses.sort((a, b) => {
      const dateA = new Date(`${a.date}T${a.time || '00:00'}`);
      const dateB = new Date(`${b.date}T${b.time || '00:00'}`);
      return dateB - dateA;
    }).slice(0, 5);
  }, [expenses]);
  
  if (expensesLoading || tasksLoading) return <div className="text-center py-10 text-slate-500 dark:text-slate-400 animate-pulse">Loading dashboard...</div>;

  const summaries = calculateSummaries(expenses);
  const { today, week, month, year } = summaries;

  const currentDayName = DAYS[new Date().getDay()];
  const todayTasks = tasks.filter(t => t.dayOfWeek === currentDayName);
  const completedTasks = todayTasks.filter(t => t.completed).length;
  const progressPercentage = todayTasks.length > 0 ? Math.round((completedTasks / todayTasks.length) * 100) : 0;

  const handleEditTask = (task) => {
    setEditingTask(task);
    setIsTaskModalOpen(true);
  };

  return (
    <div className="pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 sm:mb-8">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-slate-100">Dashboard</h1>
          <div
            role="tablist"
            aria-label="Dashboard view"
            className="inline-flex items-center p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
          >
            <button
              type="button"
              role="tab"
              aria-selected={dashboardMode === 'expense'}
              onClick={() => setDashboardMode('expense')}
              className={`px-3 py-1 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 ${
                dashboardMode === 'expense'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Expenses
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dashboardMode === 'income'}
              onClick={() => setDashboardMode('income')}
              className={`px-3 py-1 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 ${
                dashboardMode === 'income'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Earnings
            </button>
          </div>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
          <button 
            onClick={() => setIsVoiceExpenseOpen(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#172033] hover:bg-slate-700 dark:bg-white/10 dark:hover:bg-white/20 text-white px-3 py-2 sm:px-4 sm:py-2.5 rounded-lg font-medium transition-colors shadow-lg shadow-black/10 text-sm sm:text-base border border-[#172033] dark:border-white/10"
          >
            <MdMic size={20} className="text-blue-400" />
            <span className="hidden sm:inline">Add by Voice</span>
            <span className="sm:hidden">Voice</span>
          </button>
          <div className="relative flex-1 sm:flex-none" ref={addMenuRef}>
            <button 
              type="button"
              onClick={() => setIsAddMenuOpen((prev) => !prev)}
              className="w-full sm:w-auto flex items-center justify-center gap-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-3 py-2 sm:px-4 sm:py-2.5 rounded-lg font-medium transition-colors shadow-lg shadow-blue-500/20 text-sm sm:text-base"
            >
              <MdAdd size={20} />
              <span>Add</span>
              <MdKeyboardArrowDown size={18} className={`transition-transform duration-200 ${isAddMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isAddMenuOpen && (
              <div className="absolute right-0 mt-2 w-48 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-xl py-1.5 z-40">
                <button
                  type="button"
                  onClick={() => {
                    setAddModalType('expense');
                    setIsAddMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-left"
                >
                  <MdTrendingDown size={18} className="text-rose-500" />
                  <span>Add Expense</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddModalType('income');
                    setIsAddMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-left"
                >
                  <MdTrendingUp size={18} className="text-emerald-500" />
                  <span>Add Earnings</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {(expensesError || tasksError) && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
          <span>
            Unable to load latest data from the server ({expensesError || tasksError}). The backend may still be waking up.
          </span>
          <button
            type="button"
            onClick={() => {
              fetchExpenses();
              fetchTasks();
            }}
            className="self-start sm:self-auto shrink-0 rounded-lg bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 text-xs font-semibold transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      <AnimatePresence mode="wait">
        {dashboardMode === 'income' ? (
          <motion.div
            key="earnings-dashboard"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <EarningsDashboardView
              expenses={expenses}
              summaries={summaries}
              navigate={navigate}
            />
          </motion.div>
        ) : (
          <motion.div
            key="expense-dashboard"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
              <SummaryCard 
                title="Today"
                amount={today}
                icon={<MdToday className="text-blue-400" />} 
                colorClass="bg-blue-500/10 border border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.1)]"
              />
              <SummaryCard 
                title="This Week"
                amount={week}
                icon={<MdDateRange className="text-emerald-400" />} 
                colorClass="bg-emerald-500/10 border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)]"
              />
              <SummaryCard 
                title="This Month"
                amount={month}
                icon={<MdCalendarMonth className="text-amber-400" />} 
                colorClass="bg-amber-500/10 border border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.1)]"
              />
              <SummaryCard 
                title="This Year"
                amount={year}
                icon={<MdAnalytics className="text-purple-400" />} 
                colorClass="bg-purple-500/10 border border-purple-500/20 shadow-[0_0_15px_rgba(139,92,246,0.1)]"
              />
            </div>

            {/* Main Grid: Spending Overview + Today's Planner */}
            <div className="mt-6 sm:mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        
        {/* Spending Overview */}
        <div className="glass-panel p-4 sm:p-6 flex flex-col h-full">
          <div className="mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100 mb-1">Spending Overview</h2>
            <div className="flex justify-between items-end">
              <p className="text-slate-500 dark:text-slate-400 text-sm">This Week</p>
              <div className="text-right">
                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500">Total Spent</p>
                <p className="text-base sm:text-lg font-black text-rose-500">₹{chartData.totalWeeklySpending.toFixed(2)}</p>
              </div>
            </div>
          </div>
          
          <div className="flex-1 w-full h-[200px] sm:h-[250px] min-h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData.days} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff15" vertical={false} />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#64748b', fontSize: 11 }} 
                  dy={10} 
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#64748b', fontSize: 11 }} 
                  tickFormatter={(val) => `₹${val}`}
                />
                <Tooltip 
                  cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)' }}
                  itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                  formatter={(value) => [`₹${value.toFixed(2)}`, 'Spent']}
                />
                <Bar dataKey="amount" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Today's Planner */}
        <div className="glass-panel p-4 sm:p-6 flex flex-col h-full">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100 mb-1">Today's Planner</h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm">Schedule for {currentDayName}</p>
            </div>
            <button 
              onClick={() => { setEditingTask(null); setIsTaskModalOpen(true); }}
              className="flex items-center gap-1.5 bg-white hover:bg-[#EFF6FF] text-[#2563EB] border-[#E2E8F0] dark:bg-white/10 dark:hover:bg-white/20 dark:text-white px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl font-medium transition-colors border dark:border-white/10 text-sm sm:text-base w-full sm:w-auto justify-center shadow-sm"
            >
              <MdAdd size={18} />
              <span>Add Task</span>
            </button>
          </div>

          <div className="mb-6">
            <div className="flex justify-between items-end mb-2">
              <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">Today's Progress</span>
              <span className="text-xs sm:text-sm font-bold text-blue-600 dark:text-blue-400">{completedTasks} / {todayTasks.length} Completed</span>
            </div>
            <div className="w-full bg-black/10 dark:bg-black/50 rounded-full h-2.5 sm:h-3 border border-black/10 dark:border-white/10 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-blue-500 to-emerald-400 h-full rounded-full transition-all duration-500 ease-out" 
                style={{ width: `${progressPercentage}%` }}
              ></div>
            </div>
          </div>

          <div className="flex-1 overflow-hidden flex flex-col">
            <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar">
              <TaskList 
                tasks={todayTasks} 
                onEdit={handleEditTask} 
                onAddNew={() => { setEditingTask(null); setIsTaskModalOpen(true); }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="mt-6 sm:mt-8 glass-panel p-4 sm:p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100">Recent Transactions</h2>
          <button 
            onClick={() => navigate('/dashboard/transactions')}
            className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors flex items-center gap-1"
          >
            View All <MdArrowForward size={16} />
          </button>
        </div>
        
        {recentTransactions.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-slate-500 dark:text-slate-400 text-sm">No recent personal expenses found.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentTransactions.map((tx) => {
              let icon = <MdAttachMoney size={18} />;
              if (tx.category === 'Food') icon = <MdRestaurantMenu size={18} />;
              if (tx.category === 'Travel') icon = <MdDirectionsBus size={18} />;
              if (tx.category === 'Medical') icon = <MdLocalHospital size={18} />;
              if (tx.category === 'Shopping') icon = <MdShoppingCart size={18} />;

              return (
                <div key={tx._id} className="flex items-center justify-between p-3 sm:p-4 rounded-xl bg-white/50 dark:bg-black/20 border border-black/5 dark:border-white/5 hover:border-black/10 dark:hover:border-white/10 transition-colors">
                  <div className="flex items-center gap-3 sm:gap-4 overflow-hidden">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center bg-blue-500/10 text-blue-500 flex-shrink-0">
                      {icon}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 dark:text-slate-100 truncate text-sm sm:text-base">{tx.description}</p>
                      <p className="text-[10px] sm:text-xs text-slate-500 truncate flex gap-1 items-center mt-0.5">
                        <span className="bg-black/5 dark:bg-white/5 px-1.5 py-0.5 rounded font-medium">{tx.category || 'Other'}</span>
                        <span className="opacity-50">•</span>
                        <span>{tx.date ? format(parseISO(tx.date), 'MMM dd') : 'Today'}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex-shrink-0 text-right ml-4">
                    <p className="font-black text-rose-600 dark:text-rose-400 text-sm sm:text-base">
                      -₹{tx.amount.toFixed(2)}
                    </p>
                  </div>
                </div>
              )
            })}
            </div>
          )}
        </div>
          </motion.div>
        )}
      </AnimatePresence>

      {addModalType && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl space-y-3">
            <div className="glass-panel p-3 sm:p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <label htmlFor="entry-type-select" className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  Category:
                </label>
                <select
                  id="entry-type-select"
                  value={addModalType}
                  onChange={(e) => setAddModalType(e.target.value)}
                  className="flex-1 min-w-0 bg-white dark:bg-slate-900 border border-black/10 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Earnings</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => setAddModalType(null)}
                aria-label="Close modal"
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors rounded-full hover:bg-black/5 dark:hover:bg-white/5 flex-shrink-0"
              >
                <MdClose size={20} />
              </button>
            </div>

            {addModalType === 'expense' ? (
              <ExpenseForm onClose={() => setAddModalType(null)} />
            ) : (
              <AddMoneyModal embedded onClose={() => setAddModalType(null)} />
            )}
          </div>
        </div>
      )}

      {isVoiceExpenseOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <VoiceExpenseModal onClose={() => setIsVoiceExpenseOpen(false)} />
        </div>
      )}

      {isTaskModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <TaskForm task={editingTask} onClose={() => setIsTaskModalOpen(false)} defaultDay={currentDayName} />
        </div>
      )}
    </div>
  );
};

export default Dashboard;
