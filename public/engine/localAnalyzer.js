((root, factory) => {
  const deps =
    typeof module === 'object' && module.exports
      ? require('./piiSanitizer')
      : root.GJSPS || {};
  const api = factory(deps.sanitizeCvText);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.GJSPS = root.GJSPS || {};
    Object.assign(root.GJSPS, api);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, (sanitizeCvText) => {
  const STOP_WORDS = new Set([
    'and', 'the', 'for', 'with', 'from', 'that', 'this', 'your', 'you', 'our', 'are', 'will',
    'have', 'has', 'had', 'been', 'being', 'into', 'over', 'such', 'more', 'most', 'very',
    'able', 'work', 'working', 'team', 'teams', 'role', 'position', 'job', 'experience',
    'years', 'year', 'including', 'strong', 'good', 'skills', 'skill', 'knowledge', 'using',
    'across', 'within', 'also', 'well', 'both', 'must', 'should', 'would', 'could', 'about',
    'und', 'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einer', 'einem', 'einen',
    'mit', 'für', 'von', 'auf', 'aus', 'bei', 'nach', 'über', 'unter', 'oder', 'als', 'auch',
    'sich', 'sind', 'wird', 'werden', 'haben', 'hat', 'kann', 'können', 'sehr', 'gut', 'gute',
    'sowie', 'durch', 'zur', 'zum', 'im', 'in', 'an', 'am', 'zu', 'wir', 'sie', 'ihr', 'ihre',
    'unser', 'unsere', 'deine', 'dein', 'bereich', 'aufgaben', 'profil', 'erfahrung', 'kenntnisse',
    'team', 'arbeit', 'arbeiten', 'm/w/d', 'w/m/d', 'd/m/w', 'vollzeit', 'teilzeit', 'ab', 'sofort',
  ]);

  const ROLE_TITLE_MAP = [
    {
      match: /backend|node|java|python|software\s*engineer|developer|full\s*stack/i,
      german: ['Softwareentwickler (m/w/d)', 'Backend-Entwickler (m/w/d)', 'Software Engineer (m/w/d)'],
      searches: ['"Softwareentwickler" OR "Backend Developer"', '"Software Engineer" Python OR Node OR Java'],
    },
    {
      match: /data\s*analy|business\s*intel|bi\s*analy/i,
      german: ['Data Analyst (m/w/d)', 'Business Intelligence Analyst (m/w/d)', 'Datenanalyst (m/w/d)'],
      searches: ['"Data Analyst" OR "Datenanalyst" SQL', '"Business Intelligence" Power BI OR Tableau'],
    },
    {
      match: /product\s*manager|product\s*owner/i,
      german: ['Produktmanager (m/w/d)', 'Product Owner (m/w/d)', 'Technical Product Manager (m/w/d)'],
      searches: ['"Product Manager" OR "Produktmanager"', '"Product Owner" Agile OR Scrum'],
    },
    {
      match: /project\s*manager|operations|supply\s*chain|logistics/i,
      german: ['Projektleiter (m/w/d)', 'Projektmanager (m/w/d)', 'Operations Manager (m/w/d)'],
      searches: ['"Projektleiter" OR "Projektmanager"', '"Operations Manager" OR "Supply Chain"'],
    },
    {
      match: /mechanical|cad|manufacturing|industrial|quality/i,
      german: ['Maschinenbauingenieur (m/w/d)', 'Konstruktionsingenieur (m/w/d)', 'Qualitätsingenieur (m/w/d)'],
      searches: ['"Konstruktionsingenieur" OR "Maschinenbauingenieur"', '"Qualitätsingenieur" OR "Quality Engineer"'],
    },
    {
      match: /devops|cloud|site\s*reliability|platform/i,
      german: ['DevOps Engineer (m/w/d)', 'Cloud Architect (m/w/d)', 'Platform Engineer (m/w/d)'],
      searches: ['"DevOps Engineer" Kubernetes OR Terraform', '"Cloud Engineer" AWS OR Azure'],
    },
  ];

  const WEAK_PHRASES_RE = /^(?:responsible\s+for|worked\s+on|helped\s+with|assisted\s+(?:in|with)|handled|tasked\s+with|involved\s+in|verantwortlich\s+für|zuständig\s+für|mitgearbeitet|unterstützt)/i;
  const METRIC_RE = /(?:\d+(?:[.,]\d+)?\s*(?:%|€|\$|eur|usd|k\b|m\b|ms|sec|min|hrs?|hours?|days?|weeks?|x\b|\+)|(?:approx\.|over|more\s+than|about|up\s+to)\s+\d+)/i;
  const STRONG_VERB_RE = /^(?:architected|automated|built|consolidated|created|cut|decreased|delivered|designed|developed|drove|eliminated|engineered|established|expanded|generated|implemented|improved|increased|launched|led|migrated|modernized|negotiated|optimized|orchestrated|owned|reduced|redesigned|resolved|scaled|shipped|standardized|streamlined|upgraded|entwickelt|optimiert|reduziert|geleitet|automatisiert|implementiert|umgesetzt)/i;

  function extractBullets(cvText) {
    const lines = String(cvText || '').split(/\r?\n/);
    const bullets = [];
    for (const raw of lines) {
      const trimmed = raw.trim();
      if (/^(?:[-*•▪◦]|\d+[.)])\s+/.test(trimmed)) {
        const cleaned = trimmed.replace(/^(?:[-*•▪◦]|\d+[.)])\s+/, '').trim();
        if (cleaned.length >= 12) {
          bullets.push(cleaned);
        }
      }
    }
    return bullets;
  }

  function extractTopKeywords(texts) {
    const counts = new Map();
    const combined = texts.join('\n');
    const tokens = combined.match(/[A-Za-zÄÖÜäöüß][A-Za-z0-9ÄÖÜäöüß+#./-]{1,28}/g) || [];

    for (const raw of tokens) {
      const normalized = raw.replace(/^[./-]+|[.,:;!?()]+$/g, '');
      if (normalized.length < 2) continue;
      const lower = normalized.toLowerCase();
      if (STOP_WORDS.has(lower)) continue;
      if (/^\d+$/.test(lower)) continue;
      const prev = counts.get(lower) || { display: normalized, count: 0 };
      prev.count += 1;
      if (/[A-ZÄÖÜ]/.test(normalized) && !/[A-ZÄÖÜ]/.test(prev.display)) {
        prev.display = normalized;
      }
      counts.set(lower, prev);
    }

    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 24)
      .map((entry) => ({ term: entry.display, count: entry.count }));
  }

  function analyzeDateChronology(cvText) {
    const mmYyyyMatches = String(cvText || '').match(/\b(0[1-9]|1[0-2])\/(19|20)\d{2}\b/g) || [];
    const yearOnlyMatches = String(cvText || '').match(/\b(19|20)\d{2}\b/g) || [];
    const ranges = [];
    const rangeRe = /\b(0[1-9]|1[0-2])\/((?:19|20)\d{2})\s*[-–—tobis]+\s*(?:(0[1-9]|1[0-2])\/((?:19|20)\d{2})|(present|heute|current|aktuell))/gi;
    let match;

    while ((match = rangeRe.exec(String(cvText || ''))) !== null) {
      const startTotal = Number(match[2]) * 12 + Number(match[1]);
      const now = new Date();
      const endTotal = match[5]
        ? now.getFullYear() * 12 + (now.getMonth() + 1)
        : Number(match[4]) * 12 + Number(match[3]);
      ranges.push({ startTotal, endTotal, label: match[0] });
    }

    ranges.sort((a, b) => b.endTotal - a.endTotal);
    const gapsDetected = [];
    for (let i = 0; i < ranges.length - 1; i += 1) {
      const gapMonths = ranges[i].startTotal - ranges[i + 1].endTotal;
      if (gapMonths > 3) {
        gapsDetected.push(`${gapMonths}-month gap between "${ranges[i + 1].label}" and "${ranges[i].label}"`);
      }
    }

    return {
      mmYyyyCount: mmYyyyMatches.length,
      yearOnlyCount: yearOnlyMatches.length,
      gapsDetected,
    };
  }

  function runLocalStageAnalysis(stageId, session, options = {}) {
    const cv = String(session.cvText || '').trim();
    const rawTargetRole = String(session.targetRole || '').trim();
    const targetRole = rawTargetRole || 'Target Role (Unspecified)';
    const germanLevel = String(session.germanLevel || 'B1');
    const jobAds = Array.isArray(session.jobAds)
      ? session.jobAds.map((a) => String(a || '').trim()).filter(Boolean)
      : [];
    const bullets = extractBullets(cv);
    const metricBullets = bullets.filter((b) => METRIC_RE.test(b));
    const weakBullets = bullets.filter((b) => WEAK_PHRASES_RE.test(b));
    const wordCount = cv ? cv.split(/\s+/).length : 0;
    const dateInfo = analyzeDateChronology(cv);
    const piiReport = sanitizeCvText(cv);

    if (stageId === 1) {
      return analyzeStage1({
        cv,
        rawTargetRole,
        targetRole,
        germanLevel,
        bullets,
        metricBullets,
        weakBullets,
        wordCount,
        dateInfo,
        piiReport,
      });
    }

    if (stageId === 2) {
      return analyzeStage2({ cv, rawTargetRole, targetRole, germanLevel, jobAds });
    }

    if (stageId === 3) {
      const turn = Number(options.turn || 1);
      const answers = options.answers || session.stage3Answers || {};
      return analyzeStage3({ cv, bullets, turn, answers });
    }

    if (stageId === 4) {
      return analyzeStage4({
        cv,
        rawTargetRole,
        targetRole,
        germanLevel,
        wordCount,
        bullets,
        metricBullets,
        dateInfo,
        piiReport,
      });
    }

    throw new Error(`Unsupported stageId: ${stageId}`);
  }

  function analyzeStage1({
    cv,
    rawTargetRole,
    targetRole,
    germanLevel,
    bullets,
    metricBullets,
    weakBullets,
    wordCount,
    dateInfo,
    piiReport,
  }) {
    if (!cv) {
      const markdown = [
        '### Input Required: Paste Your CV',
        'Paste your plain-text CV into the **Your CV & Target Role** section at the top and click **Scrub & Save CV** (or click **Load sample CV**) before running the Recruiter Scan.',
      ].join('\n');
      return {
        markdown,
        structured: {
          needsInput: true,
          verdict: 'Needs Input',
          wordCount: 0,
          bulletCount: 0,
          metricRatio: 0,
        },
      };
    }

    const metricRatio = bullets.length ? Math.round((metricBullets.length / bullets.length) * 100) : 0;
    const roleTokens = rawTargetRole
      ? rawTargetRole
          .toLowerCase()
          .split(/[^a-zäöüß0-9]+/)
          .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
      : [];
    const cvLower = cv.toLowerCase();
    const roleHits = roleTokens.filter((t) => cvLower.includes(t));
    const roleMatchPct = roleTokens.length ? Math.round((roleHits.length / roleTokens.length) * 100) : 0;

    let verdict = 'Borderline';
    let verdictReason = rawTargetRole
      ? 'Baseline structure is clear, but German hiring leads expect stronger quantified outcomes and explicit target-role alignment.'
      : 'CV text parsed cleanly, though adding your target role will give an accurate role-fit score.';
    if (rawTargetRole && metricRatio >= 45 && roleMatchPct >= 60 && wordCount >= 180 && wordCount <= 900) {
      verdict = 'Advance';
      verdictReason =
        'Strong first-pass alignment: target role keywords appear clearly and measurable outcomes back up recent work.';
    } else if (wordCount < 140 || (bullets.length > 0 && metricRatio < 15 && rawTargetRole && roleMatchPct < 40)) {
      verdict = 'Pass';
      verdictReason =
        'At an initial scan, sparse quantified results and weak alignment with the target role make advancing unlikely.';
    }

    const impressions = [
      `**Length:** ~${wordCount} words (${wordCount <= 480 ? 'fits 1 page' : wordCount <= 920 ? 'fits 2 pages' : 'may exceed 2 pages'}).`,
      `**Quantified Bullets:** ${metricBullets.length} of ${bullets.length || 0} bullet points include explicit numbers (${metricRatio}%).`,
      rawTargetRole
        ? `**Role Match:** ${roleHits.length}/${roleTokens.length || 1} core terms from "${rawTargetRole}" found in CV text.`
        : '**Role Match:** Target role not set yet — enter one above to score keyword overlap.',
    ];

    const frictionPoints = [];
    if (weakBullets.length > 0) {
      frictionPoints.push(
        `${weakBullets.length} bullet(s) begin with passive duty wording (e.g., "${weakBullets[0].slice(0, 56)}...").`
      );
    }
    if (dateInfo.mmYyyyCount < 2) {
      frictionPoints.push('Dates are missing consistent German `MM/YYYY` month-year precision.');
    }
    if (dateInfo.gapsDetected.length > 0) {
      frictionPoints.push(`Timeline scan flagged: ${dateInfo.gapsDetected[0]}.`);
    }
    if (piiReport.warnings.length > 0) {
      frictionPoints.push(piiReport.warnings[0].message);
    }
    if (frictionPoints.length === 0) {
      frictionPoints.push('Place your target German/English job title directly below your name header.');
    }

    const upgrades = [
      !rawTargetRole
        ? 'Enter your target role above so headline and keyword checks match real openings.'
        : roleMatchPct < 70
          ? `Add a clear bilingual headline matching "${rawTargetRole}" directly under your name.`
          : 'Surface your 3 strongest technical or domain skills in a concise 2-line top summary.',
      metricRatio < 50
        ? 'Quantify at least half of your recent bullets in Stage 3 (volume, speed, SLA, budget, or percentage change).'
        : 'Open each recent bullet with a concrete past-tense verb and put the measurable result first.',
      dateInfo.mmYyyyCount < 2
        ? 'Standardize all work and education dates to `MM/YYYY – MM/YYYY` (or `MM/YYYY – Present`).'
        : 'Ensure CEFR language ratings (`B1`, `B2`, `C1`) appear explicitly in your Languages section.',
    ];

    const markdown = [
      `### 1. Screening Verdict: ${verdict}`,
      verdictReason,
      '',
      '### 2. Three Immediate Impressions',
      ...impressions.map((item) => `- ${item}`),
      '',
      '### 3. Recruiter Friction Points',
      ...frictionPoints.slice(0, 4).map((item) => `- ${item}`),
      '',
      '### 4. Top Three Upgrades',
      ...upgrades.map((item, idx) => `${idx + 1}. ${item}`),
    ].join('\n');

    return {
      markdown,
      structured: {
        needsInput: false,
        verdict,
        wordCount,
        bulletCount: bullets.length,
        metricBulletCount: metricBullets.length,
        metricRatio,
        roleMatchPct,
        weakBulletCount: weakBullets.length,
      },
    };
  }

  function analyzeStage2({ cv, rawTargetRole, germanLevel, jobAds }) {
    if (!rawTargetRole && jobAds.length === 0) {
      return {
        markdown: [
          '### Input Required: Target Role or Job Postings',
          'Enter a **Target role** in Profile Setup or paste at least one German job advertisement below before running Stage 2.',
        ].join('\n'),
        structured: {
          needsInput: true,
          adsAnalyzed: 0,
        },
      };
    }

    const effectiveRole = rawTargetRole || extractFirstLineTitle(jobAds[0]) || 'Specialist';
    const matchedMapping = rawTargetRole ? ROLE_TITLE_MAP.find((m) => m.match.test(rawTargetRole)) || null : null;
    const candidateTitles = matchedMapping
      ? matchedMapping.german
      : [`${effectiveRole} (m/w/d)`, `Senior ${effectiveRole} (m/w/d)`];

    const searchStrings = matchedMapping
      ? [
          ...matchedMapping.searches,
          `"${effectiveRole}" Germany OR Deutschland`,
          `"${candidateTitles[0].replace(/\s*\(m\/w\/d\)/i, '')}" English`,
          `"${effectiveRole}" (${germanLevel === 'None' || germanLevel === 'A1' ? 'English speaking' : `German ${germanLevel}`})`,
        ]
      : [
          `"${effectiveRole}" (Berlin OR Munich OR Hamburg OR Frankfurt)`,
          `"${effectiveRole}" "English" Germany`,
          `"${effectiveRole}" StepStone OR XING`,
          `"${effectiveRole}" remote OR hybrid Germany`,
          `"${effectiveRole}" "${germanLevel}"`,
        ];

    const adKeywords = jobAds.length > 0 ? extractTopKeywords(jobAds) : [];
    const cvLower = cv.toLowerCase();
    const proven = [];
    const missing = [];

    for (const kw of adKeywords) {
      if (cv && cvLower.includes(kw.term.toLowerCase())) {
        proven.push(`${kw.term} (${kw.count}x in ads)`);
      } else {
        missing.push(`${kw.term} (${kw.count}x in ads)`);
      }
    }

    const extractedAdTitles = jobAds.map((ad) => extractFirstLineTitle(ad)).filter(Boolean);
    const combinedTitles = Array.from(new Set([...extractedAdTitles, ...candidateTitles])).slice(0, 4);
    const cleanPrimaryDe = candidateTitles[0].replace(/\s*\(m\/w\/d\)/i, '').trim();
    const bilingualHeadline =
      cleanPrimaryDe.toLowerCase() === effectiveRole.toLowerCase()
        ? `${cleanPrimaryDe} (m/w/d)`
        : `${cleanPrimaryDe} / ${effectiveRole}`;

    const markdown = [
      '### 1. German Title Alignment',
      `Evaluated across **${jobAds.length}** attached posting(s) (German level: **${germanLevel}**):`,
      ...combinedTitles.map((t, i) => `${i + 1}. **${t}**`),
      '',
      '### 2. Recommended CV Headline',
      `\`${bilingualHeadline}\``,
      '',
      '### 3. Five Job-Board Search Queries (StepStone, LinkedIn DE, XING)',
      ...searchStrings.slice(0, 5).map((q, idx) => `${idx + 1}. \`${q}\``),
      '',
      '### 4. Truthful Keyword Gap Check',
      jobAds.length === 0
        ? '- *No job postings pasted yet.* Paste 1–3 German job ads on this stage to compare required skills against your CV.'
        : !cv
          ? `- **Top terms extracted from postings:** ${missing.slice(0, 10).join(', ') || 'None extracted'}. Paste your CV above to compare which terms are already covered.`
          : [
              `- **Already Proven in CV (${proven.length}):** ${proven.slice(0, 8).join(', ') || 'None matched directly — check phrasing.'}`,
              `- **Missing / Unclear in CV (${missing.length}):** ${missing.slice(0, 10).join(', ') || 'Strong coverage across top extracted terms.'}`,
              '- **Rule:** Only add missing skills you genuinely used in production or coursework.',
            ].join('\n'),
    ].join('\n');

    return {
      markdown,
      structured: {
        needsInput: false,
        bilingualHeadline,
        candidateTitles: combinedTitles,
        searchStrings: searchStrings.slice(0, 5),
        provenKeywords: proven.slice(0, 10),
        missingKeywords: missing.slice(0, 12),
        adsAnalyzed: jobAds.length,
      },
    };
  }

  function extractFirstLineTitle(text) {
    return (
      String(text || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length >= 4 && l.length <= 75) || ''
    );
  }

  function analyzeStage3({ cv, bullets, turn, answers }) {
    const targetBullets = bullets.slice(0, 8);
    if (!cv || targetBullets.length === 0) {
      const markdown = !cv
        ? [
            '### Input Required: Paste Your CV',
            'Paste your CV into **Your CV & Target Role** above (using `- ` bullet lines under your recent roles), save, and run **Audit Bullets** again.',
          ].join('\n')
        : [
            '### No Bullet Lines Detected',
            'Format your recent role responsibilities as bullet lines starting with `- `, `* `, or `• ` in the CV box above, save, and re-run **Audit Bullets**.',
          ].join('\n');
      return {
        markdown,
        structured: { needsInput: true, turn: 1, items: [], readyForTurn2: false },
      };
    }

    const items = targetBullets.map((bullet, idx) => {
      const id = `bullet_${idx + 1}`;
      const hasMetric = METRIC_RE.test(bullet);
      const isWeak = WEAK_PHRASES_RE.test(bullet);
      const classification = hasMetric ? 'Outcome' : 'Duty';
      const questions = buildQuestionsForBullet(bullet, hasMetric, isWeak);
      return {
        id,
        index: idx + 1,
        original: bullet,
        classification,
        questions,
        answer: String(answers[id] || '').trim(),
      };
    });

    if (turn === 1) {
      const lines = [
        '### Phase 1 — Bullet Audit & Quantification Questions',
        'Answer the prompts below with real figures or interview-safe estimates (`approx.`, `over`), then run **Phase 2: Rewrite Bullets**.',
        '',
      ];
      for (const item of items) {
        lines.push(`**${item.index}. [${item.classification}]** ${item.original}`);
        item.questions.forEach((q) => lines.push(`- Question: ${q}`));
        lines.push('');
      }
      return {
        markdown: lines.join('\n').trim(),
        structured: {
          turn: 1,
          items,
          readyForTurn2: true,
        },
      };
    }

    const rewrittenItems = items.map((item) => {
      const rewritten = rewriteBulletWithAnswer(item.original, item.answer);
      return {
        ...item,
        rewritten,
      };
    });

    const outLines = [
      '### Phase 2 — Evidence-Backed Bullet Rewrites',
      'Formatted as `<Action Verb> + <Work Performed> + <Measured Scope/Outcome>` (under 2 lines each):',
      '',
    ];
    for (const r of rewrittenItems) {
      outLines.push(`- **New #${r.index}:** ${r.rewritten}`);
      outLines.push(`  *Original:* ${r.original}`);
    }

    return {
      markdown: outLines.join('\n'),
      structured: {
        turn: 2,
        items: rewrittenItems,
      },
    };
  }

  function buildQuestionsForBullet(bullet, hasMetric, isWeak) {
    const lower = bullet.toLowerCase();
    if (hasMetric) {
      return [
        'Can you add baseline context (e.g., before/after comparison, team size, or timeframe) so the number stands out clearly?',
      ];
    }
    if (/deploy|pipeline|ci\/cd|release|server|cloud|docker|kubernetes/i.test(lower)) {
      return [
        'How many services, environments, or deployments per week did this cover?',
        'By roughly how much did deployment time, manual effort, or incidents drop?',
      ];
    }
    if (/api|backend|database|query|service|micro|software|app|code/i.test(lower)) {
      return [
        'Roughly how many endpoints, daily requests, or active users relied on it?',
        'Did latency, test coverage, or bug volume change measurably?',
      ];
    }
    if (/customer|client|stakeholder|support|ticket|sales|account|lead/i.test(lower)) {
      return [
        'About how many clients, tickets, or accounts did you manage per week/month?',
        'What response SLA, CSAT, or retention rate did you achieve?',
      ];
    }
    if (/cad|drawing|design|plant|machine|quality|audit|supply|logistics|order/i.test(lower)) {
      return [
        'How many parts, drawings, shipments, or audits did you handle per month?',
        'What defect rate, cost reduction, or lead-time improvement resulted?',
      ];
    }
    if (isWeak) {
      return [
        'What concrete deliverable or system did you own here, and at what scale (count, volume, or team size)?',
        'What changed measurably after your work (hours saved, error rate, or turnaround)?',
      ];
    }
    return [
      'What scale or frequency proves this work (e.g., approx. volume per week, team size, or budget)?',
      'What measurable result improved because of your contribution?',
    ];
  }

  function rewriteBulletWithAnswer(original, rawAnswer) {
    let base = original
      .replace(/^(?:responsible\s+for|worked\s+on|helped\s+with|assisted\s+(?:in|with)|handled|involved\s+in)\s+/i, '')
      .replace(/\.$/, '')
      .trim();

    if (!STRONG_VERB_RE.test(base)) {
      if (/^[A-Za-z]+ing\b/.test(base)) {
        base = base.replace(/^([A-Za-z]+)ing\b/, (_, stem) => `${stem}ed`);
      } else {
        const preserveCase = /^[A-Z]{2,}|^[A-Z][a-z]*[A-Z]/.test(base);
        const formattedTail = preserveCase ? base : `${base.charAt(0).toLowerCase()}${base.slice(1)}`;
        base = `Delivered ${formattedTail}`;
      }
    }
    base = base.charAt(0).toUpperCase() + base.slice(1);

    const answer = String(rawAnswer || '').trim();
    if (!answer) {
      return `${base} — [add confirmed metric from your experience].`;
    }

    const cleanAnswer = answer.replace(/\.$/, '');
    const hasQualifier = /\b(approx\.|about|over|around|up to|~)\b/i.test(cleanAnswer);
    const formattedOutcome =
      /^\d/.test(cleanAnswer) && !hasQualifier ? `approx. ${cleanAnswer}` : cleanAnswer;

    return `${base}, achieving ${formattedOutcome}.`;
  }

  function analyzeStage4({
    cv,
    rawTargetRole,
    germanLevel,
    wordCount,
    bullets,
    metricBullets,
    dateInfo,
    piiReport,
  }) {
    if (!cv) {
      return {
        markdown: [
          '### Input Required: Paste Your CV',
          'Paste and save your CV in **Your CV & Target Role** above before running the 10-point German Format Audit.',
        ].join('\n'),
        structured: {
          needsInput: true,
          passedCount: 0,
          totalChecks: 10,
          checks: [],
        },
      };
    }

    const cvLower = cv.toLowerCase();
    const hasCefr = /\b(?:a1|a2|b1|b2|c1|c2|muttersprache|native)\b/i.test(cv);
    const hasLanguagesSection = /\b(?:languages|sprachen|german|deutsch|english|englisch)\b/i.test(cv);
    const hasEducation = /\b(?:education|ausbildung|studium|bachelor|master|b\.sc|m\.sc|b\.eng|m\.eng|university|hochschule)\b/i.test(cv);
    const hasAvailability = /\b(?:notice\s*period|kündigungsfrist|availability|available|start\s*date|ab\s*sofort|relocat|blue\s*card|visa)\b/i.test(cv);
    const hasSkillsSection = /\b(?:skills|technologies|tools|kenntnisse|kompetenzen|tech\s*stack)\b/i.test(cv);
    const hasPipesOrTables = (cv.match(/\|/g) || []).length >= 4;
    const metricRatio = bullets.length ? metricBullets.length / bullets.length : 0;
    const roleFirstToken = rawTargetRole ? rawTargetRole.toLowerCase().split(/\s+/)[0] : '';

    const checks = [
      {
        point: '1. Page Budget (1–2 pages)',
        ok: wordCount >= 180 && wordCount <= 900,
        action:
          wordCount < 180
            ? 'CV is too short (<180 words); expand recent role details before exporting.'
            : wordCount > 900
              ? `Currently ~${wordCount} words; trim older duties to stay strictly within 1–2 German CV pages.`
              : `Word count (~${wordCount} words) fits cleanly inside 1–2 pages.`,
      },
      {
        point: '2. Reverse-Chronological Order',
        ok: dateInfo.mmYyyyCount >= 2 || dateInfo.yearOnlyCount >= 2,
        action:
          dateInfo.mmYyyyCount >= 2 || dateInfo.yearOnlyCount >= 2
            ? 'Verify your latest role and highest degree sit first in each section.'
            : 'Add clear chronological role dates with the latest job at the top.',
      },
      {
        point: '3. Date Precision (MM/YYYY) & Gaps',
        ok: dateInfo.mmYyyyCount >= 2 && dateInfo.gapsDetected.length === 0,
        action:
          dateInfo.mmYyyyCount < 2
            ? 'Convert year-only dates to exact `MM/YYYY – MM/YYYY` format expected by German HR.'
            : dateInfo.gapsDetected.length > 0
              ? `Add a neutral one-line note for: ${dateInfo.gapsDetected[0]}.`
              : 'MM/YYYY formatting and timeline continuity look clean.',
      },
      {
        point: '4. Target Role Header Alignment',
        ok: Boolean(roleFirstToken && cvLower.includes(roleFirstToken)),
        action: !rawTargetRole
          ? 'Set your target role above and place it directly beneath your name header.'
          : !cvLower.includes(roleFirstToken)
            ? `Add a headline matching "${rawTargetRole}" directly below your name.`
            : `Target role terms for "${rawTargetRole}" appear in CV text; ensure it sits right beneath your name.`,
      },
      {
        point: '5. Quantified Role Bullets',
        ok: bullets.length >= 3 && metricRatio >= 0.4,
        action:
          bullets.length < 3
            ? 'Use crisp bullet points under each job rather than dense prose paragraphs.'
            : metricRatio < 0.4
              ? `Only ${Math.round(metricRatio * 100)}% of bullets contain numbers; aim for >= 40% via Stage 3.`
              : `${Math.round(metricRatio * 100)}% of bullets contain verifiable scale or metrics.`,
      },
      {
        point: '6. Categorized Skills & CEFR Languages',
        ok: hasSkillsSection && hasLanguagesSection && hasCefr,
        action:
          !hasSkillsSection
            ? 'Add a grouped Skills section (Languages, Frameworks, Cloud/Tools, Domain).'
            : !hasCefr
              ? `Explicitly label languages with CEFR codes (e.g., "German: ${germanLevel} | English: C1").`
              : 'Skills and CEFR language levels are explicitly formatted.',
      },
      {
        point: '7. German Privacy & Cultural Fit',
        ok: piiReport.warnings.length === 0,
        action:
          piiReport.warnings.length > 0
            ? piiReport.warnings.map((w) => w.message).join(' ')
            : 'No non-German fields (parent names, caste, marital status, declaration) detected.',
      },
      {
        point: '8. Education Clarity',
        ok: hasEducation,
        action: hasEducation
          ? 'Confirm institution, degree title, and completion MM/YYYY are listed clearly.'
          : 'Add an Education section with full degree name, university, city, and MM/YYYY dates.',
      },
      {
        point: '9. Availability & Notice Period',
        ok: hasAvailability,
        action: hasAvailability
          ? 'Availability / mobility details detected — verify notice period matches current status.'
          : 'Add a short footer line: e.g., "Availability: 1 month notice | EU Blue Card eligible".',
      },
      {
        point: '10. ATS-Safe Layout Hygiene',
        ok: !hasPipesOrTables,
        action: hasPipesOrTables
          ? 'Pipe/table patterns detected; convert multi-column tables to clean single-column sections before PDF export.'
          : 'No table-grid artifacts detected in plain text; export as selectable text PDF (no scans/skill bars).',
      },
    ];

    const tableRows = checks.map(
      (c) => `| ${c.point} | ${c.ok ? 'Pass' : 'Needs Fix'} | ${c.action} |`
    );
    const fixes = checks.filter((c) => !c.ok).slice(0, 3);

    const markdown = [
      '### 10-Point German Market & ATS Compliance Scorecard',
      '',
      '| Check | Status | Exact Action |',
      '| --- | --- | --- |',
      ...tableRows,
      '',
      '### Top 3 Priorities Before Exporting PDF',
      fixes.length === 0
        ? '1. All 10 automated checks passed. Restore your contact header in your document editor, export as `Firstname_Lastname_CV.pdf`, and align your LinkedIn/XING headline with Stage 2.'
        : fixes.map((f, i) => `${i + 1}. **${f.point}:** ${f.action}`).join('\n'),
    ].join('\n');

    return {
      markdown,
      structured: {
        needsInput: false,
        passedCount: checks.filter((c) => c.ok).length,
        totalChecks: checks.length,
        checks,
      },
    };
  }

  return {
    runLocalStageAnalysis,
    extractBullets,
    extractTopKeywords,
  };
});
