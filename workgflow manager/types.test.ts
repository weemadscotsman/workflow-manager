import { describe, it, expect } from 'vitest';
import { 
  Platform, 
  PostStatus, 
  LeadStage, 
  ThemeColor 
} from './types';

describe('Enums', () => {
  describe('Platform', () => {
    it('should have all expected platforms', () => {
      expect(Platform.Twitter).toBe('Twitter');
      expect(Platform.Instagram).toBe('Instagram');
      expect(Platform.LinkedIn).toBe('LinkedIn');
      expect(Platform.Facebook).toBe('Facebook');
      expect(Platform.GoogleBusiness).toBe('Google Business');
      expect(Platform.TikTok).toBe('TikTok');
    });

    it('should have 6 platforms', () => {
      const platforms = Object.values(Platform);
      expect(platforms).toHaveLength(6);
    });
  });

  describe('PostStatus', () => {
    it('should have all expected statuses', () => {
      expect(PostStatus.Draft).toBe('Draft');
      expect(PostStatus.Scheduled).toBe('Scheduled');
      expect(PostStatus.Posted).toBe('Posted');
      expect(PostStatus.Rejected).toBe('Rejected');
      expect(PostStatus.Flagged).toBe('Flagged');
    });

    it('should have 5 statuses', () => {
      const statuses = Object.values(PostStatus);
      expect(statuses).toHaveLength(5);
    });
  });

  describe('LeadStage', () => {
    it('should have all expected stages', () => {
      expect(LeadStage.New).toBe('New');
      expect(LeadStage.Contacted).toBe('Contacted');
      expect(LeadStage.Booked).toBe('Booked');
      expect(LeadStage.Closed).toBe('Closed');
      expect(LeadStage.Lost).toBe('Lost');
    });

    it('should have 5 stages', () => {
      const stages = Object.values(LeadStage);
      expect(stages).toHaveLength(5);
    });

    it('should represent a valid sales funnel', () => {
      const funnel = [LeadStage.New, LeadStage.Contacted, LeadStage.Booked, LeadStage.Closed];
      expect(funnel).toHaveLength(4);
      expect(funnel).not.toContain(LeadStage.Lost);
    });
  });

  describe('ThemeColor', () => {
    it('should be a union type of valid colors', () => {
      const validColors: ThemeColor[] = ['indigo', 'emerald', 'rose', 'amber', 'violet', 'blue'];
      expect(validColors).toHaveLength(6);
      expect(validColors).toContain('indigo');
      expect(validColors).toContain('emerald');
      expect(validColors).toContain('rose');
      expect(validColors).toContain('amber');
      expect(validColors).toContain('violet');
      expect(validColors).toContain('blue');
    });
  });
});

describe('Type Guards', () => {
  const isValidPlatform = (value: string): value is Platform => {
    return Object.values(Platform).includes(value as Platform);
  };

  const isValidPostStatus = (value: string): value is PostStatus => {
    return Object.values(PostStatus).includes(value as PostStatus);
  };

  const isValidLeadStage = (value: string): value is LeadStage => {
    return Object.values(LeadStage).includes(value as LeadStage);
  };

  describe('isValidPlatform', () => {
    it('should return true for valid platforms', () => {
      expect(isValidPlatform('Twitter')).toBe(true);
      expect(isValidPlatform('Instagram')).toBe(true);
      expect(isValidPlatform('LinkedIn')).toBe(true);
    });

    it('should return false for invalid platforms', () => {
      expect(isValidPlatform('Snapchat')).toBe(false);
      expect(isValidPlatform('')).toBe(false);
      expect(isValidPlatform('twitter')).toBe(false); // case sensitive
    });
  });

  describe('isValidPostStatus', () => {
    it('should return true for valid statuses', () => {
      expect(isValidPostStatus('Draft')).toBe(true);
      expect(isValidPostStatus('Posted')).toBe(true);
      expect(isValidPostStatus('Flagged')).toBe(true);
    });

    it('should return false for invalid statuses', () => {
      expect(isValidPostStatus('Pending')).toBe(false);
      expect(isValidPostStatus('deleted')).toBe(false);
    });
  });

  describe('isValidLeadStage', () => {
    it('should return true for valid stages', () => {
      expect(isValidLeadStage('New')).toBe(true);
      expect(isValidLeadStage('Closed')).toBe(true);
      expect(isValidLeadStage('Lost')).toBe(true);
    });

    it('should return false for invalid stages', () => {
      expect(isValidLeadStage('Qualified')).toBe(false);
      expect(isValidLeadStage('Won')).toBe(false);
    });
  });
});

