const express = require('express');
const router = express.Router();
const { query, withTransaction } = require('../db/db');
const { authenticateToken, optionalAuth } = require('../middleware/auth');
const { recordCompletedTestResult, normalizeSubjectName } = require('../services/performanceService');

async function loadTestQuestions(txOrQuery, test) {
  let questions = await txOrQuery(
    `SELECT q.id, q.subject_id, q.chapter_id, q.question_text,
            q.option_a, q.option_b, q.option_c, q.option_d,
            q.correct_option, q.explanation, q.difficulty,
            s.name as subject_name, c.name as chapter_name
     FROM mock_test_questions mtq
     JOIN questions q ON mtq.question_id = q.id
     LEFT JOIN subjects s ON q.subject_id = s.id
     LEFT JOIN chapters c ON q.chapter_id = c.id
     WHERE mtq.mock_test_id = ?
     ORDER BY mtq.question_order ASC`,
    [test.id]
  );

  if (!questions || questions.length === 0) {
    const isTs = test.state_exam === 'TS_EAPCET' || test.state_exam === 'TS' || test.state_exam === 'TG';
    const isAp = test.state_exam === 'AP_EAPCET' || test.state_exam === 'AP';
    const stateCond = isAp
      ? "AND (q.state_exam IN ('AP_EAPCET', 'AP', 'BOTH') OR q.state_exam IS NULL)"
      : isTs
      ? "AND (q.state_exam IN ('TS_EAPCET', 'TS', 'TG', 'BOTH') OR q.state_exam IS NULL)"
      : "";

    if (test.chapter_id) {
      questions = await txOrQuery(
        `SELECT q.id, q.subject_id, q.chapter_id, q.question_text,
                q.option_a, q.option_b, q.option_c, q.option_d,
                q.correct_option, q.explanation, q.difficulty,
                s.name as subject_name, c.name as chapter_name
         FROM questions q
         LEFT JOIN subjects s ON q.subject_id = s.id
         LEFT JOIN chapters c ON q.chapter_id = c.id
         WHERE q.is_published = 1 AND q.chapter_id = ? ${stateCond}
         ORDER BY q.id ASC LIMIT 30`,
        [test.chapter_id]
      );
    } else if (test.subject_id) {
      questions = await txOrQuery(
        `SELECT q.id, q.subject_id, q.chapter_id, q.question_text,
                q.option_a, q.option_b, q.option_c, q.option_d,
                q.correct_option, q.explanation, q.difficulty,
                s.name as subject_name, c.name as chapter_name
         FROM questions q
         LEFT JOIN subjects s ON q.subject_id = s.id
         LEFT JOIN chapters c ON q.chapter_id = c.id
         WHERE q.is_published = 1 AND q.subject_id = ? ${stateCond}
         ORDER BY q.id ASC LIMIT 30`,
        [test.subject_id]
      );
    } else {
      questions = await txOrQuery(
        `SELECT q.id, q.subject_id, q.chapter_id, q.question_text,
                q.option_a, q.option_b, q.option_c, q.option_d,
                q.correct_option, q.explanation, q.difficulty,
                s.name as subject_name, c.name as chapter_name
         FROM questions q
         LEFT JOIN subjects s ON q.subject_id = s.id
         LEFT JOIN chapters c ON q.chapter_id = c.id
         WHERE q.is_published = 1 ${stateCond}
         ORDER BY q.id ASC LIMIT 40`
      );
    }
  }

  return questions.map((q) => ({
    ...q,
    subject_name: normalizeSubjectName(q.subject_name)
  }));
}

function mapSourceType(category) {
  const cat = String(category || 'MOCK').toUpperCase();
  if (cat === 'DAILY') return 'daily_test';
  if (cat === 'PRACTICE') return 'practice_test';
  if (cat === 'QUIZ') return 'quiz';
  if (cat === 'PREVIOUS_PAPER') return 'previous_paper';
  return 'mock_test';
}

