import crypto from 'node:crypto';
import fs from 'node:fs';
import { Pool } from 'pg';
import { ensureSampleWavFile, deleteAudioFile } from './audio.ts';
import { hashPassword } from './auth.ts';
import { DATA_DIR, PLANS, STORE_FILE, type PlanId } from './config.ts';

export type RecordingStatus = 'pending' | 'processing' | 'transcribed' | 'failed';

export type UserStatus = 'active' | 'suspended';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  plan: PlanId;
  averageGrade: string;
  school: string;
  department: string;
  level: string;
  status: UserStatus;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  plan: PlanId;
  averageGrade: string;
  school: string;
  department: string;
  level: string;
  status: UserStatus;
  isDemo: boolean;
  maxHours: number | null;
  priceDisplay: string;
  createdAt: string;
}

export interface RecordingRecord {
  id: string;
  userId: string;
  title: string;
  course: string;
  recordedDate: string;
  durationSeconds: number;
  fileName: string | null;
  mimeType: string | null;
  fileSizeBytes: number;
  status: RecordingStatus;
  studied: boolean;
  progress: number;
  createdAt: string;
  updatedAt: string;
}

export interface TranscriptRecord {
  id: string;
  recordingId: string;
  userId: string;
  content: string;
  summary: string;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  plan: PlanId;
  priceMonthlyCents: number;
  maxHours: number | null;
  status: 'active' | 'cancelled';
  startedAt: string;
  updatedAt: string;
}

export interface AdminCredentialRecord {
  email: string;
  passwordHash: string;
  updatedAt: string;
}

export interface SiteBrandingRecord {
  logoBase64: string | null;
  logoMimeType: string | null;
  announcement: string;
  updatedAt: string;
}

interface StoreShape {
  users: UserRecord[];
  recordings: RecordingRecord[];
  transcripts: TranscriptRecord[];
  subscriptions: SubscriptionRecord[];
  adminCredential?: AdminCredentialRecord | null;
  siteBranding?: SiteBrandingRecord | null;
}

const usePostgres = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);

let pgPool: Pool | null = null;
if (usePostgres) {
  const connectionString = process.env.DATABASE_URL!.trim();
  const useSsl =
    process.env.DATABASE_SSL === 'true' ||
    connectionString.includes('sslmode=require') ||
    connectionString.includes('.render.com');
  pgPool = new Pool({
    connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    max: 10,
    connectionTimeoutMillis: 15000,
  });
  pgPool.on('error', (err) => {
    console.error('Unexpected PostgreSQL pool error:', err);
  });
}

function readLocalStore(): StoreShape {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE_FILE)) {
    const empty: StoreShape = { users: [], recordings: [], transcripts: [], subscriptions: [] };
    fs.writeFileSync(STORE_FILE, JSON.stringify(empty, null, 2), 'utf-8');
    return empty;
  }
  try {
    return JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8')) as StoreShape;
  } catch {
    return { users: [], recordings: [], transcripts: [], subscriptions: [] };
  }
}

function writeLocalStore(store: StoreShape): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

export function toPublicUser(user: UserRecord): PublicUser {
  const plan = PLANS[user.plan] || PLANS.free;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    plan: user.plan,
    averageGrade: user.averageGrade,
    school: user.school || '',
    department: user.department || '',
    level: user.level || '',
    status: user.status === 'suspended' ? 'suspended' : 'active',
    isDemo: user.isDemo,
    maxHours: plan.maxHours,
    priceDisplay: plan.priceDisplay,
    createdAt: user.createdAt,
  };
}

export function getStorageMode(): 'postgres' | 'local' {
  return usePostgres ? 'postgres' : 'local';
}

let usersSchemaReady = false;
async function ensureUsersColumns(): Promise<void> {
  if (!pgPool || usersSchemaReady) return;
  try {
    await pgPool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS school TEXT NOT NULL DEFAULT ''`);
    await pgPool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS department TEXT NOT NULL DEFAULT ''`);
    await pgPool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS level TEXT NOT NULL DEFAULT ''`);
    await pgPool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'`);
    await pgPool.query(`
      DO $$ BEGIN
        ALTER TABLE users DROP CONSTRAINT IF EXISTS users_plan_check;
        ALTER TABLE users ADD CONSTRAINT users_plan_check CHECK (plan IN ('free', 'student', 'pro', 'payg'));
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$;
    `);
    await pgPool.query(`
      DO $$ BEGIN
        ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_plan_check;
        ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_plan_check CHECK (plan IN ('free', 'student', 'pro', 'payg'));
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$;
    `);
    usersSchemaReady = true;
  } catch (err) {
    console.warn('Could not auto-migrate users columns:', err);
  }
}

