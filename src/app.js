const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const { createApiRouter } = require('./routes/api');

/**
 * Creates the Express application with security headers, API routes, and static UI.
 * @param {object} deps
 * @param {import('./db/database').WorkbenchDatabase} deps.db
 * @param {object} deps.config
 * @returns {import('express').Express}
 */
function createApp({ db, config }) {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", 'https://fonts.googleapis.com', "'unsafe-inline'"],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
        },
      },
    })
  );

  app.use(express.json({ limit: config.maxBodySize || '512kb' }));
  app.use('/api', createApiRouter({ db, config }));

  const publicDir = path.join(config.rootDir, 'public');
  app.use(express.static(publicDir));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Centralized API error handler
  app.use((err, _req, res, _next) => {
    const status = Number.isInteger(err.statusCode) ? err.statusCode : 500;
    res.status(status).json({
      error: err.message || 'Internal server error',
    });
  });

  return app;
}

module.exports = { createApp };
