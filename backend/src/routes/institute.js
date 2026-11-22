const express = require('express');
const router = express.Router();
const { query, withTransaction } = require('../db/db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { recordCompletedTestResult, normalizeSubjectName } = require('../services/performanceService');

function generateExamCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

async function loadExamQuestions(txOrQuery, examId) {
  let questions = await txOrQuery(
    `SELECT q.id, q.subject_id, q.chapter_id, q.question_text,
            q.option_a, q.option_b, q.option_c, q.option_d,
            q.correct_option, q.explanation,
            eq.question_order, s.name as subject_name, c.name as chapter_name
     FROM exam_questions eq
     JOIN questions q ON eq.question_id = q.id
     LEFT JOIN subjects s ON q.subject_id = s.id
     LEFT JOIN chapters c ON q.chapter_id = c.id
     WHERE eq.exam_id = ?
     ORDER BY eq.question_order ASC`,
    [examId]
  );

  if (!questions || questions.length === 0) {
    questions = await txOrQuery(
      `SELECT q.id, q.subject_id, q.chapter_id, q.question_text,
              q.option_a, q.option_b, q.option_c, q.option_d,
              q.correct_option, q.explanation,
              s.name as subject_name, c.name as chapter_name
       FROM questions q
       LEFT JOIN subjects s ON q.subject_id = s.id
       LEFT JOIN chapters c ON q.chapter_id = c.id
       WHERE q.is_published = 1
       ORDER BY q.id ASC LIMIT 20`
    );
  }

  return questions.map((q) => ({
    ...q,
    subject_name: normalizeSubjectName(q.subject_name)
  }));
}

async function finalizeInstituteExam(txQuery, participant, exam, {
  answersPayload = null,
  timeTakenSeconds = null,
  autoSubmitted = false,
  reasonLabel = 'Submitted'
} = {}) {
  if (answersPayload && typeof answersPayload === 'object') {
    const entries = Array.isArray(answersPayload)
      ? answersPayload.map((a) => [a.question_id, a.selected_option])
      : Object.entries(answersPayload);

    for (const [qId, opt] of entries) {
      if (!qId) continue;
      const cleanOpt = opt && ['A', 'B', 'C', 'D'].includes(String(opt).toUpperCase())
        ? String(opt).toUpperCase()
        : null;
      await txQuery(
        `INSERT INTO exam_answers (participant_id, question_id, selected_option, answered_at)
         VALUES (?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE selected_option = VALUES(selected_option), answered_at = NOW()`,
        [participant.id, parseInt(qId, 10), cleanOpt]
      );
    }
  }

  const questions = await loadExamQuestions(txQuery, exam.id);
  const answers = await txQuery(
    'SELECT question_id, selected_option FROM exam_answers WHERE participant_id = ?',
    [participant.id]
  );
  const ansMap = {};
  answers.forEach((a) => {
    ansMap[a.question_id] = a.selected_option;
  });

  const startedMs = new Date(participant.started_at || participant.joined_at || Date.now()).getTime();
  const maxSeconds = (exam.duration_minutes || 60) * 60;
  const elapsed = Math.max(1, Math.min(maxSeconds, Math.floor((Date.now() - startedMs) / 1000)));
  const finalTimeTaken = timeTakenSeconds !== null && timeTakenSeconds !== undefined
    ? Math.max(1, Math.min(maxSeconds, parseInt(timeTakenSeconds, 10) || elapsed))
    : elapsed;

  const summary = await recordCompletedTestResult(txQuery, {
    userId: participant.student_id,
    sourceType: 'institute_exam',
    sourceId: exam.id,
    attemptId: participant.id,
    questions,
    answersMap: ansMap,
    timeTakenSeconds: finalTimeTaken
  });

  await txQuery(
    `UPDATE exam_participants
     SET status = 'submitted',
         submitted_at = NOW(),
         score = ?,
         correct_count = ?,
         wrong_count = ?,
         unanswered_count = ?,
         time_taken_seconds = ?,
         auto_submitted = ?,
         submission_reason = ?
     WHERE id = ?`,
    [
      summary.score,
      summary.correct_count,
      summary.wrong_count,
      summary.unanswered_count,
      summary.time_taken_seconds,
      autoSubmitted ? 1 : 0,
      autoSubmitted ? 'Automatically submitted after 3 screen-focus violations.' : 'SUBMITTED_NORMALLY',
      participant.id
    ]
  );

  // Lookup student name for teacher notification
  const [studentRow] = await txQuery('SELECT name FROM users WHERE id = ?', [participant.student_id]);
  const studentName = studentRow?.name || `Student #${participant.student_id}`;

  // Notify authorised teacher + admins
  const teacherRecipients = new Set();
  if (exam.created_by) teacherRecipients.add(exam.created_by);
  const instTeachers = await txQuery(
    "SELECT user_id FROM institute_members WHERE institute_id = ? AND member_role = 'teacher'",
    [exam.institute_id]
  );
  instTeachers.forEach((m) => teacherRecipients.add(m.user_id));

  for (const tid of teacherRecipients) {
    await txQuery(
      `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
       VALUES (?, ?, ?, 'institute_exam_submission', ?, 0)`,
      [
        tid,
        `Exam Submission: ${exam.title}`,
        `${studentName} (${reasonLabel}) scored ${summary.score}/${summary.total_questions} (${summary.accuracy_percentage}% accuracy).`,
        exam.id
      ]
    );
  }

  // Notify student
  await txQuery(
    `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
     VALUES (?, ?, ?, 'institute_exam_result', ?, 0)`,
    [
      participant.student_id,
      `Exam Submitted: ${exam.title}`,
      `Your score: ${summary.score}/${summary.total_questions} (${summary.accuracy_percentage}% accuracy).`,
      exam.id
    ]
  );

  return summary;
}

// 1. STUDENT/PUBLIC: LIST UPCOMING / LIVE INSTITUTE EXAMS
router.get('/exams/upcoming', async (req, res) => {
  try {
    const exams = await query(
      `SELECT e.id, e.title, e.description, e.join_code, e.starts_at, e.ends_at,
              e.duration_minutes, e.status, i.name as institute_name, u.name as teacher_name,
              (SELECT COUNT(*) FROM exam_questions WHERE exam_id = e.id) as total_questions
       FROM institute_exams e
       LEFT JOIN institutes i ON e.institute_id = i.id
       LEFT JOIN users u ON e.created_by = u.id
       WHERE e.status IN ('scheduled', 'live')
       ORDER BY e.starts_at ASC
       LIMIT 20`
    );
    res.json({ success: true, count: exams.length, exams });
  } catch (err) {
    console.error('Upcoming exams error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching upcoming institute exams.' });
  }
});

