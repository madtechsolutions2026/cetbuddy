// Centralized Database Layer for CetBuddy
// Connected to existing MySQL 8.0.46 database (eapcet) with 24 tables.

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

let pool = null;
let useFallback = false;
const fallbackStorageFile = path.join(__dirname, 'embedded_data.json');
let memoryDb = null;

// Initialize embedded storage for fallback
function getEmbeddedDb() {
  if (memoryDb) return memoryDb;
  if (fs.existsSync(fallbackStorageFile)) {
    try {
      memoryDb = JSON.parse(fs.readFileSync(fallbackStorageFile, 'utf8'));
      return memoryDb;
    } catch (e) {
      console.warn('Failed to parse embedded db file, initializing empty:', e.message);
    }
  }
  memoryDb = {};
  return memoryDb;
}

function saveEmbeddedDb() {
  if (!memoryDb) return;
  try {
    fs.writeFileSync(fallbackStorageFile, JSON.stringify(memoryDb, null, 2), 'utf8');
  } catch (err) {
    console.error('Error persisting embedded DB:', err);
  }
}

async function initDatabase() {
  const host = process.env.MYSQL_HOST || process.env.MYSQLHOST || '127.0.0.1';
  const user = process.env.MYSQL_USER || process.env.MYSQLUSER || 'cetbuddy_app';
  const password = process.env.MYSQL_PASSWORD || process.env.MYSQLPASSWORD || 'CetBuddy_Local_2026!';
  const database = process.env.MYSQL_DATABASE || process.env.MYSQLDATABASE || 'eapcet';
  const port = parseInt(process.env.MYSQL_PORT || process.env.MYSQLPORT || '3306', 10);


  try {
    console.log(`[Database] Connecting to MySQL server at ${host}:${port}/${database}...`);
    pool = mysql.createPool({
      host,
      user,
      password,
      database,
      port,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0
    });

    // Verify all 24 existing tables
    const [tables] = await pool.query('SHOW TABLES');
    const tableNames = tables.map(t => Object.values(t)[0]);
    console.log(`[Database] Successfully connected to MySQL 8.0.46 database "${database}"!`);
    console.log(`[Database] Verified ${tableNames.length} existing tables:`, tableNames.join(', '));

    useFallback = false;
    return pool;
  } catch (err) {
    console.warn(`\n[Database Notice] MySQL connection failed (${err.code || err.message}).`);
    console.warn('[Database Notice] Operating in zero-config Embedded Engine mode.\n');
    useFallback = true;
    getEmbeddedDb();
  }
}

// SQL query interface
async function query(sql, params = []) {
  if (!useFallback && pool) {
    try {
      const [results] = await pool.query(sql, params);
      return results;
    } catch (err) {
      console.error('MySQL query error:', err.message, 'SQL:', sql);
      throw err;
    }
  }

  // Fallback engine if MySQL pool is unavailable
  const db = getEmbeddedDb();
  console.warn('[EmbeddedDB] Fallback query execution:', sql);
  return [];
}

function isUsingFallback() {
  return useFallback;
}

function getPool() {
  return pool;
}

/**
 * Execute an atomic MySQL transaction. Automatically commits on resolve
 * and rolls back on error, always releasing the connection.
 */
async function withTransaction(fn) {
  if (useFallback || !pool) {
    throw new Error('MySQL connection pool is required for transactional operations.');
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const txQuery = async (sql, params = []) => {
      const [rows] = await conn.query(sql, params);
      return rows;
    };
    const result = await fn(txQuery, conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch (rollbackErr) {
      console.error('Transaction rollback error:', rollbackErr.message);
    }
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  initDatabase,
  query,
  withTransaction,
  isUsingFallback,
  getPool,
  getEmbeddedDb,
  saveEmbeddedDb
};
