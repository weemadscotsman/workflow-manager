
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Validation, RateLimiter, SecureStorage, ContentSecurity, ApiSecurity } from './securityService';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
    length: 0,
    key: vi.fn(),
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

describe('Security Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.clear();
  });

  describe('Validation', () => {
    describe('isValidWebhookUrl', () => {
      it('should accept valid Zapier webhook URLs', () => {
        expect(Validation.isValidWebhookUrl('https://hooks.zapier.com/hooks/catch/123/abc')).toBe(true);
      });

      it('should accept valid Make webhook URLs', () => {
        expect(Validation.isValidWebhookUrl('https://hook.us1.make.com/xyz123')).toBe(true);
      });

      it('should accept valid n8n webhook URLs', () => {
        expect(Validation.isValidWebhookUrl('https://myinstance.n8n.cloud/webhook/test')).toBe(true);
      });

      it('should reject HTTP URLs', () => {
        expect(Validation.isValidWebhookUrl('http://hooks.zapier.com/hooks/catch/123')).toBe(false);
      });

      it('should reject non-webhook URLs', () => {
        expect(Validation.isValidWebhookUrl('https://evil.com/steal-data')).toBe(false);
        expect(Validation.isValidWebhookUrl('https://example.com/webhook')).toBe(false);
      });

      it('should reject empty or invalid inputs', () => {
        expect(Validation.isValidWebhookUrl('')).toBe(false);
        expect(Validation.isValidWebhookUrl(null as any)).toBe(false);
        expect(Validation.isValidWebhookUrl(undefined as any)).toBe(false);
      });

      it('should reject URLs exceeding max length', () => {
        const longUrl = 'https://hooks.zapier.com/' + 'a'.repeat(600);
        expect(Validation.isValidWebhookUrl(longUrl)).toBe(false);
      });
    });

    describe('isValidUrl', () => {
      it('should accept valid HTTP and HTTPS URLs', () => {
        expect(Validation.isValidUrl('https://example.com')).toBe(true);
        expect(Validation.isValidUrl('http://example.com')).toBe(true);
      });

      it('should reject invalid URLs', () => {
        expect(Validation.isValidUrl('not-a-url')).toBe(false);
        expect(Validation.isValidUrl('ftp://example.com')).toBe(false);
        expect(Validation.isValidUrl('javascript:alert(1)')).toBe(false);
      });
    });

    describe('isValidName', () => {
      it('should accept valid names', () => {
        expect(Validation.isValidName('John Doe')).toBe(true);
        expect(Validation.isValidName('A')).toBe(true);
      });

      it('should reject empty or whitespace-only names', () => {
        expect(Validation.isValidName('')).toBe(false);
        expect(Validation.isValidName('   ')).toBe(false);
      });

      it('should reject names exceeding max length', () => {
        expect(Validation.isValidName('a'.repeat(101))).toBe(false);
      });
    });

    describe('sanitizeString', () => {
      it('should escape HTML special characters', () => {
        expect(Validation.sanitizeString('<script>alert(1)</script>')).toBe(
          '&lt;script&gt;alert(1)&lt;&#x2F;script&gt;'
        );
      });

      it('should escape quotes', () => {
        expect(Validation.sanitizeString('"onclick="alert(1)')).toBe(
          '&quot;onclick=&quot;alert(1)'
        );
      });

      it('should handle empty input', () => {
        expect(Validation.sanitizeString('')).toBe('');
        expect(Validation.sanitizeString(null as any)).toBe('');
      });
    });

    describe('sanitizeProfile', () => {
      it('should sanitize all string fields', () => {
        const profile = {
          name: '<script>alert(1)</script>Test',
          description: '<img src=x onerror=alert(1)>',
          website: 'https://example.com',
          industry: 'Tech',
          keywords: ['<b>test</b>', 'normal'],
        };

        const sanitized = Validation.sanitizeProfile(profile);
        
        expect(sanitized.name).toBe('&lt;script&gt;alert(1)&lt;&#x2F;script&gt;Test');
        expect(sanitized.description).toBe('&lt;img src=x onerror=alert(1)&gt;');
        expect(sanitized.keywords[0]).toBe('&lt;b&gt;test&lt;&#x2F;b&gt;');
        expect(sanitized.keywords[1]).toBe('normal');
      });

      it('should limit keywords to 20 items', () => {
        const profile = {
          keywords: Array(25).fill('test'),
        };

        const sanitized = Validation.sanitizeProfile(profile);
        expect(sanitized.keywords.length).toBe(20);
      });

      it('should truncate long fields', () => {
        const profile = {
          name: 'a'.repeat(200),
        };

        const sanitized = Validation.sanitizeProfile(profile);
        expect(sanitized.name.length).toBe(100);
      });

      it('should return null for invalid input', () => {
        expect(Validation.sanitizeProfile(null)).toBe(null);
        expect(Validation.sanitizeProfile('string')).toBe(null);
      });
    });
  });

  describe('RateLimiter', () => {
    beforeEach(() => {
      // Reset rate limiter state
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should allow requests within limit', () => {
      const key = 'test_key';
      expect(RateLimiter.isAllowed(key, 3, 60000)).toBe(true);
      expect(RateLimiter.isAllowed(key, 3, 60000)).toBe(true);
      expect(RateLimiter.isAllowed(key, 3, 60000)).toBe(true);
    });

    it('should block requests exceeding limit', () => {
      const key = 'test_key';
      RateLimiter.isAllowed(key, 2, 60000);
      RateLimiter.isAllowed(key, 2, 60000);
      expect(RateLimiter.isAllowed(key, 2, 60000)).toBe(false);
    });

    it('should reset after window expires', () => {
      const key = 'test_key';
      RateLimiter.isAllowed(key, 1, 60000);
      expect(RateLimiter.isAllowed(key, 1, 60000)).toBe(false);
      
      // Advance time past the window
      vi.advanceTimersByTime(61000);
      
      expect(RateLimiter.isAllowed(key, 1, 60000)).toBe(true);
    });

    it('should return correct status', () => {
      const key = 'test_key';
      RateLimiter.isAllowed(key, 5, 60000);
      RateLimiter.isAllowed(key, 5, 60000);
      
      const status = RateLimiter.getStatus(key, 5);
      expect(status.remaining).toBe(3);
    });
  });

  describe('SecureStorage', () => {
    it('should check availability', () => {
      expect(SecureStorage.isAvailable()).toBe(true);
    });

    it('should store and retrieve items', () => {
      const key = 'test_key';
      const value = 'test_value';
      
      expect(SecureStorage.setItem(key, value)).toBe(true);
      expect(SecureStorage.getItem(key)).toBe(value);
    });

    it('should reject oversized items', () => {
      const key = 'test_key';
      const value = 'a'.repeat(1024 * 1024 + 1); // 1MB + 1
      
      expect(SecureStorage.setItem(key, value)).toBe(false);
    });

    it('should remove items', () => {
      const key = 'test_key';
      SecureStorage.setItem(key, 'value');
      expect(SecureStorage.removeItem(key)).toBe(true);
      expect(SecureStorage.getItem(key)).toBe(null);
    });

    it('should clear app-specific storage', () => {
      SecureStorage.setItem('asfe_profile', 'profile_data');
      SecureStorage.setItem('asfe_campaigns', 'campaign_data');
      SecureStorage.setItem('other_key', 'other_data');
      
      SecureStorage.clearAppStorage('asfe_');
      
      expect(SecureStorage.getItem('asfe_profile')).toBe(null);
      expect(SecureStorage.getItem('asfe_campaigns')).toBe(null);
      expect(SecureStorage.getItem('other_key')).toBe('other_data');
    });
  });

  describe('ContentSecurity', () => {
    describe('containsDangerousContent', () => {
      it('should detect script tags', () => {
        expect(ContentSecurity.containsDangerousContent('<script>alert(1)</script>')).toBe(true);
      });

      it('should detect javascript: protocol', () => {
        expect(ContentSecurity.containsDangerousContent('javascript:alert(1)')).toBe(true);
      });

      it('should detect event handlers', () => {
        expect(ContentSecurity.containsDangerousContent('<img onload=alert(1)>')).toBe(true);
        expect(ContentSecurity.containsDangerousContent('<div onclick="steal()">')).toBe(true);
      });

      it('should detect iframes', () => {
        expect(ContentSecurity.containsDangerousContent('<iframe src="evil.com">')).toBe(true);
      });

      it('should allow safe content', () => {
        expect(ContentSecurity.containsDangerousContent('Hello World')).toBe(false);
        expect(ContentSecurity.containsDangerousContent('Check out our sale!')).toBe(false);
      });
    });

    describe('sanitizeHtml', () => {
      it('should remove script tags', () => {
        expect(ContentSecurity.sanitizeHtml('<script>alert(1)</script>Hello')).toBe('Hello');
      });

      it('should remove iframes', () => {
        expect(ContentSecurity.sanitizeHtml('<iframe src="evil.com"></iframe>')).toBe('');
      });

      it('should remove event handlers', () => {
        expect(ContentSecurity.sanitizeHtml('<img onload="alert(1)" src="img.jpg">')).toBe('<img  src="img.jpg">');
      });
    });

    describe('isValidImageUrl', () => {
      it('should accept valid HTTP/HTTPS image URLs', () => {
        expect(ContentSecurity.isValidImageUrl('https://example.com/image.jpg')).toBe(true);
        expect(ContentSecurity.isValidImageUrl('http://example.com/image.png')).toBe(true);
      });

      it('should accept data URLs for images', () => {
        expect(ContentSecurity.isValidImageUrl('data:image/png;base64,abc123')).toBe(true);
      });

      it('should reject non-image data URLs', () => {
        expect(ContentSecurity.isValidImageUrl('data:text/html;base64,abc123')).toBe(false);
      });

      it('should reject invalid protocols', () => {
        expect(ContentSecurity.isValidImageUrl('ftp://example.com/image.jpg')).toBe(false);
      });
    });
  });

  describe('ApiSecurity', () => {
    describe('maskApiKey', () => {
      it('should mask API keys correctly', () => {
        expect(ApiSecurity.maskApiKey('abcdefghijklmnopqrstuvwxyz')).toBe('abcd****wxyz');
      });

      it('should handle short keys', () => {
        expect(ApiSecurity.maskApiKey('short')).toBe('****');
      });

      it('should handle empty input', () => {
        expect(ApiSecurity.maskApiKey('')).toBe('****');
      });
    });

    describe('isValidApiKeyFormat', () => {
      it('should accept valid API key formats', () => {
        expect(ApiSecurity.isValidApiKeyFormat('AIzaSyA1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6Q7R8S9T0')).toBe(true);
      });

      it('should reject invalid formats', () => {
        expect(ApiSecurity.isValidApiKeyFormat('')).toBe(false);
        expect(ApiSecurity.isValidApiKeyFormat('short')).toBe(false);
        expect(ApiSecurity.isValidApiKeyFormat('key with spaces')).toBe(false);
        expect(ApiSecurity.isValidApiKeyFormat('key<script>')).toBe(false);
      });
    });
  });
});