// 2. TEACHER/ADMIN: CREATE & PUBLISH COMPLETE EXAMINATION
router.post('/exams/create', authenticateToken, requireRole(['teacher', 'admin']), async (req, res) => {
  try {
    const {
      title,
      subject = 'MPC',
      state_exam = 'BOTH',
      exam_date,
      start_time,
      description = '',
      instructions = 'Proctored CBT examination. 3-strike policy applies for screen switching.',
      duration_minutes = 90,
      join_code,
      starts_at,
      ends_at,
      questions = [],
      question_ids = []
    } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Examination title is required.' });
    }

    const stagedQuestions = Array.isArray(questions) ? questions : [];
    const existingQIds = Array.isArray(question_ids) ? question_ids.map((id) => parseInt(id, 10)).filter(Boolean) : [];

    if (stagedQuestions.length === 0 && existingQIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please add at least one question using Bulk JSON Upload or Manual Entry before creating and publishing the examination.'
      });
    }

    // Validate staged questions: ensure no silent skipping or incomplete questions
    const questionErrors = [];
    stagedQuestions.forEach((q, idx) => {
      const num = idx + 1;
      const text = String(q.question_text || '').trim();
      if (!text) questionErrors.push(`Question #${num}: Question statement is required.`);
      if (!q.option_a || !String(q.option_a).trim()) questionErrors.push(`Question #${num}: Option A is required.`);
      if (!q.option_b || !String(q.option_b).trim()) questionErrors.push(`Question #${num}: Option B is required.`);
      if (!q.option_c || !String(q.option_c).trim()) questionErrors.push(`Question #${num}: Option C is required.`);
      if (!q.option_d || !String(q.option_d).trim()) questionErrors.push(`Question #${num}: Option D is required.`);
      const correct = String(q.correct_option || '').trim().toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(correct)) {
        questionErrors.push(`Question #${num}: Correct option must be A, B, C, or D.`);
      }
    });

    if (questionErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed for one or more questions. Please correct them before submitting.',
        errors: questionErrors
      });
    }

    const code = (join_code || generateExamCode()).toUpperCase().trim();
    const existingCode = await query('SELECT id FROM institute_exams WHERE join_code = ? LIMIT 1', [code]);
    if (existingCode.length > 0) {
      return res.status(409).json({ success: false, message: 'Join code already exists. Please choose a different code or leave blank to auto-generate.' });
    }

    const members = await query('SELECT institute_id FROM institute_members WHERE user_id = ?', [req.user.id]);
    let instituteId = (members && members.length > 0) ? members[0].institute_id : null;
    if (!instituteId) {
      const [firstInst] = await query('SELECT id FROM institutes ORDER BY id ASC LIMIT 1');
      instituteId = firstInst?.id || 1;
    }

    // Determine starts_at and ends_at
    let startsAtDate = new Date();
    if (exam_date && start_time) {
      const parsed = new Date(`${exam_date}T${start_time}:00`);
      if (!isNaN(parsed.getTime())) {
        startsAtDate = parsed;
      }
    } else if (starts_at) {
      const parsed = new Date(starts_at);
      if (!isNaN(parsed.getTime())) startsAtDate = parsed;
    }

    const durationMins = parseInt(duration_minutes, 10) || 90;
    const endsAtDate = ends_at ? new Date(ends_at) : new Date(startsAtDate.getTime() + durationMins * 60 * 1000);

    const now = new Date();
    let initialStatus = 'scheduled';
    if (startsAtDate > now) {
      initialStatus = 'scheduled';
    } else if (endsAtDate < now) {
      initialStatus = 'completed';
    } else {
      initialStatus = 'live';
    }

    const totalCount = stagedQuestions.length + existingQIds.length;

    const result = await withTransaction(async (txQuery) => {
      const ins = await txQuery(
        `INSERT INTO institute_exams (
          institute_id, created_by, title, subject, state_exam, description, instructions, join_code,
          starts_at, ends_at, duration_minutes, total_marks, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          instituteId,
          req.user.id,
          String(title).trim(),
          String(subject || 'MPC').trim(),
          String(state_exam || 'BOTH').toUpperCase().trim(),
          description || '',
          instructions,
          code,
          startsAtDate,
          endsAtDate,
          durationMins,
          totalCount,
          initialStatus
        ]
      );

      const examId = ins.insertId;
      let order = 1;

      // Insert staged questions into questions & exam_questions tables
      for (const q of stagedQuestions) {
        let subId = 1;
        const qSubj = String(q.subject || subject || '').toLowerCase();
        if (qSubj.includes('phy')) subId = 2;
        else if (qSubj.includes('chem')) subId = 3;
        else subId = 1;

        const qState = (q.state_exam || state_exam || 'BOTH').toUpperCase();

        const qIns = await txQuery(
          `INSERT INTO questions (
            subject_id, state_exam, question_text, option_a, option_b, option_c, option_d,
            correct_option, explanation, image_url, difficulty, is_published, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'medium', 1, NOW())`,
          [
            subId,
            qState,
            String(q.question_text).trim(),
            String(q.option_a).trim(),
            String(q.option_b).trim(),
            String(q.option_c).trim(),
            String(q.option_d).trim(),
            String(q.correct_option).trim().toUpperCase(),
            q.explanation ? String(q.explanation).trim() : null,
            q.image_url ? String(q.image_url).trim() : null
          ]
        );

        const newQId = qIns.insertId;
        await txQuery(
          'INSERT INTO exam_questions (exam_id, question_id, question_order) VALUES (?, ?, ?)',
          [examId, newQId, order++]
        );
      }

      // Link existing question IDs if any
      for (const qId of existingQIds) {
        await txQuery(
          'INSERT INTO exam_questions (exam_id, question_id, question_order) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE question_order = VALUES(question_order)',
          [examId, qId, order++]
        );
      }

      return { examId, totalQuestions: totalCount };
    });

    res.status(201).json({
      success: true,
      message: 'Examination created and published successfully.',
      exam: {
        id: result.examId,
        title: String(title).trim(),
        subject: String(subject || 'MPC'),
        state_exam: String(state_exam || 'BOTH'),
        join_code: code,
        exam_code: code,
        starts_at: startsAtDate,
        ends_at: endsAtDate,
        duration_minutes: durationMins,
        total_questions: result.totalQuestions,
        status: initialStatus,
        share_link: `https://cetbuddy.app/exam/join?code=${code}`
      }
    });
  } catch (err) {
    console.error('Create exam error:', err);
    res.status(500).json({ success: false, message: 'Failed creating exam: ' + err.message });
  }
});

