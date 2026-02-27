import { WorkflowData } from "../types";

const apiKey = import.meta.env.VITE_DEEPSEEK_API_KEY || '';

const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';

// Helper for exponential backoff retry
async function withRetry<T>(fn: () => Promise<T>, retries = 3, delay = 1000): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    if (retries === 0) throw error;
    console.warn(`Retrying after error: ${error.message}. Retries left: ${retries}`);
    await new Promise(resolve => setTimeout(resolve, delay));
    return withRetry(fn, retries - 1, delay * 2);
  }
}

const SYSTEM_PROMPT = `You are Cann.on.ai, the world's most advanced operational workflow engine.

Generate a 'Deployment Ready' architecture that turns goals into functioning business units or processes.
Be extremely specific, technical, and actionable. Avoid fluff.

Respond with ONLY a valid JSON object with this exact structure:
{
  "title": "Professional formal title of the operation",
  "industry": "Industry name",
  "difficulty": "Beginner|Intermediate|Advanced",
  "totalDuration": "Realistic timeline (e.g. '3 Months', '48 Hours')",
  "budget": "Estimated budget range (e.g. '$50,000 - $75,000')",
  "executiveSummary": "High-level strategic overview",
  "monetizationStrategy": "Primary revenue mechanism",
  "profitabilityTimeframe": "Time to break-even or ROI",
  "keyObjectives": ["3-5 qualitative goals"],
  "kpis": ["3-5 quantitative metrics"],
  "risks": [
    {"risk": "Risk description", "mitigation": "How to mitigate"}
  ],
  "roles": [
    {
      "title": "Role name",
      "count": "Number needed",
      "description": "Role description",
      "responsibilities": ["List of responsibilities"]
    }
  ],
  "steps": [
    {
      "id": "step-1",
      "title": "Step title",
      "description": "Detailed description",
      "role": "Responsible role",
      "tools": ["Tool 1", "Tool 2"],
      "estimatedTime": "Time estimate",
      "estimatedCost": "Cost estimate",
      "checklist": ["Checklist item 1", "Checklist item 2"]
    }
  ]
}`;

export const generateWorkflow = async (industry: string, goal: string): Promise<WorkflowData> => {
  const userPrompt = `Current Target Industry: '${industry}'
Specific Mission: '${goal}'

Generate the complete workflow JSON.`;

  return withRetry(async () => {
    const response = await fetch(DEEPSEEK_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error("Empty response from AI");
    }
    
    // Extract JSON from response (handle markdown code blocks)
    const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || 
                      content.match(/```\n?([\s\S]*?)\n?```/) ||
                      [null, content];
    const jsonString = jsonMatch[1].trim();
    
    try {
      return JSON.parse(jsonString) as WorkflowData;
    } catch (e) {
      console.error("Failed to parse JSON response:", jsonString);
      throw new Error("Invalid format received from AI");
    }
  });
};

export const refineWorkflow = async (currentWorkflow: WorkflowData, feedback: string): Promise<WorkflowData> => {
  const userPrompt = `ORIGINAL WORKFLOW TITLE: ${currentWorkflow.title}
USER FEEDBACK: "${feedback}"

Current Workflow Data:
${JSON.stringify(currentWorkflow, null, 2)}

Update the workflow based on the feedback. Maintain the same JSON structure. Return ONLY the updated JSON.`;

  return withRetry(async () => {
    const response = await fetch(DEEPSEEK_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error("Empty response from AI");
    }
    
    const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || 
                      content.match(/```\n?([\s\S]*?)\n?```/) ||
                      [null, content];
    const jsonString = jsonMatch[1].trim();
    
    try {
      return JSON.parse(jsonString) as WorkflowData;
    } catch (e) {
      console.error("Failed to parse JSON response:", jsonString);
      throw new Error("Invalid format received from AI");
    }
  });
};
