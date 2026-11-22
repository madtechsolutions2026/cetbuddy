const express = require('express');
const router = express.Router();
const { query, withTransaction } = require('../db/db');
const { authenticateToken, requireRole } = require('../middleware/auth');

function safeParseJsonArray(val, fallback = []) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return fallback;
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : [String(parsed)];
    } catch (e) {
      return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  return fallback;
}

function formatPublicTutor(t, slotsCount = 0) {
  const subjectsList = safeParseJsonArray(t.subjects, ['Mathematics', 'Physics']);
  const languagesList = safeParseJsonArray(t.languages, ['English', 'Telugu']);
  const classesList = safeParseJsonArray(t.classes_taught, ['Intermediate 1st Year', 'Intermediate 2nd Year']);
  const categoriesList = safeParseJsonArray(t.categories, ['school', 'competitive']);
  const boardsList = safeParseJsonArray(t.boards_taught, ['CBSE', 'Telangana Board', 'AP Board']);
  const competitiveExamsList = safeParseJsonArray(t.competitive_exams_taught, ['AP EAPCET', 'TG EAPCET']);
  const availDays = safeParseJsonArray(t.available_days, []);
  const availSlots = safeParseJsonArray(t.available_time_slots, []);
  const generalAvail = safeParseJsonArray(t.availability, []);

  return {
    id: t.id,
    user_id: t.user_id,
    full_name: t.full_name || 'EAPCET Tutor',
    photo_url: t.profile_photo_url || t.photo_url || null,
    avatar_url: t.profile_photo_url || t.photo_url || null,
    headline: t.headline || 'Verified Tutor',
    bio: t.bio || t.introduction || 'Experienced faculty.',
    introduction: t.introduction || t.bio || '',
    qualification: t.qualification || t.qualifications || 'M.Sc / B.Tech',
    college_university: t.college_university || null,
    experience_years: Number(t.experience_years || 0),
    gender: t.gender || null,
    subjects_list: subjectsList,
    subjects: subjectsList.join(', '),
    classes_taught_list: classesList,
    classes_taught: classesList.join(', '),
    categories_list: categoriesList,
    categories: categoriesList.join(', '),
    boards_taught_list: boardsList,
    boards_taught: boardsList.join(', '),
    competitive_exams_list: competitiveExamsList,
    competitive_exams: competitiveExamsList.join(', '),
    languages_list: languagesList,
    languages: languagesList.join(', '),
    teaching_mode: String(t.teaching_mode || 'online').toUpperCase(),
    state: t.state || null,
    district: t.district || null,
    location: [t.district, t.state].filter(Boolean).join(', ') || t.service_location || t.preferred_location || 'Online',
    teaching_locations: t.service_location || t.preferred_location || [t.district, t.state].filter(Boolean).join(', ') || 'Online',
    availability: generalAvail.length > 0 ? generalAvail.join(', ') : (availDays.length > 0 ? `${availDays.join(', ')}` : 'Flexible'),
    available_days: availDays,
    available_time_slots: availSlots,
    demo_available: Boolean(t.demo_available !== 0),
    available_slots_count: Number(slotsCount || 0),
    expected_monthly_fee: Number(t.expected_monthly_fee || 3000),
    availability_status: String(t.availability_status || 'active').toLowerCase(),
    verification_status: String(t.verification_status || 'pending').toUpperCase(),
    verified_at: t.verified_at || null
  };
}

function getDayShortName(dateStr) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? '' : days[d.getDay()];
}

