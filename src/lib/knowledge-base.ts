import { extractTextFromHtml } from "./research-source";

export interface KnowledgeBaseSourceInput {
  website: string;
  articleUrls?: string[];
  extraNotes?: string;
}

export interface KnowledgeBaseAttachment {
  name: string;
  type: string;
  size: number;
  preview?: string;
}

export interface KnowledgeBaseDraft {
  website: string;
  articleUrls: string;
  extraNotes: string;
  attachments: KnowledgeBaseAttachment[];
}

export const KNOWLEDGE_BASE_STORAGE_KEY = "revunk_knowledge_base_v1";

export const DEFAULT_KNOWLEDGE_BASE: KnowledgeBaseDraft = {
  website: "",
  articleUrls: "",
  extraNotes: "",
  attachments: [],
};

export interface KnowledgeBaseSourceResult {
  sourceType: "website" | "article";
  sourceUrl: string;
  rawText: string;
  summary: string;
}

function cleanUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    return new URL(trimmed).toString();
  } catch {
    return "";
  }
}

function splitUrls(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[\n,;|]+/)
    .map(cleanUrl)
    .filter(Boolean);
}

function summarizeLocally(text: string): string {
  const compact = text.replace(/\s+/g, " ").trim();
  if (!compact) return "No meaningful content found.";
  return compact
    .split(/(?<=[.!?])\s+/)
    .slice(0, 3)
    .join(" ")
    .slice(0, 500);
}

async function summarizeSource(sourceUrl: string, text: string, extraNotes?: string): Promise<string> {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return summarizeLocally(text);
    }

    const { GoogleGenerativeAI } = await import("@google/generative-ai");
    const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = client.getGenerativeModel({ model: "gemini-2.5-flash" });
    const prompt = `You are building a brand knowledge base from a source page.
Source URL: ${sourceUrl}
Extra notes from user: ${extraNotes || "None"}

Source text:
"""
${text.slice(0, 4500)}
"""

Task:
Summarize the source into 3-5 concise knowledge-base bullets.
Keep them factual, practical, and oriented around brand positioning, offers, audience, and tone.
Return only the bullets, one per line.`;

    const result = await model.generateContent(prompt);
    return result.response.text().trim() || summarizeLocally(text);
  } catch {
    return summarizeLocally(text);
  }
}

export async function extractKnowledgeBaseSources(input: KnowledgeBaseSourceInput): Promise<KnowledgeBaseSourceResult[]> {
  const results: KnowledgeBaseSourceResult[] = [];
  const website = cleanUrl(input.website);
  const articleUrls = (input.articleUrls || []).map(cleanUrl).filter(Boolean);

  if (website) {
    const response = await fetch(website, {
      headers: {
        "User-Agent": "RevunkKnowledgeBase/1.0",
        "Accept": "text/html,application/xhtml+xml",
      },
    });

    if (response.ok) {
      const html = await response.text();
      const rawText = extractTextFromHtml(html).slice(0, 6000);
      const summary = await summarizeSource(website, rawText, input.extraNotes);
      results.push({ sourceType: "website", sourceUrl: website, rawText, summary });
    }
  }

  for (const url of articleUrls) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": "RevunkKnowledgeBase/1.0",
          "Accept": "text/html,application/xhtml+xml",
        },
      });
      if (!response.ok) continue;
      const html = await response.text();
      const rawText = extractTextFromHtml(html).slice(0, 6000);
      const summary = await summarizeSource(url, rawText, input.extraNotes);
      results.push({ sourceType: "article", sourceUrl: url, rawText, summary });
    } catch {
      continue;
    }
  }

  return results;
}

export function normalizeKnowledgeBaseUrls(raw?: string): string[] {
  return splitUrls(raw);
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeKnowledgeBaseDraft(input?: Partial<KnowledgeBaseDraft> | null): KnowledgeBaseDraft {
  const attachments = Array.isArray(input?.attachments)
    ? input.attachments
        .filter((attachment): attachment is KnowledgeBaseAttachment => Boolean(attachment && typeof attachment === "object"))
        .map((attachment) => ({
          name: cleanText(attachment.name) || "Untitled file",
          type: cleanText(attachment.type) || "unknown",
          size: Number.isFinite(Number(attachment.size)) ? Math.max(0, Number(attachment.size)) : 0,
          preview: cleanText(attachment.preview) || undefined,
        }))
    : [];

  return {
    website: cleanText(input?.website),
    articleUrls: cleanText(input?.articleUrls),
    extraNotes: cleanText(input?.extraNotes),
    attachments,
  };
}

export function buildKnowledgeBasePromptContext(input?: Partial<KnowledgeBaseDraft> | null): string {
  const draft = normalizeKnowledgeBaseDraft(input);
  const urls = normalizeKnowledgeBaseUrls(draft.articleUrls);
  const lines: string[] = [];

  if (draft.website) {
    lines.push(`Primary website: ${draft.website}`);
  }

  if (urls.length > 0) {
    lines.push(`Reference URLs:\n- ${urls.join("\n- ")}`);
  }

  if (draft.extraNotes) {
    lines.push(`User notes:\n${draft.extraNotes}`);
  }

  if (draft.attachments.length > 0) {
    const attachmentLines = draft.attachments.map((attachment) => {
      const preview = attachment.preview ? `\n  Preview: ${attachment.preview.slice(0, 300)}` : "";
      return `- ${attachment.name} (${attachment.type || "unknown"}, ${attachment.size} bytes)${preview}`;
    });
    lines.push(`Uploaded files:\n${attachmentLines.join("\n")}`);
  }

  return lines.join("\n\n");
}