import type { LectureNote, StudentProfile } from './redstarTypes';

export const DEFAULT_STUDENT_PROFILE: StudentProfile = {
  fullName: 'Daniel Johnson',
  email: 'daniel@unilag.edu.ng',
  school: 'University of Lagos',
  department: 'Computer Science',
  level: '200 Level',
  plan: 'Free',
};

export const INITIAL_NOTES: LectureNote[] = [
  {
    id: 'note-gst-101',
    courseCode: 'GST 101',
    title: 'Effective Listening & Note-Taking Skills',
    date: 'Feb 18, 2026',
    durationMinutes: 42,
    sections: [
      {
        heading: 'Core Stages of Active Listening',
        bullets: [
          'Receiving: focus completely on the lecturer and minimize phone or side-talk distractions.',
          'Interpreting: link new concepts to examples already discussed in previous classes.',
          'Evaluating: identify signal phrases such as "in summary", "take note", or "possible exam point".',
          'Responding: jot concise cues and ask clarifying questions before the class ends.',
        ],
      },
      {
        heading: 'Structured Note-Taking Methods',
        bullets: [
          'Cornell Method separates main notes, cue keywords, and a short bottom summary.',
          'Outline Format groups definitions, sub-points, and illustrations using clear indentation.',
          'Reviewing notes within 24 hours dramatically increases long-term retention for exams.',
        ],
      },
    ],
    definitions: [
      {
        term: 'Active Listening',
        meaning: 'A deliberate communication skill involving full attention, comprehension, and retention of spoken ideas.',
      },
      {
        term: 'Signal Words',
        meaning: 'Verbal cues lecturers use to highlight key definitions, lists, contrasts, or exam-relevant facts.',
      },
    ],
    summary:
      'Effective university note-taking begins with active listening during dictation. Using structured layouts like Cornell or Outlining and reviewing within 24 hours transforms messy classroom speech into reliable exam revision material.',
    examQuestions: [
      'List and explain the four main stages of active listening in a lecture hall.',
      'Differentiate between passive hearing and active listening with two classroom examples.',
      'Why is reviewing lecture notes within 24 hours recommended before semester examinations?',
    ],
    rawTranscript:
      'Alright class settle down please... today in GST 101 we are looking at effective listening and note-taking. Note that hearing is not the same as listening. Active listening has four stages: receiving, interpreting, evaluating, and responding. Make sure you catch signal words like "take note" or "in conclusion". For your own benefit, review your notes within 24 hours using Cornell or Outline format.',
  },
  {
    id: 'note-mth-102',
    courseCode: 'MTH 102',
    title: 'Integration by Parts & Definite Integrals',
    date: 'Feb 15, 2026',
    durationMinutes: 55,
    sections: [
      {
        heading: 'Integration by Parts Formula',
        bullets: [
          'Formula: ∫u dv = uv − ∫v du, derived directly from the product rule of differentiation.',
          'Use the LIATE priority rule (Logarithmic, Inverse trig, Algebraic, Trigonometric, Exponential) when picking u.',
          'Choose dv as the part that integrates cleanly without increasing algebraic complexity.',
        ],
      },
      {
        heading: 'Definite Integral Evaluation Steps',
        bullets: [
          'Evaluate the antiderivative first while keeping track of upper and lower limits [a, b].',
          'Apply the Fundamental Theorem of Calculus: F(b) − F(a).',
          'Always verify signs carefully when substituting negative lower bounds.',
        ],
      },
    ],
    definitions: [
      {
        term: 'LIATE Rule',
        meaning: 'A mnemonic for selecting the function u in integration by parts in order of differentiation simplicity.',
      },
      {
        term: 'Definite Integral',
        meaning: 'The exact signed area between a curve and the x-axis evaluated over a closed interval [a, b].',
      },
    ],
    summary:
      'Integration by parts reverses the product rule to simplify products of functions. Applying the LIATE rule avoids circular steps, while the Fundamental Theorem evaluates definite integrals cleanly between given limits.',
    examQuestions: [
      'State the integration by parts formula and evaluate ∫x e^x dx.',
      'Explain the LIATE rule and identify u and dv in ∫x ln(x) dx.',
      'Evaluate the definite integral ∫₀¹ 2x e^(x²) dx showing all steps.',
    ],
    rawTranscript:
      'Good morning everyone. Today MTH 102 covers integration by parts. Write this down: integral of u dv equals u v minus integral of v du. Remember LIATE: Log, Inverse, Algebraic, Trig, Exponential. When you get to definite integrals, evaluate at the upper limit minus the lower limit.',
  },
  {
    id: 'note-bio-101',
    courseCode: 'BIO 101',
    title: 'Cell Structure, Organelles & ATP Synthesis',
    date: 'Feb 12, 2026',
    durationMinutes: 48,
    sections: [
      {
        heading: 'Eukaryotic Organelle Functions',
        bullets: [
          'Nucleus stores genetic material (DNA) and directs cellular transcription and reproduction.',
          'Mitochondria act as the powerhouse, generating ATP through aerobic respiration.',
          'Rough Endoplasmic Reticulum (with ribosomes) synthesizes and folds secretory proteins.',
          'Golgi Apparatus modifies, packages, and ships proteins into transport vesicles.',
        ],
      },
      {
        heading: 'Stages of Cellular Respiration',
        bullets: [
          'Glycolysis occurs in the cytoplasm and breaks glucose into two pyruvate molecules.',
          'Citric Acid (Krebs) Cycle runs in the mitochondrial matrix, releasing CO₂ and electron carriers.',
          'Oxidative Phosphorylation uses the electron transport chain to produce the majority of ATP.',
        ],
      },
    ],
    definitions: [
      {
        term: 'ATP (Adenosine Triphosphate)',
        meaning: 'The universal chemical energy currency used by cells to drive metabolic reactions.',
      },
      {
        term: 'Mitochondrion',
        meaning: 'A double-membraned organelle responsible for aerobic respiration and high-yield ATP synthesis.',
      },
    ],
    summary:
      'Eukaryotic cells divide labor across membrane-bound organelles. While the nucleus coordinates genetic instructions, the mitochondria execute the Krebs cycle and electron transport chain to supply ATP for cell survival.',
    examQuestions: [
      'State three structural differences between plant and animal eukaryotic cells.',
      'Outline the three primary stages of cellular respiration and where each takes place.',
      'Why is oxygen essential during oxidative phosphorylation?',
    ],
    rawTranscript:
      'Please pay attention to this section of BIO 101 because it always comes out in tests. The mitochondrion is a double membrane organelle that makes ATP. Cellular respiration has three stages: glycolysis in the cytosol, Krebs cycle in the matrix, and oxidative phosphorylation on the inner membrane.',
  },
  {
    id: 'note-csc-201',
    courseCode: 'CSC 201',
    title: 'Data Structures: Arrays, Linked Lists & Big-O',
    date: 'Feb 10, 2026',
    durationMinutes: 50,
    sections: [
      {
        heading: 'Arrays vs. Linked Lists',
        bullets: [
          'Arrays store elements contiguously in memory, giving O(1) random access by index.',
          'Linked Lists store nodes with pointers, enabling O(1) insertion or deletion at the head.',
          'Resizing static arrays can be costly (O(n)), whereas linked lists grow dynamically as needed.',
        ],
      },
      {
        heading: 'Asymptotic Time Complexity (Big-O)',
        bullets: [
          'O(1) Constant: array index lookup or pushing onto a stack.',
          'O(log n) Logarithmic: binary search on a sorted array.',
          'O(n) Linear: scanning an unsorted list from start to finish.',
          'O(n²) Quadratic: nested loops such as basic bubble sort.',
        ],
      },
    ],
    definitions: [
      {
        term: 'Big-O Notation',
        meaning: 'A mathematical notation describing the worst-case growth rate of an algorithm as input size scales.',
      },
      {
        term: 'Linked List Node',
        meaning: 'A memory unit containing both a data payload and a pointer reference to the next node.',
      },
    ],
    summary:
      'Choosing the right data structure balances lookup speed against insertion flexibility. Arrays excel at indexed access while linked lists excel at dynamic insertions, and Big-O notation objectively compares their scaling costs.',
    examQuestions: [
      'Compare arrays and singly linked lists across memory layout, access time, and insertion time.',
      'Order the following complexities from fastest to slowest growth: O(n), O(1), O(n²), O(log n).',
      'Explain a real software scenario where a linked list is preferred over an array.',
    ],
    rawTranscript:
      'Welcome to CSC 201. Today we compare arrays and linked lists. Arrays sit in contiguous memory so index lookup is constant time O of 1. Linked lists use pointers between nodes, making head insertion easy. Always know your Big-O ordering for the mid-semester test.',
  },
];

