const { GoogleGenAI } = require('@google/genai');
const { renderStagePrompt } = require('../prompts/catalog');
const { runLocalStageAnalysis } = require('./localAnalyzer');

const SYSTEM_INSTRUCTION = [
  'You are a pragmatic, honest German job-market career strategist and CV reviewer.',
  'Follow German recruiting norms (MM/YYYY dates, quantified bullets, CEFR language levels, zero fabrication, concise ATS-friendly guidance).',
  'Never invent metrics, certifications, or job duties not supplied by the user.',
].join(' ');

/**
 * Executes a stage prompt using either live Gemini API (when configured) or the built-in deterministic backend engine.
 * @param {object} params
 * @param {number} params.stageId Stage number 1..4.
 * @param {object} params.session Current persisted session.
 * @param {object} params.config Runtime config.
 * @param {string} [params.mode] 'auto' | 'local' | 'gemini'.
 * @param {number} [params.turn] Turn number (1 or 2 for Stage 3).
 * @param {object} [params.answers] Stage 3 user quantification answers.
 * @param {string|null} [params.previousInteractionId] Optional prior Gemini interaction ID for stateful Turn 2.
 * @returns {Promise<object>}
 */
async function executeStage({
  stageId,
  session,
  config,
  mode = 'auto',
  turn = 1,
  answers = {},
  previousInteractionId = null,
}) {
  const rendered = renderStagePrompt(stageId, session, {
    includeCvInline: true,
    attachCvInStage2: true,
    attachCvInStage3: true,
    attachCvInStage4: true,
    answers: turn === 2 ? answers : {},
  });

  const wantsGemini = mode === 'gemini' || (mode === 'auto' && Boolean(config.geminiApiKey));

  if (mode === 'gemini' && !config.geminiApiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured in .env on the server. Add GEMINI_API_KEY or switch execution mode to Built-In Backend Engine.'
    );
    err.statusCode = 400;
    throw err;
  }

  if (wantsGemini) {
    try {
      const client = new GoogleGenAI({ apiKey: config.geminiApiKey });
      let inputPrompt = rendered.promptText;

      if (stageId === 3 && turn === 2 && previousInteractionId) {
        const formattedAnswers = Object.entries(answers || {})
          .filter(([, v]) => String(v || '').trim().length > 0)
          .map(([k, v]) => `- ${k}: ${String(v).trim()}`)
          .join('\n');
        inputPrompt = [
          'Here are my factual quantification answers for Phase 2:',
          formattedAnswers || '(No additional metrics supplied — rewrite carefully using only facts already stated.)',
          '',
          'Now complete Phase 2: rewrite each bullet using <Action Verb> + <Work Performed> + <Measured Outcome>, under 2 lines each, marking estimates with "approx." or "over".',
        ].join('\n');
      }

      const payload = {
        model: config.geminiModel,
        input: inputPrompt,
        system_instruction: SYSTEM_INSTRUCTION,
      };
      if (previousInteractionId) {
        payload.previous_interaction_id = previousInteractionId;
      }

      const interaction = await client.interactions.create(payload);
      const outputText = (interaction.output_text || '').trim();
      if (!outputText) {
        throw new Error('Empty output received from Gemini interaction.');
      }

      return {
        engine: 'gemini-api',
        model: config.geminiModel,
        turn,
        renderedPrompt: rendered.promptText,
        responseMarkdown: outputText,
        structured: { model: config.geminiModel, interactionId: interaction.id || null },
        interactionId: interaction.id || null,
      };
    } catch (error) {
      if (mode === 'gemini') {
        throw error;
      }
      // Graceful automatic fallback to built-in backend analyzer when in 'auto' mode
      const localFallback = runLocalStageAnalysis(stageId, session, { turn, answers });
      return {
        engine: 'local-heuristic',
        model: 'built-in-german-cv-engine',
        turn,
        renderedPrompt: rendered.promptText,
        responseMarkdown: `> Note: Live Gemini call fell back to the built-in backend engine (${error.message}).\n\n${localFallback.markdown}`,
        structured: { ...localFallback.structured, fallbackReason: error.message },
        interactionId: null,
      };
    }
  }

  const localResult = runLocalStageAnalysis(stageId, session, { turn, answers });
  return {
    engine: 'local-heuristic',
    model: 'built-in-german-cv-engine',
    turn,
    renderedPrompt: rendered.promptText,
    responseMarkdown: localResult.markdown,
    structured: localResult.structured,
    interactionId: null,
  };
}

module.exports = { executeStage };
