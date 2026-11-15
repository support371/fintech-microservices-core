require('dotenv').config();

const REQUIRED_VARS = [
  'STRIGA_BASE_URL',
  'STRIGA_API_KEY',
  'STRIGA_API_SECRET',
  'STRIGA_SERVICE_API_KEY',
];

function validateEnv() {
  const missing = REQUIRED_VARS.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(
      `[Config] Missing required environment variables: ${missing.join(', ')}`
    );
    process.exit(1);
  }
}

validateEnv();

if (!process.env.DATABASE_URL) {
  console.warn('[Config] DATABASE_URL not set — using in-memory storage (data will not persist)');
}

const env = {
  PORT: parseInt(process.env.PORT || '3001', 10),
  STRIGA_BASE_URL: process.env.STRIGA_BASE_URL,
  STRIGA_API_KEY: process.env.STRIGA_API_KEY,
  STRIGA_API_SECRET: process.env.STRIGA_API_SECRET,
  STRIGA_SERVICE_API_KEY: process.env.STRIGA_SERVICE_API_KEY,
  DEFAULT_BTC_WHITELISTED_ADDRESS_ID:
    process.env.DEFAULT_BTC_WHITELISTED_ADDRESS_ID || '',
  DATABASE_URL: process.env.DATABASE_URL || '',
};

module.exports = { env };
