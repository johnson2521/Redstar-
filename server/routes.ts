import { Router } from 'express';
import { readAudioBuffer, saveBase64Audio, resolveSafeAudioPath } from './audio.ts';
import {
  configureAuthChecks,
  hashPassword,
  requireAdmin,
  requireAuth,
  safeEqualString,
  signAdminToken,
  signToken,
  verifyPassword,
  type AuthRequest,
} from './auth.ts';
import { PLANS, type PlanId } from './config.ts';
import {
  claimAdminCredentialAtomic,
  createRecording,
  createStudentNote,
  createUser,
  deleteRecording,
  deleteRecordingByAdmin,
  deleteStudentNote,
  deleteUserByAdmin,
  findNoteById,
  findRecordingById,
  findTranscriptById,
  findTranscriptByRecording,
  findUserByEmail,
  findUserById,
  findUserByIdentifier,
  findUserByUsername,
  getAdminOverviewStats,
  getSiteBranding,
  getStorageMode,
  getStoredAdminCredential,
  getUserAuthStatus,
  isSessionTokenRevoked,
  listAllRecordingsForAdmin,
  listAllUsersForAdmin,
  listNotesByUser,
  listRecordingsByUser,
  listTranscriptsByUser,
  revokeSessionToken,
  seedSampleLecturesForUser,
  toPublicUser,
  updateRecording,
  updateSiteBranding,
  updateStudentNote,
  updateTranscriptContent,
  updateUser,
  upsertTranscript,
  type UserStatus,
} from './db.ts';
import {
  NoSpeechDetectedError,
  TranscriptionConfigError,
  convertTextToStructuredNote,
  normalizeAudioMimeType,
  transcribeAudioBuffer,
} from './transcribe.ts';

export const apiRouter = Router();

configureAuthChecks({
  isTokenRevoked: isSessionTokenRevoked,
  getUserStatus: getUserAuthStatus,
});

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidUsername(username: string): boolean {
  const trimmed = username.trim();
  return trimmed.length >= 3 && trimmed.length <= 30 && /^[a-zA-Z0-9._-]+$/.test(trimmed);
}

function sanitizeNotePayload(body: Record<string, unknown>) {
  const toStringArray = (val: unknown, maxItems = 40, maxLen = 800): string[] => {
    if (!Array.isArray(val)) return [];
    return val
      .filter((item): item is string => typeof item === 'string')
      .map((s) => s.trim().slice(0, maxLen))
      .filter(Boolean)
      .slice(0, maxItems);
  };

  const sections = Array.isArray(body.sections)
    ? body.sections
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .slice(0, 20)
        .map((s) => ({
          heading: typeof s.heading === 'string' ? s.heading.trim().slice(0, 160) : 'Section',
          bullets: toStringArray(s.bullets, 30, 800),
        }))
    : [];

  const definitions = Array.isArray(body.definitions)
    ? body.definitions
        .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
        .slice(0, 30)
        .map((d) => ({
          term: typeof d.term === 'string' ? d.term.trim().slice(0, 120) : '',
          meaning: typeof d.meaning === 'string' ? d.meaning.trim().slice(0, 800) : '',
        }))
        .filter((d) => d.term || d.meaning)
    : [];

  return {
    rawTranscript: typeof body.rawTranscript === 'string' ? body.rawTranscript.slice(0, 80_000) : '',
    sections,
    definitions,
    summary: typeof body.summary === 'string' ? body.summary.trim().slice(0, 3000) : '',
    examQuestions: toStringArray(body.examQuestions, 20, 600),
  };
}

// Health check for Render Web Service
apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'redstar-api', storage: getStorageMode() });
});

