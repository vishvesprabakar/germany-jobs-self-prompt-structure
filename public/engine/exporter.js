((root, factory) => {
  const deps =
    typeof module === 'object' && module.exports
      ? require('./catalog')
      : root.GJSPS || {};
  const api = factory(deps.STAGES, deps.renderStagePrompt);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.GJSPS = root.GJSPS || {};
    Object.assign(root.GJSPS, api);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, (STAGES, renderStagePrompt) => {
  /**
   * Generates a self-contained Markdown dossier for a persisted session.
   * @param {object} session Hydrated session including runs.
   * @returns {string} Formatted Markdown report.
   */
  function exportSessionMarkdown(session) {
    const lines = [
      '# Germany Jobs Self Prompt Structure — Session Export',
      '',
      `- **Session ID:** \`${session.id}\``,
      `- **Target Role:** ${session.targetRole || 'Not specified'}`,
      `- **German Proficiency:** ${session.germanLevel || 'B1'}`,
      `- **Completed Stages:** ${session.completedStages.length ? session.completedStages.join(', ') : 'None yet'}`,
      `- **Updated At:** ${session.updatedAt}`,
      '',
    ];

    if (session.redactionReport && session.redactionReport.stats) {
      const s = session.redactionReport.stats;
      lines.push(
        '## Privacy Scrubbing Summary',
        `- Total PII Redactions: **${s.totalRedacted || 0}** (Emails: ${s.emails || 0}, Phones: ${s.phones || 0}, Addresses: ${s.addresses || 0}, DOBs: ${s.dobs || 0}, IDs: ${s.idNumbers || 0})`,
        ''
      );
    }

    lines.push('## Customized 4-Stage Prompts', '');
    for (const stage of STAGES) {
      const rendered = renderStagePrompt(stage.id, session, {
        includeCvInline: true,
        attachCvInStage2: false,
        attachCvInStage3: false,
        attachCvInStage4: false,
      });
      lines.push(`### ${stage.badgeLabel}: ${stage.title}`, '', '```text', rendered.promptText, '```', '');
    }

    if (Array.isArray(session.runs) && session.runs.length > 0) {
      lines.push('## Backend Execution History', '');
      for (const run of session.runs) {
        lines.push(
          `### Stage ${run.stageId} (Turn ${run.turn}) — ${run.engine} [${run.createdAt}]`,
          '',
          run.responseMarkdown,
          ''
        );
      }
    }

    return lines.join('\n');
  }

  return { exportSessionMarkdown };
});