// ---------------------------------------------------------------------------
// 1. DYNAMIC FILTER OPTIONS FOR FIND A TUTOR
// ---------------------------------------------------------------------------
router.get('/filter-options', async (req, res) => {
  try {
    const rows = await query(
      `SELECT tp.subjects, tp.languages, tp.classes_taught, tp.categories, tp.boards_taught, tp.competitive_exams_taught,
              tp.state, tp.district, tp.qualification, tp.qualifications, tp.available_days, tp.available_time_slots
       FROM tutor_profiles tp
       JOIN users u ON tp.user_id = u.id
       WHERE tp.verification_status = 'approved' AND u.is_active = 1`
    );

    const subjects = new Set(['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Science', 'Social Studies']);
    const languages = new Set(['English', 'Telugu', 'Hindi']);
    const classes = new Set(['Nursery', 'LKG', 'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Intermediate 1st Year', 'Intermediate 2nd Year', 'EAPCET Long Term']);
    const boards = new Set(['CBSE', 'ICSE', 'Telangana Board', 'AP Board', 'State Board']);
    const competitiveExams = new Set(['AP EAPCET', 'TG EAPCET', 'JEE Main', 'JEE Advanced', 'NEET']);
    const states = new Set(['AP', 'TS']);
    const districts = new Set();
    const qualifications = new Set();
    const days = new Set(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    const timeSlots = new Set();

    rows.forEach((r) => {
      safeParseJsonArray(r.subjects).forEach((s) => subjects.add(s));
      safeParseJsonArray(r.languages).forEach((l) => languages.add(l));
      safeParseJsonArray(r.classes_taught).forEach((c) => classes.add(c));
      safeParseJsonArray(r.boards_taught).forEach((b) => boards.add(b));
      safeParseJsonArray(r.competitive_exams_taught).forEach((ce) => competitiveExams.add(ce));
      safeParseJsonArray(r.available_days).forEach((d) => days.add(d));
      safeParseJsonArray(r.available_time_slots).forEach((ts) => timeSlots.add(ts));
      if (r.state) states.add(r.state);
      if (r.district) districts.add(r.district);
      if (r.qualification) qualifications.add(r.qualification);
      if (r.qualifications) qualifications.add(r.qualifications);
    });

    res.json({
      success: true,
      options: {
        categories: ['School & Intermediate', 'Competitive Exams'],
        subjects: Array.from(subjects),
        languages: Array.from(languages),
        classes_taught: Array.from(classes),
        boards_taught: Array.from(boards),
        competitive_exams: Array.from(competitiveExams),
        school_classes: [
          'All Classes',
          'Nursery - UKG',
          'Class 1 - 5',
          'Class 6 - 8',
          'Class 9 - 10',
          'Class 11 / Inter 1st Year',
          'Class 12 / Inter 2nd Year'
        ],
        school_boards: ['All Boards', 'CBSE', 'ICSE', 'Telangana Board', 'AP Board', 'State Board'],
        school_subjects: ['All Subjects', 'Mathematics', 'Science', 'Physics', 'Chemistry', 'Biology', 'English', 'Social Studies'],
        competitive_exams_list: ['All Exams', 'AP EAPCET', 'TG EAPCET', 'JEE Main', 'JEE Advanced', 'NEET'],
        competitive_subjects: ['All Subjects', 'Mathematics', 'Physics', 'Chemistry', 'Biology / Botany / Zoology'],
        states: Array.from(states),
        districts: Array.from(districts),
        qualifications: Array.from(qualifications),
        days: Array.from(days),
        time_slots: Array.from(timeSlots)
      }
    });
  } catch (err) {
    console.error('Tutor filter options error:', err);
    res.status(500).json({ success: false, message: 'Failed loading filter options.' });
  }
});

// ---------------------------------------------------------------------------
// 2. STUDENT: BROWSE APPROVED TUTORS WITH ALL 12 ADVANCED FILTERS & SORTING
// ---------------------------------------------------------------------------
router.get('/', async (req, res) => {
  try {
    const {
      category,
      board,
      exam,
      competitive_exam,
      subject,
      location,
      state,
      district,
      gender,
      qualification,
      min_experience,
      experience,
      class_level,
      language,
      mode,
      day,
      time_slot,
      search,
      sort = 'experience_desc'
    } = req.query;

    let sql = `
      SELECT tp.*, u.name as full_name,
             (SELECT COUNT(*) FROM tutor_availability_slots s
              WHERE s.tutor_id = tp.user_id AND s.status = 'available' AND s.slot_date >= CURDATE()) AS available_slots_count
      FROM tutor_profiles tp
      JOIN users u ON tp.user_id = u.id
      WHERE tp.verification_status = 'approved' AND u.is_active = 1 AND tp.availability_status = 'active'
    `;
    const params = [];

    if (state && state !== 'All') {
      const s = String(state).toUpperCase().trim();
      if (s === 'ANDHRA PRADESH' || s === 'AP') {
        sql += ' AND UPPER(COALESCE(tp.state, u.state, "")) IN ("AP", "ANDHRA PRADESH")';
      } else if (s === 'TELANGANA' || s === 'TS' || s === 'TG') {
        sql += ' AND UPPER(COALESCE(tp.state, u.state, "")) IN ("TS", "TG", "TELANGANA")';
      } else {
        sql += ' AND UPPER(COALESCE(tp.state, u.state, "")) = ?';
        params.push(s);
      }
    }
    if (district && district !== 'All') {
      sql += ' AND LOWER(COALESCE(tp.district, u.district, "")) LIKE ?';
      params.push(`%${String(district).toLowerCase().trim()}%`);
    }
    if (location) {
      const loc = `%${String(location).trim()}%`;
      sql += ' AND (tp.preferred_location LIKE ? OR tp.service_location LIKE ? OR tp.district LIKE ? OR tp.state LIKE ?)';
      params.push(loc, loc, loc, loc);
    }
    if (gender && String(gender).toLowerCase() !== 'any' && String(gender).toLowerCase() !== 'all') {
      sql += ' AND LOWER(COALESCE(tp.gender, "")) = ?';
      params.push(String(gender).toLowerCase().trim());
    }
    if (qualification && qualification !== 'All') {
      const qPat = `%${String(qualification).trim()}%`;
      sql += ' AND (tp.qualification LIKE ? OR tp.qualifications LIKE ? OR tp.college_university LIKE ?)';
      params.push(qPat, qPat, qPat);
    }
    const minExp = parseInt(min_experience || experience || '', 10);
    if (!Number.isNaN(minExp) && minExp > 0) {
      sql += ' AND tp.experience_years >= ?';
      params.push(minExp);
    }
    if (mode && ['online', 'offline', 'both'].includes(String(mode).toLowerCase())) {
      const m = String(mode).toLowerCase();
      if (m !== 'both') {
        sql += ' AND (tp.teaching_mode = ? OR tp.teaching_mode = "both")';
        params.push(m);
      }
    }
    if (search) {
      const pat = `%${String(search).trim()}%`;
      sql += ' AND (u.name LIKE ? OR tp.headline LIKE ? OR tp.bio LIKE ? OR tp.qualification LIKE ? OR tp.college_university LIKE ? OR tp.district LIKE ? OR tp.service_location LIKE ?)';
      params.push(pat, pat, pat, pat, pat, pat, pat);
    }

    const tutors = await query(sql, params);

    // Fetch upcoming available slots to also match day/time_slot filters accurately
    const allOpenSlots = await query(
      `SELECT tutor_id, slot_date, start_time, end_time
       FROM tutor_availability_slots
       WHERE status = 'available' AND slot_date >= CURDATE()`
    );
    const slotsByTutor = {};
    for (const s of allOpenSlots) {
      if (!slotsByTutor[s.tutor_id]) slotsByTutor[s.tutor_id] = [];
      slotsByTutor[s.tutor_id].push(s);
    }

    // Apply JSON array filters cleanly (subject, class_level, language, day, time_slot, category, board, exam)
    let filtered = tutors.filter((t) => {
      const subjList = safeParseJsonArray(t.subjects).map((s) => s.toLowerCase());
      const langList = safeParseJsonArray(t.languages).map((l) => l.toLowerCase());
      const clsList = safeParseJsonArray(t.classes_taught).map((c) => c.toLowerCase());
      const dayList = safeParseJsonArray(t.available_days).map((d) => d.toLowerCase());
      const timeList = safeParseJsonArray(t.available_time_slots).map((ts) => ts.toLowerCase());
      const catList = safeParseJsonArray(t.categories, ['school', 'competitive']).map((c) => c.toLowerCase());
      const boardList = safeParseJsonArray(t.boards_taught).map((b) => b.toLowerCase());
      const examList = safeParseJsonArray(t.competitive_exams_taught).map((e) => e.toLowerCase());
      const tutorSlots = slotsByTutor[t.user_id] || [];

      if (category && category !== 'All') {
        const catNeedle = String(category).toLowerCase().trim();
        if (catNeedle.includes('school')) {
          if (!catList.some((c) => c.includes('school'))) return false;
        } else if (catNeedle.includes('comp') || catNeedle.includes('entrance')) {
          if (!catList.some((c) => c.includes('competitive') || c.includes('entrance'))) return false;
        }
      }

      if (board && board !== 'All' && board !== 'All Boards') {
        const needle = String(board).toLowerCase().trim();
        if (!boardList.some((b) => b.includes(needle) || needle.includes(b))) {
          return false;
        }
      }

      const activeExam = exam || competitive_exam;
      if (activeExam && activeExam !== 'All' && activeExam !== 'All Exams') {
        const needle = String(activeExam).toLowerCase().trim();
        if (!examList.some((e) => e.includes(needle) || needle.includes(e))) {
          return false;
        }
      }

      if (subject && subject !== 'All') {
        const needle = String(subject).toLowerCase().trim();
        const normNeedle = needle === 'maths' ? 'math' : needle;
        if (!subjList.some((s) => s.includes(normNeedle) || s.includes(needle))) {
          return false;
        }
      }
      if (class_level && class_level !== 'All') {
        const needle = String(class_level).toLowerCase().trim();
        if (!clsList.some((c) => c.includes(needle))) {
          return false;
        }
      }
      if (language && language !== 'All') {
        const needle = String(language).toLowerCase().trim();
        if (!langList.some((l) => l.includes(needle))) {
          return false;
        }
      }
      if (day && day !== 'All') {
        const needle = String(day).toLowerCase().trim().slice(0, 3);
        const matchesPrefDay = dayList.some((d) => d.slice(0, 3) === needle);
        const matchesOpenSlot = tutorSlots.some((s) => getDayShortName(s.slot_date).toLowerCase() === needle);
        if (!matchesPrefDay && !matchesOpenSlot) {
          return false;
        }
      }
      if (time_slot && time_slot !== 'All') {
        const needle = String(time_slot).toLowerCase().trim();
        const matchesPrefTime = timeList.some((ts) => ts.includes(needle));
        const matchesSlotTime = tutorSlots.some((s) =>
          `${String(s.start_time).slice(0, 5)}-${String(s.end_time).slice(0, 5)}`.toLowerCase().includes(needle)
        );
        if (!matchesPrefTime && !matchesSlotTime) {
          return false;
        }
      }
      return true;
    });

    // Sort results
    if (sort === 'experience_asc') {
      filtered.sort((a, b) => (a.experience_years || 0) - (b.experience_years || 0));
    } else if (sort === 'availability') {
      filtered.sort((a, b) => (b.available_slots_count || 0) - (a.available_slots_count || 0));
    } else if (sort === 'fee_asc') {
      filtered.sort((a, b) => Number(a.expected_monthly_fee || 0) - Number(b.expected_monthly_fee || 0));
    } else {
      filtered.sort((a, b) => (b.experience_years || 0) - (a.experience_years || 0));
    }

    const formatted = filtered.map((t) => formatPublicTutor(t, t.available_slots_count));
    res.json({ success: true, count: formatted.length, total: formatted.length, tutors: formatted });
  } catch (err) {
    console.error('Browse tutors error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching tutors.' });
  }
});

