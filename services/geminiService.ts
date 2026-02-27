import { GoogleGenAI, Type } from "@google/genai";
import { WorkflowData } from "../types";

const apiKey = import.meta.env.VITE_GEMINI_API_KEY || '';

const ai = new GoogleGenAI({ apiKey: apiKey || process.env.VITE_GEMINI_API_KEY || '' });

// Helper for exponential backoff retry
async function withRetry<T>(fn: () => Promise<T>, retries = 3, delay = 1000): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    if (retries === 0 || (error.status !== 429 && error.status !== 503)) throw error;
    console.warn(`Retrying after error: ${error.message}. Retries left: ${retries}`);
    await new Promise(resolve => setTimeout(resolve, delay));
    return withRetry(fn, retries - 1, delay * 2);
  }
}

const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "Professional formal title of the operation" },
    industry: { type: Type.STRING },
    difficulty: { type: Type.STRING, enum: ["Beginner", "Intermediate", "Advanced"] },
    totalDuration: { type: Type.STRING, description: "Realistic total timeline (e.g. '3 Months', '48 Hours')" },
    budget: { type: Type.STRING, description: "Estimated total financial budget range (e.g. '$50,000 - $75,000')" },
    executiveSummary: { type: Type.STRING, description: "High-level strategic overview." },
    monetizationStrategy: { type: Type.STRING, description: "The primary mechanism for revenue or value generation (e.g. 'Subscription model', 'Cost-savings via automation')." },
    profitabilityTimeframe: { type: Type.STRING, description: "Estimated time to break-even or ROI (e.g. '6 months post-launch')." },
    keyObjectives: { 
      type: Type.ARRAY, 
      items: { type: Type.STRING },
      description: "3-5 qualitative goals" 
    },
    kpis: { 
      type: Type.ARRAY, 
      items: { type: Type.STRING },
      description: "3-5 quantitative metrics" 
    },
    risks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          risk: { type: Type.STRING },
          mitigation: { type: Type.STRING }
        }
      }
    },
    roles: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          count: { type: Type.STRING },
          description: { type: Type.STRING },
          responsibilities: { type: Type.ARRAY, items: { type: Type.STRING } }
        }
      }
    },
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          role: { type: Type.STRING },
          tools: { type: Type.ARRAY, items: { type: Type.STRING } },
          estimatedTime: { type: Type.STRING },
          estimatedCost: { type: Type.STRING },
          checklist: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["id", "title", "description", "role", "tools", "estimatedTime", "estimatedCost", "checklist"]
      }
    }
  },
  required: ["title", "executiveSummary", "monetizationStrategy", "profitabilityTimeframe", "keyObjectives", "kpis", "risks", "roles", "industry", "difficulty", "totalDuration", "budget", "steps"]
};

export const generateWorkflow = async (industry: string, goal: string): Promise<WorkflowData> => {
  const modelId = "gemini-2.0-flash-exp"; 
  const model = ai.getGenerativeModel({ model: modelId });

  const prompt = `
    You are Cann.on.ai, the world's most advanced operational workflow engine.
    Current Target Industry: '${industry}'
    Specific Mission: '${goal}'

    Generate a 'Deployment Ready' architecture that turns this goal into a functioning business unit or process.
    Be extremely specific, technical, and actionable. Avoid fluff.
  `;

  return withRetry(async () => {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: SCHEMA,
      }
    });

    const text = result.response.text();
    if (!text) throw new Error("Empty response from AI");
    
    try {
      return JSON.parse(text) as WorkflowData;
    } catch (e) {
      console.error("Failed to parse JSON response", text);
      throw new Error("Invalid format received from AI");
    }
  });
};

export const refineWorkflow = async (currentWorkflow: WorkflowData, feedback: string): Promise<WorkflowData> => {
  const modelId = "gemini-2.0-flash-exp";
  const model = ai.getGenerativeModel({ model: modelId });

  const prompt = `
    You are Cann.on.ai. You previously generated a workflow. The user has provided feedback for refinement.
    
    ORIGINAL WORKFLOW TITLE: ${currentWorkflow.title}
    USER FEEDBACK: "${feedback}"

    Current Workflow Data (JSON):
    ${JSON.stringify(currentWorkflow, null, 2)}

    Update the workflow based on the feedback. Maintain the JSON structure exactly. 
    If the feedback asks for more steps, add them. If it asks for more detail, expand the descriptions.
    If it asks to change the budget or timeline, adjust those fields.
  `;

  return withRetry(async () => {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: SCHEMA,
      }
    });

    const text = result.response.text();
    if (!text) throw new Error("Empty response from AI");
    
    try {
      return JSON.parse(text) as WorkflowData;
    } catch (e) {
      console.error("Failed to parse JSON response", text);
      throw new Error("Invalid format received from AI");
    }
  });
};