function mapUserRow(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    plan: (String(row.plan) in PLANS ? String(row.plan) : 'free') as PlanId,
    averageGrade: String(row.average_grade || 'A+'),
    school: String(row.school || ''),
    department: String(row.department || ''),
    level: String(row.level || ''),
    status: String(row.status) === 'suspended' ? 'suspended' : 'active',
    isDemo: Boolean(row.is_demo),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

function normalizeLocalUser(u: UserRecord): UserRecord {
  return {
    ...u,
    school: u.school || '',
    department: u.department || '',
    level: u.level || '',
    status: u.status === 'suspended' ? 'suspended' : 'active',
  };
}

// ---------- USERS ----------

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const normalized = email.trim().toLowerCase();
  if (pgPool) {
    await ensureUsersColumns();
    const res = await pgPool.query(
      `SELECT id, name, email, password_hash, plan, average_grade, school, department, level, status, is_demo, created_at, updated_at
       FROM users WHERE LOWER(email) = $1 LIMIT 1`,
      [normalized],
    );
    const row = res.rows[0];
    if (!row) return null;
    return mapUserRow(row);
  }
  const store = readLocalStore();
  const found = store.users.find((u) => u.email.toLowerCase() === normalized);
  return found ? normalizeLocalUser(found) : null;
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  if (pgPool) {
    await ensureUsersColumns();
    const res = await pgPool.query(
      `SELECT id, name, email, password_hash, plan, average_grade, school, department, level, status, is_demo, created_at, updated_at
       FROM users WHERE id = $1 LIMIT 1`,
      [id],
    );
    const row = res.rows[0];
    if (!row) return null;
    return mapUserRow(row);
  }
  const store = readLocalStore();
  const found = store.users.find((u) => u.id === id);
  return found ? normalizeLocalUser(found) : null;
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  plan?: PlanId;
  school?: string;
  department?: string;
  level?: string;
  status?: UserStatus;
  isDemo?: boolean;
}): Promise<UserRecord> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const planId: PlanId = input.plan && input.plan in PLANS ? input.plan : 'free';
  const planCfg = PLANS[planId];
  const user: UserRecord = {
    id,
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    passwordHash: input.passwordHash,
    plan: planId,
    averageGrade: 'A+',
    school: (input.school || '').trim(),
    department: (input.department || '').trim(),
    level: (input.level || '').trim(),
    status: input.status === 'suspended' ? 'suspended' : 'active',
    isDemo: Boolean(input.isDemo),
    createdAt: now,
    updatedAt: now,
  };

  if (pgPool) {
    await ensureUsersColumns();
    await pgPool.query(
      `INSERT INTO users (id, name, email, password_hash, plan, average_grade, school, department, level, status, is_demo, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        user.id,
        user.name,
        user.email,
        user.passwordHash,
        user.plan,
        user.averageGrade,
        user.school,
        user.department,
        user.level,
        user.status,
        user.isDemo,
        now,
        now,
      ],
    );
    await pgPool.query(
      `INSERT INTO subscriptions (id, user_id, plan, price_monthly_cents, max_hours, status, started_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'active', $6, $7)`,
      [crypto.randomUUID(), user.id, planId, planCfg.priceMonthlyCents, planCfg.maxHours, now, now],
    );
    return user;
  }

  const store = readLocalStore();
  store.users.push(user);
  store.subscriptions.push({
    id: crypto.randomUUID(),
    userId: user.id,
    plan: planId,
    priceMonthlyCents: planCfg.priceMonthlyCents,
    maxHours: planCfg.maxHours,
    status: 'active',
    startedAt: now,
    updatedAt: now,
  });
  writeLocalStore(store);
  return user;
}

export async function updateUser(
  userId: string,
  updates: Partial<
    Pick<UserRecord, 'name' | 'email' | 'averageGrade' | 'passwordHash' | 'plan' | 'school' | 'department' | 'level' | 'status'>
  >,
): Promise<UserRecord | null> {
  const now = new Date().toISOString();
  if (pgPool) {
    await ensureUsersColumns();
    const existing = await findUserById(userId);
    if (!existing) return null;
    const nextName = updates.name !== undefined ? updates.name.trim() : existing.name;
    const nextEmail = updates.email !== undefined ? updates.email.trim().toLowerCase() : existing.email;
    const nextGrade = updates.averageGrade !== undefined ? updates.averageGrade.trim() : existing.averageGrade;
    const nextHash = updates.passwordHash !== undefined ? updates.passwordHash : existing.passwordHash;
    const nextPlan = updates.plan !== undefined ? updates.plan : existing.plan;
    const nextSchool = updates.school !== undefined ? updates.school.trim() : existing.school;
    const nextDepartment = updates.department !== undefined ? updates.department.trim() : existing.department;
    const nextLevel = updates.level !== undefined ? updates.level.trim() : existing.level;
    const nextStatus: UserStatus =
      updates.status !== undefined
        ? updates.status === 'suspended'
          ? 'suspended'
          : 'active'
        : existing.status;

    await pgPool.query(
      `UPDATE users
       SET name = $1, email = $2, average_grade = $3, password_hash = $4, plan = $5,
           school = $6, department = $7, level = $8, status = $9, updated_at = $10
       WHERE id = $11`,
      [nextName, nextEmail, nextGrade, nextHash, nextPlan, nextSchool, nextDepartment, nextLevel, nextStatus, now, userId],
    );

    if (updates.plan !== undefined) {
      const planCfg = PLANS[nextPlan];
      await pgPool.query(
        `INSERT INTO subscriptions (id, user_id, plan, price_monthly_cents, max_hours, status, started_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, 'active', $6, $7)
         ON CONFLICT (user_id) DO UPDATE SET plan = EXCLUDED.plan, price_monthly_cents = EXCLUDED.price_monthly_cents,
           max_hours = EXCLUDED.max_hours, status = 'active', updated_at = EXCLUDED.updated_at`,
        [crypto.randomUUID(), userId, nextPlan, planCfg.priceMonthlyCents, planCfg.maxHours, now, now],
      );
    }

    return {
      ...existing,
      name: nextName,
      email: nextEmail,
      averageGrade: nextGrade,
      passwordHash: nextHash,
      plan: nextPlan,
      school: nextSchool,
      department: nextDepartment,
      level: nextLevel,
      status: nextStatus,
      updatedAt: now,
    };
  }

  const store = readLocalStore();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  const existing = normalizeLocalUser(store.users[idx]!);
  const updated: UserRecord = {
    ...existing,
    name: updates.name !== undefined ? updates.name.trim() : existing.name,
    email: updates.email !== undefined ? updates.email.trim().toLowerCase() : existing.email,
    averageGrade: updates.averageGrade !== undefined ? updates.averageGrade.trim() : existing.averageGrade,
    passwordHash: updates.passwordHash !== undefined ? updates.passwordHash : existing.passwordHash,
    plan: updates.plan !== undefined ? updates.plan : existing.plan,
    school: updates.school !== undefined ? updates.school.trim() : existing.school,
    department: updates.department !== undefined ? updates.department.trim() : existing.department,
    level: updates.level !== undefined ? updates.level.trim() : existing.level,
    status:
      updates.status !== undefined
        ? updates.status === 'suspended'
          ? 'suspended'
          : 'active'
        : existing.status,
    updatedAt: now,
  };
  store.users[idx] = updated;

  if (updates.plan !== undefined) {
    const planCfg = PLANS[updates.plan];
    const subIdx = store.subscriptions.findIndex((s) => s.userId === userId);
    if (subIdx === -1) {
      store.subscriptions.push({
        id: crypto.randomUUID(),
        userId,
        plan: updates.plan,
        priceMonthlyCents: planCfg.priceMonthlyCents,
        maxHours: planCfg.maxHours,
        status: 'active',
        startedAt: now,
        updatedAt: now,
      });
    } else {
      store.subscriptions[subIdx] = {
        ...store.subscriptions[subIdx]!,
        plan: updates.plan,
        priceMonthlyCents: planCfg.priceMonthlyCents,
        maxHours: planCfg.maxHours,
        status: 'active',
        updatedAt: now,
      };
    }
  }

  writeLocalStore(store);
  return updated;
}

// ---------- RECORDINGS ----------

function mapRecordingRow(row: Record<string, unknown>): RecordingRecord {
  const studied = Boolean(row.studied);
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    course: String(row.course || 'General'),
    recordedDate: String(row.recorded_date),
    durationSeconds: Number(row.duration_seconds || 0),
    fileName: row.file_name ? String(row.file_name) : null,
    mimeType: row.mime_type ? String(row.mime_type) : null,
    fileSizeBytes: Number(row.file_size_bytes || 0),
    status: String(row.status) as RecordingStatus,
    studied,
    progress: Number(row.progress ?? (studied ? 100 : 0)),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export async function listRecordingsByUser(userId: string): Promise<RecordingRecord[]> {
  if (pgPool) {
    const res = await pgPool.query(
      `SELECT id, user_id, title, course, recorded_date, duration_seconds, file_name, mime_type,
              file_size_bytes, status, studied, progress, created_at, updated_at
       FROM recordings WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId],
    );
    return res.rows.map((r) => mapRecordingRow(r));
  }
  const store = readLocalStore();
  return store.recordings
    .filter((r) => r.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function findRecordingById(id: string, userId: string): Promise<RecordingRecord | null> {
  if (pgPool) {
    const res = await pgPool.query(
      `SELECT id, user_id, title, course, recorded_date, duration_seconds, file_name, mime_type,
              file_size_bytes, status, studied, progress, created_at, updated_at
       FROM recordings WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [id, userId],
    );
    if (!res.rows[0]) return null;
    return mapRecordingRow(res.rows[0]);
  }
  const store = readLocalStore();
  return store.recordings.find((r) => r.id === id && r.userId === userId) ?? null;
}

export async function createRecording(input: {
  userId: string;
  title: string;
  course?: string;
  recordedDate?: string;
  durationSeconds: number;
  fileName: string | null;
  mimeType: string | null;
  fileSizeBytes: number;
  status?: RecordingStatus;
  studied?: boolean;
  progress?: number;
  createdAt?: string;
}): Promise<RecordingRecord> {
  const now = input.createdAt || new Date().toISOString();
  const recordedDate =
    input.recordedDate ||
    new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const studied = Boolean(input.studied);
  const rec: RecordingRecord = {
    id: crypto.randomUUID(),
    userId: input.userId,
    title: input.title.trim(),
    course: (input.course || 'General').trim(),
    recordedDate,
    durationSeconds: Math.max(1, Math.round(input.durationSeconds)),
    fileName: input.fileName,
    mimeType: input.mimeType,
    fileSizeBytes: input.fileSizeBytes,
    status: input.status || 'pending',
    studied,
    progress: input.progress !== undefined ? input.progress : studied ? 100 : 0,
    createdAt: now,
    updatedAt: now,
  };

  if (pgPool) {
    await pgPool.query(
      `INSERT INTO recordings (id, user_id, title, course, recorded_date, duration_seconds, file_name, mime_type, file_size_bytes, status, studied, progress, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        rec.id,
        rec.userId,
        rec.title,
        rec.course,
        rec.recordedDate,
        rec.durationSeconds,
        rec.fileName,
        rec.mimeType,
        rec.fileSizeBytes,
        rec.status,
        rec.studied,
        rec.progress,
        now,
        now,
      ],
    );
    return rec;
  }

  const store = readLocalStore();
  store.recordings.push(rec);
  writeLocalStore(store);
  return rec;
}

export async function updateRecording(
  id: string,
  userId: string,
  updates: Partial<Pick<RecordingRecord, 'title' | 'course' | 'status' | 'studied' | 'progress'>>,
): Promise<RecordingRecord | null> {
  const now = new Date().toISOString();
  if (pgPool) {
    const existing = await findRecordingById(id, userId);
    if (!existing) return null;
    const nextTitle = updates.title !== undefined ? updates.title.trim() : existing.title;
    const nextCourse = updates.course !== undefined ? updates.course.trim() : existing.course;
    const nextStatus = updates.status !== undefined ? updates.status : existing.status;
    const nextStudied = updates.studied !== undefined ? updates.studied : existing.studied;
    const nextProgress = updates.progress !== undefined ? updates.progress : nextStudied ? 100 : existing.progress;

    await pgPool.query(
      `UPDATE recordings SET title = $1, course = $2, status = $3, studied = $4, progress = $5, updated_at = $6
       WHERE id = $7 AND user_id = $8`,
      [nextTitle, nextCourse, nextStatus, nextStudied, nextProgress, now, id, userId],
    );
    return {
      ...existing,
      title: nextTitle,
      course: nextCourse,
      status: nextStatus,
      studied: nextStudied,
      progress: nextProgress,
      updatedAt: now,
    };
  }

  const store = readLocalStore();
  const idx = store.recordings.findIndex((r) => r.id === id && r.userId === userId);
  if (idx === -1) return null;
  const existing = store.recordings[idx]!;
  const nextStudied = updates.studied !== undefined ? updates.studied : existing.studied;
  const updated: RecordingRecord = {
    ...existing,
    title: updates.title !== undefined ? updates.title.trim() : existing.title,
    course: updates.course !== undefined ? updates.course.trim() : existing.course,
    status: updates.status !== undefined ? updates.status : existing.status,
    studied: nextStudied,
    progress: updates.progress !== undefined ? updates.progress : nextStudied ? 100 : existing.progress,
    updatedAt: now,
  };
  store.recordings[idx] = updated;
  writeLocalStore(store);
  return updated;
}

export async function deleteRecording(id: string, userId: string): Promise<boolean> {
  const existing = await findRecordingById(id, userId);
  if (!existing) return false;

  if (pgPool) {
    await pgPool.query(`DELETE FROM recordings WHERE id = $1 AND user_id = $2`, [id, userId]);
  } else {
    const store = readLocalStore();
    store.recordings = store.recordings.filter((r) => !(r.id === id && r.userId === userId));
    store.transcripts = store.transcripts.filter((t) => !(t.recordingId === id && t.userId === userId));
    writeLocalStore(store);
  }

  // Only delete non-shared uploaded audio files
  if (existing.fileName && !existing.fileName.startsWith('sample-')) {
    deleteAudioFile(existing.fileName);
  }
  return true;
}

// ---------- TRANSCRIPTS ----------

function mapTranscriptRow(row: Record<string, unknown>): TranscriptRecord {
  return {
    id: String(row.id),
    recordingId: String(row.recording_id),
    userId: String(row.user_id),
    content: String(row.content),
    summary: String(row.summary || ''),
    wordCount: Number(row.word_count || 0),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export async function listTranscriptsByUser(userId: string): Promise<TranscriptRecord[]> {
  if (pgPool) {
    const res = await pgPool.query(
      `SELECT id, recording_id, user_id, content, summary, word_count, created_at, updated_at
       FROM transcripts WHERE user_id = $1 ORDER BY updated_at DESC`,
      [userId],
    );
    return res.rows.map((r) => mapTranscriptRow(r));
  }
  const store = readLocalStore();
  return store.transcripts
    .filter((t) => t.userId === userId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function findTranscriptByRecording(
  recordingId: string,
  userId: string,
): Promise<TranscriptRecord | null> {
  if (pgPool) {
    const res = await pgPool.query(
      `SELECT id, recording_id, user_id, content, summary, word_count, created_at, updated_at
       FROM transcripts WHERE recording_id = $1 AND user_id = $2 LIMIT 1`,
      [recordingId, userId],
    );
    if (!res.rows[0]) return null;
    return mapTranscriptRow(res.rows[0]);
  }
  const store = readLocalStore();
  return store.transcripts.find((t) => t.recordingId === recordingId && t.userId === userId) ?? null;
}

export async function findTranscriptById(id: string, userId: string): Promise<TranscriptRecord | null> {
  if (pgPool) {
    const res = await pgPool.query(
      `SELECT id, recording_id, user_id, content, summary, word_count, created_at, updated_at
       FROM transcripts WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [id, userId],
    );
    if (!res.rows[0]) return null;
    return mapTranscriptRow(res.rows[0]);
  }
  const store = readLocalStore();
  return store.transcripts.find((t) => t.id === id && t.userId === userId) ?? null;
}

export async function upsertTranscript(input: {
  recordingId: string;
  userId: string;
  content: string;
  summary?: string;
}): Promise<TranscriptRecord> {
  const now = new Date().toISOString();
  const wordCount = input.content.trim().split(/\s+/).filter(Boolean).length;
  const summary =
    input.summary !== undefined
      ? input.summary.trim()
      : input.content.trim().split(/(?<=[.!?])\s+/).slice(0, 2).join(' ').slice(0, 240);

  if (pgPool) {
    const id = crypto.randomUUID();
    const res = await pgPool.query(
      `INSERT INTO transcripts (id, recording_id, user_id, content, summary, word_count, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (recording_id) DO UPDATE SET
         content = EXCLUDED.content,
         summary = EXCLUDED.summary,
         word_count = EXCLUDED.word_count,
         updated_at = EXCLUDED.updated_at
       RETURNING id, recording_id, user_id, content, summary, word_count, created_at, updated_at`,
      [id, input.recordingId, input.userId, input.content.trim(), summary, wordCount, now, now],
    );
    return mapTranscriptRow(res.rows[0]);
  }

  const store = readLocalStore();
  const existingIdx = store.transcripts.findIndex(
    (t) => t.recordingId === input.recordingId && t.userId === input.userId,
  );
  if (existingIdx !== -1) {
    const updated: TranscriptRecord = {
      ...store.transcripts[existingIdx]!,
      content: input.content.trim(),
      summary,
      wordCount,
      updatedAt: now,
    };
    store.transcripts[existingIdx] = updated;
    writeLocalStore(store);
    return updated;
  }
  const created: TranscriptRecord = {
    id: crypto.randomUUID(),
    recordingId: input.recordingId,
    userId: input.userId,
    content: input.content.trim(),
    summary,
    wordCount,
    createdAt: now,
    updatedAt: now,
  };
  store.transcripts.push(created);
  writeLocalStore(store);
  return created;
}

export async function updateTranscriptContent(
  id: string,
  userId: string,
  content: string,
): Promise<TranscriptRecord | null> {
  const existing = await findTranscriptById(id, userId);
  if (!existing) return null;
  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  const now = new Date().toISOString();

  if (pgPool) {
    const res = await pgPool.query(
      `UPDATE transcripts SET content = $1, word_count = $2, updated_at = $3
       WHERE id = $4 AND user_id = $5
       RETURNING id, recording_id, user_id, content, summary, word_count, created_at, updated_at`,
      [content.trim(), wordCount, now, id, userId],
    );
    return res.rows[0] ? mapTranscriptRow(res.rows[0]) : null;
  }

  const store = readLocalStore();
  const idx = store.transcripts.findIndex((t) => t.id === id && t.userId === userId);
  if (idx === -1) return null;
  const updated: TranscriptRecord = {
    ...store.transcripts[idx]!,
    content: content.trim(),
    wordCount,
    updatedAt: now,
  };
  store.transcripts[idx] = updated;
  writeLocalStore(store);
  return updated;
}

// ---------- SEED SAMPLE LECTURES (EXACT 12 RECORDINGS / 8 TRANSCRIPTS / 95% / A+) ----------

const SAMPLE_LECTURES = [
  {
    title: 'Math Lecture – Feb 12, 2025',
    course: 'Calculus II',
    recordedDate: 'Feb 12, 2025',
    durationSeconds: 12 * 60,
    freq: 293.66,
    fileName: 'sample-math-01.wav',
    status: 'transcribed' as RecordingStatus,
    studied: true,
    progress: 100,
    transcript:
      'Today we covered integration by parts and trigonometric substitution. Remember the LIATE rule when choosing u and dv so that the remaining integral becomes simpler rather than more complex. For indefinite integrals involving sqrt(a^2 - x^2), substitute x = a sin(theta) and simplify using the Pythagorean identity.\n\nKey exam reminder: Practice problems 4 through 18 in Chapter 7 before Friday’s quiz, and always remember to back-substitute in terms of x once you finish integrating in theta.',
    summary: 'Integration by parts using LIATE and trigonometric substitution for radical integrals.',
  },
  {
    title: 'Science Lecture – Feb 10, 2025',
    course: 'Biology 101',
    recordedDate: 'Feb 10, 2025',
    durationSeconds: 18 * 60,
    freq: 329.63,
    fileName: 'sample-science-02.wav',
    status: 'transcribed' as RecordingStatus,
    studied: true,
    progress: 100,
    transcript:
      'Cellular respiration converts biochemical energy from glucose into adenosine triphosphate (ATP). The three primary stages are glycolysis in the cytosol, the citric acid cycle inside the mitochondrial matrix, and oxidative phosphorylation along the inner mitochondrial membrane.\n\nNotice how oxygen serves as the final electron acceptor in the electron transport chain, yielding approximately 30 to 32 ATP molecules per glucose molecule under aerobic conditions.',
    summary: 'Overview of glycolysis, the citric acid cycle, and oxidative phosphorylation yielding ATP.',
  },
  {
    title: 'World History – Feb 8, 2025',
    course: 'History 204',
    recordedDate: 'Feb 8, 2025',
    durationSeconds: 24 * 60,
    freq: 261.63,
    fileName: 'sample-history-03.wav',
    status: 'transcribed' as RecordingStatus,
    studied: true,
    progress: 100,
    transcript:
      'The Industrial Revolution reshaped urban geography across Europe and North America between 1760 and 1840. Advances in steam power, mechanized textile manufacturing, and railway logistics accelerated migration from rural parishes into industrial hubs.\n\nFor next week’s seminar essay, compare two primary-source factory reports and discuss how early labor reforms evolved.',
    summary: 'Economic and urban transformation driven by steam power and mechanized industry.',
  },
  {
    title: 'Physics Mechanics – Feb 5, 2025',
    course: 'Physics 110',
    recordedDate: 'Feb 5, 2025',
    durationSeconds: 15 * 60,
    freq: 349.23,
    fileName: 'sample-physics-04.wav',
    status: 'transcribed' as RecordingStatus,
    studied: true,
    progress: 95,
    transcript:
      'Newton’s second law states that net external force equals the rate of change of linear momentum. When no external forces act on a closed system, total momentum remains conserved across both elastic and inelastic collisions.\n\nIn elastic collisions, kinetic energy is also conserved, allowing us to solve final velocities using two simultaneous equations.',
    summary: 'Momentum conservation across elastic and inelastic collisions under Newton’s laws.',
  },
  {
    title: 'Computer Science – Feb 3, 2025',
    course: 'CS 201',
    recordedDate: 'Feb 3, 2025',
    durationSeconds: 21 * 60,
    freq: 392.0,
    fileName: 'sample-cs-05.wav',
    status: 'transcribed' as RecordingStatus,
    studied: true,
    progress: 100,
    transcript:
      'Hash tables provide average O(1) lookup, insertion, and deletion by mapping keys to bucket indices through a deterministic hash function. Collisions are typically resolved via separate chaining or open addressing with linear probing.\n\nKeep the load factor below 0.75 by resizing and rehashing once the table fills to prevent clustering from degrading performance.',
    summary: 'Hash table complexity, collision resolution strategies, and load-factor resizing.',
  },
  {
    title: 'Organic Chemistry – Jan 31, 2025',
    course: 'Chem 212',
    recordedDate: 'Jan 31, 2025',
    durationSeconds: 19 * 60,
    freq: 277.18,
    fileName: 'sample-chem-06.wav',
    status: 'transcribed' as RecordingStatus,
    studied: true,
    progress: 90,
    transcript:
      'SN2 reactions proceed in a single concerted step with backside attack, causing inversion of stereochemistry at the chiral center. Because the rate depends on both the substrate and the nucleophile, primary carbons react significantly faster than tertiary carbons due to steric hindrance.',
    summary: 'Mechanism, kinetics, and stereochemical inversion of concerted SN2 substitution.',
  },
  {
    title: 'Microeconomics – Jan 29, 2025',
    course: 'Econ 102',
    recordedDate: 'Jan 29, 2025',
    durationSeconds: 16 * 60,
    freq: 311.13,
    fileName: 'sample-econ-07.wav',
    status: 'transcribed' as RecordingStatus,
    studied: true,
    progress: 95,
    transcript:
      'Price elasticity of demand measures how sensitive quantity demanded is to a percentage change in price. Goods with close substitutes tend to be elastic, whereas necessities with few alternatives exhibit inelastic demand.\n\nTotal revenue moves inversely with price when demand is elastic and directly with price when demand is inelastic.',
    summary: 'Price elasticity of demand and its direct impact on total revenue.',
  },
  {
    title: 'Cognitive Psychology – Jan 27, 2025',
    course: 'Psych 150',
    recordedDate: 'Jan 27, 2025',
    durationSeconds: 14 * 60,
    freq: 440.0,
    fileName: 'sample-psych-08.wav',
    status: 'transcribed' as RecordingStatus,
    studied: true,
    progress: 95,
    transcript:
      'Spaced repetition and active recall consistently outperform passive rereading for long-term retention. Each time you retrieve a memory trace from long-term storage after a brief delay, synaptic consolidation strengthens retrieval pathways for future exams.',
    summary: 'Why active recall and spaced repetition outperform passive rereading.',
  },
  {
    title: 'Linear Algebra – Jan 24, 2025',
    course: 'Math 220',
    recordedDate: 'Jan 24, 2025',
    durationSeconds: 22 * 60,
    freq: 246.94,
    fileName: 'sample-math-09.wav',
    status: 'pending' as RecordingStatus,
    studied: true,
    progress: 95,
    transcript: null,
    summary: '',
  },
  {
    title: 'Literature Seminar – Jan 22, 2025',
    course: 'English 180',
    recordedDate: 'Jan 22, 2025',
    durationSeconds: 17 * 60,
    freq: 369.99,
    fileName: 'sample-lit-10.wav',
    status: 'pending' as RecordingStatus,
    studied: true,
    progress: 90,
    transcript: null,
    summary: '',
  },
  {
    title: 'Statistics Workshop – Jan 19, 2025',
    course: 'Stats 205',
    recordedDate: 'Jan 19, 2025',
    durationSeconds: 20 * 60,
    freq: 415.3,
    fileName: 'sample-stats-11.wav',
    status: 'pending' as RecordingStatus,
    studied: true,
    progress: 90,
    transcript: null,
    summary: '',
  },
  {
    title: 'Macroeconomics Review – Jan 16, 2025',
    course: 'Econ 104',
    recordedDate: 'Jan 16, 2025',
    durationSeconds: 13 * 60,
    freq: 293.66,
    fileName: 'sample-econ-12.wav',
    status: 'pending' as RecordingStatus,
    studied: true,
    progress: 90,
    transcript: null,
    summary: '',
  },
];

// Average of progress values above: (100+100+100+95+100+90+95+95+95+90+90+90) / 12 = 1140 / 12 = 95!

export async function seedSampleLecturesForUser(userId: string): Promise<void> {
  const existing = await listRecordingsByUser(userId);
  if (existing.length > 0) return;

  const baseTime = new Date('2025-02-12T14:00:00Z').getTime();

  for (let i = 0; i < SAMPLE_LECTURES.length; i++) {
    const sample = SAMPLE_LECTURES[i]!;
    const { sizeBytes } = ensureSampleWavFile(sample.fileName, sample.freq);
    const createdAt = new Date(baseTime - i * 86400 * 1000).toISOString();

    const rec = await createRecording({
      userId,
      title: sample.title,
      course: sample.course,
      recordedDate: sample.recordedDate,
      durationSeconds: sample.durationSeconds,
      fileName: sample.fileName,
      mimeType: 'audio/wav',
      fileSizeBytes: sizeBytes,
      status: sample.status,
      studied: sample.studied,
      progress: sample.progress,
      createdAt,
    });

    if (sample.transcript) {
      await upsertTranscript({
        recordingId: rec.id,
        userId,
        content: sample.transcript,
        summary: sample.summary,
      });
    }
  }
}

export async function getOrCreateDemoUser(): Promise<UserRecord> {
  const demoEmail = 'student@redstar.edu';
  let user = await findUserByEmail(demoEmail);
  if (!user) {
    // Random password hash prevents static credential exposure; demo login uses POST /api/auth/demo.
    const randomUnreachable = crypto.randomBytes(32).toString('hex');
    user = await createUser({
      name: 'Student',
      email: demoEmail,
      passwordHash: hashPassword(randomUnreachable),
      plan: 'pro',
      isDemo: true,
    });
  }
  await seedSampleLecturesForUser(user.id);
  return user;
}

// ---------- ADMIN CREDENTIAL & PANEL QUERIES ----------

let appSettingsTableReady = false;
async function ensureAppSettingsTable(): Promise<void> {
  if (!pgPool || appSettingsTableReady) return;
  await pgPool.query(
    `CREATE TABLE IF NOT EXISTS app_settings (
       key TEXT PRIMARY KEY,
       value_json TEXT NOT NULL,
       updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
     )`,
  );
  appSettingsTableReady = true;
}

export async function getStoredAdminCredential(): Promise<AdminCredentialRecord | null> {
  if (pgPool) {
    await ensureAppSettingsTable();
    const res = await pgPool.query(
      `SELECT value_json FROM app_settings WHERE key = $1 LIMIT 1`,
      ['admin_credential'],
    );
    const raw = res.rows[0]?.value_json;
    if (!raw) return null;
    try {
      const parsed = JSON.parse(String(raw)) as AdminCredentialRecord;
      if (!parsed.email || !parsed.passwordHash) return null;
      return parsed;
    } catch {
      return null;
    }
  }
  const store = readLocalStore();
  return store.adminCredential && store.adminCredential.email && store.adminCredential.passwordHash
    ? store.adminCredential
    : null;
}

/** Atomically claims the initial admin credential ONLY when none exists yet. */
export async function claimAdminCredentialAtomic(
  email: string,
  passwordHash: string,
): Promise<{ claimed: boolean; credential?: AdminCredentialRecord }> {
  const now = new Date().toISOString();
  const record: AdminCredentialRecord = {
    email: email.trim().toLowerCase(),
    passwordHash,
    updatedAt: now,
  };

  if (pgPool) {
    await ensureAppSettingsTable();
    const res = await pgPool.query(
      `INSERT INTO app_settings (key, value_json, updated_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (key) DO NOTHING
       RETURNING key`,
      ['admin_credential', JSON.stringify(record), now],
    );
    if (res.rowCount && res.rowCount > 0) {
      return { claimed: true, credential: record };
    }
    return { claimed: false };
  }

  const store = readLocalStore();
  if (store.adminCredential?.email && store.adminCredential?.passwordHash) {
    return { claimed: false };
  }
  store.adminCredential = record;
  writeLocalStore(store);
  return { claimed: true, credential: record };
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  plan: PlanId;
  averageGrade: string;
  school: string;
  department: string;
  level: string;
  status: UserStatus;
  isDemo: boolean;
  recordingsCount: number;
  transcriptsCount: number;
  createdAt: string;
}

export async function listAllUsersForAdmin(): Promise<AdminUserRow[]> {
  if (pgPool) {
    await ensureUsersColumns();
    const res = await pgPool.query(
      `SELECT u.id, u.name, u.email, u.plan, u.average_grade, u.school, u.department, u.level, u.status,
              u.is_demo, u.created_at,
              COUNT(DISTINCT r.id)::int AS recordings_count,
              COUNT(DISTINCT t.id)::int AS transcripts_count
       FROM users u
       LEFT JOIN recordings r ON r.user_id = u.id
       LEFT JOIN transcripts t ON t.user_id = u.id
       GROUP BY u.id
       ORDER BY u.created_at DESC`,
    );
    return res.rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      email: String(row.email),
      plan: (String(row.plan) in PLANS ? String(row.plan) : 'free') as PlanId,
      averageGrade: String(row.average_grade || 'A+'),
      school: String(row.school || ''),
      department: String(row.department || ''),
      level: String(row.level || ''),
      status: String(row.status) === 'suspended' ? 'suspended' : 'active',
      isDemo: Boolean(row.is_demo),
      recordingsCount: Number(row.recordings_count || 0),
      transcriptsCount: Number(row.transcripts_count || 0),
      createdAt: new Date(String(row.created_at)).toISOString(),
    }));
  }

  const store = readLocalStore();
  const recCounts = new Map<string, number>();
  const trCounts = new Map<string, number>();
  for (const r of store.recordings) {
    recCounts.set(r.userId, (recCounts.get(r.userId) || 0) + 1);
  }
  for (const t of store.transcripts) {
    trCounts.set(t.userId, (trCounts.get(t.userId) || 0) + 1);
  }
  return [...store.users]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((u) => {
      const nu = normalizeLocalUser(u);
      return {
        id: nu.id,
        name: nu.name,
        email: nu.email,
        plan: nu.plan,
        averageGrade: nu.averageGrade,
        school: nu.school,
        department: nu.department,
        level: nu.level,
        status: nu.status,
        isDemo: nu.isDemo,
        recordingsCount: recCounts.get(nu.id) || 0,
        transcriptsCount: trCounts.get(nu.id) || 0,
        createdAt: nu.createdAt,
      };
    });
}

export async function deleteUserByAdmin(userId: string): Promise<boolean> {
  if (pgPool) {
    const recRes = await pgPool.query(
      `SELECT file_name FROM recordings WHERE user_id = $1`,
      [userId],
    );
    const delRes = await pgPool.query(`DELETE FROM users WHERE id = $1`, [userId]);
    if (!delRes.rowCount) return false;
    for (const row of recRes.rows) {
      const fn = row.file_name ? String(row.file_name) : null;
      if (fn && !fn.startsWith('sample-')) {
        deleteAudioFile(fn);
      }
    }
    return true;
  }

  const store = readLocalStore();
  const exists = store.users.some((u) => u.id === userId);
  if (!exists) return false;
  const userRecs = store.recordings.filter((r) => r.userId === userId);
  store.users = store.users.filter((u) => u.id !== userId);
  store.recordings = store.recordings.filter((r) => r.userId !== userId);
  store.transcripts = store.transcripts.filter((t) => t.userId !== userId);
  store.subscriptions = store.subscriptions.filter((s) => s.userId !== userId);
  writeLocalStore(store);
  for (const r of userRecs) {
    if (r.fileName && !r.fileName.startsWith('sample-')) {
      deleteAudioFile(r.fileName);
    }
  }
  return true;
}

export interface AdminRecordingRow {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  title: string;
  course: string;
  recordedDate: string;
  durationSeconds: number;
  status: RecordingStatus;
  hasTranscript: boolean;
  createdAt: string;
}

export async function listAllRecordingsForAdmin(limit = 50): Promise<AdminRecordingRow[]> {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  if (pgPool) {
    const res = await pgPool.query(
      `SELECT r.id, r.user_id, r.title, r.course, r.recorded_date, r.duration_seconds,
              r.status, r.created_at, u.name AS user_name, u.email AS user_email,
              (t.id IS NOT NULL) AS has_transcript
       FROM recordings r
       JOIN users u ON u.id = r.user_id
       LEFT JOIN transcripts t ON t.recording_id = r.id
       ORDER BY r.created_at DESC
       LIMIT $1`,
      [safeLimit],
    );
    return res.rows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      userName: String(row.user_name),
      userEmail: String(row.user_email),
      title: String(row.title),
      course: String(row.course || 'General'),
      recordedDate: String(row.recorded_date),
      durationSeconds: Number(row.duration_seconds || 0),
      status: String(row.status) as RecordingStatus,
      hasTranscript: Boolean(row.has_transcript),
      createdAt: new Date(String(row.created_at)).toISOString(),
    }));
  }

  const store = readLocalStore();
  const userMap = new Map(store.users.map((u) => [u.id, u]));
  const trRecIds = new Set(store.transcripts.map((t) => t.recordingId));
  return [...store.recordings]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, safeLimit)
    .map((r) => {
      const owner = userMap.get(r.userId);
      return {
        id: r.id,
        userId: r.userId,
        userName: owner?.name || 'Unknown',
        userEmail: owner?.email || '',
        title: r.title,
        course: r.course,
        recordedDate: r.recordedDate,
        durationSeconds: r.durationSeconds,
        status: r.status,
        hasTranscript: trRecIds.has(r.id),
        createdAt: r.createdAt,
      };
    });
}

export async function deleteRecordingByAdmin(recordingId: string): Promise<boolean> {
  if (pgPool) {
    const recRes = await pgPool.query(
      `SELECT file_name FROM recordings WHERE id = $1 LIMIT 1`,
      [recordingId],
    );
    if (!recRes.rows[0]) return false;
    await pgPool.query(`DELETE FROM recordings WHERE id = $1`, [recordingId]);
    const fn = recRes.rows[0].file_name ? String(recRes.rows[0].file_name) : null;
    if (fn && !fn.startsWith('sample-')) {
      deleteAudioFile(fn);
    }
    return true;
  }

  const store = readLocalStore();
  const target = store.recordings.find((r) => r.id === recordingId);
  if (!target) return false;
  store.recordings = store.recordings.filter((r) => r.id !== recordingId);
  store.transcripts = store.transcripts.filter((t) => t.recordingId !== recordingId);
  writeLocalStore(store);
  if (target.fileName && !target.fileName.startsWith('sample-')) {
    deleteAudioFile(target.fileName);
  }
  return true;
}

export async function getAdminOverviewStats() {
  const users = await listAllUsersForAdmin();
  const planBreakdown = { free: 0, student: 0, payg: 0, pro: 0 };
  let activeStudents = 0;
  let suspendedStudents = 0;
  let totalRecordings = 0;
  let totalTranscripts = 0;
  for (const u of users) {
    if (u.plan === 'student') planBreakdown.student += 1;
    else if (u.plan === 'payg') planBreakdown.payg += 1;
    else if (u.plan === 'pro') planBreakdown.pro += 1;
    else planBreakdown.free += 1;

    if (u.status === 'suspended') suspendedStudents += 1;
    else activeStudents += 1;

    totalRecordings += u.recordingsCount;
    totalTranscripts += u.transcriptsCount;
  }

  let totalDurationSeconds = 0;
  if (pgPool) {
    const res = await pgPool.query(`SELECT COALESCE(SUM(duration_seconds), 0)::int AS total_sec FROM recordings`);
    totalDurationSeconds = Number(res.rows[0]?.total_sec || 0);
  } else {
    const store = readLocalStore();
    totalDurationSeconds = store.recordings.reduce((sum, r) => sum + (r.durationSeconds || 0), 0);
  }

  return {
    totalStudents: users.length,
    activeStudents,
    suspendedStudents,
    totalRecordings,
    totalTranscripts,
    totalMinutesRecorded: Math.round(totalDurationSeconds / 60),
    planBreakdown,
    storageMode: getStorageMode(),
    transcriptionConfigured: Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY',
    ),
  };
}

// ---------- SITE BRANDING (CUSTOM LOGO & ANNOUNCEMENT) ----------

const DEFAULT_BRANDING: SiteBrandingRecord = {
  logoBase64: null,
  logoMimeType: null,
  announcement: '',
  updatedAt: '',
};

export async function getSiteBranding(): Promise<SiteBrandingRecord> {
  if (pgPool) {
    await ensureAppSettingsTable();
    const res = await pgPool.query(
      `SELECT value_json FROM app_settings WHERE key = $1 LIMIT 1`,
      ['site_branding'],
    );
    const raw = res.rows[0]?.value_json;
    if (!raw) return { ...DEFAULT_BRANDING };
    try {
      const parsed = JSON.parse(String(raw)) as Partial<SiteBrandingRecord>;
      return {
        logoBase64: typeof parsed.logoBase64 === 'string' ? parsed.logoBase64 : null,
        logoMimeType: typeof parsed.logoMimeType === 'string' ? parsed.logoMimeType : null,
        announcement: typeof parsed.announcement === 'string' ? parsed.announcement : '',
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    } catch {
      return { ...DEFAULT_BRANDING };
    }
  }
  const store = readLocalStore();
  if (!store.siteBranding) return { ...DEFAULT_BRANDING };
  return {
    logoBase64: store.siteBranding.logoBase64 || null,
    logoMimeType: store.siteBranding.logoMimeType || null,
    announcement: store.siteBranding.announcement || '',
    updatedAt: store.siteBranding.updatedAt || '',
  };
}

export async function updateSiteBranding(
  updates: Partial<Pick<SiteBrandingRecord, 'logoBase64' | 'logoMimeType' | 'announcement'>>,
): Promise<SiteBrandingRecord> {
  const existing = await getSiteBranding();
  const next: SiteBrandingRecord = {
    logoBase64: updates.logoBase64 !== undefined ? updates.logoBase64 : existing.logoBase64,
    logoMimeType: updates.logoMimeType !== undefined ? updates.logoMimeType : existing.logoMimeType,
    announcement: updates.announcement !== undefined ? updates.announcement.trim() : existing.announcement,
    updatedAt: new Date().toISOString(),
  };

  if (pgPool) {
    await ensureAppSettingsTable();
    await pgPool.query(
      `INSERT INTO app_settings (key, value_json, updated_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (key) DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = EXCLUDED.updated_at`,
      ['site_branding', JSON.stringify(next), next.updatedAt],
    );
    return next;
  }

  const store = readLocalStore();
  store.siteBranding = next;
  writeLocalStore(store);
  return next;
}
