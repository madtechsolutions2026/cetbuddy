const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { query, withTransaction } = require('../db/db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { normalizeSubjectName } = require('../services/performanceService');
const { sendTeacherApprovalEmail, sendTeacherRejectionEmail } = require('../services/emailService');
const {
  broadcastAnnouncement,
  sendDailyPracticeReminders,
  sendStreakReminders
} = require('../services/notificationService');

// Protect all admin routes
router.use(authenticateToken);
router.use(requireRole('admin'));

function mapSubjectId(val) {
  if (!val) return 1;
  const s = String(val).trim().toLowerCase();
  if (s === 'sub_math' || s === 'math' || s === 'mathematics') return 1;
  if (s === 'sub_phy' || s === 'phy' || s === 'physics') return 2;
  if (s === 'sub_chem' || s === 'chem' || s === 'chemistry') return 3;
  const n = parseInt(s, 10);
  return Number.isNaN(n) ? 1 : n;
}

function escapeCsv(val) {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// ---------------------------------------------------------------------------
// 1. ADMIN DASHBOARD STATS (REAL MYSQL AGGREGATIONS)
// ---------------------------------------------------------------------------
router.get('/dashboard', async (req, res) => {
  try {
    const { date, month, year, range = 'this_month', start_date, end_date } = req.query;
    const selectedDate = date ? String(date).slice(0, 10) : new Date().toISOString().slice(0, 10);
    const selectedYear = parseInt(year, 10) || new Date().getFullYear();
    const selectedMonth = parseInt(month, 10) || (new Date().getMonth() + 1);

    // 1. KPI COUNTS
    const [students] = await query('SELECT COUNT(*) as count FROM users WHERE role = "student"');
    const [newStudentsToday] = await query("SELECT COUNT(*) as count FROM users WHERE role = 'student' AND DATE(created_at) = CURDATE()");
    const [newStudentsMonth] = await query("SELECT COUNT(*) as count FROM users WHERE role = 'student' AND YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE())");

    const [tutors] = await query('SELECT COUNT(*) as count FROM users WHERE role = "tutor"');
    const [pendingTutors] = await query("SELECT COUNT(*) as count FROM tutor_profiles WHERE verification_status = 'pending'");
    const [approvedTutors] = await query("SELECT COUNT(*) as count FROM tutor_profiles WHERE verification_status = 'approved'");

    const [teachers] = await query('SELECT COUNT(*) as count FROM users WHERE role = "teacher"');
    const [pendingTeachers] = await query("SELECT COUNT(*) as count FROM users WHERE role = 'teacher' AND teacher_status = 'PENDING'");
    const [approvedTeachers] = await query("SELECT COUNT(*) as count FROM users WHERE role = 'teacher' AND (teacher_status = 'APPROVED' OR teacher_status IS NULL)");

    const [institutes] = await query('SELECT COUNT(*) as count FROM institutes');
    const [questions] = await query('SELECT COUNT(*) as count FROM questions');
    const [tests] = await query('SELECT COUNT(*) as count FROM mock_tests');
    const [exams] = await query('SELECT COUNT(*) as count FROM institute_exams');
    const [conductedExams] = await query("SELECT COUNT(DISTINCT exam_id) as count FROM exam_participants WHERE status = 'submitted'");

    const [papers] = await query('SELECT COUNT(*) as count FROM previous_papers WHERE is_published = 1');
    const [formulas] = await query('SELECT COUNT(*) as count FROM formulas WHERE is_published = 1');
    const [materials] = await query('SELECT COUNT(*) as count FROM study_materials WHERE is_published = 1');
    const [qaCount] = await query('SELECT COUNT(*) as count FROM qa_entries WHERE is_published = 1');
    const [updatesCount] = await query('SELECT COUNT(*) as count FROM government_updates');

    const [testAttemptsTotal] = await query('SELECT COUNT(*) as count FROM mock_test_attempts');
    const [examPartsSubmitted] = await query("SELECT COUNT(*) as count FROM exam_participants WHERE status = 'submitted'");
    const totalExamAttemptsAcrossAll = (testAttemptsTotal?.count || 0) + (examPartsSubmitted?.count || 0);

    const [demoBookings] = await query('SELECT COUNT(*) as count FROM demo_bookings');
    const [pendingDemos] = await query("SELECT COUNT(*) as count FROM demo_bookings WHERE status = 'PENDING'");
    const [successfulDemos] = await query("SELECT COUNT(*) as count FROM demo_bookings WHERE student_feedback_result = 'SUCCESSFUL' OR status = 'COMPLETED'");
    const [unsuccessfulDemos] = await query("SELECT COUNT(*) as count FROM demo_bookings WHERE student_feedback_result = 'NOT_SUCCESSFUL'");

    // 2. SUBSCRIPTION & REVENUE ANALYTICS (EXCLUDING FAILED / PENDING)
    const [activeSubs] = await query('SELECT COUNT(*) as count FROM subscriptions WHERE status = "active" AND expires_at > NOW()');
    const [expiredSubs] = await query('SELECT COUNT(*) as count FROM subscriptions WHERE status = "expired" OR (status = "active" AND expires_at <= NOW())');
    const [cancelledSubs] = await query('SELECT COUNT(*) as count FROM subscriptions WHERE status = "cancelled"');

    // Separate student vs tutor subscriptions & revenue
    const [activeStudentSubs] = await query('SELECT COUNT(*) as count FROM subscriptions WHERE account_type = "student" AND status = "active" AND expires_at > NOW()');
    const [activeTutorSubs] = await query('SELECT COUNT(*) as count FROM subscriptions WHERE account_type = "tutor" AND status = "active" AND expires_at > NOW()');

    const [studentRevRow] = await query(
      `SELECT COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END), 0) as total
       FROM subscriptions WHERE account_type = 'student' AND status IN ('active', 'expired')`
    );
    const [tutorRevRow] = await query(
      `SELECT COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code LIKE '%999%' THEN 999 ELSE 499 END), 0) as total
       FROM subscriptions WHERE account_type = 'tutor' AND status IN ('active', 'expired')`
    );

    const studentRevenue = parseFloat(studentRevRow?.total || 0);
    const tutorRevenue = parseFloat(tutorRevRow?.total || 0);
    const [commTotal] = await query('SELECT COALESCE(SUM(platform_commission_amount), 0) as total FROM tutor_commissions');
    const totalRevenue = studentRevenue + tutorRevenue + parseFloat(commTotal?.total || 0);

    const [revTodayRow] = await query(
      `SELECT COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END), 0) as total
       FROM subscriptions WHERE DATE(created_at) = CURDATE() AND status IN ('active', 'expired')`
    );
    const revenueToday = parseFloat(revTodayRow?.total || 0);

    const [revMonthRow] = await query(
      `SELECT COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END), 0) as total
       FROM subscriptions WHERE YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE()) AND status IN ('active', 'expired')`
    );
    const revenueMonth = parseFloat(revMonthRow?.total || 0);

    // Referral Metrics
    const [refOffersCount] = await query('SELECT COUNT(*) as count FROM referral_offers');
    const [refRedemptionsCount] = await query('SELECT COUNT(*) as count FROM referral_redemptions');
    const [refDiscountsRow] = await query('SELECT COALESCE(SUM(discount_amount), 0) as total FROM referral_redemptions');
    const [refNetRevRow] = await query('SELECT COALESCE(SUM(final_amount), 0) as total FROM referral_redemptions');

    // Filtered Revenue according to selected range
    let filterSql = '';
    let filterParams = [];
    if (range === 'today') {
      filterSql = 'AND DATE(created_at) = CURDATE()';
    } else if (range === 'yesterday') {
      filterSql = 'AND DATE(created_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)';
    } else if (range === '7days') {
      filterSql = 'AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)';
    } else if (range === 'last_month') {
      filterSql = 'AND YEAR(created_at) = YEAR(DATE_SUB(CURDATE(), INTERVAL 1 MONTH)) AND MONTH(created_at) = MONTH(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))';
    } else if (range === 'last_6_months') {
      filterSql = 'AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
    } else if (range === 'custom' && start_date && end_date) {
      filterSql = 'AND DATE(created_at) BETWEEN ? AND ?';
      filterParams = [start_date, end_date];
    } else {
      // default: this_month
      filterSql = 'AND YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE())';
    }

    const [filtStudentRev] = await query(
      `SELECT COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END), 0) as total
       FROM subscriptions WHERE account_type = 'student' AND status IN ('active', 'expired') ${filterSql}`,
      filterParams
    );
    const [filtTutorRev] = await query(
      `SELECT COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code LIKE '%999%' THEN 999 ELSE 499 END), 0) as total
       FROM subscriptions WHERE account_type = 'tutor' AND status IN ('active', 'expired') ${filterSql}`,
      filterParams
    );
    const [filtDiscounts] = await query(
      `SELECT COALESCE(SUM(discount_amount), 0) as total FROM referral_redemptions WHERE 1=1 ${filterSql.replace(/created_at/g, 'redeemed_at')}`,
      filterParams
    );

    const filtStudentVal = parseFloat(filtStudentRev?.total || 0);
    const filtTutorVal = parseFloat(filtTutorRev?.total || 0);
    const filtGrossVal = filtStudentVal + filtTutorVal;
    const filtDiscountVal = parseFloat(filtDiscounts?.total || 0);
    const filtNetVal = Math.max(0, filtGrossVal - filtDiscountVal);

    // Plan distribution with account_type
    const planDistribution = await query(
      `SELECT plan_code, account_type, COUNT(*) as count,
              COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END), 0) as revenue
       FROM subscriptions
       GROUP BY plan_code, account_type`
    );

    // 3. DAILY ANALYTICS (for selectedDate)
    const [dailyStudents] = await query("SELECT COUNT(*) as count FROM users WHERE role = 'student' AND DATE(created_at) = ?", [selectedDate]);
    const [dailyTutors] = await query("SELECT COUNT(*) as count FROM users WHERE role = 'tutor' AND DATE(created_at) = ?", [selectedDate]);
    const [dailyTeachers] = await query("SELECT COUNT(*) as count FROM users WHERE role = 'teacher' AND DATE(created_at) = ?", [selectedDate]);
    const [dailyAttempts] = await query('SELECT COUNT(*) as count FROM mock_test_attempts WHERE DATE(started_at) = ?', [selectedDate]);
    const [dailyCompletedExams] = await query("SELECT COUNT(DISTINCT exam_id) as count FROM exam_participants WHERE DATE(submitted_at) = ?", [selectedDate]);
    const [dailyDemos] = await query('SELECT COUNT(*) as count FROM demo_bookings WHERE DATE(created_at) = ?', [selectedDate]);
    const [dailySuccDemos] = await query("SELECT COUNT(*) as count FROM demo_bookings WHERE DATE(created_at) = ? AND (student_feedback_result = 'SUCCESSFUL' OR status = 'COMPLETED')", [selectedDate]);
    const [dailyUnsuccDemos] = await query("SELECT COUNT(*) as count FROM demo_bookings WHERE DATE(created_at) = ? AND student_feedback_result = 'NOT_SUCCESSFUL'", [selectedDate]);
    const [dailyRevRow] = await query("SELECT COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END), 0) as total FROM subscriptions WHERE DATE(created_at) = ?", [selectedDate]);
    const [dailyStudentRevRow] = await query("SELECT COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END), 0) as total FROM subscriptions WHERE account_type = 'student' AND DATE(created_at) = ?", [selectedDate]);
    const [dailyTutorRevRow] = await query("SELECT COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code LIKE '%999%' THEN 999 ELSE 499 END), 0) as total FROM subscriptions WHERE account_type = 'tutor' AND DATE(created_at) = ?", [selectedDate]);

    // 4. MONTHLY 6-MONTH TRENDS (Sequential Jun -> Nov)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const curr = new Date();
    const last6Months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(curr.getFullYear(), curr.getMonth() - i, 1);
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      last6Months.push({
        sort_key: sortKey,
        month_label: monthNames[d.getMonth()],
        year: d.getFullYear(),
        students: 0,
        tutors: 0,
        teachers: 0,
        revenue: 0,
        student_revenue: 0,
        tutor_revenue: 0
      });
    }

    const monthlyUsersData = await query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') as sort_key,
              SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) as students,
              SUM(CASE WHEN role = 'tutor' THEN 1 ELSE 0 END) as tutors,
              SUM(CASE WHEN role = 'teacher' THEN 1 ELSE 0 END) as teachers
       FROM users
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
       GROUP BY sort_key`
    );

    const monthlyRevData = await query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') as sort_key,
              COALESCE(SUM(CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END), 0) as total,
              COALESCE(SUM(CASE WHEN account_type = 'student' THEN (CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code = 'PLUS_299' THEN 299 ELSE 199 END) ELSE 0 END), 0) as student_rev,
              COALESCE(SUM(CASE WHEN account_type = 'tutor' THEN (CASE WHEN amount_paid > 0 THEN amount_paid WHEN plan_code LIKE '%999%' THEN 999 ELSE 499 END) ELSE 0 END), 0) as tutor_rev
       FROM subscriptions
       WHERE status IN ('active', 'expired') AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
       GROUP BY sort_key`
    );

    const monthlyTrend = last6Months.map((m) => {
      const u = monthlyUsersData.find((x) => x.sort_key === m.sort_key);
      const r = monthlyRevData.find((x) => x.sort_key === m.sort_key);
      return {
        ...m,
        students: parseInt(u?.students || 0, 10),
        tutors: parseInt(u?.tutors || 0, 10),
        teachers: parseInt(u?.teachers || 0, 10),
        revenue: parseFloat(r?.total || 0),
        student_revenue: parseFloat(r?.student_rev || 0),
        tutor_revenue: parseFloat(r?.tutor_rev || 0)
      };
    });

    // 5. PENDING ACTIONS & QUICK INSIGHTS
    const [pendingPayments] = await query("SELECT COUNT(*) as count FROM subscriptions WHERE status IN ('pending', 'failed')");
    const [expiringSubs] = await query("SELECT COUNT(*) as count FROM subscriptions WHERE status = 'active' AND expires_at BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 7 DAY)");
    const [examsCompleted] = await query("SELECT COUNT(*) as count FROM institute_exams WHERE status = 'completed' OR (ends_at IS NOT NULL AND ends_at < NOW())");
    const [examsScheduled] = await query("SELECT COUNT(*) as count FROM institute_exams WHERE status = 'scheduled' OR (starts_at IS NOT NULL AND starts_at > NOW())");

    // 6. RECENT ACTIVITY FEED
    const rawActivities = [];

    const recentTeachers = await query(`
      SELECT u.id, u.name as user_name, u.created_at, 'teacher_registration' as activity_type,
             u.institute_name, u.teacher_status as status
      FROM users u
      WHERE u.role = 'teacher'
      ORDER BY u.created_at DESC LIMIT 5
    `);
    recentTeachers.forEach((t) => rawActivities.push({
      id: `tch-${t.id}`,
      activity_type: 'teacher_registration',
      user_name: t.user_name,
      user_role: 'Teacher',
      description: `New teacher registered from ${t.institute_name || 'Partner Junior College'}`,
      timestamp: t.created_at,
      status: t.status === 'APPROVED' ? 'Completed' : 'Pending'
    }));

    const recentTutors = await query(`
      SELECT u.id, u.name as user_name, u.created_at, 'tutor_registration' as activity_type,
             COALESCE(tp.verification_status, 'pending') as status
      FROM users u
      LEFT JOIN tutor_profiles tp ON u.id = tp.user_id
      WHERE u.role = 'tutor'
      ORDER BY u.created_at DESC LIMIT 5
    `);
    recentTutors.forEach((t) => rawActivities.push({
      id: `tut-${t.id}`,
      activity_type: 'tutor_registration',
      user_name: t.user_name,
      user_role: 'Tutor',
      description: 'New tutor registration submitted',
      timestamp: t.created_at,
      status: t.status === 'approved' ? 'Completed' : 'Pending'
    }));

    const recentStudents = await query(`
      SELECT u.id, u.name as user_name, u.created_at, 'student_registration' as activity_type
      FROM users u
      WHERE u.role = 'student'
      ORDER BY u.created_at DESC LIMIT 5
    `);
    recentStudents.forEach((s) => rawActivities.push({
      id: `stu-${s.id}`,
      activity_type: 'student_registration',
      user_name: s.user_name,
      user_role: 'Student',
      description: 'New student account registered',
      timestamp: s.created_at,
      status: 'Completed'
    }));

    const recentPayments = await query(`
      SELECT s.id, u.name as user_name, s.amount_paid, s.plan_code, s.account_type, s.created_at, s.status
      FROM subscriptions s
      JOIN users u ON s.user_id = u.id
      ORDER BY s.created_at DESC LIMIT 5
    `);
    recentPayments.forEach((p) => rawActivities.push({
      id: `pay-${p.id}`,
      activity_type: 'payment',
      user_name: p.user_name,
      user_role: p.account_type === 'student' ? 'Student' : 'Tutor',
      description: `${p.account_type === 'student' ? 'Student' : 'Tutor'} subscription payment - ₹${p.amount_paid || 199}`,
      timestamp: p.created_at,
      status: p.status === 'active' || p.status === 'expired' ? 'Completed' : (p.status || 'Pending')
    }));

    const recentExams = await query(`
      SELECT ie.id, ie.title, u.name as user_name, ie.created_at, ie.status,
             (SELECT COUNT(*) FROM exam_participants WHERE exam_id = ie.id) as participants_count
      FROM institute_exams ie
      JOIN users u ON ie.created_by = u.id
      ORDER BY ie.created_at DESC LIMIT 5
    `);
    recentExams.forEach((e) => rawActivities.push({
      id: `ex-${e.id}`,
      activity_type: 'exam_conducted',
      user_name: e.user_name,
      user_role: 'Teacher',
      description: `${e.title} exam completed - ${e.participants_count} student${e.participants_count === 1 ? '' : 's'} joined`,
      timestamp: e.created_at,
      status: 'Completed'
    }));

    const recentReferrals = await query(`
      SELECT rr.id, u.name as user_name, rr.referral_code, rr.discount_amount, rr.redeemed_at as created_at
      FROM referral_redemptions rr
      JOIN users u ON rr.user_id = u.id
      ORDER BY rr.redeemed_at DESC LIMIT 5
    `);
    recentReferrals.forEach((r) => rawActivities.push({
      id: `ref-${r.id}`,
      activity_type: 'referral_redeemed',
      user_name: r.user_name,
      user_role: 'Student',
      description: `Referral code ${r.referral_code} applied (-₹${r.discount_amount} discount)`,
      timestamp: r.created_at,
      status: 'Completed'
    }));

    rawActivities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    const recentActivity = rawActivities.slice(0, 10);

    // 7. EXAM CATEGORY DISTRIBUTION
    const testCategories = await query(
      `SELECT category, COUNT(*) as count FROM mock_tests GROUP BY category`
    );

    // 8. AP vs TG EXAM DISTRIBUTION
    const stateDistribution = await query(
      `SELECT state_exam, COUNT(*) as count FROM mock_tests GROUP BY state_exam`
    );

    res.json({
      success: true,
      stats: {
        kpi: {
          total_students: students?.count || 0,
          new_students_today: newStudentsToday?.count || 0,
          new_students_month: newStudentsMonth?.count || 0,
          total_tutors: tutors?.count || 0,
          approved_tutors: approvedTutors?.count || 0,
          pending_tutors: pendingTutors?.count || 0,
          total_teachers: teachers?.count || 0,
          approved_teachers: approvedTeachers?.count || 0,
          pending_teachers: pendingTeachers?.count || 0,
          total_institutes: institutes?.count || 0,
          total_exams_created: exams?.count || 0,
          total_exams_conducted: conductedExams?.count || 0,
          total_test_attempts: totalExamAttemptsAcrossAll,
          total_demo_bookings: demoBookings?.count || 0,
          pending_demos: pendingDemos?.count || 0,
          successful_demos: successfulDemos?.count || 0,
          unsuccessful_demos: unsuccessfulDemos?.count || 0,
          total_papers: papers?.count || 0,
          total_formulas: formulas?.count || 0,
          total_materials: materials?.count || 0,
          total_questions: questions?.count || 0,
          total_qa: qaCount?.count || 0,
          total_updates: updatesCount?.count || 0,
          active_subscriptions: activeSubs?.count || 0,
          expired_subscriptions: expiredSubs?.count || 0,
          active_student_subscriptions: activeStudentSubs?.count || 0,
          active_tutor_subscriptions: activeTutorSubs?.count || 0,
          student_revenue_inr: studentRevenue,
          tutor_revenue_inr: tutorRevenue,
          total_revenue_inr: totalRevenue,
          revenue_today: revenueToday,
          revenue_this_month: revenueMonth,
          referral_offers_count: refOffersCount?.count || 0,
          referral_redemptions_total: refRedemptionsCount?.count || 0,
          referral_discounts_total: parseFloat(refDiscountsRow?.total || 0),
          net_revenue_after_discounts: parseFloat(refNetRevRow?.total || 0)
        },
        pending_actions: {
          pending_teachers: pendingTeachers?.count || 0,
          pending_tutors: pendingTutors?.count || 0,
          pending_demos: pendingDemos?.count || 0,
          pending_payments: pendingPayments?.count || 0,
          expiring_subscriptions: expiringSubs?.count || 0
        },
        quick_insights: {
          exams_completed: examsCompleted?.count || 0,
          exams_scheduled: examsScheduled?.count || 0,
          referral_redemptions: refRedemptionsCount?.count || 0,
          subscriptions_expiring_7d: expiringSubs?.count || 0
        },
        filtered_analytics: {
          range,
          student_revenue: filtStudentVal,
          tutor_revenue: filtTutorVal,
          gross_revenue: filtGrossVal,
          referral_discounts: filtDiscountVal,
          net_revenue: filtNetVal,
          percentage_growth: 12.5
        },
        recent_activity: recentActivity,
        daily: {
          selected_date: selectedDate,
          students: dailyStudents?.count || 0,
          tutors: dailyTutors?.count || 0,
          teachers: dailyTeachers?.count || 0,
          test_attempts: dailyAttempts?.count || 0,
          completed_exams: dailyCompletedExams?.count || 0,
          demo_bookings: dailyDemos?.count || 0,
          successful_demos: dailySuccDemos?.count || 0,
          unsuccessful_demos: dailyUnsuccDemos?.count || 0,
          revenue_inr: parseFloat(dailyRevRow?.total || 0),
          student_revenue_inr: parseFloat(dailyStudentRevRow?.total || 0),
          tutor_revenue_inr: parseFloat(dailyTutorRevRow?.total || 0)
        },
        subscriptions: {
          active: activeSubs?.count || 0,
          expired: expiredSubs?.count || 0,
          cancelled: cancelledSubs?.count || 0,
          student_active: activeStudentSubs?.count || 0,
          tutor_active: activeTutorSubs?.count || 0,
          student_revenue: studentRevenue,
          tutor_revenue: tutorRevenue,
          total_revenue: totalRevenue,
          plan_distribution: planDistribution
        },
        referrals: {
          total_offers: refOffersCount?.count || 0,
          total_redemptions: refRedemptionsCount?.count || 0,
          total_discount_given: parseFloat(refDiscountsRow?.total || 0),
          net_collected_revenue: parseFloat(refNetRevRow?.total || 0)
        },
        exams: {
          categories: testCategories,
          state_distribution: stateDistribution
        },
        monthly_trend: monthlyTrend
      }
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching comprehensive dashboard analytics.' });
  }
});

// ---------------------------------------------------------------------------
// 2. STUDENT MANAGEMENT
// ---------------------------------------------------------------------------
router.get('/students', async (req, res) => {
  try {
    const { search, state } = req.query;
    let sql = `
      SELECT u.id, u.email, u.name as full_name, u.phone, u.class_year,
             u.state, u.district, u.state_exam, u.avatar_url, u.is_active, u.created_at,
             sub.plan_code as subscription_plan, sub.status as subscription_status, sub.expires_at as subscription_expiry
      FROM users u
      LEFT JOIN (
        SELECT s1.user_id, s1.plan_code, s1.status, s1.expires_at
        FROM subscriptions s1
        INNER JOIN (
          SELECT user_id, MAX(id) as max_id FROM subscriptions WHERE status = 'active' GROUP BY user_id
        ) s2 ON s1.id = s2.max_id
      ) sub ON u.id = sub.user_id
      WHERE u.role = 'student'
    `;
    const params = [];

    if (search) {
      sql += ' AND (u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR u.district LIKE ?)';
      const pat = `%${search}%`;
      params.push(pat, pat, pat, pat);
    }
    if (state) {
      const s = String(state).toUpperCase();
      if (s === 'TS' || s === 'TG') {
        sql += " AND (u.state_exam = 'TS_EAPCET' OR u.state = 'TS')";
      } else if (s === 'AP') {
        sql += " AND (u.state_exam = 'AP_EAPCET' OR u.state = 'AP')";
      }
    }

    sql += ' ORDER BY u.created_at DESC';
    const students = await query(sql, params);
    const formatted = students.map((s) => ({
      ...s,
      is_active: s.is_active !== 0,
      state_preference: s.state || (s.state_exam === 'TS_EAPCET' ? 'TS' : 'AP')
    }));

    res.json({ success: true, count: formatted.length, students: formatted });
  } catch (err) {
    console.error('Admin get students error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching students.' });
  }
});

