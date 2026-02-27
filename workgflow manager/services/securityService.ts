
/**
 * Security Service - Provides validation, sanitization, and security utilities
 */

// --- INPUT VALIDATION ---

const URL_REGEX = /^(https?):\/\/(?=.*\.[a-zA-Z]{2,})[^\s<>"{}|\\^`\[\]]+$/;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const WEBHOOK_URL_PATTERNS = [
  /^https:\/\/hooks\.zapier\.com\/hooks\/catch\/.+/i,
  /^https:\/\/hook\.[a-z0-9]+\.make\.com\/.+/i,
  /^https:\/\/[^\/]+\.n8n\.cloud\/webhook\/.+/i,
  /^https:\/\/[^\/]+\/webhook(s)?\/.+/i,
];

// Maximum input lengths to prevent DoS
const MAX_INPUT_LENGTHS = {
  name: 100,
  description: 2000,
  content: 5000,
  url: 500,
  webhook: 500,
  message: 2000,
  keyword: 50,
  campaignName: 100,
};

export const Validation = {
  /**
   * Validate a webhook URL for automation services
   */
  isValidWebhookUrl(url: string): boolean {
    if (!url || typeof url !== 'string') return false;
    if (url.length > MAX_INPUT_LENGTHS.webhook) return false;
    
    // Must be HTTPS
    if (!url.startsWith('https://')) return false;
    
    // Check against known webhook patterns
    return WEBHOOK_URL_PATTERNS.some(pattern => pattern.test(url));
  },

  /**
   * Validate a general URL
   */
  isValidUrl(url: string): boolean {
    if (!url || typeof url !== 'string') return false;
    if (url.length > MAX_INPUT_LENGTHS.url) return false;
    
    try {
      const parsed = new URL(url);
      // Only allow http and https protocols
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  },

  /**
   * Validate business name
   */
  isValidName(name: string): boolean {
    if (!name || typeof name !== 'string') return false;
    const trimmed = name.trim();
    return trimmed.length > 0 && trimmed.length <= MAX_INPUT_LENGTHS.name;
  },

  /**
   * Validate content length
   */
  isValidContent(content: string, maxLength: number = MAX_INPUT_LENGTHS.content): boolean {
    if (!content || typeof content !== 'string') return false;
    return content.length > 0 && content.length <= maxLength;
  },

  /**
   * Sanitize a string for safe display
   */
  sanitizeString(input: string): string {
    if (!input || typeof input !== 'string') return '';
    
    return input
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;');
  },

  /**
   * Truncate string to max length
   */
  truncate(str: string, maxLength: number): string {
    if (!str || str.length <= maxLength) return str;
    return str.substring(0, maxLength) + '...';
  },

  /**
   * Validate and sanitize profile data
   */
  sanitizeProfile(profile: any): any {
    if (!profile || typeof profile !== 'object') return null;

    return {
      ...profile,
      name: this.sanitizeString(profile.name || '').substring(0, MAX_INPUT_LENGTHS.name),
      description: this.sanitizeString(profile.description || '').substring(0, MAX_INPUT_LENGTHS.description),
      website: this.isValidUrl(profile.website) ? profile.website : '',
      industry: this.sanitizeString(profile.industry || '').substring(0, 100),
      targetAudience: this.sanitizeString(profile.targetAudience || '').substring(0, 500),
      tone: this.sanitizeString(profile.tone || '').substring(0, 100),
      keywords: (profile.keywords || [])
        .filter((k: any) => typeof k === 'string')
        .map((k: string) => this.sanitizeString(k).substring(0, MAX_INPUT_LENGTHS.keyword))
        .slice(0, 20), // Max 20 keywords
    };
  },

  /**
   * Validate campaign data
   */
  sanitizeCampaign(campaign: any): any {
    if (!campaign || typeof campaign !== 'object') return null;

    return {
      ...campaign,
      name: this.sanitizeString(campaign.name || '').substring(0, MAX_INPUT_LENGTHS.campaignName),
      goal: this.sanitizeString(campaign.goal || '').substring(0, 200),
      tone: this.sanitizeString(campaign.tone || '').substring(0, 100),
    };
  },
};

// --- RATE LIMITING ---

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

export const RateLimiter = {
  /**
   * Check if action is allowed under rate limit
   */
  isAllowed(key: string, maxRequests: number = 10, windowMs: number = 60000): boolean {
    const now = Date.now();
    const entry = rateLimitStore.get(key);

    if (!entry || now > entry.resetTime) {
      // New window
      rateLimitStore.set(key, {
        count: 1,
        resetTime: now + windowMs,
      });
      return true;
    }

    if (entry.count >= maxRequests) {
      return false;
    }

    entry.count++;
    return true;
  },

  /**
   * Get remaining requests and reset time
   */
  getStatus(key: string, maxRequests: number = 10): { remaining: number; resetTime: number } {
    const entry = rateLimitStore.get(key);
    if (!entry) {
      return { remaining: maxRequests, resetTime: Date.now() + 60000 };
    }
    return {
      remaining: Math.max(0, maxRequests - entry.count),
      resetTime: entry.resetTime,
    };
  },

  /**
   * Clean up expired entries
   */
  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of rateLimitStore.entries()) {
      if (now > entry.resetTime) {
        rateLimitStore.delete(key);
      }
    }
  },
};

