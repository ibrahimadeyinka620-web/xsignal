import { Timestamp } from 'firebase/firestore';

export type AuthFormMode = 'login' | 'register' | 'reset';

export type OrganiserStatus = 'none' | 'active' | 'suspended';

export type RoleVerificationState = 'idle' | 'loading' | 'verified' | 'error';

export interface NotificationPrefs {
  inApp: boolean;
  email: boolean;
}

export interface UserAccount {
  uid: string;
  displayName: string;
  selectedInterests: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserPrivateProfile {
  email: string;
  faculty: string | null;
  department: string | null;
  level: string | null;
  cloudAiConsent: boolean;
  notificationPrefs: NotificationPrefs;
  updatedAt: Timestamp;
}

export interface RoleStatus {
  isAdmin: boolean;
  organiserStatus: OrganiserStatus;
  verificationState: RoleVerificationState;
  errorMessage?: string;
}

export interface StudentProfileBundle {
  userAccount: UserAccount | null;
  privateProfile: UserPrivateProfile | null;
  roleStatus: RoleStatus;
}