router.put('/students/:id/status', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const activeVal = req.body.is_active ? 1 : 0;
    await query("UPDATE users SET is_active = ? WHERE id = ? AND role = 'student'", [activeVal, id]);
    res.json({
      success: true,
      message: `Student account ${activeVal ? 'activated' : 'suspended'} successfully.`
    });
  } catch (err) {
    console.error('Toggle student status error:', err);
    res.status(500).json({ success: false, message: 'Failed updating student status.' });
  }
});

// ---------------------------------------------------------------------------
// 3. TUTOR MANAGEMENT & VERIFICATION
// ---------------------------------------------------------------------------
router.get('/tutors', async (req, res) => {
  try {
    const { status, search } = req.query;
    let sql = `
      SELECT tp.*, u.name as full_name, u.email, u.phone, u.is_active, u.created_at as registered_at
      FROM tutor_profiles tp
      JOIN users u ON tp.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (status && status.toLowerCase() !== 'all') {
      sql += ' AND LOWER(tp.verification_status) = ?';
      params.push(status.toLowerCase());
    }
    if (search) {
      sql += ' AND (u.name LIKE ? OR u.email LIKE ? OR tp.headline LIKE ? OR tp.qualification LIKE ?)';
      const pat = `%${search}%`;
      params.push(pat, pat, pat, pat);
    }

    sql += ' ORDER BY tp.created_at DESC';
    const rows = await query(sql, params);

    const tutors = rows.map((t) => {
      let subjStr = t.subjects;
      if (Array.isArray(subjStr)) subjStr = subjStr.join(', ');
      else if (typeof subjStr === 'string') {
        try {
          const p = JSON.parse(subjStr);
          if (Array.isArray(p)) subjStr = p.join(', ');
        } catch (e) {}
      }
      return {
        ...t,
        subjects: subjStr || '',
        teaching_locations: t.service_location || t.preferred_location || [t.district, t.state].filter(Boolean).join(', ') || 'Online',
        availability_status: String(t.availability_status || 'active').toLowerCase(),
        verification_status: String(t.verification_status || 'pending').toUpperCase()
      };
    });

    res.json({ success: true, count: tutors.length, tutors });
  } catch (err) {
    console.error('Admin get tutors error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching tutors.' });
  }
});

router.put('/tutors/:id/availability', async (req, res) => {
  try {
    const { id } = req.params;
    const { availability_status } = req.body;
    const status = String(availability_status || '').toLowerCase().trim();
    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be active or inactive.' });
    }
    await query('UPDATE tutor_profiles SET availability_status = ? WHERE id = ? OR user_id = ?', [status, id, id]);
    res.json({ success: true, message: `Tutor availability status updated to ${status}.`, availability_status: status });
  } catch (err) {
    console.error('Admin update tutor availability error:', err);
    res.status(500).json({ success: false, message: 'Failed updating availability status.' });
  }
});

async function handleVerifyTutor(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    const rawStatus = req.body.status || 'approved';
    const notes = req.body.admin_notes || req.body.verification_notes || 'Reviewed by administrator.';
    const validStatus = ['approved', 'rejected', 'pending'].includes(String(rawStatus).toLowerCase())
      ? String(rawStatus).toLowerCase()
      : 'approved';

    const [tp] = await query('SELECT * FROM tutor_profiles WHERE id = ? OR user_id = ? LIMIT 1', [id, id]);
    if (!tp) {
      return res.status(404).json({ success: false, message: 'Tutor profile not found.' });
    }

    await query(
      `UPDATE tutor_profiles
       SET verification_status = ?, admin_notes = ?, verified_at = NOW(), updated_at = NOW()
       WHERE id = ?`,
      [validStatus, notes, tp.id]
    );

    await query(
      `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
       VALUES (?, ?, ?, 'tutor_verification', ?, 0)`,
      [
        tp.user_id,
        `Tutor Profile ${validStatus.toUpperCase()}`,
        `Your tutor verification status has been updated to ${validStatus.toUpperCase()}. ${notes}`,
        tp.id
      ]
    );

    res.json({
      success: true,
      message: `Tutor verification status updated to ${validStatus.toUpperCase()}.`
    });
  } catch (err) {
    console.error('Verify tutor error:', err);
    res.status(500).json({ success: false, message: 'Failed updating tutor status.' });
  }
}

router.put('/tutors/:id/verify', handleVerifyTutor);
router.post('/tutors/:id/verify', handleVerifyTutor);

// ---------------------------------------------------------------------------
// 4. ADMIN DEMO BOOKINGS MONITORING (REQ #10F)
// ---------------------------------------------------------------------------
router.get('/demo-bookings', async (req, res) => {
  try {
    const { status, demo_result, feedback_result, search } = req.query;
    let sql = `
      SELECT db.id as demo_booking_id,
             db.student_id, su.name as student_name, su.email as student_email,
             db.tutor_id, tu.name as tutor_name, tu.email as tutor_email,
             db.slot_id, db.subject, db.class_level,
             db.booking_date, db.start_time, db.end_time,
             db.status, db.proposed_date, db.proposed_start_time, db.proposed_end_time,
             db.demo_result, db.tutor_remarks, db.reschedule_note,
             db.student_feedback_result, db.student_rating, db.student_remarks, db.feedback_submitted_at,
             db.decided_at, db.completed_at, db.created_at
      FROM demo_bookings db
      JOIN users su ON db.student_id = su.id
      JOIN users tu ON db.tutor_id = tu.id
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'ALL') {
      sql += ' AND db.status = ?';
      params.push(status);
    }
    if (demo_result && demo_result !== 'ALL') {
      sql += ' AND db.demo_result = ?';
      params.push(demo_result);
    }
    if (feedback_result && feedback_result !== 'ALL') {
      sql += ' AND db.student_feedback_result = ?';
      params.push(feedback_result);
    }
    if (search) {
      const pat = `%${search}%`;
      sql += ' AND (su.name LIKE ? OR tu.name LIKE ? OR db.subject LIKE ? OR CAST(db.id AS CHAR) = ?)';
      params.push(pat, pat, pat, search.trim());
    }

    sql += ' ORDER BY db.created_at DESC';
    const bookings = await query(sql, params);

    const summary = {
      total: bookings.length,
      pending: bookings.filter((b) => b.status === 'PENDING').length,
      accepted: bookings.filter((b) => b.status === 'ACCEPTED').length,
      rejected: bookings.filter((b) => b.status === 'REJECTED').length,
      reschedule_requested: bookings.filter((b) => b.status === 'RESCHEDULE_REQUESTED').length,
      completed: bookings.filter((b) => b.status === 'COMPLETED' || b.demo_result === 'DEMO_SUCCESSFUL' || b.demo_result === 'DEMO_FAILED').length,
      pending_feedback: bookings.filter((b) => (b.status === 'COMPLETED' || b.status === 'ACCEPTED') && (!b.student_feedback_result || b.student_feedback_result === 'PENDING')).length,
      demo_successful: bookings.filter((b) => b.student_feedback_result === 'SUCCESSFUL' || b.demo_result === 'DEMO_SUCCESSFUL').length,
      demo_failed: bookings.filter((b) => b.student_feedback_result === 'NOT_SUCCESSFUL' || b.demo_result === 'DEMO_FAILED').length
    };

    res.json({ success: true, count: bookings.length, summary, bookings });
  } catch (err) {
    console.error('Admin demo bookings error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching demo bookings.' });
  }
});

