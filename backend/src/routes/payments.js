const express = require('express');
const axios = require('axios');
const { sql, getPool } = require('../config/db');
const asyncHandler = require('../util/asyncHandler');

const router = express.Router();

const XENDIT_SECRET_KEY = process.env.XENDIT_SECRET_KEY || '';
const XENDIT_BASE_URL = (process.env.XENDIT_BASE_URL || 'https://api.xendit.co').replace(/\/$/, '');

function generateReference() {
  return 'XN' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
}

async function processOnlineDeposit({ accountId, amount, gatewayRef, description }) {
  const pool = getPool();
  const result = await pool
    .request()
    .input('to_account_id', sql.Int, parseInt(accountId, 10))
    .input('amount', sql.Decimal(18, 2), parseFloat(amount))
    .input('payment_gateway', sql.NVarChar, 'Xendit')
    .input('gateway_ref', sql.NVarChar, gatewayRef)
    .input('description', sql.NVarChar, description || 'Online cash-in via Xendit')
    .execute('dbo.sp_ProcessOnlineDeposit');

  return result.recordset[0];
}

function isPaidStatus(status) {
  if (!status) return true;
  const normalized = String(status).toUpperCase();
  return ['PAID', 'SETTLED', 'SUCCEEDED', 'SUCCESS', 'COMPLETED'].includes(normalized);
}

/**
 * POST /api/payments/xendit/checkout
 * Creates a Xendit Invoice for online cash-in.
 * Falls back to a sandbox mock checkout link when XENDIT_SECRET_KEY is empty or the API fails.
 */
router.post(
  '/checkout',
  asyncHandler(async (req, res) => {
    const { accountId, amount, description } = req.body;

    if (!accountId || !amount) {
      return res.status(400).json({ error: 'accountId and amount are required' });
    }

    const amountNumeric = parseFloat(amount);
    if (!(amountNumeric > 0)) {
      return res.status(400).json({ error: 'amount must be greater than zero' });
    }

    const referenceNo = generateReference();
    const baseUrl = `http://localhost:${process.env.PORT || 4000}`;
    const returnUrl = `${baseUrl}/api/payments/xendit/return`;

    if (XENDIT_SECRET_KEY) {
      try {
        // Xendit uses Basic Auth with the secret key as username and empty password.
        const auth = Buffer.from(XENDIT_SECRET_KEY + ':').toString('base64');

        const response = await axios.post(
          `${XENDIT_BASE_URL}/v2/invoices`,
          {
            external_id: referenceNo,
            amount: amountNumeric,
            currency: 'PHP',
            description: description || `Online cash-in to account ${accountId}`,
            success_redirect_url: `${returnUrl}?reference_no=${encodeURIComponent(referenceNo)}&account=${encodeURIComponent(accountId)}&amount=${encodeURIComponent(amountNumeric)}&status=PAID`,
            failure_redirect_url: `${returnUrl}?reference_no=${encodeURIComponent(referenceNo)}&account=${encodeURIComponent(accountId)}&amount=${encodeURIComponent(amountNumeric)}&status=FAILED`,
          },
          {
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/json',
            },
            timeout: 15000,
          }
        );

        const data = response.data || {};
        const checkoutUrl = data.invoice_url;

        return res.json({
          message: 'Xendit invoice created',
          reference_no: referenceNo,
          gateway_ref: data.id || referenceNo,
          checkout_url: checkoutUrl,
          data: data,
          mock: false,
        });
      } catch (err) {
        console.warn('[payments] Xendit API error, using sandbox fallback:', err.message);
      }
    } else {
      console.log('[payments] XENDIT_SECRET_KEY not set, using sandbox mock checkout');
    }

    const checkoutUrl = `${baseUrl}/mock-pay/${referenceNo}?amount=${amountNumeric}&currency=PHP&account=${accountId}`;

    return res.json({
      message: 'Sandbox mock checkout link created (demo mode)',
      reference_no: referenceNo,
      gateway_ref: referenceNo,
      amount: amountNumeric,
      checkout_url: checkoutUrl,
      mock: true,
      gateway: 'Xendit (sandbox)',
    });
  })
);

/**
 * GET/POST /api/payments/xendit/return
 * Xendit redirect return handler: credits the account via sp_ProcessOnlineDeposit (idempotent via gateway_ref).
 */
const handleReturn = asyncHandler(async (req, res) => {
  const params = { ...req.query, ...(req.body || {}) };
  const accountId = params.accountId ?? params.account ?? params.account_id;
  const amount = params.amount;
  const gatewayRef = params.gatewayRef || params.reference_no || params.external_id || params.id;

  if (!isPaidStatus(params.status)) {
    return res.json({
      message: 'Payment not completed',
      status: params.status,
      credited: false,
    });
  }

  if (!accountId || !amount || !gatewayRef) {
    return res.status(400).json({
      error: 'accountId, amount, and gatewayRef are required',
    });
  }

  const deposit = await processOnlineDeposit({
    accountId,
    amount,
    gatewayRef,
    description: params.description || 'Online cash-in via Xendit',
  });

  return res.json({
    message: 'Online deposit processed',
    deposit,
  });
});

router.get('/return', handleReturn);
router.post('/return', handleReturn);

/**
 * POST /api/payments/xendit/webhook
 * Xendit webhook: credits the account via sp_ProcessOnlineDeposit (idempotent via gateway_ref).
 */
router.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const data = body.data || {};
    const status = body.status || data.status;

    if (!isPaidStatus(status)) {
      return res.json({
        message: 'Webhook ignored: payment not paid',
        status,
        credited: false,
      });
    }

    const accountId = body.accountId ?? body.account_id ?? data.accountId ?? data.account_id;
    const amount = body.amount ?? data.paid_amount ?? data.amount;
    const gatewayRef = body.gatewayRef || body.external_id || data.external_id || data.id || body.id;
    const description = body.description || data.description || 'Online cash-in via Xendit';

    if (!accountId || !amount || !gatewayRef) {
      return res.status(400).json({
        error: 'accountId, amount, and gatewayRef are required',
      });
    }

    const deposit = await processOnlineDeposit({
      accountId,
      amount,
      gatewayRef,
      description,
    });

    return res.json({
      message: 'Online deposit processed',
      deposit,
    });
  })
);

module.exports = router;
