const express = require('express');
const axios = require('axios');
const { getPool } = require('../config/db');
const asyncHandler = require('../util/asyncHandler');

const router = express.Router();

const DIDIT_API_KEY = process.env.DIDIT_API_KEY || '';
const DIDIT_BASE_URL = (process.env.DIDIT_BASE_URL || 'https://api.didit.me').replace(/\/$/, '');

function generateMockSessionId() {
  return 'didit_mock_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
}

/**
 * POST /api/kyc/didit/session
 * Creates a Didit KYC verification session.
 * Falls back to an in-memory mock session when DIDIT_API_KEY is not set so the demo never blocks.
 */
router.post(
  '/session',
  asyncHandler(async (req, res) => {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    let sessionId;
    let sessionUrl;
    let mock = false;

    if (DIDIT_API_KEY) {
      try {
        const response = await axios.post(
          `${DIDIT_BASE_URL}/sessions`,
          { userId, callback_url: `${process.env.PUBLIC_BASE_URL || ''}/api/kyc/didit/webhook` },
          {
            headers: {
              Authorization: `Bearer ${DIDIT_API_KEY}`,
              'Content-Type': 'application/json',
            },
            timeout: 10000,
          }
        );

        const data = response.data || {};
        sessionId = data.session?.id || data.id || data.session_id;
        sessionUrl =
          data.session?.url ||
          data.url ||
          data.session_url ||
          `${DIDIT_BASE_URL}/verify/${sessionId}`;
      } catch (err) {
        // If the Didit API is unreachable, fall back to mock rather than blocking the demo.
        mock = true;
        sessionId = generateMockSessionId();
        sessionUrl = `http://localhost:${process.env.PORT || 4000}/mock-didit/${sessionId}`;
        console.warn('[kyc] Didit API unavailable, using mock session:', err.message);
      }
    } else {
      mock = true;
      sessionId = generateMockSessionId();
      sessionUrl = `http://localhost:${process.env.PORT || 4000}/mock-didit/${sessionId}`;
      console.log('[kyc] DIDIT_API_KEY not set, using mock Didit session');
    }

    // Record the session on the user with KYC marked PENDING
    const pool = getPool();
    await pool
      .request()
      .input('user_id', parseInt(userId, 10))
      .input('kyc_status', 'PENDING')
      .input('didit_session_id', sessionId)
      .execute('dbo.sp_UpdateKycStatus');

    return res.json({
      message: mock
        ? 'Mock Didit session created (demo mode)'
        : 'Didit session created',
      session_id: sessionId,
      session_url: sessionUrl,
      mock,
      kyc_status: 'PENDING',
    });
  })
);

/**
 * POST /api/kyc/didit/webhook
 * Didit webhook: marks the user KYC as VERIFIED via sp_UpdateKycStatus.
 */
router.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const { userId, sessionId, status } = req.body;

    if (!userId || !sessionId) {
      return res.status(400).json({ error: 'userId and sessionId are required' });
    }

    if (status !== 'VERIFIED') {
      return res.json({
        message: `Kyc event received with status ${status || 'unknown'}, no change made`,
      });
    }

    const pool = getPool();
    const result = await pool
      .request()
      .input('user_id', parseInt(userId, 10))
      .input('kyc_status', 'VERIFIED')
      .input('didit_session_id', sessionId)
      .execute('dbo.sp_UpdateKycStatus');

    return res.json({
      message: 'User KYC verified successfully',
      user: result.recordset[0],
    });
  })
);

module.exports = router;