async function finalizeAttemptTransaction(txQuery, attempt, test, bodyAnswers = null, bodyTimeTakenSeconds = null) {
  // Flush optional final answers batch if provided
  if (bodyAnswers && typeof bodyAnswers === 'object') {
    const entries = Array.isArray(bodyAnswers)
      ? bodyAnswers.map((a) => [a.question_id, a.selected_option])
      : Object.entries(bodyAnswers);

    for (const [qId, opt] of entries) {
      if (!qId) continue;
      const cleanOpt = opt && ['A', 'B', 'C', 'D'].includes(String(opt).toUpperCase())
        ? String(opt).toUpperCase()
        : null;
      await txQuery(
        `INSERT INTO mock_test_attempt_answers (attempt_id, question_id, selected_option, answered_at)
         VALUES (?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE selected_option = VALUES(selected_option), answered_at = NOW()`,
        [attempt.id, parseInt(qId, 10), cleanOpt]
      );
    }
  }

  const questions = await loadTestQuestions(txQuery, test);
  const studentAnswers = await txQuery(
    'SELECT question_id, selected_option, time_spent_seconds FROM mock_test_attempt_answers WHERE attempt_id = ?',
    [attempt.id]
  );

  const ansMap = {};
  const timeMap = {};
  for (const a of studentAnswers) {
    ansMap[a.question_id] = a.selected_option;
    if (a.time_spent_seconds) timeMap[a.question_id] = a.time_spent_seconds;
  }

  const elapsedFromServer = Math.max(
    1,
    Math.min(
      (test.duration_minutes || 180) * 60,
      Math.floor((Date.now() - new Date(attempt.started_at).getTime()) / 1000)
    )
  );
  const timeTakenSeconds = bodyTimeTakenSeconds !== null && bodyTimeTakenSeconds !== undefined
    ? Math.max(1, Math.min((test.duration_minutes || 180) * 60, parseInt(bodyTimeTakenSeconds, 10) || elapsedFromServer))
    : elapsedFromServer;

  const sourceType = mapSourceType(test.category);
  const summary = await recordCompletedTestResult(txQuery, {
    userId: attempt.user_id,
    sourceType,
    sourceId: attempt.mock_test_id,
    attemptId: attempt.id,
    questions,
    answersMap: ansMap,
    timeTakenSeconds,
    answerTimeMap: timeMap
  });

  await txQuery(
    `UPDATE mock_test_attempts
     SET status = 'submitted',
         submitted_at = NOW(),
         score = ?,
         correct_count = ?,
         wrong_count = ?,
         unanswered_count = ?,
         total_questions = ?,
         attempted_count = ?,
         time_taken_seconds = ?,
         subject_breakdown = ?
     WHERE id = ?`,
    [
      summary.score,
      summary.correct_count,
      summary.wrong_count,
      summary.unanswered_count,
      summary.total_questions,
      summary.attempted_questions,
      summary.time_taken_seconds,
      JSON.stringify(summary.subject_breakdown),
      attempt.id
    ]
  );

  return summary;
}

// 1. LIST TESTS BY CATEGORY (MOCK, PRACTICE, DAILY, QUIZ, PREVIOUS_PAPER)
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { category, subject_id, chapter_id, state } = req.query;
    let sql = 'SELECT * FROM mock_tests WHERE is_published = 1';
    const params = [];

    if (state && state.toUpperCase() !== 'ALL') {
      const s = state.toUpperCase();
      if (s === 'AP') {
        sql += " AND (state_exam IN ('AP_EAPCET', 'AP', 'BOTH') OR state_exam IS NULL)";
      } else if (s === 'TS' || s === 'TG') {
        sql += " AND (state_exam IN ('TS_EAPCET', 'TS', 'TG', 'BOTH') OR state_exam IS NULL)";
      }
    }

    if (category && category.toUpperCase() !== 'ALL') {
      const c = category.toUpperCase();
      if (c === 'PREVIOUS_YEAR' || c === 'PYQ' || c === 'PREVIOUS_PAPER') {
        sql += " AND category = 'PREVIOUS_PAPER'";
      } else {
        sql += ' AND category = ?';
        params.push(c);
      }
    }
    if (subject_id) {
      sql += ' AND subject_id = ?';
      params.push(parseInt(subject_id, 10));
    }
    if (chapter_id) {
      sql += ' AND chapter_id = ?';
      params.push(parseInt(chapter_id, 10));
    }

    sql += ' ORDER BY created_at DESC, id DESC';
    const tests = await query(sql, params);

    const enrichedTests = await Promise.all(
      tests.map(async (t) => {
        const [qCount] = await query(
          'SELECT COUNT(*) as count FROM mock_test_questions WHERE mock_test_id = ?',
          [t.id]
        );
        const actualQCount = qCount?.count || 0;
        let activeAttemptId = null;
        if (req.user?.id) {
          const [att] = await query(
            "SELECT id FROM mock_test_attempts WHERE mock_test_id = ? AND user_id = ? AND status = 'in_progress' AND deadline_at > NOW() LIMIT 1",
            [t.id, req.user.id]
          );
          if (att) activeAttemptId = att.id;
        }

        const isTs = t.state_exam === 'TS_EAPCET' || t.state_exam === 'TS' || t.state_exam === 'TG';
        const isAp = t.state_exam === 'AP_EAPCET' || t.state_exam === 'AP';

        return {
          id: t.id,
          title: t.title,
          description: t.description || `${t.category} assessment aligned with AP & TS EAPCET MPC pattern.`,
          category: t.category || 'MOCK',
          test_type: t.category === 'PREVIOUS_PAPER' ? 'PREVIOUS_YEAR' : (t.subject_id ? 'SUBJECT' : (t.scheduled_date ? 'SCHEDULED' : 'FULL_LENGTH')),
          state: isTs ? 'TS' : (isAp ? 'AP' : 'BOTH'),
          state_label: isTs ? 'TS EAPCET' : (isAp ? 'AP EAPCET' : 'AP & TS EAPCET'),
          state_exam: t.state_exam,
          exam_year: t.exam_year || null,
          shift: t.shift || null,
          duration_minutes: t.duration_minutes || 180,
          total_questions: actualQCount,
          total_marks: t.total_marks ? Number(t.total_marks) : actualQCount,
          negative_marks: Number(t.negative_marks || 0),
          negative_marking: Number(t.negative_marks || 0),
          scheduled_date: t.scheduled_date || null,
          source_paper_id: t.source_paper_id || null,
          is_published: Boolean(t.is_published),
          active_attempt_id: activeAttemptId,
          instructions: t.instructions || '1. No negative marking.\n2. All questions carry 1 mark each.\n3. Server-authoritative timer is strictly enforced.'
        };
      })
    );

    res.json({ success: true, count: enrichedTests.length, tests: enrichedTests });
  } catch (err) {
    console.error('List tests error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching tests.' });
  }
});

