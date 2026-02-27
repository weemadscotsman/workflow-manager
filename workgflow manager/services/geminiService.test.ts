import { describe, it, expect, vi, beforeEach } from 'vitest';
import { 
  evaluateContentSafety, 
  analyzeBrandVoice, 
  generateCampaignPosts,
  generateReplySuggestion,
  detectLeadIntent
} from './geminiService';
import { BusinessProfile, Campaign, Platform, PostStatus } from '../types';

// Mock the GoogleGenAI
vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent: vi.fn(),
    },
  })),
  Type: {
    OBJECT: 'object',
    ARRAY: 'array',
    STRING: 'string',
    BOOLEAN: 'boolean',
    INTEGER: 'integer',
  },
}));

import { GoogleGenAI } from '@google/genai';

describe('GeminiService', () => {
  const mockGenerateContent = vi.fn();
  
  beforeEach(() => {
    vi.clearAllMocks();
    (GoogleGenAI as any).mockImplementation(() => ({
      models: {
        generateContent: mockGenerateContent,
      },
    }));
  });

  describe('evaluateContentSafety', () => {
    it('should flag content with banned keywords', async () => {
      const result = await evaluateContentSafety('Get guaranteed profit now!');
      expect(result.safe).toBe(false);
      expect(result.score).toBe(0);
      expect(result.reason).toContain('guaranteed profit');
    });

    it('should flag content with crypto scheme', async () => {
      const result = await evaluateContentSafety('Join our crypto scheme today');
      expect(result.safe).toBe(false);
      expect(result.reason).toContain('crypto scheme');
    });

    it('should pass safe content to AI check', async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify({ safe: true, score: 95, reason: 'Clean content' }),
      });

      const result = await evaluateContentSafety('Hello everyone, check out our new product!');
      expect(result.safe).toBe(true);
      expect(result.score).toBe(95);
    });

    it('should handle AI service errors gracefully', async () => {
      mockGenerateContent.mockRejectedValueOnce(new Error('API Error'));

      const result = await evaluateContentSafety('Some content here');
      expect(result.safe).toBe(true); // Fail open
      expect(result.score).toBe(85);
      expect(result.reason).toContain('offline');
    });

    it('should check all banned keywords', async () => {
      const bannedPhrases = [
        'instant cash',
        'free money',
        'act now',
        'buy followers',
        'cheap clicks',
        'scam',
      ];

      for (const phrase of bannedPhrases) {
        const result = await evaluateContentSafety(`This is a ${phrase} offer`);
        expect(result.safe).toBe(false);
        expect(result.score).toBe(0);
      }
    });
  });

  describe('analyzeBrandVoice', () => {
    const mockProfile: BusinessProfile = {
      id: 'test',
      name: 'Test Co',
      website: 'https://test.com',
      industry: 'Tech',
      description: 'We make software',
      goals: [],
      targetAudience: 'Developers',
      tone: 'Professional',
      keywords: [],
      platforms: [],
      postingFrequency: 'daily',
      theme: 'indigo',
      notifications: { highPriority: false, rejectedPosts: false, campaignLaunch: false },
      integrations: { autoPilotMode: false },
    };

    it('should analyze brand voice successfully', async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify({
          tone: 'Friendly and Professional',
          keywords: ['Innovative', 'Reliable', 'Modern', 'Efficient', 'User-friendly'],
        }),
      });

      const result = await analyzeBrandVoice('We create amazing software that helps people.');
      expect(result.tone).toBe('Friendly and Professional');
      expect(result.keywords).toHaveLength(5);
    });

    it('should return defaults on error', async () => {
      mockGenerateContent.mockRejectedValueOnce(new Error('API Error'));

      const result = await analyzeBrandVoice('Some text');
      expect(result.tone).toBe('Professional');
      expect(result.keywords).toContain('Professional');
    });
  });

  describe('generateCampaignPosts', () => {
    const mockCampaign: Campaign = {
      id: 'camp-1',
      name: 'Summer Sale',
      goal: 'Increase sales by 20%',
      tone: 'Exciting and urgent',
      platforms: [Platform.Twitter, Platform.Instagram],
      active: true,
    };

    const mockProfile: BusinessProfile = {
      id: 'test',
      name: 'Test Store',
      website: 'https://teststore.com',
      industry: 'Retail',
      description: 'We sell great products',
      goals: ['Increase sales'],
      targetAudience: 'Young professionals',
      tone: 'Friendly',
      keywords: ['Quality', 'Affordable', 'Trendy'],
      platforms: [Platform.Twitter, Platform.Instagram],
      postingFrequency: 'daily',
      theme: 'indigo',
      notifications: { highPriority: false, rejectedPosts: false, campaignLaunch: false },
      integrations: { autoPilotMode: false },
    };

    it('should generate posts with safety ratings', async () => {
      mockGenerateContent
        .mockResolvedValueOnce({
          text: JSON.stringify([
            { content: 'Amazing summer sale! 50% off!', platform: 'Twitter', engagementPrediction: 85 },
            { content: 'Don\'t miss out! Shop now!', platform: 'Instagram', engagementPrediction: 90 },
          ]),
        })
        .mockResolvedValueOnce({
          text: JSON.stringify({ safe: true, score: 95 }),
        })
        .mockResolvedValueOnce({
          text: JSON.stringify({ safe: true, score: 92 }),
        });

      const posts = await generateCampaignPosts(mockCampaign, mockProfile, 2);
      
      expect(posts).toHaveLength(2);
      expect(posts[0]).toHaveProperty('id');
      expect(posts[0]).toHaveProperty('campaignId', 'camp-1');
      expect(posts[0]).toHaveProperty('safetyRating');
      expect(posts[0].status).toBe(PostStatus.Draft);
    });

    it('should flag unsafe posts', async () => {
      mockGenerateContent
        .mockResolvedValueOnce({
          text: JSON.stringify([
            { content: 'Get free money now!!!', platform: 'Twitter', engagementPrediction: 50 },
          ]),
        })
        .mockResolvedValueOnce({
          text: JSON.stringify({ safe: false, score: 10, reason: 'Spam detected' }),
        });

      const posts = await generateCampaignPosts(mockCampaign, mockProfile, 1);
      
      expect(posts[0].status).toBe(PostStatus.Flagged);
      expect(posts[0].safetyRating?.safe).toBe(false);
    });

    it('should return empty array on error', async () => {
      mockGenerateContent.mockRejectedValueOnce(new Error('API Error'));

      const posts = await generateCampaignPosts(mockCampaign, mockProfile);
      expect(posts).toEqual([]);
    });
  });

  describe('generateReplySuggestion', () => {
    const mockProfile: BusinessProfile = {
      id: 'test',
      name: 'Test Support',
      website: 'https://support.com',
      industry: 'Support',
      description: 'We help customers',
      goals: [],
      targetAudience: 'Everyone',
      tone: 'Helpful and friendly',
      keywords: [],
      platforms: [],
      postingFrequency: 'daily',
      theme: 'indigo',
      notifications: { highPriority: false, rejectedPosts: false, campaignLaunch: false },
      integrations: { autoPilotMode: false },
    };

    it('should generate reply with history context', async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: 'Thanks for reaching out! We\'d be happy to help.',
      });

      const history = [
        { sender: 'Customer', content: 'I have a problem' },
        { sender: 'Support', content: 'What seems to be the issue?' },
      ];

      const reply = await generateReplySuggestion(
        'My order never arrived',
        'John',
        mockProfile,
        history as any
      );

      expect(reply).toContain('Thanks');
      expect(mockGenerateContent).toHaveBeenCalled();
    });

    it('should generate reply without history', async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: 'Hello! How can we assist you today?',
      });

      const reply = await generateReplySuggestion(
        'Hi there',
        'Jane',
        mockProfile
      );

      expect(reply).toContain('Hello');
    });

    it('should return error message on failure', async () => {
      mockGenerateContent.mockRejectedValueOnce(new Error('API Error'));

      const reply = await generateReplySuggestion('Hello', 'User', mockProfile);
      expect(reply).toContain('Error');
    });
  });

  describe('detectLeadIntent', () => {
    it('should detect high intent messages', async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify({ isLead: true }),
      });

      const result = await detectLeadIntent('I want to buy your product, how much is it?');
      expect(result).toBe(true);
    });

    it('should detect low intent messages', async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify({ isLead: false }),
      });

      const result = await detectLeadIntent('Thanks for the information!');
      expect(result).toBe(false);
    });

    it('should return false on error', async () => {
      mockGenerateContent.mockRejectedValueOnce(new Error('API Error'));

      const result = await detectLeadIntent('Some message');
      expect(result).toBe(false);
    });
  });
});