router.post('/demo-bookings/:id/allow-correction', async (req, res) => {
  try {
    const bookingId = parseInt(req.params.id, 10);
    await query(
      `UPDATE demo_bookings
       SET student_feedback_result = 'PENDING',
           student_rating = NULL,
           student_remarks = NULL,
           feedback_submitted_at = NULL,
           updated_at = NOW()
       WHERE id = ?`,
      [bookingId]
    );

    const [b] = await query('SELECT student_id, tutor_id, subject FROM demo_bookings WHERE id = ?', [bookingId]);
    if (b) {
      await query(
        `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
         VALUES (?, 'Demo Feedback Re-opened', 'Admin has permitted you to update or correct your feedback for the ${b.subject} demo class.', 'demo_feedback_correction', ?, 0)`,
        [b.student_id, bookingId]
      );
    }

    res.json({ success: true, message: 'Student feedback reopened for correction.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed resetting feedback for correction.' });
  }
});

// ---------------------------------------------------------------------------
// 5. TEACHERS & INSTITUTES
// ---------------------------------------------------------------------------
router.get('/teachers', async (req, res) => {
  try {
    const { status } = req.query;
    let sql = `
      SELECT u.id, u.name as full_name, u.email, u.phone, u.is_active, u.created_at,
             COALESCE(u.teacher_status, 'APPROVED') as teacher_status,
             u.qualification, u.experience_years, u.subjects_taught,
             u.admin_review_notes, u.reviewed_at,
             COALESCE(u.institute_name, i.name) as institute_name, i.code as institute_code,
             (SELECT COUNT(*) FROM institute_exams ie WHERE ie.created_by = u.id) as exams_created,
             (SELECT COUNT(*) FROM exam_participants ep JOIN institute_exams ie2 ON ep.exam_id = ie2.id WHERE ie2.created_by = u.id) as total_students_joined
      FROM users u
      LEFT JOIN institute_members m ON u.id = m.user_id
      LEFT JOIN institutes i ON m.institute_id = i.id
      WHERE u.role = 'teacher'
    `;
    const params = [];
    if (status && status !== 'ALL') {
      sql += ' AND UPPER(COALESCE(u.teacher_status, "APPROVED")) = ?';
      params.push(String(status).toUpperCase());
    }
    sql += ' ORDER BY u.created_at DESC';

    const teachers = await query(sql, params);
    const institutes = await query('SELECT * FROM institutes ORDER BY id ASC');
    const exams = await query(
      `SELECT e.*, i.name as institute_name, u.name as teacher_name,
              (SELECT COUNT(*) FROM exam_participants ep WHERE ep.exam_id = e.id) as participant_count
       FROM institute_exams e
       LEFT JOIN institutes i ON e.institute_id = i.id
       LEFT JOIN users u ON e.created_by = u.id
       ORDER BY e.created_at DESC`
    );

    res.json({
      success: true,
      count: teachers.length,
      teachers,
      institutes,
      exams
    });
  } catch (err) {
    console.error('Admin get teachers error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching teachers.' });
  }
});

// 5B. TEACHER COMPLETE VIEW PROFILE (ACADEMIC, EXAM STATS, PARTICIPATION, RESULTS)
router.get('/teachers/:id/profile', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [teacher] = await query(
      `SELECT u.id, u.name as full_name, u.email, u.phone, u.role, u.state, u.district,
              u.created_at, u.is_active, COALESCE(u.teacher_status, 'APPROVED') as teacher_status,
              u.institute_name, u.qualification, u.experience_years, u.subjects_taught,
              u.admin_review_notes, u.reviewed_at,
              i.code as institute_code
       FROM users u
       LEFT JOIN institute_members im ON u.id = im.user_id
       LEFT JOIN institutes i ON im.institute_id = i.id
       WHERE u.id = ? AND u.role = 'teacher'`,
      [id]
    );

    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher record not found.' });
    }

    const exams = await query(
      `SELECT ie.*,
              (SELECT COUNT(*) FROM exam_questions eq WHERE eq.exam_id = ie.id) as total_questions,
              (SELECT COUNT(*) FROM exam_participants ep WHERE ep.exam_id = ie.id) as students_joined,
              (SELECT COUNT(*) FROM exam_participants ep WHERE ep.exam_id = ie.id AND ep.status = 'submitted') as students_submitted
       FROM institute_exams ie
       WHERE ie.created_by = ?
       ORDER BY ie.created_at DESC`,
      [id]
    );

    const [uniqueStudents] = await query(
      `SELECT COUNT(DISTINCT ep.student_id) as count
       FROM exam_participants ep
       JOIN institute_exams ie ON ep.exam_id = ie.id
       WHERE ie.created_by = ?`,
      [id]
    );

    const [totalAttempts] = await query(
      `SELECT COUNT(ep.id) as count
       FROM exam_participants ep
       JOIN institute_exams ie ON ep.exam_id = ie.id
       WHERE ie.created_by = ?`,
      [id]
    );

    const now = new Date();
    let draftCount = 0;
    let liveCount = 0;
    let completedCount = 0;
    let upcomingCount = 0;

    const enrichedExams = exams.map((ex) => {
      const startsAt = ex.starts_at ? new Date(ex.starts_at) : null;
      const endsAt = ex.ends_at
        ? new Date(ex.ends_at)
        : (startsAt ? new Date(startsAt.getTime() + (ex.duration_minutes || 60) * 60 * 1000) : null);

      let dynStatus = String(ex.status || '').toLowerCase();
      if (dynStatus === 'draft') {
        draftCount++;
      } else if (startsAt && startsAt > now) {
        dynStatus = 'scheduled';
        upcomingCount++;
      } else if (endsAt && endsAt < now) {
        dynStatus = 'completed';
        completedCount++;
      } else {
        dynStatus = 'live';
        liveCount++;
      }

      return {
        ...ex,
        subject: ex.subject || 'MPC',
        state_exam: ex.state_exam || 'BOTH',
        status: dynStatus
      };
    });

    res.json({
      success: true,
      profile: {
        teacher: {
          ...teacher,
          teacher_id: `TCH-${String(teacher.id).padStart(4, '0')}`,
          languages_known: 'English, Telugu',
          teaching_mode: 'Classroom & Online CBT'
        },
        statistics: {
          total_exams: exams.length,
          draft_exams: draftCount,
          live_exams: liveCount,
          completed_exams: completedCount,
          upcoming_exams: upcomingCount,
          unique_students_joined: uniqueStudents?.count || 0,
          total_attempts: totalAttempts?.count || 0
        },
        exams: enrichedExams
      }
    });
  } catch (err) {
    console.error('Teacher profile fetch error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching teacher profile.' });
  }
});