export const DEMO_DICTATION_LINES = [
  'Alright class, please bring out your notebooks and let us begin today’s lecture.',
  'First point to take note of: every topic we discuss today forms part of the core syllabus.',
  'By definition, clear structure and consistent review help you remember complex concepts under exam pressure.',
  'Notice the three key principles: first, capture the main idea before copying every example.',
  'Second, underline every term the lecturer defines or repeats twice during dictation.',
  'Third, summarize the entire section in two or three simple sentences right after class.',
  'For your assignment and possible test question, compare these principles with real Nigerian campus case studies.',
  'In conclusion, revise these points tonight and prepare questions for our next seminar session.',
];

export function buildCleanNoteFromTranscript(input: {
  courseCode: string;
  title: string;
  rawTranscript: string;
  durationSeconds: number;
}): LectureNote {
  const cleanCourse = input.courseCode.trim().toUpperCase() || 'GST 101';
  const cleanTitle = input.title.trim() || `${cleanCourse} Lecture Notes`;
  const transcript = input.rawTranscript.trim() || DEMO_DICTATION_LINES.join(' ');
  const dateStr = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const durationMinutes = Math.max(1, Math.round(Math.max(60, input.durationSeconds) / 60));

  const sentences = transcript
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);

  const firstHalf = sentences.slice(0, Math.max(2, Math.ceil(sentences.length / 2)));
  const secondHalf = sentences.slice(Math.max(2, Math.ceil(sentences.length / 2)));

  return {
    id: `note-${Date.now()}`,
    courseCode: cleanCourse,
    title: cleanTitle,
    date: dateStr,
    durationMinutes,
    sections: [
      {
        heading: 'Core Concepts Discussed',
        bullets:
          firstHalf.length > 0
            ? firstHalf
            : [
                'Key principles introduced at the opening of the lecture.',
                'Foundational terms emphasized for upcoming assessments.',
              ],
      },
      {
        heading: 'Key Takeaways & Exam Emphasis',
        bullets:
          secondHalf.length > 0
            ? secondHalf
            : [
                'Practical application and worked examples reviewed in class.',
                'Recommended revision tasks to complete before the next lecture.',
              ],
      },
    ],
    definitions: [
      {
        term: cleanTitle.split(/\s+/).slice(0, 2).join(' '),
        meaning: `Primary subject focus introduced in ${cleanCourse}, highlighted during today's lecture dictation.`,
      },
      {
        term: 'Active Revision',
        meaning: 'Reviewing cleaned lecture notes and practicing likely exam questions within 24 hours of class.',
      },
    ],
    summary: `This ${cleanCourse} lecture on "${cleanTitle}" organizes the spoken dictation into structured headings, crisp bullet points, and highlighted definitions ready for printing or quick exam revision.`,
    examQuestions: [
      `Define the core concepts introduced in "${cleanTitle}" and give two clear examples.`,
      `Explain the main points discussed during today's ${cleanCourse} lecture in your own words.`,
      `List three practical applications or implications emphasized by the lecturer.`,
    ],
    rawTranscript: transcript,
  };
}
