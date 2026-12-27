const test = require('node:test');
const assert = require('node:assert/strict');
const { WorkbenchDatabase } = require('../src/db/database');
const { createApp } = require('../src/app');
const { getConfig } = require('../src/config');

async function startTestServer() {
  const baseConfig = getConfig();
  const config = { ...baseConfig, dbPath: ':memory:', geminiApiKey: '' };
  const db = new WorkbenchDatabase(':memory:');
  const app = createApp({ db, config });

  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { server, db, baseUrl };
}

test('full backend HTTP workflow: health, site-meta, session CRUD, sanitize, 4-stage runs, and export', async () => {
  const { server, db, baseUrl } = await startTestServer();

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.service, 'germany-jobs-self-prompt-structure');

    const metaRes = await fetch(`${baseUrl}/api/site-meta`);
    assert.equal(metaRes.status, 200);
    const meta = await metaRes.json();
    assert.equal(meta.siteName, 'Germany Jobs Self Prompt Structure');
    assert.equal(meta.openSource, true);
    assert.equal(meta.freeToUse, true);
    assert.equal(meta.copyrightPolicy.license, 'MIT License');

    const createRes = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetRole: 'Data Analyst',
        germanLevel: 'B2',
        cvText: [
          'Alex Kim',
          'Email: alex.kim@example.com | Phone: +49 151 22233445',
          'Data Analyst — InsightLab (02/2023 – Present)',
          '- Responsible for building SQL dashboards for finance teams',
          '- Automated weekly KPI reporting saving 6 hours per week',
          'Education: B.Sc. Statistics (10/2018 – 09/2022)',
          'Skills: SQL, Python, Power BI | Languages: English (C1), German (B2)',
        ].join('\n'),
        jobAds: ['Data Analyst (m/w/d) Berlin SQL Python dbt Looker', '', ''],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const sessionId = created.session.id;
    assert.ok(sessionId);
    assert.equal(created.session.cvText.includes('alex.kim@example.com'), false);
    assert.equal(created.session.redactionReport.stats.emails, 1);

    // Run Stage 1
    const run1Res = await fetch(`${baseUrl}/api/stages/1/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, mode: 'local' }),
    });
    assert.equal(run1Res.status, 200);
    const run1 = await run1Res.json();
    assert.equal(run1.run.stageId, 1);
    assert.equal(run1.run.engine, 'local-heuristic');
    assert.ok(run1.session.completedStages.includes(1));

    // Run Stage 3 Turn 1 then Turn 2
    const run3t1Res = await fetch(`${baseUrl}/api/stages/3/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, turn: 1, mode: 'local' }),
    });
    assert.equal(run3t1Res.status, 200);
    const run3t1 = await run3t1Res.json();
    assert.equal(run3t1.run.turn, 1);
    assert.ok(run3t1.run.structured.items.length >= 2);

    const run3t2Res = await fetch(`${baseUrl}/api/stages/3/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        turn: 2,
        mode: 'local',
        answers: { bullet_1: 'approx. 14 executive SQL dashboards for 60 stakeholders' },
      }),
    });
    assert.equal(run3t2Res.status, 200);
    const run3t2 = await run3t2Res.json();
    assert.equal(run3t2.run.turn, 2);
    assert.match(run3t2.run.responseMarkdown, /approx\. 14 executive SQL dashboards/);

    // Run Stage 4 compliance scorecard
    const run4Res = await fetch(`${baseUrl}/api/stages/4/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, mode: 'local' }),
    });
    assert.equal(run4Res.status, 200);
    const run4 = await run4Res.json();
    assert.equal(run4.run.structured.totalChecks, 10);

    // Running Stage 1 on an empty session must not mark Stage 1 completed
    const emptySessionRes = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const emptySession = await emptySessionRes.json();
    const emptyRunRes = await fetch(`${baseUrl}/api/stages/1/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: emptySession.session.id, mode: 'local' }),
    });
    assert.equal(emptyRunRes.status, 200);
    const emptyRun = await emptyRunRes.json();
    assert.equal(emptyRun.run.structured.needsInput, true);
    assert.equal(emptyRun.session.completedStages.length, 0);

    // Export Markdown dossier
    const exportRes = await fetch(`${baseUrl}/api/sessions/${sessionId}/export?format=md`);
    assert.equal(exportRes.status, 200);
    const exportText = await exportRes.text();
    assert.match(exportText, /Germany Jobs Self Prompt Structure — Session Export/);
    assert.match(exportText, /Backend Execution History/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  }
});
