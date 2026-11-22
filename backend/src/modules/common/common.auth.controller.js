const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { query } = require('../../config/db');
const { sendPasswordResetOtpEmail } = require('../../services/emailService');
const {
  sanitizeUser,
  isValidEmail
} = require('../../utils/authUtils');

// Forgot password - request 6-digit OTP code
async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    const cleanEmail = String(email || '').toLowerCase().trim();
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid registered email.' });
    }

    const users = await query('SELECT id, name, role, is_active FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'No account found with that email address.' });
    }

    const user = users[0];
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');

    await query(
      'UPDATE users SET reset_token_hash = ?, reset_token_expires_at = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id = ?',
      [codeHash, user.id]
    );

    await query(
      'INSERT INTO password_resets (email, otp_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))',
      [cleanEmail, codeHash]
    );

    await sendPasswordResetOtpEmail(cleanEmail, code, user.name || 'Student');

    const payload = {
      success: true,
      message: 'A 6-digit verification code has been dispatched to your email address and is valid for 15 minutes.'
    };
    if (process.env.NODE_ENV !== 'production') {
      payload.verification_code = code;
    }

    res.json(payload);
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ success: false, message: 'Failed initiating password reset.' });
  }
}

// Reset password - verify code and set new password
async function resetPassword(req, res) {
  try {
    const { email, code, reset_code, new_password, confirm_password } = req.body;
    const cleanEmail = String(email || '').toLowerCase().trim();
    const submittedCode = String(reset_code || code || '').trim();

    if (!isValidEmail(cleanEmail) || !submittedCode) {
      return res.status(400).json({ success: false, message: 'Email and verification code are required.' });
    }
    if (!new_password || String(new_password).length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
    }
    if (confirm_password !== undefined && new_password !== confirm_password) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    const users = await query(
      `SELECT id, reset_token_hash, reset_token_expires_at
       FROM users WHERE email = ? LIMIT 1`,
      [cleanEmail]
    );
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    const user = users[0];
    const submittedHash = crypto.createHash('sha256').update(submittedCode).digest('hex');

    if (
      !user.reset_token_hash ||
      user.reset_token_hash !== submittedHash ||
      !user.reset_token_expires_at ||
      new Date(user.reset_token_expires_at).getTime() < Date.now()
    ) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset verification code.' });
    }

    const newHash = await bcrypt.hash(new_password, 10);
    await query(
      'UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_token_expires_at = NULL WHERE id = ?',
      [newHash, user.id]
    );

    res.json({
      success: true,
      message: 'Password reset successful. You can now sign in with your new password.'
    });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ success: false, message: 'Failed resetting password.' });
  }
}

// Get authenticated user details
async function getMe(req, res) {
  try {
    const user = req.user;
    let extra = {};

    if (String(user.role).toLowerCase() === 'student') {
      const [subs] = await query(
        'SELECT * FROM subscriptions WHERE user_id = ? AND status = "active" ORDER BY expires_at DESC LIMIT 1',
        [user.id]
      );
      extra = { active_subscription: subs || null };
    } else if (String(user.role).toLowerCase() === 'tutor') {
      const [tp] = await query('SELECT * FROM tutor_profiles WHERE user_id = ?', [user.id]);
      extra = { tutor_profile: tp || null, profile: tp || null };
    } else if (String(user.role).toLowerCase() === 'teacher') {
      const [member] = await query(
        `SELECT m.*, i.name as institute_name, i.code as institute_code
         FROM institute_members m
         JOIN institutes i ON m.institute_id = i.id
         WHERE m.user_id = ?`,
        [user.id]
      );
      extra = { institute: member || null };
    }

    res.json({
      success: true,
      user: sanitizeUser(user, extra)
    });
  } catch (err) {
    console.error('Me endpoint error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching profile.' });
  }
}

// Update profile details
async function updateProfile(req, res) {
  try {
    const { full_name, phone, class_year, state, district, avatar_url } = req.body;
    const stateCode = state ? (String(state).toUpperCase().includes('TS') ? 'TS' : 'AP') : undefined;
    const stateExam = stateCode ? (stateCode === 'TS' ? 'TS_EAPCET' : 'AP_EAPCET') : undefined;

    await query(
      `UPDATE users
       SET name = COALESCE(?, name),
           phone = COALESCE(?, phone),
           class_year = COALESCE(?, class_year),
           state = COALESCE(?, state),
           district = COALESCE(?, district),
           state_exam = COALESCE(?, state_exam),
           avatar_url = COALESCE(?, avatar_url)
       WHERE id = ?`,
      [
        full_name ? String(full_name).trim() : null,
        phone ? String(phone).trim() : null,
        class_year ? String(class_year).trim() : null,
        stateCode || null,
        district ? String(district).trim() : null,
        stateExam || null,
        avatar_url || null,
        req.user.id
      ]
    );

    const [updated] = await query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: sanitizeUser(updated)
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ success: false, message: 'Failed updating profile.' });
  }
}

// Logout acknowledgement
function logout(req, res) {
  res.json({ success: true, message: 'Logged out successfully.' });
}

module.exports = {
  forgotPassword,
  resetPassword,
  getMe,
  updateProfile,
  logout
};
