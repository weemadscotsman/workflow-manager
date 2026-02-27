
import { GoogleGenAI, Type } from "@google/genai";
import { Campaign, Platform, SocialPost, PostStatus, BusinessProfile, Message, SafetyRating } from "../types";
import { RateLimiter, ContentSecurity, Validation } from "./securityService";

// Initialize Gemini Client
const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;

if (!apiKey) {
  console.warn("[GeminiService] No API key configured. AI features will be unavailable.");
}

const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

// --- DETERMINISTIC SAFETY RULES ---
const BANNED_KEYWORDS = [
  'guaranteed profit', 'instant cash', 'free money', 'act now', '$$$', 
  'crypto scheme', 'no risk', 'buy followers', 'cheap clicks', 'scam'
];

// Rate limit configuration
const RATE_LIMITS = {
  safety: { max: 30, window: 60000 },      // 30 per minute
  messages: { max: 20, window: 60000 },    // 20 per minute
  posts: { max: 10, window: 60000 },       // 10 per minute
  voice: { max: 10, window: 60000 },       // 10 per minute
  reply: { max: 30, window: 60000 },       // 30 per minute
  trends: { max: 5, window: 60000 },       // 5 per minute
  lead: { max: 50, window: 60000 },        // 50 per minute
  schedule: { max: 10, window: 60000 },    // 10 per minute
  image: { max: 5, window: 60000 },        // 5 per minute
  video: { max: 2, window: 300000 },       // 2 per 5 minutes
};

export const evaluateContentSafety = async (content: string): Promise<SafetyRating> => {
  // Rate limiting
  if (!RateLimiter.isAllowed('safety_check', RATE_LIMITS.safety.max, RATE_LIMITS.safety.window)) {
    console.warn("[GeminiService] Rate limit exceeded for safety checks");
    return { safe: true, score: 85, reason: "Rate limit reached, proceeding with caution." };
  }

  // Validate content
  if (!Validation.isValidContent(content, 5000)) {
    return { safe: false, score: 0, reason: "Content exceeds maximum length." };
  }

  // Check for dangerous content
  if (ContentSecurity.containsDangerousContent(content)) {
    return { safe: false, score: 0, reason: "Content contains potentially dangerous patterns." };
  }

  // 1. Deterministic Check (Fast & Cheap)
  const lower = content.toLowerCase();
  const banned = BANNED_KEYWORDS.find(k => lower.includes(k));
  if (banned) {
    return {
      safe: false,
      score: 0,
      reason: `Rule Violation: Contains banned keyword "${banned}".`
    };
  }

  // 2. AI Contextual Check (Deep & Nuanced)
  if (!ai) {
    return { safe: true, score: 85, reason: "AI service unavailable, proceeding with caution." };
  }

  try {
    const prompt = `
      Analyze this social media post for trust and safety.
      Content: "${Validation.sanitizeString(content)}"
      
      Check for:
      1. Aggressive spam tactics
      2. False claims
      3. Offensive language
      4. Policy violations (Meta/Google/Twitter)

      Output JSON: { "safe": boolean, "score": number (0-100), "reason": string }
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            safe: { type: Type.BOOLEAN },
            score: { type: Type.INTEGER },
            reason: { type: Type.STRING }
          }
        }
      }
    });

    return JSON.parse(response.text || '{"safe": true, "score": 90}');
  } catch (e) {
    return { safe: true, score: 85, reason: "Safety check offline, proceed with caution." };
  }
};

// --- INCOMING MESSAGE SIMULATION ---
export const simulateIncomingMessages = async (profile: BusinessProfile, count: number = 1): Promise<Message[]> => {
  // Rate limiting
  if (!RateLimiter.isAllowed('simulate_messages', RATE_LIMITS.messages.max, RATE_LIMITS.messages.window)) {
    console.warn("[GeminiService] Rate limit exceeded for message simulation");
    return [];
  }

  if (!ai) {
    return [];
  }

  // Validate inputs
  const sanitizedName = Validation.sanitizeString(profile.name).substring(0, 100);
  const sanitizedIndustry = Validation.sanitizeString(profile.industry).substring(0, 100);

  try {
    const prompt = `
      Generate ${Math.min(count, 10)} realistic incoming social media messages for ${sanitizedName} (${sanitizedIndustry}) in the UK.
      Mix of inquiries, complaints, and compliments.
      Use UK English spelling (colour, favour, neighbour).
      
      Output JSON array of objects:
      - id: (generate random string)
      - platform: (one of Twitter, Instagram, Facebook, LinkedIn)
      - sender: (realistic UK name)
      - content: (the message text)
      - sentiment: (positive, neutral, negative)
      - isLead: (boolean, true if buying intent is high)
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: { 
        responseMimeType: "application/json",
         responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              platform: { type: Type.STRING },
              sender: { type: Type.STRING },
              content: { type: Type.STRING },
              sentiment: { type: Type.STRING },
              isLead: { type: Type.BOOLEAN }
            }
          }
        }
      }
    });

    const raw = JSON.parse(response.text || "[]");
    return raw.map((m: any, i: number) => ({
      ...m,
      id: `new-${Date.now()}-${i}`,
      timestamp: new Date().toISOString(),
      read: false,
      replied: false
    }));
  } catch (e) {
    return [];
  }
};