// Lightweight IP rate limiter for unauthenticated transcription/conversion endpoints
const publicRateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkPublicRateLimit(ip: string, maxRequests = 25, windowMs = 60_000): boolean {
  const now = Date.now();
  const bucket = publicRateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    publicRateBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

// -------- PUBLIC PROTOTYPE TRANSCRIBE & CONVERT --------

apiRouter.post('/public/transcribe', async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkPublicRateLimit(clientIp, 25, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    return;
  }

  try {
    const rawAudio = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/webm';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : 'Voice Note';

    if (!rawAudio) {
      res.status(400).json({ error: 'No audio recording was received. Record or upload audio first.' });
      return;
    }

    const base64Clean = rawAudio.replace(/^data:[^;]+;base64,/i, '').trim();
    const normalizedMime = normalizeAudioMimeType(rawMime);
    if (!normalizedMime) {
      res.status(400).json({ error: 'Unsupported audio format. Please record again or upload MP3, WAV, M4A, OGG, or WebM audio.' });
      return;
    }

    const buffer = Buffer.from(base64Clean, 'base64');
    if (buffer.length < 250) {
      res.status(400).json({ error: 'Your recording is too short or empty. Hold record and speak clearly before stopping.' });
      return;
    }
    if (buffer.length > 24 * 1024 * 1024) {
      res.status(413).json({ error: 'Audio file is too large (maximum 24 MB per transcription).' });
      return;
    }

    const result = await transcribeAudioBuffer(buffer, normalizedMime, title, { includeSummary: false });
    res.json({
      transcript: result.content,
      wordCount: result.wordCount,
      mimeType: normalizedMime,
    });
  } catch (err) {
    if (err instanceof TranscriptionConfigError || err instanceof NoSpeechDetectedError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error('Public transcribe error:', err);
    res.status(500).json({
      error: 'Could not transcribe this recording right now. Please check your connection and try again.',
    });
  }
});

apiRouter.post('/public/convert-notes', async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkPublicRateLimit(clientIp, 30, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    return;
  }

  try {
    const courseCode = typeof req.body?.courseCode === 'string' ? req.body.courseCode.trim().slice(0, 24) : 'GST 101';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';

    if (!text || text.length < 3) {
      res.status(400).json({ error: 'Please record and transcribe your voice note or type some text before converting.' });
      return;
    }
    if (text.length > 60_000) {
      res.status(413).json({ error: 'Text is too long to convert in one note (max 60,000 characters).' });
      return;
    }

    const result = await convertTextToStructuredNote({
      courseCode: courseCode || 'GST 101',
      title,
      rawText: text,
    });

    res.json(result);
  } catch (err) {
    console.error('Public convert-notes error:', err);
    res.status(500).json({ error: 'Unable to organize these notes right now. Please try again.' });
  }
});

// Public branding (logo metadata + optional announcement banner)
const ALLOWED_LOGO_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

function detectImageMimeFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  // GIF: GIF87a or GIF89a
  if (buf.subarray(0, 6).toString('ascii') === 'GIF87a' || buf.subarray(0, 6).toString('ascii') === 'GIF89a') {
    return 'image/gif';
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function toPublicBranding(b: Awaited<ReturnType<typeof getSiteBranding>>) {
  const hasCustomLogo = Boolean(b.logoBase64 && b.logoMimeType && ALLOWED_LOGO_MIMES.has(b.logoMimeType));
  return {
    hasCustomLogo,
    logoUrl: hasCustomLogo ? `/api/public/logo?v=${encodeURIComponent(b.updatedAt || '1')}` : null,
    announcement: b.announcement || '',
    updatedAt: b.updatedAt || null,
  };
}

apiRouter.get('/public/branding', async (_req, res) => {
  try {
    const branding = await getSiteBranding();
    res.json(toPublicBranding(branding));
  } catch (err) {
    console.error('Public branding error:', err);
    res.json({ hasCustomLogo: false, logoUrl: null, announcement: '', updatedAt: null });
  }
});

apiRouter.get('/public/logo', async (_req, res) => {
  try {
    const branding = await getSiteBranding();
    if (!branding.logoBase64 || !branding.logoMimeType || !ALLOWED_LOGO_MIMES.has(branding.logoMimeType)) {
      res.status(404).send('No custom logo uploaded');
      return;
    }
    const buf = Buffer.from(branding.logoBase64, 'base64');
    res.setHeader('Content-Type', branding.logoMimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(buf);
  } catch (err) {
    console.error('Serve logo error:', err);
    res.status(500).send('Unable to load logo');
  }
});

// -------- AUTH --------

const authRateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkStudentAuthRateLimit(ip: string, maxRequests = 30, windowMs = 15 * 60_000): boolean {
  const now = Date.now();
  const bucket = authRateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    authRateBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

apiRouter.post('/auth/register', async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkStudentAuthRateLimit(clientIp, 30, 15 * 60_000)) {
    res.status(429).json({ error: 'Too many registration attempts. Please wait and try again.' });
    return;
  }

  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const school = typeof req.body?.school === 'string' ? req.body.school.trim().slice(0, 120) : '';
    const department = typeof req.body?.department === 'string' ? req.body.department.trim().slice(0, 120) : '';
    const level = typeof req.body?.level === 'string' ? req.body.level.trim().slice(0, 40) : '';
    const rawPlan = typeof req.body?.plan === 'string' ? req.body.plan.trim().toLowerCase() : 'free';
    const plan: PlanId = rawPlan in PLANS ? (rawPlan as PlanId) : 'free';

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidUsername(username)) {
      res.status(400).json({
        error: 'Username must be 3–30 characters using letters, numbers, dots, underscores, or hyphens.',
      });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const [existingEmail, existingUsername] = await Promise.all([
      findUserByEmail(email),
      findUserByUsername(username),
    ]);
    if (existingEmail) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    if (existingUsername) {
      res.status(409).json({ error: 'That username is already taken. Please choose another.' });
      return;
    }

    const user = await createUser({
      name,
      username,
      email,
      passwordHash: hashPassword(password),
      plan,
      school,
      department,
      level,
      isDemo: false,
    });

    const token = signToken(user.id, user.email);
    res.status(201).json({ token, user: toPublicUser(user) });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === '23505') {
      res.status(409).json({ error: 'An account with this email or username already exists.' });
      return;
    }
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

apiRouter.post('/auth/login', async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkStudentAuthRateLimit(clientIp, 40, 15 * 60_000)) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please wait and try again.' });
    return;
  }

  try {
    const identifier =
      typeof req.body?.identifier === 'string'
        ? req.body.identifier.trim().toLowerCase()
        : typeof req.body?.email === 'string'
          ? req.body.email.trim().toLowerCase()
          : typeof req.body?.username === 'string'
            ? req.body.username.trim().toLowerCase()
            : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      res.status(400).json({ error: 'Please enter your email or username and password.' });
      return;
    }

    const user = await findUserByIdentifier(identifier);
    if (!user || user.isDemo || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email/username or password.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Your account has been suspended. Please contact the administrator.' });
      return;
    }

    const token = signToken(user.id, user.email);
    res.json({ token, user: toPublicUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

apiRouter.post('/auth/logout', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (req.tokenJti && req.tokenExp) {
      await revokeSessionToken(req.tokenJti, req.tokenExp);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ error: 'Unable to log out cleanly right now.' });
  }
});