// 2. CHAPTER PRACTICE: GET CHAPTERS WITH QUESTION COUNTS BY STATE & INTER YEAR
router.get('/chapter-practice/chapters', async (req, res) => {
  try {
    const { state, subject_id, inter_year } = req.query;
    const s = state ? String(state).toUpperCase() : null;

    let questionStateClause = '';
    if (s === 'AP') {
      questionStateClause = "AND q.state_exam IN ('AP_EAPCET', 'AP', 'BOTH')";
    } else if (s === 'TS' || s === 'TG') {
      questionStateClause = "AND q.state_exam IN ('TS_EAPCET', 'TS', 'TG', 'BOTH')";
    }

    let sql = `
      SELECT c.id, c.name, c.subject_id, c.inter_year, c.sort_order,
             s.name as subject_name,
             COUNT(q.id) as question_count,
             SUM(CASE WHEN q.difficulty = 'easy' THEN 1 ELSE 0 END) as easy_count,
             SUM(CASE WHEN q.difficulty = 'medium' THEN 1 ELSE 0 END) as medium_count,
             SUM(CASE WHEN q.difficulty = 'hard' THEN 1 ELSE 0 END) as hard_count
      FROM chapters c
      JOIN subjects s ON c.subject_id = s.id
      LEFT JOIN questions q ON q.chapter_id = c.id AND q.is_published = 1 ${questionStateClause}
      WHERE 1=1
    `;
    const params = [];

    if (subject_id && subject_id !== 'ALL') {
      sql += ' AND c.subject_id = ?';
      params.push(parseInt(subject_id, 10));
    }

    if (inter_year && inter_year !== 'ALL') {
      const iy = String(inter_year).toUpperCase();
      if (iy === 'FIRST_YEAR' || iy === '1' || iy === 'INTER_1ST_YEAR') {
        sql += " AND (c.inter_year = 'FIRST_YEAR' OR c.inter_year = 'BOTH')";
      } else if (iy === 'SECOND_YEAR' || iy === '2' || iy === 'INTER_2ND_YEAR') {
        sql += " AND (c.inter_year = 'SECOND_YEAR' OR c.inter_year = 'BOTH')";
      }
    }

    sql += ' GROUP BY c.id, c.name, c.subject_id, c.inter_year, c.sort_order, s.name ORDER BY c.subject_id ASC, c.sort_order ASC, c.id ASC';
    const chapters = await query(sql, params);

    res.json({
      success: true,
      count: chapters.length,
      chapters: chapters.map((c) => ({
        id: c.id,
        name: c.name,
        subject_id: c.subject_id,
        subject_name: normalizeSubjectName(c.subject_name),
        inter_year: c.inter_year || 'BOTH',
        inter_year_label: c.inter_year === 'FIRST_YEAR' ? 'Inter 1st Year' : (c.inter_year === 'SECOND_YEAR' ? 'Inter 2nd Year' : 'Inter 1st & 2nd Year'),
        question_count: Number(c.question_count || 0),
        easy_count: Number(c.easy_count || 0),
        medium_count: Number(c.medium_count || 0),
        hard_count: Number(c.hard_count || 0)
      }))
    });
  } catch (err) {
    console.error('Fetch practice chapters error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching chapters for practice.' });
  }
});