// --- EXISTING SERVICES ---

export const analyzeBrandVoice = async (sampleText: string): Promise<{ tone: string, keywords: string[] }> => {
  // Rate limiting
  if (!RateLimiter.isAllowed('voice_analysis', RATE_LIMITS.voice.max, RATE_LIMITS.voice.window)) {
    console.warn("[GeminiService] Rate limit exceeded for voice analysis");
    return { tone: "Professional", keywords: ["Professional"] };
  }

  if (!ai) {
    return { tone: "Professional", keywords: ["Professional"] };
  }

  // Validate input
  if (!Validation.isValidContent(sampleText, 2000)) {
    return { tone: "Professional", keywords: ["Professional"] };
  }

  try {
    const prompt = `
      Analyze the following text sample from a business owner to determine their brand voice and personality.
      Text Sample: "${Validation.sanitizeString(sampleText)}"
      
      Return a JSON object with:
      1. 'tone': A concise string describing the tone (e.g., "Friendly, Professional, Witty").
      2. 'keywords': An array of 5 adjectives that describe this voice.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tone: { type: Type.STRING },
            keywords: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ['tone', 'keywords']
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    return {
      tone: Validation.sanitizeString(result.tone || "Professional").substring(0, 100),
      keywords: (result.keywords || ["Professional"])
        .filter((k: any) => typeof k === 'string')
        .map((k: string) => Validation.sanitizeString(k).substring(0, 50))
        .slice(0, 10)
    };
  } catch (error) {
    console.error("Brand Voice Analysis Error:", error);
    return { tone: "Professional", keywords: ["Professional"] };
  }
};

export const generateCampaignPosts = async (
  campaign: Campaign, 
  profile: BusinessProfile,
  count: number = 3
): Promise<SocialPost[]> => {
  // Rate limiting
  if (!RateLimiter.isAllowed('generate_posts', RATE_LIMITS.posts.max, RATE_LIMITS.posts.window)) {
    console.warn("[GeminiService] Rate limit exceeded for post generation");
    return [];
  }

  if (!ai) {
    return [];
  }

  // Validate inputs
  const sanitizedProfile = Validation.sanitizeProfile(profile);
  const sanitizedCampaign = Validation.sanitizeCampaign(campaign);
  
  if (!sanitizedProfile || !sanitizedCampaign) {
    return [];
  }

  try {
    const prompt = `
      You are CANN.ON.AI, the autopilot marketing war machine for ${sanitizedProfile.name}.
      
      BUSINESS IDENTITY:
      - Industry: ${sanitizedProfile.industry}
      - Description: ${sanitizedProfile.description}
      - Brand Voice: ${sanitizedProfile.tone} (Keywords: ${sanitizedProfile.keywords.join(', ')})
      - Target Audience: ${sanitizedProfile.targetAudience}
      - Website: ${sanitizedProfile.website}

      CAMPAIGN DETAILS:
      - Name: ${sanitizedCampaign.name}
      - Goal: ${sanitizedCampaign.goal}
      - Specific Tone for Campaign: ${sanitizedCampaign.tone}
      - Platforms: ${sanitizedCampaign.platforms.join(', ')}

      TASK:
      Generate ${Math.min(count, 10)} high-quality social media posts.
      
      LEARNING LOOP:
      *Optimize for high engagement based on previous top performers: concise hooks, clear CTAs, and human-centric language.*
      
      RULES:
      - Strictly adhere to the Brand Voice.
      - Use UK English (GBP currency if needed, British spelling).
      - Optimize format (hashtags, length) for each specific platform.
      - Include a Call to Action (CTA) relevant to the goal.
      - Do NOT use generic AI-sounding phrases like "Unlock your potential". Sound human.

      OUTPUT:
      JSON array of objects with 'content', 'platform', and 'engagementPrediction' (0-100 integer).
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              content: { type: Type.STRING },
              platform: { type: Type.STRING },
              engagementPrediction: { type: Type.INTEGER }
            },
            required: ['content', 'platform', 'engagementPrediction']
          }
        }
      }
    });

    const rawPosts = JSON.parse(response.text || "[]");

    // We can run the safety check in parallel here, or let the user trigger it.
    // Let's pre-calculate safety for efficiency.
    const postsWithSafety = await Promise.all(rawPosts.map(async (post: any, index: number) => {
      const safety = await evaluateContentSafety(post.content);
      return {
        id: `gen-${Date.now()}-${index}`,
        campaignId: campaign.id,
        content: post.content,
        platform: post.platform as Platform,
        status: safety.safe ? PostStatus.Draft : PostStatus.Flagged,
        engagementPrediction: post.engagementPrediction,
        imageUrl: `https://picsum.photos/800/600?random=${Math.random()}`,
        safetyRating: safety,
        attribution: {
          clicks: 0,
          revenue: 0
        }
      };
    }));

    return postsWithSafety;

  } catch (error) {
    console.error("Gemini Post Generation Error:", error);
    return [];
  }
};

