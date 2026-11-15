const express = require('express');
const { strigaRequest } = require('../services/strigaClient');
const { saveUserMapping, updateUserAccounts, getUserMapping } = require('../database/userMap');

const router = express.Router();

/**
 * POST /api/onboarding/user
 * Create a user profile on Striga for KYC execution.
 * Requires internalUserId to link the Striga account back to your system.
 */
router.post('/user', async (req, res) => {
  try {
    const { internalUserId, firstName, lastName, email, mobile, address, dateOfBirth } =
      req.body;

    if (!internalUserId) {
      return res
        .status(400)
        .json({ success: false, error: 'internalUserId is required' });
    }

    const existing = await getUserMapping(internalUserId);
    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'User already onboarded',
        strigaUserId: existing.striga_user_id,
      });
    }

    const payload = {
      firstName: firstName || 'Satoshi',
      lastName: lastName || 'Nakamoto',
      email,
      mobile,
      address,
      dateOfBirth,
    };

    const user = await strigaRequest('POST', '/user/create', payload);

    await saveUserMapping({
      internalUserId,
      strigaUserId: user.userId || user.id,
    });

    res.status(201).json({ success: true, user });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err.response?.data || err.message,
    });
  }
});

/**
 * GET /api/onboarding/user/:internalUserId
 * Look up the Striga user mapping for an internal user ID.
 */
router.get('/user/:internalUserId', async (req, res) => {
  try {
    const mapping = await getUserMapping(req.params.internalUserId);
    if (!mapping) {
      return res
        .status(404)
        .json({ success: false, error: 'User mapping not found' });
    }
    res.json({ success: true, mapping });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});

/**
 * POST /api/onboarding/provision-accounts
 * Create multi-currency wallet (fiat + BTC) and enrich with virtual banking details.
 * Persists wallet and account IDs to the user mapping.
 */
router.post('/provision-accounts', async (req, res) => {
  try {
    const { internalUserId, fiatCurrency = 'USD' } = req.body;

    if (!internalUserId) {
      return res
        .status(400)
        .json({ success: false, error: 'internalUserId is required' });
    }

    const mapping = await getUserMapping(internalUserId);
    if (!mapping) {
      return res
        .status(404)
        .json({ success: false, error: 'User not onboarded — call POST /user first' });
    }

    const userId = mapping.striga_user_id;

    const wallet = await strigaRequest('POST', '/wallets/create', {
      userId,
      accountCurrency: [fiatCurrency, 'BTC'],
    });

    const fiatAccount = wallet.accounts[fiatCurrency];
    const btcAccount = wallet.accounts['BTC'];

    const enrichedFiat = await strigaRequest(
      'POST',
      '/wallets/account/enrich',
      { userId, accountId: fiatAccount.accountId }
    );

    const enrichedBtc = await strigaRequest(
      'POST',
      '/wallets/account/enrich',
      { userId, accountId: btcAccount.accountId }
    );

    await updateUserAccounts({
      internalUserId,
      walletId: wallet.walletId,
      fiatAccountId: fiatAccount.accountId,
      btcAccountId: btcAccount.accountId,
    });

    res.status(200).json({
      success: true,
      walletId: wallet.walletId,
      fiatAccount: enrichedFiat,
      btcAccount: enrichedBtc,
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err.response?.data || err.message,
    });
  }
});

module.exports = router;
