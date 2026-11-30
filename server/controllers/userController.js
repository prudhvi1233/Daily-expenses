const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Otp = require('../models/Otp');
const Expense = require('../models/Expense');
const Budget = require('../models/Budget');
const Goal = require('../models/Goal');
const Task = require('../models/Task');
const QuickExpense = require('../models/QuickExpense');
const { sendOtpEmail } = require('../utils/sendEmail');

// Generate JWT token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '30d' });
};

// Encryption helpers for temporary password storage in pending registration
const ENCRYPTION_KEY = crypto
  .createHash('sha256')
  .update(String(process.env.JWT_SECRET || 'fallback_secret_32_bytes_key_xyz'))
  .digest(); // 32 bytes
const IV_LENGTH = 16;

const encryptText = (text) => {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
};

const decryptText = (text) => {
  const textParts = text.split(':');
  const iv = Buffer.from(textParts.shift(), 'hex');
  const encryptedText = Buffer.from(textParts.join(':'), 'hex');
  const decipher = crypto.createDecipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
};

const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// ==========================================
// 1. LOGIN WITH OTP
// ==========================================

// @desc    Send OTP for login
// @route   POST /api/users/login/send-otp
// @access  Public
const sendLoginOtp = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email || !isValidEmail(email)) {
      res.status(400);
      throw new Error('Please enter a valid email address');
    }

    const normalizedEmail = email.toLowerCase().trim();

    // 1. Check whether user exists in MongoDB users collection
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({
        message: 'No account found with this email. Please register first.',
      });
    }

    // 2. Check rate limit & cooldown for resend (45 seconds)
    const existingOtp = await Otp.findOne({ email: normalizedEmail, purpose: 'login' });
    if (existingOtp) {
      const timeSinceLast = Date.now() - new Date(existingOtp.lastSentAt).getTime();
      if (timeSinceLast < 45000) {
        const secondsRemaining = Math.ceil((45000 - timeSinceLast) / 1000);
        return res.status(429).json({
          message: `Please wait ${secondsRemaining}s before requesting a new code.`,
          cooldownRemaining: secondsRemaining,
        });
      }

      if (existingOtp.resendCount >= 5) {
        return res.status(429).json({
          message: 'Too many OTP requests. Please wait a few minutes before trying again.',
        });
      }
    }

    // 3. Generate secure random 6-digit numeric OTP
    const rawOtp = crypto.randomInt(100000, 1000000).toString();

    // 4. Hash OTP with bcrypt before saving (never store plain text OTP)
    const salt = await bcrypt.genSalt(10);
    const hashedOtp = await bcrypt.hash(rawOtp, salt);

    // 5. Invalidate any existing OTP for this email and purpose
    await Otp.deleteMany({ email: normalizedEmail, purpose: 'login' });

    // 6. Save new OTP with 5-minute expiry
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
    await Otp.create({
      email: normalizedEmail,
      otp: hashedOtp,
      purpose: 'login',
      expiresAt,
      lastSentAt: new Date(),
      resendCount: existingOtp ? existingOtp.resendCount + 1 : 0,
    });

    // 7. Send OTP via Nodemailer email delivery service
    await sendOtpEmail({
      to: user.email,
      otp: rawOtp,
      purpose: 'login',
      name: user.name,
    });

    res.status(200).json({
      success: true,
      message: 'A 6-digit verification code has been sent to your email.',
      email: user.email,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify OTP and log in
// @route   POST /api/users/login/verify-otp
// @access  Public
const verifyLoginOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      res.status(400);
      throw new Error('Please provide email and verification code');
    }

    const normalizedEmail = email.toLowerCase().trim();
    const cleanOtp = String(otp).trim();

    // 1. Find OTP record in database
    const otpRecord = await Otp.findOne({ email: normalizedEmail, purpose: 'login' });

    if (!otpRecord) {
      return res.status(400).json({
        message: 'No active verification code found. Please request a new code.',
      });
    }

    // 2. Check if OTP is expired
    if (new Date() > new Date(otpRecord.expiresAt)) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'Verification code has expired. Please request a new one.',
      });
    }

    // 3. Check attempt limit
    if (otpRecord.attempts >= 5) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'Maximum verification attempts exceeded. Code invalidated. Please request a new code.',
      });
    }

    // 4. Compare entered OTP with hashed OTP
    const isMatch = await bcrypt.compare(cleanOtp, otpRecord.otp);
    if (!isMatch) {
      otpRecord.attempts += 1;
      await otpRecord.save();
      const attemptsRemaining = 5 - otpRecord.attempts;
      return res.status(400).json({
        message: attemptsRemaining > 0
          ? `Invalid verification code. ${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining.`
          : 'Invalid verification code. Maximum attempts reached. Please request a new code.',
      });
    }

    // 5. OTP is valid: invalidate immediately (single-use)
    await Otp.deleteOne({ _id: otpRecord._id });

    // 6. Find user and issue JWT
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({
        message: 'No account found with this email. Please register first.',
      });
    }

    res.status(200).json({
      _id: user.id,
      name: user.name,
      email: user.email,
      walletBalance: user.walletBalance,
      token: generateToken(user._id),
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 2. REGISTER WITH OTP
// ==========================================

// @desc    Send OTP for new user registration
// @route   POST /api/users/register/send-otp
// @access  Public
const sendRegisterOtp = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      res.status(400);
      throw new Error('Please fill in all required fields');
    }

    if (!isValidEmail(email)) {
      res.status(400);
      throw new Error('Please provide a valid email address');
    }

    if (password.length < 6) {
      res.status(400);
      throw new Error('Password must be at least 6 characters');
    }

    const normalizedEmail = email.toLowerCase().trim();

    // 1. Prevent duplicate registrations
    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({
        message: 'An account already exists with this email address. Please sign in.',
      });
    }

    // 2. Check rate limit & cooldown for resend (45 seconds)
    const existingOtp = await Otp.findOne({ email: normalizedEmail, purpose: 'register' });
    if (existingOtp) {
      const timeSinceLast = Date.now() - new Date(existingOtp.lastSentAt).getTime();
      if (timeSinceLast < 45000) {
        const secondsRemaining = Math.ceil((45000 - timeSinceLast) / 1000);
        return res.status(429).json({
          message: `Please wait ${secondsRemaining}s before requesting a new code.`,
          cooldownRemaining: secondsRemaining,
        });
      }

      if (existingOtp.resendCount >= 5) {
        return res.status(429).json({
          message: 'Too many OTP requests. Please wait a few minutes before trying again.',
        });
      }
    }

    // 3. Generate secure random 6-digit numeric OTP
    const rawOtp = crypto.randomInt(100000, 1000000).toString();

    // 4. Hash OTP with bcrypt before saving
    const salt = await bcrypt.genSalt(10);
    const hashedOtp = await bcrypt.hash(rawOtp, salt);

    // 5. Invalidate previous registration OTP for this email
    await Otp.deleteMany({ email: normalizedEmail, purpose: 'register' });

    // 6. Save temporary encrypted registration data and hashed OTP with 5-min expiry
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await Otp.create({
      email: normalizedEmail,
      otp: hashedOtp,
      purpose: 'register',
      userData: {
        name: name.trim(),
        encryptedPassword: encryptText(password),
      },
      expiresAt,
      lastSentAt: new Date(),
      resendCount: existingOtp ? existingOtp.resendCount + 1 : 0,
    });

    // 7. Send OTP via Nodemailer
    await sendOtpEmail({
      to: normalizedEmail,
      otp: rawOtp,
      purpose: 'register',
      name: name.trim(),
    });

    res.status(200).json({
      success: true,
      message: 'A 6-digit verification code has been sent to your email.',
      email: normalizedEmail,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify registration OTP and create user
// @route   POST /api/users/register/verify-otp
// @access  Public
const verifyRegisterOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      res.status(400);
      throw new Error('Please provide email and verification code');
    }

    const normalizedEmail = email.toLowerCase().trim();
    const cleanOtp = String(otp).trim();

    // 1. Find OTP record in database
    const otpRecord = await Otp.findOne({ email: normalizedEmail, purpose: 'register' });

    if (!otpRecord) {
      return res.status(400).json({
        message: 'No active verification code found. Please register again.',
      });
    }

    // 2. Check if expired
    if (new Date() > new Date(otpRecord.expiresAt)) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'Verification code has expired. Please register again.',
      });
    }

    // 3. Check attempt limit
    if (otpRecord.attempts >= 5) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'Maximum verification attempts exceeded. Please register again.',
      });
    }

    // 4. Compare entered OTP with hashed OTP
    const isMatch = await bcrypt.compare(cleanOtp, otpRecord.otp);
    if (!isMatch) {
      otpRecord.attempts += 1;
      await otpRecord.save();
      const attemptsRemaining = 5 - otpRecord.attempts;
      return res.status(400).json({
        message: attemptsRemaining > 0
          ? `Invalid verification code. ${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining.`
          : 'Invalid verification code. Maximum attempts reached. Please register again.',
      });
    }

    // 5. Check again for duplicate email
    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'An account already exists with this email address. Please sign in.',
      });
    }

    // 6. Decrypt user's password and create user in MongoDB
    const decryptedPassword = decryptText(otpRecord.userData.encryptedPassword);
    const user = await User.create({
      name: otpRecord.userData.name,
      email: normalizedEmail,
      password: decryptedPassword,
    });

    // 7. Invalidate/delete OTP immediately
    await Otp.deleteOne({ _id: otpRecord._id });

    if (user) {
      res.status(201).json({
        _id: user.id,
        name: user.name,
        email: user.email,
        walletBalance: user.walletBalance,
        token: generateToken(user._id),
      });
    } else {
      res.status(400);
      throw new Error('Failed to create user account');
    }
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 3. LEGACY & PROFILE APIS
// ==========================================