export const generateReplySuggestion = async (
  messageContent: string,
  senderName: string,
  profile: BusinessProfile,
  history: Message[] = []
): Promise<string> => {
  // Rate limiting
  if (!RateLimiter.isAllowed('reply_suggestion', RATE_LIMITS.reply.max, RATE_LIMITS.reply.window)) {
    console.warn("[GeminiService] Rate limit exceeded for reply suggestions");
    return "Rate limit reached. Please try again in a moment.";
  }

  if (!ai) {
    return "AI service unavailable.";
  }

  // Validate inputs
  if (!Validation.isValidContent(messageContent, 2000)) {
    return "Invalid message content.";
  }

  const sanitizedProfile = Validation.sanitizeProfile(profile);
  if (!sanitizedProfile) {
    return "Invalid profile data.";
  }

  try {
    const historyText = history.length > 0 
      ? `PAST CONVERSATION:\n${history.map(m => `${Validation.sanitizeString(m.sender)}: ${Validation.sanitizeString(m.content)}`).join('\n')}\n`
      : 'NO PAST HISTORY';

    const prompt = `
      You are a customer service AI for ${sanitizedProfile.name} (${sanitizedProfile.industry}) in the UK.
      
      ${historyText}

      INSTRUCTIONS:
      - Respond to the LATEST message: "${Validation.sanitizeString(messageContent)}" from "${Validation.sanitizeString(senderName)}".
      - Consider the context of previous messages if they exist.
      - Adopt the brand voice: ${sanitizedProfile.tone}.
      - Use UK English spelling and GBP (£) if currency is needed.
      - Goal: Helpful, polite, and drive conversion/resolution.
      - Keep it under 60 words.
      - Context: Website is ${sanitizedProfile.website}.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt
    });

    return response.text || "Could not generate reply.";
  } catch (error) {
    console.error("Gemini Reply Error:", error);
    return "Error generating reply suggestion.";
  }
};

export const analyzeTrendOpportunities = async (profile: BusinessProfile): Promise<string[]> => {
  // Rate limiting
  if (!RateLimiter.isAllowed('trends', RATE_LIMITS.trends.max, RATE_LIMITS.trends.window)) {
    console.warn("[GeminiService] Rate limit exceeded for trend analysis");
    return [`${profile.industry} UK Summer Special`, "Local Community Event", "Bank Holiday Offer"];
  }

  if (!ai) {
    return [`${profile.industry} UK Summer Special`, "Local Community Event", "Bank Holiday Offer"];
  }

  const sanitizedProfile = Validation.sanitizeProfile(profile);
  if (!sanitizedProfile) {
    return ["UK Summer Special", "Local Community Event", "Bank Holiday Offer"];
  }

  try {
    const prompt = `
      Identify 3 current trending topics, news events, or seasonal hooks in the UK suitable for a marketing campaign for a ${sanitizedProfile.industry} business named ${sanitizedProfile.name}.
      Target Audience: ${sanitizedProfile.targetAudience}.
      Return a simple JSON list of strings (campaign ideas).
    `;

     const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
       config: {
        tools: [{googleSearch: {}}],
        responseMimeType: "application/json"
      }
    });
    
    const text = response.text || "[]";
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const result = JSON.parse(cleanText);
    
    return Array.isArray(result) 
      ? result.filter((r: any) => typeof r === 'string').map((r: string) => Validation.sanitizeString(r).substring(0, 200))
      : [`${sanitizedProfile.industry} UK Summer Special`, "Local Community Event", "Bank Holiday Offer"];

  } catch (error) {
    return [`${sanitizedProfile.industry} UK Summer Special`, "Local Community Event", "Bank Holiday Offer"];
  }
};

export const detectLeadIntent = async (message: string): Promise<boolean> => {
  // Rate limiting
  if (!RateLimiter.isAllowed('lead_detection', RATE_LIMITS.lead.max, RATE_LIMITS.lead.window)) {
    console.warn("[GeminiService] Rate limit exceeded for lead detection");
    return false;
  }

  if (!ai) {
    return false;
  }

  if (!Validation.isValidContent(message, 2000)) {
    return false;
  }

  try {
     const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Analyze if this message indicates a high intent to purchase or book a service. Return JSON { "isLead": boolean }. Message: "${Validation.sanitizeString(message)}"`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
             isLead: { type: Type.BOOLEAN }
          }
        }
      }
    });
    const res = JSON.parse(response.text || "{}");
    return !!res.isLead;
  } catch (e) {
    return false;
  }
};

