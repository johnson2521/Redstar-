import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ALLOWED_AUDIO_MIME_TYPES, MAX_AUDIO_BYTES, UPLOAD_DIR } from './config.ts';

export function ensureUploadDir(): void {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export function resolveSafeAudioPath(fileName: string): string {
  ensureUploadDir();
  const cleanName = path.basename(fileName);
  const resolved = path.resolve(UPLOAD_DIR, cleanName);
  const base = path.resolve(UPLOAD_DIR) + path.sep;
  if (!resolved.startsWith(base)) {
    throw new Error('Invalid audio file path.');
  }
  return resolved;
}

export function normalizeMimeType(rawMime: string): string {
  const base = rawMime.split(';')[0]?.trim().toLowerCase() || '';
  if (base === 'video/webm') return 'audio/webm';
  return base;
}

export function saveBase64Audio(
  base64Data: string,
  rawMimeType: string,
): { fileName: string; mimeType: string; sizeBytes: number } {
  ensureUploadDir();
  const mimeType = normalizeMimeType(rawMimeType);
  const ext = ALLOWED_AUDIO_MIME_TYPES[mimeType] || ALLOWED_AUDIO_MIME_TYPES[rawMimeType.toLowerCase()];
  if (!ext) {
    throw new Error('Unsupported audio format. Please upload MP3, WAV, M4A, WebM, OGG, AAC, or FLAC.');
  }

  // Strip optional data URL prefix if present
  const commaIdx = base64Data.indexOf(',');
  const pureBase64 = commaIdx !== -1 && base64Data.startsWith('data:')
    ? base64Data.slice(commaIdx + 1)
    : base64Data;

  const buffer = Buffer.from(pureBase64, 'base64');
  if (buffer.length === 0) {
    throw new Error('Uploaded audio file is empty.');
  }
  if (buffer.length > MAX_AUDIO_BYTES) {
    throw new Error('Audio file exceeds the 25 MB limit.');
  }

  const fileName = `${crypto.randomUUID()}${ext}`;
  const targetPath = resolveSafeAudioPath(fileName);
  fs.writeFileSync(targetPath, buffer);

  return {
    fileName,
    mimeType,
    sizeBytes: buffer.length,
  };
}

export function readAudioBuffer(fileName: string): Buffer | null {
  try {
    const safePath = resolveSafeAudioPath(fileName);
    if (!fs.existsSync(safePath)) return null;
    return fs.readFileSync(safePath);
  } catch {
    return null;
  }
}

export function deleteAudioFile(fileName: string | null): void {
  if (!fileName) return;
  try {
    const safePath = resolveSafeAudioPath(fileName);
    if (fs.existsSync(safePath)) {
      fs.unlinkSync(safePath);
    }
  } catch {
    // Ignore cleanup errors for missing files
  }
}

/**
 * Generates a short playable soft harmonic WAV audio clip so seeded lecture samples
 * can be played and downloaded right away.
 */
export function ensureSampleWavFile(fileName: string, baseFreq = 261.63): { sizeBytes: number } {
  const safePath = resolveSafeAudioPath(fileName);
  if (fs.existsSync(safePath)) {
    return { sizeBytes: fs.statSync(safePath).size };
  }

  const sampleRate = 16000;
  const durationSeconds = 4;
  const numSamples = sampleRate * durationSeconds;
  const dataSize = numSamples * 2; // 16-bit mono
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // byte rate
  buffer.writeUInt16LE(2, 32); // block align
  buffer.writeUInt16LE(16, 34); // bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const notes = [baseFreq, baseFreq * 1.25, baseFreq * 1.5, baseFreq * 1.25];
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const segment = Math.min(3, Math.floor(t));
    const localT = t - segment;
    const freq = notes[segment] ?? baseFreq;
    const env = Math.min(1, localT / 0.08) * Math.exp(-localT * 2.5);
    const wave =
      Math.sin(2 * Math.PI * freq * t) * 0.25 +
      Math.sin(2 * Math.PI * (freq * 2) * t) * 0.06;
    const sample = Math.max(-1, Math.min(1, wave * env));
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  fs.writeFileSync(safePath, buffer);
  return { sizeBytes: buffer.length };
}
