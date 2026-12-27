(() => {
  const SESSION_STORAGE_KEY = 'gjsps_session_id_v1';
  const BROWSER_STATE_KEY = 'gjsps_browser_session_v1';

  const DEFAULT_SITE_META = {
    siteName: 'Germany Jobs Self Prompt Structure',
    openSource: true,
    freeToUse: true,
    copyrightPolicy: {
      holder: 'Germany Jobs Self Prompt Structure Contributors',
      year: '2026',
      license: 'MIT License',
      statement:
        'Germany Jobs Self Prompt Structure is a free, open-source community project. All UI architecture, custom SVG branding, prompt templates, and diagnostic engine code are independently authored works released under the MIT License without third-party trademarks or personal branding.',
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
    mode: 'browser',
    activeStage: 1,
    sessionId: localStorage.getItem(SESSION_STORAGE_KEY) || null,
    session: null,
    prompts: {},
    siteMeta: DEFAULT_SITE_META,
    saveTimer: null,
  };

  const els = {
    srAnnouncer: document.getElementById('sr-announcer'),
    backendStatusText: document.getElementById('backend-status-text'),
    siteBrandTitle: document.getElementById('site-brand-title'),
    footerSiteName: document.getElementById('footer-site-name'),
    footerCopyrightLine: document.getElementById('footer-copyright-line'),
    progressSummary: document.getElementById('progress-summary'),
    globalFeedback: document.getElementById('global-feedback'),
    setupToggleBtn: document.getElementById('btn-toggle-setup'),
    setupBody: document.getElementById('setup-body'),
    setupSummaryLine: document.getElementById('setup-summary-line'),
    saveIndicator: document.getElementById('save-indicator'),
    roleInput: document.getElementById('input-role'),
    germanSelect: document.getElementById('select-german'),
    cvInput: document.getElementById('input-cv'),
    sanitizeBtn: document.getElementById('btn-sanitize-cv'),
    cvFeedback: document.getElementById('cv-feedback'),
    piiSummary: document.getElementById('pii-summary'),
    piiWarnings: document.getElementById('pii-warnings'),
    adInputs: Array.from(document.querySelectorAll('.ad-input')),
    adStatuses: [
      document.getElementById('ad-status-1'),
      document.getElementById('ad-status-2'),
      document.getElementById('ad-status-3'),
    ],
    promptLabel2: document.getElementById('prompt-label-2'),
    optAttachCv2: document.getElementById('opt-attach-cv-2'),
    optAttachCv3: document.getElementById('opt-attach-cv-3'),
    optAttachCv4: document.getElementById('opt-attach-cv-4'),
    optFullAdsPreview: document.getElementById('opt-full-ads-preview'),
    stageTabs: Array.from(document.querySelectorAll('[data-stage-tab]')),
    stagePanels: Array.from(document.querySelectorAll('.stage-panel')),
    stage3Coach: document.getElementById('stage3-coach'),
    stage3QuestionsList: document.getElementById('stage3-questions-list'),
    stage3Turn2Btn: document.getElementById('btn-run-stage3-turn2'),
    exportBtn: document.getElementById('btn-export-md'),
    exportStage4Btn: document.getElementById('btn-export-from-stage4'),
    resetBtn: document.getElementById('btn-reset-session'),
    loadSampleBtn: document.getElementById('btn-load-sample'),
    policyModal: document.getElementById('policy-modal'),
    policyModalTitle: document.getElementById('policy-modal-title'),
    policyModalBody: document.getElementById('policy-modal-body'),
    policyModalClose: document.getElementById('policy-modal-close'),
    resetModal: document.getElementById('reset-modal'),
    resetModalClose: document.getElementById('reset-modal-close'),
    cancelResetBtn: document.getElementById('btn-cancel-reset'),
    confirmResetBtn: document.getElementById('btn-confirm-reset'),
  };

  function announce(msg) {
    if (els.srAnnouncer) {
      els.srAnnouncer.textContent = msg;
    }
  }

  function showGlobalFeedback(msg) {
    if (!els.globalFeedback) return;
    els.globalFeedback.textContent = msg;
    els.globalFeedback.hidden = false;
    announce(msg);
    setTimeout(() => {
      if (els.globalFeedback.textContent === msg) {
        els.globalFeedback.hidden = true;
      }
    }, 4500);
  }

  function showStageFeedback(stageId, msg, isWarning = false) {
    const box = document.getElementById(`stage-feedback-${stageId}`);
    if (!box) return;
    box.textContent = msg;
    box.classList.toggle('is-warning', isWarning);
    box.hidden = false;
    announce(msg);
    setTimeout(() => {
      if (box.textContent === msg) {
        box.hidden = true;
      }
    }, 4500);
  }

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
    applyHashStage(false);
    await checkHealth();
    await loadSiteMeta();
    await ensureSession();
    if (/^#prompt-[1-4]$/.test(window.location.hash)) {
      applyHashStage(true);
    }
  }

  function isStaticHostingEnvironment() {
    const { protocol, hostname } = window.location;
    return protocol === 'file:' || hostname.endsWith('.github.io');
  }

  async function checkHealth() {
    // Skip /api/health probe on static GitHub Pages or file:// to avoid spurious 404 console noise.
    if (isStaticHostingEnvironment()) {
      state.mode = 'browser';
      els.backendStatusText.textContent = 'Browser mode';
      els.saveIndicator.textContent = 'Saved in browser';
      return;
    }

    try {
      const health = await apiFetch('api/health');
      if (health && health.ok) {
        state.mode = 'server';
        els.backendStatusText.textContent = health.aiConfigured
          ? `SQLite + ${health.model}`
          : 'SQLite backend';
        els.saveIndicator.textContent = 'Saved in SQLite';
        return;
      }
    } catch {
      // Static-only server fallback
    }
    state.mode = 'browser';
    els.backendStatusText.textContent = 'Browser mode';
    els.saveIndicator.textContent = 'Saved in browser';
  }

  function applySiteMeta(meta) {
    state.siteMeta = meta;
    if (els.siteBrandTitle && meta.siteName) {
      els.siteBrandTitle.textContent = 'Germany Jobs';
    }
    if (els.footerSiteName && meta.siteName) {
      els.footerSiteName.textContent = meta.siteName;
    }
    if (els.footerCopyrightLine && meta.copyrightPolicy) {
      const cp = meta.copyrightPolicy;
      els.footerCopyrightLine.textContent = `\u00a9 ${cp.year} ${cp.holder} \u00b7 ${cp.license}`;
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

    updateSetupSummaryLine();
    renderPiiStatus(state.session.redactionReport);
    renderPromptPreviews();
    renderCompletionChecks();
    renderSavedStageRuns();
  }

  function updateSetupSummaryLine() {
    if (!els.setupSummaryLine || !state.session) return;
    const role = (state.session.targetRole || '').trim();
    const cvLen = (state.session.cvText || '').trim().length;
    const parts = [];
    parts.push(role ? `Role: ${role} (${state.session.germanLevel || 'B1'})` : 'No target role set');
    parts.push(cvLen ? `CV: ${cvLen} chars scrubbed` : 'No CV attached yet');
    els.setupSummaryLine.textContent = parts.join(' \u00b7 ');
  }

  function updateAdStatuses() {
    let attachedCount = 0;
    els.adInputs.forEach((input, idx) => {
      const val = input.value.trim();
      const statusEl = els.adStatuses[idx];
      if (!statusEl) return;
      if (val.length > 0) {
        attachedCount += 1;
        statusEl.textContent = `\u2713 Attached (${val.length} chars)`;
        statusEl.classList.add('is-attached');
      } else {
        statusEl.textContent = 'Empty';
        statusEl.classList.remove('is-attached');
      }
    });

    if (els.promptLabel2) {
      els.promptLabel2.textContent =
        attachedCount === 0
          ? 'Generated prompt (0 job ads attached)'
          : `Generated prompt (${attachedCount} job ad${attachedCount === 1 ? '' : 's'} attached \u2014 full text copied)`;
    }
  }

  function renderPromptPreviewsFromLiveInputs() {
    const engine = getSharedEngine();
    if (!engine.renderStagePrompt) return;
    const liveSnapshot = getLiveSessionSnapshot();
    const showFullAds = Boolean(els.optFullAdsPreview?.checked);

    for (let id = 1; id <= 4; id += 1) {
      const pre = document.getElementById(`prompt-preview-${id}`);
      const box = document.querySelector(`[data-prompt-box="${id}"]`);
      const toggleBtn = document.querySelector(`[data-toggle-expand="${id}"]`);
      if (!pre) continue;

      const options = {
        includeCvInline: true,
        compactAdsPreview: id === 2 ? !showFullAds : false,
        attachCvInStage2: Boolean(els.optAttachCv2?.checked),
        attachCvInStage3: Boolean(els.optAttachCv3?.checked),
        attachCvInStage4: Boolean(els.optAttachCv4?.checked),
      };

      const rendered = engine.renderStagePrompt(id, liveSnapshot, options);
      state.prompts[id] = state.prompts[id] || {};
      state.prompts[id].previewText = rendered.promptText;
      state.prompts[id].promptText = engine.renderStagePrompt(id, liveSnapshot, {
        ...options,
        compactAdsPreview: false,
      }).promptText;

      pre.textContent = rendered.promptText;
      if (box && toggleBtn) {
        box.classList.remove('is-collapsed');
        const needsCollapse = pre.scrollHeight > 260;
        if (needsCollapse) {
          const keepOpen = box.dataset.userExpanded === 'true';
          box.classList.toggle('is-collapsed', !keepOpen);
          toggleBtn.hidden = false;
          toggleBtn.textContent = keepOpen ? 'Collapse prompt' : 'Show full prompt';
        } else {
          toggleBtn.hidden = true;
        }
      }
    }

    updateAdStatuses();
  }

  function renderPromptPreviews() {
    renderPromptPreviewsFromLiveInputs();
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
        ? `Saved (${cvLen} chars) \u2022 ${total} PII item(s) scrubbed`
        : `Saved (${cvLen} chars) \u2022 Clean`;

    const warnings = Array.isArray(report?.warnings) ? report.warnings : [];
    if (warnings.length > 0) {
      els.piiWarnings.hidden = false;
      els.piiWarnings.innerHTML = '';
      const title = document.createElement('strong');
      title.textContent = 'German CV Advisories:';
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
    els.stageTabs.forEach((tab) => {
      const stageId = Number(tab.dataset.stageTab);
      tab.classList.toggle('is-done', completed.has(stageId));
    });
    if (els.progressSummary) {
      els.progressSummary.textContent = `${completed.size} of 4 stages complete`;
    }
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

    const latestStage3Turn1 = runs.find(
      (r) => r.stageId === 3 && r.turn === 1 && !r.structured?.needsInput
    );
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

    const label = document.createElement('span');
    label.className = 'engine-label';
    const engineFriendly =
      run.engine === 'gemini-api'
        ? 'Gemini Live'
        : run.engine === 'local-heuristic'
          ? 'Backend Analyzer'
          : 'Browser Analyzer';
    label.textContent =
      stageId === 3 ? `${engineFriendly} \u00b7 Step ${run.turn || 1}` : engineFriendly;

    const stamp = document.createElement('span');
    stamp.textContent = new Date(run.createdAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    meta.appendChild(label);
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
      input.setAttribute('aria-label', `Metric answer for bullet ${item.index}`);
      input.placeholder = 'Enter metric or honest estimate (e.g. approx. 120 req/sec, 4 services)...';
      input.value = existingAnswers[item.id] || item.answer || '';
      box.appendChild(input);

      els.stage3QuestionsList.appendChild(box);
    });
  }

  function getLiveSessionSnapshot() {
    return {
      ...(state.session || createFreshBrowserSession()),
      targetRole: els.roleInput.value.trim(),
      germanLevel: els.germanSelect.value,
      cvText: els.cvInput.value,
      jobAds: els.adInputs.map((el) => el.value),
    };
  }

  function scheduleSessionPatch(delay = 350) {
    els.saveIndicator.textContent = 'Saving...';
    if (state.saveTimer) clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(async () => {
      try {
        await patchSessionFromInputs(false);
      } catch {
        els.saveIndicator.textContent = 'Retry save';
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
      updateSetupSummaryLine();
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
    updateSetupSummaryLine();
    renderPromptPreviews();
    els.saveIndicator.textContent = 'Saved in SQLite';
  }

  async function runStage(stageId, turn = 1) {
    const btn =
      turn === 2
        ? els.stage3Turn2Btn
        : document.querySelector(`[data-run-stage="${stageId}"]`);
    const origText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Analyzing...';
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
        if (!analysis.structured?.needsInput) {
          const completedSet = new Set(session.completedStages || []);
          completedSet.add(stageId);
          session.completedStages = Array.from(completedSet).sort((a, b) => a - b);
        }

        applyServerPayload(saveBrowserSession(session));
        announce(`Stage ${stageId} analysis ready.`);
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
        announce(`Stage ${stageId} analysis ready.`);
      }

      const resultEl = document.getElementById(`stage-result-${stageId}`);
      if (resultEl && !resultEl.hidden) {
        resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch (err) {
      showStageFeedback(stageId, `Could not run diagnostic: ${err.message}`, true);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
    }
  }

  function switchStage(stageId, updateUrl = true, focusTab = false) {
    const num = Number(stageId);
    if (!Number.isInteger(num) || num < 1 || num > 4) return;
    state.activeStage = num;

    els.stageTabs.forEach((tab) => {
      const isSelected = Number(tab.dataset.stageTab) === num;
      tab.classList.toggle('is-active', isSelected);
      tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      tab.setAttribute('tabindex', isSelected ? '0' : '-1');
      if (isSelected && focusTab) {
        tab.focus();
      }
    });

    els.stagePanels.forEach((panel) => {
      const isCurrent = Number(panel.dataset.stage) === num;
      panel.classList.toggle('is-active', isCurrent);
      panel.hidden = !isCurrent;
    });

    renderPromptPreviews();

    if (updateUrl) {
      const targetHash = `#prompt-${num}`;
      if (window.location.hash !== targetHash) {
        history.replaceState(null, '', targetHash);
      }
    }
  }

  function applyHashStage(scrollIntoView = false) {
    const match = /^#prompt-([1-4])$/.exec(window.location.hash);
    if (!match) return;
    const stageId = Number(match[1]);
    switchStage(stageId, false, false);
    if (scrollIntoView) {
      const tabBar = document.querySelector('.stage-tabs-wrap');
      if (tabBar) {
        tabBar.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  function hasAnySessionData() {
    if (!state.session) return false;
    return Boolean(
      (state.session.targetRole || '').trim() ||
        (state.session.cvText || '').trim() ||
        (state.session.jobAds || []).some((a) => String(a || '').trim().length > 0) ||
        (state.session.runs || []).length > 0
    );
  }

  async function performReset() {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(BROWSER_STATE_KEY);
    state.sessionId = null;
    els.cvFeedback.hidden = true;
    await ensureSession();
    showGlobalFeedback('Started a fresh session.');
  }

  function handleExportMarkdown() {
    if (!hasAnySessionData()) {
      showGlobalFeedback('Nothing to export yet — enter a role, paste your CV, or run a stage first.');
      return;
    }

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
      showGlobalFeedback('Exported session summary (.md).');
      return;
    }

    if (state.sessionId) {
      window.location.href = `api/sessions/${encodeURIComponent(state.sessionId)}/export?format=md`;
      showGlobalFeedback('Downloading session export (.md).');
    }
  }

  function copyTextSynchronously(text) {
    let copied = false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    document.body.removeChild(ta);

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    return copied || Boolean(navigator.clipboard);
  }

  function openPolicyModal(kind) {
    if (!els.policyModal) return;
    const meta = state.siteMeta || DEFAULT_SITE_META;
    const siteName = meta.siteName || 'Germany Jobs Self Prompt Structure';
    const cp = meta.copyrightPolicy || DEFAULT_SITE_META.copyrightPolicy;

    let title = 'Open-Source License & Copyright Policy';
    const paragraphs = [];

    if (kind === 'copyright') {
      title = 'Open-Source License & Copyright Policy';
      paragraphs.push(
        `Copyright \u00a9 ${cp.year || '2026'} ${cp.holder || 'Germany Jobs Self Prompt Structure Contributors'}. Free and open-source under the ${cp.license || 'MIT License'}.`,
        cp.statement || DEFAULT_SITE_META.copyrightPolicy.statement,
        'Anyone is free to use, copy, modify, publish, distribute, and self-host this project for personal or community purposes under the terms of the MIT License.'
      );
    } else if (kind === 'privacy') {
      title = 'Privacy & PII Redaction Policy';
      paragraphs.push(
        `${siteName} runs a privacy-first PII redactor before saving CV text: email addresses, phone numbers, street/PLZ addresses, dates of birth, and ID numbers are automatically stripped.`,
        'This open-source application runs without third-party advertising cookies or analytics scripts. Session state is stored locally in your browser (static hosting) or your local SQLite database.',
        'If you self-host the Node.js server with GEMINI_API_KEY configured, prompts are sent directly from your server to the Google Gemini API; otherwise, all 4 stages execute locally.'
      );
    } else if (kind === 'terms') {
      title = 'Terms of Use';
      paragraphs.push(
        `${siteName} is a free, open-source CV structuring workbench providing diagnostic heuristics and prompt templates tailored to German job-market norms.`,
        'Provided "as is" under the MIT License without warranty. It does not offer legal, immigration, or recruitment guarantees; verify every date, skill, certification, and CEFR language rating truthfully.'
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

  function bindEvents() {
    els.roleInput.addEventListener('input', () => {
      renderPromptPreviewsFromLiveInputs();
      scheduleSessionPatch(250);
    });
    els.germanSelect.addEventListener('change', () => {
      renderPromptPreviewsFromLiveInputs();
      scheduleSessionPatch(100);
    });
    els.cvInput.addEventListener('input', () => {
      renderPromptPreviewsFromLiveInputs();
    });
    els.adInputs.forEach((input) => {
      input.addEventListener('input', () => {
        renderPromptPreviewsFromLiveInputs();
        scheduleSessionPatch(250);
      });
    });
    [els.optAttachCv2, els.optAttachCv3, els.optAttachCv4, els.optFullAdsPreview].forEach((el) => {
      if (el) {
        el.addEventListener('change', () => renderPromptPreviewsFromLiveInputs());
      }
    });

    if (els.setupToggleBtn && els.setupBody) {
      els.setupToggleBtn.addEventListener('click', () => {
        const expanded = els.setupToggleBtn.getAttribute('aria-expanded') === 'true';
        els.setupToggleBtn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        els.setupToggleBtn.textContent = expanded ? 'Edit profile & CV' : 'Collapse';
        els.setupBody.hidden = expanded;
      });
    }

    els.sanitizeBtn.addEventListener('click', async () => {
      if (!els.cvInput.value.trim()) {
        els.cvFeedback.textContent =
          'Paste your CV text first, or click "Load sample CV & job ads" at the top to test the workflow.';
        els.cvFeedback.hidden = false;
        announce(els.cvFeedback.textContent);
        els.cvInput.focus();
        return;
      }

      els.cvFeedback.hidden = true;
      els.sanitizeBtn.disabled = true;
      try {
        await patchSessionFromInputs(true);
        const total = state.session?.redactionReport?.stats?.totalRedacted || 0;
        announce(
          total > 0
            ? `CV saved with ${total} personal detail(s) scrubbed.`
            : 'CV saved with no personal contact details detected.'
        );
      } finally {
        els.sanitizeBtn.disabled = false;
      }
    });

    document.querySelectorAll('[data-toggle-expand]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.toggleExpand;
        const box = document.querySelector(`[data-prompt-box="${id}"]`);
        if (!box) return;
        const collapsed = box.classList.toggle('is-collapsed');
        box.dataset.userExpanded = collapsed ? 'false' : 'true';
        btn.textContent = collapsed ? 'Show full prompt' : 'Collapse prompt';
      });
    });

    document.querySelectorAll('[data-copy-stage]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const stageId = Number(btn.dataset.copyStage);
        const engine = getSharedEngine();
        const liveSnapshot = getLiveSessionSnapshot();
        const attachedAdsCount = (liveSnapshot.jobAds || []).filter(
          (a) => String(a || '').trim().length > 0
        ).length;

        if (stageId === 2 && attachedAdsCount === 0) {
          showStageFeedback(
            2,
            'Paste at least 1 German job posting above before copying Stage 2.',
            true
          );
          if (els.adInputs[0]) els.adInputs[0].focus();
          return;
        }

        const attachCv =
          stageId === 2
            ? Boolean(els.optAttachCv2?.checked)
            : stageId === 3
              ? Boolean(els.optAttachCv3?.checked)
              : stageId === 4
                ? Boolean(els.optAttachCv4?.checked)
                : true;

        const promptText = engine.renderStagePrompt
          ? engine.renderStagePrompt(stageId, liveSnapshot, {
              includeCvInline: true,
              compactAdsPreview: false,
              attachCvInStage2: attachCv,
              attachCvInStage3: attachCv,
              attachCvInStage4: attachCv,
            }).promptText
          : state.prompts[stageId]?.promptText || '';

        // Perform clipboard write synchronously before any async storage/API call so user-gesture stays valid.
        const copyAttempted = copyTextSynchronously(promptText);
        const prev = btn.textContent;
        if (copyAttempted) {
          btn.textContent = 'Copied \u2713';
          btn.classList.add('is-copied');
          const detail =
            stageId === 2
              ? `Copied Stage 2 prompt with ${attachedAdsCount} job ad${attachedAdsCount === 1 ? '' : 's'}${attachCv ? ' + CV' : ''} (${promptText.length.toLocaleString()} chars).`
              : `Copied Stage ${stageId} prompt (${promptText.length.toLocaleString()} chars).`;
          showStageFeedback(stageId, detail);
          setTimeout(() => {
            btn.textContent = prev;
            btn.classList.remove('is-copied');
          }, 1800);
        } else {
          showStageFeedback(
            stageId,
            'Clipboard blocked by browser — enable "Show full job ad text in preview" and copy directly from the box above.',
            true
          );
        }

        await patchSessionFromInputs(false);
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

    els.exportBtn.addEventListener('click', handleExportMarkdown);
    if (els.exportStage4Btn) {
      els.exportStage4Btn.addEventListener('click', handleExportMarkdown);
    }

    els.resetBtn.addEventListener('click', async () => {
      if (!hasAnySessionData()) {
        await performReset();
        return;
      }
      if (els.resetModal && typeof els.resetModal.showModal === 'function') {
        els.resetModal.showModal();
      } else {
        await performReset();
      }
    });

    if (els.resetModal) {
      els.resetModalClose.addEventListener('click', () => els.resetModal.close());
      els.cancelResetBtn.addEventListener('click', () => els.resetModal.close());
      els.resetModal.addEventListener('click', (e) => {
        if (e.target === els.resetModal) els.resetModal.close();
      });
      els.confirmResetBtn.addEventListener('click', async () => {
        els.resetModal.close();
        await performReset();
      });
    }

    els.loadSampleBtn.addEventListener('click', async () => {
      els.cvFeedback.hidden = true;
      els.roleInput.value = SAMPLE_PROFILE.targetRole;
      els.germanSelect.value = SAMPLE_PROFILE.germanLevel;
      els.cvInput.value = SAMPLE_PROFILE.cvText;
      els.adInputs.forEach((input, idx) => {
        input.value = SAMPLE_PROFILE.jobAds[idx] || '';
      });
      await patchSessionFromInputs(true);
      showGlobalFeedback('Loaded sample CV & German job postings (PII automatically scrubbed).');
    });

    // Tab switching & WAI-ARIA keyboard navigation
    els.stageTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        switchStage(Number(tab.dataset.stageTab), true, false);
      });

      tab.addEventListener('keydown', (e) => {
        const current = Number(tab.dataset.stageTab);
        let next = null;
        if (e.key === 'ArrowRight') next = current === 4 ? 1 : current + 1;
        else if (e.key === 'ArrowLeft') next = current === 1 ? 4 : current - 1;
        else if (e.key === 'Home') next = 1;
        else if (e.key === 'End') next = 4;
        if (next !== null) {
          e.preventDefault();
          switchStage(next, true, true);
        }
      });
    });

    document.querySelectorAll('[data-go-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchStage(Number(btn.dataset.goStage), true, true);
        const tabs = document.querySelector('.stage-tabs-wrap');
        if (tabs) tabs.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    window.addEventListener('hashchange', () => applyHashStage(true));

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-open-policy]');
      if (!trigger) return;
      e.preventDefault();
      openPolicyModal(trigger.dataset.openPolicy);
    });

    if (els.policyModalClose && els.policyModal) {
      els.policyModalClose.addEventListener('click', () => els.policyModal.close());
      els.policyModal.addEventListener('click', (e) => {
        if (e.target === els.policyModal) els.policyModal.close();
      });
    }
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
        row.forEach((cell, idx) => {
          const trimmed = cell.trim();
          if (idx === 1 && (trimmed === 'Pass' || trimmed === 'Needs Fix')) {
            const cls = trimmed === 'Pass' ? 'is-pass' : 'is-fix';
            html.push(`<td><span class="status-badge ${cls}">${escapeHtml(trimmed)}</span></td>`);
          } else {
            html.push(`<td>${formatInline(escapeHtml(cell))}</td>`);
          }
        });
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