// 2b. TEACHER/ADMIN: EDIT EXAMINATION
router.patch('/exams/:id', authenticateToken, requireRole(['teacher', 'admin']), async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    const [exam] = await query('SELECT * FROM institute_exams WHERE id = ?', [examId]);
    if (!exam) return res.status(404).json({ success: false, message: 'Examination not found.' });

    if (String(req.user.role).toLowerCase() === 'teacher' && exam.created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only edit examinations you created.' });
    }

    const { title, subject, state_exam, duration_minutes, instructions, description, starts_at, ends_at } = req.body;
    const updates = [];
    const values = [];

    if (title && String(title).trim()) { updates.push('title = ?'); values.push(String(title).trim()); }
    if (subject) { updates.push('subject = ?'); values.push(String(subject).trim()); }
    if (state_exam) { updates.push('state_exam = ?'); values.push(String(state_exam).toUpperCase().trim()); }
    if (duration_minutes) { updates.push('duration_minutes = ?'); values.push(parseInt(duration_minutes, 10)); }
    if (instructions !== undefined) { updates.push('instructions = ?'); values.push(instructions); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (starts_at) { updates.push('starts_at = ?'); values.push(new Date(starts_at)); }
    if (ends_at) { updates.push('ends_at = ?'); values.push(new Date(ends_at)); }

    if (updates.length > 0) {
      values.push(examId);
      await query(`UPDATE institute_exams SET ${updates.join(', ')} WHERE id = ?`, values);
    }

    const [updated] = await query('SELECT * FROM institute_exams WHERE id = ?', [examId]);
    res.json({ success: true, message: 'Examination updated successfully.', exam: updated });
  } catch (err) {
    console.error('Edit exam error:', err);
    res.status(500).json({ success: false, message: 'Failed editing examination.' });
  }
});

// 2c. TEACHER/ADMIN: DELETE EXAMINATION (IF NO STUDENTS HAVE JOINED)
router.delete('/exams/:id', authenticateToken, requireRole(['teacher', 'admin']), async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    const [exam] = await query('SELECT * FROM institute_exams WHERE id = ?', [examId]);
    if (!exam) return res.status(404).json({ success: false, message: 'Examination not found.' });

    if (String(req.user.role).toLowerCase() === 'teacher' && exam.created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only delete examinations you created.' });
    }

    const [pCount] = await query('SELECT COUNT(*) as count FROM exam_participants WHERE exam_id = ?', [examId]);
    if (pCount?.count > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete exam: ${pCount.count} students have already joined this examination.`
      });
    }

    await withTransaction(async (txQuery) => {
      await txQuery('DELETE FROM exam_questions WHERE exam_id = ?', [examId]);
      await txQuery('DELETE FROM institute_exams WHERE id = ?', [examId]);
    });

    res.json({ success: true, message: 'Examination deleted successfully.' });
  } catch (err) {
    console.error('Delete exam error:', err);
    res.status(500).json({ success: false, message: 'Failed deleting examination.' });
  }
});

// 3. TEACHER/ADMIN: GET MY EXAMINATIONS
router.get('/exams/my-exams', authenticateToken, requireRole(['teacher', 'admin']), async (req, res) => {
  try {
    const isAdmin = String(req.user.role).toLowerCase() === 'admin';
    const exams = await query(
      `SELECT e.*, i.name as institute_name
       FROM institute_exams e
       LEFT JOIN institutes i ON e.institute_id = i.id
       ${isAdmin ? '' : 'WHERE e.created_by = ?'}
       ORDER BY e.created_at DESC`,
      isAdmin ? [] : [req.user.id]
    );

    const now = new Date();
    const enriched = await Promise.all(
      exams.map(async (ex) => {
        const [pCount] = await query('SELECT COUNT(*) as count FROM exam_participants WHERE exam_id = ?', [ex.id]);
        const [qCount] = await query('SELECT COUNT(*) as count FROM exam_questions WHERE exam_id = ?', [ex.id]);

        const startsAt = ex.starts_at ? new Date(ex.starts_at) : null;
        const endsAt = ex.ends_at ? new Date(ex.ends_at) : (startsAt ? new Date(startsAt.getTime() + (ex.duration_minutes || 60) * 60 * 1000) : null);

        let dynamicStatus = 'live';
        if (startsAt && startsAt > now) {
          dynamicStatus = 'scheduled';
        } else if (endsAt && endsAt < now) {
          dynamicStatus = 'completed';
        } else {
          dynamicStatus = 'live';
        }

        return {
          ...ex,
          subject: ex.subject || 'MPC',
          state_exam: ex.state_exam || 'BOTH',
          status: dynamicStatus,
          participant_count: pCount?.count || 0,
          total_questions: qCount?.count || 0,
          exam_code: ex.join_code,
          share_link: `https://cetbuddy.app/exam/join?code=${ex.join_code}`
        };
      })
    );

    const activeCount = enriched.filter((e) => ['scheduled', 'live'].includes(String(e.status).toLowerCase())).length;
    const completedCount = enriched.filter((e) => String(e.status).toLowerCase() === 'completed').length;

    res.json({
      success: true,
      count: enriched.length,
      summary: {
        total_exams: enriched.length,
        active_exams: activeCount,
        completed_exams: completedCount
      },
      exams: enriched
    });
  } catch (err) {
    console.error('Get my exams error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching your exams.' });
  }
});

// 4. STUDENT: LOOKUP EXAM BY JOIN CODE
router.get('/exams/code/:code', async (req, res) => {
  try {
    const code = req.params.code.toUpperCase().trim();
    const exams = await query(
      `SELECT e.*, i.name as institute_name, u.name as teacher_name
       FROM institute_exams e
       LEFT JOIN institutes i ON e.institute_id = i.id
       LEFT JOIN users u ON e.created_by = u.id
       WHERE e.join_code = ?`,
      [code]
    );

    if (!exams || exams.length === 0) {
      return res.status(404).json({ success: false, message: 'Invalid examination code. Exam not found.' });
    }

    const exam = exams[0];
    const [qCount] = await query('SELECT COUNT(*) as count FROM exam_questions WHERE exam_id = ?', [exam.id]);

    res.json({
      success: true,
      exam: {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        instructions: exam.instructions,
        join_code: exam.join_code,
        institute_name: exam.institute_name || 'CetBuddy Institute',
        teacher_name: exam.teacher_name || 'Faculty',
        duration_minutes: exam.duration_minutes,
        total_questions: qCount?.count || 0,
        starts_at: exam.starts_at,
        ends_at: exam.ends_at,
        status: exam.status,
        proctoring_rules: {
          tab_switch_limit: 3,
          fullscreen_required: true,
          action_on_breach: 'AUTO_SUBMISSION'
        }
      }
    });
  } catch (err) {
    console.error('Lookup code error:', err);
    res.status(500).json({ success: false, message: 'Failed looking up exam.' });
  }
});

