import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MdEmail, MdArrowBack, MdRefresh, MdCheckCircle, MdErrorOutline } from 'react-icons/md';

const OtpVerification = ({
  email,
  title = 'Verify Your Email',
  subtitle = 'Enter the 6-digit verification code sent to',
  onVerify,
  onResend,
  onBack,
  expiryMinutes = 5,
  cooldownSeconds = 45,
}) => {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(cooldownSeconds);
  const [canResend, setCanResend] = useState(false);
  const [totalExpirySeconds, setTotalExpirySeconds] = useState(expiryMinutes * 60);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const inputRefs = useRef([]);

  // Auto-focus first input on mount
  useEffect(() => {
    if (inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, []);

  // Cooldown timer for Resend button
  useEffect(() => {
    let interval = null;
    if (timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    } else {
      setCanResend(true);
    }
    return () => clearInterval(interval);
  }, [timer]);

  // Overall OTP Expiration countdown
  useEffect(() => {
    let expiryInterval = null;
    if (totalExpirySeconds > 0) {
      expiryInterval = setInterval(() => {
        setTotalExpirySeconds((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(expiryInterval);
  }, [totalExpirySeconds]);

  // Format MM:SS for expiry timer
  const formatExpiryTime = (seconds) => {
    if (seconds <= 0) return 'Expired';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleChange = (index, value) => {
    setErrorMsg('');
    setSuccessMsg('');

    // Accept only digits
    const cleanedValue = value.replace(/\D/g, '');
    if (!cleanedValue) {
      const newOtp = [...otp];
      newOtp[index] = '';
      setOtp(newOtp);
      return;
    }

    const digit = cleanedValue.slice(-1);
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);

    // Automatically focus next input box
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    } else {
      // If last digit filled, check if complete
      const fullCode = newOtp.join('');
      if (fullCode.length === 6) {
        handleAutoSubmit(fullCode);
      }
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (!otp[index] && index > 0) {
        // Move to previous box if current is empty
        inputRefs.current[index - 1]?.focus();
        const newOtp = [...otp];
        newOtp[index - 1] = '';
        setOtp(newOtp);
      } else {
        const newOtp = [...otp];
        newOtp[index] = '';
        setOtp(newOtp);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    setErrorMsg('');
    const pastedData = e.clipboardData.getData('text/plain').trim().replace(/\D/g, '');

    if (pastedData.length >= 6) {
      const digits = pastedData.slice(0, 6).split('');
      setOtp(digits);
      inputRefs.current[5]?.focus();
      handleAutoSubmit(digits.join(''));
    } else if (pastedData.length > 0) {
      const digits = pastedData.split('');
      const newOtp = [...otp];
      digits.forEach((d, idx) => {
        if (idx < 6) newOtp[idx] = d;
      });
      setOtp(newOtp);
      inputRefs.current[Math.min(digits.length, 5)]?.focus();
    }
  };

  const handleAutoSubmit = async (code) => {
    await performVerify(code);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fullCode = otp.join('');
    if (fullCode.length < 6) {
      setErrorMsg('Please enter all 6 digits of your verification code.');
      return;
    }
    await performVerify(fullCode);
  };

  const performVerify = async (code) => {
    try {
      setIsVerifying(true);
      setErrorMsg('');
      setSuccessMsg('');
      await onVerify(code);
    } catch (err) {
      setErrorMsg(err.message || 'Verification failed. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!canResend || isResending) return;
    try {
      setIsResending(true);
      setErrorMsg('');
      setSuccessMsg('');
      const res = await onResend();
      setSuccessMsg(res?.message || 'New verification code sent to your email.');
      setTimer(cooldownSeconds);
      setCanResend(false);
      setTotalExpirySeconds(expiryMinutes * 60);
      setOtp(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to resend code. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3 }}
      className="auth-glass p-6 sm:p-8 w-[95%] sm:w-full"
    >
      <div className="flex items-center justify-between mb-4">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors"
          >
            <MdArrowBack size={18} />
            <span>Back</span>
          </button>
        )}
        <div className="flex items-center gap-1.5 ml-auto text-xs font-semibold text-slate-500 dark:text-slate-400 bg-black/5 dark:bg-white/5 px-2.5 py-1 rounded-full border border-black/5 dark:border-white/5">
          <span>⏱️ Expires:</span>
          <span className={totalExpirySeconds < 60 ? 'text-red-500 font-bold' : 'text-blue-500 dark:text-blue-400'}>
            {formatExpiryTime(totalExpirySeconds)}
          </span>
        </div>
      </div>

      <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-2">{title}</h2>
      <div className="text-slate-600 dark:text-slate-400 mb-6 text-sm font-medium">
        <p>{subtitle}</p>
        <div className="flex items-center gap-2 mt-1 text-blue-600 dark:text-blue-400 font-semibold break-all">
          <MdEmail size={16} className="shrink-0" />
          <span>{email}</span>
        </div>
      </div>

      <AnimatePresence>
        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-start gap-2 bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-300 p-3 rounded-xl text-sm mb-5 border border-red-500/20 dark:border-red-500/30 backdrop-blur-md"
          >
            <MdErrorOutline size={18} className="shrink-0 mt-0.5" />
            <span className="flex-1 leading-snug">{errorMsg}</span>
          </motion.div>
        )}

        {successMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2 bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300 p-3 rounded-xl text-sm mb-5 border border-emerald-500/20 dark:border-emerald-500/30 backdrop-blur-md"
          >
            <MdCheckCircle size={18} className="shrink-0" />
            <span className="flex-1 leading-snug">{successMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 6 Digit Input Boxes */}
        <div className="flex justify-center items-center gap-2 sm:gap-3" onPaste={handlePaste}>
          {otp.map((digit, index) => (
            <input
              key={index}
              ref={(el) => (inputRefs.current[index] = el)}
              type="text"
              inputMode="numeric"
              maxLength={1}
              autoComplete="one-time-code"
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              disabled={isVerifying || totalExpirySeconds <= 0}
              className={`w-10 h-12 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-bold rounded-xl border transition-all duration-200 outline-none
                ${
                  digit
                    ? 'border-blue-500 bg-blue-500/10 text-slate-900 dark:text-white shadow-[0_0_12px_rgba(59,130,246,0.25)]'
                    : 'border-slate-300 dark:border-white/10 bg-black/5 dark:bg-white/5 text-slate-900 dark:text-white focus:border-blue-500 focus:bg-blue-500/5'
                }
                ${totalExpirySeconds <= 0 ? 'opacity-50 cursor-not-allowed' : ''}
              `}
            />
          ))}
        </div>

        {/* Action Button */}
        <button
          type="submit"
          disabled={isVerifying || otp.join('').length < 6 || totalExpirySeconds <= 0}
          className="auth-btn w-full flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
        >
          {isVerifying ? (
            <>
              <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
              </svg>
              <span>Verifying Code...</span>
            </>
          ) : (
            <span>Verify & Continue</span>
          )}
        </button>

        {/* Resend Cooldown Section */}
        <div className="flex flex-col sm:flex-row items-center justify-between text-xs sm:text-sm text-slate-600 dark:text-slate-400 gap-2 pt-2 border-t border-black/5 dark:border-white/5">
          <span>Didn't receive the email?</span>
          {canResend ? (
            <button
              type="button"
              onClick={handleResend}
              disabled={isResending}
              className="flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
            >
              <MdRefresh size={16} className={isResending ? 'animate-spin' : ''} />
              <span>{isResending ? 'Sending...' : 'Resend Code'}</span>
            </button>
          ) : (
            <span className="font-medium text-slate-400 dark:text-slate-500">
              Resend in <strong className="text-slate-600 dark:text-slate-300">{timer}s</strong>
            </span>
          )}
        </div>
      </form>
    </motion.div>
  );
};

export default OtpVerification;