// 3. CHAPTER PRACTICE: GENERATE 7-STEP DYNAMIC TEST SESSION
router.post('/chapter-practice/generate', optionalAuth, async (req, res) => {
  try {
    const {
      state = 'AP',
      subject_id,
      inter_year,
      chapter_id,
      difficulty = 'mixed',
      question_count = 10,
      mode = 'practice'
    } = req.body;

    const s = String(state).toUpperCase();
    const isAp = s === 'AP';
    const stateCondition = isAp
      ? "q.state_exam IN ('AP_EAPCET', 'AP', 'BOTH')"
      : "q.state_exam IN ('TS_EAPCET', 'TS', 'TG', 'BOTH')";

    let qSql = `SELECT q.*, s.name as subject_name, c.name as chapter_name
                FROM questions q
                LEFT JOIN subjects s ON q.subject_id = s.id
                LEFT JOIN chapters c ON q.chapter_id = c.id
                WHERE q.is_published = 1 AND ${stateCondition}`;
    const qParams = [];

    if (chapter_id && chapter_id !== 'ALL') {
      qSql += ' AND q.chapter_id = ?';
      qParams.push(parseInt(chapter_id, 10));
    } else if (subject_id && subject_id !== 'ALL') {
      qSql += ' AND q.subject_id = ?';
      qParams.push(parseInt(subject_id, 10));
    }

    if (inter_year && inter_year !== 'ALL') {
      const iy = String(inter_year).toUpperCase();
      if (iy === 'FIRST_YEAR' || iy === '1' || iy === 'INTER_1ST_YEAR') {
        qSql += " AND (q.inter_year = 'FIRST_YEAR' OR q.inter_year = 'BOTH')";
      } else if (iy === 'SECOND_YEAR' || iy === '2' || iy === 'INTER_2ND_YEAR') {
        qSql += " AND (q.inter_year = 'SECOND_YEAR' OR q.inter_year = 'BOTH')";
      }
    }

    const diff = String(difficulty).toLowerCase();
    if (diff === 'easy' || diff === 'medium' || diff === 'hard') {
      qSql += ' AND LOWER(q.difficulty) = ?';
      qParams.push(diff);
    }

    const targetCount = Math.min(60, Math.max(5, parseInt(question_count, 10) || 10));
    qSql += ' ORDER BY RAND() LIMIT ?';
    qParams.push(targetCount);

    let questions = await query(qSql, qParams);

    // If specific difficulty has fewer questions than requested count, backfill from same chapter & state
    if ((!questions || questions.length < targetCount) && diff !== 'mixed' && chapter_id && chapter_id !== 'ALL') {
      const remainingCount = targetCount - (questions ? questions.length : 0);
      const existingIds = (questions || []).map((q) => q.id);
      let suppSql = `SELECT q.*, s.name as subject_name, c.name as chapter_name
                     FROM questions q
                     LEFT JOIN subjects s ON q.subject_id = s.id
                     LEFT JOIN chapters c ON q.chapter_id = c.id
                     WHERE q.is_published = 1 AND ${stateCondition} AND q.chapter_id = ?`;
      const suppParams = [parseInt(chapter_id, 10)];
      if (existingIds.length > 0) {
        suppSql += ` AND q.id NOT IN (${existingIds.map(() => '?').join(',')})`;
        suppParams.push(...existingIds);
      }
      suppSql += ' ORDER BY RAND() LIMIT ?';
      suppParams.push(remainingCount);
      const suppQuestions = await query(suppSql, suppParams);
      questions = [...(questions || []), ...suppQuestions];
    }
    if (!questions || questions.length === 0) {
      return res.status(404).json({
        success: false,
        message: `No questions found matching ${isAp ? 'AP' : 'TS'} EAPCET criteria. Please adjust chapter or difficulty.`
      });
    }

    let chapterName = 'MPC';
    let subjectName = 'MPC';
    if (questions[0].chapter_name) chapterName = questions[0].chapter_name;
    if (questions[0].subject_name) subjectName = normalizeSubjectName(questions[0].subject_name);

    const testTitle = `${chapterName} - ${isAp ? 'AP' : 'TS'} Practice (${diff.toUpperCase()})`;
    const durationMinutes = Math.max(10, questions.length * 2);

    const ins = await query(
      `INSERT INTO mock_tests (
        title, category, state_exam, duration_minutes, description,
        instructions, total_marks, negative_marks, subject_id, chapter_id, is_published
      ) VALUES (?, 'PRACTICE', ?, ?, ?, ?, ?, 0.00, ?, ?, 1)`,
      [
        testTitle.slice(0, 190),
        isAp ? 'AP_EAPCET' : 'TS_EAPCET',
        durationMinutes,
        `Dynamic ${isAp ? 'AP' : 'TS'} EAPCET practice session for ${chapterName}`,
        '1. Step-by-step solutions available.\n2. Answers auto-save to cloud.\n3. Zero negative marks.',
        questions.length,
        questions[0].subject_id || null,
        chapter_id ? parseInt(chapter_id, 10) : null
      ]
    );

    const testId = ins.insertId;
    let order = 1;
    for (const q of questions) {
      await query(
        'INSERT IGNORE INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)',
        [testId, q.id, order++]
      );
    }

    let attemptId = null;
    let bookmarksSet = new Set();
    if (req.user?.id) {
      const attIns = await query(
        `INSERT INTO mock_test_attempts (
          mock_test_id, user_id, started_at, deadline_at, status, total_questions
        ) VALUES (?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? MINUTE), 'in_progress', ?)`,
        [testId, req.user.id, durationMinutes, questions.length]
      );
      attemptId = attIns.insertId;

      const bms = await query('SELECT question_id FROM bookmarks WHERE user_id = ?', [req.user.id]);
      bookmarksSet = new Set(bms.map((b) => b.question_id));
    }

    res.json({
      success: true,
      test_id: testId,
      attempt_id: attemptId,
      state: isAp ? 'AP' : 'TS',
      total_questions: questions.length,
      duration_minutes: durationMinutes,
      test: {
        id: testId,
        title: testTitle,
        category: 'PRACTICE',
        state: isAp ? 'AP' : 'TS',
        chapter_name: chapterName,
        subject_name: subjectName,
        duration_minutes: durationMinutes,
        total_questions: questions.length
      },
      questions: questions.map((q) => ({
        id: q.id,
        question_text: q.question_text,
        option_a: q.option_a,
        option_b: q.option_b,
        option_c: q.option_c,
        option_d: q.option_d,
        correct_option: q.correct_option,
        explanation: q.explanation,
        difficulty: q.difficulty,
        subject_name: normalizeSubjectName(q.subject_name),
        chapter_name: q.chapter_name,
        is_bookmarked: bookmarksSet.has(q.id)
      }))
    });
  } catch (err) {
    console.error('Generate practice test error:', err);
    res.status(500).json({ success: false, message: 'Failed generating practice session.' });
  }
});

