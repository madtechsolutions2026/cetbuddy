const bcrypt = require('bcryptjs');
const { initDatabase, query } = require('./db');

async function seedInitial({ skipInit = false } = {}) {
  if (!skipInit) {
    await initDatabase();
  }

  console.log('[Seed] Seeding subscription plans...');
  const plans = [
    {
      id: 'plan_student_3m',
      plan_code: 'STUDENT_3M',
      name: 'Student 3 Months Plan',
      account_type: 'student',
      user_type: 'STUDENT',
      price_inr: 199.00,
      duration_months: 3,
      description: 'Access to all Mock Tests, Previous Papers, and Practice Quizzes for 3 months.'
    },
    {
      id: 'plan_student_12m',
      plan_code: 'STUDENT_12M',
      name: 'Student 12 Months Plan',
      account_type: 'student',
      user_type: 'STUDENT',
      price_inr: 299.00,
      duration_months: 12,
      description: 'Complete 1-year unlimited access to all AP & TS EAPCET study materials, tests, and tutor discovery.'
    },
    {
      id: 'plan_tutor_12m',
      plan_code: 'TUTOR_12M',
      name: 'Tutor Yearly Pro Plan',
      account_type: 'tutor',
      user_type: 'TUTOR',
      price_inr: 499.00,
      duration_months: 12,
      description: 'Annual verified tutor profile listing, unlimited student requests, and in-app messaging.'
    }
  ];

  for (const p of plans) {
    await query(
      `INSERT INTO subscription_plans (id, plan_code, name, account_type, user_type, price_inr, duration_months, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), price_inr = VALUES(price_inr)`,
      [p.id, p.plan_code, p.name, p.account_type, p.user_type, p.price_inr, p.duration_months, p.description]
    );
  }

  console.log('[Seed] Seeding core subjects...');
  const subjects = [
    { name: 'Mathematics', code: 'MATH', sort_order: 1 },
    { name: 'Physics', code: 'PHY', sort_order: 2 },
    { name: 'Chemistry', code: 'CHEM', sort_order: 3 }
  ];

  for (const s of subjects) {
    const existing = await query('SELECT id FROM subjects WHERE name = ?', [s.name]);
    if (existing.length === 0) {
      await query(
        'INSERT INTO subjects (name, code, display_order) VALUES (?, ?, ?)',
        [s.name, s.code, s.sort_order]
      );
    }
  }

  console.log('[Seed] Seeding default test users...');
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const studentHash = await bcrypt.hash('Student@123', 10);
  const tutorHash = await bcrypt.hash('Tutor@123', 10);
  const teacherHash = await bcrypt.hash('Teacher@123', 10);

  const defaultUsers = [
    {
      email: 'admin@cetbuddy.com',
      password_hash: adminHash,
      full_name: 'CetBuddy Admin',
      phone: '+91 9876543210',
      role: 'ADMIN'
    },
    {
      email: 'student@cetbuddy.com',
      password_hash: studentHash,
      full_name: 'Rohit Kumar',
      phone: '+91 9848022338',
      role: 'STUDENT',
      state_exam_preference: 'AP'
    },
    {
      email: 'tutor@cetbuddy.com',
      password_hash: tutorHash,
      full_name: 'Dr. Kavya R',
      phone: '+91 9988776655',
      role: 'TUTOR'
    },
    {
      email: 'teacher@cetbuddy.com',
      password_hash: teacherHash,
      full_name: 'Prof. Ananda Rao',
      phone: '+91 9885544332',
      role: 'TEACHER',
      teacher_status: 'APPROVED',
      institute_name: 'Sri Chaitanya Educational Institute'
    }
  ];

  for (const u of defaultUsers) {
    const existing = await query('SELECT id FROM users WHERE email = ?', [u.email]);
    if (existing.length === 0) {
      await query(
        `INSERT INTO users (email, password_hash, name, full_name, phone, role, state_exam, state_exam_preference, teacher_status, institute_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [u.email, u.password_hash, u.full_name, u.full_name, u.phone, u.role, u.state_exam || 'AP_EAPCET', u.state_exam_preference || 'AP', u.teacher_status || 'APPROVED', u.institute_name || null]
      );
      console.log(`  + Seeded user: ${u.email} (${u.role})`);
    } else {
      console.log(`  ✓ User exists: ${u.email}`);
    }
  }

  console.log('[Seed] Initial baseline data successfully populated!');
}

module.exports = { seedInitial };

if (require.main === module) {
  seedInitial()
    .then(() => process.exit(0))
    .catch(err => {
      console.error('[Seed Error]:', err);
      process.exit(1);
    });
}
