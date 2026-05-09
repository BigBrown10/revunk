import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";
import { saveResearch } from "@/lib/supabase";
import { extractKnowledgeBaseSources, normalizeKnowledgeBaseUrls } from "@/lib/knowledge-base";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const website = typeof body.website === "string" ? body.website : "";
    const articleUrls = Array.isArray(body.articleUrls)
      ? body.articleUrls.filter((value: unknown) => typeof value === "string") as string[]
      : normalizeKnowledgeBaseUrls(typeof body.articleUrls === "string" ? body.articleUrls : "");
    const extraNotes = typeof body.extraNotes === "string" ? body.extraNotes : "";

    if (!website.trim()) {
      return NextResponse.json({ error: "Website is required" }, { status: 400 });
    }

    const sources = await extractKnowledgeBaseSources({ website, articleUrls, extraNotes });
    const saved: Array<{ sourceType: string; sourceUrl: string; saved: boolean }> = [];

    for (const source of sources) {
      const savedOk = await saveResearch(
        source.sourceType,
        source.rawText,
        source.summary,
        source.sourceUrl
      );
      saved.push({ sourceType: source.sourceType, sourceUrl: source.sourceUrl, saved: savedOk });
    }

    return NextResponse.json({
      success: true,
      sources: saved,
      knowledgeBase: sources.map((source) => ({
        sourceType: source.sourceType,
        sourceUrl: source.sourceUrl,
        summary: source.summary,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to enrich knowledge base";
    console.error("Knowledge base enrichment error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}