// 4. CHAPTER PRACTICE: STUDENT HISTORY & CHAPTER-WISE ACCURACY TRACKING
router.get('/chapter-practice/history', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const [overall] = await query(
      `SELECT COUNT(mta.id) as total_tests_attempted,
              COALESCE(SUM(mta.attempted_count), 0) as total_questions_attempted,
              COALESCE(SUM(mta.correct_count), 0) as total_correct,
              COALESCE(SUM(mta.wrong_count), 0) as total_wrong
       FROM mock_test_attempts mta
       JOIN mock_tests mt ON mta.mock_test_id = mt.id
       WHERE mta.user_id = ? AND (mt.category = 'PRACTICE' OR mta.status = 'submitted')`,
      [userId]
    );

    const totalAttempted = Number(overall?.total_questions_attempted || 0);
    const totalCorrect = Number(overall?.total_correct || 0);
    const accuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;

    const chapterPerf = await query(
      `SELECT scp.*, c.name as chapter_name, c.inter_year, s.name as subject_name
       FROM student_chapter_performance scp
       JOIN chapters c ON scp.chapter_id = c.id
       JOIN subjects s ON scp.subject_id = s.id
       WHERE scp.user_id = ?
       ORDER BY scp.accuracy_percentage DESC`,
      [userId]
    );

    const recentAttempts = await query(
      `SELECT mta.id as attempt_id, mta.score, mta.correct_count, mta.wrong_count,
              mta.total_questions, mta.attempted_count, mta.submitted_at, mta.status,
              mt.id as test_id, mt.title, mt.state_exam, mt.category
       FROM mock_test_attempts mta
       JOIN mock_tests mt ON mta.mock_test_id = mt.id
       WHERE mta.user_id = ? AND mt.category = 'PRACTICE'
       ORDER BY mta.started_at DESC LIMIT 10`,
      [userId]
    );

    res.json({
      success: true,
      stats: {
        total_tests_attempted: Number(overall?.total_tests_attempted || 0),
        total_questions_attempted: totalAttempted,
        total_correct: totalCorrect,
        total_wrong: Number(overall?.total_wrong || 0),
        accuracy_percentage: accuracy
      },
      chapter_performance: chapterPerf.map((p) => ({
        chapter_id: p.chapter_id,
        chapter_name: p.chapter_name,
        subject_name: normalizeSubjectName(p.subject_name),
        inter_year: p.inter_year,
        attempted_count: Number(p.attempted_count || 0),
        correct_count: Number(p.correct_count || 0),
        wrong_count: Number(p.wrong_count || 0),
        accuracy_percentage: Number(p.accuracy_percentage || 0),
        classification: p.classification || (p.accuracy_percentage >= 75 ? 'Strong' : p.accuracy_percentage >= 50 ? 'Moderate' : 'Needs Practice')
      })),
      recent_attempts: recentAttempts
    });
  } catch (err) {
    console.error('Fetch practice history error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching practice history.' });
  }
});

// 5. CHAPTER PRACTICE: TOGGLE QUESTION BOOKMARK
router.post('/chapter-practice/bookmark', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { question_id } = req.body;
    if (!question_id) {
      return res.status(400).json({ success: false, message: 'question_id is required.' });
    }

    const [existing] = await query(
      'SELECT question_id FROM bookmarks WHERE user_id = ? AND question_id = ?',
      [userId, question_id]
    );

    if (existing) {
      await query('DELETE FROM bookmarks WHERE user_id = ? AND question_id = ?', [userId, question_id]);
      return res.json({ success: true, bookmarked: false, message: 'Question removed from bookmarks.' });
    } else {
      await query('INSERT INTO bookmarks (user_id, question_id, created_at) VALUES (?, ?, NOW())', [userId, question_id]);
      return res.json({ success: true, bookmarked: true, message: 'Question bookmarked for revision.' });
    }
  } catch (err) {
    console.error('Toggle bookmark error:', err);
    res.status(500).json({ success: false, message: 'Failed toggling bookmark.' });
  }
});

// 6. CHAPTER PRACTICE: GET BOOKMARKED QUESTIONS (FOR RETRY / REVISION)
router.get('/chapter-practice/bookmarks', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { state } = req.query;

    let sql = `
      SELECT q.*, s.name as subject_name, c.name as chapter_name, b.created_at as bookmarked_at
      FROM bookmarks b
      JOIN questions q ON b.question_id = q.id
      LEFT JOIN subjects s ON q.subject_id = s.id
      LEFT JOIN chapters c ON q.chapter_id = c.id
      WHERE b.user_id = ? AND q.is_published = 1
    `;
    const params = [userId];

    if (state && state.toUpperCase() !== 'ALL') {
      const s = state.toUpperCase();
      if (s === 'AP') {
        sql += " AND q.state_exam IN ('AP_EAPCET', 'AP', 'BOTH')";
      } else if (s === 'TS' || s === 'TG') {
        sql += " AND q.state_exam IN ('TS_EAPCET', 'TS', 'TG', 'BOTH')";
      }
    }

    sql += ' ORDER BY b.created_at DESC';
    const bookmarkedQuestions = await query(sql, params);

    res.json({
      success: true,
      count: bookmarkedQuestions.length,
      questions: bookmarkedQuestions.map((q) => ({
        ...q,
        subject_name: normalizeSubjectName(q.subject_name),
        is_bookmarked: true
      }))
    });
  } catch (err) {
    console.error('Fetch bookmarks error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching bookmarks.' });
  }
});

