import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../services/api';
import { AuthContext } from './AuthContext';

export const ExpenseContext = createContext();

export const ExpenseProvider = ({ children }) => {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { user, updateUser } = useContext(AuthContext);

  // Fetch all expenses
  const fetchExpenses = async (filters = {}) => {
    if (!user) return;
    try {
      setLoading(true);
      const params = new URLSearchParams(filters).toString();
      const res = await api.get(`/expenses?${params}`);
      console.log("API Response:", res.data);
      if (Array.isArray(res.data)) {
        setExpenses(res.data);
      } else {
        setExpenses([]);
        console.error("Expenses API did not return an array");
      }
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Error fetching expenses');
      setExpenses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchExpenses();
    } else {
      setExpenses([]);
      setLoading(false);
    }
  }, [user]);

  const addExpense = async (expenseData) => {
    try {
      const res = await api.post('/expenses', expenseData);
      setExpenses(prev => [res.data.expense, ...prev]);
      if (res.data.walletBalance !== undefined) {
        updateUser({ walletBalance: res.data.walletBalance });
      }
      return res.data.expense;
    } catch (err) {
      throw new Error(err.response?.data?.message || 'Error adding expense');
    }
  };

  const updateExpense = async (id, expenseData) => {
    try {
      const res = await api.put(`/expenses/${id}`, expenseData);
      setExpenses(prev => prev.map(exp => exp._id === id ? res.data.expense : exp));
      if (res.data.walletBalance !== undefined) {
        updateUser({ walletBalance: res.data.walletBalance });
      }
      return res.data.expense;
    } catch (err) {
      throw new Error(err.response?.data?.message || 'Error updating expense');
    }
  };

  const deleteExpense = async (id) => {
    try {
      const res = await api.delete(`/expenses/${id}`);
      setExpenses(prev => prev.filter(exp => exp._id !== id));
      if (res.data.walletBalance !== undefined) {
        updateUser({ walletBalance: res.data.walletBalance });
      }
    } catch (err) {
      throw new Error(err.response?.data?.message || 'Error deleting expense');
    }
  };

  const clearAllUserData = async () => {
    try {
      const res = await api.delete('/users/clear-data');
      setExpenses([]);
      if (updateUser) {
        updateUser({ walletBalance: 0 });
      }
      return res.data;
    } catch (err) {
      throw new Error(err.response?.data?.message || 'Error clearing user data');
    }
  };

  return (
    <ExpenseContext.Provider value={{
      expenses,
      loading,
      error,
      fetchExpenses,
      addExpense,
      updateExpense,
      deleteExpense,
      clearAllUserData,
    }}>
      {children}
    </ExpenseContext.Provider>
  );
};
