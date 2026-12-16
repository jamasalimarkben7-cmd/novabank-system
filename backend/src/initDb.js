require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });

const mssql = require('mssql');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const SCHEMA_PATH = path.resolve(__dirname, '..', '..', 'db', 'schema.sql');

const targetDb = process.env.DB_DATABASE || 'ite1521_bank';

const sqlConfig = {
  server: process.env.DB_SERVER || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: targetDb,
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === 'true',
  },
  connectionTimeout: 30000,
  requestTimeout: 60000,
};

const masterConfig = { ...sqlConfig, database: 'master' };

function splitIntoBatches(script) {
  const goRegex = /^\s*GO\s*(?:--.*)?\s*$/im;
  const lines = script.split(/\r?\n/);
  const batches = [];
  let current = [];

  for (const line of lines) {
    if (goRegex.test(line)) {
      const batch = current.join('\n').trim();
      if (batch) batches.push(batch);
      current = [];
    } else {
      current.push(line);
    }
  }

  const last = current.join('\n').trim();
  if (last) batches.push(last);

  return batches;
}

async function runBatch(pool, batch) {
  const cleaned = batch.replace(/^\s*USE\s+\[?([^\];\s]+)\]?\s*;?\s*$/im, '');
  const trimmed = cleaned.trim();
  if (!trimmed) return;
  await pool.request().query(trimmed);
}

async function initWithMssql() {
  console.log('[initDb] Connecting to master via mssql (SQL Auth)...');
  const pool = await mssql.connect(masterConfig);
  console.log('[initDb] Connected to master.');

  const script = fs.readFileSync(SCHEMA_PATH, 'utf8');
  const batches = splitIntoBatches(script);
  console.log(`[initDb] Read ${SCHEMA_PATH} (${batches.length} GO-delimited batches).`);

  let created = false;
  for (const batch of batches) {
    const createsDb = /CREATE\s+DATABASE/i.test(batch);
    if (createsDb && !created) {
      try {
        await runBatch(pool, batch);
        created = true;
        console.log(`[initDb] Database ${targetDb} ensured.`);
      } catch (err) {
        if (err.number !== 1801 && !/already exists/i.test(err.message)) {
          throw err;
        }
        created = true;
      }
    }
  }

  await pool.close();

  console.log(`[initDb] Connecting to ${targetDb}...`);
  const targetPool = await mssql.connect(sqlConfig);
  console.log(`[initDb] Connected to ${targetDb}.`);

  for (let i = 0; i < batches.length; i++) {
    await runBatch(targetPool, batches[i]);
    if ((i + 1) % 10 === 0) console.log(`[initDb] Executed ${i + 1}/${batches.length} batches.`);
  }

  await targetPool.close();
  console.log('[initDb] Schema initialization complete.');
}

function initWithSqlcmd() {
  console.log('[initDb] Using sqlcmd fallback (Windows Integrated Auth)...');
  const server = `${process.env.DB_SERVER || 'localhost'},${process.env.DB_PORT || 1433}`;
  execSync(
    `sqlcmd -S "${server}" -E -i "${SCHEMA_PATH}"`,
    { stdio: 'inherit', encoding: 'utf8' }
  );
  console.log('[initDb] Schema initialization complete via sqlcmd.');
}

async function init() {
  try {
    await initWithMssql();
  } catch (mssqlErr) {
    console.warn('[initDb] mssql connection failed:', mssqlErr.message);
    console.warn('[initDb] Falling back to sqlcmd (Windows Integrated Auth)...');
    try {
      initWithSqlcmd();
    } catch (sqlcmdErr) {
      console.error('[initDb] Both mssql and sqlcmd failed.');
      console.error('[initDb] sqlcmd error:', sqlcmdErr.message);
      console.error('[initDb] Ensure SQL Server is running on', process.env.DB_SERVER || 'localhost', ':', process.env.DB_PORT || 1433);
      console.error('[initDb] If using SQL Auth, ensure mixed-mode authentication is enabled (SQL Server restart may be required).');
      process.exit(1);
    }
  }
}

init().catch((err) => {
  console.error('[initDb] Fatal:', err.message);
  process.exit(1);
});
