require('dotenv').config();

const app = require('./app');
const { pool, ensureSchema } = require('./config/db');

async function start() {
  const requiredVariables = [
    'DB_HOST',
    'DB_PORT',
    'DB_NAME',
    'DB_USER',
    'DB_PASSWORD',
    'PROGRESS_SERVICE_URL',
    'INTERNAL_SERVICE_TOKEN',
  ];
  const missingVariables = requiredVariables.filter((name) => !process.env[name]);
  if (missingVariables.length > 0) {
    throw new Error(`Missing required environment variables: ${missingVariables.join(', ')}`);
  }
  const dbPort = Number(process.env.DB_PORT);
  if (!Number.isInteger(dbPort) || dbPort < 1 || dbPort > 65535) {
    throw new Error('DB_PORT must be an integer between 1 and 65535');
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set and at least 32 characters long');
  }
  if (process.env.INTERNAL_SERVICE_TOKEN.length < 32) {
    throw new Error('INTERNAL_SERVICE_TOKEN must be at least 32 characters long');
  }
  try {
    const url = new URL(process.env.PROGRESS_SERVICE_URL);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('Unsupported protocol');
    }
  } catch {
    throw new Error('PROGRESS_SERVICE_URL must be a valid HTTP or HTTPS URL');
  }
  if (process.env.PORT && (!Number.isInteger(Number(process.env.PORT)) || Number(process.env.PORT) < 1 || Number(process.env.PORT) > 65535)) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  await ensureSchema();

  const port = Number(process.env.PORT) || 3003;
  app.listen(port, () => {
    console.log(`Learning service listening on port ${port}`);
  });
}

start().catch(async (error) => {
  console.error('Learning service failed to start:', error);
  await pool.end();
  process.exitCode = 1;
});
