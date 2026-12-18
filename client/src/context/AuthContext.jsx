import React, { createContext, useState, useEffect } from 'react';
import api from '../services/api';

export const AuthContext = createContext();

const getErrorMessage = (err, fallback) => {
  if (err.response?.data?.message) {
    return err.response.data.message;
  }
  if (err.response?.status === 503) {
    return 'Server is starting up or temporarily unavailable (503). Please try again in a few seconds.';
  }
  if (err.code === 'ECONNABORTED') {
    return 'Request timed out. The server may be waking up—please try again.';
  }
  if (!err.response) {
    return 'Unable to reach the server. Please check your connection or backend status.';
  }
  return fallback;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [profilePic, setProfilePic] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      const userInfoStr = localStorage.getItem('userInfo');
      if (userInfoStr) {
        const localUser = JSON.parse(userInfoStr);
        setUser(localUser);
        
        // Fetch latest data from backend to ensure wallet balance is synced
        try {
          const res = await api.get('/users/me');
          const latestUser = { ...localUser, ...res.data };
          setUser(latestUser);
          localStorage.setItem('userInfo', JSON.stringify(latestUser));
        } catch (error) {
          console.error('Failed to sync latest user data:', error);
          if (error.response?.status === 401) {
            // Token is likely expired/invalid
            setUser(null);
            localStorage.removeItem('userInfo');
          }
        }
      }
      
      const pic = localStorage.getItem('profilePic');
      if (pic) {
        setProfilePic(pic);
      }
      
      setLoading(false);
    };

    fetchUser();
  }, []);

  // OTP Login Methods
  const sendLoginOtp = async (email) => {
    try {
      setError(null);
      const res = await api.post('/users/login/send-otp', { email });
      return res.data;
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to send OTP');
      setError(msg);
      throw new Error(msg);
    }
  };

  const verifyLoginOtp = async (email, otp) => {
    try {
      setError(null);
      const res = await api.post('/users/login/verify-otp', { email, otp });
      setUser(res.data);
      localStorage.setItem('userInfo', JSON.stringify(res.data));
      return res.data;
    } catch (err) {
      const msg = getErrorMessage(err, 'Verification failed');
      setError(msg);
      throw new Error(msg);
    }
  };

  // OTP Registration Methods
  const sendRegisterOtp = async (name, email, password) => {
    try {
      setError(null);
      const res = await api.post('/users/register/send-otp', { name, email, password });
      return res.data;
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to send verification code');
      setError(msg);
      throw new Error(msg);
    }
  };

  const verifyRegisterOtp = async (email, otp) => {
    try {
      setError(null);
      const res = await api.post('/users/register/verify-otp', { email, otp });
      setUser(res.data);
      localStorage.setItem('userInfo', JSON.stringify(res.data));
      return res.data;
    } catch (err) {
      const msg = getErrorMessage(err, 'Registration verification failed');
      setError(msg);
      throw new Error(msg);
    }
  };

  // Legacy direct login and registration methods
  const login = async (email, password) => {
    try {
      setError(null);
      const res = await api.post('/users/login', { email, password });
      setUser(res.data);
      localStorage.setItem('userInfo', JSON.stringify(res.data));
      return res.data;
    } catch (err) {
      const msg = getErrorMessage(err, 'Login failed');
      setError(msg);
      throw new Error(msg);
    }
  };

  const register = async (name, email, password) => {
    try {
      setError(null);
      const res = await api.post('/users', { name, email, password });
      setUser(res.data);
      localStorage.setItem('userInfo', JSON.stringify(res.data));
      return res.data;
    } catch (err) {
      const msg = getErrorMessage(err, 'Registration failed');
      setError(msg);
      throw new Error(msg);
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('userInfo');
    setProfilePic(null);
    localStorage.removeItem('profilePic');
  };

  const updateProfilePic = (base64) => {
    setProfilePic(base64);
    if (base64) {
      localStorage.setItem('profilePic', base64);
    } else {
      localStorage.removeItem('profilePic');
    }
  };

  const updateUser = (updatedData) => {
    if (user) {
      const newUser = { ...user, ...updatedData };
      setUser(newUser);
      localStorage.setItem('userInfo', JSON.stringify(newUser));
    }
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        clearError,
        sendLoginOtp,
        verifyLoginOtp,
        sendRegisterOtp,
        verifyRegisterOtp,
        login,
        register,
        logout,
        profilePic,
        updateProfilePic,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
