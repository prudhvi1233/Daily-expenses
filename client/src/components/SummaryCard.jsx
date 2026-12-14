import React from 'react';

const SummaryCard = ({ title, amount, icon, colorClass, amountClass = 'text-slate-800 dark:text-slate-100' }) => (
  <div className="glass-panel p-3.5 sm:p-5 flex flex-col justify-between gap-2.5 h-full hover:-translate-y-0.5 transition-transform duration-300">
    <div className="flex items-center gap-2.5 sm:gap-3">
      <div className={`p-2 sm:p-3 rounded-xl flex-shrink-0 ${colorClass}`}>
        {React.cloneElement(icon, { size: 20 })}
      </div>
      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium truncate">{title}</p>
    </div>
    <h3 className={`text-base sm:text-xl lg:text-2xl font-bold truncate ${amountClass}`}>
      ₹{Number(amount || 0).toFixed(2)}
    </h3>
  </div>
);

export default SummaryCard;
