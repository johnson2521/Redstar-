import type {
  DashboardResponse,
  PlanId,
  PublicUser,
  RecordingItem,
  TranscriptItem,
} from './types';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

// Held strictly in JS memory — never persisted in localStorage or sessionStorage.
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

function buildUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(buildUrl(path), { ...init, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message = (data && typeof data.error === 'string' && data.error) || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  async register(payload: { name: string; email: string; password: string; plan?: PlanId }) {
    const data = await apiFetch<{ token: string; user: PublicUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(data.token);
    return data.user;
  },

  async login(payload: { email: string; password: string }) {
    const data = await apiFetch<{ token: string; user: PublicUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(data.token);
    return data.user;
  },

  async demoLogin() {
    const data = await apiFetch<{ token: string; user: PublicUser }>('/api/auth/demo', {
      method: 'POST',
    });
    setAuthToken(data.token);
    return data.user;
  },

  logout() {
    setAuthToken(null);
  },

  async getDashboard() {
    return apiFetch<DashboardResponse>('/api/dashboard');
  },

  async getRecordings() {
    return apiFetch<{ recordings: RecordingItem[] }>('/api/recordings');
  },

  async createRecording(payload: {
    title: string;
    course: string;
    durationSeconds: number;
    mimeType: string;
    audioBase64: string;
  }) {
    return apiFetch<{ recording: RecordingItem }>('/api/recordings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateRecording(id: string, payload: { title?: string; course?: string; studied?: boolean }) {
    return apiFetch<{ recording: RecordingItem }>(`/api/recordings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteRecording(id: string) {
    return apiFetch<{ ok: boolean }>(`/api/recordings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async transcribeRecording(id: string) {
    return apiFetch<{ recording: RecordingItem | null; transcript: TranscriptItem }>(
      `/api/recordings/${encodeURIComponent(id)}/transcribe`,
      { method: 'POST' },
    );
  },

  async getTranscripts() {
    return apiFetch<{ transcripts: TranscriptItem[] }>('/api/transcripts');
  },

  async updateTranscript(id: string, content: string) {
    return apiFetch<{ transcript: TranscriptItem }>(`/api/transcripts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    });
  },

  async updateAccount(payload: {
    name?: string;
    email?: string;
    averageGrade?: string;
    currentPassword?: string;
    newPassword?: string;
  }) {
    return apiFetch<{ user: PublicUser }>('/api/account', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async updateSubscription(plan: PlanId) {
    return apiFetch<{ user: PublicUser }>('/api/subscription', {
      method: 'PATCH',
      body: JSON.stringify({ plan }),
    });
  },

  async seedSamples() {
    return apiFetch<{ ok: boolean }>('/api/account/seed-samples', { method: 'POST' });
  },

  async fetchAudioBlobUrl(recordingId: string): Promise<string> {
    const headers = new Headers();
    if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
    const res = await fetch(buildUrl(`/api/recordings/${encodeURIComponent(recordingId)}/audio`), { headers });
    if (!res.ok) throw new Error('Unable to load audio for playback.');
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  async downloadAudio(recording: RecordingItem): Promise<void> {
    const headers = new Headers();
    if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
    const res = await fetch(
      buildUrl(`/api/recordings/${encodeURIComponent(recording.id)}/audio?download=1`),
      { headers },
    );
    if (!res.ok) throw new Error('Unable to download recording.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const ext = recording.fileName?.includes('.') ? recording.fileName.slice(recording.fileName.lastIndexOf('.')) : '.wav';
    a.href = url;
    a.download = `${recording.title.replace(/[^a-zA-Z0-9._-]+/g, '_')}${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  async downloadTranscript(transcriptId: string, title: string): Promise<void> {
    const headers = new Headers();
    if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
    const res = await fetch(buildUrl(`/api/transcripts/${encodeURIComponent(transcriptId)}/download`), { headers });
    if (!res.ok) throw new Error('Unable to download transcript.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^a-zA-Z0-9._-]+/g, '_')}_transcript.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  if (safe < 60) return `${safe} sec`;
  const mins = Math.floor(safe / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs} hr ${remMins} min` : `${hrs} hr`;
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatHours(seconds: number): string {
  return (seconds / 3600).toFixed(1);
}
