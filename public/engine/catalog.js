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
      navLabel: '8-sec Triage',
      badgeLabel: 'Stage 1',
      title: 'First-Pass German Recruiter Triage',
      summary:
        'Simulates how a busy German hiring manager or talent recruiter skims your CV in under eight seconds before deciding to read further.',
      outcomeLead: 'You receive',
      outcomeBody:
        'an instant screening verdict, three immediate impressions, credibility doubts, and your top three structural upgrades.',
      callout: null,
      thenInstruction:
        'Paste this prompt in your AI thread with your scrubbed CV attached below it, or click "Run in Backend" to generate an instant triage.',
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
        'Benchmarks real German job postings against your experience to align your CV headline, search queries, and ATS skill vocabulary.',
      outcomeLead: 'You receive',
      outcomeBody:
        'ranked German role titles, a bilingual CV header, five German job-board search strings, and a truthful keyword gap check.',
      callout: {
        tone: 'tip',
        title: 'Validate on German boards:',
        body: 'Search the suggested title on StepStone.de or LinkedIn Germany. If active listings match your actual experience, adopt that title.',
      },
      thenInstruction:
        'Paste in the same chat session so the model reuses your CV context, or run our backend parser directly.',
      usesJobAds: true,
      supportsTwoTurn: false,
    },
    {
      id: 3,
      slug: 'impact-metrics',
      navLabel: 'Impact Numbers',
      badgeLabel: 'Stage 3',
      title: 'Two-Turn Impact Quantification Coach',
      summary:
        'Upgrades passive job duties in your recent roles into measurable results using a structured two-turn interview—never fabricated metrics.',
      outcomeLead: 'You receive',
      outcomeBody:
        'targeted quantification questions first; once you answer, each bullet is rewritten with concrete scale, speed, volume, or savings.',
      callout: {
        tone: 'guardrail',
        title: 'Zero metric fabrication:',
        body: 'Only use real figures or defensible interview-ready approximations prefixed with "approx." or "over".',
      },
      thenInstruction:
        'Paste into your active AI chat and answer its questions—or answer directly in our built-in Stage 3 coach below.',
      usesJobAds: false,
      supportsTwoTurn: true,
    },
    {
      id: 4,
      slug: 'german-compliance',
      navLabel: 'DE Format Audit',
      badgeLabel: 'Stage 4',
      title: 'German Market & ATS Compliance Check',
      summary:
        'Audits your updated CV against 10 concrete German recruiter, formatting, CEFR language, and ATS parsing standards.',
      outcomeLead: 'You receive',
      outcomeBody:
        'a Pass / Needs Fix scorecard across all 10 German standards plus the three highest-priority changes before exporting to PDF.',
      callout: null,
      thenInstruction:
        'Run at the end of the same chat once your Stage 3 bullet upgrades are applied, then export your final PDF.',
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
      const formattedAds = jobAds
        .map((ad, index) => {
          const cleaned = String(ad || '').trim();
          const label = `Posting ${index + 1}${index === 2 ? ' (Optional)' : ''}`;
          if (!cleaned) {
            return `${label}: [Paste German or English job advertisement from StepStone / LinkedIn DE / XING here]`;
          }
          if (options.compactAdsPreview) {
            return `${label}: [Attached — ${cleaned.length} characters ready for analysis]`;
          }
          return `${label}:\n"""\n${cleaned}\n"""`;
        })
        .join('\n\n');

      promptText = [
        'Using my CV from this session and the German job market postings below, map my profile to accurate German role terminology.',
        '',
        `Intended target role: ${targetRole}`,
        `Current German proficiency: ${germanLevel}`,
        '',
        'Job Advertisements for Benchmarking:',
        formattedAds,
        '',
        'Deliver the following four outputs:',
        '1. German Title Alignment: Identify the 2-3 most accurate German/English job titles used across these postings and indicate which aligns best with my verified background.',
        '2. Bilingual CV Headline: Draft one clean header title combining the German market title and English equivalent (e.g., "Projektleiter Operations / Operations Project Lead").',
        '3. Five Job-Board Search Queries: Provide 5 ready-to-use search strings (German, English, and mixed) tailored for StepStone, LinkedIn Germany, and XING.',
        '4. Truthful Keyword Gap Check: Compare tools, standards, certifications, and domain phrases across the postings against my CV. Group into "Already Proven", "Needs Clearer Phrasing", and "Genuine Skill Gap (do not claim unless true)".',
        includeCv && options.attachCvInStage2 ? `\n--- ANONYMIZED CV ---\n${cvText}` : '',
      ]
        .filter(Boolean)
        .join('\n');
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
