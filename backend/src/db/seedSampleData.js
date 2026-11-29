const bcrypt = require('bcryptjs');
const { query, isUsingFallback } = require('./db');

/**
 * Idempotent sample data seeder for CetBuddy.
 * Populates chapters, questions, mock_tests, formulas, study_materials,
 * government_updates, previous_papers, qa_entries, and verified tutor profiles
 * whenever those tables are empty.
 */
async function seedSampleData() {
  if (isUsingFallback()) return;

  // Resolve subject IDs
  const subjects = await query('SELECT id, name FROM subjects');
  const mathId = subjects.find(s => /math/i.test(s.name))?.id || 1;
  const phyId = subjects.find(s => /phys/i.test(s.name))?.id || 2;
  const chemId = subjects.find(s => /chem/i.test(s.name))?.id || 3;

  // 1. CHAPTERS
  const [{ chCount }] = await query('SELECT COUNT(*) AS chCount FROM chapters');
  if (chCount === 0) {
    const chapterSeeds = [
      [mathId, 'Calculus & Differential Equations', 1, '2nd Year'],
      [mathId, 'Coordinate Geometry & Conic Sections', 2, '1st Year'],
      [mathId, 'Matrices & Determinants', 3, '1st Year'],
      [mathId, 'Vector Algebra & 3D Geometry', 4, '1st Year'],
      [mathId, 'Trigonometry & Complex Numbers', 5, '1st Year'],
      [phyId, 'Laws of Motion & Work-Energy-Power', 1, '1st Year'],
      [phyId, 'Thermodynamics & Kinetic Theory of Gases', 2, '1st Year'],
      [phyId, 'Current Electricity & Magnetism', 3, '2nd Year'],
      [phyId, 'Ray Optics & Wave Optics', 4, '2nd Year'],
      [phyId, 'Modern Physics & Semiconductors', 5, '2nd Year'],
      [chemId, 'Chemical Bonding & Molecular Structure', 1, '1st Year'],
      [chemId, 'Thermodynamics & Chemical Equilibrium', 2, '1st Year'],
      [chemId, 'Solutions & Electrochemistry', 3, '2nd Year'],
      [chemId, 'Organic Chemistry: Hydrocarbons & Haloalkanes', 4, '2nd Year'],
      [chemId, 'Coordination Compounds & p-Block Elements', 5, '2nd Year']
    ];
    for (const [subjId, name, order, year] of chapterSeeds) {
      await query(
        'INSERT INTO chapters (subject_id, name, display_order, inter_year, is_active) VALUES (?, ?, ?, ?, 1)',
        [subjId, name, order, year]
      );
    }
    console.log('[SampleSeed] Seeded 15 MPC chapters.');
  }

  const allChapters = await query('SELECT id, subject_id, name FROM chapters');
  const findCh = (subjId, prefix) => allChapters.find(c => c.subject_id === subjId && c.name.startsWith(prefix))?.id || null;

  // 2. QUESTIONS
  const [{ qCount }] = await query('SELECT COUNT(*) AS qCount FROM questions');
  if (qCount === 0) {
    const sampleQuestions = [
      [mathId, findCh(mathId, 'Calculus'), 'Evaluate the limit: lim(x->0) [sin(5x) - tan(3x)] / x', '2', '8', '5/3', '0', 'A', 'Using standard limits lim(sin ax / x) = a and lim(tan bx / x) = b: 5 - 3 = 2.', 'easy', 'BOTH', 2024],
      [mathId, findCh(mathId, 'Coordinate'), 'The radius of the circle x^2 + y^2 - 6x + 8y - 11 = 0 is:', '4', '6', '5', '7', 'B', 'g = -3, f = 4, c = -11. Radius r = sqrt(g^2 + f^2 - c) = sqrt(9 + 16 + 11) = 6.', 'medium', 'AP_EAPCET', 2023],
      [mathId, findCh(mathId, 'Matrices'), 'If A is a 3x3 matrix such that |A| = 4, then |2 adj(A)| equals:', '128', '64', '32', '256', 'A', '|2 adj(A)| = 2^3 * |A|^(3-1) = 8 * 16 = 128.', 'hard', 'TS_EAPCET', 2024],
      [mathId, findCh(mathId, 'Vector'), 'If a = i + 2j - k and b = 2i - j + 3k, then a . b equals:', '-3', '3', '1', '-5', 'A', 'Dot product = (1)(2) + (2)(-1) + (-1)(3) = 2 - 2 - 3 = -3.', 'easy', 'BOTH', 2023],
      [mathId, findCh(mathId, 'Trigonometry'), 'The modulus of the complex number (3 + 4i) / (1 - i) is:', '5/sqrt(2)', '5', 'sqrt(2)/5', '25/2', 'A', '|(3+4i)/(1-i)| = |3+4i| / |1-i| = 5 / sqrt(2).', 'medium', 'BOTH', 2022],
      [phyId, findCh(phyId, 'Laws'), 'A body of mass 2 kg moving with velocity 4 m/s hits a wall and rebounds with 3 m/s. The magnitude of impulse is:', '14 N.s', '2 N.s', '7 N.s', '24 N.s', 'A', 'Impulse J = |m(v - u)| = 2 * |-3 - 4| = 14 N.s.', 'easy', 'BOTH', 2024],
      [phyId, findCh(phyId, 'Thermodynamics'), 'A Carnot engine operates between temperatures 500 K and 300 K. Its efficiency is:', '40%', '60%', '33.3%', '50%', 'A', 'Efficiency eta = 1 - T2/T1 = 1 - 300/500 = 0.40 = 40%.', 'easy', 'BOTH', 2023],
      [phyId, findCh(phyId, 'Current'), 'Two long parallel wires separated by distance d carry currents I1 and I2 in the same direction. The force between them is:', 'Attractive', 'Repulsive', 'Zero', 'Torque only', 'A', 'Parallel currents flowing in the same direction attract each other.', 'easy', 'BOTH', 2022],
      [phyId, findCh(phyId, 'Current'), 'Three resistors of 6 ohm each are connected in parallel. The equivalent resistance is:', '2 ohm', '18 ohm', '3 ohm', '1.5 ohm', 'A', '1/Req = 1/6 + 1/6 + 1/6 = 3/6 = 1/2 => Req = 2 ohm.', 'easy', 'TS_EAPCET', 2024],
      [phyId, findCh(phyId, 'Modern'), 'The de Broglie wavelength associated with an electron accelerated through a potential difference of 100 V is approximately:', '1.227 A', '12.27 A', '0.1227 A', '2.45 A', 'A', 'lambda = 12.27 / sqrt(V) A = 12.27 / 10 = 1.227 A.', 'medium', 'AP_EAPCET', 2023],
      [chemId, findCh(chemId, 'Chemical'), 'The hybridization of carbon in ethyne (C2H2) is:', 'sp', 'sp2', 'sp3', 'dsp2', 'A', 'Each carbon in acetylene forms 2 sigma and 2 pi bonds, giving sp hybridization.', 'easy', 'BOTH', 2024],
      [chemId, findCh(chemId, 'Thermodynamics'), 'For a spontaneous process at constant temperature and pressure, the Gibbs free energy change (Delta G) is:', 'Negative (< 0)', 'Positive (> 0)', 'Zero', 'Infinite', 'A', 'A reaction is spontaneous at constant T, P when Delta G < 0.', 'easy', 'BOTH', 2023],
      [chemId, findCh(chemId, 'Solutions'), 'Which of the following is a colligative property?', 'Osmotic pressure', 'Surface tension', 'Viscosity', 'Refractive index', 'A', 'Colligative properties depend only on the number of solute particles, such as osmotic pressure.', 'easy', 'BOTH', 2024],
      [chemId, findCh(chemId, 'Organic'), 'Which reagent converts an alkyl halide into an alkane via Wurtz reaction?', 'Na in dry ether', 'KOH (alc)', 'Zn / HCl', 'LiAlH4', 'A', 'Wurtz reaction couples alkyl halides using metallic sodium in dry ether.', 'medium', 'TS_EAPCET', 2023],
      [chemId, findCh(chemId, 'Coordination'), 'The IUPAC name of K4[Fe(CN)6] is:', 'Potassium hexacyanidoferrate(II)', 'Potassium hexacyanidoferrate(III)', 'Potassium ferrocyanide(IV)', 'Hexacyanoferrate potassium', 'A', 'Fe is in +2 oxidation state: Potassium hexacyanidoferrate(II).', 'medium', 'AP_EAPCET', 2024]
    ];

    for (const q of sampleQuestions) {
      await query(
        `INSERT INTO questions (subject_id, chapter_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, state_exam, exam_year, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        q
      );
    }
    console.log('[SampleSeed] Seeded 15 EAPCET MPC questions.');
  }

  // 3. MOCK TESTS
  const [{ mtCount }] = await query('SELECT COUNT(*) AS mtCount FROM mock_tests');
  if (mtCount === 0) {
    const qRows = await query('SELECT id FROM questions ORDER BY id ASC LIMIT 15');
    const qIds = qRows.map(r => r.id);

    const testSeeds = [
      ['AP & TS EAPCET Grand Mock Test 1', 'MOCK', 'BOTH', 180, qIds.length, qIds.length, 'Full-syllabus MPC EAPCET mock test. +1 per correct answer, no negative marking.'],
      ['Calculus & Mechanics Practice Set', 'PRACTICE', 'AP_EAPCET', 45, Math.min(10, qIds.length), Math.min(10, qIds.length), 'Focused practice set for high-weightage MPC chapters.'],
      ['Daily MPC Speed Challenge', 'DAILY', 'BOTH', 20, Math.min(8, qIds.length), Math.min(8, qIds.length), 'Daily 20-minute speed & accuracy builder.'],
      ['Rapid EAPCET Formula Quiz', 'QUIZ', 'TS_EAPCET', 10, Math.min(5, qIds.length), Math.min(5, qIds.length), 'Quick 10-minute concept check quiz.']
    ];

    for (const [title, cat, stateExam, dur, tq, mm, instr] of testSeeds) {
      const ins = await query(
        `INSERT INTO mock_tests (title, category, state_exam, duration_minutes, total_questions, max_marks, instructions, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
        [title, cat, stateExam, dur, tq, mm, instr]
      );
      const testId = ins.insertId;
      const slice = qIds.slice(0, tq);
      for (let i = 0; i < slice.length; i++) {
        await query(
          'INSERT IGNORE INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)',
          [testId, slice[i], i + 1]
        );
      }
    }
    console.log('[SampleSeed] Seeded 4 mock/practice/daily/quiz tests.');
  }

  // 4. FORMULAS
  const [{ fCount }] = await query('SELECT COUNT(*) AS fCount FROM formulas');
  if (fCount === 0) {
    const formulaSeeds = [
      [mathId, findCh(mathId, 'Calculus'), 'Standard Trigonometric Limit', 'For small angles as x approaches 0, sin(ax)/x approaches a.', 'lim(x->0) sin(ax)/x = a', 'english', 1],
      [mathId, findCh(mathId, 'Coordinate'), 'General Equation of a Circle', 'Center is (-g, -f) and radius r = sqrt(g^2 + f^2 - c).', 'x^2 + y^2 + 2gx + 2fy + c = 0', 'english', 2],
      [phyId, findCh(phyId, 'Laws'), 'Impulse-Momentum Theorem', 'Impulse equals the total change in linear momentum.', 'J = F * dt = m(v - u)', 'english', 1],
      [phyId, findCh(phyId, 'Thermodynamics'), 'Carnot Engine Efficiency', 'Maximum theoretical efficiency between source T1 and sink T2 (in Kelvin).', 'eta = 1 - (T2 / T1)', 'english', 2],
      [chemId, findCh(chemId, 'Thermodynamics'), 'Gibbs Free Energy Relation', 'Determines reaction spontaneity at constant temperature and pressure.', 'Delta G = Delta H - T * Delta S', 'english', 1],
      [chemId, findCh(chemId, 'Solutions'), 'Osmotic Pressure (van t Hoff)', 'Osmotic pressure pi is proportional to molarity C and temperature T.', 'pi = i * C * R * T', 'english', 2]
    ];
    for (const f of formulaSeeds) {
      await query(
        'INSERT INTO formulas (subject_id, chapter_id, title, content, latex_formula, language, display_order, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
        f
      );
    }
    console.log('[SampleSeed] Seeded 6 core MPC formulas.');
  }

  // 5. STUDY MATERIALS
  const [{ smCount }] = await query('SELECT COUNT(*) AS smCount FROM study_materials');
  if (smCount === 0) {
    const materialSeeds = [
      [mathId, findCh(mathId, 'Calculus'), 'EAPCET Calculus High-Yield Short Notes', 'Complete summary of Limits, Continuity, Derivatives, and Integration shortcuts.', 'notes', 1],
      [phyId, findCh(phyId, 'Current'), 'Current Electricity & Circuits Cheat Sheet', 'Kirchhoff rules, Wheatstone bridge, and equivalent resistance tricks.', 'notes', 2],
      [chemId, findCh(chemId, 'Organic'), 'Named Organic Reactions Quick Revision', 'Wurtz, Aldol, Cannizzaro, Sandmeyer, and Grignard reaction mechanisms.', 'notes', 3]
    ];
    for (const m of materialSeeds) {
      await query(
        'INSERT INTO study_materials (subject_id, chapter_id, title, description, material_type, display_order, is_published) VALUES (?, ?, ?, ?, ?, ?, 1)',
        m
      );
    }
    console.log('[SampleSeed] Seeded 3 study materials.');
  }

  // 6. GOVERNMENT UPDATES
  const [{ guCount }] = await query('SELECT COUNT(*) AS guCount FROM government_updates');
  if (guCount === 0) {
    const updates = [
      ['AP EAPCET 2026 Official Notification & Schedule Released', 'APSCHE has released the tentative examination dates, online application window, and hall ticket guidelines for Engineering (MPC) stream.', 'https://cets.apsche.ap.gov.in', 'EXAM_SCHEDULE'],
      ['TG EAPCET 2026 Syllabus & Chapter Weightage Update', 'JNTUH published the official Mathematics, Physics, and Chemistry syllabus PDF along with mock test instructions.', 'https://eapcet.tgche.ac.in', 'SYLLABUS'],
      ['EAPCET Web Counselling Document Checklist', 'Keep your Rank Card, Hall Ticket, Intermediate Marks Memo, Study Certificates, and Income/Caste certificates ready.', 'https://cets.apsche.ap.gov.in', 'COUNSELLING']
    ];
    for (const [title, content, url, type] of updates) {
      await query(
        'INSERT INTO government_updates (title, content, source_url, update_type, is_published, published_at) VALUES (?, ?, ?, ?, 1, NOW())',
        [title, content, url, type]
      );
    }
    console.log('[SampleSeed] Seeded 3 government updates.');
  }

  // 7. PREVIOUS PAPERS
  const [{ ppCount }] = await query('SELECT COUNT(*) AS ppCount FROM previous_papers');
  if (ppCount === 0) {
    const papers = [
      ['AP EAPCET 2024 Engineering Shift 1', 'AP_EAPCET', 2024, 'Morning (9 AM - 12 PM)', 'Engineering/MPC', 160],
      ['TG EAPCET 2024 Engineering Shift 1', 'TS_EAPCET', 2024, 'Morning (9 AM - 12 PM)', 'Engineering/MPC', 160],
      ['AP EAPCET 2023 Engineering Shift 2', 'AP_EAPCET', 2023, 'Afternoon (3 PM - 6 PM)', 'Engineering/MPC', 160]
    ];
    for (const p of papers) {
      await query(
        'INSERT INTO previous_papers (title, state_exam, exam_year, shift, paper_type, total_questions, is_published) VALUES (?, ?, ?, ?, ?, ?, 1)',
        p
      );
    }
    console.log('[SampleSeed] Seeded 3 previous papers.');
  }

  // 8. QA ENTRIES
  const [{ qaCount }] = await query('SELECT COUNT(*) AS qaCount FROM qa_entries');
  if (qaCount === 0) {
    const qas = [
      ['Exam Strategy', mathId, 'Time Management', 'How should I divide 180 minutes in the EAPCET exam?', 'Aim for 40 min Chemistry, 50 min Physics, and 80 min Mathematics, keeping 10 min for review. There is no negative marking, so attempt all 160 questions.', 1],
      ['Physics', phyId, 'Mechanics', 'What is the easiest way to score in Physics for EAPCET?', 'Focus first on Modern Physics, Thermodynamics, Units & Dimensions, and Current Electricity—they contribute nearly 45% of direct formula-based questions.', 2],
      ['Chemistry', chemId, 'NCERT Focus', 'Is Telugu Akademi / NCERT enough for EAPCET Chemistry?', 'Yes. Over 85% of Inorganic and Organic questions come directly from Intermediate 1st & 2nd Year textbook reactions and tables.', 3]
    ];
    for (const [cat, subjId, topic, q, a, ord] of qas) {
      await query(
        'INSERT INTO qa_entries (category, subject_id, topic, question, answer, is_published, display_order) VALUES (?, ?, ?, ?, ?, 1, ?)',
        [cat, subjId, topic, q, a, ord]
      );
    }
    console.log('[SampleSeed] Seeded 3 Q&A entries.');
  }

  // 9. VERIFIED TUTOR PROFILES
  const [{ tpCount }] = await query('SELECT COUNT(*) AS tpCount FROM tutor_profiles');
  if (tpCount === 0) {
    const tutorPass = await bcrypt.hash('Tutor@123', 10);
    const extraTutors = [
      { email: 'tutor@cetbuddy.com', name: 'Dr. Kavya R', phone: '+91 9988776655', state: 'TS', district: 'Hyderabad', mode: 'both', rate: 600, exp: 8, subj: ['Physics', 'Mathematics'], bio: 'PhD in Physics with 8+ years coaching AP & TS EAPCET top-500 rankers.' },
      { email: 'raghav.tutor@cetbuddy.com', name: 'Mr. Raghav Sharma', phone: '+91 9123456789', state: 'AP', district: 'Vijayawada', mode: 'online', rate: 500, exp: 6, subj: ['Mathematics'], bio: 'IIT alumnus specializing in EAPCET Calculus, Vectors, and Coordinate Geometry.' },
      { email: 'sravani.tutor@cetbuddy.com', name: 'Ms. Sravani Reddy', phone: '+91 9123456780', state: 'TS', district: 'Warangal', mode: 'both', rate: 450, exp: 5, subj: ['Chemistry'], bio: 'Organic & Inorganic Chemistry specialist for Intermediate & EAPCET.' }
    ];

    for (const t of extraTutors) {
      let rows = await query('SELECT id FROM users WHERE email = ? LIMIT 1', [t.email]);
      let userId;
      if (rows.length === 0) {
        const ins = await query(
          `INSERT INTO users (email, password_hash, name, full_name, phone, role, state, district, is_active)
           VALUES (?, ?, ?, ?, ?, 'TUTOR', ?, ?, 1)`,
          [t.email, tutorPass, t.name, t.name, t.phone, t.state, t.district]
        );
        userId = ins.insertId;
      } else {
        userId = rows[0].id;
      }

      await query(
        `INSERT IGNORE INTO tutor_profiles (
          user_id, bio, subjects, experience_years, teaching_mode, hourly_rate_inr, demo_rate_inr,
          languages, location, state, district, verification_status, subscription_status,
          rating, total_reviews, total_students, demo_available, classes_taught, categories,
          boards_taught, competitive_exams_taught, available_days, available_time_slots
        ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 'approved', 'active', 4.85, 24, 65, 1, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          t.bio,
          JSON.stringify(t.subj),
          t.exp,
          t.mode,
          t.rate,
          JSON.stringify(['English', 'Telugu']),
          `${t.district}, ${t.state}`,
          t.state,
          t.district,
          JSON.stringify(['Intermediate 1st Year', 'Intermediate 2nd Year', 'EAPCET Long Term']),
          JSON.stringify(['competitive_exams', 'school_intermediate']),
          JSON.stringify(['Telangana State Board', 'Andhra Pradesh State Board', 'CBSE']),
          JSON.stringify(['AP EAPCET', 'TG EAPCET', 'JEE Main']),
          JSON.stringify(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']),
          JSON.stringify(['06:00 PM - 07:00 PM', '07:30 PM - 08:30 PM'])
        ]
      );
    }
    console.log('[SampleSeed] Seeded 3 approved tutor profiles.');
  }
}

module.exports = { seedSampleData };
