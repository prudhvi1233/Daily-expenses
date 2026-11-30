const nodemailer = require('nodemailer');

let cachedTransporter = null;

// Create reusable transporter object using environment variables
const getTransporter = async () => {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  const { EMAIL_SERVICE, EMAIL_USER, EMAIL_PASS, EMAIL_HOST, EMAIL_PORT, EMAIL_SECURE } = process.env;

  // If real credentials are provided
  if (EMAIL_USER && EMAIL_PASS) {
    const cleanPass = String(EMAIL_PASS).replace(/\s+/g, '');
    if (EMAIL_SERVICE === 'gmail' || (!EMAIL_HOST && EMAIL_USER.includes('@gmail.com'))) {
      cachedTransporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        connectionTimeout: 6000, // 6s timeout so it doesn't hang indefinitely on restrictive cloud hosts
        greetingTimeout: 6000,
        socketTimeout: 6000,
        auth: {
          user: EMAIL_USER.trim(),
          pass: cleanPass,
        },
      });
      return cachedTransporter;
    }

    // Custom SMTP server configuration
    cachedTransporter = nodemailer.createTransport({
      host: EMAIL_HOST || 'smtp.gmail.com',
      port: Number(EMAIL_PORT) || 587,
      secure: EMAIL_SECURE === 'true',
      connectionTimeout: 6000,
      greetingTimeout: 6000,
      socketTimeout: 6000,
      auth: {
        user: EMAIL_USER.trim(),
        pass: cleanPass,
      },
    });
    return cachedTransporter;
  }

  // Development fallback using Ethereal Test Account if no credentials are configured
  console.warn('\x1b[33m%s\x1b[0m', '⚠️ [EMAIL SERVICE] EMAIL_USER / EMAIL_PASS not set in server/.env. Using Ethereal test account.');
  const testAccount = await nodemailer.createTestAccount();
  cachedTransporter = nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    connectionTimeout: 6000,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
  return cachedTransporter;
};

// Send email using Brevo (Sendinblue) HTTPS API (Port 443 - Never blocked by Render Free Tier)
const sendViaBrevo = async ({ to, subject, html, text, name }) => {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.EMAIL_USER || 'prudhvibehara34@gmail.com';
  const senderName = 'Daily Expenses';

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey.trim(),
      'Content-Type': 'application/json',
      'accept': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: to, name: name || to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || `Brevo API error: ${response.statusText}`);
  }

  console.log(`\x1b[32m[BREVO API SENT]\x1b[0m To: ${to} | MessageId: ${data.messageId}`);
  return { messageId: data.messageId };
};

// Send email using Resend HTTPS API (Port 443 - Never blocked by Render Free Tier)
const sendViaResend = async ({ to, subject, html, text }) => {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'Daily Expenses <onboarding@resend.dev>';

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
      text,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || `Resend API error: ${response.statusText}`);
  }

  console.log(`\x1b[32m[RESEND API SENT]\x1b[0m To: ${to} | Id: ${data.id}`);
  return { messageId: data.id };
};

/**
 * Send professional OTP email
 * Supports: Brevo HTTPS API, Resend HTTPS API, and Nodemailer SMTP (Gmail/Custom)
 */
