import {
  ChartNoAxesCombined,
  ClipboardList,
  LayoutDashboard,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';

export type View = 'overview' | 'history' | 'insights' | 'care-summary' | 'profile';
export const NAV: Array<{ id: View; path: string; label: string; icon: LucideIcon }> = [
  { id: 'overview', path: '/overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'history', path: '/history', label: 'Symptom history', icon: ClipboardList },
  { id: 'insights', path: '/insights', label: 'Health insights', icon: ChartNoAxesCombined },
  { id: 'care-summary', path: '/care-summary', label: 'Care summary', icon: Stethoscope },
];
export const PAGE_TITLES: Record<View, { title: string; description: string }> = {
  overview: {
    title: 'Your health, a little clearer.',
    description: 'A thoughtful view of how you’ve been feeling, one check-in at a time.',
  },
  history: {
    title: 'Your symptom history',
    description: 'Every detail in one place. Search, explore, and revisit your check-ins.',
  },
  insights: {
    title: 'Understand your patterns',
    description: 'Explore what your everyday observations can tell you over time.',
  },
  'care-summary': {
    title: 'Your care summary',
    description:
      'A clearer conversation starts with a little context. Bring yours to your next visit.',
  },
  profile: {
    title: 'Your profile',
    description: 'Your personal details and account settings, all in one place.',
  },
};