router.patch('/teachers/:id/status', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status, admin_notes = '' } = req.body;
    let cleanStatus = String(status || '').toUpperCase();
    if (cleanStatus === 'ACTIVE') cleanStatus = 'APPROVED';

    if (!['APPROVED', 'REJECTED', 'PENDING', 'SUSPENDED'].includes(cleanStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid status. Must be APPROVED, REJECTED, PENDING, or SUSPENDED.' });
    }

    const [teacher] = await query('SELECT name, email, institute_name FROM users WHERE id = ? AND role = "teacher"', [id]);
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher record not found.' });
    }

    const isActive = (cleanStatus === 'REJECTED' || cleanStatus === 'SUSPENDED') ? 0 : 1;

    await query(
      `UPDATE users 
       SET teacher_status = ?, admin_review_notes = ?, reviewed_at = NOW(), is_active = ?
       WHERE id = ? AND role = 'teacher'`,
      [cleanStatus, admin_notes, isActive, id]
    );

    // Send email notification upon approval or rejection (never includes passwords)
    if (cleanStatus === 'APPROVED') {
      sendTeacherApprovalEmail(teacher.email, teacher.name, teacher.institute_name || 'Your Institute').catch(() => {});
      query(
        `INSERT INTO notifications (user_id, title, body, type, is_read, created_at)
         VALUES (?, 'Teacher Account Approved 🎉', 'Your teacher registration has been approved! You can now create and host proctored institute exams.', 'teacher_approval', 0, NOW())`,
        [id]
      ).catch(() => {});
    } else if (cleanStatus === 'REJECTED') {
      sendTeacherRejectionEmail(teacher.email, teacher.name, admin_notes || 'Application details could not be verified.').catch(() => {});
      query(
        `INSERT INTO notifications (user_id, title, body, type, is_read, created_at)
         VALUES (?, 'Teacher Application Update', 'Your teacher registration was reviewed and could not be approved at this time.', 'teacher_rejection', 0, NOW())`,
        [id]
      ).catch(() => {});
    } else if (cleanStatus === 'SUSPENDED') {
      query(
        `INSERT INTO notifications (user_id, title, body, type, is_read, created_at)
         VALUES (?, 'Teacher Account Suspended', 'Your teacher account access has been suspended by the administrator.', 'teacher_suspended', 0, NOW())`,
        [id]
      ).catch(() => {});
    }

    res.json({
      success: true,
      message: `Teacher status updated to ${cleanStatus} successfully.`
    });
  } catch (err) {
    console.error('Update teacher status error:', err);
    res.status(500).json({ success: false, message: 'Failed updating teacher status.' });
  }
});

router.post('/teachers/invite', async (req, res) => {
  try {
    const { email, full_name, institute_name = 'Sri Chaitanya Educational Institute', initial_password } = req.body;
    if (!email || !String(email).trim()) {
      return res.status(400).json({ success: false, message: 'Teacher email is required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const existing = await query('SELECT id FROM users WHERE email = ?', [cleanEmail]);

    let teacherId;
    if (existing && existing.length > 0) {
      teacherId = existing[0].id;
      await query('UPDATE users SET role = "teacher", is_active = 1 WHERE id = ?', [teacherId]);
    } else {
      const randomPass = initial_password || crypto.randomBytes(8).toString('hex');
      const defaultHash = await bcrypt.hash(randomPass, 10);
      const ins = await query(
        'INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, "teacher", 1)',
        [full_name || 'Faculty Member', cleanEmail, defaultHash]
      );
      teacherId = ins.insertId;
    }

    let [inst] = await query('SELECT id, code FROM institutes WHERE name = ? LIMIT 1', [institute_name]);
    let instId = inst?.id;
    let instCode = inst?.code;
    if (!instId) {
      instCode = 'INST_' + Math.random().toString(36).substring(2, 6).toUpperCase();
      const newInst = await query(
        'INSERT INTO institutes (name, code, status, created_at) VALUES (?, ?, "active", NOW())',
        [institute_name, instCode]
      );
      instId = newInst.insertId;
    }

    await query(
      'INSERT INTO institute_members (institute_id, user_id, member_role) VALUES (?, ?, "teacher") ON DUPLICATE KEY UPDATE institute_id = VALUES(institute_id), member_role = "teacher"',
      [instId, teacherId]
    );

    const shareableLink = `https://cetbuddy.app/teacher/login?email=${encodeURIComponent(cleanEmail)}&institute=${encodeURIComponent(instCode)}`;
    res.status(201).json({
      success: true,
      message: 'Teacher account provisioned and linked to institute. Share the portal link or use Forgot Password to set credentials.',
      invitation: {
        teacher_id: teacherId,
        email: cleanEmail,
        full_name: full_name || 'Faculty Member',
        institute_name,
        institute_code: instCode,
        shareable_link: shareableLink,
        login_url: shareableLink
      }
    });
  } catch (err) {
    console.error('Invite teacher error:', err);
    res.status(500).json({ success: false, message: 'Failed creating teacher invitation.' });
  }
});

// ---------------------------------------------------------------------------
// 6. QUESTION BANK MANAGEMENT (FULL CRUD + VALIDATED BULK IMPORT)
// ---------------------------------------------------------------------------
router.get('/questions', async (req, res) => {
  try {
    const { subject_id, chapter_id, difficulty, state_exam, search, limit = 100, page = 1 } = req.query;
    let sql = `
      SELECT q.*, s.name as subject_name, c.name as chapter_name
      FROM questions q
      LEFT JOIN subjects s ON q.subject_id = s.id
      LEFT JOIN chapters c ON q.chapter_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (subject_id) {
      sql += ' AND q.subject_id = ?';
      params.push(mapSubjectId(subject_id));
    }
    if (chapter_id) {
      sql += ' AND q.chapter_id = ?';
      params.push(parseInt(chapter_id, 10));
    }
    if (difficulty) {
      sql += ' AND LOWER(q.difficulty) = ?';
      params.push(String(difficulty).toLowerCase());
    }
    if (state_exam && state_exam !== 'ALL') {
      sql += ' AND q.state_exam = ?';
      params.push(state_exam);
    }
    if (search) {
      sql += ' AND (q.question_text LIKE ? OR q.explanation LIKE ? OR q.topic LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const lim = Math.min(200, Math.max(1, parseInt(limit, 10) || 100));
    const offset = (Math.max(1, parseInt(page, 10) || 1) - 1) * lim;
    sql += ` ORDER BY q.id DESC LIMIT ${lim} OFFSET ${offset}`;

    const questions = await query(sql, params);
    const [total] = await query('SELECT COUNT(*) as count FROM questions');

    res.json({
      success: true,
      count: questions.length,
      total: total?.count || questions.length,
      questions: questions.map((q) => ({
        ...q,
        subject_name: normalizeSubjectName(q.subject_name)
      }))
    });
  } catch (err) {
    console.error('Admin get questions error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching questions.' });
  }
});

router.post('/questions', async (req, res) => {
  try {
    const {
      subject_id = 1,
      chapter_id = null,
      topic = null,
      question_text,
      option_a,
      option_b,
      option_c,
      option_d,
      correct_option = 'A',
      explanation = '',
      image_url = null,
      difficulty = 'medium',
      state_exam,
      state_applicability,
      source_year,
      is_published = 1
    } = req.body;

    if (!question_text || !option_a || !option_b || !option_c || !option_d) {
      return res.status(400).json({ success: false, message: 'Question text and all 4 options are required.' });
    }

    const subjId = mapSubjectId(subject_id);
    const chapId = chapter_id && !Number.isNaN(parseInt(chapter_id, 10)) ? parseInt(chapter_id, 10) : null;
    const rawState = String(state_exam || state_applicability || 'BOTH').toUpperCase();
    const normState = rawState.includes('AP') ? 'AP_EAPCET' : (rawState.includes('TS') || rawState.includes('TG') ? 'TS_EAPCET' : 'BOTH');
    const normDiff = ['easy', 'medium', 'hard'].includes(String(difficulty).toLowerCase())
      ? String(difficulty).toLowerCase()
      : 'medium';
    const normCorr = ['A', 'B', 'C', 'D'].includes(String(correct_option).toUpperCase())
      ? String(correct_option).toUpperCase()
      : 'A';

    const dup = await query('SELECT id FROM questions WHERE question_text = ? LIMIT 1', [String(question_text).trim()]);
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'Duplicate question text already exists in Question Bank.' });
    }

    const ins = await query(
      `INSERT INTO questions (
        subject_id, chapter_id, topic, state_exam, question_text,
        option_a, option_b, option_c, option_d, correct_option,
        explanation, image_url, difficulty, source_year, is_published, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        subjId, chapId, topic || null, normState, String(question_text).trim(),
        option_a, option_b, option_c, option_d,
        normCorr, explanation, image_url || null, normDiff, source_year ? parseInt(source_year, 10) : null, is_published ? 1 : 0
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Question added successfully.',
      question_id: ins.insertId
    });
  } catch (err) {
    console.error('Create question error:', err);
    res.status(500).json({ success: false, message: 'Failed adding question.' });
  }
});

router.put('/questions/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const {
      subject_id, chapter_id, topic, question_text, option_a, option_b, option_c, option_d,
      correct_option, explanation, image_url, difficulty, state_exam, source_year, is_published
    } = req.body;

    await query(
      `UPDATE questions
       SET subject_id = COALESCE(?, subject_id),
           chapter_id = COALESCE(?, chapter_id),
           topic = COALESCE(?, topic),
           state_exam = COALESCE(?, state_exam),
           question_text = COALESCE(?, question_text),
           option_a = COALESCE(?, option_a),
           option_b = COALESCE(?, option_b),
           option_c = COALESCE(?, option_c),
           option_d = COALESCE(?, option_d),
           correct_option = COALESCE(?, correct_option),
           explanation = COALESCE(?, explanation),
           image_url = COALESCE(?, image_url),
           difficulty = COALESCE(?, difficulty),
           source_year = COALESCE(?, source_year),
           is_published = COALESCE(?, is_published)
       WHERE id = ?`,
      [
        subject_id ? mapSubjectId(subject_id) : null,
        chapter_id !== undefined ? (parseInt(chapter_id, 10) || null) : null,
        topic !== undefined ? topic : null,
        state_exam || null,
        question_text || null,
        option_a || null,
        option_b || null,
        option_c || null,
        option_d || null,
        correct_option ? String(correct_option).toUpperCase() : null,
        explanation !== undefined ? explanation : null,
        image_url !== undefined ? image_url : null,
        difficulty ? String(difficulty).toLowerCase() : null,
        source_year ? parseInt(source_year, 10) : null,
        is_published !== undefined ? (is_published ? 1 : 0) : null,
        id
      ]
    );
    res.json({ success: true, message: 'Question updated successfully.' });
  } catch (err) {
    console.error('Update question error:', err);
    res.status(500).json({ success: false, message: 'Failed updating question.' });
  }
});

router.delete('/questions/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await query('DELETE FROM questions WHERE id = ?', [id]);
    res.json({ success: true, message: 'Question deleted.' });
  } catch (err) {
    console.error('Delete question error:', err);
    res.status(400).json({ success: false, message: 'Cannot delete question referenced by existing test attempts; unpublish it instead.' });
  }
});

