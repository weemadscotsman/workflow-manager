import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AutomationService } from './automationService';
import { SocialPost, Message, BusinessProfile, Platform, PostStatus } from '../types';

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('AutomationService', () => {
  const mockProfile: BusinessProfile = {
    id: 'test-profile',
    name: 'Test Business',
    website: 'https://test.com',
    industry: 'Technology',
    description: 'A test business',
    goals: [],
    targetAudience: 'Developers',
    tone: 'Professional',
    keywords: [],
    platforms: [Platform.Twitter],
    postingFrequency: 'daily',
    theme: 'indigo',
    notifications: {
      highPriority: false,
      rejectedPosts: false,
      campaignLaunch: false,
    },
    integrations: {
      zapierWebhookUrl: 'https://hooks.zapier.com/test-webhook',
      makeWebhookUrl: 'https://hooks.make.com/test-webhook',
      autoPilotMode: false,
    },
  };

  const mockPost: SocialPost = {
    id: 'post-1',
    campaignId: 'camp-1',
    content: 'Test post content',
    platform: Platform.Twitter,
    status: PostStatus.Draft,
    scheduledTime: '2024-01-01T12:00:00Z',
    imageUrl: 'https://example.com/image.jpg',
  };

  const mockMessage: Message = {
    id: 'msg-1',
    platform: Platform.Instagram,
    sender: 'testuser',
    content: 'Hello!',
    timestamp: '2024-01-01T12:00:00Z',
    read: false,
    replied: false,
    sentiment: 'positive',
    isLead: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('triggerRealPost', () => {
    it('should return false if no webhook URL is configured', async () => {
      const profileWithoutWebhook = { ...mockProfile, integrations: {} };
      const result = await AutomationService.triggerRealPost(mockPost, profileWithoutWebhook);
      expect(result).toBe(false);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should send post to webhook successfully', async () => {
      mockFetch.mockResolvedValueOnce({ ok: true } as Response);
      
      const result = await AutomationService.triggerRealPost(mockPost, mockProfile);
      
      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://hooks.zapier.com/test-webhook',
        expect.objectContaining({
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: expect.any(String),
        })
      );
      
      const payload = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(payload).toMatchObject({
        event: 'PUBLISH_POST',
        platform: 'Twitter',
        content: 'Test post content',
        image_url: 'https://example.com/image.jpg',
        video_url: '',
        scheduled_time: '2024-01-01T12:00:00Z',
        business_name: 'Test Business',
      });
      expect(payload.timestamp).toBeDefined();
    });

    it('should handle post without image or scheduled time', async () => {
      const postWithoutExtras = { 
        ...mockPost, 
        imageUrl: undefined, 
        scheduledTime: undefined 
      };
      mockFetch.mockResolvedValueOnce({ ok: true } as Response);
      
      await AutomationService.triggerRealPost(postWithoutExtras, mockProfile);
      
      const payload = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(payload.image_url).toBe('');
      expect(payload.video_url).toBe('');
      expect(payload.scheduled_time).toBeDefined(); // Should default to now
    });

    it('should retry on failure and eventually succeed', async () => {
      vi.useFakeTimers();
      mockFetch
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({ ok: true } as Response);
      
      const promise = AutomationService.triggerRealPost(mockPost, mockProfile);
      
      // Fast-forward through all retry delays (1000ms + 2000ms)
      await vi.advanceTimersByTimeAsync(3000);
      
      const result = await promise;
      
      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });

    it('should return false after all retries fail', async () => {
      vi.useFakeTimers();
      mockFetch.mockRejectedValue(new Error('Network error'));
      
      const promise = AutomationService.triggerRealPost(mockPost, mockProfile);
      
      // Fast-forward through all retry delays (1000ms + 2000ms + 4000ms = 7000ms)
      await vi.advanceTimersByTimeAsync(7000);
      
      const result = await promise;
      
      expect(result).toBe(false);
      expect(mockFetch).toHaveBeenCalledTimes(4); // Initial + 3 retries
    });
  });

  describe('triggerRealReply', () => {
    it('should return false if no webhook URL is configured', async () => {
      const profileWithoutWebhook = { ...mockProfile, integrations: {} };
      const result = await AutomationService.triggerRealReply(mockMessage, 'Thanks!', profileWithoutWebhook);
      expect(result).toBe(false);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should prefer Make webhook over Zapier for replies', async () => {
      mockFetch.mockResolvedValueOnce({ ok: true } as Response);
      
      await AutomationService.triggerRealReply(mockMessage, 'Thanks for reaching out!', mockProfile);
      
      expect(mockFetch).toHaveBeenCalledWith(
        'https://hooks.make.com/test-webhook',
        expect.any(Object)
      );
    });

    it('should fallback to Zapier if Make URL is not set', async () => {
      const profileWithOnlyZapier = {
        ...mockProfile,
        integrations: { zapierWebhookUrl: 'https://hooks.zapier.com/test-webhook' },
      };
      mockFetch.mockResolvedValueOnce({ ok: true } as Response);
      
      await AutomationService.triggerRealReply(mockMessage, 'Hello!', profileWithOnlyZapier);
      
      expect(mockFetch).toHaveBeenCalledWith(
        'https://hooks.zapier.com/test-webhook',
        expect.any(Object)
      );
    });

    it('should send reply payload correctly', async () => {
      mockFetch.mockResolvedValueOnce({ ok: true } as Response);
      
      const result = await AutomationService.triggerRealReply(mockMessage, 'Thanks for your message!', mockProfile);
      
      expect(result).toBe(true);
      
      const payload = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(payload).toMatchObject({
        event: 'SEND_REPLY',
        platform: 'Instagram',
        original_sender: 'testuser',
        reply_text: 'Thanks for your message!',
        is_lead: true,
        business_name: 'Test Business',
      });
      expect(payload.timestamp).toBeDefined();
    });

    it('should handle non-lead messages', async () => {
      const nonLeadMessage = { ...mockMessage, isLead: false };
      mockFetch.mockResolvedValueOnce({ ok: true } as Response);
      
      await AutomationService.triggerRealReply(nonLeadMessage, 'Got it!', mockProfile);
      
      const payload = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(payload.is_lead).toBe(false);
    });

    it('should retry on failure', async () => {
      vi.useFakeTimers();
      mockFetch
        .mockRejectedValueOnce(new Error('Timeout'))
        .mockResolvedValueOnce({ ok: true } as Response);
      
      const promise = AutomationService.triggerRealReply(mockMessage, 'Hello!', mockProfile);
      
      // Fast-forward through retry delay (1000ms)
      await vi.advanceTimersByTimeAsync(1000);
      
      const result = await promise;
      
      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should return false after all retries fail', async () => {
      vi.useFakeTimers();
      mockFetch.mockRejectedValue(new Error('Network error'));
      
      const promise = AutomationService.triggerRealReply(mockMessage, 'Hello!', mockProfile);
      
      // Fast-forward through all retry delays (1000ms + 2000ms + 4000ms = 7000ms)
      await vi.advanceTimersByTimeAsync(7000);
      
      const result = await promise;
      
      expect(result).toBe(false);
      expect(mockFetch).toHaveBeenCalledTimes(4);
    });
  });
});
