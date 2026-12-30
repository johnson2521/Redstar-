import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Use process.cwd() so paths stay valid when bundled to dist-server/server.mjs
export const ROOT_DIR = process.cwd() || path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const STORE_FILE = path.join(DATA_DIR, 'redstar-store.json');

export type PlanId = 'free' | 'student' | 'pro';

export interface PlanConfig {
  id: PlanId;
  name: string;
  priceMonthlyCents: number;
  priceDisplay: string;
  maxHours: number | null; // null = unlimited
  features: string[];
  popular?: boolean;
}

export const PLANS: Record<PlanId, PlanConfig> = {
  free: {
    id: 'free',
    name: 'Free Plan',
    priceMonthlyCents: 0,
    priceDisplay: '$0',
    maxHours: 5,
    features: ['Record up to 5 hours', 'Basic transcription', 'Access on web'],
  },
  pro: {
    id: 'pro',
    name: 'Pro Plan',
    priceMonthlyCents: 999,
    priceDisplay: '$9.99',
    maxHours: null,
    popular: true,
    features: ['Unlimited recording', 'Advanced transcription', 'Priority support'],
  },
  student: {
    id: 'student',
    name: 'Student Plan',
    priceMonthlyCents: 499,
    priceDisplay: '$4.99',
    maxHours: 20,
    features: ['Record up to 20 hours', 'Premium features', 'Student support'],
  },
};

export const ALLOWED_AUDIO_MIME_TYPES: Record<string, string> = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/wave': '.wav',
  'audio/webm': '.webm',
  'audio/ogg': '.ogg',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/flac': '.flac',
  'video/webm': '.webm',
};

export const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB

export function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS || '';
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (process.env.APP_URL) {
    list.push(process.env.APP_URL.trim());
  }
  return Array.from(new Set(list));
}
