// Always starts in production mode, even if .env was copied from a development machine
process.env.NODE_ENV = 'production';
try {
  // Values already set by the host win over .env
  process.loadEnvFile('.env');
} catch {
  // No .env file: the settings come from the environment
}
require('../api/dist/main.js');
