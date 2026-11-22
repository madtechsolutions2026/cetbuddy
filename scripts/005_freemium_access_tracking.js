const mysql = require('../backend/node_modules/mysql2/promise');

async function run() {
  const conn = await mysql.createConnection({
    host: '127.0.0.1',
    user: 'cetbuddy_app',
    password: 'CetBuddy_Local_2026!',
    database: 'eapcet'
  });

  console.log('Connected to MySQL. Creating user_free_access_usage table...');

  await conn.query(`
    CREATE TABLE IF NOT EXISTS user_free_access_usage (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      content_type ENUM('study_material', 'formula', 'previous_paper', 'test', 'tutor_profile') NOT NULL,
      item_id VARCHAR(60) NOT NULL,
      test_category VARCHAR(30) NULL,
      first_accessed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uk_user_free_item (user_id, content_type, test_category, item_id),
      KEY idx_user_type (user_id, content_type, test_category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
  `);

  console.log('user_free_access_usage table created or verified successfully!');
  await conn.end();
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
