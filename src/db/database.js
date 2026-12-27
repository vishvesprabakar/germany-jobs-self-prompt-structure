const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const VALID_GERMAN_LEVELS = new Set(['None', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Native']);

/**
 * SQLite persistence repository for prompt sessions and stage execution logs.
 */
class WorkbenchDatabase {
  /**
   * @param {string} dbPath Path to SQLite file or ':memory:'.
   */
  constructor(dbPath) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.#initSchema();
  }

  #initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        target_role TEXT NOT NULL DEFAULT '',
        german_level TEXT NOT NULL DEFAULT 'B1',
        experience_years TEXT NOT NULL DEFAULT '',
        cv_text TEXT NOT NULL DEFAULT '',
        redaction_report_json TEXT NOT NULL DEFAULT '{}',
        job_ads_json TEXT NOT NULL DEFAULT '["","",""]',
        stage3_answers_json TEXT NOT NULL DEFAULT '{}',
        completed_stages_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS stage_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
        stage_id INTEGER NOT NULL,
        turn INTEGER NOT NULL DEFAULT 1,
        engine TEXT NOT NULL,
        rendered_prompt TEXT NOT NULL,
        response_markdown TEXT NOT NULL,
        structured_json TEXT NOT NULL DEFAULT '{}',
        interaction_id TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_stage_runs_session_stage
        ON stage_runs(session_id, stage_id, id DESC);
    `);
  }

  /**
   * Creates a new workbench session with optional initial attributes.
   * @param {object} initial Initial session values.
   * @returns {object} Serialized session object.
   */
  createSession(initial = {}) {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const targetRole = String(initial.targetRole || '').slice(0, 100).trim();
    const germanLevel = VALID_GERMAN_LEVELS.has(initial.germanLevel) ? initial.germanLevel : 'B1';
    const experienceYears = String(initial.experienceYears || '').slice(0, 20).trim();
    const cvText = String(initial.cvText || '').slice(0, 60000);
    const jobAds = normalizeJobAds(initial.jobAds);

    const stmt = this.db.prepare(`
      INSERT INTO sessions (
        id, target_role, german_level, experience_years, cv_text,
        redaction_report_json, job_ads_json, stage3_answers_json,
        completed_stages_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      targetRole,
      germanLevel,
      experienceYears,
      cvText,
      JSON.stringify(initial.redactionReport || {}),
      JSON.stringify(jobAds),
      JSON.stringify(initial.stage3Answers || {}),
      JSON.stringify(normalizeCompletedStages(initial.completedStages)),
      now,
      now
    );

    return this.getSession(id);
  }

  /**
   * Fetches a session by ID along with its recent stage runs.
   * @param {string} id Session UUID.
   * @returns {object|null} Session record or null when missing.
   */
  getSession(id) {
    if (!id || typeof id !== 'string') return null;
    const row = this.db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
    if (!row) return null;
    return this.#hydrateSession(row);
  }

  /**
   * Updates mutable session fields and returns the refreshed record.
   * @param {string} id Session UUID.
   * @param {object} patch Fields to merge into the session.
   * @returns {object|null} Updated session or null if not found.
   */
  updateSession(id, patch = {}) {
    const existing = this.getSession(id);
    if (!existing) return null;

    const nextTargetRole =
      patch.targetRole !== undefined
        ? String(patch.targetRole).slice(0, 100).trim()
        : existing.targetRole;
    const nextGermanLevel =
      patch.germanLevel !== undefined && VALID_GERMAN_LEVELS.has(patch.germanLevel)
        ? patch.germanLevel
        : existing.germanLevel;
    const nextExperienceYears =
      patch.experienceYears !== undefined
        ? String(patch.experienceYears).slice(0, 20).trim()
        : existing.experienceYears;
    const nextCvText =
      patch.cvText !== undefined ? String(patch.cvText).slice(0, 60000) : existing.cvText;
    const nextRedactionReport =
      patch.redactionReport !== undefined ? patch.redactionReport : existing.redactionReport;
    const nextJobAds =
      patch.jobAds !== undefined ? normalizeJobAds(patch.jobAds) : existing.jobAds;
    const nextStage3Answers =
      patch.stage3Answers !== undefined && typeof patch.stage3Answers === 'object'
        ? patch.stage3Answers
        : existing.stage3Answers;
    const nextCompletedStages =
      patch.completedStages !== undefined
        ? normalizeCompletedStages(patch.completedStages)
        : existing.completedStages;

    const now = new Date().toISOString();
    this.db
      .prepare(`
        UPDATE sessions SET
          target_role = ?,
          german_level = ?,
          experience_years = ?,
          cv_text = ?,
          redaction_report_json = ?,
          job_ads_json = ?,
          stage3_answers_json = ?,
          completed_stages_json = ?,
          updated_at = ?
        WHERE id = ?
      `)
      .run(
        nextTargetRole,
        nextGermanLevel,
        nextExperienceYears,
        nextCvText,
        JSON.stringify(nextRedactionReport || {}),
        JSON.stringify(nextJobAds),
        JSON.stringify(nextStage3Answers || {}),
        JSON.stringify(nextCompletedStages),
        now,
        id
      );

    return this.getSession(id);
  }

  /**
   * Marks or unmarks a stage ID (1..4) as completed for a session.
   * @param {string} id Session UUID.
   * @param {number} stageId Stage number 1-4.
   * @param {boolean} completed Completion flag.
   * @returns {object|null} Updated session or null if not found.
   */
  setStageCompleted(id, stageId, completed = true) {
    const session = this.getSession(id);
    if (!session) return null;
    const set = new Set(session.completedStages);
    if (completed) {
      set.add(stageId);
    } else {
      set.delete(stageId);
    }
    return this.updateSession(id, { completedStages: Array.from(set).sort((a, b) => a - b) });
  }

  /**
   * Deletes a session and cascades to its stage runs.
   * @param {string} id Session UUID.
   * @returns {boolean} True if a record was removed.
   */
  deleteSession(id) {
    const res = this.db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
    return res.changes > 0;
  }

  /**
   * Persists a stage execution output record.
   * @param {object} run Execution output metadata and markdown.
   * @returns {object} Inserted stage run record.
   */
  saveStageRun(run) {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO stage_runs (
        session_id, stage_id, turn, engine, rendered_prompt,
        response_markdown, structured_json, interaction_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const info = stmt.run(
      run.sessionId,
      run.stageId,
      run.turn || 1,
      run.engine,
      run.renderedPrompt,
      run.responseMarkdown,
      JSON.stringify(run.structured || {}),
      run.interactionId || null,
      now
    );

    const row = this.db.prepare('SELECT * FROM stage_runs WHERE id = ?').get(info.lastInsertRowid);
    return hydrateRun(row);
  }

  /**
   * Lists stage execution history for a session, newest first.
   * @param {string} sessionId Session UUID.
   * @returns {Array<object>} Stage runs.
   */
  listStageRuns(sessionId) {
    const rows = this.db
      .prepare('SELECT * FROM stage_runs WHERE session_id = ? ORDER BY id DESC LIMIT 40')
      .all(sessionId);
    return rows.map(hydrateRun);
  }

  /**
   * Returns the most recent stage run for a specific session + stage + optional turn.
   * @param {string} sessionId Session UUID.
   * @param {number} stageId Stage ID 1..4.
   * @param {number|null} turn Optional turn filter.
   * @returns {object|null} Latest matching run.
   */
  getLatestStageRun(sessionId, stageId, turn = null) {
    const row =
      turn !== null
        ? this.db
            .prepare(
              'SELECT * FROM stage_runs WHERE session_id = ? AND stage_id = ? AND turn = ? ORDER BY id DESC LIMIT 1'
            )
            .get(sessionId, stageId, turn)
        : this.db
            .prepare(
              'SELECT * FROM stage_runs WHERE session_id = ? AND stage_id = ? ORDER BY id DESC LIMIT 1'
            )
            .get(sessionId, stageId);
    return row ? hydrateRun(row) : null;
  }

  /**
   * Closes the SQLite database connection.
   */
  close() {
    this.db.close();
  }

  #hydrateSession(row) {
    return {
      id: row.id,
      targetRole: row.target_role,
      germanLevel: row.german_level,
      experienceYears: row.experience_years,
      cvText: row.cv_text,
      redactionReport: safeParseJson(row.redaction_report_json, {}),
      jobAds: normalizeJobAds(safeParseJson(row.job_ads_json, ['', '', ''])),
      stage3Answers: safeParseJson(row.stage3_answers_json, {}),
      completedStages: normalizeCompletedStages(safeParseJson(row.completed_stages_json, [])),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      runs: this.listStageRuns(row.id),
    };
  }
}

function hydrateRun(row) {
  return {
    id: row.id,
    sessionId: row.session_id,
    stageId: row.stage_id,
    turn: row.turn,
    engine: row.engine,
    renderedPrompt: row.rendered_prompt,
    responseMarkdown: row.response_markdown,
    structured: safeParseJson(row.structured_json, {}),
    interactionId: row.interaction_id || null,
    createdAt: row.created_at,
  };
}

function normalizeJobAds(raw) {
  const arr = Array.isArray(raw) ? raw : [];
  return [0, 1, 2].map((idx) => String(arr[idx] || '').slice(0, 18000));
}

function normalizeCompletedStages(raw) {
  if (!Array.isArray(raw)) return [];
  const valid = raw
    .map((n) => Number.parseInt(n, 10))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 4);
  return Array.from(new Set(valid)).sort((a, b) => a - b);
}

function safeParseJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

module.exports = { WorkbenchDatabase, VALID_GERMAN_LEVELS };