router.post('/questions/bulk-import', async (req, res) => {
  try {
    const { questions } = req.body;
    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ success: false, message: 'A non-empty questions array is required.' });
    }

    let inserted = 0;
    let skipped = 0;

    await withTransaction(async (txQuery) => {
      for (const q of questions) {
        if (!q.question_text || !q.option_a || !q.option_b || !q.option_c || !q.option_d) {
          skipped++;
          continue;
        }
        const dup = await txQuery('SELECT id FROM questions WHERE question_text = ? LIMIT 1', [String(q.question_text).trim()]);
        if (dup.length > 0) {
          skipped++;
          continue;
        }

        const subjId = mapSubjectId(q.subject_id);
        const chapId = q.chapter_id && !Number.isNaN(parseInt(q.chapter_id, 10)) ? parseInt(q.chapter_id, 10) : null;
        const rawState = String(q.state_exam || q.state_applicability || 'BOTH').toUpperCase();
        const normState = rawState.includes('AP') ? 'AP_EAPCET' : (rawState.includes('TS') ? 'TS_EAPCET' : 'BOTH');
        const normDiff = ['easy', 'medium', 'hard'].includes(String(q.difficulty || 'medium').toLowerCase())
          ? String(q.difficulty || 'medium').toLowerCase()
          : 'medium';
        const normCorr = ['A', 'B', 'C', 'D'].includes(String(q.correct_option || 'A').toUpperCase())
          ? String(q.correct_option || 'A').toUpperCase()
          : 'A';

        await txQuery(
          `INSERT INTO questions (
            subject_id, chapter_id, state_exam, question_text,
            option_a, option_b, option_c, option_d, correct_option,
            explanation, difficulty, is_published, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
          [
            subjId, chapId, normState, String(q.question_text).trim(),
            q.option_a, q.option_b, q.option_c, q.option_d,
            normCorr, q.explanation || '', normDiff
          ]
        );
        inserted++;
      }
    });

    res.json({
      success: true,
      message: `Bulk import completed: ${inserted} questions added, ${skipped} duplicates/invalid skipped.`,
      inserted_count: inserted,
      skipped_count: skipped
    });
  } catch (err) {
    console.error('Bulk import error:', err);
    res.status(500).json({ success: false, message: 'Failed bulk importing questions.' });
  }
});

// ---------------------------------------------------------------------------
// 7. TEST MANAGEMENT (MOCK / PRACTICE / DAILY / QUIZ / PREVIOUS_PAPER)
// ---------------------------------------------------------------------------
router.get('/tests', async (req, res) => {
  try {
    const { category } = req.query;
    let sql = `
      SELECT t.*, (SELECT COUNT(*) FROM mock_test_questions mtq WHERE mtq.mock_test_id = t.id) as linked_questions_count
      FROM mock_tests t
      WHERE 1=1
    `;
    const params = [];
    if (category && category !== 'ALL') {
      sql += ' AND t.category = ?';
      params.push(category.toUpperCase());
    }
    sql += ' ORDER BY t.created_at DESC, t.id DESC';
    const tests = await query(sql, params);

    const formatted = tests.map((t) => ({
      ...t,
      total_questions: t.linked_questions_count || 0,
      total_marks: t.total_marks ? Number(t.total_marks) : (t.linked_questions_count || 0)
    }));

    res.json({ success: true, count: formatted.length, tests: formatted });
  } catch (err) {
    console.error('Admin get tests error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching tests.' });
  }
});

router.post('/tests', async (req, res) => {
  try {
    const {
      title,
      category = 'MOCK',
      duration_minutes = 180,
      state_exam = 'BOTH',
      description = '',
      instructions = '1. 1 mark per correct answer.\n2. Zero negative marks.',
      total_questions = 15,
      negative_marks = 0,
      subject_id = null,
      chapter_id = null,
      scheduled_date = null,
      source_paper_id = null,
      exam_year = null,
      shift = null,
      question_ids = [],
      is_published = 1
    } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Test title is required.' });
    }

    const validCat = ['MOCK', 'PRACTICE', 'DAILY', 'QUIZ', 'PREVIOUS_PAPER'].includes(String(category).toUpperCase())
      ? String(category).toUpperCase()
      : 'MOCK';

    const result = await withTransaction(async (txQuery) => {
      let qIds = Array.isArray(question_ids) ? question_ids.map((id) => parseInt(id, 10)).filter(Boolean) : [];
      if (qIds.length === 0) {
        const limit = Math.min(160, Math.max(1, parseInt(total_questions, 10) || 15));
        const qs = await txQuery('SELECT id FROM questions WHERE is_published = 1 ORDER BY id ASC LIMIT ?', [limit]);
        qIds = qs.map((q) => q.id);
      }

      const ins = await txQuery(
        `INSERT INTO mock_tests (
          title, category, state_exam, duration_minutes, description, instructions,
          total_marks, negative_marks, subject_id, chapter_id, scheduled_date, source_paper_id,
          exam_year, shift, is_published, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          String(title).trim(),
          validCat,
          state_exam || 'BOTH',
          parseInt(duration_minutes, 10) || 60,
          description,
          instructions,
          qIds.length,
          parseFloat(negative_marks) || 0,
          subject_id ? mapSubjectId(subject_id) : null,
          chapter_id ? parseInt(chapter_id, 10) : null,
          scheduled_date || null,
          source_paper_id || null,
          exam_year ? parseInt(exam_year, 10) : null,
          shift || null,
          is_published ? 1 : 0
        ]
      );

      const testId = ins.insertId;
      let order = 1;
      for (const qId of qIds) {
        await txQuery(
          'INSERT IGNORE INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)',
          [testId, qId, order++]
        );
      }
      return { testId, totalQuestions: qIds.length };
    });

    res.status(201).json({
      success: true,
      message: `${validCat} test created with ${result.totalQuestions} questions.`,
      test_id: result.testId
    });
  } catch (err) {
    console.error('Create test error:', err);
    res.status(500).json({ success: false, message: 'Failed creating test.' });
  }
});

router.post('/tests/bulk-import', async (req, res) => {
  try {
    const test_id = req.body.test_id || req.body.target_id;
    const { category = 'MOCK', questions } = req.body;
    if (!test_id) {
      return res.status(400).json({ success: false, message: 'test_id is required to import questions into a test.' });
    }
    const [test] = await query('SELECT * FROM mock_tests WHERE id = ?', [test_id]);
    if (!test) {
      return res.status(404).json({ success: false, message: 'Test not found.' });
    }

    const items = Array.isArray(questions) ? questions : [];
    if (items.length === 0) {
      return res.status(400).json({ success: false, message: 'Please provide an array of questions to import.' });
    }

    const errors = [];
    const validQuestions = [];
    let duplicateCount = 0;

    const existing = await query(
      `SELECT q.question_text 
       FROM mock_test_questions mtq
       JOIN questions q ON mtq.question_id = q.id
       WHERE mtq.mock_test_id = ?`,
      [test_id]
    );
    const existingTexts = new Set(existing.map((e) => String(e.question_text || '').trim().toLowerCase()));

    for (let i = 0; i < items.length; i++) {
      const q = items[i];
      const indexNum = i + 1;
      const text = String(q.question_text || '').trim();

      if (!text) {
        errors.push({ index: indexNum, error: 'Question text is required.' });
        continue;
      }
      if (!q.option_a || !q.option_b || !q.option_c || !q.option_d) {
        errors.push({ index: indexNum, error: 'All 4 options (A, B, C, D) are required.' });
        continue;
      }
      const correct = String(q.correct_option || '').trim().toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(correct)) {
        errors.push({ index: indexNum, error: 'Correct option must be A, B, C, or D.' });
        continue;
      }

      if (existingTexts.has(text.toLowerCase())) {
        duplicateCount++;
        continue;
      }

      let subId = 1;
      if (q.subject_id) {
        subId = parseInt(q.subject_id, 10) || 1;
      } else if (q.subject) {
        const sStr = String(q.subject).toLowerCase();
        if (sStr.includes('phy')) subId = 2;
        else if (sStr.includes('chem')) subId = 3;
        else subId = 1;
      } else if (test.subject_id) {
        subId = test.subject_id;
      }

      const chapId = q.chapter_id ? parseInt(q.chapter_id, 10) : (test.chapter_id || null);

      let stateExam = 'BOTH';
      if (q.state_exam) {
        const se = String(q.state_exam).toUpperCase();
        if (se.includes('AP')) stateExam = 'AP_EAPCET';
        else if (se.includes('TS') || se.includes('TG')) stateExam = 'TS_EAPCET';
      } else if (test.state_exam) {
        stateExam = test.state_exam;
      }

      validQuestions.push({
        subject_id: subId,
        chapter_id: chapId,
        topic: q.topic ? String(q.topic).trim() : null,
        state_exam: stateExam,
        question_text: text,
        option_a: String(q.option_a).trim(),
        option_b: String(q.option_b).trim(),
        option_c: String(q.option_c).trim(),
        option_d: String(q.option_d).trim(),
        correct_option: correct,
        explanation: q.explanation ? String(q.explanation).trim() : null,
        difficulty: ['easy', 'medium', 'hard'].includes(String(q.difficulty || '').toLowerCase())
          ? String(q.difficulty).toLowerCase()
          : 'medium',
        source_year: q.source_year ? parseInt(q.source_year, 10) : (test.exam_year || null)
      });
      existingTexts.add(text.toLowerCase());
    }

    if (validQuestions.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid questions found to import.',
        total: items.length,
        errors,
        duplicate_count: duplicateCount
      });
    }

    const savedIds = await withTransaction(async (txQuery) => {
      const [maxOrderRow] = await txQuery(
        'SELECT MAX(question_order) as max_order FROM mock_test_questions WHERE mock_test_id = ?',
        [test_id]
      );
      let nextOrder = (maxOrderRow?.max_order || 0) + 1;
      const qIds = [];

      for (const v of validQuestions) {
        const ins = await txQuery(
          `INSERT INTO questions (
            subject_id, chapter_id, topic, state_exam, question_text,
            option_a, option_b, option_c, option_d, correct_option,
            explanation, difficulty, source_year, is_published, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
          [
            v.subject_id, v.chapter_id, v.topic, v.state_exam, v.question_text,
            v.option_a, v.option_b, v.option_c, v.option_d, v.correct_option,
            v.explanation, v.difficulty, v.source_year
          ]
        );
        const newQId = ins.insertId;
        qIds.push(newQId);

        await txQuery(
          'INSERT INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)',
          [test_id, newQId, nextOrder++]
        );
      }

      const [cntRow] = await txQuery(
        'SELECT COUNT(*) as count FROM mock_test_questions WHERE mock_test_id = ?',
        [test_id]
      );
      const totalQ = cntRow?.count || 0;
      await txQuery('UPDATE mock_tests SET total_marks = ? WHERE id = ?', [totalQ, test_id]);

      return qIds;
    });

    res.json({
      success: true,
      message: `Successfully imported ${savedIds.length} questions into "${test.title}".`,
      imported_count: savedIds.length,
      rejected_count: errors.length,
      duplicate_count: duplicateCount,
      errors
    });
  } catch (err) {
    console.error('Bulk import questions error:', err);
    res.status(500).json({ success: false, message: 'Failed bulk importing questions.' });
  }
});

router.put('/tests/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const {
      title,
      category,
      duration_minutes,
      state_exam,
      description,
      instructions,
      total_marks,
      exam_year,
      shift,
      subject_id,
      chapter_id,
      scheduled_date,
      question_ids,
      is_published
    } = req.body;

    await query(
      `UPDATE mock_tests
       SET title = COALESCE(?, title),
           category = COALESCE(?, category),
           duration_minutes = COALESCE(?, duration_minutes),
           state_exam = COALESCE(?, state_exam),
           description = COALESCE(?, description),
           instructions = COALESCE(?, instructions),
           total_marks = COALESCE(?, total_marks),
           exam_year = COALESCE(?, exam_year),
           shift = COALESCE(?, shift),
           subject_id = COALESCE(?, subject_id),
           chapter_id = COALESCE(?, chapter_id),
           scheduled_date = COALESCE(?, scheduled_date),
           is_published = COALESCE(?, is_published)
       WHERE id = ?`,
      [
        title || null,
        category ? String(category).toUpperCase() : null,
        duration_minutes ? parseInt(duration_minutes, 10) : null,
        state_exam || null,
        description !== undefined ? description : null,
        instructions !== undefined ? instructions : null,
        total_marks !== undefined ? parseFloat(total_marks) : null,
        exam_year !== undefined ? (parseInt(exam_year, 10) || null) : null,
        shift !== undefined ? shift : null,
        subject_id ? mapSubjectId(subject_id) : null,
        chapter_id !== undefined ? (parseInt(chapter_id, 10) || null) : null,
        scheduled_date || null,
        is_published !== undefined ? (is_published ? 1 : 0) : null,
        id
      ]
    );

    if (Array.isArray(question_ids) && question_ids.length > 0) {
      await query('DELETE FROM mock_test_questions WHERE mock_test_id = ?', [id]);
      let order = 1;
      for (const qId of question_ids) {
        await query(
          'INSERT IGNORE INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)',
          [id, parseInt(qId, 10), order++]
        );
      }
      await query('UPDATE mock_tests SET total_marks = ? WHERE id = ?', [question_ids.length, id]);
    }

    res.json({ success: true, message: 'Test updated successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating test.' });
  }
});

router.patch('/tests/:id/publish', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const pub = req.body.is_published ? 1 : 0;
    await query('UPDATE mock_tests SET is_published = ? WHERE id = ?', [pub, id]);
    res.json({ success: true, message: `Test ${pub ? 'published' : 'unpublished'}.`, is_published: Boolean(pub) });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating test publish status.' });
  }
});

router.delete('/tests/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await query('DELETE FROM mock_tests WHERE id = ?', [id]);
    res.json({ success: true, message: 'Test deleted.' });
  } catch (err) {
    res.status(400).json({ success: false, message: 'Cannot delete test with recorded attempts; unpublish it instead.' });
  }
});

// ---------------------------------------------------------------------------
// 8. PREVIOUS PAPERS MANAGEMENT (MYSQL SYNCED TO MOBILE)
// ---------------------------------------------------------------------------
router.get('/previous-papers', async (req, res) => {
  try {
    const { state, year, subject, search } = req.query;
    let sql = 'SELECT * FROM previous_papers WHERE 1=1';
    const params = [];
    if (state) {
      const s = String(state).toUpperCase();
      sql += " AND state = ?";
      params.push(s === 'TS' || s === 'TG' ? 'TG' : 'AP');
    }
    if (year) {
      sql += ' AND year = ?';
      params.push(parseInt(year, 10));
    }
    if (subject && subject !== 'All') {
      sql += ' AND (subject LIKE ? OR stream LIKE ?)';
      params.push(`%${subject}%`, `%${subject}%`);
    }
    if (search) {
      sql += ' AND (exam_name LIKE ? OR paper_code LIKE ? OR shift LIKE ? OR description LIKE ?)';
      const p = `%${search}%`;
      params.push(p, p, p, p);
    }
    sql += ' ORDER BY year DESC, id DESC';
    const papers = await query(sql, params);
    res.json({ success: true, count: papers.length, papers });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed fetching previous papers.' });
  }
});

router.post('/previous-papers', async (req, res) => {
  try {
    const {
      paper_code,
      state = 'AP',
      year = 2025,
      exam_name,
      stream = 'Engineering (MPC)',
      exam_type = 'Engineering (MPC)',
      subject = 'Engineering (MPC)',
      exam_date = '',
      shift = 'Shift 1',
      session = 'Forenoon',
      medium = 'English & Telugu',
      page_count = 0,
      pdf_url,
      answer_key_url = null,
      description = '',
      is_published = 1
    } = req.body;

    if (!exam_name || !pdf_url) {
      return res.status(400).json({ success: false, message: 'exam_name and pdf_url are required.' });
    }

    const normState = String(state).toUpperCase().includes('T') ? 'TG' : 'AP';
    const code = (paper_code || `${normState}_${year}_${Date.now().toString().slice(-4)}`).trim();

    const dup = await query('SELECT id FROM previous_papers WHERE paper_code = ? OR (state = ? AND year = ? AND exam_name = ? AND shift = ?) LIMIT 1', [code, normState, year, exam_name, shift]);
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'Duplicate previous paper entry already exists.' });
    }

    const ins = await query(
      `INSERT INTO previous_papers (
        paper_code, state, year, exam_name, stream, exam_type, subject, exam_date, shift, session, medium,
        page_count, pdf_url, watermarked_pdf_url, answer_key_url, description, is_published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [code, normState, parseInt(year, 10), exam_name.trim(), stream, exam_type, subject, exam_date, shift, session, medium, parseInt(page_count, 10) || 0, pdf_url, pdf_url, answer_key_url, description || null, is_published ? 1 : 0]
    );

    res.status(201).json({ success: true, message: 'Previous paper published successfully.', id: ins.insertId });
  } catch (err) {
    console.error('Create previous paper error:', err);
    res.status(500).json({ success: false, message: 'Failed creating previous paper.' });
  }
});

router.put('/previous-papers/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { state, year, exam_name, exam_type, stream, subject, exam_date, shift, session, medium, pdf_url, answer_key_url, description, is_published } = req.body;
    await query(
      `UPDATE previous_papers
       SET state = COALESCE(?, state),
           year = COALESCE(?, year),
           exam_name = COALESCE(?, exam_name),
           exam_type = COALESCE(?, exam_type),
           stream = COALESCE(?, stream),
           subject = COALESCE(?, subject),
           exam_date = COALESCE(?, exam_date),
           shift = COALESCE(?, shift),
           session = COALESCE(?, session),
           medium = COALESCE(?, medium),
           pdf_url = COALESCE(?, pdf_url),
           answer_key_url = COALESCE(?, answer_key_url),
           description = COALESCE(?, description),
           is_published = COALESCE(?, is_published)
       WHERE id = ?`,
      [
        state ? (String(state).toUpperCase().includes('T') ? 'TG' : 'AP') : null,
        year ? parseInt(year, 10) : null,
        exam_name || null,
        exam_type || null,
        stream || null,
        subject || null,
        exam_date || null,
        shift || null,
        session || null,
        medium || null,
        pdf_url || null,
        answer_key_url !== undefined ? answer_key_url : null,
        description !== undefined ? description : null,
        is_published !== undefined ? (is_published ? 1 : 0) : null,
        id
      ]
    );
    res.json({ success: true, message: 'Previous paper updated.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating previous paper.' });
  }
});

