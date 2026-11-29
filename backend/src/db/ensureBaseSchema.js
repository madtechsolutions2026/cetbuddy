const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { query, isUsingFallback } = require('./db');
const { seedInitial } = require('./seed_init');
const { seedSampleData } = require('./seedSampleData');

async function ensureColumn(table, column, definition) {
  const cols = await query(
    `SELECT IS_NULLABLE FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ? LIMIT 1`,
    [table, column]
  );
  if (cols.length === 0) {
    await query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    console.log(`[Schema] Added ${table}.${column}`);
    return true;
  }
  return false;
}

/**
 * Ensures the base MySQL tables from schema_base.sql exist on a fresh database
 * (e.g., newly provisioned Railway MySQL), aligns legacy/route-expected tables & columns,
 * and seeds baseline users/plans/sample content if empty.
 */
async function ensureBaseSchema() {
  if (isUsingFallback()) {
    console.warn('[Schema] Operating in fallback mode; skipping MySQL base schema check.');
    return;
  }

  const tables = await query("SHOW TABLES LIKE 'users'");
  if (tables.length === 0) {
    console.log('[Schema] Base tables not found. Applying schema_base.sql...');
    const sqlPath = path.join(__dirname, 'schema_base.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    const conn = await mysql.createConnection({
      host: process.env.MYSQL_HOST || process.env.MYSQLHOST || '127.0.0.1',
      port: parseInt(process.env.MYSQL_PORT || process.env.MYSQLPORT || '3306', 10),
      user: process.env.MYSQL_USER || process.env.MYSQLUSER || 'cetbuddy_app',
      password: process.env.MYSQL_PASSWORD || process.env.MYSQLPASSWORD || 'CetBuddy_Local_2026!',
      database: process.env.MYSQL_DATABASE || process.env.MYSQLDATABASE || 'eapcet',
      multipleStatements: true
    });

    try {
      await conn.query(sql);
      console.log('[Schema] schema_base.sql applied successfully.');
    } finally {
      await conn.end();
    }
  }

  // 1. Align users columns with backend auth controllers
  const userCols = await query('SHOW COLUMNS FROM users');
  const colMap = new Map(userCols.map(c => [c.Field, c]));

  if (!colMap.has('name')) {
    await query('ALTER TABLE users ADD COLUMN name VARCHAR(190) NULL AFTER password_hash');
    if (colMap.has('full_name')) {
      await query('UPDATE users SET name = full_name WHERE name IS NULL');
    }
    console.log('[Schema] Added users.name column.');
  }
  if (colMap.has('full_name') && colMap.get('full_name').Null === 'NO') {
    await query('ALTER TABLE users MODIFY COLUMN full_name VARCHAR(190) NULL');
    console.log('[Schema] Made users.full_name nullable.');
  }
  if (!colMap.has('state_exam')) {
    await query("ALTER TABLE users ADD COLUMN state_exam VARCHAR(40) NULL DEFAULT 'AP_EAPCET' AFTER role");
    console.log('[Schema] Added users.state_exam column.');
  }

  // 2. Ensure tables expected by home, tests, institute, and performance routes exist
  await query(`
    CREATE TABLE IF NOT EXISTS mock_test_attempts (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      mock_test_id BIGINT UNSIGNED NOT NULL,
      user_id BIGINT UNSIGNED NOT NULL,
      started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      deadline_at DATETIME NULL,
      submitted_at TIMESTAMP NULL,
      status ENUM('in_progress','submitted','expired') DEFAULT 'in_progress',
      current_question_index INT UNSIGNED NOT NULL DEFAULT 0,
      score DECIMAL(7,2) DEFAULT 0,
      total_questions INT UNSIGNED NOT NULL DEFAULT 0,
      attempted_count INT UNSIGNED NOT NULL DEFAULT 0,
      correct_count INT NOT NULL DEFAULT 0,
      wrong_count INT NOT NULL DEFAULT 0,
      unanswered_count INT NOT NULL DEFAULT 0,
      time_taken_seconds INT UNSIGNED NOT NULL DEFAULT 0,
      subject_breakdown JSON NULL,
      INDEX idx_mta_user (user_id),
      INDEX idx_mta_test (mock_test_id),
      CONSTRAINT fk_mta_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_mta_test FOREIGN KEY (mock_test_id) REFERENCES mock_tests(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS mock_test_attempt_answers (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      attempt_id BIGINT UNSIGNED NOT NULL,
      question_id BIGINT UNSIGNED NOT NULL,
      selected_option VARCHAR(5) NULL,
      is_marked_for_review TINYINT(1) NOT NULL DEFAULT 0,
      time_spent_seconds INT UNSIGNED NOT NULL DEFAULT 0,
      answered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_mtaa_attempt_q (attempt_id, question_id),
      CONSTRAINT fk_mtaa_attempt FOREIGN KEY (attempt_id) REFERENCES mock_test_attempts(id) ON DELETE CASCADE,
      CONSTRAINT fk_mtaa_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS institute_exams (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      teacher_id BIGINT UNSIGNED NOT NULL,
      institute_id BIGINT UNSIGNED NULL,
      title VARCHAR(255) NOT NULL,
      description TEXT NULL,
      instructions TEXT NULL,
      join_code VARCHAR(20) NOT NULL UNIQUE,
      duration_minutes INT NOT NULL DEFAULT 60,
      total_marks DECIMAL(7,2) NULL,
      starts_at DATETIME NULL,
      ends_at DATETIME NULL,
      status ENUM('scheduled','live','completed','cancelled') DEFAULT 'scheduled',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_ie_teacher (teacher_id),
      INDEX idx_ie_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS institute_members (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      institute_id BIGINT UNSIGNED NOT NULL,
      user_id BIGINT UNSIGNED NOT NULL,
      role VARCHAR(30) DEFAULT 'teacher',
      status ENUM('pending','approved','rejected') DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_im_inst_user (institute_id, user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS results (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT UNSIGNED NOT NULL,
      source_type ENUM('mock_test','institute_exam','practice_test','daily_test','quiz','previous_paper') NOT NULL,
      source_id BIGINT UNSIGNED NOT NULL,
      attempt_id BIGINT UNSIGNED NULL,
      score DECIMAL(7,2) NOT NULL DEFAULT 0,
      total_questions INT NOT NULL DEFAULT 0,
      attempted_count INT NOT NULL DEFAULT 0,
      correct_count INT NOT NULL DEFAULT 0,
      wrong_count INT NOT NULL DEFAULT 0,
      unanswered_count INT NOT NULL DEFAULT 0,
      accuracy_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
      time_taken_seconds INT NOT NULL DEFAULT 0,
      subject_breakdown JSON NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_results_user_source (user_id, source_type, source_id),
      UNIQUE KEY uq_result_source_attempt (source_type, attempt_id),
      CONSTRAINT fk_results_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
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
      CONSTRAINT fk_scp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_scp_subject FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE CASCADE,
      CONSTRAINT fk_scp_chapter FOREIGN KEY (chapter_id) REFERENCES chapters (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // 3. Align columns on existing base tables used by home.js & tests.js
  if (await ensureColumn('subjects', 'sort_order', 'INT DEFAULT 0')) {
    await query('UPDATE subjects SET sort_order = display_order WHERE sort_order = 0');
  }
  await ensureColumn('subjects', 'state_exam', "VARCHAR(40) DEFAULT 'BOTH'");

  if (await ensureColumn('chapters', 'sort_order', 'INT DEFAULT 0')) {
    await query('UPDATE chapters SET sort_order = display_order WHERE sort_order = 0');
  }

  await ensureColumn('mock_tests', 'description', 'TEXT NULL');
  await ensureColumn('mock_tests', 'total_marks', 'DECIMAL(7,2) NULL');
  await ensureColumn('mock_tests', 'negative_marks', 'DECIMAL(5,2) NOT NULL DEFAULT 0.00');
  await ensureColumn('mock_tests', 'scheduled_date', 'DATE NULL');
  await ensureColumn('mock_tests', 'source_paper_id', 'VARCHAR(120) NULL');

  if (await ensureColumn('government_updates', 'status', "VARCHAR(30) DEFAULT 'published'")) {
    await query("UPDATE government_updates SET status = IF(is_published = 1, 'published', 'draft')");
  }
  if (await ensureColumn('government_updates', 'published_on', 'DATE NULL')) {
    await query('UPDATE government_updates SET published_on = DATE(COALESCE(published_at, created_at)) WHERE published_on IS NULL');
  }
  await ensureColumn('government_updates', 'summary', 'TEXT NULL');
  await ensureColumn('government_updates', 'source_name', 'VARCHAR(120) NULL');
  await ensureColumn('government_updates', 'category', "VARCHAR(60) NOT NULL DEFAULT 'EXAM_SCHEDULE'");

  await ensureColumn('previous_papers', 'paper_code', 'VARCHAR(120) NULL');
  await ensureColumn('previous_papers', 'state', 'VARCHAR(10) NULL');
  await ensureColumn('previous_papers', 'year', 'SMALLINT NULL');
  await ensureColumn('previous_papers', 'exam_name', 'VARCHAR(255) NULL');
  await ensureColumn('previous_papers', 'stream', "VARCHAR(120) DEFAULT 'Engineering (MPC)'");
  await ensureColumn('previous_papers', 'exam_date', 'VARCHAR(100) NULL');
  await ensureColumn('previous_papers', 'session', 'VARCHAR(80) NULL');
  await ensureColumn('previous_papers', 'medium', "VARCHAR(100) DEFAULT 'English & Telugu'");
  await ensureColumn('previous_papers', 'page_count', 'INT DEFAULT 0');
  await ensureColumn('previous_papers', 'file_size_mb', 'DECIMAL(6,2) NULL');
  await ensureColumn('previous_papers', 'watermarked_pdf_url', 'VARCHAR(1000) NULL');
  await ensureColumn('previous_papers', 'mock_test_id', 'BIGINT UNSIGNED NULL');
  await query(`
    UPDATE previous_papers
    SET
      paper_code = COALESCE(paper_code, CONCAT(IF(state_exam LIKE 'TS%', 'TG', 'AP'), '_', exam_year, '_', id)),
      state = COALESCE(state, IF(state_exam LIKE 'TS%', 'TG', 'AP')),
      year = COALESCE(year, exam_year),
      exam_name = COALESCE(exam_name, title)
    WHERE paper_code IS NULL OR state IS NULL OR year IS NULL OR exam_name IS NULL
  `);

  await ensureColumn('tutor_profiles', 'qualification', 'VARCHAR(255) NULL');
  await ensureColumn('tutor_profiles', 'profile_photo_url', 'VARCHAR(1000) NULL');
  await ensureColumn('tutor_profiles', 'photo_url', 'VARCHAR(1000) NULL');
  await ensureColumn('tutor_profiles', 'headline', 'VARCHAR(255) NULL');

  await ensureColumn('notifications', 'read_at', 'DATETIME NULL');
  await ensureColumn('notifications', 'reference_id', 'BIGINT UNSIGNED NULL');

  // 4. Baseline seed + sample data if empty
  const [{ count }] = await query('SELECT COUNT(*) AS count FROM users');
  if (count === 0) {
    console.log('[Schema] Users table is empty. Seeding baseline users, plans, and subjects...');
    await seedInitial({ skipInit: true });
  }

  await seedSampleData();
}

module.exports = { ensureBaseSchema };