// 5. STUDENT: JOIN EXAMINATION (WITH SERVER TIMING & POST-SUBMIT PROTECTION)
router.post('/exams/join', authenticateToken, async (req, res) => {
  try {
    const { exam_code, code, join_code } = req.body;
    const searchCode = (join_code || exam_code || code || '').toUpperCase().trim();

    if (!searchCode) {
      return res.status(400).json({ success: false, message: 'Examination join code is required.' });
    }

    const [exam] = await query('SELECT * FROM institute_exams WHERE join_code = ?', [searchCode]);
    if (!exam) {
      return res.status(404).json({ success: false, message: 'Examination not found with this code.' });
    }
    if (exam.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'This examination has been cancelled.' });
    }

    if (exam.starts_at && new Date(exam.starts_at).getTime() > Date.now()) {
      return res.status(403).json({
        success: false,
        not_started: true,
        message: `This examination is scheduled to start on ${new Date(exam.starts_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}. Please join at or after the scheduled start time.`,
        starts_at: exam.starts_at
      });
    }

    const studentId = req.user.id;
    let [participant] = await query(
      'SELECT * FROM exam_participants WHERE exam_id = ? AND student_id = ?',
      [exam.id, studentId]
    );

    if (participant && participant.status === 'submitted') {
      return res.status(409).json({
        success: false,
        already_submitted: true,
        participant_id: participant.id,
        message: 'You have already submitted this examination. Answers cannot be edited after final submission.',
        score: Number(participant.score || 0)
      });
    }

    const durationMins = exam.duration_minutes || 60;
    if (!participant) {
      const ins = await query(
        `INSERT INTO exam_participants (
          exam_id, student_id, joined_at, started_at, deadline_at, status, violation_count
        ) VALUES (?, ?, NOW(), NOW(), DATE_ADD(NOW(), INTERVAL ? MINUTE), 'in_progress', 0)`,
        [exam.id, studentId, durationMins]
      );
      [participant] = await query('SELECT * FROM exam_participants WHERE id = ?', [ins.insertId]);
    } else if (!participant.deadline_at) {
      await query(
        "UPDATE exam_participants SET deadline_at = DATE_ADD(COALESCE(started_at, NOW()), INTERVAL ? MINUTE), status = 'in_progress' WHERE id = ?",
        [durationMins, participant.id]
      );
      [participant] = await query('SELECT * FROM exam_participants WHERE id = ?', [participant.id]);
    }

    const deadlineMs = new Date(participant.deadline_at).getTime();
    const remainingSeconds = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));

    if (remainingSeconds <= 0) {
      const summary = await withTransaction(async (txQuery) => {
        return finalizeInstituteExam(txQuery, participant, exam, {
          autoSubmitted: true,
          reasonLabel: 'Auto-submitted on timeout'
        });
      });
      return res.status(400).json({
        success: false,
        expired: true,
        already_submitted: true,
        message: 'Your examination time has expired and your responses have been submitted.',
        result: summary
      });
    }

    const questions = await loadExamQuestions(query, exam.id);
    const clientQuestions = questions.map(({ correct_option, explanation, ...rest }) => rest);

    const savedAnswers = await query(
      'SELECT question_id, selected_option FROM exam_answers WHERE participant_id = ?',
      [participant.id]
    );
    const answersMap = {};
    savedAnswers.forEach((a) => {
      answersMap[a.question_id] = a.selected_option;
    });

    res.json({
      success: true,
      participant_id: participant.id,
      participant: {
        id: participant.id,
        exam_id: exam.id,
        exam_title: exam.title,
        remaining_seconds: remainingSeconds,
        violation_count: participant.violation_count || 0,
        status: participant.status
      },
      exam: {
        id: exam.id,
        title: exam.title,
        join_code: exam.join_code,
        duration_minutes: durationMins,
        total_questions: clientQuestions.length,
        remaining_seconds: remainingSeconds,
        status: participant.status
      },
      questions: clientQuestions,
      saved_answers: savedAnswers,
      saved_answers_map: answersMap
    });
  } catch (err) {
    console.error('Join exam error:', err);
    res.status(500).json({ success: false, message: 'Failed joining exam.' });
  }
});

// 6. AUTOSAVE EXAM ANSWER
router.post('/exams/save-answer', authenticateToken, async (req, res) => {
  try {
    const { participant_id, question_id, selected_option } = req.body;
    if (!participant_id || !question_id) {
      return res.status(400).json({ success: false, message: 'participant_id and question_id are required.' });
    }

    const [part] = await query(
      'SELECT * FROM exam_participants WHERE id = ? AND student_id = ?',
      [participant_id, req.user.id]
    );
    if (!part) {
      return res.status(404).json({ success: false, message: 'Participant session not found.' });
    }
    if (part.status === 'submitted') {
      return res.status(409).json({ success: false, message: 'Exam is already submitted. Answers cannot be changed.' });
    }

    if (part.deadline_at && new Date(part.deadline_at).getTime() < Date.now()) {
      const [exam] = await query('SELECT * FROM institute_exams WHERE id = ?', [part.exam_id]);
      if (exam) {
        await withTransaction(async (txQuery) => {
          await finalizeInstituteExam(txQuery, part, exam, {
            autoSubmitted: true,
            reasonLabel: 'Auto-submitted on timeout'
          });
        });
      }
      return res.status(400).json({ success: false, expired: true, message: 'Exam timer expired and answers were auto-submitted.' });
    }

    const cleanOpt = selected_option && ['A', 'B', 'C', 'D'].includes(String(selected_option).toUpperCase())
      ? String(selected_option).toUpperCase()
      : null;

    await query(
      `INSERT INTO exam_answers (participant_id, question_id, selected_option, answered_at)
       VALUES (?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE selected_option = VALUES(selected_option), answered_at = NOW()`,
      [participant_id, parseInt(question_id, 10), cleanOpt]
    );

    res.json({ success: true, message: 'Exam answer saved.' });
  } catch (err) {
    console.error('Save exam answer error:', err);
    res.status(500).json({ success: false, message: 'Failed saving exam answer.' });
  }
});

