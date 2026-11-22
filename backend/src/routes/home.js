const express = require('express');
const router = express.Router();
const { query } = require('../db/db');
const { authenticateToken, optionalAuth } = require('../middleware/auth');
const { getStudentPerformanceOverview, normalizeSubjectName } = require('../services/performanceService');
const { recordDailyLoginStreak, getStudentStreakSummary } = require('../services/streakService');
const {
  registerPushToken,
  deactivatePushToken,
  getUserPreferences,
  updateUserPreferences
} = require('../services/notificationService');

function resolveSubjectIdFilter(subjectIdParam) {
  if (!subjectIdParam) return null;
  const s = String(subjectIdParam).trim().toLowerCase();
  if (s === 'sub_math' || s === 'math' || s === 'mathematics') return 1;
  if (s === 'sub_phy' || s === 'phy' || s === 'physics') return 2;
  if (s === 'sub_chem' || s === 'chem' || s === 'chemistry') return 3;
  const parsed = parseInt(s, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function getBaseUrl(req) {
  const host = req.get('host') || 'localhost:5000';
  const protocol = req.protocol || 'http';
  return `${protocol}://${host}`;
}

function formatPaperRow(p, baseUrl) {
  const resolveUrl = (url) => {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    return `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
  };
  return {
    id: p.id,
    paper_id: p.paper_code,
    paper_code: p.paper_code,
    state: p.state,
    state_label: p.state === 'AP' ? 'Andhra Pradesh' : 'Telangana',
    year: p.year,
    exam_name: p.exam_name,
    stream: p.stream,
    exam_type: p.exam_type || p.stream || 'Engineering (MPC)',
    subject: p.subject || 'Engineering (MPC)',
    description: p.description || '',
    exam_date: p.exam_date,
    shift: p.shift,
    session: p.session,
    medium: p.medium,
    page_count: p.page_count,
    file_size_mb: p.file_size_mb,
    total_questions: 160,
    pdf_url: resolveUrl(p.pdf_url),
    download_url: `${baseUrl}/api/papers/download/${encodeURIComponent(p.paper_code)}`,
    answer_key_url: p.answer_key_url ? resolveUrl(p.answer_key_url) : null,
    watermarked_url: p.watermarked_pdf_url ? resolveUrl(p.watermarked_pdf_url) : resolveUrl(p.pdf_url),
    mock_test_id: p.mock_test_id || null,
    is_published: Boolean(p.is_published)
  };
}

// 1. EAPCET 2027 STUDENT HOMEPAGE DASHBOARD (100% Real DB Data)
router.get('/dashboard', optionalAuth, async (req, res) => {
  try {
    const baseUrl = getBaseUrl(req);
    const userId = req.user?.id || null;

    // EAPCET 2027 countdown (May 15, 2027 target)
    const targetDate = new Date('2027-05-15T09:00:00+05:30');
    const diffMs = targetDate.getTime() - Date.now();
    const daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

    // Continue learning (in-progress test attempt or latest completed attempt)
    let continueLearning = null;
    if (userId) {
      const inProg = await query(
        `SELECT a.id as attempt_id, a.mock_test_id as test_id, a.started_at, a.deadline_at,
                a.current_question_index, t.title, t.category, t.duration_minutes,
                (SELECT COUNT(*) FROM mock_test_questions WHERE mock_test_id = t.id) AS total_questions
         FROM mock_test_attempts a
         JOIN mock_tests t ON a.mock_test_id = t.id
         WHERE a.user_id = ? AND a.status = 'in_progress' AND a.deadline_at > NOW()
         ORDER BY a.started_at DESC LIMIT 1`,
        [userId]
      );
      if (inProg.length > 0) {
        continueLearning = { type: 'RESUME_TEST', ...inProg[0] };
      } else {
        const recentRes = await query(
          `SELECT r.id as result_id, r.source_type, r.source_id, r.score, r.total_questions, r.accuracy_percentage, r.created_at,
                  COALESCE(mt.title, ie.title) as title
           FROM results r
           LEFT JOIN mock_tests mt ON r.source_type != 'institute_exam' AND r.source_id = mt.id
           LEFT JOIN institute_exams ie ON r.source_type = 'institute_exam' AND r.source_id = ie.id
           WHERE r.user_id = ?
           ORDER BY r.created_at DESC LIMIT 1`,
          [userId]
        );
        if (recentRes.length > 0) {
          continueLearning = { type: 'LAST_RESULT', ...recentRes[0] };
        }
      }
    }

    // Daily streak calculation (Asia/Kolkata timezone safe)
    let streakData = null;
    if (userId) {
      try {
        streakData = await recordDailyLoginStreak(userId);
      } catch (streakErr) {
        console.warn('Dashboard streak update error:', streakErr);
      }
    }

    // Daily Practice Tests, Mock Tests, Quizzes, Practice Tests counts & highlights
    const dailyTests = await query(
      `SELECT t.*, (SELECT COUNT(*) FROM mock_test_questions WHERE mock_test_id = t.id) AS total_questions
       FROM mock_tests t WHERE t.is_published = 1 AND t.category = 'DAILY'
       ORDER BY t.created_at DESC LIMIT 3`
    );

    const mockTests = await query(
      `SELECT t.*, (SELECT COUNT(*) FROM mock_test_questions WHERE mock_test_id = t.id) AS total_questions
       FROM mock_tests t WHERE t.is_published = 1 AND t.category = 'MOCK'
       ORDER BY t.created_at DESC LIMIT 3`
    );

    const [paperStats] = await query('SELECT COUNT(*) AS count FROM previous_papers WHERE is_published = 1');
    const [formulaStats] = await query('SELECT COUNT(*) AS count FROM formulas WHERE is_published = 1');
    const [materialStats] = await query('SELECT COUNT(*) AS count FROM study_materials WHERE is_published = 1');
    const [updateStats] = await query("SELECT COUNT(*) AS count FROM government_updates WHERE status = 'published'");
    const [tutorStats] = await query("SELECT COUNT(*) AS count FROM tutor_profiles tp JOIN users u ON tp.user_id = u.id WHERE tp.verification_status = 'approved' AND u.is_active = 1");

    const latestPapers = await query(
      'SELECT * FROM previous_papers WHERE is_published = 1 ORDER BY year DESC, id DESC LIMIT 3'
    );

    const chapters = await query(
      `SELECT c.id, c.subject_id, c.name, s.name as subject_name,
              (SELECT COUNT(*) FROM questions q WHERE q.chapter_id = c.id AND q.is_published = 1) AS question_count
       FROM chapters c
       JOIN subjects s ON c.subject_id = s.id
       HAVING question_count > 0
       ORDER BY c.subject_id ASC, c.sort_order ASC
       LIMIT 9`
    );

    const featuredTutors = await query(
      `SELECT tp.id, tp.user_id, u.name as full_name, tp.qualification, tp.experience_years,
              tp.subjects, tp.teaching_mode, tp.state, tp.district, tp.profile_photo_url, tp.photo_url
       FROM tutor_profiles tp
       JOIN users u ON tp.user_id = u.id
       WHERE tp.verification_status = 'approved' AND u.is_active = 1
       ORDER BY tp.experience_years DESC
       LIMIT 3`
    );

    const upcomingExams = await query(
      `SELECT e.id, e.title, e.join_code, e.starts_at, e.duration_minutes, e.status,
              i.name as institute_name,
              (SELECT COUNT(*) FROM exam_questions WHERE exam_id = e.id) AS total_questions
       FROM institute_exams e
       LEFT JOIN institutes i ON e.institute_id = i.id
       WHERE e.status IN ('scheduled', 'live')
       ORDER BY e.starts_at ASC
       LIMIT 5`
    );

    const updates = await query(
      `SELECT * FROM government_updates
       WHERE status = 'published'
       ORDER BY published_on DESC, created_at DESC
       LIMIT 3`
    );

    // Performance & subject-wise progress for logged-in student
    let performance = null;
    let unreadNotifications = 0;
    let recentNotifications = [];
    if (userId) {
      performance = await getStudentPerformanceOverview(userId);
      const [unreadRow] = await query(
        'SELECT COUNT(*) AS cnt FROM notifications WHERE (user_id = ? OR user_id IS NULL) AND is_read = 0 AND read_at IS NULL',
        [userId]
      );
      unreadNotifications = unreadRow?.cnt || 0;
      recentNotifications = await query(
        'SELECT * FROM notifications WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC LIMIT 5',
        [userId]
      );
    }

    res.json({
      success: true,
      countdown: {
        exam_name: 'EAPCET 2027',
        target_date: '2027-05-15',
        days_remaining: daysRemaining
      },
      continue_learning: continueLearning,
      daily_practice_tests: dailyTests,
      mock_tests: mockTests,
      counts: {
        previous_papers: paperStats?.count || 0,
        formulas: formulaStats?.count || 0,
        study_materials: materialStats?.count || 0,
        government_updates: updateStats?.count || 0,
        approved_tutors: tutorStats?.count || 0,
        mock_tests: mockTests.length,
        daily_tests: dailyTests.length
      },
      latest_papers: latestPapers.map((p) => formatPaperRow(p, baseUrl)),
      chapter_practice: chapters.map((ch) => ({
        ...ch,
        subject_name: normalizeSubjectName(ch.subject_name)
      })),
      featured_tutors: featuredTutors.map((t) => {
        let subList = t.subjects;
        if (typeof subList === 'string') {
          try { subList = JSON.parse(subList); } catch (e) { subList = [subList]; }
        }
        return {
          ...t,
          photo_url: t.profile_photo_url || t.photo_url || null,
          subjects: Array.isArray(subList) ? subList.join(', ') : String(subList || '')
        };
      }),
      upcoming_institute_exams: upcomingExams,
      government_updates: updates,
      subject_progress: performance?.subject_performance || [],
      strongest_subject: performance?.strongest_subject || null,
      weakest_subject: performance?.weakest_subject || null,
      recommended_chapters: performance?.recommended_chapters || [],
      notifications: {
        unread_count: unreadNotifications,
        items: recentNotifications
      },
      streak: streakData
    });
  } catch (err) {
    console.error('Home dashboard error:', err);
    res.status(500).json({ success: false, message: 'Failed loading homepage dashboard.' });
  }
});

// 2. SUBJECTS
router.get('/subjects', async (req, res) => {
  try {
    const subjects = await query('SELECT * FROM subjects ORDER BY sort_order ASC, id ASC');
    res.json({ success: true, count: subjects.length, subjects });
  } catch (err) {
    console.error('Fetch subjects error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching subjects.' });
  }
});

// 3. CHAPTERS
router.get('/chapters', async (req, res) => {
  try {
    const { subject_id } = req.query;
    const resolvedSubjId = resolveSubjectIdFilter(subject_id);
    let sql = `
      SELECT c.*, s.name as subject_name,
             (SELECT COUNT(*) FROM questions q WHERE q.chapter_id = c.id AND q.is_published = 1) AS question_count
      FROM chapters c
      JOIN subjects s ON c.subject_id = s.id
    `;
    const params = [];
    if (resolvedSubjId) {
      sql += ' WHERE c.subject_id = ?';
      params.push(resolvedSubjId);
    }
    sql += ' ORDER BY c.subject_id ASC, c.sort_order ASC, c.id ASC';
    const chapters = await query(sql, params);
    res.json({ success: true, count: chapters.length, chapters });
  } catch (err) {
    console.error('Fetch chapters error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching chapters.' });
  }
});

// 4. PREVIOUS QUESTION PAPERS (DB-Backed, Only Published)
router.get('/previous-papers', async (req, res) => {
  try {
    const { state, year, shift, session, search } = req.query;
    let sql = 'SELECT * FROM previous_papers WHERE is_published = 1';
    const params = [];

    if (state) {
      const s = String(state).toUpperCase();
      if (s === 'AP') {
        sql += " AND state = 'AP'";
      } else if (s === 'TG' || s === 'TS') {
        sql += " AND (state = 'TG' OR state = 'TS')";
      }
    }
    if (year) {
      sql += ' AND year = ?';
      params.push(parseInt(year, 10));
    }
    if (shift && shift !== 'All') {
      sql += ' AND shift = ?';
      params.push(shift);
    }
    if (session && session !== 'All') {
      sql += ' AND LOWER(session) = ?';
      params.push(String(session).toLowerCase());
    }
    if (search) {
      sql += ' AND (exam_name LIKE ? OR exam_date LIKE ? OR shift LIKE ? OR paper_code LIKE ?)';
      const pat = `%${search}%`;
      params.push(pat, pat, pat, pat);
    }

    sql += ' ORDER BY year DESC, shift ASC, id DESC';
    const rows = await query(sql, params);
    const baseUrl = getBaseUrl(req);
    const papers = rows.map((p) => formatPaperRow(p, baseUrl));

    res.json({ success: true, count: papers.length, total: papers.length, papers });
  } catch (err) {
    console.error('Fetch papers error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching previous papers.' });
  }
});

// Dynamic Filter Options for Previous Papers from MySQL
router.get('/previous-papers/filters', async (req, res) => {
  try {
    const rows = await query('SELECT state, year FROM previous_papers WHERE is_published = 1');
    const apTotal = rows.filter((p) => p.state === 'AP').length;
    const tgTotal = rows.filter((p) => p.state === 'TG').length;

    const states = [
      { code: 'AP', name: 'Andhra Pradesh (AP EAPCET)', total_papers: apTotal },
      { code: 'TG', name: 'Telangana (TG EAPCET / TS EAMCET)', total_papers: tgTotal }
    ];

    const yearSet = new Set(rows.map((p) => p.year));
    const years = Array.from(yearSet)
      .sort((a, b) => b - a)
      .map((y) => ({
        year: y,
        label: `${y}`,
        ap_papers: rows.filter((p) => p.year === y && p.state === 'AP').length,
        tg_papers: rows.filter((p) => p.year === y && p.state === 'TG').length,
        total: rows.filter((p) => p.year === y).length
      }));

    res.json({
      success: true,
      filters: {
        states,
        years,
        exams: [{ code: 'MPC', name: 'Engineering (MPC)', description: 'Mathematics, Physics, Chemistry' }],
        subjects: [
          { code: 'ALL', name: 'All Subjects (Complete Combined Paper)', questions: 160 },
          { code: 'MATH', name: 'Mathematics', questions: 80 },
          { code: 'PHY', name: 'Physics', questions: 40 },
          { code: 'CHEM', name: 'Chemistry', questions: 40 }
        ]
      }
    });
  } catch (err) {
    console.error('Fetch filters error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching filters.' });
  }
});

// 5. FORMULA BANK (DB-Backed, Only Published)
router.get('/formulas', optionalAuth, async (req, res) => {
  try {
    const { subject_id, chapter_id, state_exam, state, search } = req.query;
    const resolvedSubjId = resolveSubjectIdFilter(subject_id);

    let sql = `
      SELECT f.*, s.name as subject_name, c.name as chapter_name
      FROM formulas f
      JOIN subjects s ON f.subject_id = s.id
      LEFT JOIN chapters c ON f.chapter_id = c.id
      WHERE f.is_published = 1
    `;
    const params = [];

    if (resolvedSubjId) {
      sql += ' AND f.subject_id = ?';
      params.push(resolvedSubjId);
    }
    if (chapter_id && chapter_id !== 'all') {
      sql += ' AND f.chapter_id = ?';
      params.push(parseInt(chapter_id, 10));
    }
    const stateFilter = state_exam || state;
    if (stateFilter && stateFilter !== 'ALL' && stateFilter !== 'BOTH') {
      const dbExam = stateFilter === 'AP' || stateFilter === 'AP_EAPCET' ? 'AP_EAPCET' : 'TS_EAPCET';
      sql += ' AND (f.state_exam = ? OR f.state_exam = "BOTH")';
      params.push(dbExam);
    }
    if (search) {
      sql += ' AND (f.title LIKE ? OR f.description LIKE ? OR f.explanation LIKE ? OR c.name LIKE ?)';
      const pat = `%${search}%`;
      params.push(pat, pat, pat, pat);
    }

    sql += ' ORDER BY f.subject_id ASC, f.id DESC';
    const formulas = await query(sql, params);

    let bookmarkedSet = new Set();
    if (req.user?.id) {
      const fb = await query('SELECT formula_id FROM formula_bookmarks WHERE user_id = ?', [req.user.id]);
      bookmarkedSet = new Set(fb.map((r) => r.formula_id));
    }

    const baseUrl = getBaseUrl(req);
    const formatted = formulas.map((f) => ({
      ...f,
      subject_name: normalizeSubjectName(f.subject_name),
      description: f.description || f.explanation || '',
      pdf_url: f.pdf_url && !f.pdf_url.startsWith('http')
        ? `${baseUrl}${f.pdf_url.startsWith('/') ? '' : '/'}${f.pdf_url}`
        : f.pdf_url,
      file_url: f.pdf_url && !f.pdf_url.startsWith('http')
        ? `${baseUrl}${f.pdf_url.startsWith('/') ? '' : '/'}${f.pdf_url}`
        : (f.pdf_url || f.image_url),
      is_bookmarked: bookmarkedSet.has(f.id)
    }));

    res.json({ success: true, count: formatted.length, formulas: formatted });
  } catch (err) {
    console.error('Fetch formulas error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching formulas.' });
  }
});

// Increment formula download count
router.post('/formulas/:id/download', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await query('UPDATE formulas SET download_count = download_count + 1 WHERE id = ?', [id]);
    res.json({ success: true });
  } catch {
    res.json({ success: true });
  }
});

// 6. STUDY MATERIALS (DB-Backed, Only Published, State & Inter-Year Aware)
router.get('/study-materials', async (req, res) => {
  try {
    const { subject_id, chapter_id, search, state, inter_year, category, material_category } = req.query;
    const resolvedSubjId = resolveSubjectIdFilter(subject_id);

    let sql = `
      SELECT sm.*, s.name as subject_name, c.name as chapter_name
      FROM study_materials sm
      LEFT JOIN subjects s ON sm.subject_id = s.id
      LEFT JOIN chapters c ON sm.chapter_id = c.id
      WHERE sm.is_published = 1
    `;
    const params = [];

    if (state && state.toUpperCase() !== 'ALL') {
      const s = state.toUpperCase();
      if (s === 'AP') {
        sql += " AND (sm.state_exam IN ('AP_EAPCET', 'AP', 'BOTH') OR sm.state_exam IS NULL)";
      } else if (s === 'TS' || s === 'TG') {
        sql += " AND (sm.state_exam IN ('TS_EAPCET', 'TS', 'TG', 'BOTH') OR sm.state_exam IS NULL)";
      }
    }

    if (inter_year && inter_year.toUpperCase() !== 'ALL') {
      const iy = inter_year.toUpperCase();
      if (iy === 'FIRST_YEAR' || iy === '1' || iy === 'INTER_1ST_YEAR') {
        sql += " AND (sm.inter_year IN ('FIRST_YEAR', 'BOTH') OR sm.inter_year IS NULL)";
      } else if (iy === 'SECOND_YEAR' || iy === '2' || iy === 'INTER_2ND_YEAR') {
        sql += " AND (sm.inter_year IN ('SECOND_YEAR', 'BOTH') OR sm.inter_year IS NULL)";
      }
    }

    const catFilter = category || material_category;
    if (catFilter && catFilter.toUpperCase() !== 'ALL') {
      sql += ' AND (LOWER(sm.material_category) = ? OR LOWER(sm.material_type) = ?)';
      params.push(catFilter.toLowerCase(), catFilter.toLowerCase());
    }

    if (resolvedSubjId) {
      sql += ' AND sm.subject_id = ?';
      params.push(resolvedSubjId);
    }
    if (chapter_id) {
      sql += ' AND sm.chapter_id = ?';
      params.push(parseInt(chapter_id, 10));
    }
    if (search) {
      sql += ' AND (sm.title LIKE ? OR sm.description LIKE ? OR c.name LIKE ?)';
      const pat = `%${search}%`;
      params.push(pat, pat, pat);
    }

    sql += ' ORDER BY sm.created_at DESC';
    const materials = await query(sql, params);
    const baseUrl = getBaseUrl(req);

    const formatted = materials.map((m) => {
      const isTs = m.state_exam === 'TS_EAPCET' || m.state_exam === 'TS' || m.state_exam === 'TG';
      const isAp = m.state_exam === 'AP_EAPCET' || m.state_exam === 'AP';
      const stateCode = isTs ? 'TS' : (isAp ? 'AP' : 'BOTH');
      const stateLabel = isTs ? 'TS EAPCET' : (isAp ? 'AP EAPCET' : 'AP & TS EAPCET');

      const interYearLabel =
        m.inter_year === 'FIRST_YEAR'
          ? 'Inter 1st Year'
          : m.inter_year === 'SECOND_YEAR'
          ? 'Inter 2nd Year'
          : 'Inter 1st & 2nd Year';

      return {
        ...m,
        state: stateCode,
        state_label: stateLabel,
        inter_year: m.inter_year || 'BOTH',
        inter_year_label: interYearLabel,
        material_category: m.material_category || 'notes',
        subject_name: normalizeSubjectName(m.subject_name || 'MPC'),
        file_type: String(m.material_type || 'pdf').toUpperCase(),
        file_url: m.file_url && !m.file_url.startsWith('http')
          ? `${baseUrl}${m.file_url.startsWith('/') ? '' : '/'}${m.file_url}`
          : m.file_url
      };
    });

    res.json({ success: true, count: formatted.length, materials: formatted });
  } catch (err) {
    console.error('Fetch study materials error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching study materials.' });
  }
});

// Track study material download
router.post('/study-materials/:id/download', async (req, res) => {
  try {
    await query('UPDATE study_materials SET download_count = download_count + 1 WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating download count.' });
  }
});

// 7. GOVERNMENT UPDATES (DB-Backed, Only Published)
router.get('/government-updates', async (req, res) => {
  try {
    const updates = await query(
      `SELECT * FROM government_updates
       WHERE status = 'published'
       ORDER BY published_on DESC, created_at DESC`
    );

    const formatted = updates.map((u) => ({
      ...u,
      category: u.category || u.state_exam || 'EXAM_SCHEDULE',
      description: u.summary,
      date: u.published_on ? new Date(u.published_on).toISOString().split('T')[0] : new Date(u.created_at).toISOString().split('T')[0],
      official_url: u.source_url
    }));

    res.json({ success: true, count: formatted.length, updates: formatted });
  } catch (err) {
    console.error('Fetch updates error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching government updates.' });
  }
});

// 8. BOOKMARKS (TOGGLE FOR QUESTIONS & FORMULAS)
router.post('/bookmarks/toggle', authenticateToken, async (req, res) => {
  try {
    const { question_id, formula_id, item_type, item_id } = req.body;
    const userId = req.user.id;

    if (String(item_type || '').toUpperCase() === 'FORMULA' || formula_id) {
      const fId = parseInt(formula_id || item_id, 10);
      if (!fId) {
        return res.status(400).json({ success: false, message: 'formula_id is required.' });
      }
      const existing = await query('SELECT * FROM formula_bookmarks WHERE user_id = ? AND formula_id = ?', [userId, fId]);
      if (existing.length > 0) {
        await query('DELETE FROM formula_bookmarks WHERE user_id = ? AND formula_id = ?', [userId, fId]);
        return res.json({ success: true, is_bookmarked: false, message: 'Formula bookmark removed.' });
      }
      await query('INSERT INTO formula_bookmarks (user_id, formula_id) VALUES (?, ?)', [userId, fId]);
      return res.json({ success: true, is_bookmarked: true, message: 'Formula saved to bookmarks.' });
    }

    const qId = parseInt(question_id || item_id, 10);
    if (!qId) {
      return res.status(400).json({ success: false, message: 'question_id is required.' });
    }

    const existing = await query('SELECT * FROM bookmarks WHERE user_id = ? AND question_id = ?', [userId, qId]);
    if (existing.length > 0) {
      await query('DELETE FROM bookmarks WHERE user_id = ? AND question_id = ?', [userId, qId]);
      return res.json({ success: true, is_bookmarked: false, message: 'Bookmark removed.' });
    }

    await query('INSERT INTO bookmarks (user_id, question_id) VALUES (?, ?)', [userId, qId]);
    res.json({ success: true, is_bookmarked: true, message: 'Question saved to bookmarks.' });
  } catch (err) {
    console.error('Bookmark toggle error:', err);
    res.status(500).json({ success: false, message: 'Failed toggling bookmark.' });
  }
});

// 9. NOTIFICATIONS
router.get('/notifications', authenticateToken, async (req, res) => {
  try {
    const notifications = await query(
      `SELECT * FROM notifications
       WHERE user_id = ? OR user_id IS NULL
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    const unreadCount = notifications.filter((n) => !n.is_read && !n.read_at).length;
    res.json({ success: true, unread_count: unreadCount, count: notifications.length, notifications });
  } catch (err) {
    console.error('Fetch notifications error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching notifications.' });
  }
});

