require('dotenv').config();

const app = require('./app');
const { pool, ensureSchema } = require('./config/db');
const { seedAchievements } = require('./config/seedAchievements');

async function start() {
  const missingDatabaseVariables = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']
    .filter((name) => !process.env[name]);
  if (missingDatabaseVariables.length > 0) {
    throw new Error(`Missing required environment variables: ${missingDatabaseVariables.join(', ')}`);
  }
  const dbPort = Number(process.env.DB_PORT);
  if (!Number.isInteger(dbPort) || dbPort < 1 || dbPort > 65535) {
    throw new Error('DB_PORT must be an integer between 1 and 65535');
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set and at least 32 characters long');
  }
  if (!process.env.INTERNAL_SERVICE_TOKEN || process.env.INTERNAL_SERVICE_TOKEN.length < 32) {
    throw new Error('INTERNAL_SERVICE_TOKEN must be set and at least 32 characters long');
  }
  if (process.env.PORT && (!Number.isInteger(Number(process.env.PORT)) || Number(process.env.PORT) < 1 || Number(process.env.PORT) > 65535)) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  await ensureSchema();
  await seedAchievements();

  const port = Number(process.env.PORT) || 3004;
  app.listen(port, () => {
    console.log(`Progress service listening on port ${port}`);
  });
}

start().catch(async (error) => {
  console.error('Progress service failed to start:', error);
  await pool.end();
  process.exitCode = 1;
});