// 7. PROCTORING VIOLATION REPORTING (3-STRIKE RULE WITH AUTO-SCORE & NOTIFICATIONS)
router.post('/exams/violations', authenticateToken, async (req, res) => {
  try {
    const { participant_id, event_type, violation_type, details = {} } = req.body;
    const typeLabel = event_type || violation_type || 'tab_switch';

    if (!participant_id) {
      return res.status(400).json({ success: false, message: 'participant_id is required.' });
    }

    const outcome = await withTransaction(async (txQuery) => {
      const [part] = await txQuery(
        'SELECT * FROM exam_participants WHERE id = ? AND student_id = ? FOR UPDATE',
        [participant_id, req.user.id]
      );
      if (!part) return { notFound: true };
      if (part.status === 'submitted') {
        return { alreadySubmitted: true, strikes: part.violation_count || 3 };
      }

      await txQuery(
        'INSERT INTO exam_events (participant_id, event_type, details, created_at) VALUES (?, ?, ?, NOW())',
        [participant_id, typeLabel, JSON.stringify(typeof details === 'string' ? { note: details } : details)]
      );

      const [evCount] = await txQuery('SELECT COUNT(*) as count FROM exam_events WHERE participant_id = ?', [participant_id]);
      const strikes = evCount?.count || 1;
      await txQuery('UPDATE exam_participants SET violation_count = ? WHERE id = ?', [strikes, participant_id]);

      if (strikes >= 3) {
        const [exam] = await txQuery('SELECT * FROM institute_exams WHERE id = ?', [part.exam_id]);
        const summary = await finalizeInstituteExam(txQuery, part, exam, {
          autoSubmitted: true,
          reasonLabel: 'Auto-submitted after 3 screen-focus violations'
        });
        return {
          strikes,
          action: 'AUTO_SUBMIT',
          auto_submitted: true,
          message: 'Automatically submitted after 3 screen-focus violations.',
          result: summary
        };
      }

      return {
        strikes,
        action: strikes === 2 ? 'FINAL_WARNING' : 'WARNING',
        auto_submitted: false,
        message: strikes === 2
          ? 'Warning 2 of 3: This is your final warning. Your exam will be automatically submitted on the next violation.'
          : 'Warning 1 of 3: You left the examination screen. One more violation will result in automatic submission after the third attempt.'
      };
    });

    if (outcome.notFound) {
      return res.status(404).json({ success: false, message: 'Participant session not found.' });
    }
    if (outcome.alreadySubmitted) {
      return res.json({
        success: true,
        strikes: outcome.strikes,
        strike_count: outcome.strikes,
        max_strikes: 3,
        action: 'AUTO_SUBMIT',
        auto_submitted: true,
        message: 'Exam already submitted.'
      });
    }

    res.json({
      success: true,
      strikes: outcome.strikes,
      strike_count: outcome.strikes,
      max_strikes: 3,
      action: outcome.action,
      auto_submitted: outcome.auto_submitted,
      message: outcome.message,
      result: outcome.result || null
    });
  } catch (err) {
    console.error('Report violation error:', err);
    res.status(500).json({ success: false, message: 'Failed recording violation.' });
  }
});

// 8. SUBMIT EXAM (TRANSACTIONAL, WITH TEACHER & INSTITUTE NOTIFICATIONS)
router.post('/exams/submit', authenticateToken, async (req, res) => {
  try {
    const { participant_id, answers, time_taken_seconds } = req.body;
    if (!participant_id) {
      return res.status(400).json({ success: false, message: 'participant_id is required.' });
    }

    const outcome = await withTransaction(async (txQuery) => {
      const [part] = await txQuery(
        'SELECT * FROM exam_participants WHERE id = ? AND student_id = ? FOR UPDATE',
        [participant_id, req.user.id]
      );
      if (!part) return { notFound: true };

      const [exam] = await txQuery('SELECT * FROM institute_exams WHERE id = ?', [part.exam_id]);
      if (!exam) return { notFound: true };

      if (part.status === 'submitted') {
        const [resRow] = await txQuery(
          "SELECT * FROM results WHERE source_type = 'institute_exam' AND attempt_id = ? LIMIT 1",
          [part.id]
        );
        return {
          alreadySubmitted: true,
          exam_title: exam.title,
          result: {
            participant_id: part.id,
            score: Number(part.score || 0),
            total_questions: resRow?.total_questions || (part.correct_count + part.wrong_count + part.unanswered_count),
            attempted_questions: resRow?.attempted_count || (part.correct_count + part.wrong_count),
            correct_count: part.correct_count || 0,
            wrong_count: part.wrong_count || 0,
            unanswered_count: part.unanswered_count || 0,
            accuracy_percentage: Number(resRow?.accuracy_percentage || 0),
            time_taken_seconds: part.time_taken_seconds || 0,
            subject_breakdown: typeof resRow?.subject_breakdown === 'string'
              ? JSON.parse(resRow.subject_breakdown)
              : (resRow?.subject_breakdown || [])
          }
        };
      }

      const summary = await finalizeInstituteExam(txQuery, part, exam, {
        answersPayload: answers,
        timeTakenSeconds: time_taken_seconds,
        autoSubmitted: false,
        reasonLabel: 'Submitted'
      });

      return {
        alreadySubmitted: false,
        exam_title: exam.title,
        result: {
          participant_id: part.id,
          ...summary
        }
      };
    });

    if (outcome.notFound) {
      return res.status(404).json({ success: false, message: 'Participant session not found.' });
    }

    if (outcome.alreadySubmitted) {
      return res.status(409).json({
        success: false,
        already_submitted: true,
        message: 'This examination was already submitted.',
        exam_title: outcome.exam_title,
        result: outcome.result
      });
    }

    res.json({
      success: true,
      message: 'Examination submitted successfully. Your teacher has been notified.',
      exam_title: outcome.exam_title,
      result: outcome.result
    });
  } catch (err) {
    console.error('Submit exam error:', err);
    res.status(500).json({ success: false, message: 'Failed submitting exam.' });
  }
});

