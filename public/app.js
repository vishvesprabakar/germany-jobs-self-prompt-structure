(() => {
  const SESSION_STORAGE_KEY = 'gjsps_session_id_v1';
  const BROWSER_STATE_KEY = 'gjsps_browser_session_v1';

  const DEFAULT_SITE_META = {
    siteName: 'Germany Jobs Self Prompt Structure',
    ownerName: 'Vishves Prabakar',
    officialSiteUrl: 'https://github.com/vishvesprabakar',
    registrationAddress:
      'Operator Imprint: Independent Open-Source Release (Set OWNER_REGISTRATION_ADDRESS in .env for server hosting)',
    whatsappConfigured: false,
    whatsappDisplay: 'Not configured',
    whatsappUrl: null,
    copyrightPolicy: {
      holder: 'Vishves Prabakar',
      year: '2026',
      license: 'MIT License',
      statement:
        'All UI architecture, custom SVG branding, prompt templates, and backend/browser engine code in Germany Jobs Self Prompt Structure are independently authored original works.',
    },
  };

  const SAMPLE_PROFILE = {
    targetRole: 'Backend Software Engineer',
    germanLevel: 'B1',
    cvText: [
      'Aarav Mehta',
      'Email: aarav.mehta@example.com | Phone: +49 176 5550192',
      'Address: Musterstraße 14, 10115 Berlin | Date of Birth: 14/05/1996',
      '',
      'EXPERIENCE',
      'Backend Developer — FinFlow Systems (03/2022 – Present)',
      '- Responsible for maintaining Node.js microservices and PostgreSQL billing APIs',
      '- Worked on CI/CD pipelines with Docker and GitHub Actions',
      '- Helped with customer support escalations and database query tuning',
      '',
      'Junior Software Engineer — CloudCart Labs (06/2019 – 02/2022)',
      '- Built REST endpoints for order management and warehouse sync',
      '- Automated nightly ETL validation scripts reducing manual checks',
      '',
      'EDUCATION',
      'B.Sc. Computer Science — Technical University (09/2015 – 05/2019)',
      '',
      'SKILLS & LANGUAGES',
      'Skills: Node.js, TypeScript, PostgreSQL, Docker, Redis, REST APIs',
      'Languages: English (C1), German (B1)',
      'Availability: 1 month notice | EU Blue Card eligible',
    ].join('\n'),
    jobAds: [
      'Backend Software Engineer (m/w/d) — Berlin\nWe seek a Backend Developer proficient in Node.js, TypeScript, PostgreSQL, Docker, Kubernetes, and automated testing (Jest/Vitest) to scale our SaaS APIs. German B1+ and fluent English required.',
      'Softwareentwickler Backend (m/w/d) — Munich\nBuild resilient distributed services with Node.js or Go, Kafka, Terraform, CI/CD observability (Prometheus/Grafana), and clean REST/GraphQL architecture.',
      '',
    ],
  };

  const state = {
    mode: 'server',
    sessionId: localStorage.getItem(SESSION_STORAGE_KEY) || null,
    session: null,
    prompts: {},
    siteMeta: DEFAULT_SITE_META,
    saveTimer: null,
  };

  const els = {
    backendStatusText: document.getElementById('backend-status-text'),
    siteBrandTitle: document.getElementById('site-brand-title'),
    footerSiteName: document.getElementById('footer-site-name'),
    footerOfficialSite: document.getElementById('footer-official-site'),
    footerWhatsappLink: document.getElementById('footer-whatsapp-link'),
    footerCopyrightLine: document.getElementById('footer-copyright-line'),
    footerRegistrationAddress: document.getElementById('footer-registration-address'),
    policyModal: document.getElementById('policy-modal'),
    policyModalTitle: document.getElementById('policy-modal-title'),
    policyModalBody: document.getElementById('policy-modal-body'),
    policyModalClose: document.getElementById('policy-modal-close'),
    saveIndicator: document.getElementById('save-indicator'),
    roleInput: document.getElementById('input-role'),
    germanSelect: document.getElementById('select-german'),
    cvInput: document.getElementById('input-cv'),
    sanitizeBtn: document.getElementById('btn-sanitize-cv'),
    piiSummary: document.getElementById('pii-summary'),
    piiWarnings: document.getElementById('pii-warnings'),
    adInputs: Array.from(document.querySelectorAll('.ad-input')),
    stickyWrap: document.querySelector('.sticky-nav-wrap'),
    navPills: Array.from(document.querySelectorAll('[data-stage-link]')),
    stageCards: Array.from(document.querySelectorAll('.stage-card')),
    stage3Coach: document.getElementById('stage3-coach'),
    stage3QuestionsList: document.getElementById('stage3-questions-list'),
    stage3Turn2Btn: document.getElementById('btn-run-stage3-turn2'),
    exportBtn: document.getElementById('btn-export-md'),
    resetBtn: document.getElementById('btn-reset-session'),
    loadSampleBtn: document.getElementById('btn-load-sample'),
  };

  function getSharedEngine() {
    return window.GJSPS || {};
  }

  function buildLocalPromptMap(session) {
    const engine = getSharedEngine();
    const map = {};
    if (!engine.listStageMeta || !engine.renderStagePrompt) return map;
    for (const stage of engine.listStageMeta()) {
      const full = engine.renderStagePrompt(stage.id, session, {
        includeCvInline: true,
        compactAdsPreview: false,
      });
      const preview = engine.renderStagePrompt(stage.id, session, {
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

  function createFreshBrowserSession() {
    const now = new Date().toISOString();
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `local-${Date.now()}`;
    return {
      id,
      targetRole: '',
      germanLevel: 'B1',
      experienceYears: '',
      cvText: '',
      redactionReport: {},
      jobAds: ['', '', ''],
      stage3Answers: {},
      completedStages: [],
      runs: [],
      createdAt: now,
      updatedAt: now,
    };
  }

  function loadBrowserSession() {
    try {
      const raw = localStorage.getItem(BROWSER_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.id) return parsed;
      }
    } catch {
      // Ignore corrupt browser storage and start fresh
    }
    const fresh = createFreshBrowserSession();
    saveBrowserSession(fresh);
    return fresh;
  }

  function saveBrowserSession(session) {
    session.updatedAt = new Date().toISOString();
    localStorage.setItem(BROWSER_STATE_KEY, JSON.stringify(session));
    return {
      session,
      prompts: buildLocalPromptMap(session),
    };
  }

  async function apiFetch(path, options = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  async function init() {
    bindEvents();
    initScrollSpy();
    await checkHealth();
    await loadSiteMeta();
    await ensureSession();
    scrollToCurrentHash();
  }

  function scrollToCurrentHash() {
    const hash = window.location.hash;
    if (!hash || !/^#prompt-[1-4]$/.test(hash)) return;
    const target = document.querySelector(hash);
    if (!target) return;
    requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: 'auto', block: 'start' });
      updateActiveStagePill();
    });
  }

  function applySiteMeta(meta) {
    state.siteMeta = meta;
    if (els.siteBrandTitle && meta.siteName) {
      els.siteBrandTitle.textContent = meta.siteName;
    }
    if (els.footerSiteName && meta.siteName) {
      els.footerSiteName.textContent = meta.siteName;
    }
    if (els.footerOfficialSite && meta.officialSiteUrl) {
      els.footerOfficialSite.href = meta.officialSiteUrl;
      els.footerOfficialSite.textContent = `Official Owner Site (${meta.ownerName}) \u2197`;
    }
    if (els.footerRegistrationAddress && meta.registrationAddress) {
      els.footerRegistrationAddress.textContent = meta.registrationAddress;
    }
    if (els.footerCopyrightLine && meta.copyrightPolicy) {
      const cp = meta.copyrightPolicy;
      els.footerCopyrightLine.textContent = `\u00a9 ${cp.year} ${meta.siteName} \u00b7 ${cp.holder} \u00b7 ${cp.license}`;
    }
    if (els.footerWhatsappLink) {
      if (meta.whatsappConfigured && meta.whatsappUrl) {
        els.footerWhatsappLink.href = meta.whatsappUrl;
        els.footerWhatsappLink.target = '_blank';
        els.footerWhatsappLink.rel = 'noopener noreferrer';
        els.footerWhatsappLink.removeAttribute('data-open-policy');
        els.footerWhatsappLink.textContent = `WhatsApp (${meta.whatsappDisplay}) \u2197`;
      } else {
        els.footerWhatsappLink.href = '#whatsapp-config';
        els.footerWhatsappLink.removeAttribute('target');
        els.footerWhatsappLink.dataset.openPolicy = 'contact';
        els.footerWhatsappLink.textContent = 'WhatsApp Contact (Configure)';
      }
    }
  }

  async function loadSiteMeta() {
    if (state.mode === 'browser') {
      applySiteMeta(DEFAULT_SITE_META);
      return;
    }
    try {
      const meta = await apiFetch('api/site-meta');
      applySiteMeta(meta);
    } catch {
      applySiteMeta(DEFAULT_SITE_META);
    }
  }

  function openPolicyModal(kind) {
    if (!els.policyModal) return;
    const meta = state.siteMeta || DEFAULT_SITE_META;
    const siteName = meta.siteName || 'Germany Jobs Self Prompt Structure';
    const ownerName = meta.ownerName || 'Vishves Prabakar';
    const cp = meta.copyrightPolicy || DEFAULT_SITE_META.copyrightPolicy;

    let title = 'Copyright Policy';
    const paragraphs = [];

    if (kind === 'copyright') {
      title = 'Copyright & Original Authorship Policy';
      paragraphs.push(
        `Copyright \u00a9 ${cp.year || '2026'} ${cp.holder || ownerName}. Released under the ${cp.license || 'MIT License'}.`,
        cp.statement ||
          `All UI code, original SVG branding, 4-stage prompt templates, and backend logic in ${siteName} are independently written works.`,
        `No third-party consultancy names, logos, proprietary copy, registration IDs, or phone numbers are included. Reuse and modification are permitted under the terms of the MIT License.`
      );
    } else if (kind === 'privacy') {
      title = 'Privacy & PII Redaction Policy';
      paragraphs.push(
        `${siteName} runs a privacy-first PII redactor before saving CV text: email addresses, phone numbers, street/PLZ addresses, dates of birth, and ID numbers are automatically stripped.`,
        `This application runs without third-party advertising cookies or analytics scripts. Session state is stored in your local browser storage (on GitHub Pages) or your local Node.js/SQLite server.`,
        `If you run the Node.js server with GEMINI_API_KEY configured, prompts are sent directly from your server to the Google Gemini API; otherwise, all 4 stages execute locally via the built-in heuristic engine.`
      );
    } else if (kind === 'terms') {
      title = 'Terms of Use';
      paragraphs.push(
        `${siteName} is an educational and self-guided CV structuring workbench. It provides diagnostic heuristics and prompt templates tailored to German job-market norms.`,
        `It does not provide legal, immigration, or recruitment guarantees. You remain solely responsible for verifying that every date, skill, certification, and CEFR language rating on your final CV is truthful.`
      );
    } else if (kind === 'contact') {
      title = 'Owner Contact & WhatsApp Configuration';
      paragraphs.push(
        `Operator: ${ownerName}`,
        `Official Owner Site: ${meta.officialSiteUrl || 'https://github.com/vishvesprabakar'}`,
        `Registration Imprint: ${meta.registrationAddress || DEFAULT_SITE_META.registrationAddress}`,
        meta.whatsappConfigured
          ? `WhatsApp Contact: ${meta.whatsappDisplay}`
          : `To activate your own direct WhatsApp link in the footer, set OWNER_WHATSAPP_NUMBER (country code + digits, e.g. 491700000000) in your server .env file and run the Node backend.`
      );
    }

    els.policyModalTitle.textContent = title;
    els.policyModalBody.innerHTML = '';
    paragraphs.forEach((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      els.policyModalBody.appendChild(p);
    });

    if (typeof els.policyModal.showModal === 'function') {
      els.policyModal.showModal();
    } else {
      els.policyModal.setAttribute('open', 'open');
    }
  }

  async function checkHealth() {
    try {
      const health = await apiFetch('api/health');
      if (health && health.ok) {
        state.mode = 'server';
        const engineLabel = health.aiConfigured
          ? `SQLite + Gemini (${health.model})`
          : 'SQLite + Built-in Engine';
        els.backendStatusText.textContent = engineLabel;
        els.saveIndicator.textContent = 'Synced with SQLite';
        return;
      }
    } catch {
      // Fall through to browser-native static mode (e.g. GitHub Pages)
    }
    state.mode = 'browser';
    els.backendStatusText.textContent = 'Browser Engine (Static)';
    els.saveIndicator.textContent = 'Saved in browser';
  }

  async function ensureSession() {
    if (state.mode === 'browser') {
      const session = loadBrowserSession();
      state.sessionId = session.id;
      applyServerPayload(saveBrowserSession(session));
      return;
    }

    if (state.sessionId) {
      try {
        const data = await apiFetch(`api/sessions/${encodeURIComponent(state.sessionId)}`);
        applyServerPayload(data);
        return;
      } catch {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        state.sessionId = null;
      }
    }

    const created = await apiFetch('api/sessions', {
      method: 'POST',
      body: JSON.stringify({ germanLevel: 'B1' }),
    });
    state.sessionId = created.session.id;
    localStorage.setItem(SESSION_STORAGE_KEY, state.sessionId);
    applyServerPayload(created);
  }

  function applyServerPayload(payload) {
    state.session = payload.session;
    state.prompts = payload.prompts || {};

    els.roleInput.value = state.session.targetRole || '';
    els.germanSelect.value = state.session.germanLevel || 'B1';
    els.cvInput.value = state.session.cvText || '';

    const ads = Array.isArray(state.session.jobAds) ? state.session.jobAds : ['', '', ''];
    els.adInputs.forEach((input, idx) => {
      input.value = ads[idx] || '';
    });

    renderPiiStatus(state.session.redactionReport);
    renderPromptPreviews();
    renderCompletionChecks();
    renderSavedStageRuns();
  }

  function renderPromptPreviews() {
    for (let id = 1; id <= 4; id += 1) {
      const pre = document.getElementById(`prompt-preview-${id}`);
      const item = state.prompts[id];
      if (pre && item) {
        pre.textContent = item.previewText || item.promptText || '';
      }
    }
  }

  function renderPiiStatus(report) {
    const cvLen = (state.session?.cvText || '').trim().length;
    if (!cvLen) {
      els.piiSummary.textContent = 'No CV saved yet';
      els.piiWarnings.hidden = true;
      return;
    }

    const stats = report?.stats || {};
    const total = stats.totalRedacted || 0;
    els.piiSummary.textContent =
      total > 0
        ? `Saved (${cvLen} chars) • ${total} PII item(s) auto-redacted`
        : `Saved (${cvLen} chars) • Clean (0 PII detected)`;

    const warnings = Array.isArray(report?.warnings) ? report.warnings : [];
    if (warnings.length > 0) {
      els.piiWarnings.hidden = false;
      els.piiWarnings.innerHTML = '';
      const title = document.createElement('strong');
      title.textContent = 'German CV Format Advisories:';
      const ul = document.createElement('ul');
      warnings.forEach((w) => {
        const li = document.createElement('li');
        li.textContent = w.message;
        ul.appendChild(li);
      });
      els.piiWarnings.appendChild(title);
      els.piiWarnings.appendChild(ul);
    } else {
      els.piiWarnings.hidden = true;
    }
  }

  function renderCompletionChecks() {
    const completed = new Set(state.session?.completedStages || []);
    els.navPills.forEach((pill) => {
      const stageId = Number(pill.dataset.stageLink);
      pill.classList.toggle('is-done', completed.has(stageId));
    });
  }

  function renderSavedStageRuns() {
    const runs = Array.isArray(state.session?.runs) ? state.session.runs : [];
    for (let stageId = 1; stageId <= 4; stageId += 1) {
      const latest = runs.find((r) => r.stageId === stageId);
      const container = document.getElementById(`stage-result-${stageId}`);
      if (!container) continue;
      if (latest) {
        displayStageOutput(stageId, latest);
      } else {
        container.hidden = true;
        container.innerHTML = '';
      }
    }

    const latestStage3Turn1 = runs.find((r) => r.stageId === 3 && r.turn === 1);
    if (
      latestStage3Turn1 &&
      Array.isArray(latestStage3Turn1.structured?.items) &&
      latestStage3Turn1.structured.items.length > 0
    ) {
      renderStage3Coach(latestStage3Turn1.structured.items);
    } else {
      els.stage3Coach.hidden = true;
    }
  }

  function displayStageOutput(stageId, run) {
    const container = document.getElementById(`stage-result-${stageId}`);
    if (!container) return;
    container.hidden = false;
    container.innerHTML = '';

    const meta = document.createElement('div');
    meta.className = 'result-meta';

    const badge = document.createElement('span');
    badge.className = 'engine-badge';
    badge.textContent = `${run.engine} • Turn ${run.turn || 1}`;

    const stamp = document.createElement('span');
    stamp.textContent = new Date(run.createdAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    meta.appendChild(badge);
    meta.appendChild(stamp);

    const body = document.createElement('div');
    body.className = 'result-body';
    body.innerHTML = renderSafeMarkdown(run.responseMarkdown || '');

    container.appendChild(meta);
    container.appendChild(body);
  }

  function renderStage3Coach(items) {
    els.stage3Coach.hidden = false;
    els.stage3QuestionsList.innerHTML = '';
    const existingAnswers = state.session?.stage3Answers || {};

    items.forEach((item) => {
      const box = document.createElement('div');
      box.className = 'coach-item';

      const label = document.createElement('div');
      label.className = 'coach-bullet-label';
      const tag = document.createElement('span');
      tag.className = 'coach-tag';
      tag.textContent = item.classification || 'Duty';
      label.appendChild(tag);
      label.appendChild(document.createTextNode(`${item.index}. ${item.original}`));
      box.appendChild(label);

      if (Array.isArray(item.questions) && item.questions.length > 0) {
        const ul = document.createElement('ul');
        ul.className = 'coach-q-list';
        item.questions.forEach((q) => {
          const li = document.createElement('li');
          li.textContent = q;
          ul.appendChild(li);
        });
        box.appendChild(ul);
      }

      const input = document.createElement('input');
      input.type = 'text';
      input.dataset.answerKey = item.id;
      input.placeholder = 'Enter real metric or honest estimate (e.g. approx. 120 req/sec, 4 services)...';
      input.value = existingAnswers[item.id] || item.answer || '';
      box.appendChild(input);

      els.stage3QuestionsList.appendChild(box);
    });
  }

  function scheduleSessionPatch(delay = 350) {
    els.saveIndicator.textContent = 'Saving...';
    if (state.saveTimer) clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(async () => {
      try {
        await patchSessionFromInputs(false);
      } catch {
        els.saveIndicator.textContent = 'Save retry needed';
      }
    }, delay);
  }

  async function patchSessionFromInputs(sanitizeCv = false) {
    if (!state.sessionId) return;
    const jobAds = els.adInputs.map((el) => el.value);

    if (state.mode === 'browser') {
      const session = state.session || loadBrowserSession();
      session.targetRole = els.roleInput.value.trim();
      session.germanLevel = els.germanSelect.value;
      session.jobAds = jobAds;

      if (sanitizeCv) {
        const incoming = els.cvInput.value;
        if (incoming.trim() !== (session.cvText || '').trim() || !session.redactionReport?.stats) {
          const engine = getSharedEngine();
          const scrubbed = engine.sanitizeCvText(incoming);
          session.cvText = scrubbed.sanitizedText;
          session.redactionReport = { stats: scrubbed.stats, warnings: scrubbed.warnings };
        }
        els.cvInput.value = session.cvText || '';
        renderPiiStatus(session.redactionReport);
      }

      const payload = saveBrowserSession(session);
      state.session = payload.session;
      state.prompts = payload.prompts;
      renderPromptPreviews();
      els.saveIndicator.textContent = 'Saved in browser';
      return;
    }

    const payload = {
      targetRole: els.roleInput.value,
      germanLevel: els.germanSelect.value,
      jobAds,
    };

    if (sanitizeCv) {
      payload.cvText = els.cvInput.value;
      payload.autoSanitize = true;
    }

    const updated = await apiFetch(`api/sessions/${encodeURIComponent(state.sessionId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });

    state.session = updated.session;
    state.prompts = updated.prompts || {};
    if (sanitizeCv) {
      els.cvInput.value = updated.session.cvText || '';
      renderPiiStatus(updated.session.redactionReport);
    }
    renderPromptPreviews();
    els.saveIndicator.textContent = 'Synced with SQLite';
  }

  async function runStage(stageId, turn = 1) {
    const btn =
      turn === 2
        ? els.stage3Turn2Btn
        : document.querySelector(`[data-run-stage="${stageId}"]`);
    const origText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = state.mode === 'browser' ? 'Running analysis...' : 'Running backend...';
    }

    try {
      await patchSessionFromInputs(true);
      const answers = {};
      if (stageId === 3 && turn === 2) {
        els.stage3QuestionsList.querySelectorAll('input[data-answer-key]').forEach((inp) => {
          answers[inp.dataset.answerKey] = inp.value;
        });
      }

      if (state.mode === 'browser') {
        const engine = getSharedEngine();
        const session = state.session || loadBrowserSession();
        if (Object.keys(answers).length > 0) {
          session.stage3Answers = { ...(session.stage3Answers || {}), ...answers };
        }
        const rendered = engine.renderStagePrompt(stageId, session, {
          includeCvInline: true,
          attachCvInStage2: true,
          attachCvInStage3: true,
          attachCvInStage4: true,
          answers: turn === 2 ? session.stage3Answers : {},
        });
        const analysis = engine.runLocalStageAnalysis(stageId, session, {
          turn,
          answers: session.stage3Answers,
        });
        const run = {
          id: Date.now(),
          sessionId: session.id,
          stageId,
          turn,
          engine: 'browser-heuristic',
          renderedPrompt: rendered.promptText,
          responseMarkdown: analysis.markdown,
          structured: analysis.structured,
          createdAt: new Date().toISOString(),
        };
        session.runs = [run, ...(session.runs || [])].slice(0, 40);
        const completedSet = new Set(session.completedStages || []);
        completedSet.add(stageId);
        session.completedStages = Array.from(completedSet).sort((a, b) => a - b);

        applyServerPayload(saveBrowserSession(session));
      } else {
        const data = await apiFetch(`api/stages/${stageId}/run`, {
          method: 'POST',
          body: JSON.stringify({
            sessionId: state.sessionId,
            turn,
            answers,
            mode: 'auto',
          }),
        });
        applyServerPayload(data);
      }

      const resultEl = document.getElementById(`stage-result-${stageId}`);
      if (resultEl) {
        resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch (err) {
      alert(`Run error: ${err.message}`);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
    }
  }

  function bindEvents() {
    els.roleInput.addEventListener('input', () => scheduleSessionPatch(250));
    els.germanSelect.addEventListener('change', () => scheduleSessionPatch(100));
    els.adInputs.forEach((input) => {
      input.addEventListener('input', () => scheduleSessionPatch(300));
    });

    els.sanitizeBtn.addEventListener('click', async () => {
      els.sanitizeBtn.disabled = true;
      try {
        await patchSessionFromInputs(true);
      } finally {
        els.sanitizeBtn.disabled = false;
      }
    });

    document.addEventListener('focusin', (e) => {
      if (e.target && e.target.tagName === 'TEXTAREA' && els.stickyWrap) {
        els.stickyWrap.classList.add('is-typing');
      }
    });
    document.addEventListener('focusout', () => {
      if (els.stickyWrap) {
        els.stickyWrap.classList.remove('is-typing');
      }
    });

    document.querySelectorAll('[data-toggle-expand]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.toggleExpand;
        const box = document.querySelector(`[data-prompt-box="${id}"]`);
        if (!box) return;
        const collapsed = box.classList.toggle('is-collapsed');
        btn.textContent = collapsed ? 'Show full prompt \u2193' : 'Show less \u2191';
      });
    });

    document.querySelectorAll('[data-copy-stage]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const stageId = Number(btn.dataset.copyStage);
        await patchSessionFromInputs(false);
        const promptText = state.prompts[stageId]?.promptText || '';
        try {
          await navigator.clipboard.writeText(promptText);
        } catch {
          const ta = document.createElement('textarea');
          ta.value = promptText;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }

        const prev = btn.textContent;
        btn.textContent = 'Copied \u2713';
        btn.classList.add('is-copied');
        setTimeout(() => {
          btn.textContent = prev;
          btn.classList.remove('is-copied');
        }, 1800);

        if (state.mode === 'browser' && state.session) {
          const completedSet = new Set(state.session.completedStages || []);
          completedSet.add(stageId);
          state.session.completedStages = Array.from(completedSet).sort((a, b) => a - b);
          saveBrowserSession(state.session);
          renderCompletionChecks();
        } else if (state.sessionId) {
          const data = await apiFetch(
            `api/sessions/${encodeURIComponent(state.sessionId)}/stages/${stageId}/complete`,
            { method: 'POST', body: JSON.stringify({ completed: true }) }
          );
          state.session = data.session;
          renderCompletionChecks();
        }
      });
    });

    document.querySelectorAll('[data-run-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stageId = Number(btn.dataset.runStage);
        runStage(stageId, 1);
      });
    });

    els.stage3Turn2Btn.addEventListener('click', () => runStage(3, 2));

    els.exportBtn.addEventListener('click', () => {
      if (!state.sessionId) return;
      if (state.mode === 'browser' && state.session) {
        const engine = getSharedEngine();
        const markdown = engine.exportSessionMarkdown(state.session);
        const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `germany-jobs-session-${String(state.session.id).slice(0, 8)}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return;
      }
      window.location.href = `api/sessions/${encodeURIComponent(state.sessionId)}/export?format=md`;
    });

    els.resetBtn.addEventListener('click', async () => {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(BROWSER_STATE_KEY);
      state.sessionId = null;
      await ensureSession();
    });

    els.loadSampleBtn.addEventListener('click', async () => {
      els.roleInput.value = SAMPLE_PROFILE.targetRole;
      els.germanSelect.value = SAMPLE_PROFILE.germanLevel;
      els.cvInput.value = SAMPLE_PROFILE.cvText;
      els.adInputs.forEach((input, idx) => {
        input.value = SAMPLE_PROFILE.jobAds[idx] || '';
      });
      await patchSessionFromInputs(true);
    });

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-open-policy]');
      if (!trigger) return;
      e.preventDefault();
      openPolicyModal(trigger.dataset.openPolicy);
    });

    els.navPills.forEach((pill) => {
      pill.addEventListener('click', (e) => {
        const href = pill.getAttribute('href');
        const target = href ? document.querySelector(href) : null;
        if (!target) return;
        e.preventDefault();
        if (window.location.hash !== href) {
          history.pushState(null, '', href);
        }
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveStage(Number(pill.dataset.stageLink));
      });
    });

    if (els.policyModalClose && els.policyModal) {
      els.policyModalClose.addEventListener('click', () => els.policyModal.close());
      els.policyModal.addEventListener('click', (e) => {
        if (e.target === els.policyModal) els.policyModal.close();
      });
    }
  }

  function setActiveStage(activeStage) {
    els.navPills.forEach((pill) => {
      pill.classList.toggle('is-active', Number(pill.dataset.stageLink) === activeStage);
    });
  }

  function updateActiveStagePill() {
    const anchorY = 175;
    let activeStage = 1;
    for (const card of els.stageCards) {
      const rect = card.getBoundingClientRect();
      if (rect.top <= anchorY && rect.bottom > anchorY) {
        activeStage = Number(card.dataset.stage);
        break;
      }
      if (rect.top <= anchorY) {
        activeStage = Number(card.dataset.stage);
      }
    }
    setActiveStage(activeStage);
  }

  function initScrollSpy() {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        updateActiveStagePill();
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    updateActiveStagePill();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInline(escaped) {
    return escaped
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  function renderSafeMarkdown(md) {
    const lines = String(md || '').split(/\r?\n/);
    const html = [];
    let inUl = false;
    let inOl = false;
    let tableRows = [];

    const flushLists = () => {
      if (inUl) {
        html.push('</ul>');
        inUl = false;
      }
      if (inOl) {
        html.push('</ol>');
        inOl = false;
      }
    };

    const flushTable = () => {
      if (tableRows.length === 0) return;
      const [header, ...rest] = tableRows;
      const bodyRows = rest.filter((row) => !row.every((c) => /^[-:\s]+$/.test(c)));
      html.push('<div class="md-table-wrap"><table class="md-table"><thead><tr>');
      header.forEach((cell) => html.push(`<th>${formatInline(escapeHtml(cell))}</th>`));
      html.push('</tr></thead><tbody>');
      bodyRows.forEach((row) => {
        html.push('<tr>');
        row.forEach((cell) => html.push(`<td>${formatInline(escapeHtml(cell))}</td>`));
        html.push('</tr>');
      });
      html.push('</tbody></table></div>');
      tableRows = [];
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();

      if (line.startsWith('|') && line.endsWith('|')) {
        flushLists();
        const cells = line
          .slice(1, -1)
          .split('|')
          .map((c) => c.trim());
        tableRows.push(cells);
        continue;
      }
      flushTable();

      if (!line) {
        flushLists();
        continue;
      }

      if (line.startsWith('### ')) {
        flushLists();
        html.push(`<h3>${formatInline(escapeHtml(line.slice(4)))}</h3>`);
      } else if (line.startsWith('> ')) {
        flushLists();
        html.push(`<blockquote>${formatInline(escapeHtml(line.slice(2)))}</blockquote>`);
      } else if (/^[-*]\s+/.test(line)) {
        if (inOl) {
          html.push('</ol>');
          inOl = false;
        }
        if (!inUl) {
          html.push('<ul>');
          inUl = true;
        }
        html.push(`<li>${formatInline(escapeHtml(line.replace(/^[-*]\s+/, '')))}</li>`);
      } else if (/^\d+\.\s+/.test(line)) {
        if (inUl) {
          html.push('</ul>');
          inUl = false;
        }
        if (!inOl) {
          html.push('<ol>');
          inOl = true;
        }
        html.push(`<li>${formatInline(escapeHtml(line.replace(/^\d+\.\s+/, '')))}</li>`);
      } else {
        flushLists();
        html.push(`<p>${formatInline(escapeHtml(line))}</p>`);
      }
    }

    flushLists();
    flushTable();
    return html.join('');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