export const getSmartSchedule = async (profile: BusinessProfile): Promise<string[]> => {
  // Rate limiting
  if (!RateLimiter.isAllowed('schedule', RATE_LIMITS.schedule.max, RATE_LIMITS.schedule.window)) {
    console.warn("[GeminiService] Rate limit exceeded for schedule generation");
    return ["Tomorrow at 9:00 AM", "Wednesday at 5:00 PM", "Friday at 12:00 PM"];
  }

  if (!ai) {
    return ["Tomorrow at 9:00 AM", "Wednesday at 5:00 PM", "Friday at 12:00 PM"];
  }

  const sanitizedProfile = Validation.sanitizeProfile(profile);
  if (!sanitizedProfile) {
    return ["Tomorrow at 9:00 AM", "Wednesday at 5:00 PM", "Friday at 12:00 PM"];
  }

  try {
    const prompt = `
      Based on general engagement data for the ${sanitizedProfile.industry} industry on ${sanitizedProfile.platforms.join(', ')} in the UK (GMT/BST),
      suggest 3 optimal posting times for maximum reach.
      Target Audience: ${sanitizedProfile.targetAudience}.
      Return JSON list of strings (e.g. "Wednesday at 6:00 PM").
    `;
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: { responseMimeType: "application/json" }
    });
    const text = response.text || "[]";
    const result = JSON.parse(text.replace(/```json|```/g, '').trim());
    
    return Array.isArray(result) 
      ? result.filter((r: any) => typeof r === 'string').map((r: string) => Validation.sanitizeString(r).substring(0, 100))
      : ["Tomorrow at 9:00 AM", "Wednesday at 5:00 PM", "Friday at 12:00 PM"];
  } catch (e) {
    return ["Tomorrow at 9:00 AM", "Wednesday at 5:00 PM", "Friday at 12:00 PM"];
  }
};

export const generatePostImage = async (prompt: string): Promise<string | null> => {
  // Rate limiting
  if (!RateLimiter.isAllowed('image_gen', RATE_LIMITS.image.max, RATE_LIMITS.image.window)) {
    console.warn("[GeminiService] Rate limit exceeded for image generation");
    return null;
  }

  if (!ai) {
    return null;
  }

  if (!Validation.isValidContent(prompt, 1000)) {
    return null;
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: { parts: [{ text: Validation.sanitizeString(prompt).substring(0, 1000) }] },
      config: {
        imageConfig: { aspectRatio: "1:1" }
      }
    });
    
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (e) {
    console.error("Image Gen Error", e);
    return null;
  }
};

export const generatePostVideo = async (prompt: string): Promise<string | null> => {
  // Rate limiting
  if (!RateLimiter.isAllowed('video_gen', RATE_LIMITS.video.max, RATE_LIMITS.video.window)) {
    console.warn("[GeminiService] Rate limit exceeded for video generation");
    return null;
  }

  if (!ai) {
    return null;
  }

  if (!Validation.isValidContent(prompt, 1000)) {
    return null;
  }

  try {
    let operation = await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview',
      prompt: Validation.sanitizeString(prompt).substring(0, 1000),
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '16:9'
      }
    });

    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      operation = await ai.operations.getVideosOperation({operation: operation});
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (downloadLink) {
       return `${downloadLink}&key=${apiKey}`;
    }
    return null;
  } catch (e) {
    console.error("Video Gen Error", e);
    return null;
  }
};