// 9. GET EXAM RESULTS (TEACHER / ADMIN VIEW)
router.get('/exams/:examId/results', authenticateToken, requireRole(['teacher', 'admin']), async (req, res) => {
  try {
    const examId = parseInt(req.params.examId, 10);
    const [exam] = await query('SELECT * FROM institute_exams WHERE id = ?', [examId]);
    if (!exam) {
      return res.status(404).json({ success: false, message: 'Examination not found.' });
    }

    if (String(req.user.role).toLowerCase() === 'teacher' && exam.created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only view results for exams you created.' });
    }

    const [qCount] = await query('SELECT COUNT(*) as count FROM exam_questions WHERE exam_id = ?', [examId]);
    const totalQ = qCount?.count || 0;

    const participants = await query(
      `SELECT ep.*, u.name as student_name, u.email as student_email
       FROM exam_participants ep
       JOIN users u ON ep.student_id = u.id
       WHERE ep.exam_id = ?
       ORDER BY ep.score DESC, ep.submitted_at ASC`,
      [examId]
    );

    const enriched = await Promise.all(
      participants.map(async (p) => {
        const [ev] = await query('SELECT COUNT(*) as count FROM exam_events WHERE participant_id = ?', [p.id]);
        const attempted = (p.correct_count || 0) + (p.wrong_count || 0);
        const acc = attempted > 0 ? Number((((p.correct_count || 0) / attempted) * 100).toFixed(1)) : 0;
        return {
          ...p,
          score: Number(p.score || 0),
          accuracy_percentage: acc,
          violations_count: ev?.count || p.violation_count || 0
        };
      })
    );

    res.json({
      success: true,
      exam_name: exam.title,
      exam_code: exam.join_code,
      total_questions: totalQ,
      total_registered: enriched.length,
      attempted_count: enriched.filter((p) => p.status === 'submitted').length,
      count: enriched.length,
      participants: enriched
    });
  } catch (err) {
    console.error('Get exam results error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching examination results.' });
  }
});

// 9B. GET DETAILED PARTICIPANT RESULT WITH QUESTION-BY-QUESTION SOLUTIONS & EXPLANATIONS
router.get('/exams/participants/:participantId/results', authenticateToken, async (req, res) => {
  try {
    const participantId = parseInt(req.params.participantId, 10);
    const [participant] = await query(
      `SELECT ep.*, u.name as student_name, u.email as student_email
       FROM exam_participants ep
       JOIN users u ON ep.student_id = u.id
       WHERE ep.id = ?`,
      [participantId]
    );

    if (!participant) {
      return res.status(404).json({ success: false, message: 'Participant session not found.' });
    }

    const [exam] = await query('SELECT * FROM institute_exams WHERE id = ?', [participant.exam_id]);
    if (!exam) {
      return res.status(404).json({ success: false, message: 'Examination not found.' });
    }

    const userRole = String(req.user.role).toLowerCase();
    const isStudentSelf = userRole === 'student' && req.user.id === participant.student_id;
    const isCreatorTeacher = userRole === 'teacher' && exam.created_by === req.user.id;
    const isAdmin = userRole === 'admin';

    if (!isStudentSelf && !isCreatorTeacher && !isAdmin) {
      const [instMember] = await query(
        "SELECT id FROM institute_members WHERE institute_id = ? AND user_id = ? AND member_role = 'teacher'",
        [exam.institute_id, req.user.id]
      );
      if (!instMember) {
        return res.status(403).json({ success: false, message: 'Forbidden: you cannot view this examination result.' });
      }
    }

    // Security: Student cannot view solutions before submitting
    if (isStudentSelf && participant.status !== 'submitted') {
      return res.status(403).json({
        success: false,
        message: 'Detailed solutions and explanations are available only after you submit the examination.'
      });
    }

    // Load result row
    const [resRow] = await query(
      "SELECT * FROM results WHERE source_type = 'institute_exam' AND attempt_id = ? LIMIT 1",
      [participant.id]
    );

    let subjectBreakdown = [];
    if (resRow?.subject_breakdown) {
      try {
        subjectBreakdown = typeof resRow.subject_breakdown === 'string'
          ? JSON.parse(resRow.subject_breakdown)
          : resRow.subject_breakdown;
      } catch (e) {}
    }

    // Load exam questions
    let questions = await query(
      `SELECT q.id, q.subject_id, q.chapter_id, q.question_text,
              q.option_a, q.option_b, q.option_c, q.option_d,
              q.correct_option, q.explanation,
              eq.question_order, s.name as subject_name, c.name as chapter_name
       FROM exam_questions eq
       JOIN questions q ON eq.question_id = q.id
       LEFT JOIN subjects s ON q.subject_id = s.id
       LEFT JOIN chapters c ON q.chapter_id = c.id
       WHERE eq.exam_id = ?
       ORDER BY eq.question_order ASC`,
      [exam.id]
    );

    if (!questions || questions.length === 0) {
      questions = await query(
        `SELECT q.id, q.subject_id, q.chapter_id, q.question_text,
                q.option_a, q.option_b, q.option_c, q.option_d,
                q.correct_option, q.explanation,
                s.name as subject_name, c.name as chapter_name
         FROM questions q
         LEFT JOIN subjects s ON q.subject_id = s.id
         LEFT JOIN chapters c ON q.chapter_id = c.id
         WHERE q.is_published = 1
         ORDER BY q.id ASC LIMIT 20`
      );
    }

    // Load student answers
    const answers = await query(
      'SELECT question_id, selected_option FROM exam_answers WHERE participant_id = ?',
      [participant.id]
    );
    const ansMap = {};
    answers.forEach((a) => {
      ansMap[a.question_id] = a.selected_option;
    });

    const mappedQuestions = questions.map((q, idx) => {
      const qId = q.id;
      const selected = ansMap[qId] || null;
      const correct = String(q.correct_option || 'A').toUpperCase();
      const isUnanswered = !selected;
      const isCorrect = !isUnanswered && selected === correct;
      const explanationText = (q.explanation && String(q.explanation).trim())
        ? String(q.explanation).trim()
        : 'Explanation not provided';

      return {
        id: qId,
        question_order: q.question_order || idx + 1,
        question_text: q.question_text,
        option_a: q.option_a,
        option_b: q.option_b,
        option_c: q.option_c,
        option_d: q.option_d,
        correct_option: correct,
        student_selected_option: selected,
        user_selected: selected,
        is_correct: isCorrect,
        is_unanswered: isUnanswered,
        explanation: explanationText,
        subject_name: normalizeSubjectName(q.subject_name || 'Mathematics'),
        chapter_name: q.chapter_name || 'General',
        marks: 1
      };
    });

    // Load proctoring violations
    const violations = await query(
      'SELECT * FROM exam_events WHERE participant_id = ? ORDER BY created_at ASC',
      [participant.id]
    );

    const totalQuestions = mappedQuestions.length;
    const attemptedCount = mappedQuestions.filter((q) => !q.is_unanswered).length;
    const correctCount = mappedQuestions.filter((q) => q.is_correct).length;
    const wrongCount = attemptedCount - correctCount;
    const unansweredCount = totalQuestions - attemptedCount;
    const accuracy = attemptedCount > 0 ? Number(((correctCount / attemptedCount) * 100).toFixed(1)) : 0;
    const scoreVal = Number(participant.score ?? correctCount);

    const summaryData = {
      participant_id: participant.id,
      id: participant.id,
      exam_id: exam.id,
      test_title: exam.title,
      exam_title: exam.title,
      student_name: participant.student_name,
      student_email: participant.student_email,
      score: scoreVal,
      total_marks: exam.total_marks || totalQuestions,
      max_marks: exam.total_marks || totalQuestions,
      total_questions: totalQuestions,
      attempted_questions: attemptedCount,
      correct_count: correctCount,
      wrong_count: wrongCount,
      unanswered_count: unansweredCount,
      accuracy_percentage: accuracy,
      time_taken_seconds: participant.time_taken_seconds || 0,
      auto_submitted: Boolean(participant.auto_submitted),
      submission_reason: participant.submission_reason || (participant.auto_submitted ? 'Automatically submitted after 3 screen-focus violations.' : 'SUBMITTED_NORMALLY'),
      violation_count: violations.length || participant.violation_count || 0,
      subject_breakdown: subjectBreakdown
    };

    res.json({
      success: true,
      summary: summaryData,
      participant: summaryData,
      questions: mappedQuestions,
      violations
    });
  } catch (err) {
    console.error('Get detailed participant results error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching detailed examination results.' });
  }
});