// @desc    Register new user (Direct fallback)
// @route   POST /api/users
// @access  Public
const registerUser = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      res.status(400);
      throw new Error('Please add all fields');
    }

    const normalizedEmail = email.toLowerCase().trim();
    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      res.status(400);
      throw new Error('User already exists');
    }

    const user = await User.create({ name, email: normalizedEmail, password });

    if (user) {
      res.status(201).json({
        _id: user.id,
        name: user.name,
        email: user.email,
        walletBalance: user.walletBalance,
        token: generateToken(user._id),
      });
    } else {
      res.status(400);
      throw new Error('Invalid user data');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate a user with password (Fallback)
// @route   POST /api/users/login
// @access  Public
const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const normalizedEmail = (email || '').toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (user && (await user.matchPassword(password))) {
      res.json({
        _id: user.id,
        name: user.name,
        email: user.email,
        walletBalance: user.walletBalance,
        token: generateToken(user._id),
      });
    } else {
      res.status(401);
      throw new Error('Invalid email or password');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Get user data
// @route   GET /api/users/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    res.status(200).json({
      _id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      walletBalance: req.user.walletBalance,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Clear all stored data for user (expenses, budgets, goals, tasks, wallet)
// @route   DELETE /api/users/clear-data
// @access  Private
const clearUserData = async (req, res, next) => {
  try {
    const userId = req.user.id;

    await Promise.all([
      Expense.deleteMany({ user: userId }),
      Budget.deleteMany({ user: userId }),
      Goal.deleteMany({ user: userId }),
      Task.deleteMany({ user: userId }),
      QuickExpense.deleteMany({ user: userId }),
      User.findByIdAndUpdate(userId, { walletBalance: 0 }, { new: true }),
    ]);

    res.status(200).json({
      success: true,
      message: 'All your stored data has been completely wiped.',
      walletBalance: 0,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Permanently delete account and all data
// @route   DELETE /api/users/account
// @access  Private
const deleteUserAccount = async (req, res, next) => {
  try {
    const userId = req.user.id;

    await Promise.all([
      Expense.deleteMany({ user: userId }),
      Budget.deleteMany({ user: userId }),
      Goal.deleteMany({ user: userId }),
      Task.deleteMany({ user: userId }),
      QuickExpense.deleteMany({ user: userId }),
      User.findByIdAndDelete(userId),
    ]);

    res.status(200).json({
      success: true,
      message: 'User account and all data permanently deleted.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  sendLoginOtp,
  verifyLoginOtp,
  sendRegisterOtp,
  verifyRegisterOtp,
  registerUser,
  loginUser,
  getMe,
  clearUserData,
  deleteUserAccount,
};
