
import { SocialPost, Message, BusinessProfile } from "../types";
import { Validation, RateLimiter, ContentSecurity } from "./securityService";

// Helper for Exponential Backoff
const fetchWithRetry = async (url: string, options: RequestInit, retries: number = 3, delay: number = 1000): Promise<Response> => {
  try {
    return await fetch(url, options);
  } catch (err) {
    if (retries <= 0) throw err;
    console.log(`[Automation] Request failed. Retrying in ${delay}ms... (${retries} attempts left)`);
    await new Promise(res => setTimeout(res, delay));
    return fetchWithRetry(url, options, retries - 1, delay * 2);
  }
};

/**
 * This service handles the connection to external automation tools like Zapier, Make.com, or n8n.
 * It allows the frontend to trigger REAL actions on social platforms.
 * 
 * NOTE: Production builds should point these webhooks to a secure Backend Proxy API 
 * to handle CORS properly and protect webhook secrets. 
 * Current implementation uses 'no-cors' + Retry Logic for MVP resilience.
 */
export const AutomationService = {
  
  /**
   * Sends a post payload to a Webhook (e.g., Zapier) to be published on real social media.
   */
  triggerRealPost: async (post: SocialPost, profile: BusinessProfile): Promise<boolean> => {
    // Rate limiting - max 10 posts per minute per profile
    const rateLimitKey = `post_${profile.id || 'default'}`;
    if (!RateLimiter.isAllowed(rateLimitKey, 10, 60000)) {
      console.warn("[Automation] Rate limit exceeded for posting");
      return false;
    }

    if (!profile.integrations?.zapierWebhookUrl) {
      console.warn("No Zapier Webhook URL configured. Post saved locally only.");
      return false;
    }

    // Validate webhook URL
    if (!Validation.isValidWebhookUrl(profile.integrations.zapierWebhookUrl)) {
      console.error("[Automation] Invalid webhook URL configured");
      return false;
    }

    // Sanitize content
    const sanitizedContent = ContentSecurity.sanitizeHtml(post.content);
    if (ContentSecurity.containsDangerousContent(post.content)) {
      console.error("[Automation] Post contains dangerous content, aborting");
      return false;
    }

    try {
      const payload = {
        event: 'PUBLISH_POST',
        platform: post.platform,
        content: sanitizedContent,
        image_url: post.imageUrl || '',
        video_url: post.videoUrl || '',
        scheduled_time: post.scheduledTime || new Date().toISOString(),
        business_name: Validation.sanitizeString(profile.name).substring(0, 100),
        timestamp: new Date().toISOString()
      };

      console.log(`[Automation] Sending post ${post.id} to webhook`);

      // We use retry logic to maximize chance of delivery in 'no-cors' blind mode
      await fetchWithRetry(profile.integrations.zapierWebhookUrl, {
        method: 'POST',
        mode: 'no-cors', 
        headers: { 
          'Content-Type': 'application/json',
          'X-Source': 'cannon-ai-automation'
        },
        body: JSON.stringify(payload)
      });

      console.log(`[Automation] Successfully dispatched post ${post.id}`);
      return true;
    } catch (error) {
      console.error("[Automation] Failed to trigger automation webhook after retries:", error);
      return false;
    }
  },

  /**
   * Sends a reply payload to a Webhook to be posted as a comment/DM.
   */
  triggerRealReply: async (message: Message, replyText: string, profile: BusinessProfile): Promise<boolean> => {
    // Rate limiting - max 20 replies per minute per profile
    const rateLimitKey = `reply_${profile.id || 'default'}`;
    if (!RateLimiter.isAllowed(rateLimitKey, 20, 60000)) {
      console.warn("[Automation] Rate limit exceeded for replies");
      return false;
    }

    // Fallback to Zapier URL if Make URL isn't set
    const url = profile.integrations?.makeWebhookUrl || profile.integrations?.zapierWebhookUrl;
    
    if (!url) {
      console.warn("No Automation Webhook URL configured. Reply saved locally only.");
      return false;
    }

    // Validate webhook URL
    if (!Validation.isValidWebhookUrl(url)) {
      console.error("[Automation] Invalid webhook URL configured");
      return false;
    }

    // Sanitize reply content
    const sanitizedReply = ContentSecurity.sanitizeHtml(replyText);
    if (ContentSecurity.containsDangerousContent(replyText)) {
      console.error("[Automation] Reply contains dangerous content, aborting");
      return false;
    }

    try {
      const payload = {
        event: 'SEND_REPLY',
        platform: message.platform,
        original_sender: Validation.sanitizeString(message.sender).substring(0, 100),
        reply_text: sanitizedReply.substring(0, 2000), // Max 2000 chars
        is_lead: message.isLead,
        business_name: Validation.sanitizeString(profile.name).substring(0, 100),
        timestamp: new Date().toISOString()
      };

      console.log(`[Automation] Sending reply for ${message.sender} to webhook`);

      await fetchWithRetry(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 
          'Content-Type': 'application/json',
          'X-Source': 'cannon-ai-automation'
        },
        body: JSON.stringify(payload)
      });

      console.log(`[Automation] Successfully dispatched reply.`);
      return true;
    } catch (error) {
      console.error("[Automation] Failed to trigger automation webhook after retries:", error);
      return false;
    }
  }
};
