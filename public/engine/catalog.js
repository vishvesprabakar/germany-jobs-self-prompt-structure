((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.GJSPS = root.GJSPS || {};
    Object.assign(root.GJSPS, api);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, () => {
  /**
   * Original 4-stage Germany Jobs Self Prompt Structure template catalog.
   * Designed specifically for DACH/German recruiting standards without copying external text.
   */

  const STAGES = [
    {
      id: 1,
      slug: 'recruiter-scan',
      navLabel: 'Recruiter Scan',
      badgeLabel: 'Stage 1',
      title: 'First-Pass Recruiter Scan',
      summary:
        'Check how a German hiring manager reads your CV in the first few seconds: fit for your target role, clarity, and immediate gaps.',
      outcomeLead: 'Returns:',
      outcomeBody:
        'fit verdict, three first-glance signals, credibility flags, and three prioritized edits.',
      callout: null,
      thenInstruction:
        'Copy into a new AI chat with your scrubbed CV, or run the built-in diagnostic directly.',
      usesJobAds: false,
      supportsTwoTurn: false,
    },
    {
      id: 2,
      slug: 'role-taxonomy',
      navLabel: 'Role & Keywords',
      badgeLabel: 'Stage 2',
      title: 'German Role Title & Keyword Mapping',
      summary:
        'Compare real German job ads against your CV to pick the right German job title, search queries, and missing skills.',
      outcomeLead: 'Returns:',
      outcomeBody:
        'German title matches, a bilingual CV headline, five job-board queries, and a keyword comparison.',
      callout: {
        tone: 'tip',
        title: 'Check live listings:',
        body: 'Search the suggested German title on StepStone.de or LinkedIn Germany to verify real openings match your background.',
      },
      thenInstruction:
        'Paste in the same AI chat thread so it keeps your CV context, or run the local parser.',
      usesJobAds: true,
      supportsTwoTurn: false,
    },
    {
      id: 3,
      slug: 'impact-metrics',
      navLabel: 'Impact Metrics',
      badgeLabel: 'Stage 3',
      title: 'Quantify Recent Experience',
      summary:
        'Turn routine duties in your last two jobs into concrete, number-backed bullets via a short two-step Q&A.',
      outcomeLead: 'Returns:',
      outcomeBody:
        'classification of each bullet plus focused metric questions, then concise rewritten bullets once answered.',
      callout: {
        tone: 'guardrail',
        title: 'Keep numbers honest:',
        body: 'Use exact figures or defensible estimates prefixed with "approx." or "over". Never invent metrics.',
      },
      thenInstruction:
        'Paste into your active AI thread and reply to its questions, or answer directly in Step 2 below.',
      usesJobAds: false,
      supportsTwoTurn: true,
    },
    {
      id: 4,
      slug: 'german-compliance',
      navLabel: 'Format Audit',
      badgeLabel: 'Stage 4',
      title: 'German CV & ATS Format Audit',
      summary:
        'Check your revised CV against 10 German hiring conventions: page count, MM/YYYY dates, CEFR levels, privacy, and ATS parsing.',
      outcomeLead: 'Returns:',
      outcomeBody:
        'a Pass / Needs Fix table across all 10 criteria and the top three fixes before exporting PDF.',
      callout: null,
      thenInstruction:
        'Run after applying your Stage 3 bullet edits, then export a single-column searchable PDF.',
      usesJobAds: false,
      supportsTwoTurn: false,
    },
  ];

  function listStageMeta() {
    return STAGES.map((stage) => ({ ...stage }));
  }

  function getStageMeta(stageId) {
    return STAGES.find((s) => s.id === Number(stageId)) || null;
  }

  /**
   * Renders the prompt text for a given stage using current session parameters.
   * @param {number} stageId Stage number 1..4.
   * @param {object} session Current session values.
   * @param {object} [options] Rendering options.
   * @returns {{ stage: object, promptText: string, placeholders: object }}
   */
  function renderStagePrompt(stageId, session = {}, options = {}) {
    const stage = getStageMeta(stageId);
    if (!stage) {
      throw new Error(`Unknown stage id: ${stageId}`);
    }

    const targetRole = (session.targetRole || '').trim() || '[TARGET_ROLE_IN_ENGLISH]';
    const germanLevel = (session.germanLevel || 'B1').trim();
    const experienceYears = (session.experienceYears || '').trim();
    const cvText = (session.cvText || '').trim();
    const jobAds = Array.isArray(session.jobAds) ? session.jobAds : ['', '', ''];
    const includeCv = options.includeCvInline !== false && cvText.length > 0;

    let promptText = '';

    if (stage.id === 1) {
      const profileLine = [
        `Target role in Germany: ${targetRole}`,
        `Self-assessed German level: ${germanLevel}`,
        experienceYears ? `Total relevant experience: ${experienceYears}` : null,
      ]
        .filter(Boolean)
        .join('\n');

      promptText = [
        'Act as an experienced German hiring manager and technical/functional recruiter reviewing 80+ applications a day.',
        '',
        profileLine,
        '',
        'Review the anonymized CV below using an initial 8-second triage lens:',
        '1. Screening Verdict: Answer "Advance", "Borderline", or "Pass" for this target role and explain why in two crisp sentences.',
        '2. Three Immediate Impressions: List the top three signals (positive or negative) that jump out in the first 8 seconds.',
        '3. Recruiter Friction Points: Point out any vague job titles, missing proof of impact, unexplained timeline gaps, or formatting distractions.',
        '4. Top Three Upgrades: Recommend the three highest-leverage single-line edits that would raise interview conversion most.',
        '',
        'Rules: Do NOT rewrite my full CV yet. Do NOT invent credentials or experience that are not explicitly written below.',
        '',
        includeCv
          ? `--- ANONYMIZED CV ---\n${cvText}`
          : '--- ANONYMIZED CV ---\n[Paste your anonymized CV text here — omit phone, email, street address, and date of birth]',
      ].join('\n');
    } else if (stage.id === 2) {
      const nonEmptyAds = jobAds
        .map((ad, index) => ({ raw: String(ad || '').trim(), slot: index + 1 }))
        .filter((item) => item.raw.length > 0);

      let formattedAds = '';
      if (nonEmptyAds.length === 0) {
        formattedAds = [
          'Job Posting 1: [Paste a German or English job ad above]',
          'Job Posting 2: [Paste a second German job ad above]',
        ].join('\n\n');
      } else {
        formattedAds = nonEmptyAds
          .map((item, idx) => {
            const label = `Job Posting ${idx + 1}`;
            if (options.compactAdsPreview) {
              const snippetLine =
                item.raw
                  .split(/\r?\n/)
                  .map((l) => l.trim())
                  .find((l) => l.length >= 4) || '';
              const preview =
                snippetLine.length > 90 ? `${snippetLine.slice(0, 87)}...` : snippetLine;
              return `${label}: [Attached \u2014 ${item.raw.length} chars${preview ? ` | "${preview}"` : ''}]`;
            }
            return `${label}:\n"""\n${item.raw}\n"""`;
          })
          .join('\n\n');
      }

      const cvAttachedNote =
        includeCv && options.attachCvInStage2
          ? 'Compare the job postings below against the anonymized CV attached at the end.'
          : 'My CV is earlier in this chat. Compare the job postings below against my CV.';

      promptText = [
        'Act as a recruiter in Germany who knows standard German and English job titles across German hiring portals.',
        '',
        `Target role (in English): ${targetRole}`,
        `Current German proficiency (CEFR): ${germanLevel}`,
        '',
        cvAttachedNote,
        '',
        'German Job Postings to Benchmark:',
        formattedAds,
        '',
        'Deliver these four outputs:',
        '1. German Title Alignment: List the exact German and English job titles used across the postings above, and tell me which title best fits my actual experience.',
        '2. CV Headline Line: Write one clean headline to place under my name (German title paired with English equivalent if common in the postings).',
        '3. Five Job-Board Search Queries: Provide 5 ready-to-use search strings (German, English, and mixed) for StepStone.de, LinkedIn Germany, and XING.',
        '4. Truthful Keyword Gap Check: Group the technical skills, tools, standards, certifications, and language requirements across these postings into: "Already Proven in CV", "Needs Clearer Phrasing", and "Missing (do not add unless genuinely true)".',
        includeCv && options.attachCvInStage2
          ? `\n--- ANONYMIZED CV ---\n${cvText}`
          : '\n--- ANONYMIZED CV (only paste here if starting a new chat) ---\n[Optional if continuing the Stage 1 chat]',
      ].join('\n');
    } else if (stage.id === 3) {
      const answers = options.answers || session.stage3Answers || {};
      const answerEntries = Object.entries(answers).filter(([, v]) => String(v || '').trim().length > 0);
      const basePrompt = [
        'Examine only the experience bullet points from my two most recent positions in my CV.',
        '',
        'Phase 1 — Classify & Interview (wait for my answers before rewriting):',
        '- Label every bullet as either [Duty] (describes routine responsibility) or [Outcome] (proves measurable change or scale).',
        '- For each bullet lacking concrete scope or numbers, ask 1-2 short, specific questions to uncover metrics I can truthfully stand behind in an interview (e.g., ticket/order volume, team size, budget, turnaround reduction, uptime, revenue/cost impact, CAD drawings, deployments per week).',
        '- Output ALL Phase 1 classifications and questions together, then STOP and wait for my reply. Never invent or guess numbers.',
        '',
        'Phase 2 — Evidence-Backed Rewrite (run only after I reply with numbers):',
        '- Rewrite every bullet using this strict pattern: <Strong Action Verb> + <What Was Built/Led> + <Measured Outcome or Scope>.',
        '- Keep each bullet concise (maximum two lines).',
        '- For reasonable estimates, label them honestly with "approx.", "over", or "up to".',
      ];

      if (answerEntries.length > 0) {
        basePrompt.push(
          '',
          '--- MY QUANTIFICATION ANSWERS (Proceed directly to Phase 2 Rewrite) ---',
          ...answerEntries.map(([k, v]) => `- ${k}: ${String(v).trim()}`)
        );
      }

      if (includeCv && options.attachCvInStage3) {
        basePrompt.push('', `--- ANONYMIZED CV ---\n${cvText}`);
      }

      promptText = basePrompt.join('\n');
    } else if (stage.id === 4) {
      promptText = [
        'Audit my updated CV against the 10 German hiring and ATS compliance standards listed below:',
        '',
        `Target Role: ${targetRole} | German Level: ${germanLevel}`,
        '',
        'Checklist:',
        '1. Page Budget: Fits cleanly within 1-2 pages (1 page for <3 years, 2 pages max for experienced specialists).',
        '2. Chronological Order: Reverse-chronological (latest role first) across Experience and Education.',
        '3. Date Precision & Gaps: Uses consistent MM/YYYY format throughout; any gap > 3 months has a neutral one-line explanation.',
        '4. Header Alignment: Target German/English role title appears directly beneath the candidate heading.',
        '5. Role Anatomy: Each position specifies company, city/country, MM/YYYY dates, concise scope, and metric-backed bullets.',
        '6. Skills & CEFR Languages: Tools/frameworks grouped logically; languages follow CEFR notation (A1, A2, B1, B2, C1, C2, or Native).',
        '7. German Privacy & Cultural Fit: Personal contact details stay trimmed for AI review; no non-German fields (father’s name, caste, marital status, or closing "Declaration").',
        '8. Education Clarity: Degree title, institution, graduation year, and thesis/focus if recent.',
        '9. Availability & Mobility: Clear earliest start date / notice period and work authorization note if relocating.',
        '10. ATS-Safe Structure: Single-column flow, standard readable font, zero skill progress bars, zero multi-column layout tables, exported as searchable PDF.',
        '',
        'Output Format:',
        '- Return a 3-column Markdown table: | Check | Status (Pass / Needs Fix) | Exact Action to Take |',
        '- Follow the table with "Top 3 Priorities Before Applying" ranked by recruiter impact.',
        includeCv && options.attachCvInStage4 ? `\n--- ANONYMIZED CV ---\n${cvText}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    }

    return {
      stage,
      promptText,
      placeholders: {
        hasTargetRole: Boolean((session.targetRole || '').trim()),
        hasCv: Boolean(cvText),
        jobAdsAttached: jobAds.filter((a) => String(a || '').trim().length > 0).length,
        jobAdLengths: jobAds.map((a) => String(a || '').trim().length),
      },
    };
  }

  return {
    STAGES,
    listStageMeta,
    getStageMeta,
    renderStagePrompt,
  };
});
