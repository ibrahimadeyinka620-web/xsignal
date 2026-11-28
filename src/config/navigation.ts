import { NavItem } from '../types/navigation';

export const ROUTES = {
  HOME: '/',
  FIELDS: '/fields',
  OPPORTUNITIES: '/opportunities',
  OPPORTUNITY_DETAIL: '/opportunities/:opportunityId',
  ROADMAP: '/roadmap',
  DISCOVER: '/discover',
  WORKSPACE: '/workspace',
  ORGANISER: '/organiser',
  ADMIN: '/admin',
  AUTH: '/auth',
  ONBOARDING: '/onboarding',
  PROFILE: '/profile',
} as const;

export function getOpportunityDetailPath(opportunityId: string): string {
  return `/opportunities/${encodeURIComponent(opportunityId)}`;
}

export const TOP_NAV_ITEMS: NavItem[] = [
  { label: 'Home', to: ROUTES.HOME },
  { label: 'Fields', to: ROUTES.FIELDS },
  { label: 'Opportunities', to: ROUTES.OPPORTUNITIES },
  { label: 'Discover', to: ROUTES.DISCOVER },
  { label: 'Roadmap', to: ROUTES.ROADMAP },
];

export const PRIMARY_HEADER_CTA: NavItem = {
  label: 'Account Access',
  to: ROUTES.AUTH,
};

export const FOOTER_DISCOVERY_LINKS: NavItem[] = [
  { label: 'Discovery Home', to: ROUTES.HOME },
  { label: 'Explore Fields', to: ROUTES.FIELDS },
  { label: 'Opportunities Directory', to: ROUTES.OPPORTUNITIES },
  { label: 'Hybrid AI Discovery', to: ROUTES.DISCOVER },
  { label: 'Milestone Roadmap', to: ROUTES.ROADMAP },
];

export const FOOTER_ACCOUNT_LINKS: NavItem[] = [
  { label: 'Account Access', to: ROUTES.AUTH },
  { label: 'Student Workspace', to: ROUTES.WORKSPACE },
  { label: 'Profile & Interests', to: ROUTES.PROFILE },
];