router.post('/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    await query(
      'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND (user_id = ? OR user_id IS NULL)',
      [req.params.id, req.user.id]
    );
    res.json({ success: true, message: 'Notification marked as read.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed marking notification as read.' });
  }
});

router.post('/notifications/read-all', authenticateToken, async (req, res) => {
  try {
    await query(
      'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = ?',
      [req.user.id]
    );
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed marking all notifications as read.' });
  }
});

// 10. BASIC QUESTIONS & ANSWERS (Q&A)
router.get('/qa/categories', async (req, res) => {
  try {
    const defaultCategories = [
      'Mathematics – Basic Concepts',
      'Physics – Basic Concepts',
      'Chemistry – Basic Concepts',
      'Important Definitions',
      'Important Laws and Principles',
      'Formula Explanations',
      'Frequently Asked Questions',
      'EAPCET Exam FAQs',
      'Preparation Tips',
      'Common Student Doubts'
    ];
    const counts = await query(
      `SELECT category, COUNT(*) as count 
       FROM qa_entries 
       WHERE is_published = 1 
       GROUP BY category`
    );
    const countMap = {};
    counts.forEach(c => { countMap[c.category] = Number(c.count); });

    const categories = defaultCategories.map(cat => ({
      name: cat,
      count: countMap[cat] || 0
    }));

    res.json({ success: true, categories });
  } catch (err) {
    console.error('Fetch QA categories error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching QA categories.' });
  }
});