apiRouter.post('/auth/demo', (_req, res) => {
  res.status(403).json({ error: 'Demo login is disabled. Please register a student account.' });
});

apiRouter.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await findUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Your account has been suspended.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ error: 'Unable to load profile.' });
  }
});

// -------- PER-STUDENT STRUCTURED NOTES --------

apiRouter.get('/notes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const notes = await listNotesByUser(req.userId!);
    res.json({
      notes: notes.map((n) => ({
        id: n.id,
        courseCode: n.courseCode,
        title: n.title,
        date: n.date,
        durationMinutes: n.durationMinutes,
        ...n.payload,
        createdAt: n.createdAt,
        updatedAt: n.updatedAt,
      })),
    });
  } catch (err) {
    console.error('List notes error:', err);
    res.status(500).json({ error: 'Unable to load your notes right now.' });
  }
});

apiRouter.post('/notes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const courseCode = typeof body.courseCode === 'string' ? body.courseCode.trim().toUpperCase().slice(0, 24) : 'GST 101';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : 'Untitled Lecture';
    const date =
      typeof body.date === 'string' && body.date.trim()
        ? body.date.trim().slice(0, 60)
        : new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const durationMinutes = Number(body.durationMinutes || 1);
    const payload = sanitizeNotePayload(body);

    const created = await createStudentNote(req.userId!, {
      courseCode: courseCode || 'GST 101',
      title: title || 'Untitled Lecture',
      date,
      durationMinutes: Number.isFinite(durationMinutes) ? durationMinutes : 1,
      payload,
    });

    res.status(201).json({
      note: {
        id: created.id,
        courseCode: created.courseCode,
        title: created.title,
        date: created.date,
        durationMinutes: created.durationMinutes,
        ...created.payload,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      },
    });
  } catch (err) {
    console.error('Create note error:', err);
    res.status(500).json({ error: 'Unable to save this note right now.' });
  }
});

apiRouter.patch('/notes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const noteId = req.params.id!;
    const existing = await findNoteById(noteId, req.userId!);
    if (!existing) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const updates: Parameters<typeof updateStudentNote>[2] = {};
    if (typeof body.courseCode === 'string') {
      updates.courseCode = body.courseCode.trim().toUpperCase().slice(0, 24) || existing.courseCode;
    }
    if (typeof body.title === 'string') {
      updates.title = body.title.trim().slice(0, 160) || existing.title;
    }
    if (typeof body.date === 'string') {
      updates.date = body.date.trim().slice(0, 60) || existing.date;
    }
    if (body.durationMinutes !== undefined && Number.isFinite(Number(body.durationMinutes))) {
      updates.durationMinutes = Number(body.durationMinutes);
    }
    const mergedSource = {
      ...existing.payload,
      ...body,
    };
    updates.payload = sanitizeNotePayload(mergedSource);

    const updated = await updateStudentNote(noteId, req.userId!, updates);
    if (!updated) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    res.json({
      note: {
        id: updated.id,
        courseCode: updated.courseCode,
        title: updated.title,
        date: updated.date,
        durationMinutes: updated.durationMinutes,
        ...updated.payload,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (err) {
    console.error('Update note error:', err);
    res.status(500).json({ error: 'Unable to update note right now.' });
  }
});

apiRouter.delete('/notes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const ok = await deleteStudentNote(req.params.id!, req.userId!);
    if (!ok) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete note error:', err);
    res.status(500).json({ error: 'Unable to delete note right now.' });
  }
});