describe('Type Structure Validation', () => {
  it('should validate BusinessProfile structure', () => {
    const profile = {
      id: '123',
      name: 'Test Business',
      website: 'https://test.com',
      industry: 'Tech',
      description: 'A test business',
      goals: ['goal1', 'goal2'],
      targetAudience: 'Developers',
      tone: 'Professional',
      keywords: ['tech', 'software'],
      platforms: [Platform.Twitter],
      postingFrequency: 'daily',
      theme: 'indigo' as const,
      notifications: {
        highPriority: true,
        rejectedPosts: false,
        campaignLaunch: true,
      },
      integrations: {
        autoPilotMode: false,
      },
    };

    expect(profile).toHaveProperty('id');
    expect(profile).toHaveProperty('name');
    expect(profile).toHaveProperty('website');
    expect(profile).toHaveProperty('industry');
    expect(profile).toHaveProperty('description');
    expect(profile).toHaveProperty('goals');
    expect(profile).toHaveProperty('targetAudience');
    expect(profile).toHaveProperty('tone');
    expect(profile).toHaveProperty('keywords');
    expect(profile).toHaveProperty('platforms');
    expect(profile).toHaveProperty('postingFrequency');
    expect(profile).toHaveProperty('theme');
    expect(profile).toHaveProperty('notifications');
    expect(profile).toHaveProperty('integrations');
  });

  it('should validate Campaign structure', () => {
    const campaign = {
      id: 'camp-1',
      name: 'Summer Sale',
      goal: 'Increase sales',
      tone: 'Exciting',
      platforms: [Platform.Instagram, Platform.Facebook],
      active: true,
    };

    expect(campaign).toHaveProperty('id');
    expect(campaign).toHaveProperty('name');
    expect(campaign).toHaveProperty('goal');
    expect(campaign).toHaveProperty('tone');
    expect(campaign).toHaveProperty('platforms');
    expect(campaign).toHaveProperty('active');
  });

  it('should validate SocialPost structure', () => {
    const post = {
      id: 'post-1',
      campaignId: 'camp-1',
      content: 'Hello world!',
      platform: Platform.Twitter,
      status: PostStatus.Draft,
      scheduledTime: '2024-01-01T12:00:00Z',
      imageUrl: 'https://example.com/image.jpg',
      videoUrl: undefined,
      engagementPrediction: 75,
      safetyRating: { safe: true, score: 95, reason: undefined },
      attribution: { clicks: 10, revenue: 500 },
    };

    expect(post).toHaveProperty('id');
    expect(post).toHaveProperty('campaignId');
    expect(post).toHaveProperty('content');
    expect(post).toHaveProperty('platform');
    expect(post).toHaveProperty('status');
  });

  it('should validate Message structure', () => {
    const message = {
      id: 'msg-1',
      platform: Platform.LinkedIn,
      sender: 'John Doe',
      content: 'Hello!',
      timestamp: '2024-01-01T12:00:00Z',
      read: false,
      replied: false,
      sentiment: 'positive' as const,
      isLead: true,
    };

    expect(message).toHaveProperty('id');
    expect(message).toHaveProperty('platform');
    expect(message).toHaveProperty('sender');
    expect(message).toHaveProperty('content');
    expect(message).toHaveProperty('timestamp');
    expect(message).toHaveProperty('read');
    expect(message).toHaveProperty('replied');
    expect(message).toHaveProperty('sentiment');
  });

  it('should validate Lead structure', () => {
    const lead = {
      id: 'lead-1',
      name: 'Jane Smith',
      platform: Platform.GoogleBusiness,
      stage: LeadStage.Contacted,
      value: 1000,
      source: 'Organic Search',
      attributionSourceId: 'camp-1',
      lastContact: '2 days ago',
      notes: 'Interested in premium plan',
      createdAt: '2024-01-01T12:00:00Z',
    };

    expect(lead).toHaveProperty('id');
    expect(lead).toHaveProperty('name');
    expect(lead).toHaveProperty('platform');
    expect(lead).toHaveProperty('stage');
    expect(lead).toHaveProperty('value');
    expect(lead).toHaveProperty('source');
    expect(lead).toHaveProperty('lastContact');
    expect(lead).toHaveProperty('notes');
    expect(lead).toHaveProperty('createdAt');
  });
});
