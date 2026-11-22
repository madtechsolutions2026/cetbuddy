const { query, initDatabase } = require('../backend/src/db/db');

async function main() {
  await initDatabase();
  const [students] = await query("SELECT COUNT(*) as c FROM users WHERE role = 'student'");
  const [tutors] = await query("SELECT COUNT(*) as c FROM users WHERE role = 'tutor'");
  const [teachers] = await query("SELECT COUNT(*) as c FROM users WHERE role = 'teacher'");
  const [exams] = await query("SELECT COUNT(*) as c FROM institute_exams");
  const [subs] = await query("SELECT COUNT(*) as c FROM subscriptions");
  const [parts] = await query("SELECT COUNT(*) as c FROM exam_participants");
  const [mockAttempts] = await query("SELECT COUNT(*) as c FROM mock_test_attempts");
  const [payments] = await query("SELECT COUNT(*) as c FROM subscriptions WHERE status IN ('active', 'expired')");
  console.log('Database Statistics:', {
    students: students.c,
    tutors: tutors.c,
    teachers: teachers.c,
    exams: exams.c,
    subs: subs.c,
    parts: parts.c,
    mockAttempts: mockAttempts.c,
    payments: payments.c
  });
  process.exit(0);
}

main().catch(err => { console.error(err); process.exit(1); });