// -------- ACCOUNT & SUBSCRIPTION --------

apiRouter.patch('/account', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await findUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const updates: Parameters<typeof updateUser>[1] = {};

    if (typeof req.body?.name === 'string') {
      const name = req.body.name.trim();
      if (name.length < 2 || name.length > 80) {
        res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
        return;
      }
      updates.name = name;
    }

    if (typeof req.body?.email === 'string' && !user.isDemo) {
      const email = req.body.email.trim().toLowerCase();
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (email !== user.email.toLowerCase()) {
        const dup = await findUserByEmail(email);
        if (dup) {
          res.status(409).json({ error: 'That email is already in use.' });
          return;
        }
        updates.email = email;
      }
    }

    if (typeof req.body?.averageGrade === 'string') {
      const allowedGrades = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C'];
      if (allowedGrades.includes(req.body.averageGrade)) {
        updates.averageGrade = req.body.averageGrade;
      }
    }

    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0 && !user.isDemo) {
      if (req.body.newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters.' });
        return;
      }
      if (
        typeof req.body?.currentPassword !== 'string' ||
        !verifyPassword(req.body.currentPassword, user.passwordHash)
      ) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
      updates.passwordHash = hashPassword(req.body.newPassword);
    }

    const updated = await updateUser(user.id, updates);
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: toPublicUser(updated) });
  } catch (err) {
    console.error('Update account error:', err);
    res.status(500).json({ error: 'Unable to update account settings.' });
  }
});

apiRouter.patch('/subscription', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rawPlan = typeof req.body?.plan === 'string' ? req.body.plan : '';
    if (!(rawPlan in PLANS)) {
      res.status(400).json({ error: 'Invalid subscription plan.' });
      return;
    }
    const updated = await updateUser(req.userId!, { plan: rawPlan as PlanId });
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: toPublicUser(updated), plan: PLANS[rawPlan as PlanId] });
  } catch (err) {
    console.error('Subscription update error:', err);
    res.status(500).json({ error: 'Unable to update subscription plan.' });
  }
});

apiRouter.post('/account/seed-samples', requireAuth, async (req: AuthRequest, res) => {
  try {
    await seedSampleLecturesForUser(req.userId!);
    res.json({ ok: true });
  } catch (err) {
    console.error('Seed samples error:', err);
    res.status(500).json({ error: 'Unable to load sample lectures.' });
  }
});

// -------- DASHBOARD --------

apiRouter.get('/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await findUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const [recordings, transcripts] = await Promise.all([
      listRecordingsByUser(user.id),
      listTranscriptsByUser(user.id),
    ]);

    const totalRecordings = recordings.length;
    const totalTranscripts = transcripts.length;
    const totalDurationSeconds = recordings.reduce((sum, r) => sum + r.durationSeconds, 0);
    const studyProgress =
      totalRecordings === 0
        ? 0
        : Math.round(
            recordings.reduce((sum, r) => sum + (typeof r.progress === 'number' ? r.progress : r.studied ? 100 : 0), 0) /
              totalRecordings,
          );

    const planCfg = PLANS[user.plan] || PLANS.free;
    const transcriptMap = new Map(transcripts.map((t) => [t.recordingId, t]));

    res.json({
      stats: {
        recordings: totalRecordings,
        transcripts: totalTranscripts,
        studyProgress,
        averageGrade: user.averageGrade,
        totalDurationSeconds,
        maxHours: planCfg.maxHours,
        plan: user.plan,
      },
      recentRecordings: recordings.slice(0, 5).map((r) => ({
        ...r,
        hasTranscript: transcriptMap.has(r.id),
        transcriptId: transcriptMap.get(r.id)?.id ?? null,
      })),
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Unable to load dashboard.' });
  }
});

// -------- RECORDINGS --------