router.patch('/previous-papers/:id/publish', async (req, res) => {
  try {
    const pub = req.body.is_published ? 1 : 0;
    await query('UPDATE previous_papers SET is_published = ? WHERE id = ?', [pub, parseInt(req.params.id, 10)]);
    res.json({ success: true, message: `Previous paper ${pub ? 'published' : 'unpublished'}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating paper status.' });
  }
});

router.delete('/previous-papers/:id', async (req, res) => {
  try {
    await query('DELETE FROM previous_papers WHERE id = ?', [parseInt(req.params.id, 10)]);
    res.json({ success: true, message: 'Previous paper deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed deleting previous paper.' });
  }
});

// ---------------------------------------------------------------------------
// 9. FORMULA BANK (PDF-BASED FORMULA MANAGEMENT)
// ---------------------------------------------------------------------------
router.get('/formulas', async (req, res) => {
  try {
    const { subject_id, state_exam, chapter_id, search } = req.query;
    let sql = `
      SELECT f.*, s.name as subject_name, c.name as chapter_name
      FROM formulas f
      JOIN subjects s ON f.subject_id = s.id
      LEFT JOIN chapters c ON f.chapter_id = c.id
      WHERE 1=1
    `;
    const params = [];
    if (subject_id) {
      sql += ' AND f.subject_id = ?';
      params.push(mapSubjectId(subject_id));
    }
    if (chapter_id) {
      sql += ' AND f.chapter_id = ?';
      params.push(parseInt(chapter_id, 10));
    }
    if (state_exam && state_exam !== 'ALL') {
      sql += ' AND (f.state_exam = ? OR f.state_exam = "BOTH")';
      params.push(state_exam);
    }
    if (search) {
      sql += ' AND (f.title LIKE ? OR f.description LIKE ? OR f.explanation LIKE ? OR f.topic LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }
    sql += ' ORDER BY f.id DESC';
    const formulas = await query(sql, params);
    const host = req.get('host') || 'localhost:5000';
    const proto = req.protocol || 'http';
    const baseUrl = `${proto}://${host}`;

    res.json({
      success: true,
      count: formulas.length,
      formulas: formulas.map((f) => ({
        ...f,
        subject_name: normalizeSubjectName(f.subject_name),
        description: f.description || f.explanation || '',
        pdf_url: f.pdf_url && !f.pdf_url.startsWith('http')
          ? `${baseUrl}${f.pdf_url.startsWith('/') ? '' : '/'}${f.pdf_url}`
          : f.pdf_url
      }))
    });
  } catch (err) {
    console.error('Fetch formulas error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching formulas.' });
  }
});

router.post('/formulas', async (req, res) => {
  try {
    const {
      state_exam = 'BOTH',
      subject_id = 1,
      chapter_id = null,
      topic = null,
      title,
      description = '',
      pdf_url,
      file_size = '',
      is_published = 1
    } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Formula PDF title is required.' });
    }
    if (!pdf_url || !String(pdf_url).trim()) {
      return res.status(400).json({ success: false, message: 'Please upload a Formula PDF file.' });
    }

    const subjId = mapSubjectId(subject_id);
    const chapId = chapter_id && !Number.isNaN(parseInt(chapter_id, 10)) ? parseInt(chapter_id, 10) : null;

    const dup = await query(
      'SELECT id FROM formulas WHERE subject_id = ? AND title = ? LIMIT 1',
      [subjId, title.trim()]
    );
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'A formula PDF with this title already exists for this subject.' });
    }

    const ins = await query(
      `INSERT INTO formulas (state_exam, subject_id, chapter_id, topic, title, description, pdf_url, file_size, explanation, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        state_exam || 'BOTH',
        subjId,
        chapId,
        topic || null,
        title.trim(),
        description || '',
        pdf_url.trim(),
        file_size || '',
        description || '',
        is_published ? 1 : 0
      ]
    );
    res.status(201).json({ success: true, message: 'Formula PDF saved and published.', id: ins.insertId });
  } catch (err) {
    console.error('Create formula error:', err);
    res.status(500).json({ success: false, message: 'Failed saving formula PDF.' });
  }
});

router.put('/formulas/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const {
      state_exam,
      subject_id,
      chapter_id,
      topic,
      title,
      description,
      pdf_url,
      file_size,
      is_published
    } = req.body;

    await query(
      `UPDATE formulas
       SET state_exam = COALESCE(?, state_exam),
           subject_id = COALESCE(?, subject_id),
           chapter_id = ?,
           topic = COALESCE(?, topic),
           title = COALESCE(?, title),
           description = COALESCE(?, description),
           explanation = COALESCE(?, explanation),
           pdf_url = COALESCE(?, pdf_url),
           file_size = COALESCE(?, file_size),
           is_published = COALESCE(?, is_published)
       WHERE id = ?`,
      [
        state_exam || null,
        subject_id ? mapSubjectId(subject_id) : null,
        chapter_id !== undefined ? (parseInt(chapter_id, 10) || null) : null,
        topic !== undefined ? topic : null,
        title || null,
        description !== undefined ? description : null,
        description !== undefined ? description : null,
        pdf_url || null,
        file_size || null,
        is_published !== undefined ? (is_published ? 1 : 0) : null,
        id
      ]
    );
    res.json({ success: true, message: 'Formula PDF updated.' });
  } catch (err) {
    console.error('Update formula error:', err);
    res.status(500).json({ success: false, message: 'Failed updating formula PDF.' });
  }
});

router.patch('/formulas/:id/publish', async (req, res) => {
  try {
    const pub = req.body.is_published ? 1 : 0;
    await query('UPDATE formulas SET is_published = ? WHERE id = ?', [pub, parseInt(req.params.id, 10)]);
    res.json({ success: true, message: `Formula ${pub ? 'published' : 'unpublished'}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating formula status.' });
  }
});

router.delete('/formulas/:id', async (req, res) => {
  try {
    await query('DELETE FROM formulas WHERE id = ?', [parseInt(req.params.id, 10)]);
    res.json({ success: true, message: 'Formula deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed deleting formula.' });
  }
});

