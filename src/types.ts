export enum UserRole {
  Citizen = 'Citizen',
  Validator = 'Validator',
  Official = 'Official',
  Admin = 'Admin'
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: UserRole;
  reputationScore: number; // For weighted validation
  department?: string; // For Officials
}

export type IssueCategory =
  | 'Roads & Sidewalks'
  | 'Utilities & Streetlights'
  | 'Sanitation & Waste'
  | 'Parks & Public Spaces'
  | 'Public Safety & Hazards';

export type IssueStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Acknowledged'
  | 'Assigned'
  | 'In Progress'
  | 'Awaiting Community Input'
  | 'Resolved'
  | 'Closed'
  | 'Reopened';

export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export interface AIAssessment {
  priority: PriorityLevel;
  suggestedDepartment: string;
  duplicateClusterId?: string;
  confidenceScore: number;
  urgencyTag: string;
  explanation: string;
  relevanceExplanation?: string;
}

export interface Comment {
  id: string;
  reportId: string;
  userId: string;
  userName: string;
  userAvatar: string;
  userRole: UserRole;
  text: string;
  timestamp: string;
}

export interface StatusHistoryEntry {
  id: string;
  reportId: string;
  status: IssueStatus;
  note: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
}

export interface AuditLogEntry {
  id: string;
  reportId?: string;
  actionType: string; // 'SUBMISSION' | 'AI_ASSESSMENT' | 'OVERRIDE' | 'STATUS_CHANGE' | 'VALIDATION' | 'COMMENT_MODERATION'
  actorName: string;
  actorRole: string;
  details: string;
  timestamp: string;
}

export interface IssueReport {
  id: string;
  title: string;
  description: string;
  category: IssueCategory;
  photos: string[]; // base64 or placeholder URLs
  latitude: number;
  longitude: number;
  address: string;
  timestamp: string;
  reporterId: string;
  reporterName: string;
  reporterEmail: string;
  reporterAvatar: string;
  status: IssueStatus;
  aiAssessment: AIAssessment;
  priorityOverride?: {
    originalPriority: PriorityLevel;
    newPriority: PriorityLevel;
    reason: string;
    actorName: string;
    timestamp: string;
  };
  communityScore: number; // calculated score
  upvotes: string[]; // userIds
  sameIssueClaims: string[]; // userIds of those who observed the same issue
  resolvedClaims: string[]; // userIds of those who say it's resolved
  assignedTo?: string; // department or official
  comments: Comment[];
  history: StatusHistoryEntry[];
}

export interface Notification {
  id: string;
  userId: string;
  reportId: string;
  reportTitle: string;
  type: 'STATUS_CHANGE' | 'AI_ASSESS' | 'COMMENT' | 'VALIDATION';
  message: string;
  read: boolean;
  timestamp: string;
}

export interface DashboardStats {
  totalReports: number;
  openReports: number;
  closedReports: number;
  avgAckHours: number;
  avgResolutionHours: number;
  byCategory: { name: string; value: number }[];
  byStatus: { name: string; value: number }[];
  byPriority: { name: string; value: number }[];
  timeline: { date: string; submitted: number; resolved: number }[];
  recentAuditLogs: AuditLogEntry[];
}