// 7. LAUNCH CHAPTER-WISE PRACTICE TEST DYNAMICALLY (LEGACY COMPATIBILITY)
router.post('/chapter-practice/:chapterId/start', authenticateToken, async (req, res) => {
  try {
    const chapterId = parseInt(req.params.chapterId, 10);
    const [chapter] = await query(
      `SELECT c.*, s.name as subject_name
       FROM chapters c
       JOIN subjects s ON c.subject_id = s.id
       WHERE c.id = ? LIMIT 1`,
      [chapterId]
    );
    if (!chapter) {
      return res.status(404).json({ success: false, message: 'Chapter not found.' });
    }

    const qs = await query(
      'SELECT id FROM questions WHERE chapter_id = ? AND is_published = 1 ORDER BY id ASC LIMIT 25',
      [chapterId]
    );
    if (qs.length === 0) {
      return res.status(404).json({ success: false, message: 'No published questions available for this chapter yet.' });
    }

    let [existingTest] = await query(
      "SELECT * FROM mock_tests WHERE category = 'PRACTICE' AND chapter_id = ? AND is_published = 1 LIMIT 1",
      [chapterId]
    );

    if (!existingTest) {
      const title = `${normalizeSubjectName(chapter.subject_name)}: ${chapter.name} Practice`;
      const ins = await query(
        `INSERT INTO mock_tests (
          title, category, state_exam, duration_minutes, description,
          instructions, total_marks, negative_marks, subject_id, chapter_id, is_published
        ) VALUES (?, 'PRACTICE', 'BOTH', ?, ?, ?, ?, 0.00, ?, ?, 1)`,
        [
          title.slice(0, 190),
          Math.max(10, qs.length * 2),
          `Chapter-wise practice test for ${chapter.name}`,
          '1. Practice all questions from this chapter.\n2. Answers auto-save automatically.',
          qs.length,
          chapter.subject_id,
          chapterId
        ]
      );
      const testId = ins.insertId;
      let order = 1;
      for (const q of qs) {
        await query('INSERT IGNORE INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)', [testId, q.id, order++]);
      }
      [existingTest] = await query('SELECT * FROM mock_tests WHERE id = ?', [testId]);
    }

    res.json({ success: true, test_id: existingTest.id, test: existingTest });
  } catch (err) {
    console.error('Chapter practice start error:', err);
    res.status(500).json({ success: false, message: 'Failed preparing chapter practice test.' });
  }
});

// 3. GET TEST DETAILS WITH OVERVIEW
router.get('/:id', async (req, res) => {
  try {
    const tests = await query('SELECT * FROM mock_tests WHERE id = ?', [req.params.id]);
    if (!tests || tests.length === 0) {
      return res.status(404).json({ success: false, message: 'Test not found.' });
    }

    const test = tests[0];
    const [qCount] = await query(
      'SELECT COUNT(*) as count FROM mock_test_questions WHERE mock_test_id = ?',
      [test.id]
    );
    const totalQ = qCount?.count || 0;

    res.json({
      success: true,
      test: {
        id: test.id,
        title: test.title,
        category: test.category || 'MOCK',
        description: test.description || '',
        state_exam: test.state_exam,
        duration_minutes: test.duration_minutes || 180,
        total_questions: totalQ,
        total_marks: test.total_marks ? Number(test.total_marks) : totalQ,
        negative_marks: Number(test.negative_marks || 0),
        instructions: test.instructions || '1. 1 mark for each correct answer.\n2. Zero negative marks.\n3. Answers are auto-saved to backend.'
      }
    });
  } catch (err) {
    console.error('Get test error:', err);
    res.status(500).json({ success: false, message: 'Failed getting test details.' });
  }
});

// 4. START OR RESUME TEST ATTEMPT (Server-Authoritative Timing)
router.post('/:id/start', authenticateToken, async (req, res) => {
  try {
    const testId = parseInt(req.params.id, 10);
    const userId = req.user.id;

    const tests = await query('SELECT * FROM mock_tests WHERE id = ? AND is_published = 1', [testId]);
    if (!tests || tests.length === 0) {
      return res.status(404).json({ success: false, message: 'Test not found or not published.' });
    }
    const test = tests[0];

    const existing = await query(
      "SELECT * FROM mock_test_attempts WHERE mock_test_id = ? AND user_id = ? AND status = 'in_progress' ORDER BY started_at DESC LIMIT 1",
      [testId, userId]
    );

    let attemptId;
    let remainingSeconds;
    let currentQuestionIndex = 0;

    if (existing && existing.length > 0) {
      const att = existing[0];
      const deadlineMs = new Date(att.deadline_at).getTime();
      remainingSeconds = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));

      if (remainingSeconds <= 0) {
        // Auto-finalize expired attempt before creating a fresh attempt
        await withTransaction(async (txQuery) => {
          await finalizeAttemptTransaction(txQuery, att, test);
        });
      } else {
        attemptId = att.id;
        currentQuestionIndex = att.current_question_index || 0;
      }
    }

    const questions = await loadTestQuestions(query, test);
    if (!questions || questions.length === 0) {
      return res.status(400).json({ success: false, message: 'This test has no published questions yet.' });
    }

    if (!attemptId) {
      const durationMinutes = test.duration_minutes || 180;
      remainingSeconds = durationMinutes * 60;
      const ins = await query(
        `INSERT INTO mock_test_attempts (
          mock_test_id, user_id, started_at, deadline_at, status, total_questions
        ) VALUES (?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? MINUTE), 'in_progress', ?)`,
        [testId, userId, durationMinutes, questions.length]
      );
      attemptId = ins.insertId;
    }

    const savedAnswersRows = await query(
      'SELECT question_id, selected_option, is_marked_for_review, time_spent_seconds FROM mock_test_attempt_answers WHERE attempt_id = ?',
      [attemptId]
    );
    const savedAnswersMap = {};
    savedAnswersRows.forEach((ans) => {
      savedAnswersMap[ans.question_id] = ans.selected_option;
    });

    // Strip correct_option before sending active test questions
    const clientQuestions = questions.map(({ correct_option, explanation, ...rest }) => rest);

    res.json({
      success: true,
      message: 'Test session initiated.',
      attempt_id: attemptId,
      attempt: {
        id: attemptId,
        mock_test_id: test.id,
        remaining_seconds: remainingSeconds,
        current_question_index: currentQuestionIndex,
        status: 'in_progress'
      },
      test: {
        id: test.id,
        title: test.title,
        category: test.category || 'MOCK',
        duration_minutes: test.duration_minutes || 180,
        total_questions: clientQuestions.length,
        remaining_seconds: remainingSeconds
      },
      questions: clientQuestions,
      saved_answers: savedAnswersRows,
      saved_answers_map: savedAnswersMap
    });
  } catch (err) {
    console.error('Start test error:', err);
    res.status(500).json({ success: false, message: 'Failed starting test.' });
  }
});