const sendOtpEmail = async ({ to, otp, purpose, name }) => {
  const isLogin = purpose === 'login';
  const actionTitle = isLogin ? 'Sign-In Verification' : 'Account Registration';
  const actionDescription = isLogin
    ? 'Use the verification code below to sign in to your Daily Expenses account.'
    : 'Welcome to Daily Expenses! Use the verification code below to complete your registration.';

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${actionTitle} - Daily Expenses</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background-color: #f1f5f9;
          margin: 0;
          padding: 0;
          -webkit-text-size-adjust: none;
        }
        .container {
          max-width: 520px;
          margin: 30px auto;
          background-color: #ffffff;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 10px 25px rgba(0,0,0,0.06);
          border: 1px solid #e2e8f0;
        }
        .header {
          background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 50%, #06b6d4 100%);
          padding: 32px 24px;
          text-align: center;
        }
        .header h1 {
          color: #ffffff;
          margin: 0;
          font-size: 26px;
          font-weight: 800;
          letter-spacing: -0.5px;
        }
        .header p {
          color: #e0f2fe;
          margin: 6px 0 0 0;
          font-size: 14px;
          font-weight: 500;
        }
        .content {
          padding: 36px 32px;
          color: #334155;
        }
        .greeting {
          font-size: 17px;
          font-weight: 600;
          color: #0f172a;
          margin-bottom: 12px;
        }
        .desc {
          font-size: 15px;
          line-height: 1.6;
          color: #475569;
          margin-bottom: 28px;
        }
        .otp-container {
          background: #f0f7ff;
          border: 2px dashed #3b82f6;
          border-radius: 14px;
          padding: 24px 16px;
          text-align: center;
          margin-bottom: 28px;
        }
        .otp-label {
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          color: #2563eb;
          font-weight: 700;
          margin-bottom: 8px;
        }
        .otp-code {
          font-size: 38px;
          font-weight: 800;
          letter-spacing: 10px;
          color: #1e3a8a;
          font-family: 'Courier New', Courier, monospace;
          margin: 4px 0;
        }
        .otp-expiry {
          font-size: 13px;
          color: #64748b;
          margin-top: 8px;
          font-weight: 500;
        }
        .alert-box {
          background-color: #fef2f2;
          border-left: 4px solid #ef4444;
          padding: 14px 16px;
          border-radius: 8px;
          margin-bottom: 28px;
        }
        .alert-box p {
          margin: 0;
          font-size: 13px;
          color: #991b1b;
          line-height: 1.5;
        }
        .footer {
          background-color: #f8fafc;
          padding: 20px 24px;
          text-align: center;
          border-top: 1px solid #e2e8f0;
          font-size: 12px;
          color: #94a3b8;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Daily Expenses</h1>
          <p>Intelligent Financial Companion</p>
        </div>
        <div class="content">
          <div class="greeting">Hello${name ? ` ${name}` : ''},</div>
          <div class="desc">${actionDescription}</div>
          
          <div class="otp-container">
            <div class="otp-label">Your One-Time Password</div>
            <div class="otp-code">${otp}</div>
            <div class="otp-expiry">⏱️ Valid for <strong>5 minutes</strong> only</div>
          </div>

          <div class="alert-box">
            <p><strong>🔒 Security Warning:</strong> Never share this OTP with anyone. The Daily Expenses team will never ask for your code or credentials. If you did not request this, please ignore this email.</p>
          </div>
        </div>
        <div class="footer">
          <p>&copy; ${new Date().getFullYear()} Daily Expenses. All rights reserved.</p>
          <p>This is an automated message, please do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const subject = `[${otp}] Your Daily Expenses ${actionTitle} Code`;
  const text = `Your Daily Expenses verification code is: ${otp}. It expires in 5 minutes. Please do NOT share this code with anyone.`;

  // 1. If Brevo API Key is configured, use HTTPS API (never blocked by Render)
  if (process.env.BREVO_API_KEY) {
    return await sendViaBrevo({ to, subject, html: htmlContent, text, name });
  }

  // 2. If Resend API Key is configured, use HTTPS API (never blocked by Render)
  if (process.env.RESEND_API_KEY) {
    return await sendViaResend({ to, subject, html: htmlContent, text });
  }

  // 3. Fallback to Nodemailer SMTP (Works on Localhost and Paid Render, but blocked by Render Free Tier)
  try {
    const transporter = await getTransporter();
    const fromAddress = process.env.EMAIL_FROM || (process.env.EMAIL_USER ? `"Daily Expenses" <${process.env.EMAIL_USER}>` : '"Daily Expenses" <no-reply@dailyexpenses.com>');

    const mailOptions = {
      from: fromAddress,
      to,
      subject,
      text,
      html: htmlContent,
    };

    const info = await transporter.sendMail(mailOptions);
    
    if (info.messageId) {
      console.log(`\x1b[32m[EMAIL SENT]\x1b[0m To: ${to} | MessageId: ${info.messageId} | OTP: ${otp}`);
      const preview = nodemailer.getTestMessageUrl(info);
      if (preview) {
        console.log(`\x1b[36m[EMAIL PREVIEW LINK]\x1b[0m ${preview}`);
      }
    }

    return info;
  } catch (err) {
    if (err.code === 'ETIMEDOUT' || err.message?.includes('timeout') || err.message?.includes('Connection timeout')) {
      throw new Error(
        'Email delivery timed out. Note: Render Free Tier blocks outbound SMTP ports 465/587. Please add a BREVO_API_KEY or RESEND_API_KEY to your Render Environment Settings for HTTPS email delivery.'
      );
    }
    throw err;
  }
};

module.exports = { sendOtpEmail };
