const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/auth');

function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: String(user.role).toLowerCase(),
      name: user.name || user.full_name
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function sanitizeUser(u, extra = {}) {
  return {
    id: u.id,
    email: u.email,
    full_name: u.name || u.full_name,
    name: u.name || u.full_name,
    role: String(u.role).toLowerCase(),
    phone: u.phone || null,
    class_year: u.class_year || null,
    state: u.state || (u.state_exam === 'TS_EAPCET' ? 'TS' : (u.state_exam === 'AP_EAPCET' ? 'AP' : null)),
    district: u.district || null,
    state_exam: u.state_exam || null,
    avatar_url: u.avatar_url || null,
    teacher_status: u.teacher_status || 'APPROVED',
    institute_name: u.institute_name || null,
    qualification: u.qualification || null,
    referral_code: u.referral_code || null,
    is_active: u.is_active !== undefined ? Boolean(u.is_active) : true,
    created_at: u.created_at,
    ...extra
  };
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits;
}

module.exports = {
  generateToken,
  sanitizeUser,
  isValidEmail,
  normalizePhone
};