// ---------------------------------------------------------------------------
// 3. STUDENT: MY REQUESTS & MY DEMO BOOKINGS
// ---------------------------------------------------------------------------
router.get('/my/requests', authenticateToken, async (req, res) => {
  try {
    const requests = await query(
      `SELECT tr.*, u.name as tutor_name,
              tp.headline as tutor_headline, tp.expected_monthly_fee
       FROM tutor_requests tr
       JOIN users u ON tr.tutor_id = u.id
       LEFT JOIN tutor_profiles tp ON tr.tutor_id = tp.user_id
       WHERE tr.student_id = ?
       ORDER BY tr.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, count: requests.length, requests });
  } catch (err) {
    console.error('Get my requests error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching your requests.' });
  }
});

router.get('/my/demo-bookings', authenticateToken, async (req, res) => {
  try {
    const bookings = await query(
      `SELECT db.*, u.name as tutor_name, tp.qualification as tutor_qualification,
              tp.teaching_mode, tp.profile_photo_url, tp.photo_url
       FROM demo_bookings db
       JOIN users u ON db.tutor_id = u.id
       LEFT JOIN tutor_profiles tp ON db.tutor_id = tp.user_id
       WHERE db.student_id = ?
       ORDER BY db.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, count: bookings.length, bookings });
  } catch (err) {
    console.error('Student demo bookings error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching demo bookings.' });
  }
});

// Student cancels own demo booking
router.post('/demo-bookings/:bookingId/cancel', authenticateToken, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.bookingId, 10);
    const outcome = await withTransaction(async (txQuery) => {
      const [booking] = await txQuery(
        'SELECT * FROM demo_bookings WHERE id = ? AND student_id = ? FOR UPDATE',
        [bookingId, req.user.id]
      );
      if (!booking) return { notFound: true };
      if (['COMPLETED', 'DEMO_SUCCESSFUL', 'DEMO_FAILED', 'CANCELLED'].includes(booking.status)) {
        return { invalidState: 'Booking is already finalized or cancelled.' };
      }

      await txQuery("UPDATE demo_bookings SET status = 'CANCELLED', updated_at = NOW() WHERE id = ?", [bookingId]);
      if (booking.slot_id) {
        await txQuery(
          "UPDATE tutor_availability_slots SET status = 'available' WHERE id = ? AND slot_date >= CURDATE()",
          [booking.slot_id]
        );
      }

      await txQuery(
        `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
         VALUES (?, ?, ?, 'demo_booking', ?, 0)`,
        [
          booking.tutor_id,
          'Demo Booking Cancelled by Student',
          `${req.user.name} cancelled the demo booking for ${booking.subject} on ${String(booking.booking_date).slice(0, 10)}.`,
          bookingId
        ]
      );
      return { ok: true };
    });

    if (outcome.notFound) return res.status(404).json({ success: false, message: 'Demo booking not found.' });
    if (outcome.invalidState) return res.status(400).json({ success: false, message: outcome.invalidState });
    res.json({ success: true, message: 'Demo booking cancelled and slot released.' });
  } catch (err) {
    console.error('Cancel demo error:', err);
    res.status(500).json({ success: false, message: 'Failed cancelling demo booking.' });
  }
});

// Student responds to a tutor's proposed reschedule
router.post('/demo-bookings/:bookingId/respond-reschedule', authenticateToken, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.bookingId, 10);
    const { accept } = req.body;

    const outcome = await withTransaction(async (txQuery) => {
      const [booking] = await txQuery(
        'SELECT * FROM demo_bookings WHERE id = ? AND student_id = ? FOR UPDATE',
        [bookingId, req.user.id]
      );
      if (!booking) return { notFound: true };
      if (booking.status !== 'RESCHEDULE_REQUESTED') {
        return { invalidState: 'Booking is not awaiting reschedule response.' };
      }

      if (accept) {
        await txQuery(
          `UPDATE demo_bookings
           SET status = 'ACCEPTED',
               booking_date = COALESCE(proposed_date, booking_date),
               start_time = COALESCE(proposed_start_time, start_time),
               end_time = COALESCE(proposed_end_time, end_time),
               decided_at = NOW()
           WHERE id = ?`,
          [bookingId]
        );
        await txQuery(
          `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
           VALUES (?, 'Rescheduled Demo Confirmed', ?, 'demo_booking', ?, 0)`,
          [booking.tutor_id, `${req.user.name} confirmed the proposed reschedule time.`, bookingId]
        );
      } else {
        await txQuery("UPDATE demo_bookings SET status = 'CANCELLED' WHERE id = ?", [bookingId]);
        if (booking.slot_id) {
          await txQuery("UPDATE tutor_availability_slots SET status = 'available' WHERE id = ?", [booking.slot_id]);
        }
        await txQuery(
          `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
           VALUES (?, 'Reschedule Declined', ?, 'demo_booking', ?, 0)`,
          [booking.tutor_id, `${req.user.name} declined the proposed reschedule and cancelled the demo.`, bookingId]
        );
      }
      return { ok: true };
    });

    if (outcome.notFound) return res.status(404).json({ success: false, message: 'Demo booking not found.' });
    if (outcome.invalidState) return res.status(400).json({ success: false, message: outcome.invalidState });
    res.json({ success: true, message: accept ? 'Rescheduled demo confirmed.' : 'Demo cancelled.' });
  } catch (err) {
    console.error('Respond reschedule error:', err);
    res.status(500).json({ success: false, message: 'Failed responding to reschedule.' });
  }
});

// ---------------------------------------------------------------------------
// 4. TUTOR DASHBOARD, PROFILE, AVAILABILITY SLOTS & DEMO WORKFLOW (TUTOR ONLY)
// ---------------------------------------------------------------------------
router.get('/dashboard/overview', authenticateToken, requireRole(['tutor', 'admin']), async (req, res) => {
  try {
    const tutorId = req.user.id;
    const [tp] = await query('SELECT * FROM tutor_profiles WHERE user_id = ?', [tutorId]);

    const requests = await query(
      `SELECT tr.*, u.name as student_name, u.email as raw_student_email, u.phone as raw_student_phone
       FROM tutor_requests tr
       JOIN users u ON tr.student_id = u.id
       WHERE tr.tutor_id = ?
       ORDER BY tr.created_at DESC`,
      [tutorId]
    );

    // Privacy rule: hide student email/phone while request is pending/rejected
    const sanitizedRequests = requests.map((r) => {
      const isAccepted = String(r.status).toLowerCase() === 'accepted';
      return {
        ...r,
        student_email: isAccepted ? r.raw_student_email : 'Hidden until accepted',
        student_phone: isAccepted ? (r.raw_student_phone || 'Not provided') : 'Hidden until accepted',
        raw_student_email: undefined,
        raw_student_phone: undefined
      };
    });

    const pendingRequests = sanitizedRequests.filter((r) => r.status === 'pending');
    const acceptedRequests = sanitizedRequests.filter((r) => r.status === 'accepted');

    const demoBookings = await query(
      'SELECT status, demo_result FROM demo_bookings WHERE tutor_id = ?',
      [tutorId]
    );
    const [openSlots] = await query(
      "SELECT COUNT(*) AS cnt FROM tutor_availability_slots WHERE tutor_id = ? AND status = 'available' AND slot_date >= CURDATE()",
      [tutorId]
    );
    const [unreadNotifs] = await query(
      'SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0 AND read_at IS NULL',
      [tutorId]
    );

    const commissions = await query('SELECT * FROM tutor_commissions WHERE tutor_id = ?', [tutorId]);
    let totalEarnings = 0;
    let dueCommission = 0;
    commissions.forEach((c) => {
      totalEarnings += parseFloat(c.tutor_amount || 0);
      if (c.status === 'due') dueCommission += parseFloat(c.platform_commission_amount || 0);
    });

    res.json({
      success: true,
      profile: tp ? formatPublicTutor({ ...tp, full_name: req.user.name }, openSlots?.cnt || 0) : null,
      stats: {
        total_requests: sanitizedRequests.length,
        pending_count: pendingRequests.length,
        accepted_count: acceptedRequests.length,
        demo_total_count: demoBookings.length,
        demo_pending_count: demoBookings.filter((d) => d.status === 'PENDING').length,
        demo_accepted_count: demoBookings.filter((d) => d.status === 'ACCEPTED').length,
        demo_completed_count: demoBookings.filter((d) => ['COMPLETED', 'DEMO_SUCCESSFUL', 'DEMO_FAILED'].includes(d.status)).length,
        available_slots_count: openSlots?.cnt || 0,
        unread_notifications: unreadNotifs?.cnt || 0,
        total_earnings: totalEarnings,
        due_commission: dueCommission
      },
      requests: sanitizedRequests,
      pending_requests: pendingRequests,
      accepted_students: acceptedRequests
    });
  } catch (err) {
    console.error('Tutor dashboard overview error:', err);
    res.status(500).json({ success: false, message: 'Failed loading tutor dashboard.' });
  }
});

