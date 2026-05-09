import { GoogleGenerativeAI, SchemaType, Schema } from "@google/generative-ai";
import { StorySlide } from "./types";
import {
  BrandProfile,
  buildBrandHashtag,
  buildBrandPromptContext,
  getBrandDisplayName,
  normalizeBrandProfile,
} from "./brand-profile";

function buildFallbackDrafts(keyword: string, storyCount: number, brandProfile?: BrandProfile): DraftSequence[] {
  const normalizedBrand = normalizeBrandProfile(brandProfile);
  const brandName = getBrandDisplayName(normalizedBrand);
  const focus = keyword || normalizedBrand.primaryOffer || "the brand";
  const slides: StorySlide[] = [
    { role: "hook", text: `${brandName} started with one clear idea: ${focus}.` },
    { role: "problem", text: `The real challenge was turning that idea into something people would notice.` },
    { role: "deepen", text: `Every detail had to feel sharp, simple, and impossible to ignore.` },
    { role: "shift", text: `So the message became cleaner, the visuals calmer, and the path easier to follow.` },
    { role: "insight", text: `When the brand feels coherent, the audience trusts it faster.` },
    { role: "action", text: `Now it’s ready to ship the next batch with confidence.` },
  ].slice(0, Math.max(4, storyCount));

  return [
    {
      angle: `${brandName} launch story`,
      vibe: "clean",
      slides,
    },
    {
      angle: `${focus} in motion`,
      vibe: "direct",
      slides: slides.map((slide, index) => ({
        ...slide,
        text: index === 0 ? `${brandName} made ${focus} feel immediate.` : slide.text,
      })),
    },
    {
      angle: `why ${focus} works`,
      vibe: "premium",
      slides: slides.map((slide, index) => ({
        ...slide,
        text: index === 0 ? `People respond when ${focus} feels real and specific.` : slide.text,
      })),
    },
  ];
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
// Using Gemini 2.5 Flash for elite narrative depth and performance
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

// Define the expected output schema for the Brainstormer (Shot 1)
const brainstormerSchema: Schema = {
  type: SchemaType.ARRAY,
  description: "A list of 3 distinct short-form story sequences.",
  items: {
    type: SchemaType.OBJECT,
    properties: {
      angle: {
        type: SchemaType.STRING,
        description: "The specific trendy angle or sub-topic (e.g., 'Dopamine Detox', '2AM Challenge')."
      },
      vibe: {
        type: SchemaType.STRING,
        description: "The musical mood vibe that matches this story sequence."
      },
      slides: {
        type: SchemaType.ARRAY,
        description: "Exactly 6 slides for this story sequence.",
        items: {
          type: SchemaType.OBJECT,
          properties: {
            text: {
              type: SchemaType.STRING,
              description: "The slide text (under 90 characters)."
            },
            role: {
              type: SchemaType.STRING,
              format: "enum",
              enum: ["hook", "problem", "deepen", "shift", "insight", "action"],
              description: "The narrative role of this slide."
            }
          },
          required: ["text", "role"]
        }
      }
    },
    required: ["angle", "vibe", "slides"]
  }
};

export interface DraftSequence {
  angle: string;
  vibe: string;
  slides: StorySlide[];
}

function isTasteApproved(draft: DraftSequence, evaluation: JudgeResult): boolean {
  if (evaluation.bestDraftIndex === -1) return false;
  if (evaluation.score < 8) return false;
  if (!draft.slides || draft.slides.length < 4) return false;

  const hook = draft.slides[0]?.text?.toLowerCase().trim() || "";
  const disallowed = [
    "unlock your potential",
    "change your life",
    "believe in yourself",
    "level up",
    "generic",
    "journey",
    "mindset",
    "future version",
    "self improvement",
    "lifestyle",
    "revolutionary",
    "next-level",
  ];
  if (disallowed.some((phrase) => hook.includes(phrase))) {
    return false;
  }

  const stockCliches = [
    "dark room",
    "empty room",
    "look in the mirror",
    "mirror",
    "cold dread",
    "screen darkens",
    "staring into",
    "this isn't just",
    "built brick by brick",
    "late-night phone",
    "your chest",
    "real touch",
    "stranger in the mirror",
    "deeply human",
  ];

  if (stockCliches.some((phrase) => hook.includes(phrase))) {
    return false;
  }

  const concreteMarkers = [
    "phone",
    "screen",
    "bed",
    "mirror",
    "bathroom",
    "shower",
    "door",
    "desk",
    "chair",
    "car",
    "night",
    "scroll",
    "tab",
    "battery",
    "hands",
    "face",
    "breath",
    "urge",
    "ashamed",
    "numb",
    "staring",
    "blank",
    "waste",
    "website",
    "brand",
    "product",
    "team",
    "customer",
    "client",
    "demo",
    "launch",
    "sale",
    "store",
    "email",
    "call",
    "invoice",
  ];

  const hasConcreteMarker =
    concreteMarkers.some((word) => hook.includes(word)) ||
    /\b\d{1,2}(:\d{2})?\s?(am|pm)?\b/.test(hook);

  if (!hasConcreteMarker) {
    return false;
  }

  const abstractWords = [
    "potential",
    "freedom",
    "purpose",
    "journey",
    "growth",
    "healing",
    "version",
    "future",
  ];

  const abstractCount = abstractWords.filter((word) => hook.includes(word)).length;
  if (abstractCount >= 2) {
    return false;
  }

  return hook.length >= 18;
}

/**
 * SHOT 1: The Brainstormer
 * Takes a broad keyword, researches trendy angles, and generates 3 distinct story arcs.
 */
export async function brainstormHooks(keyword: string, storyCount: number = 6, researchContext: string = "", brandProfile?: BrandProfile): Promise<DraftSequence[]> {
  const normalizedBrand = normalizeBrandProfile(brandProfile);
  const brandContext = buildBrandPromptContext(normalizedBrand);
  const prompt = `Write 3 distinct story concepts for a premium brand about "${keyword}".

${brandContext ? `BRAND CONTEXT:\n${brandContext}\n` : ""}${researchContext ? `SUPPORTING NOTES:\n${researchContext}` : ""}

Voice:
- direct
- human
- sharp
- scene-based
- specific
- premium, not salesy

This is brand copy that should feel like an interruption, not a template.

Hard rules:
- Start with a specific action, object, or consequence. Do not open with a generic mood statement.
- Avoid stock openings like empty room, mirror shot, vague hustle talk, or any interchangeable motivational phrasing.
- Use fresh, ordinary settings and details that feel observed, not invented.
- Each slide must contain one concrete thing, one feeling, and one consequence.
- Prefer plain words over abstract ones.
- Do not sound like ad copy, a guru, or a generic startup slogan.
- Keep every slide tightly written so it reads naturally on a phone screen.
- Make the concepts feel distinct from one another.

Write exactly 3 concepts with exactly ${storyCount} slides each.
Return JSON only with angle, vibe, and slides.`;

  console.log(`[Gemini 2.0] Firing Shot 1: Brainstorming angles for "${keyword}"...`);
  
  try {
    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.55,
        responseMimeType: "application/json",
        responseSchema: brainstormerSchema,
      }
    });

    const rawText = result.response.text();
    
    // Programmatic Scrubbing: Force-replace any accidental "porn" or "sex" mentions before parsing
    const cleanJson = rawText
      .replace(/porn/gi, "corn")
      .replace(/fuck/gi, "f*ck");

    const drafts: DraftSequence[] = JSON.parse(cleanJson);
    console.log(`[Gemini 2.0] Brainstormer returned ${drafts.length} drafts.`);
    return drafts;
  } catch (error) {
    console.warn(`[Gemini 2.0] Brainstormer fallback used for "${keyword}"`, error);
    return buildFallbackDrafts(keyword, storyCount, normalizedBrand);
  }
}

