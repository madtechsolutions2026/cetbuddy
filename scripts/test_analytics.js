const { query, initDatabase } = require('../backend/src/db/db');

async function testAnalytics() {
  await initDatabase();
  const monthlyUsers = await query(`
    SELECT DATE_FORMAT(created_at, '%b') as month_label,
           DATE_FORMAT(created_at, '%Y-%m') as sort_key,
           SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) as students,
           SUM(CASE WHEN role = 'tutor' THEN 1 ELSE 0 END) as tutors,
           SUM(CASE WHEN role = 'teacher' THEN 1 ELSE 0 END) as teachers
    FROM users
    WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
    GROUP BY sort_key, month_label
    ORDER BY sort_key ASC
  `);
  console.log('Monthly Users Trend:', monthlyUsers);

  const monthlyRev = await query(`
    SELECT DATE_FORMAT(created_at, '%b') as month_label,
           DATE_FORMAT(created_at, '%Y-%m') as sort_key,
           COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END), 0) as total,
           COALESCE(SUM(CASE WHEN account_type = 'student' THEN (CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END) ELSE 0 END), 0) as student_rev,
           COALESCE(SUM(CASE WHEN account_type = 'tutor' THEN (CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code LIKE '%999%' THEN 999 ELSE 499 END) ELSE 0 END), 0) as tutor_rev
    FROM subscriptions
    WHERE status IN ('active', 'expired') AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
    GROUP BY sort_key, month_label
    ORDER BY sort_key ASC
  `);
  console.log('Monthly Rev Trend:', monthlyRev);

  process.exit(0);
}

testAnalytics().catch(err => { console.error(err); process.exit(1); });
