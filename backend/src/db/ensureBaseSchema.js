const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { query, isUsingFallback } = require('./db');
const { seedInitial } = require('./seed_init');

/**
 * Ensures the base MySQL tables from schema_base.sql exist on a fresh database
 * (e.g., newly provisioned Railway MySQL) and seeds baseline users/plans if empty.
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

  const [{ count }] = await query('SELECT COUNT(*) AS count FROM users');
  if (count === 0) {
    console.log('[Schema] Users table is empty. Seeding baseline users, plans, and subjects...');
    await seedInitial({ skipInit: true });
  }
}

module.exports = { ensureBaseSchema };