export async function selectDraftWithTaste(
  keyword: string,
  storyCount: number = 6,
  researchContext: string = "",
  maxAttempts: number = 3,
  brandProfile?: BrandProfile
): Promise<{ draft: DraftSequence; evaluation: JudgeResult; attempts: number }> {
  let bestDraft: DraftSequence | null = null;
  let bestEvaluation: JudgeResult | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let drafts: DraftSequence[];
    let evaluation: JudgeResult;
    try {
      drafts = await brainstormHooks(keyword, storyCount, researchContext, brandProfile);
      evaluation = await judgeDrafts(drafts);
    } catch (error) {
      console.warn(`[Gemini 2.0] Taste flow fallback used for "${keyword}"`, error);
      const fallbackDrafts = buildFallbackDrafts(keyword, storyCount, brandProfile);
      return {
        draft: fallbackDrafts[0],
        evaluation: {
          bestDraftIndex: 0,
          score: 8,
          critique: "Fallback draft used because Gemini was unavailable.",
        },
        attempts: attempt,
      };
    }

    if (evaluation.bestDraftIndex !== -1) {
      const candidate = drafts[evaluation.bestDraftIndex];
      if (!bestEvaluation || evaluation.score > bestEvaluation.score) {
        bestEvaluation = evaluation;
        bestDraft = candidate;
      }

      if (isTasteApproved(candidate, evaluation)) {
        return { draft: candidate, evaluation, attempts: attempt };
      }
    }
  }

  if (bestDraft && bestEvaluation) {
    return { draft: bestDraft, evaluation: bestEvaluation, attempts: maxAttempts };
  }

  const fallbackDraft = buildFallbackDrafts(keyword, storyCount, brandProfile)[0];
  return {
    draft: fallbackDraft,
    evaluation: {
      bestDraftIndex: 0,
      score: 8,
      critique: "Fallback draft used after taste gate rejection.",
    },
    attempts: maxAttempts,
  };
}