router.get('/qa', optionalAuth, async (req, res) => {
  try {
    const { category, subject_id, search, bookmarked_only } = req.query;
    const userId = req.user ? req.user.id : null;

    let sql = `
      SELECT q.id, q.category, q.subject_id, q.chapter_id, q.topic,
             q.question, q.answer, q.image_url, q.is_published, q.display_order,
             q.created_at,
             s.name as subject_name,
             c.name as chapter_name
      FROM qa_entries q
      LEFT JOIN subjects s ON q.subject_id = s.id
      LEFT JOIN chapters c ON q.chapter_id = c.id
      WHERE q.is_published = 1
    `;
    const params = [];

    if (category && String(category).trim() !== '' && String(category).trim().toLowerCase() !== 'all') {
      sql += ' AND q.category = ?';
      params.push(String(category).trim());
    }

    const resolvedSub = resolveSubjectIdFilter(subject_id);
    if (resolvedSub) {
      sql += ' AND q.subject_id = ?';
      params.push(resolvedSub);
    }

    if (search && String(search).trim() !== '') {
      const term = `%${String(search).trim()}%`;
      sql += ' AND (q.question LIKE ? OR q.answer LIKE ? OR q.topic LIKE ?)';
      params.push(term, term, term);
    }

    sql += ' ORDER BY q.display_order ASC, q.id ASC';

    const entries = await query(sql, params);

    // Attach bookmark info if user is authenticated
    let bookmarkedIds = new Set();
    if (userId) {
      const bmarks = await query('SELECT qa_id FROM qa_bookmarks WHERE user_id = ?', [userId]);
      bmarks.forEach(b => bookmarkedIds.add(Number(b.qa_id)));
    }

    let result = entries.map(item => ({
      ...item,
      is_bookmarked: bookmarkedIds.has(Number(item.id))
    }));

    if (bookmarked_only === 'true' || bookmarked_only === '1') {
      result = result.filter(item => item.is_bookmarked);
    }

    res.json({
      success: true,
      count: result.length,
      entries: result
    });
  } catch (err) {
    console.error('Fetch QA entries error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching QA entries.' });
  }
});