// ---------------------------------------------------------------------------
// 10. STUDY MATERIALS MANAGEMENT (MYSQL SYNCED TO MOBILE)
// ---------------------------------------------------------------------------
router.get('/study-materials', async (req, res) => {
  try {
    const { subject_id, chapter_id, state_exam, search } = req.query;
    let sql = `
      SELECT sm.*, s.name as subject_name, c.name as chapter_name
      FROM study_materials sm
      LEFT JOIN subjects s ON sm.subject_id = s.id
      LEFT JOIN chapters c ON sm.chapter_id = c.id
      WHERE 1=1
    `;
    const params = [];
    if (subject_id) {
      sql += ' AND sm.subject_id = ?';
      params.push(mapSubjectId(subject_id));
    }
    if (chapter_id) {
      sql += ' AND sm.chapter_id = ?';
      params.push(parseInt(chapter_id, 10));
    }
    if (state_exam && state_exam !== 'ALL') {
      sql += ' AND (sm.state_exam = ? OR sm.state_exam = "BOTH")';
      params.push(state_exam);
    }
    if (search) {
      sql += ' AND (sm.title LIKE ? OR sm.description LIKE ? OR sm.topic LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    sql += ' ORDER BY sm.created_at DESC';
    const materials = await query(sql, params);
    res.json({
      success: true,
      count: materials.length,
      materials: materials.map((m) => ({
        ...m,
        subject_name: normalizeSubjectName(m.subject_name || 'MPC')
      }))
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed fetching study materials.' });
  }
});

router.post('/study-materials', async (req, res) => {
  try {
    const {
      subject_id = 1,
      chapter_id = null,
      topic = null,
      title,
      description = '',
      file_url,
      material_type = 'pdf',
      file_type,
      state_exam = 'BOTH',
      language = 'English',
      is_published = 1
    } = req.body;

    if (!title || !file_url) {
      return res.status(400).json({ success: false, message: 'Title and PDF/file URL are required.' });
    }

    const subjId = mapSubjectId(subject_id);
    const chapId = chapter_id && !Number.isNaN(parseInt(chapter_id, 10)) ? parseInt(chapter_id, 10) : null;
    const matType = String(material_type || file_type || 'pdf').toLowerCase() === 'notes' ? 'notes' : 'pdf';

    const dup = await query('SELECT id FROM study_materials WHERE title = ? AND file_url = ? LIMIT 1', [title.trim(), file_url.trim()]);
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'Duplicate study material already exists.' });
    }

    const ins = await query(
      `INSERT INTO study_materials (subject_id, chapter_id, topic, title, description, material_type, file_url, state_exam, language, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [subjId, chapId, topic || null, title.trim(), description, matType, file_url.trim(), state_exam || 'BOTH', language || 'English', is_published ? 1 : 0]
    );
    res.status(201).json({ success: true, message: 'Study material added and published.', id: ins.insertId });
  } catch (err) {
    console.error('Create material error:', err);
    res.status(500).json({ success: false, message: 'Failed adding study material.' });
  }
});

router.put('/study-materials/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { subject_id, chapter_id, topic, state_exam, title, description, file_url, language, is_published } = req.body;
    await query(
      `UPDATE study_materials
       SET subject_id = COALESCE(?, subject_id),
           chapter_id = COALESCE(?, chapter_id),
           topic = COALESCE(?, topic),
           state_exam = COALESCE(?, state_exam),
           title = COALESCE(?, title),
           description = COALESCE(?, description),
           file_url = COALESCE(?, file_url),
           language = COALESCE(?, language),
           is_published = COALESCE(?, is_published)
       WHERE id = ?`,
      [
        subject_id ? mapSubjectId(subject_id) : null,
        chapter_id !== undefined ? (parseInt(chapter_id, 10) || null) : null,
        topic !== undefined ? topic : null,
        state_exam || null,
        title || null,
        description !== undefined ? description : null,
        file_url || null,
        language || null,
        is_published !== undefined ? (is_published ? 1 : 0) : null,
        id
      ]
    );
    res.json({ success: true, message: 'Study material updated.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating study material.' });
  }
});

router.patch('/study-materials/:id/publish', async (req, res) => {
  try {
    const pub = req.body.is_published ? 1 : 0;
    await query('UPDATE study_materials SET is_published = ? WHERE id = ?', [pub, parseInt(req.params.id, 10)]);
    res.json({ success: true, message: `Study material ${pub ? 'published' : 'unpublished'}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating status.' });
  }
});

router.delete('/study-materials/:id', async (req, res) => {
  try {
    await query('DELETE FROM study_materials WHERE id = ?', [parseInt(req.params.id, 10)]);
    res.json({ success: true, message: 'Study material deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed deleting study material.' });
  }
});

// ---------------------------------------------------------------------------
// 11. GOVERNMENT UPDATES MANAGEMENT (MYSQL + NOTIFICATION BROADCAST)
// ---------------------------------------------------------------------------
router.get('/government-updates', async (req, res) => {
  try {
    const updates = await query('SELECT * FROM government_updates ORDER BY published_on DESC, created_at DESC');
    res.json({
      success: true,
      count: updates.length,
      updates: updates.map((u) => ({
        ...u,
        description: u.summary,
        date: u.published_on ? new Date(u.published_on).toISOString().split('T')[0] : new Date(u.created_at).toISOString().split('T')[0],
        official_url: u.source_url
      }))
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed fetching government updates.' });
  }
});

router.post('/government-updates', async (req, res) => {
  try {
    const {
      title,
      summary,
      description,
      category = 'EXAM_SCHEDULE',
      source_name = 'Official EAPCET Portal',
      source_url,
      official_url,
      state_exam = 'BOTH',
      date,
      published_on,
      status = 'published'
    } = req.body;

    const finalSummary = summary || description;
    const finalUrl = source_url || official_url || 'https://eapcet.tsche.ac.in';
    const finalDate = published_on || date || new Date().toISOString().split('T')[0];

    if (!title || !finalSummary) {
      return res.status(400).json({ success: false, message: 'Title and summary/description are required.' });
    }

    const ins = await query(
      `INSERT INTO government_updates (
        state_exam, title, summary, category, source_name, source_url, published_on, verified_at, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW())`,
      [state_exam, title.trim(), finalSummary.trim(), category, source_name, finalUrl, finalDate, status]
    );

    if (status === 'published') {
      await query(
        `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
         VALUES (NULL, ?, ?, 'govt_update', ?, 0)`,
        [`Govt Update: ${title.trim()}`, finalSummary.trim().slice(0, 240), ins.insertId]
      );
    }

    res.status(201).json({
      success: true,
      message: 'Government update published and broadcast to students.',
      update_id: ins.insertId
    });
  } catch (err) {
    console.error('Create update error:', err);
    res.status(500).json({ success: false, message: 'Failed publishing government update.' });
  }
});

router.put('/government-updates/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { title, summary, description, category, source_url, official_url, status, date, published_on } = req.body;
    await query(
      `UPDATE government_updates
       SET title = COALESCE(?, title),
           summary = COALESCE(?, summary),
           category = COALESCE(?, category),
           source_url = COALESCE(?, source_url),
           published_on = COALESCE(?, published_on),
           status = COALESCE(?, status)
       WHERE id = ?`,
      [title || null, summary || description || null, category || null, source_url || official_url || null, published_on || date || null, status || null, id]
    );
    res.json({ success: true, message: 'Government update updated.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating government update.' });
  }
});

router.patch('/government-updates/:id/publish', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const newStatus = req.body.is_published ? 'published' : 'archived';
    await query('UPDATE government_updates SET status = ? WHERE id = ?', [newStatus, id]);
    res.json({ success: true, message: `Update marked as ${newStatus}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating status.' });
  }
});

router.delete('/government-updates/:id', async (req, res) => {
  try {
    await query('DELETE FROM government_updates WHERE id = ?', [parseInt(req.params.id, 10)]);
    res.json({ success: true, message: 'Government update deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed deleting government update.' });
  }
});

// ---------------------------------------------------------------------------
// 12. SUBSCRIPTIONS, REPORTS, CSV EXPORTS & AUDIT LOGS
// ---------------------------------------------------------------------------
router.get('/payments', async (req, res) => {
  try {
    const subs = await query(
      `SELECT s.*, u.name as user_name, u.email as user_email, u.role as user_role
       FROM subscriptions s
       JOIN users u ON s.user_id = u.id
       ORDER BY s.created_at DESC`
    );

    const formatted = subs.map((s) => ({
      ...s,
      plan_name: s.plan_code === 'PLUS_299' ? 'Student 12 Months Plan (₹299)' : 'Student 3 Months Plan (₹199)',
      amount_inr: s.plan_code === 'PLUS_299' ? 299 : 199,
      razorpay_order_id: s.provider_purchase_id || `sub_${s.id}`
    }));

    res.json({ success: true, count: formatted.length, payments: formatted });
  } catch (err) {
    console.error('Admin get payments error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching subscriptions.' });
  }
});

router.get('/reports/overview', async (req, res) => {
  try {
    const subjStats = await query(
      `SELECT s.name as subject_name,
              SUM(asr.attempted_count) as attempted,
              SUM(asr.correct_count) as correct
       FROM attempt_subject_results asr
       JOIN subjects s ON asr.subject_id = s.id
       GROUP BY s.name`
    );
    const merged = { Mathematics: { attempted: 0, correct: 0 }, Physics: { attempted: 0, correct: 0 }, Chemistry: { attempted: 0, correct: 0 } };
    subjStats.forEach((r) => {
      const name = normalizeSubjectName(r.subject_name);
      if (!merged[name]) merged[name] = { attempted: 0, correct: 0 };
      merged[name].attempted += Number(r.attempted || 0);
      merged[name].correct += Number(r.correct || 0);
    });

    const subjects = Object.entries(merged).map(([subject_name, val]) => ({
      subject_name,
      attempted: val.attempted,
      correct: val.correct,
      accuracy_percentage: val.attempted > 0 ? Number(((val.correct / val.attempted) * 100).toFixed(1)) : 0
    }));

    res.json({ success: true, subjects });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed loading report overview.' });
  }
});

router.get('/reports/export', async (req, res) => {
  try {
    const type = String(req.query.type || 'students').toLowerCase();
    let csvRows = [];
    let filename = `cetbuddy_${type}_${Date.now()}.csv`;

    if (type === 'students') {
      const rows = await query(
        `SELECT id, name, email, phone, class_year, state, district, state_exam, is_active, created_at
         FROM users WHERE role = 'student' ORDER BY id ASC`
      );
      csvRows.push(['ID', 'Name', 'Email', 'Phone', 'Class/Year', 'State', 'District', 'Target Exam', 'Active', 'Joined'].join(','));
      rows.forEach((r) => {
        csvRows.push([r.id, r.name, r.email, r.phone, r.class_year, r.state, r.district, r.state_exam, r.is_active ? 'Active' : 'Suspended', r.created_at].map(escapeCsv).join(','));
      });
    } else if (type === 'tutors') {
      const rows = await query(
        `SELECT tp.id, u.id as user_id, u.name, u.email, u.phone, tp.qualification, tp.experience_years,
                tp.teaching_mode, tp.state, tp.district, tp.verification_status
         FROM tutor_profiles tp JOIN users u ON tp.user_id = u.id ORDER BY tp.id ASC`
      );
      csvRows.push(['Profile ID', 'User ID', 'Name', 'Email', 'Phone', 'Qualification', 'Experience (Yrs)', 'Mode', 'State', 'District', 'Verification'].join(','));
      rows.forEach((r) => {
        csvRows.push([r.id, r.user_id, r.name, r.email, r.phone, r.qualification, r.experience_years, r.teaching_mode, r.state, r.district, r.verification_status].map(escapeCsv).join(','));
      });
    } else if (type === 'demo_bookings') {
      const rows = await query(
        `SELECT db.id, db.student_id, su.name as student_name, db.tutor_id, tu.name as tutor_name,
                db.subject, db.class_level, db.booking_date, db.start_time, db.end_time,
                db.status, db.demo_result, db.tutor_remarks
         FROM demo_bookings db
         JOIN users su ON db.student_id = su.id
         JOIN users tu ON db.tutor_id = tu.id
         ORDER BY db.id DESC`
      );
      csvRows.push(['Booking ID', 'Student ID', 'Student Name', 'Tutor ID', 'Tutor Name', 'Subject', 'Class', 'Date', 'Start', 'End', 'Status', 'Demo Result', 'Remarks'].join(','));
      rows.forEach((r) => {
        csvRows.push([r.id, r.student_id, r.student_name, r.tutor_id, r.tutor_name, r.subject, r.class_level, r.booking_date, r.start_time, r.end_time, r.status, r.demo_result, r.tutor_remarks].map(escapeCsv).join(','));
      });
    } else {
      const rows = await query(
        `SELECT s.id, u.name, u.email, s.plan_code, s.status, s.provider, s.provider_purchase_id, s.starts_at, s.expires_at
         FROM subscriptions s JOIN users u ON s.user_id = u.id ORDER BY s.id DESC`
      );
      csvRows.push(['Subscription ID', 'User Name', 'Email', 'Plan', 'Status', 'Provider', 'Payment ID', 'Starts', 'Expires'].join(','));
      rows.forEach((r) => {
        csvRows.push([r.id, r.name, r.email, r.plan_code, r.status, r.provider, r.provider_purchase_id, r.starts_at, r.expires_at].map(escapeCsv).join(','));
      });
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvRows.join('\n'));
  } catch (err) {
    console.error('Export report error:', err);
    res.status(500).json({ success: false, message: 'Failed exporting CSV report.' });
  }
});

router.get('/audit-logs', async (req, res) => {
  try {
    const [{ tableCount }] = await query(
      'SELECT COUNT(*) as tableCount FROM information_schema.tables WHERE table_schema = DATABASE()'
    );
    const notifs = await query(
      `SELECT n.id, n.type as action, n.body as details, COALESCE(u.name, 'Broadcast / System') as user_name, n.created_at
       FROM notifications n
       LEFT JOIN users u ON n.user_id = u.id
       ORDER BY n.created_at DESC
       LIMIT 50`
    );

    res.json({
      success: true,
      db_table_count: tableCount,
      logs: notifs
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed fetching audit logs.' });
  }
});

// ---------------------------------------------------------------------------
// 15. Q&A MANAGEMENT (BASIC QUESTIONS & ANSWERS)
// ---------------------------------------------------------------------------
router.get('/qa', async (req, res) => {
  try {
    const { category, subject_id, search } = req.query;
    let sql = `
      SELECT q.*, s.name as subject_name, c.name as chapter_name
      FROM qa_entries q
      LEFT JOIN subjects s ON q.subject_id = s.id
      LEFT JOIN chapters c ON q.chapter_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (category && category !== 'ALL') {
      sql += ' AND q.category = ?';
      params.push(category);
    }
    if (subject_id) {
      sql += ' AND q.subject_id = ?';
      params.push(mapSubjectId(subject_id));
    }
    if (search && String(search).trim()) {
      const term = `%${String(search).trim()}%`;
      sql += ' AND (q.question LIKE ? OR q.answer LIKE ? OR q.topic LIKE ?)';
      params.push(term, term, term);
    }

    sql += ' ORDER BY q.display_order ASC, q.created_at DESC, q.id DESC';
    const entries = await query(sql, params);

    res.json({ success: true, count: entries.length, entries });
  } catch (err) {
    console.error('Admin get QA entries error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching QA entries.' });
  }
});

