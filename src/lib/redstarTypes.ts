export type AppRoute =
  | 'home'
  | 'pricing'
  | 'auth'
  | 'dashboard'
  | 'record'
  | 'note'
  | 'admin';

export type SubscriptionTier = 'Free' | 'Student' | 'Pay-as-you-go';

export interface StudentProfile {
  id?: string;
  fullName: string;
  username: string;
  email: string;
  school: string;
  department: string;
  level: string;
  plan: SubscriptionTier;
}

export interface NoteSection {
  heading: string;
  bullets: string[];
}

export interface NoteDefinition {
  term: string;
  meaning: string;
}

export interface LectureNote {
  id: string;
  courseCode: string;
  title: string;
  date: string;
  durationMinutes: number;
  sections: NoteSection[];
  definitions: NoteDefinition[];
  summary: string;
  examQuestions: string[];
  rawTranscript?: string;
}

export const COURSE_FOLDERS = ['GST 101', 'MTH 102', 'BIO 101', 'CSC 201'] as const;

export const NIGERIAN_PLANS: Array<{
  id: SubscriptionTier;
  name: string;
  price: string;
  cadence: string;
  popular?: boolean;
  features: string[];
  buttonLabel: string;
}> = [
  {
    id: 'Free',
    name: 'Free',
    price: '₦0',
    cadence: 'forever',
    features: ['3 lectures/month', '30 mins each', 'PDF with watermark'],
    buttonLabel: 'Start Free',
  },
  {
    id: 'Student',
    name: 'Student',
    price: '₦2,000',
    cadence: '/month',
    popular: true,
    features: [
      '30 lectures/month',
      'Clean PDF',
      'Exam questions',
      'No watermark',
    ],
    buttonLabel: 'Go Student',
  },
  {
    id: 'Pay-as-you-go',
    name: 'Pay-as-you-go',
    price: '₦200',
    cadence: '/per lecture',
    features: ['Pay only when you need it', 'Clean PDF', 'No monthly lock-in'],
    buttonLabel: 'Pay Per Lecture',
  },
];
