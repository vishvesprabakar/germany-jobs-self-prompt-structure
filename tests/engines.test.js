const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { sanitizeCvText } = require('../src/services/piiSanitizer');
const { renderStagePrompt, listStageMeta } = require('../src/prompts/catalog');
const { runLocalStageAnalysis } = require('../src/services/localAnalyzer');

const SAMPLE_CV = [
  'Priya Sharma',
  'Email: priya.sharma@example.org | Phone: +49 176 98765432',
  'Address: Friedrichstraße 45, 10117 Berlin | DOB: 12/08/1995',
  "Father's Name: Rajesh Sharma | Marital Status: Single",
  '',
  'EXPERIENCE',
  'Backend Engineer — TechFlow GmbH (04/2022 – Present)',
  '- Responsible for maintaining Node.js microservices and PostgreSQL endpoints',
  '- Cut API p95 latency by 38% across 12 production services',
  '',
  'Junior Developer — WebCraft (01/2020 – 03/2022)',
  '- Built REST APIs with TypeScript and Docker',
  '',
  'EDUCATION',
  'B.Sc. Computer Science — TU Munich (10/2016 – 12/2019)',
  '',
  'SKILLS & LANGUAGES',
  'Skills: Node.js, TypeScript, PostgreSQL, Docker, Kubernetes',
  'Languages: English (C1), German (B1)',
  'Availability: 1 month notice',
].join('\n');

test('sanitizeCvText redacts PII and flags non-German CV conventions without mangling MM/YYYY dates', () => {
  const res = sanitizeCvText(SAMPLE_CV);
  assert.equal(res.sanitizedText.includes('priya.sharma@example.org'), false);
  assert.equal(res.sanitizedText.includes('+49 176 98765432'), false);
  assert.equal(res.sanitizedText.includes('Friedrichstraße 45'), false);
  assert.equal(res.sanitizedText.includes('10117 Berlin'), false);
  assert.equal(res.sanitizedText.includes('12/08/1995'), false);

  // Career timeline MM/YYYY dates must stay intact!
  assert.equal(res.sanitizedText.includes('04/2022'), true);
  assert.equal(res.sanitizedText.includes('01/2020'), true);
  assert.ok(res.stats.totalRedacted >= 4);
  assert.ok(res.warnings.some((w) => w.code === 'family_details'));
  assert.ok(res.warnings.some((w) => w.code === 'marital_status'));

  // Idempotency check: second pass must leave placeholders untouched and report 0 new redactions.
  const secondPass = sanitizeCvText(res.sanitizedText);
  assert.equal(secondPass.sanitizedText, res.sanitizedText);
  assert.equal(secondPass.stats.totalRedacted, 0);
});

test('catalog renders all 4 original stages cleanly with injected variables', () => {
  const stages = listStageMeta();
  assert.equal(stages.length, 4);

  const session = {
    targetRole: 'Backend Software Engineer',
    germanLevel: 'B2',
    cvText: 'Experience bullets here',
    jobAds: ['Ad one Node.js Kubernetes', 'Ad two TypeScript PostgreSQL', ''],
    stage3Answers: { bullet_1: 'approx. 140k daily requests' },
  };

  const s1 = renderStagePrompt(1, session);
  assert.match(s1.promptText, /Backend Software Engineer/);
  assert.match(s1.promptText, /German level: B2/);

  const s2Compact = renderStagePrompt(2, session, { compactAdsPreview: true });
  assert.match(s2Compact.promptText, /Attached — \d+ chars \| "Ad one Node\.js Kubernetes"/);

  const s3WithAnswers = renderStagePrompt(3, session);
  assert.match(s3WithAnswers.promptText, /approx\. 140k daily requests/);

  const s4 = renderStagePrompt(4, session);
  assert.match(s4.promptText, /10 German hiring and ATS compliance standards/);
});