// Tutor updates availability status (active / inactive)
router.put('/availability-status', authenticateToken, requireRole(['tutor', 'admin']), async (req, res) => {
  try {
    const tutorId = req.user.id;
    const { availability_status } = req.body;
    const status = String(availability_status || '').toLowerCase().trim();
    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be active or inactive.' });
    }
    await query('UPDATE tutor_profiles SET availability_status = ? WHERE user_id = ?', [status, tutorId]);
    res.json({
      success: true,
      message: `Availability status updated to ${status}.`,
      availability_status: status
    });
  } catch (err) {
    console.error('Update tutor availability error:', err);
    res.status(500).json({ success: false, message: 'Failed updating availability status.' });
  }
});

// Tutor updates own profile, subjects & general availability
router.put('/profile', authenticateToken, requireRole(['tutor', 'admin']), async (req, res) => {
  try {
    const tutorId = req.user.id;
    const {
      full_name,
      phone,
      qualification,
      college_university,
      experience_years,
      subjects,
      languages,
      classes_taught,
      teaching_mode,
      state,
      district,
      preferred_location,
      gender,
      headline,
      bio,
      introduction,
      available_days,
      available_time_slots,
      demo_available,
      expected_monthly_fee
    } = req.body;

    if (full_name || phone || state || district) {
      await query(
        `UPDATE users
         SET name = COALESCE(?, name),
             phone = COALESCE(?, phone),
             state = COALESCE(?, state),
             district = COALESCE(?, district)
         WHERE id = ?`,
        [
          full_name ? String(full_name).trim() : null,
          phone ? String(phone).trim() : null,
          state ? String(state).toUpperCase().trim() : null,
          district ? String(district).trim() : null,
          tutorId
        ]
      );
    }

    const toJsonOrNull = (val) => {
      if (val === undefined) return null;
      return JSON.stringify(safeParseJsonArray(val));
    };

    await query(
      `UPDATE tutor_profiles
       SET qualification = COALESCE(?, qualification),
           qualifications = COALESCE(?, qualifications),
           college_university = COALESCE(?, college_university),
           experience_years = COALESCE(?, experience_years),
           subjects = COALESCE(?, subjects),
           languages = COALESCE(?, languages),
           classes_taught = COALESCE(?, classes_taught),
           teaching_mode = COALESCE(?, teaching_mode),
           state = COALESCE(?, state),
           district = COALESCE(?, district),
           preferred_location = COALESCE(?, preferred_location),
           service_location = COALESCE(?, service_location),
           gender = COALESCE(?, gender),
           headline = COALESCE(?, headline),
           bio = COALESCE(?, bio),
           introduction = COALESCE(?, introduction),
           available_days = COALESCE(?, available_days),
           available_time_slots = COALESCE(?, available_time_slots),
           demo_available = COALESCE(?, demo_available),
           expected_monthly_fee = COALESCE(?, expected_monthly_fee),
           updated_at = NOW()
       WHERE user_id = ?`,
      [
        qualification || null,
        qualification || null,
        college_university || null,
        experience_years !== undefined ? parseInt(experience_years, 10) : null,
        toJsonOrNull(subjects),
        toJsonOrNull(languages),
        toJsonOrNull(classes_taught),
        teaching_mode && ['online', 'offline', 'both'].includes(String(teaching_mode).toLowerCase())
          ? String(teaching_mode).toLowerCase()
          : null,
        state ? String(state).toUpperCase().trim() : null,
        district || null,
        preferred_location || district || null,
        district || preferred_location || null,
        gender && ['male', 'female', 'other'].includes(String(gender).toLowerCase()) ? String(gender).toLowerCase() : null,
        headline || null,
        bio || null,
        introduction || bio || null,
        toJsonOrNull(available_days),
        toJsonOrNull(available_time_slots),
        demo_available !== undefined ? (demo_available ? 1 : 0) : null,
        expected_monthly_fee !== undefined ? parseFloat(expected_monthly_fee) : null,
        tutorId
      ]
    );

    const [updated] = await query('SELECT tp.*, u.name as full_name FROM tutor_profiles tp JOIN users u ON tp.user_id = u.id WHERE tp.user_id = ?', [tutorId]);
    res.json({
      success: true,
      message: 'Tutor profile updated successfully.',
      profile: updated ? formatPublicTutor(updated) : null
    });
  } catch (err) {
    console.error('Update tutor profile error:', err);
    res.status(500).json({ success: false, message: 'Failed updating tutor profile.' });
  }
});

// Tutor Availability Slots CRUD
router.get('/slots', authenticateToken, requireRole(['tutor', 'admin']), async (req, res) => {
  try {
    const slots = await query(
      `SELECT s.*, db.id as booking_id, db.status as booking_status, u.name as booked_student_name
       FROM tutor_availability_slots s
       LEFT JOIN demo_bookings db ON db.slot_id = s.id AND db.status IN ('PENDING','ACCEPTED','RESCHEDULE_REQUESTED')
       LEFT JOIN users u ON db.student_id = u.id
       WHERE s.tutor_id = ?
       ORDER BY s.slot_date ASC, s.start_time ASC`,
      [req.user.id]
    );
    res.json({ success: true, count: slots.length, slots });
  } catch (err) {
    console.error('List tutor slots error:', err);
    res.status(500).json({ success: false, message: 'Failed loading availability slots.' });
  }
});