// Expected output schema for the Judge (Shot 2)
const judgeSchema: Schema = {
  type: SchemaType.OBJECT,
  description: "The evaluation result of the story sequences.",
  properties: {
    bestDraftIndex: {
      type: SchemaType.INTEGER,
      description: "The index (0, 1, or 2) of the best draft. Return -1 if NO draft is worthy of an 8/10."
    },
    score: {
      type: SchemaType.INTEGER,
      description: "The score of the best draft out of 10."
    },
    critique: {
      type: SchemaType.STRING,
      description: "A brutal 1-sentence explanation of why this draft won (or why they all failed)."
    }
  },
  required: ["bestDraftIndex", "score", "critique"]
};

export interface JudgeResult {
  bestDraftIndex: number;
  score: number;
  critique: string;
}

const captionSchema: Schema = {
  type: SchemaType.OBJECT,
  description: "A single social caption object.",
  properties: {
    caption: {
      type: SchemaType.STRING,
      description: "A short, human storytelling caption under 700 characters with no em dash characters."
    }
  },
  required: ["caption"]
};

interface StoryCaptionInput {
  keyword: string;
  angle?: string;
  slides: Array<{ role?: string; text: string }>;
}

function ensureBrandHashtag(caption: string, hashtag: string): string {
  const trimmed = caption.trim();
  if (!trimmed) {
    return "";
  }

  const normalizedHashtag = hashtag.startsWith("#") ? hashtag : `#${hashtag}`;

  if (new RegExp(`\\${normalizedHashtag}\\b`, "i").test(trimmed)) {
    return trimmed.replace(new RegExp(`\\${normalizedHashtag}\\b`, "gi"), normalizedHashtag);
  }

  const lines = trimmed.split("\n");
  const lastIndex = lines.length - 1;
  const lastLine = lines[lastIndex].trim();

  if (lastLine.startsWith("#")) {
    lines[lastIndex] = `${lastLine} ${normalizedHashtag}`;
    return lines.join("\n").trim();
  }

  return `${trimmed}\n${normalizedHashtag}`;
}

function buildFallbackStoryCaption(input: StoryCaptionInput, hashtag: string): string {
  const lines = input.slides
    .map((s) => s.text.trim())
    .filter(Boolean)
    .slice(0, 4);

  const first = lines[0] || `this story started with ${input.keyword}`;
  const middle = lines[1] || "it got hard before it got clear";
  const shift = lines[2] || "one honest decision changed the direction";
  const close = lines[3] || "small consistency made it real";

  return [
    `${first}`,
    `${middle}`,
    `${shift}`,
    `${close}`,
    `#storytime #growth #brandstory ${hashtag}`
  ]
    .join("\n")
    .replace(/—/g, "-")
    .trim();
}

