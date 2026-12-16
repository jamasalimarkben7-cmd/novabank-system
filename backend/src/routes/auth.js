const express = require('express');
const { sql, getPool } = require('../config/db');
const asyncHandler = require('../util/asyncHandler');

const router = express.Router();

// POST /api/auth/register
// Creates a user + default Savings account via sp_RegisterUserWithAccount.
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { full_name, email, password_hash, password } = req.body;
    const passwordHash = password_hash || password;

    if (!full_name || !email || !passwordHash) {
      return res.status(400).json({ error: 'full_name, email, and password (or password_hash) are required' });
    }

    const pool = getPool();
    const result = await pool
      .request()
      .input('full_name', sql.NVarChar, full_name)
      .input('email', sql.NVarChar, email)
      .input('password_hash', sql.NVarChar, passwordHash)
      .execute('dbo.sp_RegisterUserWithAccount');

    const created = result.recordset[0];
    return res.status(201).json({
      message: 'User registered successfully',
      user: {
        user_id: created.user_id,
        full_name,
        email,
        kyc_status: 'UNVERIFIED',
      },
      account: {
        account_id: created.account_id,
        account_number: created.account_number,
        account_type: created.account_type,
        balance: created.balance,
        currency: created.currency,
      },
    });
  })
);

// POST /api/auth/login
// Simple credential check against Users table.
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password_hash, password } = req.body;
    const passwordHash = password_hash || password;

    if (!email || !passwordHash) {
      return res.status(400).json({ error: 'email and password (or password_hash) are required' });
    }

    const pool = getPool();
    const result = await pool
      .request()
      .input('email', sql.NVarChar, email)
      .input('password_hash', sql.NVarChar, passwordHash)
      .query(
        `SELECT user_id, full_name, email, kyc_status, didit_session_id, created_at
         FROM dbo.Users
         WHERE email = @email AND password_hash = @password_hash`
      );

    if (result.recordset.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.recordset[0];
    return res.json({
      message: 'Login successful',
      token: `demo-token-${user.user_id}`,
      user,
    });
  })
);

// POST /api/auth/change-password
// Verifies the current credential and updates the stored password.
router.post(
  '/change-password',
  asyncHandler(async (req, res) => {
    const { userId } = req.body;
    const currentPassword = req.body.currentPassword || req.body.current_password;
    const newPassword = req.body.newPassword || req.body.new_password;

    if (!userId || !currentPassword || !newPassword) {
      return res.status(400).json({
        error: 'userId, currentPassword, and newPassword are required',
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        error: 'New password must be at least 6 characters.',
      });
    }

    const pool = getPool();
    const result = await pool
      .request()
      .input('user_id', sql.Int, parseInt(userId, 10))
      .input('password_hash', sql.NVarChar, currentPassword)
      .query(
        `SELECT user_id FROM dbo.Users
         WHERE user_id = @user_id AND password_hash = @password_hash`
      );

    if (result.recordset.length === 0) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    await pool
      .request()
      .input('user_id', sql.Int, parseInt(userId, 10))
      .input('new_password_hash', sql.NVarChar, newPassword)
      .query(
        `UPDATE dbo.Users
         SET password_hash = @new_password_hash
         WHERE user_id = @user_id`
      );

    return res.json({ message: 'Password updated successfully.' });
  })
);

module.exports = router;