router.post('/slots', authenticateToken, requireRole(['tutor', 'admin']), async (req, res) => {
  try {
    const { slot_date, start_time, end_time, is_demo_slot = true } = req.body;
    if (!slot_date || !start_time || !end_time) {
      return res.status(400).json({ success: false, message: 'slot_date, start_time, and end_time are required.' });
    }
    if (String(end_time) <= String(start_time)) {
      return res.status(400).json({ success: false, message: 'end_time must be after start_time.' });
    }

    // Check overlapping slots on the same date
    const overlap = await query(
      `SELECT id FROM tutor_availability_slots
       WHERE tutor_id = ? AND slot_date = ? AND status != 'cancelled'
         AND NOT (end_time <= ? OR start_time >= ?)`,
      [req.user.id, slot_date, start_time, end_time]
    );
    if (overlap.length > 0) {
      return res.status(409).json({ success: false, message: 'This time slot overlaps with an existing slot.' });
    }

    const ins = await query(
      `INSERT INTO tutor_availability_slots (tutor_id, slot_date, start_time, end_time, is_demo_slot, status)
       VALUES (?, ?, ?, ?, ?, 'available')
       ON DUPLICATE KEY UPDATE status = 'available', is_demo_slot = VALUES(is_demo_slot)`,
      [req.user.id, slot_date, start_time, end_time, is_demo_slot ? 1 : 0]
    );

    res.status(201).json({
      success: true,
      message: 'Availability slot created successfully.',
      slot_id: ins.insertId
    });
  } catch (err) {
    console.error('Create tutor slot error:', err);
    res.status(500).json({ success: false, message: 'Failed creating availability slot.' });
  }
});

router.put('/slots/:slotId', authenticateToken, requireRole(['tutor', 'admin']), async (req, res) => {
  try {
    const slotId = parseInt(req.params.slotId, 10);
    const { slot_date, start_time, end_time, is_demo_slot, status } = req.body;

    const [slot] = await query('SELECT * FROM tutor_availability_slots WHERE id = ? AND tutor_id = ?', [slotId, req.user.id]);
    if (!slot) return res.status(404).json({ success: false, message: 'Slot not found.' });
    if (slot.status === 'booked') {
      return res.status(400).json({ success: false, message: 'Cannot modify a slot with an active booking.' });
    }

    await query(
      `UPDATE tutor_availability_slots
       SET slot_date = COALESCE(?, slot_date),
           start_time = COALESCE(?, start_time),
           end_time = COALESCE(?, end_time),
           is_demo_slot = COALESCE(?, is_demo_slot),
           status = COALESCE(?, status)
       WHERE id = ?`,
      [
        slot_date || null,
        start_time || null,
        end_time || null,
        is_demo_slot !== undefined ? (is_demo_slot ? 1 : 0) : null,
        status && ['available', 'cancelled'].includes(status) ? status : null,
        slotId
      ]
    );
    res.json({ success: true, message: 'Availability slot updated.' });
  } catch (err) {
    console.error('Update slot error:', err);
    res.status(500).json({ success: false, message: 'Failed updating slot.' });
  }
});

router.delete('/slots/:slotId', authenticateToken, requireRole(['tutor', 'admin']), async (req, res) => {
  try {
    const slotId = parseInt(req.params.slotId, 10);
    const [slot] = await query('SELECT * FROM tutor_availability_slots WHERE id = ? AND tutor_id = ?', [slotId, req.user.id]);
    if (!slot) return res.status(404).json({ success: false, message: 'Slot not found.' });
    if (slot.status === 'booked') {
      return res.status(400).json({ success: false, message: 'Booked slots cannot be deleted. Reject or cancel the demo booking first.' });
    }

    await query('DELETE FROM tutor_availability_slots WHERE id = ?', [slotId]);
    res.json({ success: true, message: 'Availability slot removed.' });
  } catch (err) {
    console.error('Delete slot error:', err);
    res.status(500).json({ success: false, message: 'Failed removing slot.' });
  }
});

// Tutor Demo Bookings List, Decision, & Completion Evaluation
router.get('/demo-bookings', authenticateToken, requireRole(['tutor', 'admin']), async (req, res) => {
  try {
    const rows = await query(
      `SELECT db.*, u.name as student_name, u.class_year as student_class_year,
              u.state as student_state, u.district as student_district,
              u.email as raw_student_email, u.phone as raw_student_phone
       FROM demo_bookings db
       JOIN users u ON db.student_id = u.id
       WHERE db.tutor_id = ?
       ORDER BY db.created_at DESC`,
      [req.user.id]
    );

    const bookings = rows.map((b) => {
      const unlocked = ['ACCEPTED', 'COMPLETED', 'DEMO_SUCCESSFUL', 'DEMO_FAILED'].includes(b.status);
      return {
        ...b,
        student_email: unlocked ? b.raw_student_email : 'Hidden until accepted',
        student_phone: unlocked ? (b.raw_student_phone || 'Not provided') : 'Hidden until accepted',
        raw_student_email: undefined,
        raw_student_phone: undefined
      };
    });

    res.json({ success: true, count: bookings.length, bookings });
  } catch (err) {
    console.error('Tutor demo bookings error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching demo bookings.' });
  }
});

router.post('/demo-bookings/:bookingId/decide', authenticateToken, requireRole(['tutor', 'admin']), async (req, res) => {
  try {
    const bookingId = parseInt(req.params.bookingId, 10);
    const { decision, action, proposed_date, proposed_start_time, proposed_end_time, reschedule_note, remarks } = req.body;
    const act = String(decision || action || '').toUpperCase().trim();

    if (!['ACCEPT', 'ACCEPTED', 'REJECT', 'REJECTED', 'RESCHEDULE', 'RESCHEDULE_REQUESTED'].includes(act)) {
      return res.status(400).json({ success: false, message: 'Decision must be ACCEPT, REJECT, or RESCHEDULE.' });
    }

    const outcome = await withTransaction(async (txQuery) => {
      const [booking] = await txQuery(
        'SELECT * FROM demo_bookings WHERE id = ? AND tutor_id = ? FOR UPDATE',
        [bookingId, req.user.id]
      );
      if (!booking) return { notFound: true };

      if (act === 'ACCEPT' || act === 'ACCEPTED') {
        await txQuery(
          "UPDATE demo_bookings SET status = 'ACCEPTED', tutor_remarks = COALESCE(?, tutor_remarks), decided_at = NOW() WHERE id = ?",
          [remarks || null, bookingId]
        );
        await txQuery(
          `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
           VALUES (?, ?, ?, 'demo_booking', ?, 0)`,
          [
            booking.student_id,
            'Demo Booking Accepted!',
            `${req.user.name} accepted your ${booking.subject} demo on ${String(booking.booking_date).slice(0, 10)} at ${String(booking.start_time).slice(0, 5)}.`,
            bookingId
          ]
        );
      } else if (act === 'REJECT' || act === 'REJECTED') {
        await txQuery(
          "UPDATE demo_bookings SET status = 'REJECTED', tutor_remarks = COALESCE(?, tutor_remarks), decided_at = NOW() WHERE id = ?",
          [remarks || null, bookingId]
        );
        if (booking.slot_id) {
          await txQuery(
            "UPDATE tutor_availability_slots SET status = 'available' WHERE id = ? AND slot_date >= CURDATE()",
            [booking.slot_id]
          );
        }
        await txQuery(
          `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
           VALUES (?, ?, ?, 'demo_booking', ?, 0)`,
          [
            booking.student_id,
            'Demo Request Declined',
            `${req.user.name} could not accept your ${booking.subject} demo request.${remarks ? ` Note: ${remarks}` : ''}`,
            bookingId
          ]
        );
      } else {
        if (!proposed_date || !proposed_start_time || !proposed_end_time) {
          return { badInput: 'proposed_date, proposed_start_time, and proposed_end_time are required for reschedule.' };
        }
        await txQuery(
          `UPDATE demo_bookings
           SET status = 'RESCHEDULE_REQUESTED',
               proposed_date = ?,
               proposed_start_time = ?,
               proposed_end_time = ?,
               reschedule_note = ?,
               decided_at = NOW()
           WHERE id = ?`,
          [proposed_date, proposed_start_time, proposed_end_time, reschedule_note || remarks || null, bookingId]
        );
        await txQuery(
          `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
           VALUES (?, ?, ?, 'demo_booking', ?, 0)`,
          [
            booking.student_id,
            'Tutor Proposed New Demo Time',
            `${req.user.name} proposed rescheduling your ${booking.subject} demo to ${proposed_date} (${String(proposed_start_time).slice(0, 5)}–${String(proposed_end_time).slice(0, 5)}).`,
            bookingId
          ]
        );
      }

      // Notify admins
      const admins = await txQuery("SELECT id FROM users WHERE role = 'admin'");
      for (const adm of admins) {
        await txQuery(
          `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
           VALUES (?, ?, ?, 'demo_admin', ?, 0)`,
          [
            adm.id,
            `Demo Booking #${bookingId} Updated`,
            `Tutor ${req.user.name} marked demo #${bookingId} (${booking.subject}) as ${act}.`,
            bookingId
          ]
        );
      }
      return { ok: true };
    });

    if (outcome.notFound) return res.status(404).json({ success: false, message: 'Demo booking not found.' });
    if (outcome.badInput) return res.status(400).json({ success: false, message: outcome.badInput });

    res.json({ success: true, message: 'Demo decision saved and notifications sent.' });
  } catch (err) {
    console.error('Decide demo error:', err);
    res.status(500).json({ success: false, message: 'Failed updating demo decision.' });
  }
});