apiRouter.get('/recordings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const [recordings, transcripts] = await Promise.all([
      listRecordingsByUser(req.userId!),
      listTranscriptsByUser(req.userId!),
    ]);
    const transcriptMap = new Map(transcripts.map((t) => [t.recordingId, t]));
    res.json({
      recordings: recordings.map((r) => ({
        ...r,
        hasTranscript: transcriptMap.has(r.id),
        transcriptId: transcriptMap.get(r.id)?.id ?? null,
      })),
    });
  } catch (err) {
    console.error('List recordings error:', err);
    res.status(500).json({ error: 'Unable to load recordings.' });
  }
});

apiRouter.post('/recordings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await findUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const course = typeof req.body?.course === 'string' ? req.body.course.trim() : 'General';
    const durationSeconds = Number(req.body?.durationSeconds || 0);
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
    const mimeTypeRaw = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/webm';

    if (!title || title.length > 140) {
      res.status(400).json({ error: 'Please provide a lecture title (under 140 characters).' });
      return;
    }
    if (!audioBase64) {
      res.status(400).json({ error: 'Audio data is required.' });
      return;
    }

    // Enforce plan recording-hours limit
    const planCfg = PLANS[user.plan] || PLANS.free;
    if (planCfg.maxHours !== null) {
      const existing = await listRecordingsByUser(user.id);
      const usedSeconds = existing.reduce((sum, r) => sum + r.durationSeconds, 0);
      const limitSeconds = planCfg.maxHours * 3600;
      if (usedSeconds + Math.max(1, durationSeconds) > limitSeconds) {
        res.status(403).json({
          error: `You have reached your ${planCfg.name} limit of ${planCfg.maxHours} hours. Upgrade your plan in Settings to record more.`,
        });
        return;
      }
    }

    const saved = saveBase64Audio(audioBase64, mimeTypeRaw);
    const rec = await createRecording({
      userId: user.id,
      title,
      course: course || 'General',
      durationSeconds: Math.max(1, Number.isFinite(durationSeconds) ? durationSeconds : 60),
      fileName: saved.fileName,
      mimeType: saved.mimeType,
      fileSizeBytes: saved.sizeBytes,
      status: 'pending',
      studied: false,
      progress: 50,
    });

    res.status(201).json({ recording: { ...rec, hasTranscript: false, transcriptId: null } });
  } catch (err) {
    console.error('Create recording error:', err);
    const msg = err instanceof Error ? err.message : 'Unable to save recording.';
    res.status(400).json({ error: msg });
  }
});

apiRouter.patch('/recordings/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = req.params.id!;
    const updates: Parameters<typeof updateRecording>[2] = {};
    if (typeof req.body?.title === 'string') {
      const title = req.body.title.trim();
      if (!title || title.length > 140) {
        res.status(400).json({ error: 'Title must be between 1 and 140 characters.' });
        return;
      }
      updates.title = title;
    }
    if (typeof req.body?.course === 'string') {
      updates.course = req.body.course.trim() || 'General';
    }
    if (typeof req.body?.studied === 'boolean') {
      updates.studied = req.body.studied;
      updates.progress = req.body.studied ? 100 : 50;
    }

    const updated = await updateRecording(id, req.userId!, updates);
    if (!updated) {
      res.status(404).json({ error: 'Recording not found.' });
      return;
    }
    const tr = await findTranscriptByRecording(id, req.userId!);
    res.json({ recording: { ...updated, hasTranscript: Boolean(tr), transcriptId: tr?.id ?? null } });
  } catch (err) {
    console.error('Update recording error:', err);
    res.status(500).json({ error: 'Unable to update recording.' });
  }
});

apiRouter.delete('/recordings/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const deleted = await deleteRecording(req.params.id!, req.userId!);
    if (!deleted) {
      res.status(404).json({ error: 'Recording not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete recording error:', err);
    res.status(500).json({ error: 'Unable to delete recording.' });
  }
});

apiRouter.get('/recordings/:id/audio', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rec = await findRecordingById(req.params.id!, req.userId!);
    if (!rec || !rec.fileName) {
      res.status(404).json({ error: 'Audio file not found.' });
      return;
    }
    const safePath = resolveSafeAudioPath(rec.fileName);
    const mimeType = rec.mimeType || 'audio/wav';
    const downloadName = `${rec.title.replace(/[^a-zA-Z0-9._-]+/g, '_')}${rec.fileName.slice(rec.fileName.lastIndexOf('.'))}`;

    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.query.download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
    }
    res.sendFile(safePath);
  } catch (err) {
    console.error('Audio stream error:', err);
    res.status(500).json({ error: 'Unable to stream audio.' });
  }
});

