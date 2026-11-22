const { query, initDatabase } = require('../backend/src/db/db');

async function testAdminEnhancements() {
  await initDatabase();

  // Test date filtering calculation
  const range = 'this_month';
  let dateFilterSql = '';
  let dateFilterParams = [];

  const now = new Date();
  if (range === 'today') {
    dateFilterSql = 'AND DATE(created_at) = CURDATE()';
  } else if (range === 'yesterday') {
    dateFilterSql = 'AND DATE(created_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)';
  } else if (range === '7days') {
    dateFilterSql = 'AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)';
  } else if (range === 'this_month') {
    dateFilterSql = 'AND YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE())';
  } else if (range === 'last_month') {
    dateFilterSql = 'AND YEAR(created_at) = YEAR(DATE_SUB(CURDATE(), INTERVAL 1 MONTH)) AND MONTH(created_at) = MONTH(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))';
  }

  const [studentRev] = await query(
    `SELECT COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END), 0) as total
     FROM subscriptions WHERE account_type = 'student' AND status IN ('active', 'expired') ${dateFilterSql}`,
    dateFilterParams
  );
  console.log('Filtered Student Rev:', studentRev.total);

  // Pending Actions
  const [pendingTeachers] = await query("SELECT COUNT(*) as count FROM users WHERE role = 'teacher' AND teacher_status = 'PENDING'");
  const [pendingTutors] = await query("SELECT COUNT(*) as count FROM tutor_profiles WHERE verification_status = 'pending'");
  const [pendingDemos] = await query("SELECT COUNT(*) as count FROM demo_bookings WHERE status = 'PENDING'");
  const [pendingPayments] = await query("SELECT COUNT(*) as count FROM subscriptions WHERE status IN ('pending', 'failed')");
  const [expiringSubs] = await query("SELECT COUNT(*) as count FROM subscriptions WHERE status = 'active' AND expires_at BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 7 DAY)");

  console.log('Pending Actions:', {
    pending_teachers: pendingTeachers.count,
    pending_tutors: pendingTutors.count,
    pending_demos: pendingDemos.count,
    pending_payments: pendingPayments.count,
    expiring_subscriptions: expiringSubs.count
  });

  // Recent Activity Feed
  const recentActivities = [];

  const teachers = await query(`
    SELECT u.id, u.name as user_name, u.created_at, 'teacher_registration' as activity_type,
           u.institute_name, u.teacher_status as status
    FROM users u
    WHERE u.role = 'teacher'
    ORDER BY u.created_at DESC LIMIT 5
  `);
  teachers.forEach(t => recentActivities.push({
    id: `tch-${t.id}`,
    activity_type: 'teacher_registration',
    user_name: t.user_name,
    user_role: 'Teacher',
    description: `New teacher registered from ${t.institute_name || 'Partner Junior College'}`,
    timestamp: t.created_at,
    status: t.status === 'APPROVED' ? 'Completed' : 'Pending'
  }));

  const tutors = await query(`
    SELECT u.id, u.name as user_name, u.created_at, 'tutor_registration' as activity_type,
           COALESCE(tp.verification_status, 'pending') as status
    FROM users u
    LEFT JOIN tutor_profiles tp ON u.id = tp.user_id
    WHERE u.role = 'tutor'
    ORDER BY u.created_at DESC LIMIT 5
  `);
  tutors.forEach(t => recentActivities.push({
    id: `tut-${t.id}`,
    activity_type: 'tutor_registration',
    user_name: t.user_name,
    user_role: 'Tutor',
    description: 'New tutor registration submitted',
    timestamp: t.created_at,
    status: t.status === 'approved' ? 'Completed' : 'Pending'
  }));

  const students = await query(`
    SELECT u.id, u.name as user_name, u.created_at, 'student_registration' as activity_type
    FROM users u
    WHERE u.role = 'student'
    ORDER BY u.created_at DESC LIMIT 5
  `);
  students.forEach(s => recentActivities.push({
    id: `stu-${s.id}`,
    activity_type: 'student_registration',
    user_name: s.user_name,
    user_role: 'Student',
    description: 'New student registered account',
    timestamp: s.created_at,
    status: 'Completed'
  }));

  const payments = await query(`
    SELECT s.id, u.name as user_name, s.amount_paid, s.plan_code, s.account_type, s.created_at, s.status
    FROM subscriptions s
    JOIN users u ON s.user_id = u.id
    ORDER BY s.created_at DESC LIMIT 5
  `);
  payments.forEach(p => recentActivities.push({
    id: `pay-${p.id}`,
    activity_type: 'payment',
    user_name: p.user_name,
    user_role: p.account_type === 'student' ? 'Student' : 'Tutor',
    description: `${p.account_type === 'student' ? 'Student' : 'Tutor'} subscription payment - ₹${p.amount_paid || 199}`,
    timestamp: p.created_at,
    status: p.status === 'active' || p.status === 'expired' ? 'Completed' : p.status
  }));

  const exams = await query(`
    SELECT ie.id, ie.title, u.name as user_name, ie.created_at, ie.status,
           (SELECT COUNT(*) FROM exam_participants WHERE exam_id = ie.id) as participants_count
    FROM institute_exams ie
    JOIN users u ON ie.created_by = u.id
    ORDER BY ie.created_at DESC LIMIT 5
  `);
  exams.forEach(e => recentActivities.push({
    id: `ex-${e.id}`,
    activity_type: 'exam_conducted',
    user_name: e.user_name,
    user_role: 'Teacher',
    description: `${e.title} exam - ${e.participants_count} student${e.participants_count === 1 ? '' : 's'} joined`,
    timestamp: e.created_at,
    status: 'Completed'
  }));

  recentActivities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  console.log('Top 4 Recent Activities:', recentActivities.slice(0, 4));

  process.exit(0);
}

testAdminEnhancements().catch(e => { console.error(e); process.exit(1); });
