const express = require('express');
const { sql, getPool } = require('../config/db');
const asyncHandler = require('../util/asyncHandler');

const router = express.Router();

// GET /api/accounts/:userId
// List all accounts owned by a user.
router.get(
  '/:userId',
  asyncHandler(async (req, res) => {
    const { userId } = req.params;

    const pool = getPool();
    const result = await pool
      .request()
      .input('user_id', sql.Int, parseInt(userId, 10))
      .query(
        `SELECT account_id, user_id, account_number, account_type, balance, currency, status, created_at
         FROM dbo.Accounts
         WHERE user_id = @user_id
         ORDER BY created_at DESC`
      );

    return res.json({
      user_id: parseInt(userId, 10),
      accounts: result.recordset,
    });
  })
);

module.exports = router;
