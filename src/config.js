const path = require('node:path');
const fs = require('node:fs');
const dotenv = require('dotenv');

const ROOT_DIR = path.resolve(__dirname, '..');
const envPath = path.join(ROOT_DIR, '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

/**
 * Normalizes a WhatsApp phone string to digits only for wa.me links.
 * @param {string} raw
 * @returns {string}
 */
function sanitizeWhatsappDigits(raw) {
  return String(raw || '').replace(/[^\d]/g, '');
}

/**
 * Validates HTTP(S) URLs so unsafe schemes are rejected.
 * @param {string} raw
 * @param {string} fallback
 * @returns {string}
 */
function sanitizeHttpUrl(raw, fallback) {
  const candidate = String(raw || '').trim();
  if (!candidate) return fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Ignore malformed URL and return safe fallback
  }
  return fallback;
}

/**
 * Returns normalized runtime configuration from environment variables.
 * @returns {object} Server, branding, owner, and AI execution settings.
 */
function getConfig() {
  const rawDbPath = process.env.DB_PATH || './data/workbench.db';
  const dbPath =
    rawDbPath === ':memory:'
      ? ':memory:'
      : path.isAbsolute(rawDbPath)
        ? rawDbPath
        : path.resolve(ROOT_DIR, rawDbPath);

  const whatsappDigits = sanitizeWhatsappDigits(process.env.OWNER_WHATSAPP_NUMBER);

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
      ownerName: (process.env.OWNER_NAME || 'Vishves Prabakar').trim(),
      officialSiteUrl: sanitizeHttpUrl(
        process.env.OWNER_SITE_URL,
        'https://github.com/vishvesprabakar'
      ),
      registrationAddress: (
        process.env.OWNER_REGISTRATION_ADDRESS ||
        'Operator Imprint: Independent Open-Source Release (Set OWNER_REGISTRATION_ADDRESS in .env)'
      ).trim(),
      whatsappConfigured: Boolean(whatsappDigits),
      whatsappDisplay: whatsappDigits ? `+${whatsappDigits}` : 'Not configured (set OWNER_WHATSAPP_NUMBER in .env)',
      whatsappUrl: whatsappDigits ? `https://wa.me/${whatsappDigits}` : null,
      copyrightHolder: (process.env.COPYRIGHT_HOLDER || 'Vishves Prabakar').trim(),
      copyrightYear: '2026',
      license: 'MIT License',
    },
  };
}

module.exports = { getConfig };