apiRouter.post('/recordings/:id/transcribe', requireAuth, async (req: AuthRequest, res) => {
  const id = req.params.id!;
  try {
    const rec = await findRecordingById(id, req.userId!);
    if (!rec || !rec.fileName) {
      res.status(404).json({ error: 'Recording audio not found.' });
      return;
    }

    const buffer = readAudioBuffer(rec.fileName);
    if (!buffer) {
      res.status(404).json({ error: 'Stored audio file is missing.' });
      return;
    }

    await updateRecording(id, req.userId!, { status: 'processing' });

    const result = await transcribeAudioBuffer(buffer, rec.mimeType || 'audio/wav', rec.title);
    const transcript = await upsertTranscript({
      recordingId: rec.id,
      userId: req.userId!,
      content: result.content,
      summary: result.summary,
    });
    const updatedRec = await updateRecording(id, req.userId!, {
      status: 'transcribed',
      progress: Math.max(rec.progress, 90),
    });

    res.json({
      recording: updatedRec ? { ...updatedRec, hasTranscript: true, transcriptId: transcript.id } : null,
      transcript,
    });
  } catch (err) {
    console.error('Transcribe error:', err);
    await updateRecording(id, req.userId!, { status: 'failed' }).catch(() => {});
    const message = err instanceof Error ? err.message : 'Transcription failed.';
    res.status(500).json({ error: message });
  }
});

// -------- TRANSCRIPTS --------

apiRouter.get('/transcripts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const [transcripts, recordings] = await Promise.all([
      listTranscriptsByUser(req.userId!),
      listRecordingsByUser(req.userId!),
    ]);
    const recMap = new Map(recordings.map((r) => [r.id, r]));

    res.json({
      transcripts: transcripts.map((t) => {
        const rec = recMap.get(t.recordingId);
        return {
          ...t,
          recordingTitle: rec?.title ?? 'Untitled Lecture',
          course: rec?.course ?? 'General',
          recordedDate: rec?.recordedDate ?? '',
          durationSeconds: rec?.durationSeconds ?? 0,
          studied: rec?.studied ?? false,
        };
      }),
    });
  } catch (err) {
    console.error('List transcripts error:', err);
    res.status(500).json({ error: 'Unable to load transcripts.' });
  }
});

apiRouter.patch('/transcripts/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    if (!content.trim()) {
      res.status(400).json({ error: 'Transcript content cannot be empty.' });
      return;
    }
    const updated = await updateTranscriptContent(req.params.id!, req.userId!, content);
    if (!updated) {
      res.status(404).json({ error: 'Transcript not found.' });
      return;
    }
    res.json({ transcript: updated });
  } catch (err) {
    console.error('Update transcript error:', err);
    res.status(500).json({ error: 'Unable to save transcript.' });
  }
});

apiRouter.get('/transcripts/:id/download', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tr = await findTranscriptById(req.params.id!, req.userId!);
    if (!tr) {
      res.status(404).json({ error: 'Transcript not found.' });
      return;
    }
    const rec = await findRecordingById(tr.recordingId, req.userId!);
    const title = rec?.title ?? 'Redstar Transcript';
    const fileName = `${title.replace(/[^a-zA-Z0-9._-]+/g, '_')}_transcript.txt`;
    const body = `${title}\nCourse: ${rec?.course ?? 'General'}\nDate: ${rec?.recordedDate ?? ''}\n\n${tr.content}\n`;

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(body);
  } catch (err) {
    console.error('Download transcript error:', err);
    res.status(500).json({ error: 'Unable to download transcript.' });
  }
});

// -------- ADMIN PANEL (PROTECTED) --------

const adminAuthBuckets = new Map<string, { count: number; resetAt: number }>();
function checkAdminAuthRateLimit(ip: string, maxRequests = 12, windowMs = 15 * 60_000): boolean {
  const now = Date.now();
  const bucket = adminAuthBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    adminAuthBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

function getEnvAdminConfig() {
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';
  const envPassword = process.env.ADMIN_PASSWORD?.trim() || '';
  return { envEmail, envPassword, configuredViaEnv: Boolean(envPassword) };
}

// Public status check: tells UI whether to show Login or one-time first-run Setup form
apiRouter.get('/admin/status', async (_req, res) => {
  try {
    const { envEmail, configuredViaEnv } = getEnvAdminConfig();
    if (configuredViaEnv) {
      res.json({
        needsSetup: false,
        configuredViaEnv: true,
        adminEmailHint: envEmail || null,
      });
      return;
    }
    const stored = await getStoredAdminCredential();
    res.json({
      needsSetup: !stored,
      configuredViaEnv: false,
      adminEmailHint: stored?.email || null,
    });
  } catch (err) {
    console.error('Admin status error:', err);
    res.status(500).json({ error: 'Unable to check admin status.' });
  }
});

// One-time atomic first-run admin setup (disabled whenever ADMIN_PASSWORD env var is set or already claimed)
apiRouter.post('/admin/setup', async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkAdminAuthRateLimit(clientIp, 10, 15 * 60_000)) {
    res.status(429).json({ error: 'Too many attempts. Please wait and try again.' });
    return;
  }

  try {
    const { configuredViaEnv } = getEnvAdminConfig();
    if (configuredViaEnv) {
      res.status(409).json({ error: 'Admin password is already managed by server environment variables.' });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid admin email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const result = await claimAdminCredentialAtomic(email, passwordHash);
    if (!result.claimed) {
      res.status(409).json({ error: 'Admin account has already been set up. Please sign in.' });
      return;
    }

    const token = signAdminToken(email);
    res.status(201).json({ token, adminEmail: email });
  } catch (err) {
    console.error('Admin setup error:', err);
    res.status(500).json({ error: 'Unable to complete admin setup.' });
  }
});

