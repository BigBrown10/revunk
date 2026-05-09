import { NextRequest, NextResponse } from 'next/server';
// Try to use Gemini if API key is available
let model: any = null;
try {
  if (process.env.GEMINI_API_KEY) {
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
  }
} catch (e) {
  console.warn('Gemini API not available, using mock responses');
}

interface CollectedData {
  companyName?: string;
  website?: string;
  audience?: string;
  primaryOffer?: string;
  tone?: string;
  keywords?: string;
  about?: string;
  ctaText?: string;
}

// Mock responses for testing without Gemini API
const mockQuestions = [
  'What\'s your website URL?',
  'Who\'s your target audience?',
  'What\'s your main product or service?',
  'How would you describe your brand tone?',
  'What are 3-5 keywords that describe your brand?',
  'Tell us a bit more about your brand',
  'What CTA should we use?',
];

function generateMockResponse(userMessage: string, collectedData: CollectedData) {
  const extractedData: Partial<CollectedData> = {};
  const collectedCount = Object.values(collectedData).filter(v => v).length;
  const nextQuestion = mockQuestions[Math.min(collectedCount, mockQuestions.length - 1)];
  const isComplete = collectedCount >= 7;

  return {
    nextQuestion,
    extractedData,
    isComplete,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userMessage, conversation, collectedData } = body;

    // Use mock response if Gemini API is not available
    if (!model) {
      const mockResponse = generateMockResponse(userMessage, collectedData);
      return NextResponse.json({
        nextQuestion: mockResponse.nextQuestion,
        extractedData: mockResponse.extractedData || {},
        isComplete: mockResponse.isComplete || false,
      });
    }

    // Build the system prompt
    const systemPrompt = `You are a helpful onboarding assistant for Revunk, a brand content engine. Your job is to collect essential brand information through a natural conversation.

COLLECTED DATA SO FAR:
${Object.entries(collectedData || {})
  .filter(([, v]) => v)
  .map(([k, v]) => `- ${k}: ${v}`)
  .join('\n') || 'None yet'}

YOUR GOALS (in order):
1. Get company/brand name (if not collected)
2. Get website URL (if not collected)
3. Get target audience (if not collected)
4. Get primary offer/product (if not collected)
5. Get brand tone (if not collected - suggest: "direct and premium", "friendly and casual", "professional and corporate", "bold and edgy", "inspiring")
6. Get keywords (if not collected - ask for 3-5 main topics)
7. Get short about/description (if not collected)
8. Get CTA text (if not collected - suggest: "Learn more", "Get started", "Book a demo", "Shop now")

CONVERSATION HISTORY:
${conversation}

USER JUST SAID: "${userMessage}"

RULES:
- Keep questions SHORT and conversational (max 15 words)
- Ask ONE thing at a time
- Extract structured data from responses (e.g., if they mention "we help startups with AI", extract: audience=startups, primaryOffer=AI solutions)
- Be warm and encouraging, NOT robotic
- If they give vague answers, follow up with a clarifying question
- After collecting all 8 fields, respond with completion message mentioning it's ready to create content

RESPOND IN JSON FORMAT:
{
  "nextQuestion": "Your short, natural follow-up question here",
  "extractedData": {
    "companyName": "extracted value or null",
    "website": "extracted value or null",
    "audience": "extracted value or null",
    "primaryOffer": "extracted value or null",
    "tone": "extracted value or null",
    "keywords": "extracted value or null",
    "about": "extracted value or null",
    "ctaText": "extracted value or null"
  },
  "isComplete": false,
  "completedFields": 0,
  "totalFields": 8
}

Only include fields in extractedData if you can confidently extract them from the user message.
Set isComplete to true only when all 8 fields are collected.
Keep responses concise and human-like.`;

    const response = await model.generateContent({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: systemPrompt,
            },
          ],
        },
      ],
    });

    const text = typeof response?.response?.text === 'function'
      ? response.response.text()
      : '';
    
    // Extract JSON from the response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Could not parse AI response');
    }

    const aiResponse = JSON.parse(jsonMatch[0]);

    return NextResponse.json({
      nextQuestion: aiResponse.nextQuestion,
      extractedData: aiResponse.extractedData || {},
      isComplete: aiResponse.isComplete || false,
    });
  } catch (error) {
    console.error('Onboard API error:', error);
    // Always return a valid JSON fallback to avoid breaking the client chat UI
    return NextResponse.json({
      error: 'Failed to process onboarding (server fallback used).',
      nextQuestion: 'Let me ask that again. What else should I know about your brand?',
      extractedData: {},
      isComplete: false,
    });
  }
}
