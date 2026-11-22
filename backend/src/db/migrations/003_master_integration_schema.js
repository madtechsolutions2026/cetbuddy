const { initDatabase } = require('../db');

async function up() {
  console.log('[Migration 003] Applying Master Integration Schema Changes...');
  const pool = await initDatabase();

  // 1. Check and add columns to users
  const [userCols] = await pool.query('DESCRIBE users');
  const userColNames = userCols.map(c => c.Field);

  if (!userColNames.includes('teacher_status')) {
    await pool.query("ALTER TABLE users ADD COLUMN teacher_status ENUM('PENDING', 'APPROVED', 'REJECTED') DEFAULT 'APPROVED'");
    console.log('[Migration 003] Added teacher_status to users');
  }
  if (!userColNames.includes('institute_name')) {
    await pool.query('ALTER TABLE users ADD COLUMN institute_name VARCHAR(190) NULL');
    console.log('[Migration 003] Added institute_name to users');
  }
  if (!userColNames.includes('qualification')) {
    await pool.query('ALTER TABLE users ADD COLUMN qualification VARCHAR(190) NULL');
    console.log('[Migration 003] Added qualification to users');
  }
  if (!userColNames.includes('experience_years')) {
    await pool.query('ALTER TABLE users ADD COLUMN experience_years INT NULL');
    console.log('[Migration 003] Added experience_years to users');
  }
  if (!userColNames.includes('subjects_taught')) {
    await pool.query('ALTER TABLE users ADD COLUMN subjects_taught VARCHAR(255) NULL');
    console.log('[Migration 003] Added subjects_taught to users');
  }
  if (!userColNames.includes('admin_review_notes')) {
    await pool.query('ALTER TABLE users ADD COLUMN admin_review_notes TEXT NULL');
    console.log('[Migration 003] Added admin_review_notes to users');
  }
  if (!userColNames.includes('reviewed_at')) {
    await pool.query('ALTER TABLE users ADD COLUMN reviewed_at TIMESTAMP NULL');
    console.log('[Migration 003] Added reviewed_at to users');
  }
  if (!userColNames.includes('referral_code')) {
    await pool.query('ALTER TABLE users ADD COLUMN referral_code VARCHAR(50) NULL');
    console.log('[Migration 003] Added referral_code to users');
  }
  if (!userColNames.includes('referred_by_id')) {
    await pool.query('ALTER TABLE users ADD COLUMN referred_by_id BIGINT UNSIGNED NULL');
    console.log('[Migration 003] Added referred_by_id to users');
  }

  // 2. Check and add columns to exam_participants
  const [partCols] = await pool.query('DESCRIBE exam_participants');
  const partColNames = partCols.map(c => c.Field);

  if (!partColNames.includes('submission_reason')) {
    await pool.query("ALTER TABLE exam_participants ADD COLUMN submission_reason VARCHAR(100) NULL DEFAULT 'SUBMITTED_NORMALLY'");
    console.log('[Migration 003] Added submission_reason to exam_participants');
  }

  // 3. Create password_resets table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS password_resets (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(190) NOT NULL,
      otp_hash VARCHAR(255) NOT NULL,
      expires_at TIMESTAMP NOT NULL,
      attempts INT DEFAULT 0,
      used TINYINT(1) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_pr_email (email),
      INDEX idx_pr_expires (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  console.log('[Migration 003] Verified password_resets table');

  // 4. Create referrals table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS referrals (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      referrer_id BIGINT UNSIGNED NOT NULL,
      referred_user_id BIGINT UNSIGNED NOT NULL,
      referral_code VARCHAR(50) NOT NULL,
      reward_status VARCHAR(50) DEFAULT 'DISABLED',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_ref_referrer (referrer_id),
      INDEX idx_ref_code (referral_code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  console.log('[Migration 003] Verified referrals table');

  // 5. Ensure existing teacher users are marked as APPROVED
  await pool.query("UPDATE users SET teacher_status = 'APPROVED' WHERE role = 'teacher' AND teacher_status IS NULL");

  console.log('[Migration 003] Master Integration Schema setup complete!');
}

up().then(() => process.exit(0)).catch(err => {
  console.error('[Migration 003] Failed:', err);
  process.exit(1);
});
