const bcrypt = require('bcryptjs');
const { query } = require('../../config/db');
const { recordDailyLoginStreak } = require('../../services/streakService');
const {
  generateToken,
  sanitizeUser,
  isValidEmail,
  normalizePhone
} = require('../../utils/authUtils');

// Student Registration
async function register(req, res) {
  try {
    const {
      email,
      password,
      confirm_password,
      full_name,
      name,
      phone,
      class_year,
      state = 'AP',
      district,
      state_preference,
      referral_code
    } = req.body;

    const displayName = (full_name || name || '').trim();
    const cleanEmail = String(email || '').toLowerCase().trim();
    const cleanPhone = phone ? String(phone).trim() : '';
    const normDigits = normalizePhone(cleanPhone);

    if (!displayName || displayName.length < 2) {
      return res.status(400).json({ success: false, message: 'Full name is required.' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!cleanPhone || normDigits.length < 10) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 10-digit mobile number.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }
    if (confirm_password !== undefined && password !== confirm_password) {
      return res.status(400).json({ success: false, message: 'Password and confirm password do not match.' });
    }
    if (!class_year || !String(class_year).trim()) {
      return res.status(400).json({ success: false, message: 'Class / Intermediate year is required.' });
    }
    if (!state || !String(state).trim() || !district || !String(district).trim()) {
      return res.status(400).json({ success: false, message: 'State and district are required.' });
    }

    let referrerUser = null;
    if (referral_code && String(referral_code).trim()) {
      const cleanRef = String(referral_code).trim().toUpperCase();
      const refRows = await query(
        'SELECT id, name, email FROM users WHERE UPPER(referral_code) = ? LIMIT 1',
        [cleanRef]
      );
      if (!refRows || refRows.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid referral code entered. Please check or leave blank to continue.'
        });
      }
      referrerUser = refRows[0];
    }

    const existingEmail = await query('SELECT id FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
    if (existingEmail.length > 0) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const existingPhone = await query(
      "SELECT id FROM users WHERE REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+91', '') = ? LIMIT 1",
      [normDigits]
    );
    if (existingPhone.length > 0) {
      return res.status(409).json({ success: false, message: 'An account with this mobile number already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const stateUpper = String(state_preference || state).toUpperCase();
    const stateCode = stateUpper.includes('TS') || stateUpper.includes('TG') || stateUpper.includes('TELANGANA') ? 'TS' : 'AP';
    const stateExam = stateCode === 'TS' ? 'TS_EAPCET' : 'AP_EAPCET';

    const result = await query(
      `INSERT INTO users (name, email, password_hash, role, state_exam, phone, class_year, state, district, referred_by_id, is_active)
       VALUES (?, ?, ?, 'student', ?, ?, ?, ?, ?, ?, 1)`,
      [
        displayName,
        cleanEmail,
        passwordHash,
        stateExam,
        cleanPhone,
        String(class_year).trim(),
        stateCode,
        String(district).trim(),
        referrerUser ? referrerUser.id : null
      ]
    );

    const userId = result.insertId;
    const myReferralCode = `CB${String(userId).padStart(5, '0')}`;
    await query('UPDATE users SET referral_code = ? WHERE id = ?', [myReferralCode, userId]);

    if (referrerUser) {
      await query(
        'INSERT INTO referrals (referrer_id, referred_user_id, referral_code, reward_status) VALUES (?, ?, ?, "DISABLED")',
        [referrerUser.id, userId, String(referral_code).trim().toUpperCase()]
      );
    }

    const [created] = await query('SELECT * FROM users WHERE id = ?', [userId]);
    const token = generateToken(created);

    res.status(201).json({
      success: true,
      message: 'Student account registered successfully.',
      token,
      user: sanitizeUser(created)
    });
  } catch (err) {
    console.error('Student signup error:', err);
    res.status(500).json({ success: false, message: 'Error creating student account.' });
  }
}

// Student Login
async function login(req, res) {
  try {
    const { email, identifier, password } = req.body;
    const loginKey = String(identifier || email || '').trim();
    if (!loginKey || !password) {
      return res.status(400).json({ success: false, message: 'Email/mobile and password are required.' });
    }

    const cleanEmail = loginKey.toLowerCase();
    const digits = normalizePhone(loginKey);

    const users = await query(
      `SELECT * FROM users
       WHERE email = ?
          OR (phone IS NOT NULL AND REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+91', '') = ?)
       LIMIT 1`,
      [cleanEmail, digits || '__none__']
    );

    if (!users || users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Account not found.' });
    }

    const user = users[0];
    if (String(user.role).toLowerCase() !== 'student') {
      return res.status(403).json({
        success: false,
        message: `This account is registered as ${user.role}. Please use the ${user.role} login portal.`
      });
    }
    if (user.is_active === 0) {
      return res.status(403).json({ success: false, message: 'Your account is suspended. Contact administrator.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Incorrect password.' });
    }

    const [sub] = await query(
      'SELECT * FROM subscriptions WHERE user_id = ? AND status = "active" ORDER BY expires_at DESC LIMIT 1',
      [user.id]
    );

    let streak = null;
    try {
      streak = await recordDailyLoginStreak(user.id);
    } catch (streakErr) {
      console.warn('Streak recording on student login error:', streakErr);
    }

    const token = generateToken(user);
    res.json({
      success: true,
      message: 'Student login successful.',
      token,
      user: sanitizeUser(user, { active_subscription: sub || null }),
      streak
    });
  } catch (err) {
    console.error('Student login error:', err);
    res.status(500).json({ success: false, message: 'Login failed.' });
  }
}

module.exports = {
  register,
  login
};
