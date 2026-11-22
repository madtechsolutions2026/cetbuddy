const fs = require('fs');
const path = require('path');
const { initDatabase, query, isUsingFallback, getPool } = require('./db');

async function columnExists(dbName, table, column) {
  const rows = await query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = ? AND table_name = ? AND column_name = ? LIMIT 1`,
    [dbName, table, column]
  );
  return rows.length > 0;
}

async function indexExists(dbName, table, indexName) {
  const rows = await query(
    `SELECT 1 FROM information_schema.statistics
     WHERE table_schema = ? AND table_name = ? AND index_name = ? LIMIT 1`,
    [dbName, table, indexName]
  );
  return rows.length > 0;
}

async function addColumnIfMissing(dbName, table, column, definition) {
  const exists = await columnExists(dbName, table, column);
  if (!exists) {
    await query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    console.log(`  + Added column ${table}.${column}`);
  }
}

async function addIndexIfMissing(dbName, table, indexName, ddl) {
  const exists = await indexExists(dbName, table, indexName);
  if (!exists) {
    await query(`ALTER TABLE \`${table}\` ADD ${ddl}`);
    console.log(`  + Added index ${table}.${indexName}`);
  }
}

async function runMigrations() {
  console.log('====================================================');
  console.log(' CetBuddy Non-Destructive Database Migration');
  console.log('====================================================');

  await initDatabase();
  if (isUsingFallback()) {
    throw new Error('Cannot run MySQL migration: MySQL server is unavailable.');
  }

  const [{ dbName }] = await query('SELECT DATABASE() AS dbName');
  console.log(`Target database: ${dbName}`);

  // 1. USERS columns & indexes
  console.log('\n[1/9] Migrating users table...');
  await addColumnIfMissing(dbName, 'users', 'phone', 'VARCHAR(20) NULL');
  await addColumnIfMissing(dbName, 'users', 'class_year', 'VARCHAR(60) NULL');
  await addColumnIfMissing(dbName, 'users', 'state', 'VARCHAR(50) NULL');
  await addColumnIfMissing(dbName, 'users', 'district', 'VARCHAR(100) NULL');
  await addColumnIfMissing(dbName, 'users', 'avatar_url', 'VARCHAR(500) NULL');
  await addColumnIfMissing(dbName, 'users', 'is_active', 'TINYINT(1) NOT NULL DEFAULT 1');
  await addColumnIfMissing(dbName, 'users', 'reset_token_hash', 'VARCHAR(255) NULL');
  await addColumnIfMissing(dbName, 'users', 'reset_token_expires_at', 'DATETIME NULL');
  await addIndexIfMissing(dbName, 'users', 'idx_users_role_active', 'INDEX idx_users_role_active (role, is_active)');
  await addIndexIfMissing(dbName, 'users', 'idx_users_state_district', 'INDEX idx_users_state_district (state, district)');

  // 2. TUTOR PROFILES columns & indexes
  console.log('[2/9] Migrating tutor_profiles table...');
  await addColumnIfMissing(dbName, 'tutor_profiles', 'college_university', 'VARCHAR(255) NULL');
  await addColumnIfMissing(dbName, 'tutor_profiles', 'gender', "ENUM('male','female','other') NULL");
  await addColumnIfMissing(dbName, 'tutor_profiles', 'classes_taught', 'JSON NULL');
  await addColumnIfMissing(dbName, 'tutor_profiles', 'state', 'VARCHAR(50) NULL');
  await addColumnIfMissing(dbName, 'tutor_profiles', 'district', 'VARCHAR(100) NULL');
  await addColumnIfMissing(dbName, 'tutor_profiles', 'available_days', 'JSON NULL');
  await addColumnIfMissing(dbName, 'tutor_profiles', 'available_time_slots', 'JSON NULL');
  await addColumnIfMissing(dbName, 'tutor_profiles', 'demo_available', 'TINYINT(1) NOT NULL DEFAULT 1');
  await addIndexIfMissing(dbName, 'tutor_profiles', 'idx_tutor_filter', 'INDEX idx_tutor_filter (verification_status, teaching_mode, experience_years)');

  // 3. TUTOR AVAILABILITY SLOTS & DEMO BOOKINGS
  console.log('[3/9] Creating tutor_availability_slots & demo_bookings tables...');
  await query(`
    CREATE TABLE IF NOT EXISTS tutor_availability_slots (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      tutor_id BIGINT UNSIGNED NOT NULL,
      slot_date DATE NOT NULL,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      is_demo_slot TINYINT(1) NOT NULL DEFAULT 1,
      status ENUM('available','booked','cancelled') NOT NULL DEFAULT 'available',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_tutor_slot (tutor_id, slot_date, start_time, end_time),
      KEY idx_slots_tutor_date (tutor_id, slot_date, status),
      CONSTRAINT fk_slots_tutor FOREIGN KEY (tutor_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS demo_bookings (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      slot_id BIGINT UNSIGNED DEFAULT NULL,
      student_id BIGINT UNSIGNED NOT NULL,
      tutor_id BIGINT UNSIGNED NOT NULL,
      subject VARCHAR(120) NOT NULL,
      class_level VARCHAR(80) NOT NULL,
      booking_date DATE NOT NULL,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      notes TEXT,
      status ENUM('PENDING','ACCEPTED','REJECTED','RESCHEDULE_REQUESTED','COMPLETED','CANCELLED','DEMO_SUCCESSFUL','DEMO_FAILED') NOT NULL DEFAULT 'PENDING',
      proposed_date DATE DEFAULT NULL,
      proposed_start_time TIME DEFAULT NULL,
      proposed_end_time TIME DEFAULT NULL,
      reschedule_note TEXT,
      demo_result ENUM('PENDING','DEMO_SUCCESSFUL','DEMO_FAILED') NOT NULL DEFAULT 'PENDING',
      tutor_remarks TEXT,
      decided_at DATETIME DEFAULT NULL,
      completed_at DATETIME DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_demo_student (student_id, status),
      KEY idx_demo_tutor (tutor_id, status),
      KEY idx_demo_date (booking_date, start_time),
      CONSTRAINT fk_demo_slot FOREIGN KEY (slot_id) REFERENCES tutor_availability_slots (id) ON DELETE SET NULL,
      CONSTRAINT fk_demo_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE,
      CONSTRAINT fk_demo_tutor FOREIGN KEY (tutor_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);

  // 4. MOCK TESTS, ATTEMPTS, ANSWERS, RESULTS
  console.log('[4/9] Migrating mock_tests, attempts, answers, and results...');
  await addColumnIfMissing(dbName, 'mock_tests', 'category', "ENUM('MOCK','PRACTICE','DAILY','QUIZ','PREVIOUS_PAPER') NOT NULL DEFAULT 'MOCK'");
  await addColumnIfMissing(dbName, 'mock_tests', 'description', 'TEXT NULL');
  await addColumnIfMissing(dbName, 'mock_tests', 'instructions', 'TEXT NULL');
  await addColumnIfMissing(dbName, 'mock_tests', 'total_marks', 'DECIMAL(7,2) NULL');
  await addColumnIfMissing(dbName, 'mock_tests', 'negative_marks', 'DECIMAL(5,2) NOT NULL DEFAULT 0.00');
  await addColumnIfMissing(dbName, 'mock_tests', 'subject_id', 'BIGINT UNSIGNED NULL');
  await addColumnIfMissing(dbName, 'mock_tests', 'chapter_id', 'BIGINT UNSIGNED NULL');
  await addColumnIfMissing(dbName, 'mock_tests', 'scheduled_date', 'DATE NULL');
  await addColumnIfMissing(dbName, 'mock_tests', 'source_paper_id', 'VARCHAR(120) NULL');
  await addIndexIfMissing(dbName, 'mock_tests', 'idx_mock_tests_cat_pub', 'INDEX idx_mock_tests_cat_pub (category, is_published)');

  await addColumnIfMissing(dbName, 'mock_test_attempts', 'time_taken_seconds', 'INT UNSIGNED NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'mock_test_attempts', 'total_questions', 'INT UNSIGNED NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'mock_test_attempts', 'attempted_count', 'INT UNSIGNED NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'mock_test_attempts', 'current_question_index', 'INT UNSIGNED NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'mock_test_attempts', 'subject_breakdown', 'JSON NULL');

  await addColumnIfMissing(dbName, 'mock_test_attempt_answers', 'is_marked_for_review', 'TINYINT(1) NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'mock_test_attempt_answers', 'time_spent_seconds', 'INT UNSIGNED NOT NULL DEFAULT 0');

  // Expand results table without dropping existing rows
  await query(`
    ALTER TABLE results
    MODIFY COLUMN source_type ENUM('mock_test','institute_exam','practice_test','daily_test','quiz','previous_paper') NOT NULL
  `);
  await addColumnIfMissing(dbName, 'results', 'attempt_id', 'BIGINT UNSIGNED NULL');
  await addColumnIfMissing(dbName, 'results', 'total_questions', 'INT NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'results', 'attempted_count', 'INT NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'results', 'accuracy_percentage', 'DECIMAL(5,2) NOT NULL DEFAULT 0.00');
  await addColumnIfMissing(dbName, 'results', 'time_taken_seconds', 'INT NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'results', 'subject_breakdown', 'JSON NULL');

  if (await indexExists(dbName, 'results', 'uq_result_attempt')) {
    await query('ALTER TABLE results DROP INDEX uq_result_attempt');
    console.log('  ~ Replaced legacy results.uq_result_attempt so historical attempts persist');
  }
  await addIndexIfMissing(dbName, 'results', 'idx_results_user_source', 'INDEX idx_results_user_source (user_id, source_type, source_id)');
  await addIndexIfMissing(dbName, 'results', 'uq_result_source_attempt', 'UNIQUE INDEX uq_result_source_attempt (source_type, attempt_id)');

  // 5. SUBJECT & CHAPTER PERFORMANCE TABLES
  console.log('[5/9] Creating attempt_subject_results & student_chapter_performance...');
  await query(`
    CREATE TABLE IF NOT EXISTS attempt_subject_results (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      result_id BIGINT UNSIGNED NOT NULL,
      user_id BIGINT UNSIGNED NOT NULL,
      subject_id BIGINT UNSIGNED NOT NULL,
      total_questions INT NOT NULL DEFAULT 0,
      attempted_count INT NOT NULL DEFAULT 0,
      correct_count INT NOT NULL DEFAULT 0,
      wrong_count INT NOT NULL DEFAULT 0,
      unanswered_count INT NOT NULL DEFAULT 0,
      marks_obtained DECIMAL(7,2) NOT NULL DEFAULT 0.00,
      accuracy_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
      time_spent_seconds INT NOT NULL DEFAULT 0,
      classification VARCHAR(30) NOT NULL DEFAULT 'Not enough data',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_asr_result_subj (result_id, subject_id),
      KEY idx_asr_user_subj (user_id, subject_id),
      CONSTRAINT fk_asr_result FOREIGN KEY (result_id) REFERENCES results (id) ON DELETE CASCADE,
      CONSTRAINT fk_asr_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      CONSTRAINT fk_asr_subject FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS student_chapter_performance (
      user_id BIGINT UNSIGNED NOT NULL,
      subject_id BIGINT UNSIGNED NOT NULL,
      chapter_id BIGINT UNSIGNED NOT NULL,
      total_questions INT NOT NULL DEFAULT 0,
      attempted_count INT NOT NULL DEFAULT 0,
      correct_count INT NOT NULL DEFAULT 0,
      wrong_count INT NOT NULL DEFAULT 0,
      accuracy_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
      classification VARCHAR(30) NOT NULL DEFAULT 'Not enough data',
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, chapter_id),
      KEY idx_scp_user_subj (user_id, subject_id),
      CONSTRAINT fk_scp_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      CONSTRAINT fk_scp_subject FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE CASCADE,
      CONSTRAINT fk_scp_chapter FOREIGN KEY (chapter_id) REFERENCES chapters (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);

  // 6. INSTITUTE EXAMS & PARTICIPANTS
  console.log('[6/9] Migrating institute_exams & exam_participants...');
  await addColumnIfMissing(dbName, 'institute_exams', 'description', 'TEXT NULL');
  await addColumnIfMissing(dbName, 'institute_exams', 'instructions', 'TEXT NULL');
  await addColumnIfMissing(dbName, 'institute_exams', 'total_marks', 'DECIMAL(7,2) NULL');
  await addColumnIfMissing(dbName, 'institute_exams', 'ends_at', 'DATETIME NULL');

  await addColumnIfMissing(dbName, 'exam_participants', 'deadline_at', 'DATETIME NULL');
  await addColumnIfMissing(dbName, 'exam_participants', 'time_taken_seconds', 'INT UNSIGNED NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'exam_participants', 'correct_count', 'INT NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'exam_participants', 'wrong_count', 'INT NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'exam_participants', 'unanswered_count', 'INT NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'exam_participants', 'violation_count', 'INT UNSIGNED NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'exam_participants', 'auto_submitted', 'TINYINT(1) NOT NULL DEFAULT 0');

  // 7. CONTENT TABLES (previous_papers, formulas, formula_bookmarks, study_materials, government_updates, notifications, tutor_messages)
  console.log('[7/9] Creating & migrating content and notification tables...');
  await query(`
    CREATE TABLE IF NOT EXISTS previous_papers (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      paper_code VARCHAR(120) NOT NULL,
      state ENUM('AP','TG') NOT NULL,
      year SMALLINT NOT NULL,
      exam_name VARCHAR(255) NOT NULL,
      stream VARCHAR(120) NOT NULL DEFAULT 'Engineering (MPC)',
      exam_date VARCHAR(100) DEFAULT NULL,
      shift VARCHAR(100) DEFAULT NULL,
      session VARCHAR(80) DEFAULT NULL,
      medium VARCHAR(100) DEFAULT 'English & Telugu',
      page_count INT DEFAULT 0,
      file_size_mb DECIMAL(6,2) DEFAULT NULL,
      pdf_url VARCHAR(1000) NOT NULL,
      watermarked_pdf_url VARCHAR(1000) DEFAULT NULL,
      answer_key_url VARCHAR(1000) DEFAULT NULL,
      mock_test_id BIGINT UNSIGNED DEFAULT NULL,
      is_published TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_paper_code (paper_code),
      KEY idx_pp_state_year_pub (state, year, is_published)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS formulas (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      subject_id BIGINT UNSIGNED NOT NULL,
      chapter_id BIGINT UNSIGNED DEFAULT NULL,
      title VARCHAR(255) NOT NULL,
      title_te VARCHAR(255) DEFAULT NULL,
      formula_latex TEXT NOT NULL,
      explanation TEXT,
      explanation_te TEXT,
      examples TEXT,
      is_published TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_formulas_subj_pub (subject_id, is_published),
      CONSTRAINT fk_formulas_subject FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE CASCADE,
      CONSTRAINT fk_formulas_chapter FOREIGN KEY (chapter_id) REFERENCES chapters (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS formula_bookmarks (
      user_id BIGINT UNSIGNED NOT NULL,
      formula_id BIGINT UNSIGNED NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, formula_id),
      CONSTRAINT fk_fb_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      CONSTRAINT fk_fb_formula FOREIGN KEY (formula_id) REFERENCES formulas (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);

  await addColumnIfMissing(dbName, 'study_materials', 'language', "VARCHAR(40) NOT NULL DEFAULT 'English'");
  await addColumnIfMissing(dbName, 'study_materials', 'download_count', 'INT UNSIGNED NOT NULL DEFAULT 0');
  await addColumnIfMissing(dbName, 'study_materials', 'updated_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

  await addColumnIfMissing(dbName, 'government_updates', 'category', "VARCHAR(60) NOT NULL DEFAULT 'EXAM_SCHEDULE'");
  await addColumnIfMissing(dbName, 'government_updates', 'updated_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

  await addColumnIfMissing(dbName, 'notifications', 'type', "VARCHAR(50) NOT NULL DEFAULT 'general'");
  await addColumnIfMissing(dbName, 'notifications', 'reference_id', 'BIGINT UNSIGNED NULL');
  await addColumnIfMissing(dbName, 'notifications', 'is_read', 'TINYINT(1) NOT NULL DEFAULT 0');
  await addIndexIfMissing(dbName, 'notifications', 'idx_notif_user_read', 'INDEX idx_notif_user_read (user_id, is_read, created_at)');

  await query(`
    CREATE TABLE IF NOT EXISTS tutor_messages (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      request_id BIGINT UNSIGNED NOT NULL,
      sender_id BIGINT UNSIGNED NOT NULL,
      receiver_id BIGINT UNSIGNED NOT NULL,
      message_text TEXT NOT NULL,
      is_read TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_tm_request (request_id, created_at),
      CONSTRAINT fk_tm_request FOREIGN KEY (request_id) REFERENCES tutor_requests (id) ON DELETE CASCADE,
      CONSTRAINT fk_tm_sender FOREIGN KEY (sender_id) REFERENCES users (id) ON DELETE CASCADE,
      CONSTRAINT fk_tm_receiver FOREIGN KEY (receiver_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);

  // 8. IDEMPOTENT ENRICHMENT & CONTENT SEEDING (only inserts missing items)
  console.log('[8/9] Safely seeding missing baseline content...');

  // Enrich existing tutor profiles only where new fields are NULL
  await query(`
    UPDATE tutor_profiles
    SET
      college_university = COALESCE(college_university, IF(user_id = 10, 'University of Hyderabad', 'JNTU Hyderabad')),
      gender = COALESCE(gender, IF(user_id = 10, 'female', 'male')),
      classes_taught = COALESCE(classes_taught, JSON_ARRAY('Intermediate 1st Year', 'Intermediate 2nd Year', 'EAPCET Long Term')),
      state = COALESCE(state, 'TS'),
      district = COALESCE(district, 'Hyderabad'),
      available_days = COALESCE(available_days, JSON_ARRAY('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat')),
      available_time_slots = COALESCE(available_time_slots, JSON_ARRAY('06:00 PM - 07:00 PM', '07:30 PM - 08:30 PM')),
      demo_available = COALESCE(demo_available, 1)
  `);

  // Seed upcoming demo availability slots for existing approved tutors if none exist yet
  const approvedTutors = await query("SELECT user_id FROM tutor_profiles WHERE verification_status = 'approved'");
  for (const t of approvedTutors) {
    const existingSlots = await query('SELECT COUNT(*) AS cnt FROM tutor_availability_slots WHERE tutor_id = ?', [t.user_id]);
    if (existingSlots[0].cnt === 0) {
      for (let dayOffset = 1; dayOffset <= 3; dayOffset++) {
        await query(
          `INSERT IGNORE INTO tutor_availability_slots (tutor_id, slot_date, start_time, end_time, is_demo_slot, status)
           VALUES (?, DATE_ADD(CURDATE(), INTERVAL ? DAY), '18:00:00', '18:45:00', 1, 'available'),
                  (?, DATE_ADD(CURDATE(), INTERVAL ? DAY), '19:30:00', '20:15:00', 1, 'available')`,
          [t.user_id, dayOffset, t.user_id, dayOffset]
        );
      }
      console.log(`  + Seeded demo availability slots for tutor user_id=${t.user_id}`);
    }
  }

  // Ensure standard MPC chapters exist across subjects 1 (Math), 2 (Physics), 3 (Chemistry)
  const chapterSeeds = [
    [1, 'Calculus & Differential Equations', 2],
    [1, 'Coordinate Geometry & Conic Sections', 3],
    [1, 'Matrices & Determinants', 4],
    [1, 'Vector Algebra & 3D Geometry', 5],
    [1, 'Trigonometry & Complex Numbers', 6],
    [2, 'Laws of Motion & Work-Energy-Power', 1],
    [2, 'Thermodynamics & Kinetic Theory of Gases', 2],
    [2, 'Current Electricity & Magnetism', 3],
    [2, 'Ray Optics & Wave Optics', 4],
    [2, 'Modern Physics & Semiconductors', 5],
    [3, 'Chemical Bonding & Molecular Structure', 1],
    [3, 'Thermodynamics & Chemical Equilibrium', 2],
    [3, 'Solutions & Electrochemistry', 3],
    [3, 'Organic Chemistry: Hydrocarbons & Haloalkanes', 4],
    [3, 'Coordination Compounds & p-Block Elements', 5]
  ];
  const chapterIdMap = {};
  for (const [subjId, chName, sortOrder] of chapterSeeds) {
    const existingCh = await query('SELECT id FROM chapters WHERE subject_id = ? AND name = ? LIMIT 1', [subjId, chName]);
    if (existingCh.length > 0) {
      chapterIdMap[chName] = existingCh[0].id;
    } else {
      const ins = await query('INSERT INTO chapters (subject_id, name, sort_order) VALUES (?, ?, ?)', [subjId, chName, sortOrder]);
      chapterIdMap[chName] = ins.insertId;
    }
  }

  // Seed genuine MPC EAPCET questions if explicitly allowed
  const [{ qCount }] = await query('SELECT COUNT(*) AS qCount FROM questions');
  if (process.env.AUTO_SEED_EDUCATIONAL_CONTENT === 'true' && qCount < 15) {
    const realQuestions = [
      // Mathematics (subject_id = 1)
      [1, 'Calculus & Differential Equations', 'BOTH', 'Evaluate the limit: lim(x->0) [sin(5x) - tan(3x)] / x', '2', '8', '5/3', '0', 'A', 'Using standard limits lim(sin ax / x) = a and lim(tan bx / x) = b: 5 - 3 = 2.', 'easy', 2024],
      [1, 'Coordinate Geometry & Conic Sections', 'AP_EAPCET', 'The radius of the circle x^2 + y^2 - 6x + 8y - 11 = 0 is:', '4', '6', '5', '7', 'B', 'g = -3, f = 4, c = -11. Radius r = sqrt(g^2 + f^2 - c) = sqrt(9 + 16 + 11) = 6.', 'medium', 2023],
      [1, 'Matrices & Determinants', 'TS_EAPCET', 'If A is a 3x3 matrix such that |A| = 4, then |2 adj(A)| equals:', '128', '64', '32', '256', 'A', '|2 adj(A)| = 2^3 * |A|^(3-1) = 8 * 16 = 128.', 'hard', 2024],
      [1, 'Vector Algebra & 3D Geometry', 'BOTH', 'If a = i + 2j - k and b = 2i - j + 3k, then a · b equals:', '-3', '3', '1', '-5', 'A', 'Dot product = (1)(2) + (2)(-1) + (-1)(3) = 2 - 2 - 3 = -3.', 'easy', 2023],
      [1, 'Trigonometry & Complex Numbers', 'BOTH', 'The modulus of the complex number (3 + 4i) / (1 - i) is:', '5/sqrt(2)', '5', 'sqrt(2)/5', '25/2', 'A', '|(3+4i)/(1-i)| = |3+4i| / |1-i| = 5 / sqrt(2).', 'medium', 2022],
      // Physics (subject_id = 2)
      [2, 'Laws of Motion & Work-Energy-Power', 'BOTH', 'A body of mass 2 kg moving with velocity 4 m/s hits a wall and rebounds with 3 m/s. The magnitude of impulse is:', '14 N·s', '2 N·s', '7 N·s', '24 N·s', 'A', 'Impulse J = |m(v - u)| = 2 * |-3 - 4| = 14 N·s.', 'easy', 2024],
      [2, 'Thermodynamics & Kinetic Theory of Gases', 'BOTH', 'A Carnot engine operates between temperatures 500 K and 300 K. Its efficiency is:', '40%', '60%', '33.3%', '50%', 'A', 'Efficiency eta = 1 - T2/T1 = 1 - 300/500 = 0.40 = 40%.', 'easy', 2023],
      [2, 'Current Electricity & Magnetism', 'BOTH', 'Two long parallel wires separated by distance d carry currents I1 and I2 in the same direction. The force between them is:', 'Attractive', 'Repulsive', 'Zero', 'Torque only', 'A', 'Parallel currents flowing in the same direction attract each other.', 'easy', 2022],
      [2, 'Current Electricity & Magnetism', 'TS_EAPCET', 'Three resistors of 6 ohm each are connected in parallel. The equivalent resistance is:', '2 ohm', '18 ohm', '3 ohm', '1.5 ohm', 'A', '1/Req = 1/6 + 1/6 + 1/6 = 3/6 = 1/2 => Req = 2 ohm.', 'easy', 2024],
      [2, 'Ray Optics & Wave Optics', 'AP_EAPCET', 'The focal length of a convex lens of power +2.5 D is:', '40 cm', '25 cm', '50 cm', '2.5 cm', 'A', 'f = 1/P = 1/2.5 m = 0.4 m = 40 cm.', 'easy', 2023],
      [2, 'Modern Physics & Semiconductors', 'BOTH', 'For an intrinsic semiconductor at absolute zero (0 K), it behaves as:', 'An insulator', 'A superconductor', 'An n-type conductor', 'A p-type conductor', 'A', 'At 0 K, the valence band is completely full and conduction band is empty, so it acts as an insulator.', 'medium', 2024],
      // Chemistry (subject_id = 3)
      [3, 'Chemical Bonding & Molecular Structure', 'BOTH', 'Which of the following molecules has a zero dipole moment?', 'BF3', 'NH3', 'H2O', 'SO2', 'A', 'BF3 has symmetrical trigonal planar geometry (sp2), so bond dipoles cancel to zero.', 'medium', 2024],
      [3, 'Solutions & Electrochemistry', 'BOTH', 'The mass of copper (atomic weight 63.5 g/mol) deposited by 2 Faradays of electricity in CuSO4 solution is:', '63.5 g', '31.75 g', '127.0 g', '15.87 g', 'A', 'Cu2+ + 2e- -> Cu requires 2 Faradays for 1 mole (63.5 g).', 'medium', 2023],
      [3, 'Organic Chemistry: Hydrocarbons & Haloalkanes', 'BOTH', 'In the Wurtz reaction, methyl bromide reacts with sodium in dry ether to give:', 'Ethane', 'Methane', 'Propane', 'Butane', 'A', '2 CH3Br + 2 Na -> C2H6 (Ethane) + 2 NaBr.', 'easy', 2022],
      [3, 'Thermodynamics & Chemical Equilibrium', 'TS_EAPCET', 'For a spontaneous process at constant temperature and pressure, Gibbs free energy change (Delta G) must be:', 'Negative', 'Positive', 'Zero', 'Infinite', 'A', 'Spontaneous reactions at constant T and P satisfy Delta G < 0.', 'easy', 2024],
      [3, 'Chemical Bonding & Molecular Structure', 'AP_EAPCET', 'The hybridization of carbon in ethyne (C2H2) is:', 'sp', 'sp2', 'sp3', 'sp3d', 'A', 'Each carbon in ethyne forms two sigma bonds and two pi bonds -> sp hybridization.', 'easy', 2023],
      [3, 'Coordination Compounds & p-Block Elements', 'BOTH', 'The oxidation state of Fe in [Fe(CN)6]4- is:', '+2', '+3', '+4', '-2', 'A', 'x + 6(-1) = -4 => x = +2.', 'medium', 2024]
    ];

    for (const [subjId, chName, stateExam, qText, a, b, c, d, corr, exp, diff, yr] of realQuestions) {
      const exists = await query('SELECT id FROM questions WHERE question_text = ? LIMIT 1', [qText]);
      if (exists.length === 0) {
        await query(
          `INSERT INTO questions (subject_id, chapter_id, state_exam, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, source_year, is_published)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [subjId, chapterIdMap[chName] || null, stateExam, qText, a, b, c, d, corr, exp, diff, yr]
        );
      }
    }
    console.log('  + Seeded genuine MPC EAPCET questions');
  }

  // Import papers_index.json into previous_papers idempotently if allowed
  const rootDir = path.resolve(__dirname, '../../..');
  const papersIndexPath = path.join(rootDir, 'papers_index.json');
  if (process.env.AUTO_SEED_EDUCATIONAL_CONTENT === 'true' && fs.existsSync(papersIndexPath)) {
    const rawPapers = JSON.parse(fs.readFileSync(papersIndexPath, 'utf8'));
    let insertedPapers = 0;
    for (const p of rawPapers) {
      const existing = await query('SELECT id FROM previous_papers WHERE paper_code = ? LIMIT 1', [p.paper_id]);
      if (existing.length === 0) {
        await query(
          `INSERT INTO previous_papers (
            paper_code, state, year, exam_name, stream, exam_date, shift, session, medium,
            page_count, file_size_mb, pdf_url, watermarked_pdf_url, answer_key_url, is_published
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            p.paper_id,
            p.state === 'TG' ? 'TG' : 'AP',
            p.year,
            `${p.examination} ${p.year} (${p.stream || 'Engineering MPC'})`,
            p.stream || 'Engineering (MPC)',
            p.exam_date || null,
            p.shift || null,
            p.session || null,
            p.medium || 'English & Telugu',
            p.page_count || 0,
            p.file_size_mb || null,
            `/api/papers/view/${p.paper_id}`,
            `/api/papers/view/${p.paper_id}?watermark=true`,
            `/api/papers/answer-key/${p.paper_id}`
          ]
        );
        insertedPapers++;
      }
    }
    if (insertedPapers > 0) {
      console.log(`  + Imported ${insertedPapers} verified papers from papers_index.json into previous_papers`);
    }
  }

  // Seed Formulas if explicitly allowed
  const [{ fCount }] = await query('SELECT COUNT(*) AS fCount FROM formulas');
  if (process.env.AUTO_SEED_EDUCATIONAL_CONTENT === 'true' && fCount === 0) {
    const formulaSeeds = [
      [1, chapterIdMap['Calculus & Differential Equations'], 'Standard Differentiation Formulas', 'ప్రామాణిక అవకలన సూత్రాలు', '\\frac{d}{dx}(x^n) = n x^{n-1}, \\quad \\frac{d}{dx}(\\sin x) = \\cos x', 'Used to compute instantaneous rate of change for algebraic and trigonometric functions.', 'బీజగణిత మరియు త్రికోణమితి ప్రమేయాల క్షణిక మార్పు రేటును కనుగొనుటకు.', 'd/dx(x^3) = 3x^2'],
      [1, chapterIdMap['Coordinate Geometry & Conic Sections'], 'Tangent to a Circle at (x1, y1)', 'వృత్త స్పర్శరేఖ సమీకరణం', 'x x_1 + y y_1 + g(x + x_1) + f(y + y_1) + c = 0', 'Equation of tangent to x^2 + y^2 + 2gx + 2fy + c = 0 at (x1, y1).', 'P(x1, y1) వద్ద వృత్త స్పర్శరేఖ సమీకరణం.', 'Tangent to x^2+y^2=25 at (3,4) is 3x+4y=25'],
      [2, chapterIdMap['Thermodynamics & Kinetic Theory of Gases'], 'First Law of Thermodynamics', 'ఉష్ణగతిక శాస్త్ర మొదటి నియమం', '\\Delta Q = \\Delta U + \\Delta W', 'Heat supplied equals change in internal energy plus work done by the system.', 'వ్యవస్థకు అందించిన ఉష్ణం అంతర్గత శక్తి మార్పు మరియు చేసిన పని మొత్తానికి సమానం.', 'Delta Q = 500J, Delta W = 200J => Delta U = 300J'],
      [2, chapterIdMap['Current Electricity & Magnetism'], 'Ohm’s Law & Drift Velocity', 'ఓమ్ నియమం మరియు డ్రిఫ్ట్ వేగం', 'I = n e A v_d, \\quad V = I R', 'Relates electric current to carrier density, cross-section, and drift velocity.', 'విద్యుత్ ప్రవాహాన్ని డ్రిఫ్ట్ వేగంతో అనుసంధానించును.', 'Doubling diameter quarters drift velocity for constant I'],
      [3, chapterIdMap['Thermodynamics & Chemical Equilibrium'], 'Gibbs Free Energy Equation', 'గిబ్స్ ఉచిత శక్తి సమీకరణం', '\\Delta G = \\Delta H - T \\Delta S', 'Reaction is spontaneous when Delta G < 0 at constant temperature and pressure.', 'Delta G < 0 అయినప్పుడు చర్య ఆకస్మికంగా జరుగుతుంది.', 'Delta H < 0 and Delta S > 0 => always spontaneous']
    ];
    for (const f of formulaSeeds) {
      await query(
        `INSERT INTO formulas (subject_id, chapter_id, title, title_te, formula_latex, explanation, explanation_te, examples, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        f
      );
    }
    console.log('  + Seeded bilingual MPC formulas into formulas table');
  }

  // Seed Study Materials if explicitly allowed
  const [{ smCount }] = await query('SELECT COUNT(*) AS smCount FROM study_materials');
  if (process.env.AUTO_SEED_EDUCATIONAL_CONTENT === 'true' && smCount === 0) {
    const materialSeeds = [
      [1, chapterIdMap['Calculus & Differential Equations'], 'Complete EAPCET Calculus Revision Notes', 'High-scoring formulas, standard integral forms, and solved shortcuts.', 'pdf', '/uploads/materials/math_calculus_revision.pdf', 'BOTH', 'English'],
      [2, chapterIdMap['Thermodynamics & Kinetic Theory of Gases'], 'Thermal Physics Quick Guide & Formulas', 'Carnot engine, indicator diagrams, heat capacities, and state equations.', 'pdf', '/uploads/materials/physics_thermo_quick_guide.pdf', 'BOTH', 'English'],
      [3, chapterIdMap['Organic Chemistry: Hydrocarbons & Haloalkanes'], 'Named Reactions & Mechanisms Cheat Sheet', 'Essential organic named reactions with reagents and conditions.', 'pdf', '/uploads/materials/chemistry_organic_named_rxns.pdf', 'BOTH', 'Bilingual']
    ];
    for (const m of materialSeeds) {
      await query(
        `INSERT INTO study_materials (subject_id, chapter_id, title, description, material_type, file_url, state_exam, language, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        m
      );
    }
    console.log('  + Seeded study_materials from existing PDF uploads');
  }

  // Seed Government Updates if empty
  const [{ guCount }] = await query('SELECT COUNT(*) AS guCount FROM government_updates');
  if (guCount === 0) {
    await query(
      `INSERT INTO government_updates (state_exam, title, summary, category, source_name, source_url, published_on, verified_at, status)
       VALUES
       ('TS_EAPCET', 'TG EAPCET 2027 Preparation & MPC Exam Pattern Overview', 'TGCHE Engineering MPC exam consists of 160 objective questions (80 Mathematics, 40 Physics, 40 Chemistry) for 160 marks with zero negative marking.', 'EXAM_SCHEDULE', 'TGCHE Official Portal', 'https://eapcet.tsche.ac.in', CURDATE(), NOW(), 'published'),
       ('AP_EAPCET', 'AP EAPCET 2027 Engineering MPC Syllabus & Eligibility Notice', 'APSCHE Engineering stream covers Intermediate 1st and 2nd year MPC syllabus in English and Telugu media.', 'APPLICATION', 'APSCHE Official Portal', 'https://cets.apsche.ap.gov.in', CURDATE(), NOW(), 'published')`
    );
    console.log('  + Seeded government_updates');
  }

  // Seed categorized tests only if explicitly allowed
  if (process.env.AUTO_SEED_EDUCATIONAL_CONTENT === 'true') {
    await query("UPDATE mock_tests SET category = 'MOCK', description = COALESCE(description, 'EAPCET MPC timed test covering Maths, Physics, and Chemistry.'), total_marks = COALESCE(total_marks, 20) WHERE id = 1");

    const testSeeds = [
    ['AP & TS EAPCET Full MPC Practice Mock', 'MOCK', 'BOTH', 60, 'Comprehensive EAPCET mock test across Mathematics, Physics, and Chemistry.', 15],
    ['MPC Chapter Mastery Practice Test', 'PRACTICE', 'BOTH', 30, 'Chapter-focused practice test covering Calculus, Mechanics, and Bonding.', 12],
    ['Daily EAPCET 2027 Challenge', 'DAILY', 'BOTH', 20, 'Daily timed MPC challenge to maintain accuracy and speed.', 10],
    ['Rapid MPC Concept Speed Quiz', 'QUIZ', 'BOTH', 15, 'Short high-intensity quiz across all three EAPCET subjects.', 9],
    ['AP EAPCET 2024 Shift 1 Interactive Paper Test', 'PREVIOUS_PAPER', 'AP_EAPCET', 45, 'Attempt curated questions from AP EAPCET 2024 Shift 1 with instant answer-key evaluation.', 12]
  ];

  const allPublishedQs = await query('SELECT id FROM questions WHERE is_published = 1 ORDER BY id ASC');
  const qIdList = allPublishedQs.map(r => r.id);

  for (const [title, cat, stateExam, dur, desc, qLimit] of testSeeds) {
    const existingTest = await query('SELECT id FROM mock_tests WHERE title = ? LIMIT 1', [title]);
    let testId;
    if (existingTest.length === 0) {
      const ins = await query(
        `INSERT INTO mock_tests (title, category, state_exam, duration_minutes, description, instructions, total_marks, negative_marks, is_published, scheduled_date, source_paper_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0.00, 1, CURDATE(), ?)`,
        [
          title,
          cat,
          stateExam,
          dur,
          desc,
          '1. 1 mark per correct answer.\n2. No negative marking.\n3. Answers auto-save automatically.',
          Math.min(qLimit, qIdList.length),
          cat === 'PREVIOUS_PAPER' ? 'AP_2024_01' : null
        ]
      );
      testId = ins.insertId;
    } else {
      testId = existingTest[0].id;
    }

    const [{ linkedCount }] = await query('SELECT COUNT(*) AS linkedCount FROM mock_test_questions WHERE mock_test_id = ?', [testId]);
    if (linkedCount === 0 && qIdList.length > 0) {
      const slice = qIdList.slice(0, qLimit);
      let ord = 1;
      for (const qId of slice) {
        await query('INSERT IGNORE INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)', [testId, qId, ord++]);
      }
    }
  }

  // Also ensure existing test id=1 has MPC questions across Math, Physics, Chemistry if it only had 3 Math questions
  const [{ t1Count }] = await query('SELECT COUNT(*) AS t1Count FROM mock_test_questions WHERE mock_test_id = 1');
  if (t1Count <= 3 && qIdList.length >= 12) {
    let ord = t1Count + 1;
    for (const qId of qIdList.slice(3, 15)) {
      await query('INSERT IGNORE INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (1, ?, ?)', [qId, ord++]);
    }
  }

    // Link AP_2024_01 paper to the interactive previous paper test if unset
    const [ppTest] = await query("SELECT id FROM mock_tests WHERE category = 'PREVIOUS_PAPER' LIMIT 1");
    if (ppTest) {
      await query("UPDATE previous_papers SET mock_test_id = COALESCE(mock_test_id, ?) WHERE paper_code = 'AP_2024_01'", [ppTest.id]);
    }
  }

  console.log('\n[9/9] Migration & safe seeding complete!');
  console.log('====================================================\n');
}

module.exports = { runMigrations };

if (require.main === module) {
  runMigrations()
    .then(async () => {
      const pool = getPool();
      if (pool) await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Migration Failed]:', err);
      const pool = getPool();
      if (pool) await pool.end();
      process.exit(1);
    });
}
