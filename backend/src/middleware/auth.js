const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { query } = require('../db/db');

const JWT_SECRET = process.env.JWT_SECRET || 'cetbuddy_secure_jwt_secret_key_2026';

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  let token = authHeader && authHeader.split(' ')[1];
  if (!token && req.query && req.query.token) {
    token = String(req.query.token);
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required. No token provided.' });
  }

  jwt.verify(token, JWT_SECRET, async (err, decoded) => {
    if (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
    }

    try {
      const users = await query(
        `SELECT id, email, name, name as full_name, role, state_exam,
                phone, class_year, state, district, avatar_url, is_active, created_at
         FROM users WHERE id = ?`,
        [decoded.id]
      );
      if (!users || users.length === 0) {
        return res.status(401).json({ success: false, message: 'User account not found.' });
      }

      if (users[0].is_active === 0) {
        return res.status(403).json({ success: false, message: 'Your account has been suspended. Please contact support.' });
      }

      req.user = users[0];
      next();
    } catch (e) {
      console.error('Auth middleware error:', e);
      return res.status(500).json({ success: false, message: 'Authentication verification failure.' });
    }
  });
}

function optionalAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return next();

  jwt.verify(token, JWT_SECRET, async (err, decoded) => {
    if (err || !decoded) return next();
    try {
      const users = await query(
        `SELECT id, email, name, name as full_name, role, state_exam,
                phone, class_year, state, district, avatar_url, is_active, created_at
         FROM users WHERE id = ? AND is_active = 1`,
        [decoded.id]
      );
      if (users && users.length > 0) {
        req.user = users[0];
      }
    } catch (e) {
      // ignore optional auth failure
    }
    next();
  });
}

function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    const roles = (Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles]).map(r => String(r).toLowerCase());
    const userRole = String(req.user.role || '').toLowerCase();
    if (!roles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Access requires one of [${roles.join(', ')}]. Current role: ${req.user.role}`
      });
    }
    next();
  };
}

module.exports = {
  authenticateToken,
  optionalAuth,
  requireRole,
  JWT_SECRET
};
