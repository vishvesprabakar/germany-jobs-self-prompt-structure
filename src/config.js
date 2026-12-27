const path = require('node:path');
const fs = require('node:fs');
const dotenv = require('dotenv');

const ROOT_DIR = path.resolve(__dirname, '..');
const envPath = path.join(ROOT_DIR, '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

/**
 * Returns normalized runtime configuration from environment variables.
 * @returns {object} Server, project metadata, and AI execution settings.
 */
function getConfig() {
  const rawDbPath = process.env.DB_PATH || './data/workbench.db';
  const dbPath =
    rawDbPath === ':memory:'
      ? ':memory:'
      : path.isAbsolute(rawDbPath)
        ? rawDbPath
        : path.resolve(ROOT_DIR, rawDbPath);

  return {
    rootDir: ROOT_DIR,
    port: Number.parseInt(process.env.PORT || '3000', 10),
    host: process.env.HOST || '127.0.0.1',
    dbPath,
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-helium').trim() || 'gemini-helium',
    maxBodySize: '512kb',
    branding: {
      siteName: (process.env.SITE_NAME || 'Germany Jobs Self Prompt Structure').trim(),
      openSource: true,
      freeToUse: true,
      copyrightHolder: 'Germany Jobs Self Prompt Structure Contributors',
      copyrightYear: '2026',
      license: 'MIT License',
    },
  };
}

module.exports = { getConfig };
