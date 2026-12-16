const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const { sql, connect, close } = require('./config/db');

const authRoutes = require('./routes/auth');
const accountRoutes = require('./routes/accounts');
const transactionRoutes = require('./routes/transactions');
const kycRoutes = require('./routes/kyc');
const paymentRoutes = require('./routes/payments');

const PORT = parseInt(process.env.PORT, 10) || 4000;
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

const app = express();

app.use(cors());
app.use(express.json());

// Request logger
app.use((req, res, next) => {
  console.log(`[http] ${req.method} ${req.originalUrl}`);
  next();
});

// GET /api/health - verifies MSSQL connection
app.get('/api/health', async (_req, res) => {
  try {
    const pool = require('./config/db').getPool();
    const result = await pool.request().query('SELECT 1 AS healthy, DB_NAME() AS database_name');
    return res.json({
      status: 'ok',
      service: 'ite1521-bank-backend',
      port: PORT,
      database: result.recordset[0].database_name,
      healthy: result.recordset[0].healthy === 1,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(503).json({
      status: 'error',
      service: 'ite1521-bank-backend',
      database: process.env.DB_DATABASE || 'ite1521_bank',
      error: err.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/kyc/didit', kycRoutes);
app.use('/api/payments/xendit', paymentRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Centralized error handler
app.use((err, _req, res, _next) => {
  console.error('[error]', err.message);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

function listProjectFiles(dir, relRoot = '') {
  let entries = [];
  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      const rel = path.join(relRoot, entry.name);
      if (entry.isDirectory()) {
        entries = entries.concat(listProjectFiles(full, rel));
      } else {
        entries.push(rel);
      }
    }
  } catch (_err) {
    // Ignore unreadable directories
  }
  return entries;
}

function printStartupSummary(files) {
  console.log('============================================================');
  console.log(' ITE 152.1 - Bank System Backend');
  console.log('============================================================');
  console.log(` Server running on port ${PORT}`);
  console.log(` Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(` Database: ${process.env.DB_SERVER}:${process.env.DB_PORT || 1433}/${process.env.DB_DATABASE || 'ite1521_bank'}`);
  console.log(` Didit KYC: ${process.env.DIDIT_API_KEY ? 'live API configured' : 'MOCK fallback (demo mode)'}`);
  console.log(` Xendit: ${process.env.XENDIT_SECRET_KEY ? 'live API configured' : 'SANDBOX mock fallback (demo mode)'}`);
  console.log('------------------------------------------------------------');
  console.log(' Endpoints:');
  console.log('   GET    /api/health');
  console.log('   POST   /api/auth/register');
  console.log('   POST   /api/auth/login');
  console.log('   POST   /api/auth/change-password');
  console.log('   GET    /api/accounts/:userId');
  console.log('   GET    /api/transactions/:accountId');
  console.log('   POST   /api/transactions/transfer');
  console.log('   POST   /api/kyc/didit/session');
  console.log('   POST   /api/kyc/didit/webhook');
  console.log('   POST   /api/payments/xendit/checkout');
  console.log('   GET    /api/payments/xendit/return');
  console.log('   POST   /api/payments/xendit/webhook');
  console.log('------------------------------------------------------------');
  console.log(' Project files created:');
  files.forEach((file) => console.log(`   - ${file}`));
  console.log('============================================================');
}

async function start() {
  try {
    await connect();

    const server = app.listen(PORT, () => {
      const files = listProjectFiles(PROJECT_ROOT).sort();
      printStartupSummary(files);
    });

    const signals = ['SIGINT', 'SIGTERM'];
    signals.forEach((signal) => {
      process.on(signal, async () => {
        console.log(`\n[shutdown] Received ${signal}, closing server and database pool...`);
        server.close(() => {
          console.log('[shutdown] HTTP server closed.');
        });
        await close();
        process.exit(0);
      });
    });
  } catch (err) {
    console.error('[fatal] Failed to start backend:', err.message);
    process.exit(1);
  }
}

start();

module.exports = { app };