router.post('/demo-bookings/:bookingId/complete', authenticateToken, requireRole(['tutor', 'admin']), async (req, res) => {
  try {
    const bookingId = parseInt(req.params.bookingId, 10);
    const { tutor_remarks = '', demo_result } = req.body;
    let normResult = String(demo_result || '').toUpperCase().trim();
    if (normResult !== 'DEMO_SUCCESSFUL' && normResult !== 'DEMO_FAILED') {
      normResult = 'PENDING';
    }

    const outcome = await withTransaction(async (txQuery) => {
      const [booking] = await txQuery(
        'SELECT * FROM demo_bookings WHERE id = ? AND tutor_id = ? FOR UPDATE',
        [bookingId, req.user.id]
      );
      if (!booking) return { notFound: true };
      if (!['ACCEPTED', 'COMPLETED', 'PENDING'].includes(booking.status)) {
        return { invalidState: `Cannot complete demo in current status: ${booking.status}` };
      }

      const initialFeedbackStatus = booking.student_feedback_result || 'PENDING';

      await txQuery(
        `UPDATE demo_bookings
         SET status = 'COMPLETED',
             demo_result = ?,
             tutor_remarks = ?,
             student_feedback_result = ?,
             completed_at = NOW(),
             updated_at = NOW()
         WHERE id = ?`,
        [normResult, tutor_remarks, initialFeedbackStatus, bookingId]
      );

      // Notify Student to submit feedback
      await txQuery(
        `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
         VALUES (?, ?, ?, 'demo_feedback_request', ?, 0)`,
        [
          booking.student_id,
          'Demo Class Completed – Please Share Feedback',
          `${req.user.name} marked your ${booking.subject} demo class as completed. Please share whether your demo was Successful or Not Successful!`,
          bookingId
        ]
      );

      // Notify Tutor
      await txQuery(
        `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
         VALUES (?, ?, ?, 'demo_result', ?, 0)`,
        [
          req.user.id,
          'Demo Marked Completed',
          `Demo booking #${bookingId} marked completed. Student has been notified to submit evaluation feedback.`,
          bookingId
        ]
      );

      // Notify Admins
      const admins = await txQuery("SELECT id FROM users WHERE role = 'admin'");
      for (const adm of admins) {
        await txQuery(
          `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
           VALUES (?, ?, ?, 'demo_admin', ?, 0)`,
          [
            adm.id,
            `Demo #${bookingId} Completed by Tutor`,
            `Tutor ${req.user.name} marked demo #${bookingId} (${booking.subject}) as completed. Awaiting student feedback.`,
            bookingId
          ]
        );
      }

      return { ok: true };
    });

    if (outcome.notFound) return res.status(404).json({ success: false, message: 'Demo booking not found.' });
    if (outcome.invalidState) return res.status(400).json({ success: false, message: outcome.invalidState });

    res.json({
      success: true,
      message: 'Demo class marked completed. Student notified to submit feedback.'
    });
  } catch (err) {
    console.error('Complete demo error:', err);
    res.status(500).json({ success: false, message: 'Failed completing demo.' });
  }
});

// Student submits demo evaluation feedback
router.post('/demo-bookings/:bookingId/feedback', authenticateToken, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.bookingId, 10);
    const { feedback_result, demo_result, rating, remarks } = req.body;

    let result = String(feedback_result || demo_result || '').toUpperCase().trim();
    if (result === 'DEMO_SUCCESSFUL') result = 'SUCCESSFUL';
    if (result === 'DEMO_FAILED') result = 'NOT_SUCCESSFUL';

    if (!['SUCCESSFUL', 'NOT_SUCCESSFUL'].includes(result)) {
      return res.status(400).json({ success: false, message: 'Demo result must be Successful or Not Successful.' });
    }

    const numRating = rating ? Math.min(5, Math.max(1, parseInt(rating, 10))) : null;
    const cleanRemarks = remarks ? String(remarks).trim() : null;

    const outcome = await withTransaction(async (txQuery) => {
      const [booking] = await txQuery(
        `SELECT db.*, tu.name as tutor_name, tu.email as tutor_email, su.name as student_name
         FROM demo_bookings db
         JOIN users tu ON db.tutor_id = tu.id
         JOIN users su ON db.student_id = su.id
         WHERE db.id = ? AND db.student_id = ? FOR UPDATE`,
        [bookingId, req.user.id]
      );
      if (!booking) return { notFound: true };

      // Prevent duplicate submissions unless admin reset to PENDING
      if (booking.student_feedback_result && booking.student_feedback_result !== 'PENDING') {
        return { alreadySubmitted: true };
      }

      const dbResult = result === 'SUCCESSFUL' ? 'DEMO_SUCCESSFUL' : 'DEMO_FAILED';

      await txQuery(
        `UPDATE demo_bookings
         SET student_feedback_result = ?,
             student_rating = ?,
             student_remarks = ?,
             feedback_submitted_at = NOW(),
             demo_result = ?,
             status = 'COMPLETED',
             completed_at = COALESCE(completed_at, NOW()),
             updated_at = NOW()
         WHERE id = ?`,
        [result, numRating, cleanRemarks, dbResult, bookingId]
      );

      const label = result === 'SUCCESSFUL' ? 'Successful' : 'Not Successful';

      // 1. Notify Tutor immediately
      await txQuery(
        `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
         VALUES (?, ?, ?, 'demo_feedback', ?, 0)`,
        [
          booking.tutor_id,
          `Student Demo Feedback: ${label}`,
          `${booking.student_name} evaluated the ${booking.subject} demo as "${label}".${cleanRemarks ? ` Remarks: "${cleanRemarks}"` : ''}${numRating ? ` (Rating: ${numRating}/5)` : ''}`,
          bookingId
        ]
      );

      // 2. Notify Admins
      const admins = await txQuery("SELECT id FROM users WHERE role = 'admin'");
      for (const adm of admins) {
        await txQuery(
          `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
           VALUES (?, ?, ?, 'demo_feedback', ?, 0)`,
          [
            adm.id,
            `Demo Feedback Submitted: ${label}`,
            `Student ${booking.student_name} (ID: ${booking.student_id}) submitted feedback for Tutor ${booking.tutor_name} (ID: ${booking.tutor_id}): ${label}.${cleanRemarks ? ` "${cleanRemarks}"` : ''}${numRating ? ` (${numRating}/5 stars)` : ''}`,
            bookingId
          ]
        );
      }

      return {
        success: true,
        booking,
        result,
        rating: numRating,
        remarks: cleanRemarks
      };
    });

    if (outcome.notFound) {
      return res.status(404).json({ success: false, message: 'Demo booking not found or does not belong to you.' });
    }
    if (outcome.alreadySubmitted) {
      return res.status(400).json({ success: false, message: 'Feedback has already been submitted for this demo.' });
    }

    res.json({
      success: true,
      message: 'Demo feedback submitted successfully. Tutor and Admin have been notified.',
      feedback: {
        student_feedback_result: outcome.result,
        student_rating: outcome.rating,
        student_remarks: outcome.remarks
      }
    });
  } catch (err) {
    console.error('Submit demo feedback error:', err);
    res.status(500).json({ success: false, message: 'Failed submitting demo feedback.' });
  }
});

