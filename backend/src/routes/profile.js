const express = require('express');
const router = express.Router();
const { query } = require('../db/db');
const { authenticateToken } = require('../middleware/auth');
const { getStudentPerformanceOverview, normalizeSubjectName } = require('../services/performanceService');

// 1. GET STUDENT PROFILE WITH ACTIVE SUBSCRIPTION
router.get('/student', authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    const [sub] = await query(
      'SELECT * FROM subscriptions WHERE user_id = ? AND status = "active" ORDER BY expires_at DESC LIMIT 1',
      [user.id]
    );

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        full_name: user.name,
        name: user.name,
        role: user.role,
        phone: user.phone || null,
        class_year: user.class_year || null,
        state: user.state || null,
        district: user.district || null,
        state_exam: user.state_exam,
        avatar_url: user.avatar_url || null,
        created_at: user.created_at,
        active_subscription: sub ? {
          id: sub.id,
          plan_code: sub.plan_code,
          name: sub.plan_code === 'PREMIUM_199' ? '3 Months Plan (₹199)' : '12 Months Plan (₹299)',
          expires_at: sub.expires_at,
          status: sub.status
        } : null
      }
    });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching profile.' });
  }
});

// 2. DETAILED PERFORMANCE ANALYTICS (REAL MYSQL SUBJECT & CHAPTER BREAKDOWN)
router.get('/analytics', authenticateToken, async (req, res) => {
  try {
    const analytics = await getStudentPerformanceOverview(req.user.id);
    res.json({ success: true, analytics });
  } catch (err) {
    console.error('Get analytics error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching performance analytics.' });
  }
});

// 3. SAVED QUESTIONS & FORMULAS (BOOKMARKS)
router.get('/saved-questions', authenticateToken, async (req, res) => {
  try {
    const questions = await query(
      `SELECT q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
              q.correct_option, q.explanation, s.name as subject_name, c.name as chapter_name
       FROM bookmarks b
       JOIN questions q ON b.question_id = q.id
       LEFT JOIN subjects s ON q.subject_id = s.id
       LEFT JOIN chapters c ON q.chapter_id = c.id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`,
      [req.user.id]
    );

    const savedFormulas = await query(
      `SELECT f.id, f.title, f.formula_latex, f.explanation, s.name as subject_name, c.name as chapter_name
       FROM formula_bookmarks fb
       JOIN formulas f ON fb.formula_id = f.id
       LEFT JOIN subjects s ON f.subject_id = s.id
       LEFT JOIN chapters c ON f.chapter_id = c.id
       WHERE fb.user_id = ?
       ORDER BY fb.created_at DESC`,
      [req.user.id]
    );

    res.json({
      success: true,
      count: questions.length,
      questions: questions.map((q) => ({ ...q, subject_name: normalizeSubjectName(q.subject_name) })),
      formulas: savedFormulas.map((f) => ({ ...f, subject_name: normalizeSubjectName(f.subject_name) }))
    });
  } catch (err) {
    console.error('Get saved questions error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching saved questions.' });
  }
});

// 4. WRONG QUESTIONS (REVISION FROM MOCK TESTS + INSTITUTE EXAMS)
router.get('/wrong-questions', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const wrongMock = await query(
      `SELECT DISTINCT q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
              q.correct_option, q.explanation, mta.selected_option as your_answer,
              s.name as subject_name, c.name as chapter_name
       FROM mock_test_attempt_answers mta
       JOIN mock_test_attempts a ON mta.attempt_id = a.id
       JOIN questions q ON mta.question_id = q.id
       LEFT JOIN subjects s ON q.subject_id = s.id
       LEFT JOIN chapters c ON q.chapter_id = c.id
       WHERE a.user_id = ? AND mta.selected_option IS NOT NULL AND mta.selected_option != q.correct_option
       LIMIT 40`,
      [userId]
    );

    const wrongExam = await query(
      `SELECT DISTINCT q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
              q.correct_option, q.explanation, ea.selected_option as your_answer,
              s.name as subject_name, c.name as chapter_name
       FROM exam_answers ea
       JOIN exam_participants ep ON ea.participant_id = ep.id
       JOIN questions q ON ea.question_id = q.id
       LEFT JOIN subjects s ON q.subject_id = s.id
       LEFT JOIN chapters c ON q.chapter_id = c.id
       WHERE ep.student_id = ? AND ea.selected_option IS NOT NULL AND ea.selected_option != q.correct_option
       LIMIT 20`,
      [userId]
    );

    const mergedMap = new Map();
    [...wrongMock, ...wrongExam].forEach((q) => {
      if (!mergedMap.has(q.id)) {
        mergedMap.set(q.id, { ...q, subject_name: normalizeSubjectName(q.subject_name) });
      }
    });
    const questions = Array.from(mergedMap.values());

    res.json({ success: true, count: questions.length, questions });
  } catch (err) {
    console.error('Get wrong questions error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching wrong questions.' });
  }
});

// 5. UNATTEMPTED QUESTIONS
router.get('/unattempted-questions', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const unattemptedQs = await query(
      `SELECT DISTINCT q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
              q.correct_option, q.explanation, s.name as subject_name, c.name as chapter_name
       FROM mock_test_attempt_answers mta
       JOIN mock_test_attempts a ON mta.attempt_id = a.id
       JOIN questions q ON mta.question_id = q.id
       LEFT JOIN subjects s ON q.subject_id = s.id
       LEFT JOIN chapters c ON q.chapter_id = c.id
       WHERE a.user_id = ? AND mta.selected_option IS NULL
       LIMIT 40`,
      [userId]
    );

    res.json({
      success: true,
      count: unattemptedQs.length,
      questions: unattemptedQs.map((q) => ({ ...q, subject_name: normalizeSubjectName(q.subject_name) }))
    });
  } catch (err) {
    console.error('Get unattempted questions error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching unattempted questions.' });
  }
});

module.exports = router;