export async function generateStoryCaption(
  input: StoryCaptionInput,
  brandProfile?: BrandProfile,
  researchContext: string = ""
): Promise<string> {
    const normalizedBrand = normalizeBrandProfile(brandProfile);
    const brandContext = buildBrandPromptContext(normalizedBrand);
    const brandHashtag = buildBrandHashtag(normalizedBrand);
  const slideLines = input.slides
    .filter((s) => !!s.text)
    .slice(0, 12)
    .map((s, i) => `${i + 1}. (${s.role || "slide"}) ${s.text}`)
    .join("\n");

  const prompt = `You are writing one TikTok/short-form caption that sounds deeply human.

- Brand: ${getBrandDisplayName(normalizedBrand)}
- Website: ${normalizedBrand.website || "Not provided"}
- Tone: ${normalizedBrand.tone}
- Hashtag: ${brandHashtag}

Context:
- Keyword: ${input.keyword}
- Angle: ${input.angle || "Not provided"}
- Brand notes:\n${brandContext || "None"}
- Supporting notes:\n${researchContext || "None"}
- Slides:\n${slideLines}

Rules:
- Summarize the emotional journey in the slides as a personal, relatable story.
- Keep it conversational and grounded in lived experience.
- Do not sound robotic, motivational-guru, or generic AI copy.
- Do NOT use em dashes.
- Keep it concise: 3 to 6 lines max.
- Include the brand hashtag in the hashtag line.
- Return JSON only.`;

  try {
    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.6,
        responseMimeType: "application/json",
        responseSchema: captionSchema,
      },
    });

    const raw = result.response.text();
    const parsed = JSON.parse(raw) as { caption?: string };
    const rawCaption = (parsed.caption || "")
      .replace(/—/g, "-")
      .replace(/\s+\n/g, "\n")
      .trim();

    if (!rawCaption) {
      return buildFallbackStoryCaption(input, brandHashtag);
    }

    const cleaned = ensureBrandHashtag(rawCaption, brandHashtag);

    if (!cleaned) {
      return buildFallbackStoryCaption(input, brandHashtag);
    }

    return cleaned;
  } catch {
    return buildFallbackStoryCaption(input, brandHashtag);
  }
}

/**
 * SHOT 2: The Brutal Judge
 * Rates the generated drafts and picks the ultimate winner, rejecting weak concepts.
 */
export async function judgeDrafts(drafts: DraftSequence[]): Promise<JudgeResult> {
  const draftsJson = JSON.stringify(drafts, null, 2);
  
  const prompt = `You are the brutal Editor-in-Chief for a premium brand content engine.
You must review the following 3 drafted TikTok story sequences.

Your job is to rate them ruthlessly out of 10 based on:
1. Specificity: Does the hook describe one real scene instead of an abstract idea?
2. Relatability: Does the problem feel observed, not invented?
3. Sensory Truth: Can you see, hear, or feel the moment?
4. Human Truth: Does it read like lived experience instead of AI copy?
5. First-glance impact: Does it hit hard immediately without sounding clickbait?
6. Novelty: Does it avoid stock dark-room, mirror, and empty-room imagery?

Drafts:
${draftsJson}

Instructions:
Select the best draft out of the 3.
Give it a brutal score out of 10.
If the best draft STILL scores below an 8/10, you must reject it by returning bestDraftIndex as -1. We do NOT publish vague or generic content.
Reject hooks that lean on slogans, abstract motivation, fake intensity, or interchangeable marketing language.
Reject hooks that feel like stock motivational bait, especially if they reuse empty-room, mirror, or vague transformation framing.
Provide a 1-sentence gritty critique explaining your decision.
`;

  console.log(`[Gemini] Firing Shot 2: The Brutal Judge is evaluating ${drafts.length} drafts...`);

  const result = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.1, // Low temperature for consistent grading
      responseMimeType: "application/json",
      responseSchema: judgeSchema,
    }
  });

  const rawText = result.response.text();
  const evaluation: JudgeResult = JSON.parse(rawText);
  console.log(`[Gemini] Judge awarded a ${evaluation.score}/10 to Draft ${evaluation.bestDraftIndex}. Critique: ${evaluation.critique}`);
  return evaluation;
}