router.post('/qa/:id/bookmark', authenticateToken, async (req, res) => {
  try {
    const qaId = parseInt(req.params.id, 10);
    const userId = req.user.id;
    if (!qaId) {
      return res.status(400).json({ success: false, message: 'Invalid QA ID.' });
    }

    const existing = await query('SELECT * FROM qa_bookmarks WHERE user_id = ? AND qa_id = ?', [userId, qaId]);
    if (existing.length > 0) {
      await query('DELETE FROM qa_bookmarks WHERE user_id = ? AND qa_id = ?', [userId, qaId]);
      return res.json({ success: true, is_bookmarked: false, message: 'Removed from bookmarks.' });
    }

    await query('INSERT INTO qa_bookmarks (user_id, qa_id) VALUES (?, ?)', [userId, qaId]);
    res.json({ success: true, is_bookmarked: true, message: 'Added to bookmarks.' });
  } catch (err) {
    console.error('QA bookmark toggle error:', err);
    res.status(500).json({ success: false, message: 'Failed toggling bookmark.' });
  }
});

// ---------------------------------------------------------------------------
// STUDENT STREAK ENDPOINTS (Asia/Kolkata timezone safe)
// ---------------------------------------------------------------------------
router.get('/streak', authenticateToken, async (req, res) => {
  try {
    const summary = await getStudentStreakSummary(req.user.id);
    res.json({ success: true, streak: summary });
  } catch (err) {
    console.error('Get streak summary error:', err);
    res.status(500).json({ success: false, message: 'Failed retrieving streak data.' });
  }
});

