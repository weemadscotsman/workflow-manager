
import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration } from "@google/genai";
import { BusinessProfile, StrategicPlan, Platform } from "../types";
import { Validation, RateLimiter } from "./securityService";

// --- AUDIO UTILS (PCM Handling) ---

function createBlob(data: Float32Array): { data: string; mimeType: string } {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    // Clamp to Int16 range
    const s = Math.max(-1, Math.min(1, data[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  
  let binary = '';
  const bytes = new Uint8Array(int16.buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  
  return {
    data: btoa(binary),
    mimeType: 'audio/pcm;rate=16000',
  };
}

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// --- LIVE SESSION CLASS ---

export class LiveSession {
  private ai: GoogleGenAI | null = null;
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private nextStartTime = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private sessionPromise: Promise<any> | null = null;
  private profile: BusinessProfile;
  private onPlanGenerated: (plan: StrategicPlan) => void;
  private isConnecting = false;

  constructor(profile: BusinessProfile, onPlanGenerated: (plan: StrategicPlan) => void) {
    const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      console.error("[LiveSession] No API key available");
    } else {
      this.ai = new GoogleGenAI({ apiKey });
    }
    
    // Validate and sanitize profile
    const sanitizedProfile = Validation.sanitizeProfile(profile);
    if (!sanitizedProfile) {
      throw new Error("Invalid profile data provided to LiveSession");
    }
    
    this.profile = sanitizedProfile as BusinessProfile;
    this.onPlanGenerated = onPlanGenerated;
  }

  async connect(): Promise<void> {
    // Prevent concurrent connections
    if (this.isConnecting) {
      console.warn("[LiveSession] Connection already in progress");
      return;
    }

    // Rate limit connections
    if (!RateLimiter.isAllowed('war_room_connect', 5, 60000)) {
      throw new Error("Rate limit exceeded for War Room connections");
    }

    if (!this.ai) {
      throw new Error("AI service not initialized - check API key");
    }

    this.isConnecting = true;

    try {
      this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      // Resume contexts if suspended (browser autoplay policy)
      if (this.outputAudioContext.state === 'suspended') {
        await this.outputAudioContext.resume();
      }

      const outputNode = this.outputAudioContext.createGain();
      outputNode.connect(this.outputAudioContext.destination);

      // --- TOOL DEFINITION ---
      const createBattlePlanTool: FunctionDeclaration = {
        name: 'createBattlePlan',
        description: 'Generates a strategic marketing campaign plan based on the conversation and deploys it to the dashboard.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            campaignName: { type: Type.STRING, description: "A catchy name for the campaign" },
            goal: { type: Type.STRING, description: "The primary objective (e.g., Sales, Awareness)" },
            tone: { type: Type.STRING, description: "The specific tone for this campaign" },
            platforms: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING, enum: Object.values(Platform) },
              description: "List of social platforms to target"
            },
            strategySummary: { type: Type.STRING, description: "A 2-sentence summary of the strategy" }
          },
          required: ['campaignName', 'goal', 'tone', 'platforms', 'strategySummary']
        }
      };

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      this.sessionPromise = this.ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            console.log("War Room Connection Established");
            // Capture Microphone
            if (!this.inputAudioContext) return;
            const source = this.inputAudioContext.createMediaStreamSource(stream);
            const scriptProcessor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              
              this.sessionPromise?.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(this.inputAudioContext.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // 1. Handle Tool Calls (Plan Generation)
            if (message.toolCall) {
              for (const fc of message.toolCall.functionCalls) {
                if (fc.name === 'createBattlePlan') {
                   console.log("Generals are drafting the plan...", fc.args);
                   
                   // Validate the plan data
                   const plan = fc.args as unknown as StrategicPlan;
                   if (this.isValidPlan(plan)) {
                     this.onPlanGenerated(plan);
                   } else {
                     console.error("[LiveSession] Invalid plan data received");
                   }
                   
                   // Confirm to AI
                   this.sessionPromise?.then((session) => {
                     session.sendToolResponse({
                       functionResponses: {
                         id: fc.id,
                         name: fc.name,
                         response: { result: "Plan deployed to dashboard successfully." }
                       }
                     });
                   });
                }
              }
            }

            // 2. Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && this.outputAudioContext) {
              this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);
              
              const audioBuffer = await decodeAudioData(
                decode(base64Audio),
                this.outputAudioContext,
                24000,
                1
              );

              const source = this.outputAudioContext.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outputNode);
              source.addEventListener('ended', () => this.sources.delete(source));
              
              source.start(this.nextStartTime);
              this.nextStartTime += audioBuffer.duration;
              this.sources.add(source);
            }

            // 3. Handle Interruption
            if (message.serverContent?.interrupted) {
              this.sources.forEach(s => s.stop());
              this.sources.clear();
              this.nextStartTime = 0;
            }
          },
          onclose: () => console.log("War Room Connection Closed"),
          onerror: (err) => console.error("War Room Error", err),
        },
        config: {
          responseModalities: [Modality.AUDIO],
          tools: [{ functionDeclarations: [createBattlePlanTool] }],
          systemInstruction: `You are the War Room Commander for ${this.profile.name}. 
            Your job is to consult the user on marketing crises or strategies via voice.
            Be decisive, military-efficient, but creative.
            When the user agrees on a course of action, call the 'createBattlePlan' tool to deploy it.
            Current Context: Industry: ${this.profile.industry}, Goal: ${this.profile.goals.join(', ')}.`,
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
          }
        }
      });
    } catch (error) {
      this.isConnecting = false;
      throw error;
    }
  }

  private isValidPlan(plan: any): plan is StrategicPlan {
    return (
      plan &&
      typeof plan.campaignName === 'string' &&
      plan.campaignName.length > 0 &&
      plan.campaignName.length <= 100 &&
      typeof plan.goal === 'string' &&
      plan.goal.length > 0 &&
      plan.goal.length <= 200 &&
      typeof plan.tone === 'string' &&
      plan.tone.length > 0 &&
      plan.tone.length <= 100 &&
      Array.isArray(plan.platforms) &&
      plan.platforms.length > 0 &&
      plan.platforms.every((p: string) => Object.values(Platform).includes(p as Platform)) &&
      typeof plan.strategySummary === 'string' &&
      plan.strategySummary.length > 0 &&
      plan.strategySummary.length <= 500
    );
  }

  async disconnect(): Promise<void> {
    try {
      if (this.sessionPromise) {
        const session = await this.sessionPromise;
        session.close();
      }
      this.inputAudioContext?.close();
      this.outputAudioContext?.close();
      this.sources.forEach(s => s.stop());
      this.sources.clear();
    } catch (error) {
      console.error("[LiveSession] Error during disconnect:", error);
    } finally {
      this.isConnecting = false;
      this.sessionPromise = null;
    }
  }
}