// Cleanup every 5 minutes
setInterval(() => RateLimiter.cleanup(), 300000);

// --- SECURE STORAGE ---

const STORAGE_ENCRYPTION_KEY = 'cann_secure_v1';

export const SecureStorage = {
  /**
   * Check if localStorage is available and working
   */
  isAvailable(): boolean {
    try {
      const test = '__storage_test__';
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch (e) {
      return false;
    }
  },

  /**
   * Get item with validation
   */
  getItem(key: string): string | null {
    try {
      if (!this.isAvailable()) return null;
      
      const item = localStorage.getItem(key);
      if (!item) return null;
      
      // Basic size check to prevent DoS
      if (item.length > 1024 * 1024) { // 1MB limit
        console.warn(`[Security] Storage item ${key} exceeds size limit`);
        return null;
      }
      
      return item;
    } catch (e) {
      console.error('[Security] Error reading from storage:', e);
      return null;
    }
  },

  /**
   * Set item with validation
   */
  setItem(key: string, value: string): boolean {
    try {
      if (!this.isAvailable()) return false;
      
      // Size check
      if (value.length > 1024 * 1024) { // 1MB limit
        console.error('[Security] Value exceeds storage size limit');
        return false;
      }
      
      localStorage.setItem(key, value);
      return true;
    } catch (e) {
      console.error('[Security] Error writing to storage:', e);
      return false;
    }
  },

  /**
   * Remove item safely
   */
  removeItem(key: string): boolean {
    try {
      if (!this.isAvailable()) return false;
      localStorage.removeItem(key);
      return true;
    } catch (e) {
      console.error('[Security] Error removing from storage:', e);
      return false;
    }
  },

  /**
   * Clear all app-related storage
   */
  clearAppStorage(prefix: string = 'asfe_'): void {
    try {
      if (!this.isAvailable()) return;
      
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix)) {
          keysToRemove.push(key);
        }
      }
      
      keysToRemove.forEach(key => localStorage.removeItem(key));
    } catch (e) {
      console.error('[Security] Error clearing storage:', e);
    }
  },
};

// --- CONTENT SECURITY ---

export const ContentSecurity = {
  /**
   * Check if content contains potentially dangerous patterns
   */
  containsDangerousContent(content: string): boolean {
    if (!content) return false;
    
    const dangerousPatterns = [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi, // onclick, onload, etc.
      /<iframe/gi,
      /<object/gi,
      /<embed/gi,
      /data:text\/html/gi,
    ];
    
    return dangerousPatterns.some(pattern => pattern.test(content));
  },

  /**
   * Sanitize HTML content (basic)
   */
  sanitizeHtml(html: string): string {
    if (!html) return '';
    
    return html
      .replace(/<script[^>]*>.*?<\/script>/gi, '')
      .replace(/<iframe[^>]*>.*?<\/iframe>/gi, '')
      .replace(/<object[^>]*>.*?<\/object>/gi, '')
      .replace(/<embed[^>]*>/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '');
  },

  /**
   * Validate image URL
   */
  isValidImageUrl(url: string): boolean {
    if (!url) return false;
    
    try {
      const parsed = new URL(url);
      const validProtocols = ['http:', 'https:', 'data:'];
      const validExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'];
      
      if (!validProtocols.includes(parsed.protocol)) return false;
      
      // For data URLs, check it's an image
      if (parsed.protocol === 'data:') {
        return parsed.pathname.startsWith('image/');
      }
      
      return true;
    } catch {
      return false;
    }
  },
};

// --- API KEY SECURITY ---

export const ApiSecurity = {
  /**
   * Mask API key for display
   */
  maskApiKey(key: string): string {
    if (!key || key.length < 8) return '****';
    return key.substring(0, 4) + '****' + key.substring(key.length - 4);
  },

  /**
   * Validate API key format (basic check)
   */
  isValidApiKeyFormat(key: string): boolean {
    if (!key || typeof key !== 'string') return false;
    // Gemini API keys are typically 39 characters
    return key.length >= 20 && /^[A-Za-z0-9_-]+$/.test(key);
  },
};
