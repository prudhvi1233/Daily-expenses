import { isToday, isThisWeek, isThisMonth, isThisYear, parseISO } from 'date-fns';

const parseItemDate = (rawDate) => {
  if (!rawDate) return null;
  if (typeof rawDate === 'string') return parseISO(rawDate);
  return new Date(rawDate);
};

export const calculateSummaries = (expenses = []) => {
  let today = 0, week = 0, month = 0, year = 0;
  let earningsToday = 0, earningsWeek = 0, earningsMonth = 0, earningsYear = 0;

  const onlyExpenses = expenses.filter(e => !e.type || e.type === 'expense');
  const onlyEarnings = expenses.filter(e => e.type === 'income' && e.category !== 'Outside Money');

  onlyExpenses.forEach(exp => {
    const date = parseItemDate(exp.date);
    if (!date || Number.isNaN(date.getTime())) return;
    const amount = Number(exp.amount) || 0;

    if (isToday(date)) today += amount;
    if (isThisWeek(date, { weekStartsOn: 1 })) week += amount;
    if (isThisMonth(date)) month += amount;
    if (isThisYear(date)) year += amount;
  });

  onlyEarnings.forEach(inc => {
    const date = parseItemDate(inc.date);
    if (!date || Number.isNaN(date.getTime())) return;
    const amount = Number(inc.amount) || 0;

    if (isToday(date)) earningsToday += amount;
    if (isThisWeek(date, { weekStartsOn: 1 })) earningsWeek += amount;
    if (isThisMonth(date)) earningsMonth += amount;
    if (isThisYear(date)) earningsYear += amount;
  });

  return {
    today,
    week,
    month,
    year,
    earningsToday,
    earningsWeek,
    earningsMonth,
    earningsYear,
    totalCount: onlyExpenses.length
  };
};
