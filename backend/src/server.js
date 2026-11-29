const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { initDatabase, query } = require('./db/db');
const { ensureBaseSchema } = require('./db/ensureBaseSchema');
const { runMigrations } = require('./db/migrations_features');

const authRoutes = require('./routes/auth');
const studentAuthRoutes = require('./modules/student/student.auth.routes');
const teacherAuthRoutes = require('./modules/teacher/teacher.auth.routes');
const tutorAuthRoutes = require('./modules/tutor/tutor.auth.routes');
const adminAuthRoutes = require('./modules/admin/admin.auth.routes');
const homeRoutes = require('./routes/home');
const testRoutes = require('./routes/tests');
const instituteRoutes = require('./routes/institute');
const tutorRoutes = require('./routes/tutor');
const profileRoutes = require('./routes/profile');
const paymentRoutes = require('./routes/payments');
const adminRoutes = require('./routes/admin');
const uploadRoutes = require('./routes/uploads');
const papersRoutes = require('./routes/papers');

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS & body parsers
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static file serving for uploads, PYQ originals, and Watermarked PDFs
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));
app.use('/pyq', express.static(path.resolve(__dirname, '../../CetBuddy_PYQ')));
app.use('/watermarked_pyq', express.static(path.resolve(__dirname, '../../Watermarked_PDFs')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    service: 'CetBuddy Centralized API',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// API Routes - Role-Specific Authentication (Clean Modular Endpoints)
app.use('/api/student/auth', studentAuthRoutes);
app.use('/api/teacher/auth', teacherAuthRoutes);
app.use('/api/tutor/auth', tutorAuthRoutes);
app.use('/api/admin/auth', adminAuthRoutes);

// Legacy API Routes Hub (Preserves full backward compatibility)
app.use('/api/auth', authRoutes);
app.use('/api/home', homeRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/institute', instituteRoutes);
app.use('/api/tutors', tutorRoutes);
app.use('/api/tutor', tutorRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/papers', papersRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err.stack || err);
  res.status(500).json({
    success: false,
    message: 'Internal server error occurred.',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

async function startServer() {
  try {
    await initDatabase();
    await ensureBaseSchema();
    await runMigrations();

    const users = await query('SELECT COUNT(*) as count FROM users');
    console.log(`[Database] Connected to "eapcet" database. Active users count: ${users[0]?.count || 0}`);

    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`====================================================`);
      console.log(` CetBuddy Centralized Backend running on port ${PORT}`);
      console.log(` Local:   http://localhost:${PORT}/api`);
      console.log(` IPv4:    http://127.0.0.1:${PORT}/api`);
      console.log(` Health:  http://localhost:${PORT}/api/health`);
      console.log(`====================================================`);
    });
    return server;
  } catch (err) {
    console.error('Fatal: Failed to start CetBuddy server:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

app.startServer = startServer;
app.initDatabase = initDatabase;
module.exports = app;