router.post('/streak/check-in', authenticateToken, async (req, res) => {
  try {
    const streak = await recordDailyLoginStreak(req.user.id);
    res.json({
      success: true,
      message: 'Streak checked in successfully.',
      streak
    });
  } catch (err) {
    console.error('Check-in streak error:', err);
    res.status(500).json({ success: false, message: 'Failed recording streak.' });
  }
});

// ---------------------------------------------------------------------------
// NOTIFICATION PREFERENCES & EXPO PUSH TOKEN REGISTRATION
// ---------------------------------------------------------------------------
router.get('/notifications/preferences', authenticateToken, async (req, res) => {
  try {
    const preferences = await getUserPreferences(req.user.id);
    res.json({ success: true, preferences });
  } catch (err) {
    console.error('Get notification preferences error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching preferences.' });
  }
});

router.put('/notifications/preferences', authenticateToken, async (req, res) => {
  try {
    const updated = await updateUserPreferences(req.user.id, req.body);
    res.json({
      success: true,
      message: 'Notification preferences updated successfully.',
      preferences: updated
    });
  } catch (err) {
    console.error('Update notification preferences error:', err);
    res.status(500).json({ success: false, message: 'Failed saving preferences.' });
  }
});

router.post('/notifications/push-token', authenticateToken, async (req, res) => {
  try {
    const { expo_push_token, platform, device_name } = req.body;
    if (!expo_push_token || !String(expo_push_token).trim()) {
      return res.status(400).json({ success: false, message: 'expo_push_token is required.' });
    }
    const result = await registerPushToken(req.user.id, {
      expo_push_token,
      platform,
      device_name
    });
    res.json({ success: true, message: 'Push token registered successfully.', result });
  } catch (err) {
    console.error('Register push token error:', err);
    res.status(500).json({ success: false, message: 'Failed registering push token.' });
  }
});

router.delete('/notifications/push-token', authenticateToken, async (req, res) => {
  try {
    const { expo_push_token } = req.body;
    if (!expo_push_token) {
      return res.status(400).json({ success: false, message: 'expo_push_token is required.' });
    }
    await deactivatePushToken(req.user.id, expo_push_token);
    res.json({ success: true, message: 'Push token deactivated successfully.' });
  } catch (err) {
    console.error('Deactivate push token error:', err);
    res.status(500).json({ success: false, message: 'Failed deactivating push token.' });
  }
});

module.exports = router;
