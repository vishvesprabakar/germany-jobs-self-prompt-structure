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
   * PII redactor & German CV hygiene scanner.
   * Strips personal contact details before prompts are stored or sent to external AI tools,
   * and flags non-German resume conventions (e.g., family details, declarations, ID numbers).
   */

  const REDACTED_TOKEN_RE = /\[REDACTED_[A-Z_]+\]/g;
  const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
  const PHONE_RE =
    /(?:(?:\+|00)\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){2,4}\d{2,6}/g;
  const GERMAN_STREET_RE =
    /\b[A-ZÄÖÜ][A-Za-zäöüßÄÖÜ.-]{2,32}(?:straße|strasse|str\.|weg|platz|allee|gasse|ring|damm|ufer|street|st\.|avenue|ave\.|road|rd\.)\s*\d{1,4}[a-zA-Z]?\b/gi;
  const GERMAN_PLZ_CITY_RE = /\b(?:D-)?\d{5}\s+[A-ZÄÖÜ][A-Za-zäöüßÄÖÜ-]{2,28}\b/g;
  const DOB_LINE_RE =
    /\b(?:date\s+of\s+birth|birth\s*date|dob|born(?:\s+on)?|geburtsdatum|geboren(?:\s+am)?)\s*[:\-–]\s*[^\n,;|\]]+/gi;
  const GOV_ID_RE =
    /\b(?:passport\s*(?:no\.?|number|#)?|reisepass|steuer-?id|tax\s*id|ssn|aadhaar|pan\s*card|national\s*id)\s*[:\-–]?\s*[A-Z0-9-]{4,20}/gi;

  const NON_GERMAN_FIELD_CHECKS = [
    {
      key: 'family_details',
      pattern: /\b(?:father(?:'s)?\s*name|mother(?:'s)?\s*name|husband(?:'s)?\s*name|parent(?:'s)?\s*name)\b/i,
      message: 'Remove parent/spouse names — German CVs never include family lineage.',
    },
    {
      key: 'caste_religion',
      pattern: /\b(?:caste|religion|faith|sect)\b/i,
      message: 'Remove religion/caste fields — protected under Germany’s AGG anti-discrimination law.',
    },
    {
      key: 'marital_status',
      pattern: /\b(?:marital\s*status|familienstand|unmarried|single|married|widowed)\b/i,
      message: 'Marital status is outdated on modern German CVs and should be omitted.',
    },
    {
      key: 'declaration',
      pattern: /\b(?:i\s+hereby\s+declare|declaration\s*:|truthful\s+to\s+the\s+best\s+of\s+my\s+knowledge)\b/i,
      message: 'Remove formal closing "Declaration" paragraphs; German CVs end cleanly after skills/languages or a simple date.',
    },
    {
      key: 'nationality_gender',
      pattern: /\b(?:gender\s*:|sex\s*:|male\s*\/\s*female|staatsangehörigkeit)\b/i,
      message: 'Gender is not expected; only mention visa/work authorization succinctly if helpful (e.g., EU Blue Card eligible).',
    },
  ];

  /**
   * Redacts sensitive personal identifiers from CV text and returns a structured report.
   * @param {string} rawText Raw CV text pasted by the user.
   * @returns {{ sanitizedText: string, stats: object, warnings: Array<object> }}
   */
  function sanitizeCvText(rawText) {
    const input = String(rawText || '');
    if (!input.trim()) {
      return {
        sanitizedText: '',
        stats: {
          emails: 0,
          phones: 0,
          addresses: 0,
          dobs: 0,
          idNumbers: 0,
          totalRedacted: 0,
        },
        warnings: [],
      };
    }

    let emails = 0;
    let phones = 0;
    let addresses = 0;
    let dobs = 0;
    let idNumbers = 0;

    // Preserve previously redacted placeholders verbatim so sanitization is strictly idempotent.
    const preservedTokens = [];
    let text = input.replace(REDACTED_TOKEN_RE, (token) => {
      const idx = preservedTokens.push(token) - 1;
      return `\u0000KEEP_${idx}\u0000`;
    });

    text = text.replace(EMAIL_RE, () => {
      emails += 1;
      return '[REDACTED_EMAIL]';
    });

    text = text.replace(DOB_LINE_RE, () => {
      dobs += 1;
      return '[REDACTED_DOB]';
    });

    text = text.replace(GOV_ID_RE, () => {
      idNumbers += 1;
      return '[REDACTED_ID]';
    });

    text = text.replace(GERMAN_STREET_RE, () => {
      addresses += 1;
      return '[REDACTED_STREET]';
    });

    text = text.replace(GERMAN_PLZ_CITY_RE, () => {
      addresses += 1;
      return '[REDACTED_CITY_PLZ]';
    });

    // Guard against matching date ranges like "01/2021 - 03/2024" or years "2020-2023" as phone numbers.
    text = text.replace(PHONE_RE, (match) => {
      const digitsOnly = match.replace(/\D/g, '');
      if (digitsOnly.length < 8 || digitsOnly.length > 15) return match;
      if (/^(?:19|20)\d{2}(?:19|20)\d{2}$/.test(digitsOnly)) return match;
      if (/^\d{2}(?:19|20)\d{2}\d{2}(?:19|20)\d{2}$/.test(digitsOnly)) return match;
      phones += 1;
      return '[REDACTED_PHONE]';
    });

    text = text.replace(/\u0000KEEP_(\d+)\u0000/g, (_, idx) => preservedTokens[Number(idx)] || '');

    const warnings = [];
    for (const check of NON_GERMAN_FIELD_CHECKS) {
      if (check.pattern.test(input)) {
        warnings.push({ code: check.key, message: check.message });
      }
    }

    const totalRedacted = emails + phones + addresses + dobs + idNumbers;
    return {
      sanitizedText: text.trim(),
      stats: {
        emails,
        phones,
        addresses,
        dobs,
        idNumbers,
        totalRedacted,
      },
      warnings,
    };
  }

  return { sanitizeCvText };
});
