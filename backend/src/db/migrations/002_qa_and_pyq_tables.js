const { initDatabase } = require('../db');

async function up() {
  console.log('[Migration 002] Setting up Q&A and Previous Year Tests schema...');
  const pool = await initDatabase();

  // 1. qa_entries table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS qa_entries (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      category VARCHAR(100) NOT NULL,
      subject_id BIGINT UNSIGNED NULL,
      chapter_id BIGINT UNSIGNED NULL,
      topic VARCHAR(190) NULL,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      image_url VARCHAR(1000) NULL,
      is_published TINYINT(1) DEFAULT 1,
      display_order INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_qa_category (category),
      INDEX idx_qa_subject (subject_id),
      INDEX idx_qa_published (is_published)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // 2. qa_bookmarks table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS qa_bookmarks (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT UNSIGNED NOT NULL,
      qa_id BIGINT UNSIGNED NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_user_qa (user_id, qa_id),
      INDEX idx_user_bookmarks (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // 3. Add exam_year and shift to mock_tests if not already present
  const [cols] = await pool.query('DESCRIBE mock_tests');
  const colNames = cols.map(c => c.Field);
  if (!colNames.includes('exam_year')) {
    await pool.query('ALTER TABLE mock_tests ADD COLUMN exam_year INT NULL');
    console.log('[Migration 002] Added exam_year to mock_tests');
  }
  if (!colNames.includes('shift')) {
    await pool.query('ALTER TABLE mock_tests ADD COLUMN shift VARCHAR(80) NULL');
    console.log('[Migration 002] Added shift to mock_tests');
  }

  // 4. Seed initial rich Q&A items across the 10 requested categories
  const [existingQa] = await pool.query('SELECT COUNT(*) as count FROM qa_entries');
  if (existingQa[0].count === 0) {
    const [subjects] = await pool.query('SELECT id, name FROM subjects');
    const mathSub = subjects.find(s => /math/i.test(s.name))?.id || 1;
    const phySub = subjects.find(s => /phys/i.test(s.name))?.id || 2;
    const chemSub = subjects.find(s => /chem/i.test(s.name))?.id || 3;

    const initialQAs = [
      // Mathematics – Basic Concepts
      {
        category: 'Mathematics – Basic Concepts',
        subject_id: mathSub,
        topic: 'Matrices & Determinants',
        question: 'What is the condition for a system of linear equations to have a unique solution using determinants?',
        answer: 'For a square system of linear equations AX = B with n equations and n variables, the system has a unique solution if and only if the determinant of the coefficient matrix is non-zero, i.e., |A| ≠ 0. The unique solution is given by Cramer\'s Rule: x_i = |A_i| / |A|.',
        display_order: 1
      },
      {
        category: 'Mathematics – Basic Concepts',
        subject_id: mathSub,
        topic: 'Calculus - Limits',
        question: 'When can L\'Hôpital\'s Rule be applied to evaluate a limit?',
        answer: 'L\'Hôpital\'s Rule applies directly when evaluating lim (x->a) [f(x) / g(x)] yielding indeterminate forms 0/0 or (±∞)/(±∞). If both f(x) and g(x) are differentiable around a and g\'(x) ≠ 0, then lim [f(x)/g(x)] = lim [f\'(x)/g\'(x)].',
        display_order: 2
      },

      // Physics – Basic Concepts
      {
        category: 'Physics – Basic Concepts',
        subject_id: phySub,
        topic: 'Rotational Motion',
        question: 'What is the relationship between torque, moment of inertia, and angular acceleration?',
        answer: 'The rotational analogue of Newton\'s Second Law is τ = I · α, where τ is the net external torque (N·m), I is the moment of inertia about the axis of rotation (kg·m²), and α is the angular acceleration (rad/s²).',
        display_order: 3
      },
      {
        category: 'Physics – Basic Concepts',
        subject_id: phySub,
        topic: 'Current Electricity',
        question: 'What is drift velocity and how is it related to electric current?',
        answer: 'Drift velocity (v_d) is the average velocity acquired by free electrons in a conductor under the influence of an applied electric field. The relation with electric current is: I = n · e · A · v_d, where n is electron density, e is charge of an electron, and A is cross-sectional area.',
        display_order: 4
      },

      // Chemistry – Basic Concepts
      {
        category: 'Chemistry – Basic Concepts',
        subject_id: chemSub,
        topic: 'Chemical Bonding',
        question: 'What is hybridization and what is the shape of an sp3 hybridized molecule like CH4?',
        answer: 'Hybridization is the intermixing of atomic orbitals of slightly different energies in an atom to form new degenerate hybrid orbitals. An sp3 hybridized central atom with 4 bonding pairs (e.g., Methane CH4) adopts a tetrahedral geometry with bond angles of 109.5°.',
        display_order: 5
      },
      {
        category: 'Chemistry – Basic Concepts',
        subject_id: chemSub,
        topic: 'Thermodynamics',
        question: 'What criteria determines the spontaneity of a chemical reaction at constant temperature and pressure?',
        answer: 'The spontaneity of a reaction at constant T and P is determined by Gibbs Free Energy change: ΔG = ΔH - TΔS. A process is spontaneous if ΔG < 0 (negative), at equilibrium if ΔG = 0, and non-spontaneous if ΔG > 0.',
        display_order: 6
      },

      // Important Definitions
      {
        category: 'Important Definitions',
        subject_id: phySub,
        topic: 'Electrostatics',
        question: 'Define Electric Potential at a point in an electrostatic field.',
        answer: 'Electric potential (V) at a point is defined as the amount of work done by an external agent in bringing a unit positive test charge from infinity to that point against electrostatic forces without acceleration. Its SI unit is Volt (J/C).',
        display_order: 7
      },
      {
        category: 'Important Definitions',
        subject_id: chemSub,
        topic: 'Solutions',
        question: 'Define Molality (m) and state why it is preferred over Molarity in temperature-varying conditions.',
        answer: 'Molality (m) is defined as the number of moles of solute dissolved in 1 kg (1000 g) of solvent: m = (moles of solute) / (mass of solvent in kg). Unlike molarity, molality depends only on mass, not volume, and is completely temperature-independent.',
        display_order: 8
      },

      // Important Laws and Principles
      {
        category: 'Important Laws and Principles',
        subject_id: phySub,
        topic: 'Electromagnetic Induction',
        question: 'State Faraday\'s Law and Lenz\'s Law of Electromagnetic Induction.',
        answer: 'Faraday\'s Law: The magnitude of induced EMF in a circuit is directly proportional to the rate of change of magnetic flux through the circuit: ε = -dΦ/dt. Lenz\'s Law (indicated by the negative sign) states that the direction of the induced current is always such that it opposes the change in magnetic flux that produces it.',
        display_order: 9
      },
      {
        category: 'Important Laws and Principles',
        subject_id: chemSub,
        topic: 'Chemical Equilibrium',
        question: 'State Le Chatelier\'s Principle with an example.',
        answer: 'Le Chatelier\'s Principle states that if a system in dynamic equilibrium is subjected to a disturbance in concentration, temperature, or pressure, the system will shift its equilibrium position to counteract and undo the effect of that change.',
        display_order: 10
      },

      // Formula Explanations
      {
        category: 'Formula Explanations',
        subject_id: mathSub,
        topic: 'Coordinate Geometry',
        question: 'Explain the Perpendicular Distance formula from point (x1, y1) to line Ax + By + C = 0.',
        answer: 'The perpendicular distance d is given by d = |A·x1 + B·y1 + C| / √(A² + B²). The numerator evaluates the line equation at the target point, and the absolute value guarantees positive distance. Dividing by the magnitude of the normal vector (A, B) normalizes the metric.',
        display_order: 11
      },
      {
        category: 'Formula Explanations',
        subject_id: phySub,
        topic: 'Modern Physics',
        question: 'Explain Einstein\'s Photoelectric Equation: hν = Φ + K_max.',
        answer: 'Einstein\'s equation states energy conservation for an individual photon-electron interaction: hν is incident photon energy (h = Planck\'s constant, ν = frequency). Φ is the work function (minimum energy needed to liberate electron), and K_max is maximum kinetic energy of emitted photoelectrons (½ m v_max² = e V_s, where V_s is stopping potential).',
        display_order: 12
      },

      // Frequently Asked Questions
      {
        category: 'Frequently Asked Questions',
        subject_id: null,
        topic: 'Exam Pattern',
        question: 'What is the subject-wise question distribution and marking scheme in AP/TS EAPCET?',
        answer: 'Both AP EAPCET and TS EAPCET consist of 160 multiple-choice questions for 160 marks (Duration: 3 hours / 180 minutes):\n• Mathematics: 80 Questions (80 Marks)\n• Physics: 40 Questions (40 Marks)\n• Chemistry: 40 Questions (40 Marks)\nThere is NO negative marking for incorrect answers.',
        display_order: 13
      },

      // EAPCET Exam FAQs
      {
        category: 'EAPCET Exam FAQs',
        subject_id: null,
        topic: 'CBT Navigation & Guidelines',
        question: 'Can I switch between Mathematics, Physics, and Chemistry sections during the computer-based exam?',
        answer: 'Yes! In the official EAPCET Computer-Based Test (CBT), you have complete freedom to navigate between sections and questions at any time during the 180-minute window. You can bookmark questions for review and clear responses whenever needed.',
        display_order: 14
      },

      // Preparation Tips
      {
        category: 'Preparation Tips',
        subject_id: null,
        topic: 'Study Strategy',
        question: 'What is the optimal time-allocation strategy during the 180-minute EAPCET exam?',
        answer: 'Recommended allocation:\n1. Chemistry (35–40 mins): Quick direct theory and formula questions.\n2. Physics (50–55 mins): Concept and calculation problems.\n3. Mathematics (75–80 mins): 80 questions require substantial time.\n4. Final Review (10 mins): Attempt all remaining unattempted questions since there is NO negative marking!',
        display_order: 15
      },

      // Common Student Doubts
      {
        category: 'Common Student Doubts',
        subject_id: null,
        topic: 'Normalization Process',
        question: 'How does normalization of marks work across different shifts in EAPCET?',
        answer: 'Since exams are conducted across multiple days and shifts, normalized marks are calculated to adjust for variations in paper difficulty. The standard formula compares top 0.1% student marks and mean marks across your specific shift against the global multi-session pool to ensure fair ranking.',
        display_order: 16
      }
    ];

    for (const item of initialQAs) {
      await pool.query(
        `INSERT INTO qa_entries (category, subject_id, topic, question, answer, display_order, is_published)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [item.category, item.subject_id, item.topic, item.question, item.answer, item.display_order]
      );
    }
    console.log(`[Migration 002] Seeded ${initialQAs.length} initial Q&A entries.`);
  }

  console.log('[Migration 002] Setup complete!');
}

up().then(() => process.exit(0)).catch(err => {
  console.error('[Migration 002] Failed:', err);
  process.exit(1);
});
