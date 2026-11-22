const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('../../config/db');
const {
  generateToken,
  sanitizeUser,
  isValidEmail,
  normalizePhone
} = require('../../utils/authUtils');

// Tutor Registration (Signup)
async function register(req, res) {
  try {
    const {
      email,
      password,
      confirm_password,
      full_name,
      name,
      phone,
      experience_years,
      qualification,
      college_university,
      subjects,
      teaching_locations = 'Hyderabad, Online',
      teaching_mode = 'both',
      state = 'TS',
      district = 'Hyderabad',
      gender,
      classes_taught,
      languages,
      expected_monthly_fee = 3000,
      bio,
      headline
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
    if (!qualification || !String(qualification).trim()) {
      return res.status(400).json({ success: false, message: 'Qualification is required.' });
    }
    if (!subjects || (Array.isArray(subjects) && subjects.length === 0) || (typeof subjects === 'string' && !subjects.trim())) {
      return res.status(400).json({ success: false, message: 'Teaching subjects are required.' });
    }
    if (experience_years === undefined || experience_years === '' || isNaN(parseInt(experience_years, 10))) {
      return res.status(400).json({ success: false, message: 'Teaching experience (years) is required.' });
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
    const subjectsArray = Array.isArray(subjects)
      ? subjects.map(s => String(s).trim()).filter(Boolean)
      : String(subjects).split(',').map(s => s.trim()).filter(Boolean);

    const languagesArray = Array.isArray(languages)
      ? languages
      : (typeof languages === 'string' && languages.trim()
        ? languages.split(',').map(s => s.trim()).filter(Boolean)
        : ['English', 'Telugu']);

    const classesArray = Array.isArray(classes_taught)
      ? classes_taught
      : (typeof classes_taught === 'string' && classes_taught.trim()
        ? classes_taught.split(',').map(s => s.trim()).filter(Boolean)
        : ['Intermediate 1st Year', 'Intermediate 2nd Year', 'EAPCET Long Term']);

    const validMode = ['online', 'offline', 'both'].includes(String(teaching_mode).toLowerCase())
      ? String(teaching_mode).toLowerCase()
      : 'both';
    const validGender = gender && ['male', 'female', 'other'].includes(String(gender).toLowerCase())
      ? String(gender).toLowerCase()
      : null;

    const stateCode = String(state).toUpperCase().includes('AP') ? 'AP' : 'TS';

    const { tutorUserId, createdUser, profile } = await withTransaction(async (txQuery) => {
      const userRes = await txQuery(
        `INSERT INTO users (name, email, password_hash, role, phone, state, district, is_active)
         VALUES (?, ?, ?, 'tutor', ?, ?, ?, 1)`,
        [displayName, cleanEmail, passwordHash, cleanPhone, stateCode, String(district).trim()]
      );
      const newUserId = userRes.insertId;

      await txQuery(
        `INSERT INTO tutor_profiles (
          user_id, qualification, college_university, experience_years,
          subjects, teaching_locations, teaching_mode, state, district,
          gender, classes_taught, languages, expected_monthly_fee,
          bio, headline, verification_status, subscription_status, is_verified, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', 0, NOW())`,
        [
          newUserId,
          String(qualification).trim(),
          college_university ? String(college_university).trim() : null,
          parseInt(experience_years, 10) || 0,
          JSON.stringify(subjectsArray),
          String(teaching_locations).trim(),
          validMode,
          stateCode,
          String(district).trim(),
          validGender,
          JSON.stringify(classesArray),
          JSON.stringify(languagesArray),
          parseFloat(expected_monthly_fee) || 3000.00,
          bio ? String(bio).trim() : 'Dedicated CET and Board faculty.',
          headline ? String(headline).trim() : `${qualification} • ${experience_years} Years Experience`
        ]
      );

      // Create Admin In-App Notification for new Tutor verification
      const admins = await txQuery("SELECT id FROM users WHERE role = 'admin'");
      for (const adm of admins) {
        await txQuery(
          `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
           VALUES (?, 'New Tutor Registration Pending Verification', ?, 'tutor_verification', ?, 0)`,
          [
            adm.id,
            `${displayName} (${qualification}, ${experience_years} yrs exp) registered as a Tutor. Please review qualifications.`,
            newUserId
          ]
        );
      }

      const [u] = await txQuery('SELECT * FROM users WHERE id = ?', [newUserId]);
      const [tp] = await txQuery('SELECT * FROM tutor_profiles WHERE user_id = ?', [newUserId]);
      return { tutorUserId: newUserId, createdUser: u, profile: tp };
    });

    const token = generateToken(createdUser);

    res.status(201).json({
      success: true,
      message: 'Tutor profile submitted successfully! Your account is pending admin verification. Once verified, you will be invited to activate your plan.',
      token,
      user: sanitizeUser(createdUser, { tutor_profile: profile }),
      verification_status: 'pending',
      requires_verification: true
    });
  } catch (err) {
    console.error('Tutor signup error:', err);
    res.status(500).json({ success: false, message: 'Tutor signup failed.' });
  }
}

// Tutor Login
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
      return res.status(401).json({ success: false, message: 'Invalid tutor credentials.' });
    }

    const user = users[0];
    if (String(user.role).toLowerCase() !== 'tutor') {
      return res.status(403).json({
        success: false,
        message: `This account is registered as ${user.role}. Please use the ${user.role} login portal.`
      });
    }
    if (user.is_active === 0) {
      return res.status(403).json({ success: false, message: 'Your tutor account is suspended.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Incorrect password.' });
    }

    const [tp] = await query('SELECT * FROM tutor_profiles WHERE user_id = ?', [user.id]);
    if (!tp) {
      return res.status(403).json({ success: false, message: 'Tutor profile not found for this account.' });
    }

    const vStatus = String(tp.verification_status || 'pending').toLowerCase();
    if (vStatus === 'pending') {
      return res.status(403).json({
        success: false,
        status: 'PENDING_VERIFICATION',
        message: 'Your tutor profile is under admin verification. You will be able to activate your subscription once approved.'
      });
    }
    if (vStatus === 'rejected') {
      return res.status(403).json({
        success: false,
        status: 'REJECTED',
        message: `Your tutor application was not approved. ${tp.admin_notes || ''}`
      });
    }

    // Check tutor subscription payment
    const [sub] = await query(
      `SELECT * FROM subscriptions 
       WHERE user_id = ? AND account_type = 'tutor' AND status = 'active' AND (expires_at IS NULL OR expires_at > NOW())
       LIMIT 1`,
      [user.id]
    );

    const isSubscribed = Boolean(sub || tp.subscription_status === 'active');
    if (!isSubscribed) {
      const tutorPlans = await query("SELECT * FROM subscription_plans WHERE account_type = 'tutor' AND is_active = 1");
      const tempToken = generateToken(user);
      return res.status(402).json({
        success: false,
        status: 'PAYMENT_REQUIRED',
        message: 'Your tutor profile is approved! Please activate your tutor subscription plan to start accepting tuition inquiries.',
        token: tempToken,
        user: sanitizeUser(user, { tutor_profile: tp }),
        plans: tutorPlans
      });
    }

    const token = generateToken(user);
    res.json({
      success: true,
      message: 'Tutor login successful.',
      token,
      user: sanitizeUser(user, { tutor_profile: tp, active_subscription: sub || null })
    });
  } catch (err) {
    console.error('Tutor login error:', err);
    res.status(500).json({ success: false, message: 'Tutor login failed.' });
  }
}

module.exports = {
  register,
  login
};
