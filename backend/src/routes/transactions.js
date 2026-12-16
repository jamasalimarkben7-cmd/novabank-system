const express = require('express');
const { sql, getPool } = require('../config/db');
const asyncHandler = require('../util/asyncHandler');

const router = express.Router();

// GET /api/transactions/:accountId
// List transactions for an account (sender or receiver).
router.get(
  '/:accountId',
  asyncHandler(async (req, res) => {
    const { accountId } = req.params;

    const pool = getPool();
    const result = await pool
      .request()
      .input('account_id', sql.Int, parseInt(accountId, 10))
      .query(
        `SELECT transaction_id, reference_no, from_account_id, to_account_id, txn_type, amount,
                payment_gateway, gateway_ref, status, description, created_at
         FROM dbo.Transactions
         WHERE from_account_id = @account_id OR to_account_id = @account_id
         ORDER BY created_at DESC`
      );

    return res.json({
      account_id: parseInt(accountId, 10),
      transactions: result.recordset,
    });
  })
);

// POST /api/transactions/transfer
// Executes sp_TransferFunds atomically (KYC verified sender, sufficient balance).
router.post(
  '/transfer',
  asyncHandler(async (req, res) => {
    const { from_account_id, amount, description } = req.body;
    const recipientAccountNumber = String(
      req.body.to_account_number ?? req.body.recipient ?? ''
    ).trim();

    if (!from_account_id || (!recipientAccountNumber && !req.body.to_account_id) || !amount) {
      return res.status(400).json({
        error: 'from_account_id, recipient account number, and amount are required',
      });
    }

    if (parseFloat(amount) <= 0) {
      return res.status(400).json({ error: 'amount must be greater than zero' });
    }

    const pool = getPool();

    let toAccountId;
    if (recipientAccountNumber) {
      // Match the exact account_number value (NVARCHAR, preserving leading zeros).
      const recipient = await pool
        .request()
        .input('account_number', sql.NVarChar(20), recipientAccountNumber)
        .query(
          `SELECT account_id
           FROM dbo.Accounts
           WHERE account_number = @account_number`
        );

      if (recipient.recordset.length === 0) {
        return res.status(404).json({ error: 'Receiver account not found.' });
      }

      toAccountId = recipient.recordset[0].account_id;
    } else {
      toAccountId = parseInt(req.body.to_account_id, 10);
    }

    const result = await pool
      .request()
      .input('from_account_id', sql.Int, parseInt(from_account_id, 10))
      .input('to_account_id', sql.Int, toAccountId)
      .input('amount', sql.Decimal(18, 2), parseFloat(amount))
      .input('description', sql.NVarChar, description || null)
      .execute('dbo.sp_TransferFunds');

    const transfer = result.recordset[0];
    return res.json({
      message: 'Transfer completed successfully',
      transfer,
    });
  })
);

module.exports = router;
