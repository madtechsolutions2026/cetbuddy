const { query } = require('../db/db');

const MIN_SAMPLE_FOR_CLASSIFICATION = 5;
const MIN_CHAPTER_SAMPLE = 3;

function normalizeSubjectName(name) {
  const s = String(name || '').trim().toLowerCase();
  if (s.includes('math')) return 'Mathematics';
  if (s.includes('phys')) return 'Physics';
  if (s.includes('chem')) return 'Chemistry';
  return name ? String(name).trim() : 'General';
}

function classifyAccuracy(accuracy, attemptedCount, minSample = MIN_SAMPLE_FOR_CLASSIFICATION) {
  if (!attemptedCount || attemptedCount < minSample) {
    return 'Not enough data';
  }
  if (accuracy >= 80) return 'Strong';
  if (accuracy >= 60) return 'Good';
  if (accuracy >= 40) return 'Needs Improvement';
  return 'Weak';
}

/**
 * Computes overall + subject-wise + chapter-wise stats for a completed test
 * and stores them in `results`, `attempt_subject_results`, and `student_chapter_performance`.
 */
async function recordCompletedTestResult(txQuery, {
  userId,
  sourceType,
  sourceId,
  attemptId,
  questions,
  answersMap,
  timeTakenSeconds = 0,
  answerTimeMap = {}
}) {
  // Fetch canonical subject map (1: Mathematics, 2: Physics, 3: Chemistry)
  const subjectRows = await txQuery('SELECT id, name FROM subjects ORDER BY id ASC');
  const subjectIdById = {};
  const canonicalSubjectId = {};
  for (const s of subjectRows) {
    const norm = normalizeSubjectName(s.name);
    subjectIdById[s.id] = norm;
    if (!canonicalSubjectId[norm]) {
      canonicalSubjectId[norm] = s.id;
    }
  }

  let totalQuestions = questions.length;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  let totalTimeSpent = 0;

  const subjectBuckets = {};
  const chapterBuckets = {};

  for (const q of questions) {
    const rawSubjName = q.subject_name || subjectIdById[q.subject_id] || 'Mathematics';
    const subjName = normalizeSubjectName(rawSubjName);
    const subjId = canonicalSubjectId[subjName] || q.subject_id || 1;

    if (!subjectBuckets[subjName]) {
      subjectBuckets[subjName] = {
        subject_id: subjId,
        subject_name: subjName,
        total_questions: 0,
        attempted_questions: 0,
        correct_answers: 0,
        incorrect_answers: 0,
        unanswered_questions: 0,
        marks_obtained: 0,
        time_spent_seconds: 0
      };
    }

    const sb = subjectBuckets[subjName];
    sb.total_questions += 1;

    const qTime = parseInt(answerTimeMap[q.id] || 0, 10) || 0;
    sb.time_spent_seconds += qTime;
    totalTimeSpent += qTime;

    const selected = answersMap[q.id];
    const isAttempted = Boolean(selected && String(selected).trim() !== '');
    const isCorrect = isAttempted && String(selected).toUpperCase() === String(q.correct_option).toUpperCase();

    if (!isAttempted) {
      unansweredCount += 1;
      sb.unanswered_questions += 1;
    } else if (isCorrect) {
      correctCount += 1;
      sb.attempted_questions += 1;
      sb.correct_answers += 1;
      sb.marks_obtained += 1;
    } else {
      wrongCount += 1;
      sb.attempted_questions += 1;
      sb.incorrect_answers += 1;
    }

    if (q.chapter_id) {
      if (!chapterBuckets[q.chapter_id]) {
        chapterBuckets[q.chapter_id] = {
          chapter_id: q.chapter_id,
          subject_id: subjId,
          total_questions: 0,
          attempted_count: 0,
          correct_count: 0,
          wrong_count: 0
        };
      }
      const cb = chapterBuckets[q.chapter_id];
      cb.total_questions += 1;
      if (isAttempted) {
        cb.attempted_count += 1;
        if (isCorrect) cb.correct_count += 1;
        else cb.wrong_count += 1;
      }
    }
  }

  const attemptedCount = correctCount + wrongCount;
  const accuracyPct = attemptedCount > 0 ? Number(((correctCount / attemptedCount) * 100).toFixed(2)) : 0;
  const effectiveTimeTaken = Math.max(parseInt(timeTakenSeconds || 0, 10), totalTimeSpent);
  const score = Number((correctCount * 1.0).toFixed(2));

  // If no per-question timing tracked, distribute test time proportionally across subjects
  if (totalTimeSpent === 0 && effectiveTimeTaken > 0 && totalQuestions > 0) {
    for (const sb of Object.values(subjectBuckets)) {
      sb.time_spent_seconds = Math.round((sb.total_questions / totalQuestions) * effectiveTimeTaken);
    }
  }

  const subjectBreakdownList = Object.values(subjectBuckets).map((sb) => {
    const acc = sb.attempted_questions > 0
      ? Number(((sb.correct_answers / sb.attempted_questions) * 100).toFixed(2))
      : 0;
    return {
      ...sb,
      accuracy_percentage: acc,
      classification: classifyAccuracy(acc, sb.attempted_questions, MIN_SAMPLE_FOR_CLASSIFICATION)
    };
  });

  // Insert or update results row keyed uniquely by (source_type, attempt_id)
  const existingRes = await txQuery(
    'SELECT id FROM results WHERE source_type = ? AND attempt_id = ? LIMIT 1',
    [sourceType, attemptId]
  );

  let resultId;
  if (existingRes.length > 0) {
    resultId = existingRes[0].id;
    await txQuery(
      `UPDATE results
       SET score = ?, correct_count = ?, wrong_count = ?, unanswered_count = ?,
           total_questions = ?, attempted_count = ?, accuracy_percentage = ?,
           time_taken_seconds = ?, subject_breakdown = ?
       WHERE id = ?`,
      [
        score, correctCount, wrongCount, unansweredCount,
        totalQuestions, attemptedCount, accuracyPct,
        effectiveTimeTaken, JSON.stringify(subjectBreakdownList), resultId
      ]
    );
  } else {
    const insRes = await txQuery(
      `INSERT INTO results (
        user_id, source_type, source_id, attempt_id, score,
        correct_count, wrong_count, unanswered_count,
        total_questions, attempted_count, accuracy_percentage,
        time_taken_seconds, subject_breakdown, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        userId, sourceType, sourceId, attemptId, score,
        correctCount, wrongCount, unansweredCount,
        totalQuestions, attemptedCount, accuracyPct,
        effectiveTimeTaken, JSON.stringify(subjectBreakdownList)
      ]
    );
    resultId = insRes.insertId;
  }

  // Persist attempt_subject_results
  for (const sb of subjectBreakdownList) {
    await txQuery(
      `INSERT INTO attempt_subject_results (
        result_id, user_id, subject_id, total_questions, attempted_count,
        correct_count, wrong_count, unanswered_count, marks_obtained,
        accuracy_percentage, time_spent_seconds, classification
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        total_questions = VALUES(total_questions),
        attempted_count = VALUES(attempted_count),
        correct_count = VALUES(correct_count),
        wrong_count = VALUES(wrong_count),
        unanswered_count = VALUES(unanswered_count),
        marks_obtained = VALUES(marks_obtained),
        accuracy_percentage = VALUES(accuracy_percentage),
        time_spent_seconds = VALUES(time_spent_seconds),
        classification = VALUES(classification)`,
      [
        resultId, userId, sb.subject_id, sb.total_questions, sb.attempted_questions,
        sb.correct_answers, sb.incorrect_answers, sb.unanswered_questions, sb.marks_obtained,
        sb.accuracy_percentage, sb.time_spent_seconds, sb.classification
      ]
    );
  }

  // Update cumulative student_chapter_performance
  for (const cb of Object.values(chapterBuckets)) {
    const existingChap = await txQuery(
      'SELECT * FROM student_chapter_performance WHERE user_id = ? AND chapter_id = ? LIMIT 1',
      [userId, cb.chapter_id]
    );

    const newTotal = (existingChap[0]?.total_questions || 0) + cb.total_questions;
    const newAttempted = (existingChap[0]?.attempted_count || 0) + cb.attempted_count;
    const newCorrect = (existingChap[0]?.correct_count || 0) + cb.correct_count;
    const newWrong = (existingChap[0]?.wrong_count || 0) + cb.wrong_count;
    const chapAcc = newAttempted > 0 ? Number(((newCorrect / newAttempted) * 100).toFixed(2)) : 0;
    const chapClass = classifyAccuracy(chapAcc, newAttempted, MIN_CHAPTER_SAMPLE);

    await txQuery(
      `INSERT INTO student_chapter_performance (
        user_id, subject_id, chapter_id, total_questions, attempted_count,
        correct_count, wrong_count, accuracy_percentage, classification
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        total_questions = VALUES(total_questions),
        attempted_count = VALUES(attempted_count),
        correct_count = VALUES(correct_count),
        wrong_count = VALUES(wrong_count),
        accuracy_percentage = VALUES(accuracy_percentage),
        classification = VALUES(classification)`,
      [userId, cb.subject_id, cb.chapter_id, newTotal, newAttempted, newCorrect, newWrong, chapAcc, chapClass]
    );
  }

  return {
    result_id: resultId,
    score,
    total_marks: totalQuestions,
    total_questions: totalQuestions,
    attempted_questions: attemptedCount,
    correct_count: correctCount,
    wrong_count: wrongCount,
    unanswered_count: unansweredCount,
    accuracy_percentage: accuracyPct,
    time_taken_seconds: effectiveTimeTaken,
    subject_breakdown: subjectBreakdownList
  };
}

/**
 * Reads full student performance analytics directly from MySQL tables.
 */
async function getStudentPerformanceOverview(userId) {
  const results = await query(
    `SELECT r.*,
            CASE
              WHEN r.source_type = 'institute_exam' THEN (SELECT title FROM institute_exams WHERE id = r.source_id LIMIT 1)
              ELSE (SELECT title FROM mock_tests WHERE id = r.source_id LIMIT 1)
            END AS test_title
     FROM results r
     WHERE r.user_id = ?
     ORDER BY r.created_at DESC`,
    [userId]
  );

  let totalScore = 0;
  let totalQuestions = 0;
  let totalAttempted = 0;
  let totalCorrect = 0;
  let totalWrong = 0;
  let totalUnattempted = 0;
  let totalTimeSpent = 0;

  for (const r of results) {
    const corr = r.correct_count || 0;
    const wrong = r.wrong_count || 0;
    const unans = r.unanswered_count || 0;
    const tq = r.total_questions || (corr + wrong + unans);
    const att = r.attempted_count || (corr + wrong);

    totalScore += parseFloat(r.score || 0);
    totalQuestions += tq;
    totalAttempted += att;
    totalCorrect += corr;
    totalWrong += wrong;
    totalUnattempted += unans;
    totalTimeSpent += r.time_taken_seconds || 0;
  }

  const overallAccuracy = totalAttempted > 0
    ? Number(((totalCorrect / totalAttempted) * 100).toFixed(2))
    : 0;

  // Subject-wise aggregation from attempt_subject_results
  const subjAggRows = await query(
    `SELECT s.name AS subject_name,
            SUM(asr.total_questions) AS total_questions,
            SUM(asr.attempted_count) AS attempted_questions,
            SUM(asr.correct_count) AS correct_answers,
            SUM(asr.wrong_count) AS incorrect_answers,
            SUM(asr.unanswered_count) AS unanswered_questions,
            SUM(asr.marks_obtained) AS marks_obtained,
            SUM(asr.time_spent_seconds) AS time_spent_seconds
     FROM attempt_subject_results asr
     JOIN subjects s ON asr.subject_id = s.id
     WHERE asr.user_id = ?
     GROUP BY s.name`,
    [userId]
  );

  const canonicalSubjects = ['Mathematics', 'Physics', 'Chemistry'];
  const subjMap = {};
  for (const name of canonicalSubjects) {
    subjMap[name] = {
      subject_name: name,
      total_questions: 0,
      attempted_questions: 0,
      correct_answers: 0,
      incorrect_answers: 0,
      unanswered_questions: 0,
      marks_obtained: 0,
      accuracy_percentage: 0,
      time_spent_seconds: 0,
      classification: 'Not enough data'
    };
  }

  for (const row of subjAggRows) {
    const norm = normalizeSubjectName(row.subject_name);
    if (!subjMap[norm]) {
      subjMap[norm] = {
        subject_name: norm,
        total_questions: 0,
        attempted_questions: 0,
        correct_answers: 0,
        incorrect_answers: 0,
        unanswered_questions: 0,
        marks_obtained: 0,
        accuracy_percentage: 0,
        time_spent_seconds: 0,
        classification: 'Not enough data'
      };
    }
    const target = subjMap[norm];
    target.total_questions += Number(row.total_questions || 0);
    target.attempted_questions += Number(row.attempted_questions || 0);
    target.correct_answers += Number(row.correct_answers || 0);
    target.incorrect_answers += Number(row.incorrect_answers || 0);
    target.unanswered_questions += Number(row.unanswered_questions || 0);
    target.marks_obtained += Number(row.marks_obtained || 0);
    target.time_spent_seconds += Number(row.time_spent_seconds || 0);
  }

  const subjectPerformance = Object.values(subjMap).map((s) => {
    const acc = s.attempted_questions > 0
      ? Number(((s.correct_answers / s.attempted_questions) * 100).toFixed(2))
      : 0;
    return {
      ...s,
      accuracy_percentage: acc,
      classification: classifyAccuracy(acc, s.attempted_questions, MIN_SAMPLE_FOR_CLASSIFICATION)
    };
  });

  const qualifiedSubjects = subjectPerformance
    .filter((s) => s.attempted_questions >= MIN_SAMPLE_FOR_CLASSIFICATION)
    .sort((a, b) => b.accuracy_percentage - a.accuracy_percentage);

  const strongestSubject = qualifiedSubjects.length > 0 ? qualifiedSubjects[0] : null;
  const weakestSubject = qualifiedSubjects.length > 0
    ? qualifiedSubjects[qualifiedSubjects.length - 1]
    : null;

  const areasRequiringImprovement = subjectPerformance.filter(
    (s) => s.classification === 'Needs Improvement' || s.classification === 'Weak'
  );

  // Chapter-wise accuracy
  const chapterRows = await query(
    `SELECT scp.*, c.name AS chapter_name, s.name AS subject_name
     FROM student_chapter_performance scp
     JOIN chapters c ON scp.chapter_id = c.id
     JOIN subjects s ON scp.subject_id = s.id
     WHERE scp.user_id = ?
     ORDER BY scp.accuracy_percentage ASC, scp.attempted_count DESC`,
    [userId]
  );

  const chapterAccuracy = chapterRows.map((ch) => ({
    chapter_id: ch.chapter_id,
    chapter_name: ch.chapter_name,
    subject_id: ch.subject_id,
    subject_name: normalizeSubjectName(ch.subject_name),
    total_questions: ch.total_questions,
    attempted_count: ch.attempted_count,
    correct_count: ch.correct_count,
    wrong_count: ch.wrong_count,
    accuracy_percentage: Number(ch.accuracy_percentage || 0),
    classification: ch.classification
  }));

  const recommendedChapters = chapterAccuracy
    .filter((c) => c.attempted_count > 0 && (c.accuracy_percentage < 70 || c.classification === 'Weak' || c.classification === 'Needs Improvement'))
    .slice(0, 5);

  const progressOverTime = [...results]
    .reverse()
    .slice(-12)
    .map((r) => {
      const att = r.attempted_count || ((r.correct_count || 0) + (r.wrong_count || 0));
      const acc = r.accuracy_percentage
        ? Number(r.accuracy_percentage)
        : (att > 0 ? Number((((r.correct_count || 0) / att) * 100).toFixed(2)) : 0);
      return {
        result_id: r.id,
        test_title: r.test_title || `${r.source_type.replace('_', ' ')} #${r.source_id}`,
        source_type: r.source_type,
        score: Number(r.score || 0),
        total_questions: r.total_questions || ((r.correct_count || 0) + (r.wrong_count || 0) + (r.unanswered_count || 0)),
        accuracy_percentage: acc,
        time_taken_seconds: r.time_taken_seconds || 0,
        date: r.created_at
      };
    });

  return {
    total_tests_attempted: results.length,
    total_score: Number(totalScore.toFixed(2)),
    total_marks: Number(totalScore.toFixed(2)),
    average_marks_per_test: results.length > 0 ? Number((totalScore / results.length).toFixed(2)) : 0,
    total_questions: totalQuestions,
    total_attempted_questions: totalAttempted,
    total_questions_attempted: totalAttempted,
    total_correct: totalCorrect,
    total_wrong: totalWrong,
    total_unattempted: totalUnattempted,
    total_time_spent_seconds: totalTimeSpent,
    average_time_per_question: totalAttempted > 0 ? Math.round(totalTimeSpent / totalAttempted) : 0,
    average_time_per_test: results.length > 0 ? Math.round(totalTimeSpent / results.length) : 0,
    overall_accuracy: `${overallAccuracy}%`,
    accuracy_percentage: overallAccuracy,
    min_sample_threshold: MIN_SAMPLE_FOR_CLASSIFICATION,
    subject_performance: subjectPerformance,
    strongest_subject: strongestSubject,
    weakest_subject: weakestSubject,
    areas_requiring_improvement: areasRequiringImprovement,
    chapter_accuracy: chapterAccuracy,
    recommended_chapters: recommendedChapters,
    performance_history: results.slice(0, 15).map((r) => ({
      ...r,
      test_title: r.test_title || `${r.source_type.replace('_', ' ')} #${r.source_id}`,
      subject_breakdown: typeof r.subject_breakdown === 'string'
        ? JSON.parse(r.subject_breakdown)
        : (r.subject_breakdown || [])
    })),
    progress_over_time: progressOverTime
  };
}

module.exports = {
  MIN_SAMPLE_FOR_CLASSIFICATION,
  MIN_CHAPTER_SAMPLE,
  normalizeSubjectName,
  classifyAccuracy,
  recordCompletedTestResult,
  getStudentPerformanceOverview
};
