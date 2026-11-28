import { FieldCategory, FieldGroup } from '../types/navigation';

export const FIELD_GROUPS: FieldGroup[] = [
  'All',
  'Technology & Engineering',
  'Civic, Research & Design',
  'Ventures & Physical',
];

export const FIELDS_NON_RESTRICTIVE_NOTE =
  'These seven categories are starting examples to help students orient their exploration—not boundaries or limits on future interests, fields, or opportunities.';

export const STARTING_FIELDS: FieldCategory[] = [
  {
    id: 'software-digital',
    indexLabel: '01',
    title: 'Software & Digital Systems',
    group: 'Technology & Engineering',
    summary:
      'Building web applications, data tools, open-source infrastructure, cybersecurity skills, and practical digital problem-solving across campus communities.',
    examples: [
      'Web & mobile engineering',
      'Data analysis',
      'Cybersecurity',
      'Open-source clubs',
    ],
    activityFormats: ['Hackathons', 'Workshops', 'Peer-learning activities'],
  },
  {
    id: 'hardware-engineering',
    indexLabel: '02',
    title: 'Hardware & Engineering',
    group: 'Technology & Engineering',
    summary:
      'Designing physical systems, embedded electronics, robotics, renewable energy prototypes, and applied engineering builds beyond lecture halls.',
    examples: [
      'Embedded systems & IoT',
      'Robotics prototyping',
      'Energy & materials',
      'CAD fabrication',
    ],
    activityFormats: ['Innovation challenges', 'Design challenges', 'Workshops'],
  },
  {
    id: 'civic-policy',
    indexLabel: '03',
    title: 'Civic Impact & Policy',
    group: 'Civic, Research & Design',
    summary:
      'Engaging public policy, community service, student advocacy, environmental stewardship, and institutional dialogue that serve society.',
    examples: [
      'Public policy dialogue',
      'Community outreach',
      'Sustainability projects',
      'Civic technology',
    ],
    activityFormats: ['Volunteer activities', 'Conferences', 'Student communities'],
  },
  {
    id: 'research-inquiry',
    indexLabel: '04',
    title: 'Research & Lab Inquiry',
    group: 'Civic, Research & Design',
    summary:
      'Participating in undergraduate research, interdisciplinary reading groups, laboratory assistantships, and scholarly inquiry across faculties.',
    examples: [
      'Faculty lab projects',
      'Research colloquia',
      'Field data collection',
      'Academic writing',
    ],
    activityFormats: ['Research opportunities', 'Conferences', 'Peer-learning activities'],
  },
  {
    id: 'design-storytelling',
    indexLabel: '05',
    title: 'Design & Storytelling',
    group: 'Civic, Research & Design',
    summary:
      'Practising product design, visual communication, campus journalism, archival storytelling, and human-centred creative craft.',
    examples: [
      'Interface & graphic design',
      'Editorial journalism',
      'Documentary media',
      'Creative direction',
    ],
    activityFormats: ['Design challenges', 'Workshops', 'Student communities'],
  },
  {
    id: 'campus-ventures',
    indexLabel: '06',
    title: 'Campus Ventures',
    group: 'Ventures & Physical',
    summary:
      'Testing early-stage ideas, building student-led enterprises, learning customer discovery, and solving everyday campus problems sustainably.',
    examples: [
      'Social enterprises',
      'Product validation',
      'Venture clinics',
      'Cooperative initiatives',
    ],
    activityFormats: ['Competitions', 'Innovation challenges', 'Workshops'],
  },
  {
    id: 'sports-physical',
    indexLabel: '07',
    title: 'Sports & Physical Activities',
    group: 'Ventures & Physical',
    summary:
      'Discovering campus athletic communities, recreational physical pursuits, fitness clubs, and sporting participation outside academic coursework.',
    examples: [
      'Football',
      'Basketball',
      'Athletics',
      'Other campus sports & fitness',
    ],
    activityFormats: ['Student communities', 'Peer-learning activities', 'Volunteer activities'],
  },
];
