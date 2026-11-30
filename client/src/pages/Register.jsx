import React, { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MdVisibility, MdVisibilityOff, MdEmail, MdLock, MdPerson, MdArrowForward } from 'react-icons/md';
import AuthBackground from '../components/AuthBackground';
import OtpVerification from '../components/OtpVerification';

const Register = () => {
  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { sendRegisterOtp, verifyRegisterOtp } = useContext(AuthContext);
  const navigate = useNavigate();

  // Handle Initial Registration Submission -> Triggers Email OTP
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (!name.trim()) {
      setLocalError('Please enter your full name');
      return;
    }

    if (!email.trim()) {
      setLocalError('Please enter your email address');
      return;
    }

    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters long');
      return;
    }

    if (password !== confirmPassword) {
      setLocalError('Passwords do not match');
      return;
    }

    try {
      setIsSubmitting(true);
      await sendRegisterOtp(name.trim(), email.trim(), password);
      setStep('otp');
    } catch (err) {
      setLocalError(err.message || 'Failed to send verification code');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Verify OTP submission and complete registration
  const handleVerifyOtp = async (otpCode) => {
    await verifyRegisterOtp(email.trim(), otpCode);
    navigate('/dashboard');
  };

  // Resend registration OTP
  const handleResendOtp = async () => {
    return await sendRegisterOtp(name.trim(), email.trim(), password);
  };

  return (
    <AuthBackground>
      <AnimatePresence mode="wait">
        {step === 'otp' ? (
          <OtpVerification
            key="otp-step"
            email={email}
            title="Verify Your Account"
            subtitle="We sent a 6-digit confirmation code to"
            onVerify={handleVerifyOtp}
            onResend={handleResendOtp}
            onBack={() => {
              setStep('form');
              setLocalError('');
            }}
            expiryMinutes={5}
            cooldownSeconds={45}
          />
        ) : (
          <motion.div
            key="form-step"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.5, ease: 'easeInOut' }}
            className="auth-glass p-6 sm:p-8 w-[95%] sm:w-full"
          >
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">Create Account</h2>
            <p className="text-slate-600 dark:text-slate-400 mb-6 text-sm font-medium">
              Join Daily Expenses with real-time email verification.
            </p>

            {localError && (
              <div className="bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-200 p-3.5 rounded-xl text-sm mb-6 border border-red-500/20 dark:border-red-500/30 backdrop-blur-md">
                {localError}
                {localError.includes('already exists') && (
                  <div className="mt-2">
                    <Link
                      to="/login"
                      className="inline-block text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Go to Sign In &rarr;
                    </Link>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <div className="relative group">
                  <MdPerson
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 group-focus-within:text-blue-600 dark:group-focus-within:text-blue-400 transition-colors"
                    size={20}
                  />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setLocalError('');
                    }}
                    className="auth-input w-full p-3.5 pl-12"
                    placeholder="Full Name"
                    required
                  />
                </div>
              </div>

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
                    placeholder="Password (min. 6 characters)"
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

              <div>
                <div className="relative group">
                  <MdLock
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 group-focus-within:text-blue-600 dark:group-focus-within:text-blue-400 transition-colors"
                    size={20}
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setLocalError('');
                    }}
                    className="auth-input w-full p-3.5 pl-12 pr-12"
                    placeholder="Confirm Password"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !name || !email || !password || !confirmPassword}
                className="auth-btn w-full mt-2 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
              >
                {isSubmitting ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                    </svg>
                    <span>Sending Verification Code...</span>
                  </>
                ) : (
                  <>
                    <span>Verify Email & Sign Up</span>
                    <MdArrowForward size={18} />
                  </>
                )}
              </button>
            </form>

            <p className="mt-8 text-center text-slate-600 dark:text-slate-400 text-sm font-medium">
              Already have an account?{' '}
              <Link
                to="/login"
                className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
              >
                Sign In
              </Link>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthBackground>
  );
};

export default Register;
