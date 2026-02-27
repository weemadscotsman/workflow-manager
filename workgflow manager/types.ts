
export enum Platform {
  Twitter = 'Twitter',
  Instagram = 'Instagram',
  LinkedIn = 'LinkedIn',
  Facebook = 'Facebook',
  GoogleBusiness = 'Google Business',
  TikTok = 'TikTok'
}

export enum PostStatus {
  Draft = 'Draft',
  Scheduled = 'Scheduled',
  Posted = 'Posted',
  Rejected = 'Rejected',
  Flagged = 'Flagged' // Safety violation
}

export type ThemeColor = 'indigo' | 'emerald' | 'rose' | 'amber' | 'violet' | 'blue';

export interface BusinessProfile {
  id: string;
  name: string;
  website: string;
  industry: string;
  description: string;
  goals: string[];
  targetAudience: string;
  tone: string;
  keywords: string[];
  platforms: Platform[];
  postingFrequency: string;
  theme: ThemeColor;
  notifications: {
    highPriority: boolean;
    rejectedPosts: boolean;
    campaignLaunch: boolean;
  };
  integrations: {
    zapierWebhookUrl?: string; // For posting content
    makeWebhookUrl?: string;   // For handling replies
    autoPilotMode: boolean;    // If true, automatically approves replies
  };
}

export interface Campaign {
  id: string;
  name: string;
  goal: string;
  tone: string;
  platforms: Platform[];
  active: boolean;
}

export interface StrategicPlan {
  campaignName: string;
  goal: string;
  tone: string;
  platforms: Platform[];
  strategySummary: string;
}

export interface SafetyRating {
  safe: boolean;
  score: number; // 0-100, 100 is safest
  reason?: string;
}

export interface SocialPost {
  id: string;
  campaignId: string;
  content: string;
  platform: Platform;
  status: PostStatus;
  scheduledTime?: string;
  imageUrl?: string;
  videoUrl?: string;
  engagementPrediction?: number; // 0-100 score
  safetyRating?: SafetyRating;
  attribution?: {
    clicks: number;
    revenue: number;
  };
}

export interface Message {
  id: string;
  platform: Platform;
  sender: string;
  content: string;
  timestamp: string;
  read: boolean;
  replied: boolean;
  sentiment: 'positive' | 'neutral' | 'negative';
  isLead?: boolean;
}

export interface AnalyticsData {
  name: string;
  value: number;
  revenue?: number; // Added for attribution
}

// --- CRM TYPES ---
export enum LeadStage {
  New = 'New',
  Contacted = 'Contacted',
  Booked = 'Booked',
  Closed = 'Closed',
  Lost = 'Lost'
}

export interface Lead {
  id: string;
  name: string;
  platform: Platform;
  stage: LeadStage;
  value: number; // Estimated deal value
  source: string; // e.g., "Instagram DM" or "Campaign: Summer"
  attributionSourceId?: string; // ID of the Campaign or Post that generated this lead
  lastContact: string;
  notes: string;
  createdAt: string; // ISO date for timeline tracking
}
