const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('../../config/db');
const {
  generateToken,
  sanitizeUser,
  isValidEmail
} = require('../../utils/authUtils');

// Teacher Registration (Pending Admin Approval)
async function register(req, res) {
  try {
    const {
      full_name,
      name,
      email,
      phone,
      institute_name,
      qualification,
      subjects_taught,
      experience_years,
      password,
      confirm_password
    } = req.body;

    const displayName = (full_name || name || '').trim();
    const cleanEmail = String(email || '').toLowerCase().trim();
    const cleanPhone = phone ? String(phone).trim() : '';

    if (!displayName || displayName.length < 2) {
      return res.status(400).json({ success: false, message: 'Full name is required.' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!cleanPhone) {
      return res.status(400).json({ success: false, message: 'Mobile number is required.' });
    }
    if (!institute_name || !String(institute_name).trim()) {
      return res.status(400).json({ success: false, message: 'Institute name is required.' });
    }
    if (!qualification || !String(qualification).trim()) {
      return res.status(400).json({ success: false, message: 'Educational qualification is required.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }
    if (confirm_password !== undefined && password !== confirm_password) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    const existing = await query('SELECT id FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    let createdTeacherId = null;

    await withTransaction(async (txQuery) => {
      let instituteId = null;
      const instRows = await txQuery('SELECT id FROM institutes WHERE LOWER(name) = ? LIMIT 1', [String(institute_name).trim().toLowerCase()]);
      if (instRows.length > 0) {
        instituteId = instRows[0].id;
      } else {
        const instCode = 'INST-' + Math.random().toString(36).substring(2, 7).toUpperCase();
        const ins = await txQuery(
          'INSERT INTO institutes (name, code, status) VALUES (?, ?, ?)',
          [String(institute_name).trim(), instCode, 'pending']
        );
        instituteId = ins.insertId;
      }

      const userRes = await txQuery(
        `INSERT INTO users (
          name, email, password_hash, role, phone, teacher_status, institute_name,
          qualification, experience_years, subjects_taught, is_active, created_at
        ) VALUES (?, ?, ?, 'teacher', ?, 'PENDING', ?, ?, ?, ?, 1, NOW())`,
        [
          displayName,
          cleanEmail,
          passwordHash,
          cleanPhone,
          String(institute_name).trim(),
          String(qualification).trim(),
          parseInt(experience_years, 10) || 0,
          subjects_taught ? JSON.stringify(Array.isArray(subjects_taught) ? subjects_taught : [subjects_taught]) : null
        ]
      );
      createdTeacherId = userRes.insertId;

      await txQuery(
        `INSERT INTO institute_members (institute_id, user_id, role, status)
         VALUES (?, ?, 'teacher', 'pending')
         ON DUPLICATE KEY UPDATE status = 'pending'`,
        [instituteId, createdTeacherId]
      );

      // Create Admin In-App Notification for new Teacher approval
      const admins = await txQuery("SELECT id FROM users WHERE role = 'admin'");
      for (const adm of admins) {
        await txQuery(
          `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
           VALUES (?, 'New Teacher Registration Pending Approval', ?, 'teacher_approval', ?, 0)`,
          [
            adm.id,
            `${displayName} registered as a Teacher from ${String(institute_name).trim()}. Verification review required.`,
            createdTeacherId
          ]
        );
      }
    });

    const [saved] = await query('SELECT * FROM users WHERE id = ?', [createdTeacherId]);

    res.status(201).json({
      success: true,
      teacher_status: 'PENDING',
      message: 'Teacher application submitted successfully! Your account will be activated once verified and approved by the Super Admin.',
      user: sanitizeUser(saved, { teacher_status: 'PENDING' })
    });
  } catch (err) {
    console.error('Teacher registration error:', err);
    res.status(500).json({ success: false, message: 'Teacher registration failed.' });
  }
}

// Teacher Login
async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const users = await query('SELECT * FROM users WHERE email = ?', [cleanEmail]);
    if (!users || users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid teacher credentials.' });
    }

    const user = users[0];
    if (String(user.role).toLowerCase() !== 'teacher') {
      return res.status(403).json({ success: false, message: 'Access denied: not a teacher account.' });
    }
    const teacherStatus = String(user.teacher_status || 'APPROVED').toUpperCase();
    if (user.is_active === 0 || teacherStatus === 'SUSPENDED') {
      return res.status(403).json({
        success: false,
        message: 'Your teacher account is suspended. Contact administrator.',
        teacher_status: 'SUSPENDED'
      });
    }
    if (teacherStatus === 'PENDING') {
      return res.status(403).json({
        success: false,
        message: 'Your registration is awaiting admin approval.',
        teacher_status: 'PENDING'
      });
    }
    if (teacherStatus === 'REJECTED') {
      return res.status(403).json({
        success: false,
        message: 'Your teacher registration was reviewed and rejected by the administrator.',
        teacher_status: 'REJECTED'
      });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid password.' });
    }

    const [member] = await query(
      `SELECT m.*, i.name as institute_name, i.code as institute_code
       FROM institute_members m
       JOIN institutes i ON m.institute_id = i.id
       WHERE m.user_id = ?`,
      [user.id]
    );

    const token = generateToken(user);
    res.json({
      success: true,
      message: 'Teacher login successful.',
      token,
      user: sanitizeUser(user, { institute: member || null })
    });
  } catch (err) {
    console.error('Teacher login error:', err);
    res.status(500).json({ success: false, message: 'Teacher login failed.' });
  }
}

module.exports = {
  register,
  login
};