// 5. AUTOSAVE ANSWER
router.post('/attempts/:attemptId/save-answer', authenticateToken, async (req, res) => {
  try {
    const attemptId = parseInt(req.params.attemptId, 10);
    const { question_id, selected_option, is_marked_for_review = false, current_question_index, time_spent_seconds } = req.body;

    if (!question_id) {
      return res.status(400).json({ success: false, message: 'question_id is required.' });
    }

    const [att] = await query(
      'SELECT * FROM mock_test_attempts WHERE id = ? AND user_id = ?',
      [attemptId, req.user.id]
    );

    if (!att) {
      return res.status(404).json({ success: false, message: 'Test attempt not found.' });
    }
    if (att.status !== 'in_progress') {
      return res.status(409).json({ success: false, message: 'Test has already been submitted and cannot be modified.' });
    }

    if (new Date(att.deadline_at).getTime() < Date.now()) {
      const [test] = await query('SELECT * FROM mock_tests WHERE id = ?', [att.mock_test_id]);
      if (test) {
        await withTransaction(async (txQuery) => {
          await finalizeAttemptTransaction(txQuery, att, test);
        });
      }
      return res.status(400).json({ success: false, expired: true, message: 'Examination time has expired and your test was auto-submitted.' });
    }

    const cleanOpt = selected_option && ['A', 'B', 'C', 'D'].includes(String(selected_option).toUpperCase())
      ? String(selected_option).toUpperCase()
      : null;

    await query(
      `INSERT INTO mock_test_attempt_answers (
        attempt_id, question_id, selected_option, is_marked_for_review, time_spent_seconds, answered_at
      ) VALUES (?, ?, ?, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE
        selected_option = VALUES(selected_option),
        is_marked_for_review = VALUES(is_marked_for_review),
        time_spent_seconds = GREATEST(time_spent_seconds, VALUES(time_spent_seconds)),
        answered_at = NOW()`,
      [attemptId, parseInt(question_id, 10), cleanOpt, is_marked_for_review ? 1 : 0, parseInt(time_spent_seconds || 0, 10) || 0]
    );

    if (current_question_index !== undefined) {
      await query(
        'UPDATE mock_test_attempts SET current_question_index = ? WHERE id = ?',
        [Math.max(0, parseInt(current_question_index, 10) || 0), attemptId]
      );
    }

    res.json({ success: true, message: 'Answer saved.' });
  } catch (err) {
    console.error('Save answer error:', err);
    res.status(500).json({ success: false, message: 'Failed saving answer.' });
  }
});

