const bcrypt = require('bcryptjs');
const { query } = require('../../config/db');
const {
  generateToken,
  sanitizeUser
} = require('../../utils/authUtils');

// Admin Login
async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const users = await query('SELECT * FROM users WHERE email = ?', [cleanEmail]);
    if (!users || users.length === 0) {
      return res.status(401).json({ success: false, message: 'Admin account not found or access denied.' });
    }

    const user = users[0];
    if (String(user.role).toLowerCase() !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied: not an admin account.' });
    }
    if (user.is_active === 0) {
      return res.status(403).json({ success: false, message: 'Admin account is suspended.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid password.' });
    }

    const token = generateToken(user);
    res.json({
      success: true,
      message: 'Admin login successful.',
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ success: false, message: 'Admin login failed.' });
  }
}

module.exports = {
  login
};
