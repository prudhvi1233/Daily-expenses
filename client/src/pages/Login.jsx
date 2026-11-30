import React, { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MdEmail, MdLock, MdVisibility, MdVisibilityOff, MdArrowForward, MdVpnKey } from 'react-icons/md';
import AuthBackground from '../components/AuthBackground';
import OtpVerification from '../components/OtpVerification';

const Login = () => {
  const [step, setStep] = useState('email'); // 'email' | 'otp'
  const [authMode, setAuthMode] = useState('otp'); // 'otp' | 'password'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  const { sendLoginOtp, verifyLoginOtp, login } = useContext(AuthContext);
  const navigate = useNavigate();

  // Send OTP for email-based login
  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (!email) {
      setLocalError('Please enter your email address');
      return;
    }

    try {
      setIsSubmitting(true);
      setLocalError('');
      await sendLoginOtp(email.trim());
      setStep('otp');
    } catch (err) {
      setLocalError(err.message || 'Failed to send verification code');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Verify OTP submission
  const handleVerifyOtp = async (otpCode) => {
    await verifyLoginOtp(email.trim(), otpCode);
    navigate('/dashboard');
  };

  // Resend OTP
  const handleResendOtp = async () => {
    return await sendLoginOtp(email.trim());
  };

  // Fallback: Password-based login
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      setLocalError('');
      await login(email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setLocalError(err.message || 'Invalid email or password');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthBackground>
      <AnimatePresence mode="wait">
        {step === 'otp' ? (
          <OtpVerification
            key="otp-step"
            email={email}
            title="Sign-In Verification"
            subtitle="We sent a 6-digit verification code to"
            onVerify={handleVerifyOtp}
            onResend={handleResendOtp}
            onBack={() => {
              setStep('email');
              setLocalError('');
            }}
            expiryMinutes={5}
            cooldownSeconds={45}
          />
        ) : (
          <motion.div
            key="email-step"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.5, ease: 'easeInOut' }}
            className="auth-glass p-6 sm:p-8 w-[95%] sm:w-full"
          >
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">Welcome Back</h2>
            <p className="text-slate-600 dark:text-slate-400 mb-6 text-sm font-medium">
              {authMode === 'otp'
                ? 'Sign in securely with real-time Email OTP verification.'
                : 'Sign in to continue to your dashboard.'}
            </p>

            {localError && (
              <div className="bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-200 p-3.5 rounded-xl text-sm mb-6 border border-red-500/20 dark:border-red-500/30 backdrop-blur-md">
                {localError}
                {localError.includes('register') && (
                  <div className="mt-2">
                    <Link
                      to="/register"
                      className="inline-block text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Go to Registration &rarr;
                    </Link>
                  </div>
                )}
              </div>
            )}

            {authMode === 'otp' ? (
              /* OTP Login Form */
              <form onSubmit={handleSendOtp} className="space-y-5">
                <div>
                  <div className="relative group">
                    <MdEmail
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 group-focus-within:text-blue-600 dark:group-focus-within:text-blue-400 transition-colors"
                      size={20}
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setLocalError('');
                      }}
                      className="auth-input w-full p-3.5 pl-12"
                      placeholder="Email Address"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !email}
                  className="auth-btn w-full mt-2 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                      </svg>
                      <span>Sending OTP...</span>
                    </>
                  ) : (
                    <>
                      <span>Continue with Email OTP</span>
                      <MdArrowForward size={18} />
                    </>
                  )}
                </button>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('password');
                      setLocalError('');
                    }}
                    className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MdVpnKey size={14} />
                    <span>Or sign in with password</span>
                  </button>
                </div>
              </form>
            ) : (
              /* Password Login Form (Fallback) */
              <form onSubmit={handlePasswordSubmit} className="space-y-5">
                <div>
                  <div className="relative group">
                    <MdEmail
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 group-focus-within:text-blue-600 dark:group-focus-within:text-blue-400 transition-colors"
                      size={20}
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setLocalError('');
                      }}
                      className="auth-input w-full p-3.5 pl-12"
                      placeholder="Email Address"
                      required
                    />
                  </div>
                </div>

                <div>
                  <div className="relative group">
                    <MdLock
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 group-focus-within:text-blue-600 dark:group-focus-within:text-blue-400 transition-colors"
                      size={20}
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setLocalError('');
                      }}
                      className="auth-input w-full p-3.5 pl-12 pr-12"
                      placeholder="Password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
                    >
                      {showPassword ? <MdVisibilityOff size={20} /> : <MdVisibility size={20} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !email || !password}
                  className="auth-btn w-full mt-2 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                      </svg>
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <span>Sign In</span>
                  )}
                </button>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('otp');
                      setLocalError('');
                    }}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MdEmail size={14} />
                    <span>Sign in with Email OTP instead</span>
                  </button>
                </div>
              </form>
            )}

            <p className="mt-8 text-center text-slate-600 dark:text-slate-400 text-sm font-medium">
              Don't have an account?{' '}
              <Link
                to="/register"
                className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
              >
                Create Account
              </Link>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthBackground>
  );
};

export default Login;