// ---------------------------------------------------------------------------
// 5. TUITION REQUESTS & PERSISTENT IN-APP MESSAGING
// ---------------------------------------------------------------------------
router.post('/requests/:id/respond', authenticateToken, requireRole(['tutor', 'admin']), async (req, res) => {
  try {
    const requestId = parseInt(req.params.id, 10);
    const act = String(req.body.action || '').toLowerCase().trim();
    if (!['accept', 'reject'].includes(act)) {
      return res.status(400).json({ success: false, message: 'Action must be accept or reject.' });
    }

    const [tr] = await query(
      'SELECT * FROM tutor_requests WHERE id = ? AND tutor_id = ?',
      [requestId, req.user.id]
    );
    if (!tr) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    const newStatus = act === 'accept' ? 'accepted' : 'rejected';
    await withTransaction(async (txQuery) => {
      await txQuery('UPDATE tutor_requests SET status = ?, updated_at = NOW() WHERE id = ?', [newStatus, requestId]);

      if (act === 'accept') {
        const [tp] = await txQuery('SELECT expected_monthly_fee FROM tutor_profiles WHERE user_id = ?', [req.user.id]);
        const monthlyFee = parseFloat(tp?.expected_monthly_fee || 3000.00);
        const commissionAmount = monthlyFee * 0.50;
        const tutorAmount = monthlyFee * 0.50;

        await txQuery(
          `INSERT INTO tutor_commissions (
            tutor_request_id, tutor_id, student_id, first_month_fee,
            platform_commission_rate, platform_commission_amount, tutor_amount,
            status, terms_accepted_at, created_at
          ) VALUES (?, ?, ?, ?, 50.00, ?, ?, 'due', NOW(), NOW())
          ON DUPLICATE KEY UPDATE status = 'due'`,
          [requestId, req.user.id, tr.student_id, monthlyFee, commissionAmount, tutorAmount]
        );
      }

      await txQuery(
        `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
         VALUES (?, ?, ?, 'tutor_request', ?, 0)`,
        [
          tr.student_id,
          act === 'accept' ? 'Tutor Request Accepted' : 'Tutor Request Declined',
          `${req.user.name} ${act === 'accept' ? 'accepted' : 'declined'} your tuition request for ${tr.subject}.`,
          requestId
        ]
      );
    });

    res.json({
      success: true,
      message: `Request ${newStatus} successfully.`
    });
  } catch (err) {
    console.error('Respond request error:', err);
    res.status(500).json({ success: false, message: 'Failed responding to request.' });
  }
});

router.get('/conversations/list', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const isTutor = String(req.user.role).toLowerCase() === 'tutor';

    const sql = isTutor
      ? `SELECT tr.id as conversation_id, tr.id as request_id, tr.subject,
                u.id as participant_id, u.name as participant_name, 'student' as participant_role
         FROM tutor_requests tr
         JOIN users u ON tr.student_id = u.id
         WHERE tr.tutor_id = ? AND tr.status = 'accepted'`
      : `SELECT tr.id as conversation_id, tr.id as request_id, tr.subject,
                u.id as participant_id, u.name as participant_name, 'tutor' as participant_role
         FROM tutor_requests tr
         JOIN users u ON tr.tutor_id = u.id
         WHERE tr.student_id = ? AND tr.status = 'accepted'`;

    const convs = await query(sql, [userId]);
    res.json({ success: true, count: convs.length, conversations: convs });
  } catch (err) {
    console.error('Get conversations error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching conversations.' });
  }
});

router.get('/conversations/:convId/messages', authenticateToken, async (req, res) => {
  try {
    const reqId = parseInt(req.params.convId, 10);
    const [tr] = await query('SELECT * FROM tutor_requests WHERE id = ?', [reqId]);
    if (!tr || (tr.student_id !== req.user.id && tr.tutor_id !== req.user.id)) {
      return res.status(403).json({ success: false, message: 'Conversation not accessible.' });
    }

    const messages = await query(
      `SELECT tm.*, u.name as sender_name
       FROM tutor_messages tm
       JOIN users u ON tm.sender_id = u.id
       WHERE tm.request_id = ?
       ORDER BY tm.created_at ASC`,
      [reqId]
    );
    res.json({ success: true, count: messages.length, messages });
  } catch (err) {
    console.error('Get messages error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching messages.' });
  }
});

router.post('/conversations/:convId/messages', authenticateToken, async (req, res) => {
  try {
    const reqId = parseInt(req.params.convId, 10);
    const { message_text } = req.body;
    if (!message_text || !String(message_text).trim()) {
      return res.status(400).json({ success: false, message: 'message_text is required.' });
    }

    const [tr] = await query('SELECT * FROM tutor_requests WHERE id = ?', [reqId]);
    if (!tr || (tr.student_id !== req.user.id && tr.tutor_id !== req.user.id)) {
      return res.status(403).json({ success: false, message: 'Conversation not accessible.' });
    }

    const receiverId = tr.student_id === req.user.id ? tr.tutor_id : tr.student_id;
    const ins = await query(
      `INSERT INTO tutor_messages (request_id, sender_id, receiver_id, message_text)
       VALUES (?, ?, ?, ?)`,
      [reqId, req.user.id, receiverId, String(message_text).trim()]
    );
    const [saved] = await query(
      'SELECT tm.*, u.name as sender_name FROM tutor_messages tm JOIN users u ON tm.sender_id = u.id WHERE tm.id = ?',
      [ins.insertId]
    );
    res.status(201).json({ success: true, message: saved });
  } catch (err) {
    console.error('Send message error:', err);
    res.status(500).json({ success: false, message: 'Failed sending message.' });
  }
});

// ---------------------------------------------------------------------------
// 6. STUDENT: VIEW COMPLETE APPROVED TUTOR PROFILE + BOOK DEMO + TUITION REQ
// ---------------------------------------------------------------------------
router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(404).json({ success: false, message: 'Tutor not found.' });
    }

    const tutors = await query(
      `SELECT tp.*, u.name as full_name
       FROM tutor_profiles tp
       JOIN users u ON tp.user_id = u.id
       WHERE (tp.id = ? OR tp.user_id = ?)
         AND tp.verification_status = 'approved'
         AND u.is_active = 1`,
      [id, id]
    );
    if (!tutors || tutors.length === 0) {
      return res.status(404).json({ success: false, message: 'Verified tutor profile not found.' });
    }

    const t = tutors[0];
    const slots = await query(
      `SELECT id, slot_date, start_time, end_time, is_demo_slot, status
       FROM tutor_availability_slots
       WHERE tutor_id = ? AND status = 'available' AND slot_date >= CURDATE()
       ORDER BY slot_date ASC, start_time ASC`,
      [t.user_id]
    );

    res.json({
      success: true,
      tutor: {
        ...formatPublicTutor(t, slots.length),
        available_slots: slots
      }
    });
  } catch (err) {
    console.error('Get tutor error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching tutor profile.' });
  }
});