apiRouter.post('/admin/login', async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkAdminAuthRateLimit(clientIp, 12, 15 * 60_000)) {
    res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes and try again.' });
    return;
  }

  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Admin email and password are required.' });
      return;
    }

    const { envEmail, envPassword, configuredViaEnv } = getEnvAdminConfig();
    if (configuredViaEnv) {
      // Env ADMIN_PASSWORD always overrides any stored fallback hash
      const emailOk = !envEmail || safeEqualString(email, envEmail);
      const passOk = safeEqualString(password, envPassword);
      if (!emailOk || !passOk) {
        res.status(401).json({ error: 'Invalid admin credentials.' });
        return;
      }
      const token = signAdminToken(envEmail || email);
      res.json({ token, adminEmail: envEmail || email });
      return;
    }

    const stored = await getStoredAdminCredential();
    if (!stored) {
      res.status(403).json({ error: 'Admin account is not set up yet. Complete first-run setup first.' });
      return;
    }

    const emailOk = safeEqualString(email, stored.email.toLowerCase());
    const passOk = verifyPassword(password, stored.passwordHash);
    if (!emailOk || !passOk) {
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }

    const token = signAdminToken(stored.email);
    res.json({ token, adminEmail: stored.email });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

apiRouter.post('/admin/logout', requireAdmin, async (req: AuthRequest, res) => {
  try {
    if (req.tokenJti && req.tokenExp) {
      await revokeSessionToken(req.tokenJti, req.tokenExp);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin logout error:', err);
    res.status(500).json({ error: 'Unable to sign out right now.' });
  }
});

apiRouter.get('/admin/overview', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const [stats, users, recordings, branding] = await Promise.all([
      getAdminOverviewStats(),
      listAllUsersForAdmin(),
      listAllRecordingsForAdmin(80),
      getSiteBranding(),
    ]);
    const { configuredViaEnv } = getEnvAdminConfig();
    res.json({
      adminEmail: req.userEmail,
      configuredViaEnv,
      stats,
      users,
      recordings,
      branding: toPublicBranding(branding),
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

// Admin edits student details, plan, status (active/suspended), or resets password.
// Note: Creating normal student accounts via the admin panel is intentionally disabled —
// every student registers independently through the public Sign Up interface.
apiRouter.patch('/admin/users/:id', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const userId = req.params.id!;
    const existing = await findUserById(userId);
    if (!existing) {
      res.status(404).json({ error: 'Student account not found.' });
      return;
    }

    const updates: Parameters<typeof updateUser>[1] = {};

    if (typeof req.body?.name === 'string') {
      const name = req.body.name.trim();
      if (name.length < 2 || name.length > 100) {
        res.status(400).json({ error: 'Name must be between 2 and 100 characters.' });
        return;
      }
      updates.name = name;
    }

    if (typeof req.body?.username === 'string') {
      const username = req.body.username.trim().toLowerCase();
      if (username.length > 0 && !isValidUsername(username)) {
        res.status(400).json({
          error: 'Username must be 3–30 characters using letters, numbers, dots, underscores, or hyphens.',
        });
        return;
      }
      if (username !== (existing.username || '').toLowerCase()) {
        if (username.length > 0) {
          const dup = await findUserByUsername(username);
          if (dup && dup.id !== existing.id) {
            res.status(409).json({ error: 'That username is already assigned to another student.' });
            return;
          }
        }
        updates.username = username;
      }
    }

    if (typeof req.body?.email === 'string') {
      const email = req.body.email.trim().toLowerCase();
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (email !== existing.email.toLowerCase()) {
        const dup = await findUserByEmail(email);
        if (dup) {
          res.status(409).json({ error: 'That email is already assigned to another student.' });
          return;
        }
        updates.email = email;
      }
    }

    if (typeof req.body?.school === 'string') {
      updates.school = req.body.school.trim().slice(0, 120);
    }
    if (typeof req.body?.department === 'string') {
      updates.department = req.body.department.trim().slice(0, 120);
    }
    if (typeof req.body?.level === 'string') {
      updates.level = req.body.level.trim().slice(0, 40);
    }
    if (typeof req.body?.averageGrade === 'string') {
      const allowedGrades = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'F'];
      if (allowedGrades.includes(req.body.averageGrade.trim())) {
        updates.averageGrade = req.body.averageGrade.trim();
      }
    }

    if (typeof req.body?.plan === 'string') {
      const rawPlan = req.body.plan.trim().toLowerCase();
      if (!(rawPlan in PLANS)) {
        res.status(400).json({ error: 'Plan must be free, student, payg, or pro.' });
        return;
      }
      updates.plan = rawPlan as PlanId;
    }

    if (typeof req.body?.status === 'string') {
      const rawStatus = req.body.status.trim().toLowerCase();
      if (rawStatus !== 'active' && rawStatus !== 'suspended') {
        res.status(400).json({ error: 'Status must be active or suspended.' });
        return;
      }
      updates.status = rawStatus as UserStatus;
    }

    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      if (req.body.newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters.' });
        return;
      }
      updates.passwordHash = hashPassword(req.body.newPassword);
    }

    const updated = await updateUser(userId, updates);
    if (!updated) {
      res.status(404).json({ error: 'Student account not found.' });
      return;
    }
    res.json({ user: toPublicUser(updated) });
  } catch (err) {
    console.error('Admin update user error:', err);
    res.status(500).json({ error: 'Unable to update student account.' });
  }
});