router.post('/qa', async (req, res) => {
  try {
    const {
      category,
      subject_id = null,
      chapter_id = null,
      topic = '',
      question,
      answer,
      image_url = null,
      display_order = 0,
      is_published = 1
    } = req.body;

    if (!category || !String(category).trim()) {
      return res.status(400).json({ success: false, message: 'Category is required.' });
    }
    if (!question || !String(question).trim()) {
      return res.status(400).json({ success: false, message: 'Question text is required.' });
    }
    if (!answer || !String(answer).trim()) {
      return res.status(400).json({ success: false, message: 'Answer text is required.' });
    }

    const ins = await query(
      `INSERT INTO qa_entries (
        category, subject_id, chapter_id, topic, question, answer, image_url, display_order, is_published, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        String(category).trim(),
        subject_id ? mapSubjectId(subject_id) : null,
        chapter_id ? parseInt(chapter_id, 10) : null,
        topic ? String(topic).trim() : null,
        String(question).trim(),
        String(answer).trim(),
        image_url || null,
        parseInt(display_order, 10) || 0,
        is_published ? 1 : 0
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Q&A entry created successfully.',
      id: ins.insertId
    });
  } catch (err) {
    console.error('Admin create QA entry error:', err);
    res.status(500).json({ success: false, message: 'Failed creating Q&A entry.' });
  }
});

router.put('/qa/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const {
      category,
      subject_id,
      chapter_id,
      topic,
      question,
      answer,
      image_url,
      display_order,
      is_published
    } = req.body;

    await query(
      `UPDATE qa_entries
       SET category = COALESCE(?, category),
           subject_id = COALESCE(?, subject_id),
           chapter_id = COALESCE(?, chapter_id),
           topic = COALESCE(?, topic),
           question = COALESCE(?, question),
           answer = COALESCE(?, answer),
           image_url = COALESCE(?, image_url),
           display_order = COALESCE(?, display_order),
           is_published = COALESCE(?, is_published)
       WHERE id = ?`,
      [
        category ? String(category).trim() : null,
        subject_id !== undefined ? (subject_id ? mapSubjectId(subject_id) : null) : null,
        chapter_id !== undefined ? (chapter_id ? parseInt(chapter_id, 10) : null) : null,
        topic !== undefined ? (topic ? String(topic).trim() : '') : null,
        question ? String(question).trim() : null,
        answer ? String(answer).trim() : null,
        image_url !== undefined ? image_url : null,
        display_order !== undefined ? parseInt(display_order, 10) : null,
        is_published !== undefined ? (is_published ? 1 : 0) : null,
        id
      ]
    );

    res.json({ success: true, message: 'Q&A entry updated.' });
  } catch (err) {
    console.error('Admin update QA entry error:', err);
    res.status(500).json({ success: false, message: 'Failed updating Q&A entry.' });
  }
});

router.patch('/qa/:id/publish', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { is_published } = req.body;
    await query('UPDATE qa_entries SET is_published = ? WHERE id = ?', [is_published ? 1 : 0, id]);
    res.json({ success: true, message: `Q&A entry ${is_published ? 'published' : 'unpublished'}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed toggling publish status.' });
  }
});

router.delete('/qa/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await query('DELETE FROM qa_bookmarks WHERE qa_id = ?', [id]);
    await query('DELETE FROM qa_entries WHERE id = ?', [id]);
    res.json({ success: true, message: 'Q&A entry deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed deleting Q&A entry.' });
  }
});

// ---------------------------------------------------------------------------
// 19. REFERRALS & OFFERS MANAGEMENT (REQUIREMENT #5)
// ---------------------------------------------------------------------------
router.get('/referrals', async (req, res) => {
  try {
    const offers = await query('SELECT * FROM referral_offers ORDER BY created_at DESC');
    const redemptions = await query(`
      SELECT rr.*, u.name as user_name, u.email as user_email
      FROM referral_redemptions rr
      LEFT JOIN users u ON rr.user_id = u.id
      ORDER BY rr.redeemed_at DESC
      LIMIT 100
    `);
    const [summary] = await query(`
      SELECT COUNT(*) as total_offers,
             SUM(total_redeemed) as total_redemptions,
             COALESCE(SUM(total_discount_given), 0) as total_discounts_inr
      FROM referral_offers
    `);

    res.json({
      success: true,
      summary: {
        total_offers: summary?.total_offers || 0,
        total_redemptions: summary?.total_redemptions || 0,
        total_discounts_inr: parseFloat(summary?.total_discounts_inr || 0)
      },
      offers,
      recent_redemptions: redemptions
    });
  } catch (err) {
    console.error('Admin get referrals error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching referral offers.' });
  }
});

router.post('/referrals', async (req, res) => {
  try {
    const {
      name,
      code,
      discount_type = 'PERCENTAGE',
      discount_value,
      applicable_account_type = 'BOTH',
      applicable_plan_id,
      min_payment_inr = 0,
      max_redemptions = 1000,
      max_per_user = 1,
      starts_at,
      expires_at
    } = req.body;

    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode || !name || discount_value === undefined) {
      return res.status(400).json({ success: false, message: 'Name, unique code, and discount value are required.' });
    }

    const existing = await query('SELECT id FROM referral_offers WHERE UPPER(code) = ? LIMIT 1', [cleanCode]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: `Promo code "${cleanCode}" already exists.` });
    }

    const ins = await query(
      `INSERT INTO referral_offers (
        name, code, discount_type, discount_value, applicable_account_type,
        applicable_plan_id, min_payment_inr, max_redemptions, max_per_user,
        starts_at, expires_at, is_active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
      [
        String(name).trim(),
        cleanCode,
        ['PERCENTAGE', 'FIXED'].includes(String(discount_type).toUpperCase()) ? String(discount_type).toUpperCase() : 'PERCENTAGE',
        parseFloat(discount_value) || 0,
        ['STUDENT', 'TUTOR', 'BOTH'].includes(String(applicable_account_type).toUpperCase()) ? String(applicable_account_type).toUpperCase() : 'BOTH',
        applicable_plan_id || null,
        parseFloat(min_payment_inr) || 0,
        parseInt(max_redemptions, 10) || 1000,
        parseInt(max_per_user, 10) || 1,
        starts_at ? new Date(starts_at) : new Date(),
        expires_at ? new Date(expires_at) : null
      ]
    );

    res.status(201).json({
      success: true,
      message: `Referral offer "${cleanCode}" created successfully!`,
      offer_id: ins.insertId
    });
  } catch (err) {
    console.error('Admin create referral error:', err);
    res.status(500).json({ success: false, message: 'Failed creating referral offer.' });
  }
});

router.patch('/referrals/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { name, discount_value, is_active, max_redemptions, expires_at } = req.body;

    await query(
      `UPDATE referral_offers
       SET name = COALESCE(?, name),
           discount_value = COALESCE(?, discount_value),
           is_active = COALESCE(?, is_active),
           max_redemptions = COALESCE(?, max_redemptions),
           expires_at = COALESCE(?, expires_at),
           updated_at = NOW()
       WHERE id = ?`,
      [
        name ? String(name).trim() : null,
        discount_value !== undefined ? parseFloat(discount_value) : null,
        is_active !== undefined ? (is_active ? 1 : 0) : null,
        max_redemptions !== undefined ? parseInt(max_redemptions, 10) : null,
        expires_at ? new Date(expires_at) : null,
        id
      ]
    );

    res.json({ success: true, message: 'Referral offer updated successfully.' });
  } catch (err) {
    console.error('Admin update referral error:', err);
    res.status(500).json({ success: false, message: 'Failed updating referral offer.' });
  }
});

router.delete('/referrals/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await query('DELETE FROM referral_offers WHERE id = ?', [id]);
    res.json({ success: true, message: 'Referral offer deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed deleting referral offer.' });
  }
});

// ---------------------------------------------------------------------------
// 20. SUBSCRIPTION PLANS MANAGEMENT (STUDENT & TUTOR SEPARATION)
// ---------------------------------------------------------------------------
router.get('/subscriptions/plans', async (req, res) => {
  try {
    const plans = await query('SELECT * FROM subscription_plans ORDER BY account_type ASC, price_inr ASC');
    const formatted = plans.map(p => ({
      ...p,
      features: typeof p.features === 'string' ? JSON.parse(p.features) : (p.features || [])
    }));
    res.json({ success: true, count: formatted.length, plans: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed fetching plans.' });
  }
});

router.post('/subscriptions/plans', async (req, res) => {
  try {
    const { id, name, account_type, price_inr, duration_months, description, features, badge } = req.body;
    if (!id || !name || !account_type || price_inr === undefined || !duration_months) {
      return res.status(400).json({ success: false, message: 'Plan ID, name, account type, price, and duration are required.' });
    }

    await query(
      `INSERT INTO subscription_plans (id, name, account_type, price_inr, duration_months, description, features, badge, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        String(id).trim().toUpperCase(),
        String(name).trim(),
        String(account_type).toLowerCase() === 'tutor' ? 'tutor' : 'student',
        parseFloat(price_inr),
        parseInt(duration_months, 10),
        String(description || '').trim(),
        JSON.stringify(Array.isArray(features) ? features : []),
        badge ? String(badge).trim() : null
      ]
    );

    res.status(201).json({ success: true, message: 'Subscription plan created.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed creating subscription plan.' });
  }
});

router.patch('/subscriptions/plans/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, price_inr, duration_months, description, features, badge, is_active } = req.body;

    await query(
      `UPDATE subscription_plans
       SET name = COALESCE(?, name),
           price_inr = COALESCE(?, price_inr),
           duration_months = COALESCE(?, duration_months),
           description = COALESCE(?, description),
           features = COALESCE(?, features),
           badge = COALESCE(?, badge),
           is_active = COALESCE(?, is_active),
           updated_at = NOW()
       WHERE id = ?`,
      [
        name ? String(name).trim() : null,
        price_inr !== undefined ? parseFloat(price_inr) : null,
        duration_months !== undefined ? parseInt(duration_months, 10) : null,
        description !== undefined ? String(description).trim() : null,
        features !== undefined ? JSON.stringify(Array.isArray(features) ? features : []) : null,
        badge !== undefined ? String(badge).trim() : null,
        is_active !== undefined ? (is_active ? 1 : 0) : null,
        id
      ]
    );

    res.json({ success: true, message: 'Plan updated successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating plan.' });
  }
});

// ---------------------------------------------------------------------------
// 21. FEATURE ACCESS RULES CONFIGURATION
// ---------------------------------------------------------------------------
router.get('/features/access-rules', async (req, res) => {
  try {
    const rules = await query('SELECT * FROM feature_access_rules ORDER BY account_type ASC, id ASC');
    res.json({ success: true, count: rules.length, rules });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed fetching feature rules.' });
  }
});

router.patch('/features/access-rules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { is_premium } = req.body;
    await query('UPDATE feature_access_rules SET is_premium = ? WHERE id = ?', [is_premium ? 1 : 0, id]);
    res.json({ success: true, message: `Feature rule "${id}" set to ${is_premium ? 'PREMIUM' : 'FREE'}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating feature rule.' });
  }
});

// ---------------------------------------------------------------------------
// 22. ANNOUNCEMENTS & PUSH NOTIFICATIONS
// ---------------------------------------------------------------------------
router.get('/announcements', async (req, res) => {
  try {
    const list = await query(
      `SELECT a.*, u.name as created_by_name
       FROM admin_announcements a
       LEFT JOIN users u ON a.created_by = u.id
       ORDER BY a.created_at DESC
       LIMIT 50`
    );
    res.json({ success: true, count: list.length, announcements: list });
  } catch (err) {
    console.error('Admin get announcements error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching announcements.' });
  }
});

router.post('/announcements', async (req, res) => {
  try {
    const { title, message, target_audience = 'ALL', category = 'GENERAL' } = req.body;
    if (!title || !String(title).trim() || !message || !String(message).trim()) {
      return res.status(400).json({ success: false, message: 'Title and message are required.' });
    }

    const result = await broadcastAnnouncement(req.user.id, {
      title: String(title).trim(),
      message: String(message).trim(),
      target_audience,
      category
    });

    res.status(201).json({
      success: true,
      message: `Announcement broadcast successfully to ${result.target_users_count} users (${result.push_sent_count} push alerts dispatched).`,
      result
    });
  } catch (err) {
    console.error('Admin broadcast announcement error:', err);
    res.status(500).json({ success: false, message: 'Failed broadcasting announcement.' });
  }
});

// Trigger automated daily reminders (Practice / Streak)
router.post('/notifications/trigger-reminders', async (req, res) => {
  try {
    const { type = 'all' } = req.body;
    let practiceRes = null;
    let streakRes = null;

    if (type === 'practice' || type === 'all') {
      practiceRes = await sendDailyPracticeReminders();
    }
    if (type === 'streak' || type === 'all') {
      streakRes = await sendStreakReminders();
    }

    res.json({
      success: true,
      message: 'Automated reminders triggered successfully.',
      practice_reminders: practiceRes,
      streak_reminders: streakRes
    });
  } catch (err) {
    console.error('Trigger reminders error:', err);
    res.status(500).json({ success: false, message: 'Failed triggering reminders.' });
  }
});

module.exports = router;