// 10. TEACHER/ADMIN: BULK JSON IMPORT INTO INSTITUTE EXAM
router.post('/exams/:id/bulk-import', authenticateToken, requireRole(['teacher', 'admin']), async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    const [exam] = await query('SELECT * FROM institute_exams WHERE id = ?', [examId]);
    if (!exam) {
      return res.status(404).json({ success: false, message: 'Examination not found.' });
    }

    if (String(req.user.role).toLowerCase() === 'teacher' && exam.created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only import questions into your own examinations.' });
    }

    const { questions } = req.body;
    const items = Array.isArray(questions) ? questions : [];
    if (items.length === 0) {
      return res.status(400).json({ success: false, message: 'Please provide an array of questions to import.' });
    }

    const errors = [];
    const validQuestions = [];
    let duplicateCount = 0;

    const existing = await query(
      `SELECT q.question_text 
       FROM exam_questions eq
       JOIN questions q ON eq.question_id = q.id
       WHERE eq.exam_id = ?`,
      [examId]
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
      }

      validQuestions.push({
        subject_id: subId,
        chapter_id: q.chapter_id ? parseInt(q.chapter_id, 10) : null,
        topic: q.topic ? String(q.topic).trim() : null,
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
        source_year: q.source_year ? parseInt(q.source_year, 10) : null,
        state_exam: q.state_exam ? String(q.state_exam).toUpperCase() : 'BOTH'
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
        'SELECT MAX(question_order) as max_order FROM exam_questions WHERE exam_id = ?',
        [examId]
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
          'INSERT INTO exam_questions (exam_id, question_id, question_order) VALUES (?, ?, ?)',
          [examId, newQId, nextOrder++]
        );
      }

      const [cntRow] = await txQuery('SELECT COUNT(*) as count FROM exam_questions WHERE exam_id = ?', [examId]);
      const totalQ = cntRow?.count || 0;
      await txQuery('UPDATE institute_exams SET total_marks = ? WHERE id = ?', [totalQ, examId]);

      return qIds;
    });

    res.json({
      success: true,
      message: `Successfully imported ${savedIds.length} questions into exam "${exam.title}".`,
      imported_count: savedIds.length,
      rejected_count: errors.length,
      duplicate_count: duplicateCount,
      errors
    });
  } catch (err) {
    console.error('Exam bulk import error:', err);
    res.status(500).json({ success: false, message: 'Failed bulk importing questions into examination.' });
  }
});

// 11. TEACHER/ADMIN: GET PARTICIPANT VIOLATION AUDIT LOG
router.get('/exams/:examId/violations/:participantId', authenticateToken, requireRole(['teacher', 'admin']), async (req, res) => {
  try {
    const { participantId } = req.params;
    const events = await query(
      `SELECT ee.*, ep.student_id, u.name as student_name
       FROM exam_events ee
       JOIN exam_participants ep ON ee.participant_id = ep.id
       JOIN users u ON ep.student_id = u.id
       WHERE ee.participant_id = ?
       ORDER BY ee.created_at ASC`,
      [participantId]
    );

    res.json({ success: true, count: events.length, events, violations: events });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed fetching participant violation audit log.' });
  }
});

// 12. GET JSON TEMPLATE FOR BULK IMPORT
router.get('/exams/json-template', (req, res) => {
  const template = [
    {
      question_text: "What is the derivative of sin(2x) with respect to x?",
      option_a: "2 cos(2x)",
      option_b: "-2 cos(2x)",
      option_c: "cos(2x)",
      option_d: "1/2 cos(2x)",
      correct_option: "A",
      explanation: "Using chain rule: d/dx[sin(2x)] = cos(2x) * d/dx(2x) = 2 cos(2x).",
      subject: "Mathematics",
      difficulty: "medium",
      state_exam: "BOTH"
    },
    {
      question_text: "According to Newton's Second Law, force is equal to the rate of change of:",
      option_a: "Velocity",
      option_b: "Linear momentum",
      option_c: "Acceleration",
      option_d: "Kinetic energy",
      correct_option: "B",
      explanation: "Newton's second law states F = dp/dt, where p is linear momentum.",
      subject: "Physics",
      difficulty: "easy",
      state_exam: "BOTH"
    },
    {
      question_text: "Which of the following compounds has sp2 hybridization of the central atom?",
      option_a: "CH4",
      option_b: "BF3",
      option_c: "NH3",
      option_d: "H2O",
      correct_option: "B",
      explanation: "BF3 has 3 bond pairs and 0 lone pairs around Boron, giving trigonal planar geometry and sp2 hybridization.",
      subject: "Chemistry",
      difficulty: "medium",
      state_exam: "BOTH"
    }
  ];

  res.json({
    success: true,
    description: "CetBuddy Exam Question Import Template",
    fields_required: ["question_text", "option_a", "option_b", "option_c", "option_d", "correct_option (A/B/C/D)"],
    fields_optional: ["explanation", "subject (Mathematics/Physics/Chemistry)", "difficulty (easy/medium/hard)", "state_exam (AP_EAPCET/TS_EAPCET/BOTH)"],
    template
  });
});

