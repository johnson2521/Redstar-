export type PlanId = 'free' | 'student' | 'pro';
export type RecordingStatus = 'pending' | 'processing' | 'transcribed' | 'failed';

export type PublicPage = 'home' | 'pricing' | 'login' | 'signup';
export type DashboardTab = 'dashboard' | 'recordings' | 'transcripts' | 'settings';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  plan: PlanId;
  averageGrade: string;
  isDemo: boolean;
  maxHours: number | null;
  priceDisplay: string;
  createdAt: string;
}

export interface RecordingItem {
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
  hasTranscript: boolean;
  transcriptId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TranscriptItem {
  id: string;
  recordingId: string;
  userId: string;
  content: string;
  summary: string;
  wordCount: number;
  recordingTitle: string;
  course: string;
  recordedDate: string;
  durationSeconds: number;
  studied: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  recordings: number;
  transcripts: number;
  studyProgress: number;
  averageGrade: string;
  totalDurationSeconds: number;
  maxHours: number | null;
  plan: PlanId;
}

export interface DashboardResponse {
  stats: DashboardStats;
  recentRecordings: RecordingItem[];
}
