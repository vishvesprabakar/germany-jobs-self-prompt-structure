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
    // English general & job-ad boilerplate
    'and', 'the', 'for', 'with', 'from', 'that', 'this', 'your', 'you', 'our', 'are', 'will',
    'have', 'has', 'had', 'been', 'being', 'into', 'over', 'such', 'more', 'most', 'very',
    'able', 'work', 'working', 'team', 'teams', 'role', 'position', 'job', 'experience',
    'years', 'year', 'including', 'strong', 'good', 'skills', 'skill', 'knowledge', 'using',
    'across', 'within', 'also', 'well', 'both', 'must', 'should', 'would', 'could', 'about',
    'what', 'why', 'how', 'who', 'where', 'when', 'all', 'any', 'but', 'not', 'can', 'may',
    'one', 'two', 'three', 'new', 'high', 'best', 'great', 'part', 'full', 'time', 'per',
    'like', 'make', 'take', 'help', 'keep', 'end', 'own', 'key', 'etc', 'via', 'based',
    'plus', 'ideal', 'preferred', 'required', 'requirement', 'requirements', 'qualification',
    'qualifications', 'responsibility', 'responsibilities', 'description', 'overview', 'summary',
    'looking', 'seeking', 'join', 'build', 'develop', 'development', 'support', 'manage',
    'create', 'ensure', 'deliver', 'drive', 'lead', 'close', 'closely', 'stakeholder', 'stakeholders',
    'customer', 'customers', 'client', 'clients', 'company', 'business', 'organization', 'product',
    'service', 'services', 'solution', 'solutions', 'system', 'systems', 'process', 'processes',
    'project', 'projects', 'data', 'environment', 'modern', 'dynamic', 'international', 'culture',
    'growth', 'learning', 'training', 'opportunity', 'opportunities', 'equal', 'gender', 'apply',
    'application', 'applications', 'resume', 'cv', 'cover', 'letter', 'please', 'send', 'salary',
    'bonus', 'compensation', 'benefit', 'benefits', 'vacation', 'holiday', 'holidays', 'pension',
    'health', 'insurance', 'flexible', 'hours', 'week', 'month', 'annual', 'contract', 'permanent',
    'hybrid', 'remote', 'office', 'home', 'onsite', 'location', 'berlin', 'munich', 'hamburg',
    'frankfurt', 'stuttgart', 'cologne', 'düsseldorf', 'germany', 'deutschland', 'english', 'german',
    'language', 'languages', 'fluent', 'proficient', 'proficiency', 'native', 'degree', 'bachelor',
    'master', 'university', 'field', 'related', 'relevant', 'proven', 'ability', 'hands-on',
    'excellent', 'effective', 'written', 'verbal', 'communication', 'collaborate', 'collaboration',
    'cross-functional', 'fast-paced', 'startup', 'enterprise', 'world', 'global', 'people', 'day',
    'days', 'posted', 'ago', 'save', 'share', 'skip', 'main', 'content', 'full-time', 'part-time',
    'seek', 'build', 'resilient', 'scale', 'clean', 'architecture', 'design', 'software', 'tools',
    'tool', 'platform', 'engineering', 'engineer', 'developer', 'senior', 'junior', 'specialist',
    'manager', 'analyst', 'lead', 'head', 'm/f/d', 'f/m/d', 'd/m/w', 'w/m/d', 'm/w/d', 'genders',
    // German general & job-ad boilerplate
    'und', 'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einer', 'einem', 'einen',
    'mit', 'für', 'von', 'auf', 'aus', 'bei', 'nach', 'über', 'unter', 'oder', 'als', 'auch',
    'sich', 'sind', 'wird', 'werden', 'haben', 'hat', 'kann', 'können', 'sehr', 'gut', 'gute',
    'guten', 'sowie', 'durch', 'zur', 'zum', 'im', 'in', 'an', 'am', 'zu', 'wir', 'sie', 'ihr',
    'ihre', 'unser', 'unsere', 'unserer', 'unserem', 'deine', 'dein', 'deiner', 'deinem', 'bereich',
    'aufgaben', 'aufgabe', 'profil', 'erfahrung', 'erfahrungen', 'kenntnisse', 'kenntnissen',
    'team', 'arbeit', 'arbeiten', 'vollzeit', 'teilzeit', 'ab', 'sofort', 'gesucht', 'suchen',
    'bieten', 'erwarten', 'wünschen', 'vorteil', 'wäre', 'idealerweise', 'mindestens', 'jahre',
    'jahren', 'jahr', 'abgeschlossenes', 'abgeschlossene', 'studium', 'ausbildung', 'vergleichbare',
    'qualifikation', 'qualifikationen', 'voraussetzungen', 'berufserfahrung', 'relevante',
    'fundierte', 'umfassende', 'praktische', 'ausgeprägte', 'hohe', 'hohes', 'eigenverantwortlich',
    'selbstständig', 'teamfähig', 'teamfähigkeit', 'kommunikationsstark', 'analytisch',
    'strukturiert', 'arbeitsweise', 'lösungsorientiert', 'flexibel', 'homeoffice', 'standort',
    'arbeitsort', 'münchen', 'köln', 'gehalt', 'urlaub', 'urlaubstagen', 'weiterbildung',
    'betriebliche', 'altersvorsorge', 'festanstellung', 'unbefristet', 'befristet', 'bewerbung',
    'bewerben', 'jetzt', 'lebenslauf', 'anschreiben', 'eintrittstermin', 'kündigungsfrist',
    'gehaltsvorstellung', 'deutsch', 'englisch', 'sprache', 'sprachen', 'fließend',
    'verhandlungssicher', 'wort', 'schrift', 'gmbh', 'ag', 'kg', 'ohg', 'se', 'inc', 'ltd',
    'uns', 'dich', 'dir', 'du', 'dich', 'wie', 'was', 'wo', 'wann', 'warum', 'dass', 'daß',
    'nicht', 'kein', 'keine', 'keinen', 'nur', 'noch', 'schon', 'hier', 'dabei', 'dazu', 'damit',
    'mehr', 'alle', 'alles', 'bspw', 'z.b', 'bzw', 'u.a', 'd.h', 'ca', 'inkl', 'evtl', 'ggf',
    'kunden', 'partner', 'projekte', 'prozesse', 'lösungen', 'systeme', 'daten', 'entwicklung',
    'zusammenarbeit', 'abteilung', 'verantwortung', 'übernimmst', 'gestaltest', 'unterstützt',
    'arbeitest', 'bringst', 'freust', 'bekommst', 'erwartet', 'jobrad', 'deutschlandticket',
    'obst', 'kaffee', 'events', 'firma', 'unternehmen', 'stellenbeschreibung', 'stellenausschreibung',
    'all', 'f/m', 'm/f', 'm/w', 'w/m', 'd/f/m', 'gn',
  ]);

  const ROLE_TITLE_MAP = [
    {
      match: /mechanical|cad\s*design|solidworks|catia|konstrukt|maschinenbau/i,
      german: ['Konstruktionsingenieur (m/w/d)', 'Maschinenbauingenieur (m/w/d)', 'Entwicklungsingenieur Mechanik (m/w/d)'],
      searches: ['"Konstruktionsingenieur" OR "Maschinenbauingenieur"', '"Mechanical Engineer" OR "CAD" (SolidWorks OR CATIA)'],
    },
    {
      match: /electrical|electronics|embedded|hardware|pcb|elektro|elektronik/i,
      german: ['Elektroingenieur (m/w/d)', 'Hardwareentwickler (m/w/d)', 'Embedded Systems Engineer (m/w/d)'],
      searches: ['"Elektroingenieur" OR "Electrical Engineer"', '"Hardwareentwickler" OR "Embedded"'],
    },
    {
      match: /mechatron|automation|plc|sps|robotics|robotik|controls/i,
      german: ['Automatisierungsingenieur (m/w/d)', 'SPS-Programmierer (m/w/d)', 'Mechatronik-Ingenieur (m/w/d)'],
      searches: ['"Automatisierungsingenieur" OR "Automation Engineer"', '"SPS" OR "TIA Portal" OR "PLC"'],
    },
    {
      match: /manufacturing|production|industrial|process\s*engineer|fertigung|produktion/i,
      german: ['Fertigungsingenieur (m/w/d)', 'Produktionsingenieur (m/w/d)', 'Prozessingenieur (m/w/d)'],
      searches: ['"Fertigungsingenieur" OR "Produktionsingenieur"', '"Process Engineer" OR "Prozessingenieur" Lean'],
    },
    {
      match: /quality|qa\b|qualitäts|iso\s*9001|fmea/i,
      german: ['Qualitätsingenieur (m/w/d)', 'Qualitätsmanager (m/w/d)', 'Quality Assurance Engineer (m/w/d)'],
      searches: ['"Qualitätsingenieur" OR "Qualitätsmanager"', '"Quality Engineer" ISO 9001 OR FMEA'],
    },
    {
      match: /data\s*engineer|etl|spark|airflow|databricks|snowflake/i,
      german: ['Data Engineer (m/w/d)', 'Datenbankentwickler (m/w/d)', 'Big Data Engineer (m/w/d)'],
      searches: ['"Data Engineer" Python OR SQL OR Spark', '"Data Engineer" Snowflake OR Databricks OR Airflow'],
    },
    {
      match: /data\s*analy|business\s*intel|bi\s*analy|datenanaly/i,
      german: ['Data Analyst (m/w/d)', 'Business Intelligence Analyst (m/w/d)', 'Datenanalyst (m/w/d)'],
      searches: ['"Data Analyst" OR "Datenanalyst" SQL', '"Business Intelligence" "Power BI" OR Tableau'],
    },
    {
      match: /frontend|react|angular|vue|ui\s*engineer|web\s*developer/i,
      german: ['Frontend-Entwickler (m/w/d)', 'Webentwickler (m/w/d)', 'Frontend Engineer (m/w/d)'],
      searches: ['"Frontend-Entwickler" OR "Frontend Developer"', 'React OR Angular TypeScript Germany'],
    },
    {
      match: /backend|node|java|python|software\s*engineer|software\s*dev|full\s*stack|entwickler/i,
      german: ['Softwareentwickler (m/w/d)', 'Backend-Entwickler (m/w/d)', 'Software Engineer (m/w/d)'],
      searches: ['"Softwareentwickler" OR "Backend Developer"', '"Software Engineer" Python OR Java OR Node'],
    },
    {
      match: /devops|cloud|site\s*reliability|sre\b|platform\s*engineer|kubernetes/i,
      german: ['DevOps Engineer (m/w/d)', 'Cloud Engineer (m/w/d)', 'Platform Engineer (m/w/d)'],
      searches: ['"DevOps Engineer" Kubernetes OR Terraform', '"Cloud Engineer" AWS OR Azure'],
    },
    {
      match: /cyber|security|infosec|soc\b|pentest|sicherheit/i,
      german: ['IT-Security Engineer (m/w/d)', 'Informationssicherheitsbeauftragter (m/w/d)', 'Cyber Security Analyst (m/w/d)'],
      searches: ['"IT-Security" OR "Cyber Security" Engineer', '"ISO 27001" OR "SIEM" Germany'],
    },
    {
      match: /sysadmin|system\s*admin|it\s*support|service\s*desk|network|netzwerk/i,
      german: ['Systemadministrator (m/w/d)', 'IT-Systemadministrator (m/w/d)', 'IT Support Specialist (m/w/d)'],
      searches: ['"Systemadministrator" OR "IT Administrator"', '"IT Support" OR "Netzwerkadministrator"'],
    },
    {
      match: /sap\b|erp\b|s\/4hana/i,
      german: ['SAP-Berater (m/w/d)', 'SAP Consultant (m/w/d)', 'ERP-Anwendungsbetreuer (m/w/d)'],
      searches: ['"SAP Berater" OR "SAP Consultant"', '"S/4HANA" OR "SAP" Germany'],
    },
    {
      match: /product\s*manager|product\s*owner|produktmanager/i,
      german: ['Produktmanager (m/w/d)', 'Product Owner (m/w/d)', 'Technical Product Manager (m/w/d)'],
      searches: ['"Product Manager" OR "Produktmanager"', '"Product Owner" Agile OR Scrum'],
    },
    {
      match: /project\s*manager|projektleiter|projektmanager|operations|supply\s*chain|logistics|logistik|einkauf|procurement/i,
      german: ['Projektleiter (m/w/d)', 'Projektmanager (m/w/d)', 'Operations Manager (m/w/d)'],
      searches: ['"Projektleiter" OR "Projektmanager"', '"Operations Manager" OR "Supply Chain"'],
    },
    {
      match: /finance|accountant|controller|controlling|buchhalt|audit|tax|steuer/i,
      german: ['Controller (m/w/d)', 'Bilanzbuchhalter (m/w/d)', 'Finance Manager (m/w/d)'],
      searches: ['"Controller" OR "Financial Controller" HGB OR IFRS', '"Buchhalter" OR "Accountant" DATEV OR SAP'],
    },
  ];

  // Curated skill/tool/standard dictionary so multi-word and short tokens match reliably across DACH ads.
  const KNOWN_SKILLS = [
    // Software / Cloud / DevOps / Data
    'Node.js', 'TypeScript', 'JavaScript', 'Python', 'Java', 'Spring Boot', 'C++', 'C#', '.NET',
    'Golang', 'Rust', 'PHP', 'SQL', 'NoSQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis',
    'Oracle', 'MS SQL', 'GraphQL', 'REST', 'REST APIs', 'gRPC', 'Microservices', 'Kafka',
    'RabbitMQ', 'Docker', 'Kubernetes', 'Terraform', 'Ansible', 'Helm', 'AWS', 'Azure',
    'GCP', 'Google Cloud', 'Linux', 'Git', 'GitHub Actions', 'GitLab CI', 'Jenkins', 'CI/CD',
    'Prometheus', 'Grafana', 'Datadog', 'ELK', 'OpenTelemetry', 'Jest', 'Vitest', 'Playwright',
    'Cypress', 'Selenium', 'JUnit', 'Pytest', 'React', 'Angular', 'Vue.js', 'Next.js',
    'HTML', 'CSS', 'Tailwind', 'Airflow', 'dbt', 'Snowflake', 'Databricks', 'Spark',
    'BigQuery', 'Power BI', 'Tableau', 'Looker', 'ETL', 'SAP', 'SAP S/4HANA', 'ABAP',
    'Salesforce', 'ServiceNow', 'Jira', 'Confluence', 'Scrum', 'Kanban', 'Agile', 'DevOps',
    'Terraform', 'OAuth', 'ISO 27001', 'SOC 2', 'GDPR', 'DSGVO',
    // Mechanical / Electrical / Industrial / Manufacturing / QA
    'SolidWorks', 'CATIA', 'AutoCAD', 'Siemens NX', 'Creo', 'Inventor', 'Fusion 360',
    'ANSYS', 'ABAQUS', 'MATLAB', 'Simulink', 'FEM', 'FEA', 'CFD', 'GD&T', 'DFM', 'DFA',
    'FMEA', 'DFMEA', 'PFMEA', 'APQP', 'PPAP', 'SPC', 'MSA', '8D', 'Six Sigma', 'Lean',
    'Kaizen', 'VSM', 'DIN', 'ISO 9001', 'ISO 13485', 'IATF 16949', 'ISO 14001', 'ASME',
    'VDA', 'CE Marking', 'EPLAN', 'TIA Portal', 'STEP 7', 'Siemens S7', 'PLC', 'SPS',
    'SCADA', 'HMI', 'MES', 'CNC', 'PCB', 'Altium', 'KiCad', 'EMC', 'EMV', 'LabVIEW',
    'CAN Bus', 'LIN', 'AUTOSAR', 'PLM', 'Teamcenter', 'Windchill', 'BOM', 'CAD', 'CAM',
    'ERP', 'HVAC', 'BIM', 'Revit', 'HVAC',
    // Finance / Business / Operations
    'Excel', 'MS Office', 'DATEV', 'HGB', 'IFRS', 'US-GAAP', 'KPI', 'OKR', 'BPMN', 'Visio',
    'Supply Chain', 'Procurement', 'Logistics', 'Incoterms', 'B2B', 'CRM',
  ];

  const GERMAN_CITIES = [
    'Berlin', 'Munich', 'München', 'Hamburg', 'Frankfurt', 'Stuttgart', 'Cologne', 'Köln',
    'Düsseldorf', 'Leipzig', 'Dresden', 'Nuremberg', 'Nürnberg', 'Hannover', 'Bremen',
    'Karlsruhe', 'Mannheim', 'Essen', 'Dortmund', 'Bonn', 'Aachen', 'Ulm', 'Augsburg',
  ];

  const TITLE_NOUN_RE = /\b(?:engineer|developer|entwickler|ingenieur|konstrukteur|analyst|datenanalyst|manager|leiter|projektleiter|projektmanager|produktmanager|architect|architekt|specialist|spezialist|consultant|berater|administrator|admin|systemadministrator|techniker|meister|planer|koordinator|controller|buchhalter|accountant|designer|tester|devops|sre|scientist|programmierer|betreuer|beauftragter|ingenieurin|entwicklerin|managerin|lead|owner)\b/i;
  const TITLE_GENDER_RE = /\(\s*(?:m\/w\/d|w\/m\/d|d\/m\/w|m\/f\/d|f\/m\/d|all genders|gn|m\/w|w\/m)\s*\)/i;
  const BOILERPLATE_TITLE_LINE_RE = /^(?:about(?:\s+the\s+job|\s+us)?|über\s+uns|job\s+description|stellenbeschreibung|stellenausschreibung|skip\s+to|apply(?:\s+now)?|jetzt\s+bewerben|save|share|posted|summary|overview|requirements|responsibilities|qualifications|benefits|what\s+we\s+offer|wir\s+bieten|deine\s+aufgaben|ihre\s+aufgaben|dein\s+profil|ihr\s+profil|contact|kontakt|location|standort|salary|gehalt|full-time|part-time|vollzeit|teilzeit|hybrid|remote)\b/i;

  const WEAK_PHRASES_RE = /^(?:responsible\s+for|worked\s+on|helped\s+with|assisted\s+(?:in|with)|handled|tasked\s+with|involved\s+in|verantwortlich\s+für|zuständig\s+für|mitgearbeitet|unterstützt)/i;
  const METRIC_RE = /(?:\d+(?:[.,]\d+)?\s*(?:%|€|\$|eur|usd|k\b|m\b|ms|sec|min|hrs?|hours?|days?|weeks?|x\b|\+)|(?:approx\.|over|more\s+than|about|up\s+to)\s+\d+)/i;
  const STRONG_VERB_RE = /^(?:architected|automated|built|consolidated|created|cut|decreased|delivered|designed|developed|drove|eliminated|engineered|established|expanded|generated|implemented|improved|increased|launched|led|migrated|modernized|negotiated|optimized|orchestrated|owned|reduced|redesigned|resolved|scaled|shipped|standardized|streamlined|upgraded|entwickelt|optimiert|reduziert|geleitet|automatisiert|implementiert|umgesetzt)/i;

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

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

  /**
   * Scores candidate lines inside a pasted job ad to pick the actual job title instead of boilerplate headers.
   * @param {string} adText Raw pasted job ad text.
   * @returns {string} Best title candidate or empty string.
   */
  function extractJobTitleFromAd(adText) {
    const lines = String(adText || '')
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter((l) => l.length >= 4 && l.length <= 95);

    let bestLine = '';
    let bestScore = 0;

    lines.slice(0, 18).forEach((line, idx) => {
      if (BOILERPLATE_TITLE_LINE_RE.test(line)) return;
      if (/^https?:\/\//i.test(line)) return;
      if (/^[-*•▪◦]\s+/.test(line)) return;
      if (/[.!?]$/.test(line) && line.split(/\s+/).length > 7) return;

      let score = 0;
      if (TITLE_GENDER_RE.test(line)) score += 6;
      if (TITLE_NOUN_RE.test(line)) score += 4;
      if (idx === 0) score += 2;
      else if (idx <= 2) score += 1;
      if (/\b(?:gmbh|ag|kg|inc\.|ltd\.|days?\s+ago|bewerber|applicants?)\b/i.test(line)) score -= 3;
      if (line.split(/\s+/).length <= 8) score += 1;

      if (score > bestScore) {
        bestScore = score;
        bestLine = line;
      }
    });

    if (bestScore >= 3) {
      // Strip trailing "— City" or " - Company" suffixes cleanly only when after separator
      return bestLine;
    }
    return '';
  }

  /**
   * Extracts structured technical skills, standards, tools, and repeated acronyms across job postings.
   * @param {Array<string>} ads Array of non-empty job ad texts.
   * @returns {Array<{ term: string, adCount: number, totalCount: number }>}
   */
  function extractJobSkills(ads) {
    const results = new Map();

    // 1. Dictionary matching for exact single- and multi-word tools/standards
    const seenSkills = new Set();
    for (const skill of KNOWN_SKILLS) {
      const key = skill.toLowerCase();
      if (seenSkills.has(key)) continue;
      seenSkills.add(key);

      const escaped = escapeRegex(skill);
      const pattern = new RegExp(`(^|[^A-Za-z0-9ÄÖÜäöüß])${escaped}($|[^A-Za-z0-9ÄÖÜäöüß])`, 'gi');
      let adCount = 0;
      let totalCount = 0;

      for (const ad of ads) {
        const matches = ad.match(pattern);
        if (matches && matches.length > 0) {
          adCount += 1;
          totalCount += matches.length;
        }
      }

      if (adCount > 0) {
        results.set(key, { term: skill, adCount, totalCount });
      }
    }

    // 2. Capture standalone Go language carefully (only when uppercase "Go" near dev context or "Golang")
    const goPattern = /\b(?:Golang|Go(?=\s*[,/;]|[\s]+(?:or|and|oder|und|microservices|services|backend|API)))/g;
    let goAds = 0;
    let goTotal = 0;
    for (const ad of ads) {
      const m = ad.match(goPattern);
      if (m && m.length > 0) {
        goAds += 1;
        goTotal += m.length;
      }
    }
    if (goAds > 0 && !results.has('go')) {
      results.set('go', { term: 'Go', adCount: goAds, totalCount: goTotal });
    }

    // 3. Also extract repeated uppercase acronyms / domain tokens (e.g. FEM, BIM, PLM, CNC, SAP modules)
    const tokenStats = new Map();
    ads.forEach((ad, adIdx) => {
      const tokens = ad.match(/\b[A-Za-zÄÖÜäöüß][A-Za-z0-9+#&./-]{1,24}\b/g) || [];
      for (const raw of tokens) {
        const cleaned = raw.replace(/^[./-]+|[.,:;!?()]+$/g, '');
        if (cleaned.length < 2) continue;
        const lower = cleaned.toLowerCase();
        if (STOP_WORDS.has(lower) || results.has(lower)) continue;
        if (/^\d+$/.test(lower)) continue;
        const isTechShape =
          /^[A-Z]{2,6}$/.test(cleaned) || // Acronyms: FEM, CFD, OPC, REST, ERP
          (/[A-Z]/.test(cleaned.slice(1)) && /[a-z]/.test(cleaned)) || // CamelCase: GitHub, FastAPI, SolidWorks
          /[+#&]/.test(cleaned); // C++, C#, GD&T
        if (!isTechShape) continue;
        if (!tokenStats.has(lower)) {
          tokenStats.set(lower, { term: cleaned, adSet: new Set(), totalCount: 0 });
        }
        const entry = tokenStats.get(lower);
        entry.adSet.add(adIdx);
        entry.totalCount += 1;
      }
    });

    for (const [lower, entry] of tokenStats.entries()) {
      if (entry.adSet.size >= 2 || (ads.length === 1 && entry.totalCount >= 1) || entry.totalCount >= 2) {
        results.set(lower, {
          term: entry.term,
          adCount: entry.adSet.size,
          totalCount: entry.totalCount,
        });
      }
    }

    return Array.from(results.values())
      .sort((a, b) => b.adCount - a.adCount || b.totalCount - a.totalCount || a.term.localeCompare(b.term))
      .slice(0, 22);
  }

  function extractLanguageRequirements(ads) {
    const found = [];
    const joined = ads.join('\n');
    const deLevels = Array.from(
      new Set(
        (joined.match(/(?:german|deutsch)[^.\n]{0,28}\b(A1|A2|B1|B2|C1|C2|native|muttersprache|fluent|fließend|verhandlungssicher)\b/gi) || [])
          .map((m) => m.match(/\b(A1|A2|B1|B2|C1|C2|native|muttersprache|fluent|fließend|verhandlungssicher)\b/i)?.[1])
          .filter(Boolean)
      )
    );
    const enLevels = Array.from(
      new Set(
        (joined.match(/(?:english|englisch)[^.\n]{0,28}\b(A1|A2|B1|B2|C1|C2|native|fluent|fließend|verhandlungssicher)\b/gi) || [])
          .map((m) => m.match(/\b(A1|A2|B1|B2|C1|C2|native|fluent|fließend|verhandlungssicher)\b/i)?.[1])
          .filter(Boolean)
      )
    );
    if (deLevels.length) found.push(`German: ${deLevels.join(' / ')}`);
    if (enLevels.length) found.push(`English: ${enLevels.join(' / ')}`);
    return found;
  }

  function extractCities(ads) {
    const joined = ads.join('\n');
    const hits = [];
    for (const city of GERMAN_CITIES) {
      if (new RegExp(`\\b${escapeRegex(city)}\\b`, 'i').test(joined)) {
        const canonical =
          city === 'München'
            ? 'Munich'
            : city === 'Köln'
              ? 'Cologne'
              : city === 'Nürnberg'
                ? 'Nuremberg'
                : city;
        if (!hits.includes(canonical)) hits.push(canonical);
      }
    }
    return hits.slice(0, 4);
  }

  function extractTopKeywords(texts) {
    return extractJobSkills(texts).map((entry) => ({
      term: entry.term,
      count: entry.totalCount,
    }));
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
      return analyzeStage2({ cv, rawTargetRole, germanLevel, jobAds });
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
    germanLevel,
    bullets,
    metricBullets,
    weakBullets,
    wordCount,
    dateInfo,
    piiReport,
  }) {
    if (!cv) {
      return {
        markdown: [
          '### Input Required: Paste Your CV',
          'Paste your plain-text CV into **Profile & CV Setup** above and click **Scrub PII & Save CV** (or click **Load sample CV & job ads**) before running the Recruiter Scan.',
        ].join('\n'),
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

  function cleanHeadlineTitle(rawTitle) {
    return String(rawTitle || '')
      .replace(TITLE_GENDER_RE, '')
      .replace(/\s*[—–|]\s*(?:Berlin|Munich|München|Hamburg|Frankfurt|Stuttgart|Cologne|Köln|Germany|Deutschland|Remote|Hybrid).*$/i, '')
      .replace(/\s*[-–]\s*[A-ZÄÖÜ][A-Za-z0-9äöüß&\s.-]{1,40}(?:GmbH|AG|KG|SE|Inc\.|Ltd\.)$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function analyzeStage2({ cv, rawTargetRole, germanLevel, jobAds }) {
    if (!rawTargetRole && jobAds.length === 0) {
      return {
        markdown: [
          '### Input Required: Target Role or Job Postings',
          'Enter a **Target role** in Profile & CV Setup or paste at least one German job advertisement below before running Stage 2.',
        ].join('\n'),
        structured: {
          needsInput: true,
          adsAnalyzed: 0,
        },
      };
    }

    // 1. Extract real titles directly from each pasted job posting
    const perAdTitles = jobAds.map((ad, idx) => {
      const detected = extractJobTitleFromAd(ad);
      return {
        slot: idx + 1,
        chars: ad.length,
        title: detected,
        cleanedTitle: detected ? cleanHeadlineTitle(detected) : '',
      };
    });

    const detectedTitles = perAdTitles.map((x) => x.cleanedTitle).filter(Boolean);
    const matchSourceText = [rawTargetRole, ...detectedTitles].filter(Boolean).join(' ');
    const matchedMapping = ROLE_TITLE_MAP.find((m) => m.match.test(matchSourceText)) || null;
    const effectiveRole = rawTargetRole || detectedTitles[0] || '';
    const cities = extractCities(jobAds);
    const languageReqs = extractLanguageRequirements(jobAds);

    // Prioritize titles actually extracted from pasted ads over generic taxonomy fallbacks
    const fallbackTitles = matchedMapping
      ? matchedMapping.german.map((t) => cleanHeadlineTitle(t))
      : effectiveRole
        ? [effectiveRole]
        : [];
    const uniqueTitles = Array.from(new Set([...detectedTitles, ...fallbackTitles])).slice(0, 5);

    // Build clean bilingual headline line
    const primaryExtracted = detectedTitles[0] || fallbackTitles[0] || effectiveRole;
    const secondaryTitle =
      rawTargetRole && primaryExtracted.toLowerCase() !== rawTargetRole.toLowerCase()
        ? rawTargetRole
        : matchedMapping
          ? cleanHeadlineTitle(matchedMapping.german[0])
          : '';
    const bilingualHeadline =
      secondaryTitle && secondaryTitle.toLowerCase() !== primaryExtracted.toLowerCase()
        ? `${primaryExtracted} / ${secondaryTitle}`
        : primaryExtracted;

    // 2. Extract real technical/domain skills from the pasted postings
    const extractedSkills = jobAds.length > 0 ? extractJobSkills(jobAds) : [];
    const cvLower = cv.toLowerCase();
    const proven = [];
    const missing = [];

    for (const sk of extractedSkills) {
      const needle = sk.term.toLowerCase();
      const skillRegex = new RegExp(`(^|[^A-Za-z0-9ÄÖÜäöüß])${escapeRegex(needle)}($|[^A-Za-z0-9ÄÖÜäöüß])`, 'i');
      const label =
        jobAds.length > 1 ? `${sk.term} (${sk.adCount}/${jobAds.length} ads)` : sk.term;
      if (cv && skillRegex.test(cvLower)) {
        proven.push(label);
      } else {
        missing.push(label);
      }
    }

    // 3. Build targeted search queries directly from extracted titles + top skills + cities
    const topSkillTerms = extractedSkills.slice(0, 2).map((s) => s.term);
    const cityClause = cities.length ? `(${cities.join(' OR ')})` : 'Germany';
    const searchStrings = Array.from(
      new Set([
        uniqueTitles.length >= 2
          ? `"${uniqueTitles[0]}" OR "${uniqueTitles[1]}"`
          : uniqueTitles[0]
            ? `"${uniqueTitles[0]}"`
            : null,
        rawTargetRole ? `"${rawTargetRole}" ${cityClause}` : null,
        ...(topSkillTerms.length && uniqueTitles[0]
          ? [`"${uniqueTitles[0]}" ${topSkillTerms.join(' ')}`]
          : []),
        ...(matchedMapping ? matchedMapping.searches : []),
        effectiveRole
          ? `"${effectiveRole}" (${germanLevel === 'None' || germanLevel === 'A1' ? '"English"' : `German ${germanLevel}`})`
          : null,
      ].filter(Boolean))
    ).slice(0, 5);

    const perAdSummaryLines = perAdTitles.map((item) =>
      item.title
        ? `- **Posting ${item.slot}** (${item.chars} chars): detected title **${item.title}**`
        : `- **Posting ${item.slot}** (${item.chars} chars): no standalone title line detected — analyzed full text for skills`
    );

    const markdown = [
      '### 1. German Title Alignment',
      jobAds.length > 0
        ? `Analyzed **${jobAds.length}** pasted job posting(s) (your German level: **${germanLevel}**):`
        : `Suggested German titles for **${effectiveRole}** (paste 1–3 real ads to verify exact local wording):`,
      ...(jobAds.length > 0 ? perAdSummaryLines : []),
      ...(uniqueTitles.length > 0
        ? ['', '**Best matching titles:**', ...uniqueTitles.slice(0, 4).map((t, i) => `${i + 1}. **${t}**`)]
        : []),
      '',
      '### 2. Recommended CV Headline',
      `\`${bilingualHeadline}\``,
      '',
      '### 3. Five Job-Board Search Queries (StepStone, LinkedIn DE, XING)',
      ...searchStrings.map((q, idx) => `${idx + 1}. \`${q}\``),
      '',
      '### 4. Truthful Skill & Language Gap Check',
      ...(languageReqs.length > 0 ? [`- **Language requirements found in ads:** ${languageReqs.join(' | ')}`] : []),
      jobAds.length === 0
        ? '- *No job postings pasted yet.* Paste 1–3 German job ads above to extract required skills and compare against your CV.'
        : extractedSkills.length === 0
          ? '- *No recognizable technical/domain skill keywords found in the pasted text.* Paste the full requirements section of each job ad, or copy the prompt into an AI chat for full semantic reading.'
          : !cv
            ? `- **Skills requested across postings (${missing.slice(0, 15).length}):** ${missing.slice(0, 15).join(', ')}. Paste your CV in Profile Setup to see which are already covered.`
            : [
                `- **Already in your CV (${proven.slice(0, 15).length}):** ${proven.slice(0, 15).join(', ') || 'None matched directly — check wording in your CV.'}`,
                `- **Missing from your CV (${missing.slice(0, 15).length}):** ${missing.slice(0, 15).join(', ') || 'All extracted skills appear in your CV.'}`,
                '- **Rule:** Only add missing skills you genuinely used in production or formal coursework.',
              ].join('\n'),
    ].join('\n');

    return {
      markdown,
      structured: {
        needsInput: false,
        bilingualHeadline,
        candidateTitles: uniqueTitles,
        perAdTitles,
        languageReqs,
        searchStrings,
        provenKeywords: proven.slice(0, 12),
        missingKeywords: missing.slice(0, 12),
        adsAnalyzed: jobAds.length,
      },
    };
  }

  function analyzeStage3({ cv, bullets, turn, answers }) {
    const targetBullets = bullets.slice(0, 8);
    if (!cv || targetBullets.length === 0) {
      const markdown = !cv
        ? [
            '### Input Required: Paste Your CV',
            'Paste your CV into **Profile & CV Setup** above (using `- ` bullet lines under your recent roles), save, and run **Step 1: Audit bullets** again.',
          ].join('\n')
        : [
            '### No Bullet Lines Detected',
            'Format your recent role responsibilities as bullet lines starting with `- `, `* `, or `• ` in the CV box above, save, and re-run **Step 1: Audit bullets**.',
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
        '### Step 1 — Bullet Audit & Quantification Questions',
        'Answer the prompts below with real figures or interview-safe estimates (`approx.`, `over`), then click **Step 2: Rewrite bullets**.',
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
          needsInput: false,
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
      '### Step 2 — Evidence-Backed Bullet Rewrites',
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
        needsInput: false,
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
          'Paste and save your CV in **Profile & CV Setup** above before running the 10-point German Format Audit.',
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
    extractJobTitleFromAd,
    extractJobSkills,
  };
});