// Student books a demo slot with double-booking prevention (Transaction + FOR UPDATE)
router.post('/:id/demo-bookings', authenticateToken, requireRole('student'), async (req, res) => {
  try {
    const tutorIdOrProfileId = parseInt(req.params.id, 10);
    const studentId = req.user.id;
    const { slot_id, subject, class_level, booking_date, start_time, end_time, notes = '' } = req.body;

    if (!subject || !String(subject).trim() || !class_level || !String(class_level).trim()) {
      return res.status(400).json({ success: false, message: 'Subject and class level are required to book a demo.' });
    }

    const outcome = await withTransaction(async (txQuery) => {
      const [tp] = await txQuery(
        `SELECT tp.user_id, u.name as tutor_name, tp.verification_status, tp.availability_status
         FROM tutor_profiles tp
         JOIN users u ON tp.user_id = u.id
         WHERE (tp.id = ? OR tp.user_id = ?) AND u.is_active = 1
         LIMIT 1`,
        [tutorIdOrProfileId, tutorIdOrProfileId]
      );
      if (!tp || tp.verification_status !== 'approved') {
        return { notFound: 'Approved tutor not found.' };
      }
      if (String(tp.availability_status || 'active').toLowerCase() === 'inactive') {
        return { conflict: 'This tutor is currently not accepting new demo bookings.' };
      }

      const tutorUserId = tp.user_id;
      let targetDate = booking_date;
      let targetStart = start_time;
      let targetEnd = end_time;
      let lockedSlotId = slot_id ? parseInt(slot_id, 10) : null;

      if (lockedSlotId) {
        const [slot] = await txQuery(
          'SELECT * FROM tutor_availability_slots WHERE id = ? AND tutor_id = ? FOR UPDATE',
          [lockedSlotId, tutorUserId]
        );
        if (!slot) {
          return { notFound: 'Selected demo slot does not exist.' };
        }
        if (slot.status !== 'available') {
          return { conflict: 'This demo slot is no longer available. Please choose another slot.' };
        }
        targetDate = slot.slot_date;
        targetStart = slot.start_time;
        targetEnd = slot.end_time;
      } else {
        if (!targetDate || !targetStart || !targetEnd) {
          return { badInput: 'Please select an available demo slot (date and time).' };
        }
      }

      // Check existing active booking to prevent double-booking
      const existingBookings = await txQuery(
        `SELECT id FROM demo_bookings
         WHERE tutor_id = ?
           AND (
             (? IS NOT NULL AND slot_id = ?)
             OR (booking_date = ? AND NOT (end_time <= ? OR start_time >= ?))
           )
           AND status IN ('PENDING', 'ACCEPTED', 'RESCHEDULE_REQUESTED')
         FOR UPDATE`,
        [tutorUserId, lockedSlotId, lockedSlotId, targetDate, targetStart, targetEnd]
      );
      if (existingBookings.length > 0) {
        return { conflict: 'This slot has already been booked. Please pick another available slot.' };
      }

      if (lockedSlotId) {
        await txQuery("UPDATE tutor_availability_slots SET status = 'booked' WHERE id = ?", [lockedSlotId]);
      }

      const ins = await txQuery(
        `INSERT INTO demo_bookings (
          slot_id, student_id, tutor_id, subject, class_level,
          booking_date, start_time, end_time, notes, status, demo_result
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 'PENDING')`,
        [
          lockedSlotId,
          studentId,
          tutorUserId,
          String(subject).trim(),
          String(class_level).trim(),
          targetDate,
          targetStart,
          targetEnd,
          String(notes || '').trim()
        ]
      );
      const bookingId = ins.insertId;

      const dateStr = typeof targetDate === 'string'
        ? targetDate.slice(0, 10)
        : new Date(targetDate).toISOString().split('T')[0];

      // Notify Tutor
      await txQuery(
        `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
         VALUES (?, ?, ?, 'demo_booking', ?, 0)`,
        [
          tutorUserId,
          'New Demo Booking Request',
          `${req.user.name} requested a ${subject} (${class_level}) demo on ${dateStr} (${String(targetStart).slice(0, 5)}–${String(targetEnd).slice(0, 5)}).`,
          bookingId
        ]
      );

      // Notify Student
      await txQuery(
        `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
         VALUES (?, ?, ?, 'demo_booking', ?, 0)`,
        [
          studentId,
          'Demo Booking Requested',
          `Your demo request with ${tp.tutor_name} for ${subject} on ${dateStr} is awaiting tutor confirmation.`,
          bookingId
        ]
      );

      // Notify Admins
      const admins = await txQuery("SELECT id FROM users WHERE role = 'admin'");
      for (const adm of admins) {
        await txQuery(
          `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
           VALUES (?, ?, ?, 'demo_admin', ?, 0)`,
          [
            adm.id,
            `New Demo Booking #${bookingId}`,
            `${req.user.name} booked a ${subject} demo with ${tp.tutor_name} for ${dateStr}.`,
            bookingId
          ]
        );
      }

      const [created] = await txQuery('SELECT * FROM demo_bookings WHERE id = ?', [bookingId]);
      return { booking: created };
    });

    if (outcome.notFound) return res.status(404).json({ success: false, message: outcome.notFound });
    if (outcome.badInput) return res.status(400).json({ success: false, message: outcome.badInput });
    if (outcome.conflict) return res.status(409).json({ success: false, message: outcome.conflict });

    res.status(201).json({
      success: true,
      message: 'Demo booking request submitted successfully! Tutor will review and confirm.',
      booking: outcome.booking
    });
  } catch (err) {
    console.error('Book demo error:', err);
    res.status(500).json({ success: false, message: 'Failed submitting demo booking.' });
  }
});

// Student submits general tuition request
router.post('/:id/request', authenticateToken, requireRole('student'), async (req, res) => {
  try {
    const tutorIdOrUserId = parseInt(req.params.id, 10);
    const studentId = req.user.id;
    const {
      subject = 'Mathematics',
      preferred_mode = 'online',
      message = 'Looking for EAPCET preparation guidance.',
      preferred_schedule = 'Evenings / Weekends'
    } = req.body;

    const [tp] = await query(
      "SELECT user_id, availability_status FROM tutor_profiles WHERE (id = ? OR user_id = ?) AND verification_status = 'approved'",
      [tutorIdOrUserId, tutorIdOrUserId]
    );
    if (!tp) {
      return res.status(404).json({ success: false, message: 'Approved tutor not found.' });
    }
    if (String(tp.availability_status || 'active').toLowerCase() === 'inactive') {
      return res.status(400).json({
        success: false,
        message: 'This tutor is currently not accepting new tuition enquiries.'
      });
    }

    const tutorUserId = tp.user_id;
    const validMode = ['online', 'offline', 'either'].includes(String(preferred_mode).toLowerCase())
      ? String(preferred_mode).toLowerCase()
      : 'either';

    const ins = await query(
      `INSERT INTO tutor_requests (
        student_id, tutor_id, subject, message, preferred_mode, preferred_schedule, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'pending', NOW())`,
      [studentId, tutorUserId, subject, message, validMode, preferred_schedule]
    );

    await query(
      `INSERT INTO notifications (user_id, title, body, type, reference_id, is_read)
       VALUES (?, 'New Tuition Request', ?, 'tutor_request', ?, 0)`,
      [tutorUserId, `${req.user.name} sent a tuition request for ${subject}.`, ins.insertId]
    );

    res.status(201).json({
      success: true,
      message: 'Tutor request sent successfully. Private contact details remain hidden until accepted.',
      request_id: ins.insertId
    });
  } catch (err) {
    console.error('Submit tutor request error:', err);
    res.status(500).json({ success: false, message: 'Failed sending tutor request.' });
  }
});

module.exports = router;
