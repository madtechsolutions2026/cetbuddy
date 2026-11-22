const { query } = require('./db');

async function runMigrations() {
  console.log('[Migration] Starting CetBuddy Feature Migrations...');

  // 1. Student Streaks Table
  await query(`
    CREATE TABLE IF NOT EXISTS student_streaks (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT UNSIGNED NOT NULL UNIQUE,
      current_streak INT NOT NULL DEFAULT 1,
      longest_streak INT NOT NULL DEFAULT 1,
      last_login_date DATE NOT NULL,
      streak_start_date DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_student_streaks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  console.log('[Migration] student_streaks table ready.');

  // 2. Student Streak Activity Log (For weekly/monthly calendar visualization)
  await query(`
    CREATE TABLE IF NOT EXISTS student_streak_activity (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT UNSIGNED NOT NULL,
      activity_date DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_user_activity_date (user_id, activity_date),
      CONSTRAINT fk_streak_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  console.log('[Migration] student_streak_activity table ready.');

  // 3. User Push Tokens Table
  await query(`
    CREATE TABLE IF NOT EXISTS user_push_tokens (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT UNSIGNED NOT NULL,
      expo_push_token VARCHAR(255) NOT NULL UNIQUE,
      platform VARCHAR(20) DEFAULT 'android',
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_push_user_id (user_id),
      CONSTRAINT fk_push_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  console.log('[Migration] user_push_tokens table ready.');

  // 4. User Notification Preferences Table
  await query(`
    CREATE TABLE IF NOT EXISTS user_notification_preferences (
      user_id BIGINT UNSIGNED PRIMARY KEY,
      daily_practice_reminder TINYINT(1) DEFAULT 1,
      streak_reminder TINYINT(1) DEFAULT 1,
      announcements TINYINT(1) DEFAULT 1,
      preferred_time VARCHAR(10) DEFAULT '19:00',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_notif_pref_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  console.log('[Migration] user_notification_preferences table ready.');

  // 5. Admin Announcements Table
  await query(`
    CREATE TABLE IF NOT EXISTS admin_announcements (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      created_by BIGINT UNSIGNED NOT NULL,
      title VARCHAR(190) NOT NULL,
      message TEXT NOT NULL,
      target_audience ENUM('ALL', 'STUDENTS', 'TUTORS', 'TEACHERS') NOT NULL DEFAULT 'ALL',
      category VARCHAR(50) DEFAULT 'announcement',
      sent_count INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_announcements_admin FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  console.log('[Migration] admin_announcements table ready.');

  // 6. Tutor Availability Status column in tutor_profiles
  const columns = await query(`
    SELECT COLUMN_NAME
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tutor_profiles' AND COLUMN_NAME = 'availability_status'
  `);
  if (columns.length === 0) {
    await query(`
      ALTER TABLE tutor_profiles
      ADD COLUMN availability_status ENUM('active', 'inactive') NOT NULL DEFAULT 'active'
    `);
    console.log('[Migration] Added availability_status column to tutor_profiles.');
  } else {
    console.log('[Migration] availability_status column already exists on tutor_profiles.');
  }

  console.log('[Migration] All migrations completed successfully!');
}

module.exports = { runMigrations };

if (require.main === module) {
  const { initDatabase } = require('./db');
  initDatabase().then(() => runMigrations()).then(() => process.exit(0)).catch(err => {
    console.error('[Migration Error]:', err);
    process.exit(1);
  });
}
