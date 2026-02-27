import { describe, it, expect, vi, beforeEach } from 'vitest';
import { StorageService } from './storageService';
import { BusinessProfile, Campaign, Platform, LeadStage, SocialPost, PostStatus, Message } from '../types';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    clear: vi.fn(() => {
      store = {};
    }),
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

describe('StorageService', () => {
  beforeEach(() => {
    localStorageMock.clear();
    vi.clearAllMocks();
  });

  describe('Profile', () => {
    const mockProfile: BusinessProfile = {
      id: 'test-id',
      name: 'Test Business',
      website: 'https://test.com',
      industry: 'Technology',
      description: 'A test business',
      goals: ['Increase sales'],
      targetAudience: 'Tech enthusiasts',
      tone: 'Professional',
      keywords: ['tech', 'software'],
      platforms: [Platform.Twitter, Platform.Instagram],
      postingFrequency: 'daily',
      theme: 'indigo',
      notifications: {
        highPriority: true,
        rejectedPosts: false,
        campaignLaunch: true,
      },
      integrations: {
        autoPilotMode: false,
      },
    };

    it('should save and retrieve profile', () => {
      StorageService.saveProfile(mockProfile);
      const retrieved = StorageService.getProfile();
      expect(retrieved).toEqual(mockProfile);
    });

    it('should return null when no profile exists', () => {
      const retrieved = StorageService.getProfile();
      expect(retrieved).toBeNull();
    });

    it('should update existing profile', () => {
      StorageService.saveProfile(mockProfile);
      const updatedProfile = { ...mockProfile, name: 'Updated Business' };
      StorageService.saveProfile(updatedProfile);
      const retrieved = StorageService.getProfile();
      expect(retrieved?.name).toBe('Updated Business');
    });
  });

  describe('Campaigns', () => {
    const mockCampaign: Campaign = {
      id: 'camp-1',
      name: 'Summer Sale',
      goal: 'Increase revenue',
      tone: 'Exciting',
      platforms: [Platform.Facebook, Platform.Instagram],
      active: true,
    };

    it('should save and retrieve campaigns', () => {
      StorageService.saveCampaign(mockCampaign);
      const campaigns = StorageService.getCampaigns();
      expect(campaigns).toHaveLength(1);
      expect(campaigns[0]).toEqual(mockCampaign);
    });

    it('should return empty array when no campaigns exist', () => {
      const campaigns = StorageService.getCampaigns();
      expect(campaigns).toEqual([]);
    });

    it('should update existing campaign', () => {
      StorageService.saveCampaign(mockCampaign);
      const updatedCampaign = { ...mockCampaign, name: 'Winter Sale', active: false };
      StorageService.saveCampaign(updatedCampaign);
      const campaigns = StorageService.getCampaigns();
      expect(campaigns).toHaveLength(1);
      expect(campaigns[0].name).toBe('Winter Sale');
      expect(campaigns[0].active).toBe(false);
    });

    it('should save multiple campaigns', () => {
      const campaign2: Campaign = { ...mockCampaign, id: 'camp-2', name: 'Holiday Special' };
      StorageService.saveCampaign(mockCampaign);
      StorageService.saveCampaign(campaign2);
      const campaigns = StorageService.getCampaigns();
      expect(campaigns).toHaveLength(2);
    });
  });

  describe('Posts', () => {
    const mockPost: SocialPost = {
      id: 'post-1',
      campaignId: 'camp-1',
      content: 'Check out our new product!',
      platform: Platform.Twitter,
      status: PostStatus.Draft,
      scheduledTime: '2024-01-01T12:00:00Z',
    };

    it('should save and retrieve posts', () => {
      StorageService.savePosts([mockPost]);
      const posts = StorageService.getPosts();
      expect(posts).toHaveLength(1);
      expect(posts[0]).toEqual(mockPost);
    });

    it('should merge posts with existing ones', () => {
      const post2: SocialPost = { ...mockPost, id: 'post-2' };
      StorageService.savePosts([mockPost]);
      StorageService.savePosts([post2]);
      const posts = StorageService.getPosts();
      expect(posts).toHaveLength(2);
    });

    it('should update existing post', () => {
      StorageService.savePosts([mockPost]);
      const updatedPost = { ...mockPost, status: PostStatus.Posted };
      StorageService.savePosts([updatedPost]);
      const posts = StorageService.getPosts();
      expect(posts).toHaveLength(1);
      expect(posts[0].status).toBe(PostStatus.Posted);
    });
  });

  describe('Messages', () => {
    const mockMessage: Message = {
      id: 'msg-1',
      platform: Platform.Instagram,
      sender: 'user1',
      content: 'Hello!',
      timestamp: '2024-01-01T12:00:00Z',
      read: false,
      replied: false,
      sentiment: 'positive',
    };

    it('should save and retrieve messages', () => {
      StorageService.saveMessage(mockMessage);
      const messages = StorageService.getMessages();
      expect(messages).toHaveLength(1);
      expect(messages[0]).toEqual(mockMessage);
    });

    it('should add new messages to the beginning', () => {
      const msg2: Message = { ...mockMessage, id: 'msg-2', content: 'Second message' };
      StorageService.saveMessage(mockMessage);
      StorageService.saveMessage(msg2);
      const messages = StorageService.getMessages();
      expect(messages[0].id).toBe('msg-2');
      expect(messages[1].id).toBe('msg-1');
    });

    it('should update existing message', () => {
      StorageService.saveMessage(mockMessage);
      const updatedMsg = { ...mockMessage, read: true, replied: true };
      StorageService.saveMessage(updatedMsg);
      const messages = StorageService.getMessages();
      expect(messages).toHaveLength(1);
      expect(messages[0].read).toBe(true);
      expect(messages[0].replied).toBe(true);
    });

    it('should get message history by sender', () => {
      const msg2: Message = { ...mockMessage, id: 'msg-2', timestamp: '2024-01-02T12:00:00Z' };
      const msg3: Message = { ...mockMessage, id: 'msg-3', sender: 'user2', timestamp: '2024-01-03T12:00:00Z' };
      StorageService.saveMessage(mockMessage);
      StorageService.saveMessage(msg2);
      StorageService.saveMessage(msg3);
      
      const history = StorageService.getHistoryBySender('user1');
      expect(history).toHaveLength(2);
      expect(history[0].id).toBe('msg-1'); // Sorted by timestamp
      expect(history[1].id).toBe('msg-2');
    });

    it('should add multiple messages at once', () => {
      const msg2: Message = { ...mockMessage, id: 'msg-2' };
      StorageService.addMessages([mockMessage, msg2]);
      const messages = StorageService.getMessages();
      expect(messages).toHaveLength(2);
    });
  });

  describe('Leads', () => {
    it('should return seed leads when empty', () => {
      const leads = StorageService.getLeads();
      expect(leads.length).toBeGreaterThan(0);
      expect(leads[0]).toHaveProperty('id');
      expect(leads[0]).toHaveProperty('name');
      expect(leads[0]).toHaveProperty('stage');
    });

    it('should save and retrieve leads', () => {
      const customLeads = [
        {
          id: 'lead-1',
          name: 'John Doe',
          platform: Platform.LinkedIn,
          stage: LeadStage.New,
          value: 1000,
          source: 'Campaign',
          lastContact: '1 day ago',
          notes: 'Interested',
          createdAt: new Date().toISOString(),
        },
      ];
      StorageService.saveLeads(customLeads);
      const leads = StorageService.getLeads();
      expect(leads).toEqual(customLeads);
    });
  });

  describe('Attribution', () => {
    const mockPost: SocialPost = {
      id: 'post-attr-1',
      campaignId: 'camp-1',
      content: 'Buy now!',
      platform: Platform.Facebook,
      status: PostStatus.Posted,
      attribution: { clicks: 5, revenue: 100 },
    };

    it('should track post clicks', () => {
      StorageService.savePosts([mockPost]);
      const attr = StorageService.trackPostClick('post-attr-1');
      expect(attr?.clicks).toBe(6);
    });

    it('should return undefined for non-existent post', () => {
      const attr = StorageService.trackPostClick('non-existent');
      expect(attr).toBeUndefined();
    });
  });

  describe('Analytics', () => {
    it('should calculate analytics with seed data', () => {
      const analytics = StorageService.calculateRealAnalytics();
      expect(analytics).toHaveProperty('kpi');
      expect(analytics).toHaveProperty('platforms');
      expect(analytics).toHaveProperty('daily');
      expect(analytics.kpi).toHaveProperty('revenue');
      expect(analytics.kpi).toHaveProperty('pipeline');
      expect(analytics.kpi).toHaveProperty('leads');
      expect(analytics.kpi).toHaveProperty('impressions');
      expect(analytics.kpi).toHaveProperty('engagement');
    });

    it('should have 7 days of daily data', () => {
      const analytics = StorageService.calculateRealAnalytics();
      expect(analytics.daily).toHaveLength(7);
    });

    it('should calculate platform data', () => {
      const analytics = StorageService.calculateRealAnalytics();
      expect(analytics.platforms.length).toBeGreaterThan(0);
      analytics.platforms.forEach(p => {
        expect(p).toHaveProperty('name');
        expect(p).toHaveProperty('value');
        expect(p).toHaveProperty('revenue');
      });
    });
  });

  describe('clearAll', () => {
    it('should clear all data', () => {
      const mockProfile: BusinessProfile = {
        id: 'test',
        name: 'Test',
        website: '',
        industry: '',
        description: '',
        goals: [],
        targetAudience: '',
        tone: '',
        keywords: [],
        platforms: [],
        postingFrequency: '',
        theme: 'indigo',
        notifications: { highPriority: false, rejectedPosts: false, campaignLaunch: false },
        integrations: { autoPilotMode: false },
      };
      StorageService.saveProfile(mockProfile);
      StorageService.clearAll();
      expect(localStorageMock.clear).toHaveBeenCalled();
    });
  });
});
