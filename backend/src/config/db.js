require('dotenv').config();

const sql = require('mssql');

const config = {
  server: process.env.DB_SERVER || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  database: process.env.DB_DATABASE || 'ite1521_bank',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT, 10) || 15000,
  requestTimeout: parseInt(process.env.DB_REQUEST_TIMEOUT, 10) || 30000,
  pool: {
    min: 0,
    max: 10,
    idleTimeoutMillis: 30000,
  },
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === 'true',
  },
};

let pool = null;

async function connect() {
  if (pool) {
    return pool;
  }

  pool = new sql.ConnectionPool(config);
  await pool.connect();

  console.log(`[db] Connected to MSSQL: ${config.server}:${config.port}/${config.database}`);
  return pool;
}

function getPool() {
  if (!pool) {
    throw new Error('Database pool is not initialized. Call connect() before using the database.');
  }
  return pool;
}

async function close() {
  if (pool) {
    await pool.close();
    pool = null;
    console.log('[db] MSSQL connection pool closed.');
  }
}

module.exports = { sql, connect, getPool, close };
