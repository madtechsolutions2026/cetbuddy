// CetBuddy High-Quality Seed Data
// Includes bilingual questions, AP & TS previous papers, formulas, study materials, mock tests, and demo users.

const bcrypt = require('bcryptjs');
const { query, isUsingFallback, saveEmbeddedDb, getEmbeddedDb } = require('./db');

async function seed() {
  console.log(' Starting CetBuddy database seeding...');

  const passwordHash = await bcrypt.hash('Student@123', 10);
  const tutorHash = await bcrypt.hash('Tutor@123', 10);
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const teacherHash = await bcrypt.hash('Teacher@123', 10);

  // 1. SUBSCRIPTION PLANS
  console.log('Seeding subscription plans...');
  const plans = [
    {
      id: 'plan_student_3m',
      plan_code: 'STUDENT_3M',
      name: 'Student 3 Months Plan',
      user_type: 'STUDENT',
      price_inr: 199.00,
      duration_months: 3,
      description: 'Access to all Mock Tests, Previous Papers, and Practice Quizzes for 3 months.'
    },
    {
      id: 'plan_student_12m',
      plan_code: 'STUDENT_12M',
      name: 'Student 12 Months Plan',
      user_type: 'STUDENT',
      price_inr: 299.00,
      duration_months: 12,
      description: 'Complete 1-year unlimited access to all AP & TS EAPCET study materials, tests, and tutor discovery.'
    },
    {
      id: 'plan_tutor_12m',
      plan_code: 'TUTOR_12M',
      name: 'Tutor Yearly Pro Plan',
      user_type: 'TUTOR',
      price_inr: 499.00,
      duration_months: 12,
      description: 'Annual verified tutor profile listing, unlimited student requests, and in-app messaging.'
    }
  ];

  for (const p of plans) {
    await query(
      `INSERT INTO subscription_plans (id, plan_code, name, user_type, price_inr, duration_months, description)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [p.id, p.plan_code, p.name, p.user_type, p.price_inr, p.duration_months, p.description]
    );
  }

  // 2. USERS
  console.log('Seeding users and profiles...');
  const users = [
    {
      id: 'usr_admin_1',
      email: 'admin@cetbuddy.com',
      password_hash: adminHash,
      phone: '+91 9876543210',
      full_name: 'CetBuddy Admin',
      role: 'ADMIN',
      avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      is_active: 1
    },
    {
      id: 'usr_student_1',
      email: 'student@cetbuddy.com',
      password_hash: passwordHash,
      phone: '+91 9848022338',
      full_name: 'Rohit Kumar',
      role: 'STUDENT',
      avatar_url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150',
      is_active: 1
    },
    {
      id: 'usr_tutor_1',
      email: 'tutor@cetbuddy.com',
      password_hash: tutorHash,
      phone: '+91 9988776655',
      full_name: 'Dr. Kavya R',
      role: 'TUTOR',
      avatar_url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150',
      is_active: 1
    },
    {
      id: 'usr_tutor_2',
      email: 'raghav.tutor@cetbuddy.com',
      password_hash: tutorHash,
      phone: '+91 9123456789',
      full_name: 'Mr. Raghav',
      role: 'TUTOR',
      avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
      is_active: 1
    },
    {
      id: 'usr_tutor_3',
      email: 'sravani.tutor@cetbuddy.com',
      password_hash: tutorHash,
      phone: '+91 9123456780',
      full_name: 'Ms. Sravani',
      role: 'TUTOR',
      avatar_url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150',
      is_active: 1
    },
    {
      id: 'usr_tutor_pending',
      email: 'pending.tutor@cetbuddy.com',
      password_hash: tutorHash,
      phone: '+91 9440112233',
      full_name: 'Suresh Varma',
      role: 'TUTOR',
      avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
      is_active: 1
    },
    {
      id: 'usr_teacher_1',
      email: 'teacher@cetbuddy.com',
      password_hash: teacherHash,
      phone: '+91 9885544332',
      full_name: 'Prof. Ananda Rao',
      role: 'TEACHER',
      avatar_url: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150',
      is_active: 1
    }
  ];

  for (const u of users) {
    await query(
      `INSERT INTO users (id, email, password_hash, phone, full_name, role, avatar_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [u.id, u.email, u.password_hash, u.phone, u.full_name, u.role, u.avatar_url, u.is_active]
    );
  }

  // Student profile
  await query(
    `INSERT INTO student_profiles (id, user_id, state_preference, exam_type, target_year, school_college, city)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ['sp_1', 'usr_student_1', 'AP', 'MPC', 2025, 'Sri Chaitanya Junior College', 'Vijayawada']
  );

  // Student active subscription
  await query(
    `INSERT INTO subscriptions (id, user_id, plan_id, start_date, end_date, status, payment_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ['sub_student_1', 'usr_student_1', 'plan_student_12m', '2026-01-01 00:00:00', '2027-01-01 00:00:00', 'ACTIVE', 'pay_sample_123']
  );

  // Tutor profiles
  await query(
    `INSERT INTO tutor_profiles (id, user_id, experience_years, qualification, subjects, teaching_locations, teaching_mode, availability, hourly_rate, bio, rating, review_count, aadhaar_pan_number, id_proof_url, verification_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'tp_1',
      'usr_tutor_1',
      8,
      'Ph.D in Physics, M.Sc (Gold Medalist)',
      'Physics, Mathematics',
      'Hyderabad, Secunderabad, Online',
      'BOTH',
      'Mon-Sat 5:00 PM - 9:00 PM',
      600.00,
      'Passionate physics educator with 8+ years helping 500+ students secure top ranks in EAPCET and JEE Main.',
      4.85,
      28,
      'XXXX-XXXX-4819',
      'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=300',
      'APPROVED'
    ]
  );

  await query(
    `INSERT INTO tutor_profiles (id, user_id, experience_years, qualification, subjects, teaching_locations, teaching_mode, availability, hourly_rate, bio, rating, review_count, aadhaar_pan_number, id_proof_url, verification_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'tp_2',
      'usr_tutor_2',
      5,
      'M.Sc Physics (OU)',
      'Physics, Maths',
      'Hyderabad - Online / Offline',
      'BOTH',
      'Mon-Fri 4:00 PM - 8:00 PM',
      500.00,
      'Experienced MPC tutor specializing in Mechanics and Electromagnetism shortcuts for EAPCET.',
      4.80,
      19,
      'XXXX-XXXX-9124',
      'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=300',
      'APPROVED'
    ]
  );

  await query(
    `INSERT INTO tutor_profiles (id, user_id, experience_years, qualification, subjects, teaching_locations, teaching_mode, availability, hourly_rate, bio, rating, review_count, aadhaar_pan_number, id_proof_url, verification_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'tp_3',
      'usr_tutor_3',
      4,
      'M.Sc Chemistry (AU)',
      'Chemistry',
      'Vijayawada - Online / Offline',
      'BOTH',
      'Daily 6:00 PM - 9:00 PM',
      450.00,
      'Specialist in Organic Chemistry reaction mechanisms and physical chemistry numericals for EAPCET.',
      4.70,
      14,
      'XXXX-XXXX-7312',
      'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=300',
      'APPROVED'
    ]
  );

  await query(
    `INSERT INTO tutor_profiles (id, user_id, experience_years, qualification, subjects, teaching_locations, teaching_mode, availability, hourly_rate, bio, rating, review_count, aadhaar_pan_number, id_proof_url, verification_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'tp_pending',
      'usr_tutor_pending',
      3,
      'M.Sc Mathematics (JNTU)',
      'Mathematics',
      'Guntur, Online',
      'ONLINE',
      'Weekends 10:00 AM - 4:00 PM',
      400.00,
      'Applied for CetBuddy tutor accreditation. Verification pending with Admin.',
      4.50,
      0,
      'XXXX-XXXX-3344',
      'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=300',
      'PENDING'
    ]
  );

  // Tutor active subscription for Dr. Kavya R
  await query(
    `INSERT INTO subscriptions (id, user_id, plan_id, start_date, end_date, status, payment_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ['sub_tutor_1', 'usr_tutor_1', 'plan_tutor_12m', '2026-01-01 00:00:00', '2027-01-01 00:00:00', 'ACTIVE', 'pay_tutor_sub_1']
  );

  // 3. SUBJECTS & CHAPTERS
  console.log('Seeding subjects and chapters...');
  const subjects = [
    { id: 'sub_math', name: 'Mathematics', code: 'MATH', icon: 'calculator', display_order: 1 },
    { id: 'sub_phy', name: 'Physics', code: 'PHY', icon: 'zap', display_order: 2 },
    { id: 'sub_chem', name: 'Chemistry', code: 'CHEM', icon: 'flask', display_order: 3 }
  ];

  for (const s of subjects) {
    await query(
      `INSERT INTO subjects (id, name, code, icon, display_order) VALUES (?, ?, ?, ?, ?)`,
      [s.id, s.name, s.code, s.icon, s.display_order]
    );
  }

  const chapters = [
    // Mathematics
    { id: 'chap_math_1', subject_id: 'sub_math', name: 'Calculus & Differential Equations', sequence_order: 1 },
    { id: 'chap_math_2', subject_id: 'sub_math', name: 'Coordinate Geometry & Conic Sections', sequence_order: 2 },
    { id: 'chap_math_3', subject_id: 'sub_math', name: 'Matrices & Determinants', sequence_order: 3 },
    { id: 'chap_math_4', subject_id: 'sub_math', name: 'Vector Algebra & 3D Geometry', sequence_order: 4 },
    { id: 'chap_math_5', subject_id: 'sub_math', name: 'Trigonometry & Complex Numbers', sequence_order: 5 },
    // Physics
    { id: 'chap_phy_1', subject_id: 'sub_phy', name: 'Laws of Motion & Work-Energy-Power', sequence_order: 1 },
    { id: 'chap_phy_2', subject_id: 'sub_phy', name: 'Thermodynamics & Kinetic Theory of Gases', sequence_order: 2 },
    { id: 'chap_phy_3', subject_id: 'sub_phy', name: 'Current Electricity & Magnetism', sequence_order: 3 },
    { id: 'chap_phy_4', subject_id: 'sub_phy', name: 'Ray Optics & Wave Optics', sequence_order: 4 },
    { id: 'chap_phy_5', subject_id: 'sub_phy', name: 'Modern Physics & Semiconductors', sequence_order: 5 },
    // Chemistry
    { id: 'chap_chem_1', subject_id: 'sub_chem', name: 'Chemical Bonding & Molecular Structure', sequence_order: 1 },
    { id: 'chap_chem_2', subject_id: 'sub_chem', name: 'Thermodynamics & Chemical Equilibrium', sequence_order: 2 },
    { id: 'chap_chem_3', subject_id: 'sub_chem', name: 'Solutions & Electrochemistry', sequence_order: 3 },
    { id: 'chap_chem_4', subject_id: 'sub_chem', name: 'Organic Chemistry: Hydrocarbons & Haloalkanes', sequence_order: 4 },
    { id: 'chap_chem_5', subject_id: 'sub_chem', name: 'Coordination Compounds & p-Block Elements', sequence_order: 5 }
  ];

  for (const c of chapters) {
    await query(
      `INSERT INTO chapters (id, subject_id, name, sequence_order) VALUES (?, ?, ?, ?)`,
      [c.id, c.subject_id, c.name, c.sequence_order]
    );
  }

  // 4. QUESTIONS (High Quality AP/TS EAPCET Questions with Telugu and Explanations)
  console.log('Seeding bilingual EAPCET question bank...');
  const questions = [
    // MATH 1
    {
      id: 'q_m_1',
      subject_id: 'sub_math',
      chapter_id: 'chap_math_1',
      question_text: 'Evaluate the limit: \\lim_{x \\to 0} \\frac{\\sin(5x) - \\tan(3x)}{x}',
      question_text_te: 'లిమిట్ విలువను కనుగొనండి: \\lim_{x \\to 0} \\frac{\\sin(5x) - \\tan(3x)}{x}',
      option_a: '2',
      option_a_te: '2',
      option_b: '8',
      option_b_te: '8',
      option_c: '5/3',
      option_c_te: '5/3',
      option_d: '0',
      option_d_te: '0',
      correct_option: 'A',
      explanation: 'Using standard limits \\lim_{x \\to 0}\\frac{\\sin(ax)}{x} = a and \\lim_{x \\to 0}\\frac{\\tan(bx)}{x} = b. Here, \\frac{\\sin(5x)}{x} - \\frac{\\tan(3x)}{x} \\to 5 - 3 = 2.',
      explanation_te: 'ప్రామాణిక సూత్రాలు \\lim_{x \\to 0}\\frac{\\sin(ax)}{x} = a మరియు \\lim_{x \\to 0}\\frac{\\tan(bx)}{x} = b ఉపయోగిస్తే: 5 - 3 = 2 అవుతుంది.',
      difficulty: 'EASY',
      state_applicability: 'BOTH',
      previous_year: 2024,
      shift: 'Shift 1',
      source: 'AP EAPCET 2024 Shift 1'
    },
    // MATH 2
    {
      id: 'q_m_2',
      subject_id: 'sub_math',
      chapter_id: 'chap_math_2',
      question_text: 'The radius of the circle x^2 + y^2 - 6x + 8y - 11 = 0 is:',
      question_text_te: 'x^2 + y^2 - 6x + 8y - 11 = 0 వృత్త వ్యాసార్థం ఎంత?',
      option_a: '4',
      option_a_te: '4',
      option_b: '6',
      option_b_te: '6',
      option_c: '5',
      option_c_te: '5',
      option_d: '7',
      option_d_te: '7',
      correct_option: 'B',
      explanation: 'General equation is x^2 + y^2 + 2gx + 2fy + c = 0. Here g = -3, f = 4, c = -11. Radius r = \\sqrt{g^2 + f^2 - c} = \\sqrt{(-3)^2 + 4^2 - (-11)} = \\sqrt{9 + 16 + 11} = \\sqrt{36} = 6.',
      explanation_te: 'వృత్త సూత్రం ప్రకారం r = \\sqrt{g^2 + f^2 - c}. ఇక్కడ g = -3, f = 4, c = -11. కాబట్టి r = \\sqrt{9 + 16 + 11} = 6.',
      difficulty: 'MEDIUM',
      state_applicability: 'AP',
      previous_year: 2023,
      shift: 'Shift 2',
      source: 'AP EAPCET 2023'
    },
    // MATH 3
    {
      id: 'q_m_3',
      subject_id: 'sub_math',
      chapter_id: 'chap_math_3',
      question_text: 'If A is a 3 \\times 3 matrix such that |A| = 4, then |2 \\text{adj}(A)| is equal to:',
      question_text_te: 'A అనేది |A| = 4 గల 3 \\times 3 మాత్రిక అయితే, |2 \\text{adj}(A)| విలువ ఎంత?',
      option_a: '128',
      option_a_te: '128',
      option_b: '64',
      option_b_te: '64',
      option_c: '32',
      option_c_te: '32',
      option_d: '256',
      option_d_te: '256',
      correct_option: 'A',
      explanation: 'For an n \\times n matrix, |k B| = k^n |B| and |adj(A)| = |A|^{n-1}. Here n = 3, so |2 \\text{adj}(A)| = 2^3 |adj(A)| = 8 \\times (|A|^2) = 8 \\times (4^2) = 8 \\times 16 = 128.',
      explanation_te: 'n = 3 కావున |2 \\text{adj}(A)| = 2^3 |A|^{3-1} = 8 \\times 4^2 = 8 \\times 16 = 128.',
      difficulty: 'HARD',
      state_applicability: 'TS',
      previous_year: 2024,
      shift: 'Shift 1',
      source: 'TS EAPCET 2024 Shift 1'
    },
    // PHYSICS 1
    {
      id: 'q_p_1',
      subject_id: 'sub_phy',
      chapter_id: 'chap_phy_1',
      question_text: 'A body of mass 2 kg moving with velocity 4 m/s hits a wall and rebounds with velocity 3 m/s. The magnitude of impulse imparted to the body is:',
      question_text_te: '2 kg ద్రవ్యరాశి గల వస్తువు 4 m/s వేగంతో గోడను ఢీకొని 3 m/s వేగంతో వెనక్కి వస్తుంది. వస్తువుపై ప్రయోగించిన ప్రచోదనం పరిమాణం ఎంత?',
      option_a: '14 N·s',
      option_a_te: '14 N·s',
      option_b: '2 N·s',
      option_b_te: '2 N·s',
      option_c: '7 N·s',
      option_c_te: '7 N·s',
      option_d: '24 N·s',
      option_d_te: '24 N·s',
      correct_option: 'A',
      explanation: 'Impulse J = \\Delta p = m(v - u). Taking initial direction positive: u = 4 m/s, rebound v = -3 m/s. Impulse = 2 \\times (-3 - 4) = -14 N·s. Magnitude = 14 N·s.',
      explanation_te: 'ప్రచోదనం J = m(v - u) = 2 \\times (-3 - 4) = -14 N·s. కాబట్టి పరిమాణం 14 N·s.',
      difficulty: 'EASY',
      state_applicability: 'BOTH',
      previous_year: 2024,
      shift: 'Shift 2',
      source: 'AP EAPCET 2024 Shift 2'
    },
    // PHYSICS 2
    {
      id: 'q_p_2',
      subject_id: 'sub_phy',
      chapter_id: 'chap_phy_2',
      question_text: 'A Carnot engine operates between temperatures 500 K and 300 K. Its efficiency is:',
      question_text_te: 'ఒక కార్నో యంత్రం 500 K మరియు 300 K ఉష్ణోగ్రతల మధ్య పనిచేస్తుంది. దాని దక్షత (Efficiency) ఎంత?',
      option_a: '40%',
      option_a_te: '40%',
      option_b: '60%',
      option_b_te: '60%',
      option_c: '33.3%',
      option_c_te: '33.3%',
      option_d: '50%',
      option_d_te: '50%',
      correct_option: 'A',
      explanation: 'Efficiency \\eta = 1 - \\frac{T_2}{T_1} = 1 - \\frac{300}{500} = 1 - 0.6 = 0.4 = 40%.',
      explanation_te: 'కార్నో దక్షత \\eta = 1 - \\frac{T_2}{T_1} = 1 - \\frac{300}{500} = 0.40 లేదా 40%.',
      difficulty: 'EASY',
      state_applicability: 'BOTH',
      previous_year: 2023,
      shift: 'Shift 1',
      source: 'TS EAPCET 2023'
    },
    // PHYSICS 3
    {
      id: 'q_p_3',
      subject_id: 'sub_phy',
      chapter_id: 'chap_phy_3',
      question_text: 'Two long parallel wires separated by distance d carry currents I_1 and I_2 in the same direction. The nature of force between them is:',
      question_text_te: 'సమాంతరంగా ఉన్న రెండు పొడవైన తీగలలో ఒకే దిశలో ప్రవహిస్తున్న విద్యుత్ ప్రవాహాల మధ్య పనిచేసే బలం స్వభావం ఏమిటి?',
      option_a: 'Attractive',
      option_a_te: 'ఆకర్షణ బలం',
      option_b: 'Repulsive',
      option_b_te: 'వికర్షణ బలం',
      option_c: 'Zero',
      option_c_te: 'శూన్యం',
      option_d: 'Torque only',
      option_d_te: 'కేవలం టార్క్ మాత్రమే',
      correct_option: 'A',
      explanation: 'Parallel currents in the same direction attract each other due to magnetic force given by Ampere’s Law: F/L = \\frac{\\mu_0 I_1 I_2}{2 \\pi d}.',
      explanation_te: 'ఒకే దిశలో ప్రవహించే సమాంతర విద్యుత్ ప్రవాహాలు పరస్పరం ఆకర్షించుకుంటాయి.',
      difficulty: 'EASY',
      state_applicability: 'BOTH',
      previous_year: 2022,
      shift: 'Shift 1',
      source: 'AP EAPCET 2022'
    },
    // CHEMISTRY 1
    {
      id: 'q_c_1',
      subject_id: 'sub_chem',
      chapter_id: 'chap_chem_1',
      question_text: 'Which of the following molecules has a zero dipole moment?',
      question_text_te: 'క్రింది అణువులలో ఏది శూన్య ద్విధ్రువ భ్రామకం (Zero Dipole Moment) కలిగి ఉంది?',
      option_a: 'BF_3',
      option_a_te: 'BF_3',
      option_b: 'NH_3',
      option_b_te: 'NH_3',
      option_c: 'H_2O',
      option_c_te: 'H_2O',
      option_d: 'SO_2',
      option_d_te: 'SO_2',
      correct_option: 'A',
      explanation: 'BF_3 has a trigonal planar symmetrical geometry (sp^2 hybridization, 120° bond angle) where individual B-F dipole vectors cancel out to zero. NH_3, H_2O, and SO_2 have lone pairs giving net non-zero dipole moments.',
      explanation_te: 'BF_3 సౌష్టవ సమతల త్రికోణీయ నిర్మాణాన్ని కలిగి ఉండి (sp^2 సంకరీకరణం), మూడు B-F బంధాల భ్రామకాలు పరస్పరం రద్దు చేసుకుని మొత్తం ద్విధ్రువ భ్రామకం శూన్యం అవుతుంది.',
      difficulty: 'MEDIUM',
      state_applicability: 'BOTH',
      previous_year: 2024,
      shift: 'Shift 1',
      source: 'AP EAPCET 2024'
    },
    // CHEMISTRY 2
    {
      id: 'q_c_2',
      subject_id: 'sub_chem',
      chapter_id: 'chap_chem_3',
      question_text: 'The mass of copper (atomic weight 63.5 g/mol) deposited when 2 Faradays of electricity is passed through CuSO_4 solution is:',
      question_text_te: 'CuSO_4 ద్రావణం గుండా 2 ఫారడేల విద్యుత్ ను ప్రవహింపజేసినప్పుడు కాపర్ ఎలక్ట్రోడ్ వద్ద నిక్షిప్తమయ్యే రాగి ద్రవ్యరాశి ఎంత?',
      option_a: '63.5 g',
      option_a_te: '63.5 g',
      option_b: '31.75 g',
      option_b_te: '31.75 g',
      option_c: '127.0 g',
      option_c_te: '127.0 g',
      option_d: '15.87 g',
      option_d_te: '15.87 g',
      correct_option: 'A',
      explanation: 'Reduction reaction: Cu^{2+} + 2e^- \\to Cu. Thus, 2 Faradays deposit 1 mole of Cu = 63.5 g.',
      explanation_te: 'Cu^{2+} + 2e^- \\to Cu ప్రకారం, 2 ఫారడేల విద్యుత్ 1 మోల్ కాపర్ (63.5 g) ను నిక్షిప్తం చేస్తుంది.',
      difficulty: 'MEDIUM',
      state_applicability: 'BOTH',
      previous_year: 2023,
      shift: 'Shift 2',
      source: 'TS EAPCET 2023'
    },
    // CHEMISTRY 3
    {
      id: 'q_c_3',
      subject_id: 'sub_chem',
      chapter_id: 'chap_chem_4',
      question_text: 'In the Wurtz reaction, methyl bromide reacts with sodium in dry ether to produce:',
      question_text_te: 'ఉర్ట్జ్ చర్యలో, మిథైల్ బ్రోమైడ్ పొడి ఈథర్ సమక్షంలో సోడియంతో చర్య పొంది దేనిని ఏర్పరుస్తుంది?',
      option_a: 'Ethane',
      option_a_te: 'ఈథేన్ (Ethane)',
      option_b: 'Methane',
      option_b_te: 'మీథేన్ (Methane)',
      option_c: 'Propane',
      option_c_te: 'ప్రొపేన్ (Propane)',
      option_d: 'Butane',
      option_d_te: 'బ్యూటేన్ (Butane)',
      correct_option: 'A',
      explanation: 'Wurtz reaction: 2 CH_3Br + 2 Na \\xrightarrow{\\text{dry ether}} CH_3-CH_3 (Ethane) + 2 NaBr.',
      explanation_te: '2 CH_3Br + 2 Na \\to CH_3-CH_3 + 2 NaBr. మిథైల్ బ్రోమైడ్ తో ఈథేన్ ఏర్పడుతుంది.',
      difficulty: 'EASY',
      state_applicability: 'BOTH',
      previous_year: 2022,
      shift: 'Shift 1',
      source: 'AP EAPCET 2022'
    }
  ];

  for (const q of questions) {
    await query(
      `INSERT INTO questions (id, subject_id, chapter_id, question_text, question_text_te, option_a, option_a_te, option_b, option_b_te, option_c, option_c_te, option_d, option_d_te, correct_option, explanation, explanation_te, difficulty, state_applicability, previous_year, shift, source, is_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        q.id, q.subject_id, q.chapter_id, q.question_text, q.question_text_te,
        q.option_a, q.option_a_te, q.option_b, q.option_b_te, q.option_c, q.option_c_te, q.option_d, q.option_d_te,
        q.correct_option, q.explanation, q.explanation_te, q.difficulty, q.state_applicability,
        q.previous_year, q.shift, q.source, 1
      ]
    );
  }

  // 5. PREVIOUS QUESTION PAPERS
  console.log('Seeding previous question papers...');
  const papers = [
    {
      id: 'paper_ap_2024_s1',
      state: 'AP',
      exam_name: 'AP EAPCET 2024 (Engineering MPC)',
      year: 2024,
      shift: 'Shift 1 (Forenoon)',
      date: '2024-05-18',
      subject: 'Engineering (MPC)',
      pdf_url: '/uploads/papers/ap_eapcet_2024_shift1.pdf',
      source_url: 'https://cets.apsche.ap.gov.in',
      answer_key_status: 'OFFICIAL_KEY_ATTACHED',
      language: 'BILINGUAL',
      is_published: 1,
      verification_status: 'VERIFIED'
    },
    {
      id: 'paper_ap_2024_s2',
      state: 'AP',
      exam_name: 'AP EAPCET 2024 (Engineering MPC)',
      year: 2024,
      shift: 'Shift 2 (Afternoon)',
      date: '2024-05-18',
      pdf_url: '/uploads/papers/ap_eapcet_2024_shift2.pdf',
      source_url: 'https://cets.apsche.ap.gov.in',
      answer_key_status: 'OFFICIAL_KEY_ATTACHED',
      language: 'BILINGUAL',
      is_published: 1,
      verification_status: 'VERIFIED'
    },
    {
      id: 'paper_ap_2023_s1',
      state: 'AP',
      exam_name: 'AP EAPCET 2023 (Engineering MPC)',
      year: 2023,
      shift: 'Shift 1 (Forenoon)',
      date: '2023-05-15',
      pdf_url: '/uploads/papers/ap_eapcet_2023_shift1.pdf',
      source_url: 'https://cets.apsche.ap.gov.in',
      answer_key_status: 'OFFICIAL_KEY_ATTACHED',
      language: 'BILINGUAL',
      is_published: 1,
      verification_status: 'VERIFIED'
    },
    {
      id: 'paper_ts_2024_s1',
      state: 'TS',
      exam_name: 'TS EAPCET 2024 (Engineering MPC)',
      year: 2024,
      shift: 'Shift 1 (Forenoon)',
      date: '2024-05-09',
      subject: 'Engineering (MPC)',
      pdf_url: '/uploads/papers/ts_eapcet_2024_shift1.pdf',
      source_url: 'https://eapcet.tsche.ac.in',
      answer_key_status: 'OFFICIAL_KEY_ATTACHED',
      language: 'BILINGUAL',
      is_published: 1,
      verification_status: 'VERIFIED'
    },
    {
      id: 'paper_ts_2023_s1',
      state: 'TS',
      exam_name: 'TS EAPCET 2023 (Engineering MPC)',
      year: 2023,
      shift: 'Shift 1 (Forenoon)',
      date: '2023-05-12',
      pdf_url: '/uploads/papers/ts_eapcet_2023_shift1.pdf',
      source_url: 'https://eapcet.tsche.ac.in',
      answer_key_status: 'OFFICIAL_KEY_ATTACHED',
      language: 'BILINGUAL',
      is_published: 1,
      verification_status: 'VERIFIED'
    }
  ];

  for (const pap of papers) {
    await query(
      `INSERT INTO previous_papers (id, state, exam_name, year, shift, date, subject, pdf_url, source_url, answer_key_status, language, is_published, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [pap.id, pap.state, pap.exam_name, pap.year, pap.shift, pap.date, pap.subject || 'Engineering (MPC)', pap.pdf_url, pap.source_url, pap.answer_key_status, pap.language, pap.is_published, pap.verification_status]
    );
  }

  // 6. FORMULAS (Maths, Physics, Chemistry)
  console.log('Seeding formula bank...');
  const formulas = [
    {
      id: 'f_m_1',
      subject_id: 'sub_math',
      chapter_id: 'chap_math_1',
      title: 'Standard Derivative of Power and Trig Functions',
      title_te: 'ప్రామాణిక అవకలజ సూత్రాలు',
      notation_latex: '\\frac{d}{dx}(x^n) = n x^{n-1}, \\quad \\frac{d}{dx}(\\sin x) = \\cos x, \\quad \\frac{d}{dx}(\\tan x) = \\sec^2 x',
      explanation: 'Essential fundamental derivatives for calculus questions in EAPCET. Applies for all real n.',
      explanation_te: 'కాల్క్యులస్ సమస్యల సాధనలో ప్రాథమిక అవకలజ సూత్రాలు.',
      variables_json: JSON.stringify({ x: 'Independent variable', n: 'Real exponent power' }),
      examples: 'd/dx(x^5) = 5x^4; d/dx(sin(3x)) = 3 cos(3x).'
    },
    {
      id: 'f_m_2',
      subject_id: 'sub_math',
      chapter_id: 'chap_math_2',
      title: 'Equation of Tangent to a Circle',
      title_te: 'వృత్త స్పర్శరేఖ సమీకరణం',
      notation_latex: 'x x_1 + y y_1 + g(x + x_1) + f(y + y_1) + c = 0',
      explanation: 'Equation of tangent to the circle S \\equiv x^2 + y^2 + 2gx + 2fy + c = 0 at the point P(x_1, y_1).',
      explanation_te: 'P(x_1, y_1) బిందువు వద్ద వృత్తం S = 0 కి స్పర్శరేఖ సమీకరణం.',
      variables_json: JSON.stringify({ '(x1, y1)': 'Point on circle', '(g, f)': 'Circle center parameters', c: 'Constant' }),
      examples: 'Tangent to x^2 + y^2 = 25 at (3, 4) is 3x + 4y = 25.'
    },
    {
      id: 'f_p_1',
      subject_id: 'sub_phy',
      chapter_id: 'chap_phy_1',
      title: 'Work-Energy Theorem & Conservation of Energy',
      title_te: 'పని-శక్తి సిద్ధాంతం',
      notation_latex: 'W_{\\text{net}} = \\Delta K = \\frac{1}{2}m v_f^2 - \\frac{1}{2}m v_i^2',
      explanation: 'The net work done by all forces (conservative + non-conservative) equals the change in kinetic energy of the particle.',
      explanation_te: 'వస్తువుపై పనిచేసిన అన్ని బలాల వల్ల జరిగిన మొత్తం పని దాని గతిజ శక్తి మార్పుకు సమానం.',
      variables_json: JSON.stringify({ W_net: 'Net work in Joules', m: 'Mass in kg', v: 'Velocity in m/s' }),
      examples: 'Stopping distance d of a car with braking force F: F d = 1/2 m v^2.'
    },
    {
      id: 'f_p_2',
      subject_id: 'sub_phy',
      chapter_id: 'chap_phy_3',
      title: 'Ohm’s Law and Drift Velocity Relation',
      title_te: 'ఓమ్ నియమం మరియు డ్రిఫ్ట్ వేగం సూత్రం',
      notation_latex: 'I = n e A v_d, \\quad v_d = \\frac{e E \\tau}{m}',
      explanation: 'Relates electrical current I to electron density n, cross-sectional area A, elementary charge e, and drift velocity v_d.',
      explanation_te: 'కరెంట్ మరియు ఎలక్ట్రాన్ల డ్రిఫ్ట్ వేగం మధ్య సంబంధం.',
      variables_json: JSON.stringify({ I: 'Current (A)', n: 'Free electron density (m^-3)', A: 'Area (m^2)', v_d: 'Drift velocity (m/s)' }),
      examples: 'If wire diameter is doubled, drift velocity becomes 1/4th for the same current.'
    },
    {
      id: 'f_c_1',
      subject_id: 'sub_chem',
      chapter_id: 'chap_chem_2',
      title: 'Gibbs Free Energy and Spontaneity',
      title_te: 'గిబ్స్ ఉచిత శక్తి మరియు ఆకస్మికత సూత్రం',
      notation_latex: '\\Delta G = \\Delta H - T \\Delta S',
      explanation: 'For a spontaneous reaction at constant temperature and pressure, \\Delta G must be negative (\\Delta G < 0). At equilibrium, \\Delta G = 0.',
      explanation_te: 'స్థిర ఉష్ణోగ్రత మరియు పీడనం వద్ద ఒక రసాయన చర్య ఆకస్మికంగా జరగాలంటే \\Delta G రుణాత్మకంగా ఉండాలి.',
      variables_json: JSON.stringify({ Delta_G: 'Change in Gibbs energy (kJ/mol)', Delta_H: 'Enthalpy change', T: 'Temperature in Kelvin', Delta_S: 'Entropy change' }),
      examples: 'If \\Delta H < 0 and \\Delta S > 0, reaction is always spontaneous at all temperatures.'
    }
  ];

  for (const f of formulas) {
    await query(
      `INSERT INTO formulas (id, subject_id, chapter_id, title, title_te, notation_latex, explanation, explanation_te, variables_json, examples, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [f.id, f.subject_id, f.chapter_id, f.title, f.title_te, f.notation_latex, f.explanation, f.explanation_te, f.variables_json, f.examples, 1]
    );
  }

  // 7. STUDY MATERIALS
  console.log('Seeding study materials...');
  const materials = [
    {
      id: 'sm_1',
      subject_id: 'sub_math',
      chapter_id: 'chap_math_1',
      title: 'Differential Calculus High-Yield Revision Notes',
      description: 'Comprehensive shortcuts, standard limits, L’Hopital applications, and maximum/minimum theorem notes.',
      file_url: '/uploads/materials/math_calculus_revision.pdf',
      file_type: 'PDF',
      language: 'ENGLISH',
      download_count: 320
    },
    {
      id: 'sm_2',
      subject_id: 'sub_phy',
      chapter_id: 'chap_phy_2',
      title: 'Thermodynamics & Heat Transfer Formula Pocketbook',
      description: 'Isothermal, adiabatic, isobaric processes, heat engines, Carnot cycle, and radiation laws in one clean sheet.',
      file_url: '/uploads/materials/physics_thermo_quick_guide.pdf',
      file_type: 'PDF',
      language: 'ENGLISH',
      download_count: 245
    },
    {
      id: 'sm_3',
      subject_id: 'sub_chem',
      chapter_id: 'chap_chem_4',
      title: 'Organic Chemistry Named Reactions & Mechanisms for EAPCET',
      description: 'All 35 official named reactions with reagent tables, solvent conditions, and Telugu summary points.',
      file_url: '/uploads/materials/chemistry_organic_named_rxns.pdf',
      file_type: 'PDF',
      language: 'BILINGUAL',
      download_count: 512
    }
  ];

  for (const m of materials) {
    await query(
      `INSERT INTO study_materials (id, subject_id, chapter_id, title, description, file_url, file_type, language, download_count, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [m.id, m.subject_id, m.chapter_id, m.title, m.description, m.file_url, m.file_type, m.language, m.download_count, 1]
    );
  }

  // 8. GOVERNMENT UPDATES
  console.log('Seeding government updates...');
  const updates = [
    {
      id: 'gu_1',
      title: 'AP EAPCET 2025 Detailed Notification & Registration Dates Announced',
      description: 'APSCHE has officially released the schedule for AP EAPCET 2025. Engineering stream computer-based tests will commence in the second week of May. Online registration opens on the official portal.',
      category: 'EXAM_SCHEDULE',
      date: '2026-11-01',
      official_url: 'https://cets.apsche.ap.gov.in',
      is_published: 1,
      push_sent: 1
    },
    {
      id: 'gu_2',
      title: 'TS EAPCET 2025 Syllabus & Engineering Pattern Confirmation',
      description: 'TSCHE confirms 100% full syllabus for TS EAPCET 2025 MPC stream. The examination will consist of 160 questions (80 Maths, 40 Physics, 40 Chemistry) with no negative marks.',
      category: 'APPLICATION',
      date: '2026-10-28',
      official_url: 'https://eapcet.tsche.ac.in',
      is_published: 1,
      push_sent: 1
    },
    {
      id: 'gu_3',
      title: 'Web Counselling Phase 2 Seat Allotment Guidelines Released',
      description: 'Candidates eligible for counselling can check the verified document requirements, tuition fee waiver eligibility, and reporting timeline.',
      category: 'COUNSELLING',
      date: '2026-10-15',
      official_url: 'https://cets.apsche.ap.gov.in',
      is_published: 1,
      push_sent: 0
    }
  ];

  for (const g of updates) {
    await query(
      `INSERT INTO government_updates (id, title, description, category, date, official_url, is_published, push_sent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [g.id, g.title, g.description, g.category, g.date, g.official_url, g.is_published, g.push_sent]
    );
  }

  // 9. MOCK TESTS & PRACTICE ENGINES
  console.log('Seeding mock tests, practice tests, daily tests, and quizzes...');
  const tests = [
    {
      id: 'test_mock_1',
      title: 'AP & TS EAPCET Full Length Grand Mock Test 1',
      description: 'Full pattern EAPCET mock examination covering complete Mathematics, Physics, and Chemistry syllabus.',
      category: 'MOCK',
      duration_minutes: 180,
      total_questions: 160,
      total_marks: 160,
      negative_marks: 0.00,
      is_randomized: 1,
      instructions: '1. Total duration: 180 minutes.\n2. Total questions: 160 (80 Maths, 40 Physics, 40 Chemistry).\n3. Each correct answer carries 1 mark. No negative marking.\n4. You can navigate between sections and mark questions for review.'
    },
    {
      id: 'test_practice_1',
      title: 'Calculus & Mechanics Practice Test',
      description: 'Targeted chapter-wise practice test for strengthening core numerical skills.',
      category: 'PRACTICE',
      duration_minutes: 45,
      total_questions: 25,
      total_marks: 25,
      negative_marks: 0.00,
      is_randomized: 1,
      instructions: 'Self-paced practice. Immediate answers and solutions available upon completion.'
    },
    {
      id: 'test_daily_1',
      title: 'Daily Test: High-Yield MPC Challenge',
      description: 'Curated daily challenge questions updated every morning to build test-taking discipline.',
      category: 'DAILY',
      duration_minutes: 20,
      total_questions: 15,
      total_marks: 15,
      negative_marks: 0.00,
      is_randomized: 0,
      instructions: 'Daily test designed to be completed in 20 minutes.'
    },
    {
      id: 'test_quiz_1',
      title: 'Rapid Quiz: Organic Chemistry & Coordinate Geometry',
      description: 'Fast-paced 10-minute quiz for quick concept review.',
      category: 'QUIZ',
      duration_minutes: 10,
      total_questions: 10,
      total_marks: 10,
      negative_marks: 0.00,
      is_randomized: 1,
      instructions: 'Timed speed quiz.'
    }
  ];

  for (const t of tests) {
    await query(
      `INSERT INTO mock_tests (id, title, description, category, duration_minutes, total_questions, total_marks, negative_marks, is_randomized, instructions, resume_allowed, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [t.id, t.title, t.description, t.category, t.duration_minutes, t.total_questions, t.total_marks, t.negative_marks, t.is_randomized, t.instructions, 1, 1]
    );
  }

  // Link questions to mock tests
  const qIds = ['q_m_1', 'q_m_2', 'q_m_3', 'q_p_1', 'q_p_2', 'q_p_3', 'q_c_1', 'q_c_2', 'q_c_3'];
  let order = 1;
  for (const qId of qIds) {
    await query(
      `INSERT INTO mock_test_questions (id, test_id, question_id, question_order, marks)
       VALUES (?, ?, ?, ?, ?)`,
      [`mtq_mock1_${order}`, 'test_mock_1', qId, order, 1]
    );
    await query(
      `INSERT INTO mock_test_questions (id, test_id, question_id, question_order, marks)
       VALUES (?, ?, ?, ?, ?)`,
      [`mtq_daily1_${order}`, 'test_daily_1', qId, order, 1]
    );
    order++;
  }

  // 10. INSTITUTES & TEACHER EXAMINATIONS
  console.log('Seeding institutes and teacher exams...');
  await query(
    `INSERT INTO institutes (id, name, code, address, contact_email, contact_phone)
     VALUES (?, ?, ?, ?, ?, ?)`,
    ['inst_1', 'Sri Chaitanya Educational Institute', 'SC-HYD-01', 'Madhapur, Hyderabad, Telangana', 'admin@srichaitanya.edu.in', '+91 40 66778899']
  );

  await query(
    `INSERT INTO institute_members (id, institute_id, user_id, role)
     VALUES (?, ?, ?, ?)`,
    ['im_1', 'inst_1', 'usr_teacher_1', 'TEACHER']
  );

  await query(
    `INSERT INTO institute_exams (id, teacher_id, institute_id, title, description, exam_code, share_link, duration_minutes, total_questions, total_marks, instructions, attempt_limits, resume_rules, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'ie_1',
      'usr_teacher_1',
      'inst_1',
      'Weekly MPC Milestone Assessment - Term 2',
      'Classroom examination for MPC students preparing for EAPCET.',
      'EAP789',
      'https://cetbuddy.app/exam/join?code=EAP789',
      90,
      40,
      40,
      'Proctored examination. Focus switching is tracked. Maximum 3 warnings allowed.',
      1,
      'ALLOWED',
      'ACTIVE'
    ]
  );

  // Link questions to teacher exam
  order = 1;
  for (const qId of qIds.slice(0, 6)) {
    await query(
      `INSERT INTO institute_exam_questions (id, exam_id, question_id, question_order, marks)
       VALUES (?, ?, ?, ?, ?)`,
      [`ieq_${order}`, 'ie_1', qId, order, 1]
    );
    order++;
  }

  // 11. TUTOR REQUESTS & IN-APP CONVERSATIONS
  console.log('Seeding tutor requests and in-app messages...');
  await query(
    `INSERT INTO tutor_requests (id, student_id, tutor_id, student_name, student_phone, student_email, current_class, preferred_subjects, location, teaching_mode, message, preferred_schedule, status, contact_disclosed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'req_1',
      'usr_student_1',
      'usr_tutor_1',
      'Rohit Kumar',
      '+91 9848022338',
      'student@cetbuddy.com',
      'Class 12 / Intermediate 2nd Year (MPC)',
      'Physics, Mathematics',
      'Vijayawada (Online sessions)',
      'ONLINE',
      'Hello Dr. Kavya, I am preparing for AP EAPCET 2025 and need guidance in Physics Mechanics and Calculus numerical problem solving.',
      'Weekdays 6:00 PM - 7:30 PM',
      'ACCEPTED',
      '2026-11-02 14:30:00'
    ]
  );

  await query(
    `INSERT INTO conversations (id, participant_one_id, participant_two_id, request_id, last_message_at)
     VALUES (?, ?, ?, ?, ?)`,
    ['conv_1', 'usr_student_1', 'usr_tutor_1', 'req_1', '2026-11-03 16:45:00']
  );

  await query(
    `INSERT INTO messages (id, conversation_id, sender_id, receiver_id, message_text, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ['msg_1', 'conv_1', 'usr_student_1', 'usr_tutor_1', 'Hello Ma’am, thank you for accepting my tuition request!', 1, '2026-11-02 15:00:00']
  );

  await query(
    `INSERT INTO messages (id, conversation_id, sender_id, receiver_id, message_text, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ['msg_2', 'conv_1', 'usr_tutor_1', 'usr_student_1', 'Welcome Rohit! I have scheduled a free demo session for tomorrow at 6 PM. Please keep your Mechanics notes ready.', 1, '2026-11-02 15:30:00']
  );

  await query(
    `INSERT INTO messages (id, conversation_id, sender_id, receiver_id, message_text, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ['msg_3', 'conv_1', 'usr_student_1', 'usr_tutor_1', 'Sure Ma’am, will do. Thank you!', 0, '2026-11-03 16:45:00']
  );

  // 12. SAMPLE TEST ATTEMPT FOR STUDENT (For Performance Analytics)
  console.log('Seeding sample student attempt and performance analytics...');
  await query(
    `INSERT INTO mock_test_attempts (id, test_id, user_id, start_time, remaining_seconds, current_question_index, status, score, total_questions, correct_count, wrong_count, unattempted_count, accuracy_percentage, submitted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'att_1',
      'test_daily_1',
      'usr_student_1',
      '2026-11-03 10:00:00',
      0,
      9,
      'SUBMITTED',
      7.00,
      9,
      7,
      2,
      0,
      77.78,
      '2026-11-03 10:18:24'
    ]
  );

  // Mark answer records
  await query(
    `INSERT INTO mock_test_attempt_answers (id, attempt_id, question_id, selected_option, is_correct, is_marked_for_review, time_spent_seconds)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ['atta_1', 'att_1', 'q_m_1', 'A', 1, 0, 45]
  );
  await query(
    `INSERT INTO mock_test_attempt_answers (id, attempt_id, question_id, selected_option, is_correct, is_marked_for_review, time_spent_seconds)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ['atta_2', 'att_1', 'q_m_2', 'C', 0, 0, 60] // Wrong answer
  );
  await query(
    `INSERT INTO mock_test_attempt_answers (id, attempt_id, question_id, selected_option, is_correct, is_marked_for_review, time_spent_seconds)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ['atta_3', 'att_1', 'q_m_3', 'A', 1, 0, 90]
  );

  console.log(' CetBuddy database seeded successfully!');
}

module.exports = { seed };

if (require.main === module) {
  const { initDatabase } = require('./db');
  initDatabase().then(() => seed()).then(() => process.exit(0)).catch(err => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}

