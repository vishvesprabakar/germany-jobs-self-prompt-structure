const express = require('express');
const { listStageMeta, getStageMeta, renderStagePrompt } = require('../prompts/catalog');
const { sanitizeCvText } = require('../services/piiSanitizer');
const { executeStage } = require('../services/llmRunner');
const { exportSessionMarkdown } = require('../services/exporter');

/**
 * Builds the REST API router for the Germany Jobs Self Prompt Structure backend.
 * @param {object} deps
 * @param {import('../db/database').WorkbenchDatabase} deps.db
 * @param {object} deps.config
 * @returns {import('express').Router}
 */
function createApiRouter({ db, config }) {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'germany-jobs-self-prompt-structure',
      aiConfigured: Boolean(config.geminiApiKey),
      model: config.geminiApiKey ? config.geminiModel : 'built-in-german-cv-engine',
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/site-meta', (_req, res) => {
    const branding = config.branding || {};
    res.json({
      siteName: branding.siteName || 'Germany Jobs Self Prompt Structure',
      ownerName: branding.ownerName || 'Vishves Prabakar',
      officialSiteUrl: branding.officialSiteUrl || 'https://github.com/vishvesprabakar',
      registrationAddress:
        branding.registrationAddress ||
        'Operator Imprint: Independent Open-Source Release (Set OWNER_REGISTRATION_ADDRESS in .env)',
      whatsappConfigured: Boolean(branding.whatsappConfigured),
      whatsappDisplay:
        branding.whatsappDisplay || 'Not configured (set OWNER_WHATSAPP_NUMBER in .env)',
      whatsappUrl: branding.whatsappUrl || null,
      copyrightPolicy: {
        holder: branding.copyrightHolder || 'Vishves Prabakar',
        year: branding.copyrightYear || '2026',
        license: branding.license || 'MIT License',
        statement:
          'All UI architecture, custom SVG branding, prompt templates, and backend code in Germany Jobs Self Prompt Structure are independently authored original works. No third-party trademarks, proprietary text, or copyrighted assets are reproduced.',
      },
    });
  });

  router.get('/prompts', (req, res) => {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
    const session = sessionId ? db.getSession(sessionId) : null;
    const stages = listStageMeta().map((meta) => {
      const rendered = renderStagePrompt(meta.id, session || {}, {
        includeCvInline: false,
        compactAdsPreview: true,
      });
      return {
        ...meta,
        defaultPromptText: rendered.promptText,
      };
    });
    res.json({ stages });
  });

  router.post('/cv/sanitize', (req, res) => {
    const rawCv = String(req.body?.cvText || '');
    const result = sanitizeCvText(rawCv);
    let updatedSession = null;

    if (req.body?.sessionId) {
      updatedSession = db.updateSession(req.body.sessionId, {
        cvText: result.sanitizedText,
        redactionReport: { stats: result.stats, warnings: result.warnings },
      });
      if (!updatedSession) {
        return res.status(404).json({ error: 'Session not found.' });
      }
    }

    return res.json({
      ...result,
      session: updatedSession,
    });
  });

  router.post('/sessions', (req, res) => {
    const body = req.body || {};
    const autoSanitize = body.autoSanitize !== false;
    let cvText = String(body.cvText || '');
    let redactionReport = {};

    if (cvText.trim() && autoSanitize) {
      const scrubbed = sanitizeCvText(cvText);
      cvText = scrubbed.sanitizedText;
      redactionReport = { stats: scrubbed.stats, warnings: scrubbed.warnings };
    }

    const session = db.createSession({
      targetRole: body.targetRole,
      germanLevel: body.germanLevel,
      experienceYears: body.experienceYears,
      cvText,
      redactionReport,
      jobAds: body.jobAds,
      stage3Answers: body.stage3Answers,
      completedStages: body.completedStages,
    });

    res.status(201).json({
      session,
      prompts: buildRenderedPromptMap(session),
    });
  });

  router.get('/sessions/:id', (req, res) => {
    const session = db.getSession(req.params.id);
    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }
    return res.json({
      session,
      prompts: buildRenderedPromptMap(session),
    });
  });

  router.patch('/sessions/:id', (req, res) => {
    const existing = db.getSession(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    const body = req.body || {};
    const patch = {};

    if (body.targetRole !== undefined) patch.targetRole = body.targetRole;
    if (body.germanLevel !== undefined) patch.germanLevel = body.germanLevel;
    if (body.experienceYears !== undefined) patch.experienceYears = body.experienceYears;
    if (body.jobAds !== undefined) patch.jobAds = body.jobAds;
    if (body.stage3Answers !== undefined) patch.stage3Answers = body.stage3Answers;
    if (body.completedStages !== undefined) patch.completedStages = body.completedStages;

    if (body.cvText !== undefined) {
      const incomingCv = String(body.cvText);
      const autoSanitize = body.autoSanitize !== false;
      if (incomingCv.trim() === existing.cvText.trim() && existing.redactionReport?.stats) {
        patch.cvText = existing.cvText;
      } else if (autoSanitize) {
        const scrubbed = sanitizeCvText(incomingCv);
        patch.cvText = scrubbed.sanitizedText;
        patch.redactionReport = { stats: scrubbed.stats, warnings: scrubbed.warnings };
      } else {
        patch.cvText = incomingCv;
      }
    }

    const updated = db.updateSession(req.params.id, patch);

    return res.json({
      session: updated,
      prompts: buildRenderedPromptMap(updated),
    });
  });

  router.delete('/sessions/:id', (req, res) => {
    const deleted = db.deleteSession(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Session not found.' });
    }
    return res.json({ deleted: true });
  });

  router.post('/sessions/:id/stages/:stageId/complete', (req, res) => {
    const stageId = Number.parseInt(req.params.stageId, 10);
    if (!getStageMeta(stageId)) {
      return res.status(400).json({ error: 'Invalid stageId. Expected 1-4.' });
    }
    const completed = req.body?.completed !== false;
    const session = db.setStageCompleted(req.params.id, stageId, completed);
    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }
    return res.json({ session });
  });

  router.post('/prompts/render', (req, res) => {
    const stageId = Number.parseInt(req.body?.stageId, 10);
    if (!getStageMeta(stageId)) {
      return res.status(400).json({ error: 'Invalid stageId. Expected 1-4.' });
    }

    let state = req.body?.sessionState || {};
    if (req.body?.sessionId) {
      const existing = db.getSession(req.body.sessionId);
      if (!existing) {
        return res.status(404).json({ error: 'Session not found.' });
      }
      state = { ...existing, ...state };
    }

    const rendered = renderStagePrompt(stageId, state, {
      includeCvInline: req.body?.includeCvInline !== false,
      compactAdsPreview: Boolean(req.body?.compactAdsPreview),
      attachCvInStage2: Boolean(req.body?.attachCvInStage2),
      attachCvInStage3: Boolean(req.body?.attachCvInStage3),
      attachCvInStage4: Boolean(req.body?.attachCvInStage4),
    });

    return res.json(rendered);
  });

  router.post('/stages/:stageId/run', async (req, res, next) => {
    try {
      const stageId = Number.parseInt(req.params.stageId, 10);
      if (!getStageMeta(stageId)) {
        return res.status(400).json({ error: 'Invalid stageId. Expected 1-4.' });
      }

      const body = req.body || {};
      let session = body.sessionId ? db.getSession(body.sessionId) : null;

      if (body.sessionId && !session) {
        return res.status(404).json({ error: 'Session not found.' });
      }

      if (!session) {
        const scrubbed = body.cvText ? sanitizeCvText(String(body.cvText)) : null;
        session = db.createSession({
          targetRole: body.targetRole,
          germanLevel: body.germanLevel,
          experienceYears: body.experienceYears,
          cvText: scrubbed ? scrubbed.sanitizedText : '',
          redactionReport: scrubbed ? { stats: scrubbed.stats, warnings: scrubbed.warnings } : {},
          jobAds: body.jobAds,
          stage3Answers: body.answers,
        });
      } else if (body.answers && typeof body.answers === 'object') {
        session = db.updateSession(session.id, {
          stage3Answers: { ...session.stage3Answers, ...body.answers },
        });
      }

      const turn = stageId === 3 && Number(body.turn) === 2 ? 2 : 1;
      const mode = ['auto', 'local', 'gemini'].includes(body.mode) ? body.mode : 'auto';
      const priorTurn1 =
        stageId === 3 && turn === 2 ? db.getLatestStageRun(session.id, 3, 1) : null;

      const result = await executeStage({
        stageId,
        session,
        config,
        mode,
        turn,
        answers: body.answers || session.stage3Answers || {},
        previousInteractionId: priorTurn1 ? priorTurn1.interactionId : null,
      });

      const savedRun = db.saveStageRun({
        sessionId: session.id,
        stageId,
        turn: result.turn,
        engine: result.engine,
        renderedPrompt: result.renderedPrompt,
        responseMarkdown: result.responseMarkdown,
        structured: result.structured,
        interactionId: result.interactionId,
      });

      const refreshedSession = db.setStageCompleted(session.id, stageId, true);

      return res.json({
        run: savedRun,
        session: refreshedSession,
        prompts: buildRenderedPromptMap(refreshedSession),
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/sessions/:id/export', (req, res) => {
    const session = db.getSession(req.params.id);
    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    const format = req.query.format === 'json' ? 'json' : 'md';
    if (format === 'json') {
      res.setHeader('Content-Disposition', `attachment; filename="germany-jobs-session-${session.id.slice(0, 8)}.json"`);
      return res.json({ session, prompts: buildRenderedPromptMap(session) });
    }

    const markdown = exportSessionMarkdown(session);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="germany-jobs-session-${session.id.slice(0, 8)}.md"`);
    return res.send(markdown);
  });

  return router;
}

function buildRenderedPromptMap(session) {
  const map = {};
  for (const stage of listStageMeta()) {
    const full = renderStagePrompt(stage.id, session, {
      includeCvInline: true,
      compactAdsPreview: false,
    });
    const preview = renderStagePrompt(stage.id, session, {
      includeCvInline: true,
      compactAdsPreview: true,
    });
    map[stage.id] = {
      promptText: full.promptText,
      previewText: preview.promptText,
      placeholders: full.placeholders,
    };
  }
  return map;
}

module.exports = { createApiRouter };
