export type FieldCategoryId =
  | 'all'
  | 'software-digital'
  | 'hardware-engineering'
  | 'civic-policy'
  | 'research-inquiry'
  | 'design-storytelling'
  | 'campus-ventures'
  | 'sports-physical';

export type FieldGroup =
  | 'All'
  | 'Technology & Engineering'
  | 'Civic, Research & Design'
  | 'Ventures & Physical';

export interface FieldCategory {
  id: Exclude<FieldCategoryId, 'all'>;
  indexLabel: string;
  title: string;
  group: Exclude<FieldGroup, 'All'>;
  summary: string;
  examples: string[];
  activityFormats: string[];
}

export interface NavItem {
  label: string;
  to: string;
}

export type OpportunityFormat = 'all' | 'in-person' | 'hybrid' | 'online';

export type OpportunityTypeFilter =
  | 'all'
  | 'Hackathons'
  | 'Workshops'
  | 'Research opportunities'
  | 'Student communities'
  | 'Volunteer activities'
  | 'Peer-learning activities'
  | 'Innovation challenges'
  | 'Design challenges'
  | 'Conferences'
  | 'Competitions'
  | 'Other';

export interface OpportunityFilterState {
  query: string;
  category: FieldCategoryId;
  type: OpportunityTypeFilter;
  format: OpportunityFormat;
  location: string;
  status: 'active' | 'all' | 'open' | 'upcoming' | 'closed' | 'expired';
}

export interface MilestoneSummary {
  number: string;
  title: string;
  status:
    | 'Completed'
    | 'Active in Milestone 3'
    | 'Active in Milestone 4'
    | 'Active in Milestones 5 & 6'
    | 'Release Ready (Pending Deployment)'
    | 'Planned';
  summary: string;
  deliverables: string[];
  routeLink?: {
    label: string;
    to: string;
  };
}