// 6. SUBMIT TEST & COMPUTE VERIFIED RESULT + SUBJECT PERFORMANCE (ATOMIC TRANSACTION)
router.post('/attempts/:attemptId/submit', authenticateToken, async (req, res) => {
  try {
    const attemptId = parseInt(req.params.attemptId, 10);
    const userId = req.user.id;
    const { answers, time_taken_seconds } = req.body || {};

    const outcome = await withTransaction(async (txQuery) => {
      const [att] = await txQuery(
        'SELECT * FROM mock_test_attempts WHERE id = ? AND user_id = ? FOR UPDATE',
        [attemptId, userId]
      );

      if (!att) {
        return { notFound: true };
      }

      if (att.status === 'submitted') {
        const [existingResult] = await txQuery(
          'SELECT * FROM results WHERE attempt_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1',
          [attemptId, userId]
        );
        return {
          alreadySubmitted: true,
          result: {
            attempt_id: attemptId,
            score: Number(att.score || 0),
            total_questions: att.total_questions || (att.correct_count + att.wrong_count + att.unanswered_count),
            attempted_questions: att.attempted_count || (att.correct_count + att.wrong_count),
            correct_count: att.correct_count,
            wrong_count: att.wrong_count,
            unanswered_count: att.unanswered_count,
            accuracy_percentage: Number(existingResult?.accuracy_percentage || 0),
            time_taken_seconds: att.time_taken_seconds || 0,
            subject_breakdown: typeof att.subject_breakdown === 'string'
              ? JSON.parse(att.subject_breakdown)
              : (att.subject_breakdown || [])
          }
        };
      }

      const [test] = await txQuery('SELECT * FROM mock_tests WHERE id = ?', [att.mock_test_id]);
      if (!test) {
        return { notFound: true };
      }

      const summary = await finalizeAttemptTransaction(txQuery, att, test, answers, time_taken_seconds);
      return {
        alreadySubmitted: false,
        result: {
          attempt_id: attemptId,
          ...summary
        }
      };
    });

    if (outcome.notFound) {
      return res.status(404).json({ success: false, message: 'Test attempt not found.' });
    }

    if (outcome.alreadySubmitted) {
      return res.status(409).json({
        success: false,
        already_submitted: true,
        message: 'This test attempt was already submitted.',
        result: outcome.result
      });
    }

    res.json({
      success: true,
      message: 'Test submitted and evaluated successfully.',
      result: outcome.result
    });
  } catch (err) {
    console.error('Submit test error:', err);
    res.status(500).json({ success: false, message: 'Failed submitting test.' });
  }
});

// 7. GET ATTEMPT RESULTS & DETAILED SOLUTIONS
router.get('/attempts/:attemptId/results', authenticateToken, async (req, res) => {
  try {
    const attemptId = parseInt(req.params.attemptId, 10);
    const [att] = await query(
      `SELECT a.*, t.title as test_title, t.category, t.subject_id, t.chapter_id, t.duration_minutes
       FROM mock_test_attempts a
       JOIN mock_tests t ON a.mock_test_id = t.id
       WHERE a.id = ?`,
      [attemptId]
    );

    if (!att) {
      return res.status(404).json({ success: false, message: 'Attempt result not found.' });
    }
    if (att.user_id !== req.user.id && String(req.user.role).toLowerCase() !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden: cannot access another user’s test result.' });
    }

    const questions = await loadTestQuestions(query, {
      id: att.mock_test_id,
      subject_id: att.subject_id,
      chapter_id: att.chapter_id
    });

    const studentAnswers = await query(
      'SELECT question_id, selected_option FROM mock_test_attempt_answers WHERE attempt_id = ?',
      [attemptId]
    );
    const ansMap = {};
    studentAnswers.forEach((a) => {
      ansMap[a.question_id] = a.selected_option;
    });

    const detailedQuestions = questions.map((q) => {
      const selected = ansMap[q.id] || null;
      const isCorrect = Boolean(selected && String(selected).toUpperCase() === String(q.correct_option).toUpperCase());
      return {
        ...q,
        student_selected_option: selected,
        user_selected: selected,
        is_correct: isCorrect,
        status: !selected ? 'UNATTEMPTED' : (isCorrect ? 'CORRECT' : 'WRONG')
      };
    });

    const totalQ = att.total_questions || detailedQuestions.length;
    const attemptedQ = att.attempted_count || ((att.correct_count || 0) + (att.wrong_count || 0));
    const accPct = attemptedQ > 0 ? Number((((att.correct_count || 0) / attemptedQ) * 100).toFixed(2)) : 0;

    let subjectBreakdown = [];
    if (att.subject_breakdown) {
      subjectBreakdown = typeof att.subject_breakdown === 'string'
        ? JSON.parse(att.subject_breakdown)
        : att.subject_breakdown;
    } else {
      const asrRows = await query(
        `SELECT asr.*, s.name as subject_name
         FROM attempt_subject_results asr
         JOIN results r ON asr.result_id = r.id
         JOIN subjects s ON asr.subject_id = s.id
         WHERE r.attempt_id = ? AND r.user_id = ?`,
        [attemptId, att.user_id]
      );
      subjectBreakdown = asrRows.map((row) => ({
        subject_id: row.subject_id,
        subject_name: normalizeSubjectName(row.subject_name),
        total_questions: row.total_questions,
        attempted_questions: row.attempted_count,
        correct_answers: row.correct_count,
        incorrect_answers: row.wrong_count,
        unanswered_questions: row.unanswered_count,
        marks_obtained: Number(row.marks_obtained || 0),
        accuracy_percentage: Number(row.accuracy_percentage || 0),
        time_spent_seconds: row.time_spent_seconds || 0,
        classification: row.classification
      }));
    }

    res.json({
      success: true,
      test_title: att.test_title,
      summary: {
        attempt_id: att.id,
        test_title: att.test_title,
        category: att.category,
        score: Number(att.score || 0),
        total_marks: totalQ,
        total_questions: totalQ,
        attempted_questions: attemptedQ,
        correct_count: att.correct_count || 0,
        wrong_count: att.wrong_count || 0,
        unanswered_count: att.unanswered_count || 0,
        accuracy_percentage: accPct,
        time_taken_seconds: att.time_taken_seconds || 0,
        subject_breakdown: subjectBreakdown,
        submitted_at: att.submitted_at
      },
      questions: detailedQuestions
    });
  } catch (err) {
    console.error('Get attempt results error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching results.' });
  }
});

module.exports = router;