apiRouter.delete('/admin/users/:id', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const ok = await deleteUserByAdmin(req.params.id!);
    if (!ok) {
      res.status(404).json({ error: 'Student account not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete user error:', err);
    res.status(500).json({ error: 'Unable to delete student account.' });
  }
});

apiRouter.delete('/admin/recordings/:id', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const ok = await deleteRecordingByAdmin(req.params.id!);
    if (!ok) {
      res.status(404).json({ error: 'Recording not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete recording error:', err);
    res.status(500).json({ error: 'Unable to delete recording.' });
  }
});

// Admin custom logo upload (strict raster image validation, max 2 MB, no SVG to prevent XSS)
apiRouter.post('/admin/branding/logo', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const rawData = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const declaredMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
    if (!rawData) {
      res.status(400).json({ error: 'Please choose an image file to upload.' });
      return;
    }
    const cleanBase64 = rawData.replace(/^data:[^;]+;base64,/i, '').trim();
    const buf = Buffer.from(cleanBase64, 'base64');
    if (buf.length < 32) {
      res.status(400).json({ error: 'The selected image appears to be empty or corrupted.' });
      return;
    }
    if (buf.length > 2 * 1024 * 1024) {
      res.status(413).json({ error: 'Logo image must be 2 MB or smaller.' });
      return;
    }

    const detectedMime = detectImageMimeFromMagicBytes(buf);
    if (!detectedMime || !ALLOWED_LOGO_MIMES.has(detectedMime)) {
      res.status(400).json({ error: 'Unsupported logo format. Please upload a PNG, JPG, WebP, or GIF image.' });
      return;
    }
    if (declaredMime && ALLOWED_LOGO_MIMES.has(declaredMime) && declaredMime !== detectedMime) {
      res.status(400).json({ error: 'Image file extension does not match its content. Please upload a valid PNG, JPG, WebP, or GIF.' });
      return;
    }

    const saved = await updateSiteBranding({
      logoBase64: buf.toString('base64'),
      logoMimeType: detectedMime,
    });
    res.json({ branding: toPublicBranding(saved) });
  } catch (err) {
    console.error('Admin upload logo error:', err);
    res.status(500).json({ error: 'Unable to save logo right now.' });
  }
});

apiRouter.delete('/admin/branding/logo', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const saved = await updateSiteBranding({ logoBase64: null, logoMimeType: null });
    res.json({ branding: toPublicBranding(saved) });
  } catch (err) {
    console.error('Admin reset logo error:', err);
    res.status(500).json({ error: 'Unable to reset logo.' });
  }
});

apiRouter.patch('/admin/branding/announcement', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const announcement =
      typeof req.body?.announcement === 'string' ? req.body.announcement.trim().slice(0, 240) : '';
    const saved = await updateSiteBranding({ announcement });
    res.json({ branding: toPublicBranding(saved) });
  } catch (err) {
    console.error('Admin announcement error:', err);
    res.status(500).json({ error: 'Unable to save announcement.' });
  }
});
