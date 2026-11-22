const { query, initDatabase } = require('../backend/src/db/db');

async function testTeacherProfile(teacherId) {
  await initDatabase();

  const [teacher] = await query(`
    SELECT u.id, u.name as full_name, u.email, u.phone, u.role, u.state, u.district,
           u.created_at, u.is_active, COALESCE(u.teacher_status, 'APPROVED') as teacher_status,
           u.institute_name, u.qualification, u.experience_years, u.subjects_taught,
           u.admin_review_notes, u.reviewed_at,
           i.code as institute_code
    FROM users u
    LEFT JOIN institute_members im ON u.id = im.user_id
    LEFT JOIN institutes i ON im.institute_id = i.id
    WHERE u.id = ? AND u.role = 'teacher'
  `, [teacherId]);

  if (!teacher) {
    console.log('Teacher not found for ID:', teacherId);
    return;
  }

  // Teacher Exams
  const exams = await query(`
    SELECT ie.*,
           (SELECT COUNT(*) FROM exam_questions eq WHERE eq.exam_id = ie.id) as total_questions,
           (SELECT COUNT(*) FROM exam_participants ep WHERE ep.exam_id = ie.id) as students_joined,
           (SELECT COUNT(*) FROM exam_participants ep WHERE ep.exam_id = ie.id AND ep.status = 'submitted') as students_submitted
    FROM institute_exams ie
    WHERE ie.created_by = ?
    ORDER BY ie.created_at DESC
  `, [teacherId]);

  const [uniqueStudents] = await query(`
    SELECT COUNT(DISTINCT ep.student_id) as count
    FROM exam_participants ep
    JOIN institute_exams ie ON ep.exam_id = ie.id
    WHERE ie.created_by = ?
  `, [teacherId]);

  const [totalAttempts] = await query(`
    SELECT COUNT(ep.id) as count
    FROM exam_participants ep
    JOIN institute_exams ie ON ep.exam_id = ie.id
    WHERE ie.created_by = ?
  `, [teacherId]);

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
      status: dynStatus
    };
  });

  const profile = {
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
  };

  console.log('Teacher Profile Loaded Successfully:');
  console.log('Name:', profile.teacher.full_name);
  console.log('Stats:', profile.statistics);
  console.log('Exams count:', profile.exams.length);
  process.exit(0);
}

async function run() {
  await initDatabase();
  const [t] = await query("SELECT id FROM users WHERE role = 'teacher' LIMIT 1");
  if (t) await testTeacherProfile(t.id);
  else { console.log('No teacher in DB'); process.exit(0); }
}

run().catch(err => { console.error(err); process.exit(1); });
