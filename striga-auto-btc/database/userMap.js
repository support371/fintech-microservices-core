const { env } = require('../config/env');

let pool = null;

function getPool() {
  if (pool) return pool;
  if (!env.DATABASE_URL) return null;

  const { Pool } = require('pg');
  pool = new Pool({ connectionString: env.DATABASE_URL });
  pool.on('error', (err) => {
    console.error('[DB] User map pool error:', err);
  });
  return pool;
}

const memoryMap = new Map();

async function saveUserMapping({ internalUserId, strigaUserId, walletId, fiatAccountId, btcAccountId }) {
  const db = getPool();
  if (!db) {
    memoryMap.set(internalUserId, {
      internal_user_id: internalUserId,
      striga_user_id: strigaUserId,
      wallet_id: walletId || null,
      fiat_account_id: fiatAccountId || null,
      btc_account_id: btcAccountId || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    return;
  }

  await db.query(
    `INSERT INTO striga_user_map
       (internal_user_id, striga_user_id, wallet_id, fiat_account_id, btc_account_id)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (internal_user_id) DO UPDATE SET
       striga_user_id = EXCLUDED.striga_user_id,
       wallet_id = COALESCE(EXCLUDED.wallet_id, striga_user_map.wallet_id),
       fiat_account_id = COALESCE(EXCLUDED.fiat_account_id, striga_user_map.fiat_account_id),
       btc_account_id = COALESCE(EXCLUDED.btc_account_id, striga_user_map.btc_account_id),
       updated_at = NOW()`,
    [internalUserId, strigaUserId, walletId || null, fiatAccountId || null, btcAccountId || null]
  );
}

async function updateUserAccounts({ internalUserId, walletId, fiatAccountId, btcAccountId, standingOrderId }) {
  const db = getPool();
  if (!db) {
    const existing = memoryMap.get(internalUserId);
    if (!existing) throw new Error('User mapping not found');
    if (walletId) existing.wallet_id = walletId;
    if (fiatAccountId) existing.fiat_account_id = fiatAccountId;
    if (btcAccountId) existing.btc_account_id = btcAccountId;
    if (standingOrderId) existing.standing_order_id = standingOrderId;
    existing.updated_at = new Date().toISOString();
    return;
  }

  const sets = [];
  const values = [];
  let idx = 1;

  if (walletId) { sets.push(`wallet_id = $${idx++}`); values.push(walletId); }
  if (fiatAccountId) { sets.push(`fiat_account_id = $${idx++}`); values.push(fiatAccountId); }
  if (btcAccountId) { sets.push(`btc_account_id = $${idx++}`); values.push(btcAccountId); }
  if (standingOrderId) { sets.push(`standing_order_id = $${idx++}`); values.push(standingOrderId); }
  sets.push('updated_at = NOW()');
  values.push(internalUserId);

  await db.query(
    `UPDATE striga_user_map SET ${sets.join(', ')} WHERE internal_user_id = $${idx}`,
    values
  );
}

async function getUserMapping(internalUserId) {
  const db = getPool();
  if (!db) {
    return memoryMap.get(internalUserId) || null;
  }

  const result = await db.query(
    `SELECT internal_user_id, striga_user_id, wallet_id, fiat_account_id, btc_account_id, standing_order_id, created_at, updated_at
     FROM striga_user_map WHERE internal_user_id = $1`,
    [internalUserId]
  );
  return result.rows[0] || null;
}

async function getUserByStrigaId(strigaUserId) {
  const db = getPool();
  if (!db) {
    for (const entry of memoryMap.values()) {
      if (entry.striga_user_id === strigaUserId) return entry;
    }
    return null;
  }

  const result = await db.query(
    `SELECT internal_user_id, striga_user_id, wallet_id, fiat_account_id, btc_account_id, standing_order_id, created_at, updated_at
     FROM striga_user_map WHERE striga_user_id = $1`,
    [strigaUserId]
  );
  return result.rows[0] || null;
}

module.exports = { saveUserMapping, updateUserAccounts, getUserMapping, getUserByStrigaId };
