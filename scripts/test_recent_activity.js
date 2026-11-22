const { query, initDatabase } = require('../backend/src/db/db');

async function testRecentActivity() {
  await initDatabase();

  const teachers = await query(`
    SELECT u.id, u.name as user_name, u.created_at, 'teacher_registration' as activity_type,
           u.institute_name, u.teacher_status as status
    FROM users u
    WHERE u.role = 'teacher'
    ORDER BY u.created_at DESC LIMIT 5
  `);

  const tutors = await query(`
    SELECT u.id, u.name as user_name, u.created_at, 'tutor_registration' as activity_type,
           tp.verification_status as status
    FROM users u
    LEFT JOIN tutor_profiles tp ON u.id = tp.user_id
    WHERE u.role = 'tutor'
    ORDER BY u.created_at DESC LIMIT 5
  `);

  const students = await query(`
    SELECT u.id, u.name as user_name, u.created_at, 'student_registration' as activity_type,
           'Completed' as status
    FROM users u
    WHERE u.role = 'student'
    ORDER BY u.created_at DESC LIMIT 5
  `);

  const payments = await query(`
    SELECT s.id, u.name as user_name, s.amount_paid, s.plan_code, s.account_type, s.created_at,
           'payment' as activity_type, s.status
    FROM subscriptions s
    JOIN users u ON s.user_id = u.id
    ORDER BY s.created_at DESC LIMIT 5
  `);

  const exams = await query(`
    SELECT ie.id, ie.title, u.name as user_name, ie.created_at, ie.status,
           'exam_conducted' as activity_type,
           (SELECT COUNT(*) FROM exam_participants WHERE exam_id = ie.id) as participants_count
    FROM institute_exams ie
    JOIN users u ON ie.created_by = u.id
    ORDER BY ie.created_at DESC LIMIT 5
  `);

  const referrals = await query(`
    SELECT rr.id, u.name as user_name, rr.referral_code, rr.discount_amount, rr.redeemed_at as created_at,
           'referral_redeemed' as activity_type, 'Completed' as status
    FROM referral_redemptions rr
    JOIN users u ON rr.user_id = u.id
    ORDER BY rr.redeemed_at DESC LIMIT 5
  `);

  console.log('Teachers:', teachers.length);
  console.log('Tutors:', tutors.length);
  console.log('Students:', students.length);
  console.log('Payments:', payments.length);
  console.log('Exams:', exams.length);
  console.log('Referrals:', referrals.length);

  process.exit(0);
}

testRecentActivity().catch(err => { console.error(err); process.exit(1); });