test('localAnalyzer produces meaningful diagnostics across Stages 1-4 including two-turn Stage 3', () => {
  const scrubbed = sanitizeCvText(SAMPLE_CV).sanitizedText;
  const session = {
    targetRole: 'Backend Engineer',
    germanLevel: 'B1',
    cvText: scrubbed,
    jobAds: [
      'Backend Engineer (m/w/d) Node.js TypeScript PostgreSQL Kubernetes Terraform',
      'Softwareentwickler Backend (m/w/d) Docker CI/CD PostgreSQL',
      '',
    ],
  };

  const r1 = runLocalStageAnalysis(1, session);
  assert.match(r1.markdown, /Screening Verdict/);
  assert.ok(r1.structured.bulletCount >= 3);

  const r2 = runLocalStageAnalysis(2, session);
  assert.equal(r2.structured.adsAnalyzed, 2);
  assert.ok(r2.structured.missingKeywords.some((k) => /Kubernetes|Terraform/i.test(k)));

  const r3Turn1 = runLocalStageAnalysis(3, session, { turn: 1 });
  assert.equal(r3Turn1.structured.turn, 1);
  assert.ok(r3Turn1.structured.items.length >= 2);
  assert.equal(r3Turn1.structured.items[0].classification, 'Duty');
  assert.equal(r3Turn1.structured.items[1].classification, 'Outcome');

  const r3Turn2 = runLocalStageAnalysis(3, session, {
    turn: 2,
    answers: { bullet_1: 'approx. 18 microservices and 99.95% uptime' },
  });
  assert.equal(r3Turn2.structured.turn, 2);
  assert.match(r3Turn2.markdown, /New #1:\*\* Maintained Node\.js/);
  assert.match(r3Turn2.markdown, /approx\. 18 microservices/);

  // Verify acronyms like CI/CD stay uppercase when prefixed
  const acronymTest = runLocalStageAnalysis(
    3,
    { cvText: '- Worked on CI/CD pipelines for cloud releases' },
    { turn: 2, answers: { bullet_1: '35% faster deploys' } }
  );
  assert.match(acronymTest.markdown, /Delivered CI\/CD pipelines/);

  const r4 = runLocalStageAnalysis(4, session);
  assert.equal(r4.structured.totalChecks, 10);
  assert.equal(r4.structured.needsInput, false);
  assert.match(r4.markdown, /\| Check \| Status \| Exact Action \|/);
});

test('localAnalyzer enforces empty-input guards across Stages 1-4 without fake passes', () => {
  const emptySession = { targetRole: '', germanLevel: 'B1', cvText: '', jobAds: ['', '', ''] };
  const s1 = runLocalStageAnalysis(1, emptySession);
  assert.equal(s1.structured.needsInput, true);
  assert.match(s1.markdown, /Input Required/);

  const s2 = runLocalStageAnalysis(2, emptySession);
  assert.equal(s2.structured.needsInput, true);
  assert.doesNotMatch(s2.markdown, /Target Role \(Unspecified\)/);

  const s3 = runLocalStageAnalysis(3, emptySession, { turn: 1 });
  assert.equal(s3.structured.needsInput, true);

  const s4 = runLocalStageAnalysis(4, emptySession);
  assert.equal(s4.structured.needsInput, true);
  assert.doesNotMatch(s4.markdown, /Pass/);
});

test('universal public/engine/*.js modules run cleanly in a browser-like global scope (GitHub Pages mode)', () => {
  const engineDir = path.resolve(__dirname, '../public/engine');
  const sandbox = { globalThis: {} };
  sandbox.window = sandbox.globalThis;
  vm.createContext(sandbox);

  for (const file of ['piiSanitizer.js', 'catalog.js', 'localAnalyzer.js', 'exporter.js']) {
    const code = fs.readFileSync(path.join(engineDir, file), 'utf8');
    vm.runInContext(code, sandbox);
  }

  const gjsps = sandbox.globalThis.GJSPS;
  assert.equal(typeof gjsps.sanitizeCvText, 'function');
  assert.equal(typeof gjsps.renderStagePrompt, 'function');
  assert.equal(typeof gjsps.runLocalStageAnalysis, 'function');
  assert.equal(typeof gjsps.exportSessionMarkdown, 'function');

  const scrubbed = gjsps.sanitizeCvText('Contact: dev@example.com\n- Built REST APIs');
  assert.equal(scrubbed.stats.emails, 1);
  const analysis = gjsps.runLocalStageAnalysis(1, { targetRole: 'Engineer', cvText: scrubbed.sanitizedText });
  assert.match(analysis.markdown, /Screening Verdict/);
  const md = gjsps.exportSessionMarkdown({
    id: 'pages-demo',
    targetRole: 'Engineer',
    germanLevel: 'B1',
    completedStages: [1],
    updatedAt: '2026-12-27T00:00:00Z',
    cvText: scrubbed.sanitizedText,
    runs: [],
  });
  assert.match(md, /Germany Jobs Self Prompt Structure/);
});

test('Stage 2 handles 3 realistic German job ads with boilerplate headers, skills, languages, and verbatim prompt assembly', () => {
  const { extractJobTitleFromAd, extractJobSkills } = require('../src/services/localAnalyzer');

  const ad1 = [
    'About the job',
    'Posted 2 days ago',
    'Alpha Robotics GmbH',
    'Konstruktionsingenieur Maschinenbau (m/w/d) — Stuttgart',
    'Requirements: SolidWorks, Siemens NX, FEM, GD&T, FMEA, DIN standards.',
    'Benefits: flexible hours, salary bonus, vacation days, modern office, company culture.',
    'Languages: German B2 and English fluent required.',
  ].join('\n');

  const ad2 = [
    'Job Description',
    'Beta Automotive AG',
    'Entwicklungsingenieur Mechanik (m/w/d) — München',
    'We seek strong experience in CATIA, SolidWorks, ANSYS, DFMEA, ISO 9001, and GD&T.',
    'Apply now for full-time permanent contract with hybrid homeoffice.',
  ].join('\n');

  const ad3 = [
    'Skip to main content',
    'CAD Design Engineer (m/f/d)',
    'Core stack: SolidWorks, Creo, Teamcenter PLM, FMEA, tolerance analysis.',
    'Benefits: Deutschlandticket, JobRad, pension, training.',
  ].join('\n');

  assert.equal(extractJobTitleFromAd(ad1), 'Konstruktionsingenieur Maschinenbau (m/w/d) — Stuttgart');
  assert.equal(extractJobTitleFromAd(ad2), 'Entwicklungsingenieur Mechanik (m/w/d) — München');
  assert.equal(extractJobTitleFromAd(ad3), 'CAD Design Engineer (m/f/d)');

  const skills = extractJobSkills([ad1, ad2, ad3]).map((s) => s.term);
  assert.ok(skills.includes('SolidWorks'));
  assert.ok(skills.includes('CATIA'));
  assert.ok(skills.includes('FMEA'));
  assert.ok(skills.includes('GD&T'));
  assert.equal(skills.includes('GD'), false);
  assert.ok(skills.includes('ISO 9001'));
  // Ensure boilerplate words never leak into skill output
  assert.equal(skills.some((s) => /^(benefits|flexible|salary|stuttgart|munich|company|hybrid)$/i.test(s)), false);

  const session = {
    targetRole: 'Mechanical Engineer',
    germanLevel: 'B1',
    cvText: 'Mechanical Engineer\nSkills: SolidWorks, AutoCAD, FMEA\nLanguages: English (C1), German (B1)',
    jobAds: [ad1, ad2, ad3],
  };

  // Full prompt must contain verbatim text from ALL 3 pasted job ads (+ CV when requested)
  const fullPrompt = renderStagePrompt(2, session, {
    compactAdsPreview: false,
    attachCvInStage2: true,
  }).promptText;
  assert.match(fullPrompt, /Alpha Robotics GmbH/);
  assert.match(fullPrompt, /Beta Automotive AG/);
  assert.match(fullPrompt, /Teamcenter PLM/);
  assert.match(fullPrompt, /--- ANONYMIZED CV ---/);

  // Non-contiguous ads (slot 1 + slot 3) should renumber cleanly without empty slot 2 placeholder
  const sparsePrompt = renderStagePrompt(
    2,
    { ...session, jobAds: [ad1, '', ad3] },
    { compactAdsPreview: false }
  ).promptText;
  assert.match(sparsePrompt, /Job Posting 1:/);
  assert.match(sparsePrompt, /Job Posting 2:/);
  assert.doesNotMatch(sparsePrompt, /\[Paste a second German job ad/);

  const diagnostic = runLocalStageAnalysis(2, session);
  assert.equal(diagnostic.structured.adsAnalyzed, 3);
  assert.match(diagnostic.markdown, /Konstruktionsingenieur Maschinenbau/);
  assert.match(diagnostic.markdown, /Entwicklungsingenieur Mechanik/);
  assert.match(diagnostic.markdown, /CAD Design Engineer/);
  assert.match(diagnostic.markdown, /German: B2/);
  assert.match(diagnostic.markdown, /SolidWorks \(3\/3 ads\)/);
  assert.doesNotMatch(diagnostic.markdown, /About the job|Alpha Robotics GmbH/);
});