// 13. TEACHER/ADMIN: GET QUESTIONS FOR A SPECIFIC EXAM
router.get('/exams/:id/questions', authenticateToken, requireRole(['teacher', 'admin']), async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    const [exam] = await query('SELECT * FROM institute_exams WHERE id = ?', [examId]);
    if (!exam) {
      return res.status(404).json({ success: false, message: 'Examination not found.' });
    }
    if (String(req.user.role).toLowerCase() === 'teacher' && exam.created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only view questions for your own examinations.' });
    }

    const questions = await query(
      `SELECT q.*, eq.question_order, s.name as subject_name, c.name as chapter_name
       FROM exam_questions eq
       JOIN questions q ON eq.question_id = q.id
       LEFT JOIN subjects s ON q.subject_id = s.id
       LEFT JOIN chapters c ON q.chapter_id = c.id
       WHERE eq.exam_id = ?
       ORDER BY eq.question_order ASC`,
      [examId]
    );

    res.json({
      success: true,
      exam_id: exam.id,
      exam_title: exam.title,
      total_questions: questions.length,
      questions: questions.map((q) => ({
        ...q,
        subject_name: normalizeSubjectName(q.subject_name)
      }))
    });
  } catch (err) {
    console.error('Get exam questions error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching examination questions.' });
  }
});

// 14. TEACHER/ADMIN: ADD SINGLE QUESTION MANUALLY TO AN EXAM
router.post('/exams/:id/questions', authenticateToken, requireRole(['teacher', 'admin']), async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    const [exam] = await query('SELECT * FROM institute_exams WHERE id = ?', [examId]);
    if (!exam) {
      return res.status(404).json({ success: false, message: 'Examination not found.' });
    }
    if (String(req.user.role).toLowerCase() === 'teacher' && exam.created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only add questions to your own examinations.' });
    }

    const {
      question_text,
      option_a,
      option_b,
      option_c,
      option_d,
      correct_option = 'A',
      explanation = '',
      subject = 'Mathematics',
      subject_id = 1,
      difficulty = 'medium',
      state_exam = 'BOTH'
    } = req.body;

    if (!question_text || !option_a || !option_b || !option_c || !option_d) {
      return res.status(400).json({ success: false, message: 'Question text and all four options (A, B, C, D) are required.' });
    }

    const cleanOption = String(correct_option).trim().toUpperCase();
    if (!['A', 'B', 'C', 'D'].includes(cleanOption)) {
      return res.status(400).json({ success: false, message: 'Correct option must be A, B, C, or D.' });
    }

    let subId = parseInt(subject_id, 10) || 1;
    if (subject) {
      const sLower = String(subject).toLowerCase();
      if (sLower.includes('phy')) subId = 2;
      else if (sLower.includes('chem')) subId = 3;
      else if (sLower.includes('math')) subId = 1;
    }

    const rawState = String(state_exam || 'BOTH').toUpperCase();
    const cleanState = rawState.includes('AP') ? 'AP_EAPCET' : (rawState.includes('TS') || rawState.includes('TG') ? 'TS_EAPCET' : 'BOTH');

    const result = await withTransaction(async (txQuery) => {
      const [maxOrderRow] = await txQuery(
        'SELECT MAX(question_order) as max_order FROM exam_questions WHERE exam_id = ?',
        [examId]
      );
      const nextOrder = (maxOrderRow?.max_order || 0) + 1;

      const insQ = await txQuery(
        `INSERT INTO questions (
          subject_id, state_exam, question_text,
          option_a, option_b, option_c, option_d, correct_option,
          explanation, difficulty, is_published, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
        [
          subId, cleanState, String(question_text).trim(),
          String(option_a).trim(), String(option_b).trim(),
          String(option_c).trim(), String(option_d).trim(),
          cleanOption, explanation ? String(explanation).trim() : '',
          ['easy', 'medium', 'hard'].includes(String(difficulty).toLowerCase()) ? String(difficulty).toLowerCase() : 'medium'
        ]
      );

      const newQId = insQ.insertId;

      await txQuery(
        'INSERT INTO exam_questions (exam_id, question_id, question_order) VALUES (?, ?, ?)',
        [examId, newQId, nextOrder]
      );

      const [countRow] = await txQuery('SELECT COUNT(*) as count FROM exam_questions WHERE exam_id = ?', [examId]);
      await txQuery('UPDATE institute_exams SET total_marks = ? WHERE id = ?', [countRow?.count || nextOrder, examId]);

      return { question_id: newQId, question_order: nextOrder, total_questions: countRow?.count || nextOrder };
    });

    res.status(201).json({
      success: true,
      message: 'Question added to examination successfully.',
      ...result
    });
  } catch (err) {
    console.error('Add manual exam question error:', err);
    res.status(500).json({ success: false, message: 'Failed adding question to examination.' });
  }
});

// 15. TEACHER/ADMIN: REMOVE QUESTION FROM EXAM
router.delete('/exams/:id/questions/:questionId', authenticateToken, requireRole(['teacher', 'admin']), async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    const questionId = parseInt(req.params.questionId, 10);

    const [exam] = await query('SELECT * FROM institute_exams WHERE id = ?', [examId]);
    if (!exam) return res.status(404).json({ success: false, message: 'Examination not found.' });

    if (String(req.user.role).toLowerCase() === 'teacher' && exam.created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only modify your own examinations.' });
    }

    await withTransaction(async (txQuery) => {
      await txQuery('DELETE FROM exam_questions WHERE exam_id = ? AND question_id = ?', [examId, questionId]);
      const [countRow] = await txQuery('SELECT COUNT(*) as count FROM exam_questions WHERE exam_id = ?', [examId]);
      await txQuery('UPDATE institute_exams SET total_marks = ? WHERE id = ?', [countRow?.count || 0, examId]);
    });

    res.json({ success: true, message: 'Question removed from examination.' });
  } catch (err) {
    console.error('Delete exam question error:', err);
    res.status(500).json({ success: false, message: 'Failed removing question from examination.' });
  }
});

module.exports = router;
