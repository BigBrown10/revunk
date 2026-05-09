"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import JSZip from "jszip";
import styles from "./page.module.css";
import { GeneratedSlide, GenerateResponse } from "@/lib/types";
import AutomationSettingsModal from "../components/AutomationSettingsModal";
import BrandProfileModal from "../components/BrandProfileModal";
import {
  DEFAULT_KNOWLEDGE_BASE,
  KnowledgeBaseDraft,
  KNOWLEDGE_BASE_STORAGE_KEY,
  buildKnowledgeBasePromptContext,
  normalizeKnowledgeBaseDraft,
} from "@/lib/knowledge-base";
import {
  BRAND_PROFILE_STORAGE_KEY,
  DEFAULT_BRAND_PROFILE,
  BrandProfile,
  getBrandDisplayName,
  getBrandSlug,
  normalizeBrandProfile,
} from "@/lib/brand-profile";

type AppState = "idle" | "loading" | "done" | "error";

interface MusicTrack {
  id: number;
  name: string;
  duration: number;
  previewUrl: string;
  username: string;
  license: string;
  tags: string[];
}

interface AutomationSettings {
  enabled: boolean;
  intervalHours: number;
  randomOffsetMins: number;
  keywordList: string;
}

const DEFAULT_AUTOMATION_SETTINGS: AutomationSettings = {
  enabled: false,
  intervalHours: 4,
  randomOffsetMins: 30,
  keywordList: "",
};

function normalizeAutomationSettings(settings: Partial<AutomationSettings> | null | undefined): AutomationSettings {
  const intervalHours = Number(settings?.intervalHours);
  const randomOffsetMins = Number(settings?.randomOffsetMins);

  return {
    enabled: Boolean(settings?.enabled),
    intervalHours: Number.isFinite(intervalHours) && intervalHours > 0 ? intervalHours : DEFAULT_AUTOMATION_SETTINGS.intervalHours,
    randomOffsetMins: Number.isFinite(randomOffsetMins) && randomOffsetMins >= 0 ? randomOffsetMins : DEFAULT_AUTOMATION_SETTINGS.randomOffsetMins,
    keywordList: typeof settings?.keywordList === "string" ? settings.keywordList : DEFAULT_AUTOMATION_SETTINGS.keywordList,
  };
}

function loadBrandProfileFromStorage(): BrandProfile {
  if (typeof window === "undefined") {
    return DEFAULT_BRAND_PROFILE;
  }

  try {
    const saved = localStorage.getItem(BRAND_PROFILE_STORAGE_KEY);
    if (saved) {
      return normalizeBrandProfile(JSON.parse(saved));
    }

    // One-time migration from legacy onboarding storage
    const legacyRaw = localStorage.getItem("conecticus_current_profile");
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      const migrated = normalizeBrandProfile({
        companyName: legacy.companyName,
        website: legacy.website,
        logoUrl: legacy.logoUrl,
        about: legacy.about,
        audience: legacy.audience,
        tone: legacy.tone,
        keywords: legacy.keywords,
        primaryOffer: legacy.primaryOffer,
        ctaText: legacy.ctaText,
        accentColor: legacy.accentColor,
      });
      localStorage.setItem(BRAND_PROFILE_STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }

    return DEFAULT_BRAND_PROFILE;
  } catch {
    return DEFAULT_BRAND_PROFILE;
  }
}

function hasCompleteBrandProfile(profile: BrandProfile): boolean {
  return Boolean(profile.companyName.trim() && profile.website.trim());
}

function loadKnowledgeBaseFromStorage(): KnowledgeBaseDraft {
  if (typeof window === "undefined") {
    return DEFAULT_KNOWLEDGE_BASE;
  }

  try {
    const saved = localStorage.getItem(KNOWLEDGE_BASE_STORAGE_KEY);
    if (saved) {
      return normalizeKnowledgeBaseDraft(JSON.parse(saved));
    }
  } catch {
    return DEFAULT_KNOWLEDGE_BASE;
  }

  return DEFAULT_KNOWLEDGE_BASE;
}

function parseAutomationKeywords(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\n,;|]+/)
        .map((item) => item.trim())
        .filter(Boolean)
    )
  );
}

interface ParsedResponse<T> {
  data: T | null;
  rawText: string;
}

async function readResponsePayload<T>(response: Response): Promise<ParsedResponse<T>> {
  const rawText = await response.text();
  if (!rawText.trim()) {
    return { data: null, rawText };
  }

  try {
    return { data: JSON.parse(rawText) as T, rawText };
  } catch {
    return { data: null, rawText };
  }
}

function getResponseErrorMessage<T extends { error?: unknown; message?: unknown }>(
  payload: ParsedResponse<T>,
  fallback: string
): string {
  if (payload.data && typeof payload.data === "object") {
    if (typeof payload.data.message === "string" && payload.data.message.trim()) {
      return payload.data.message;
    }

    if (typeof payload.data.error === "string" && payload.data.error.trim()) {
      return payload.data.error;
    }
  }

  const raw = payload.rawText.trim();
  return raw || fallback;
}

export default function Dashboard() {
  const [keyword, setKeyword] = useState("");
  const [count, setCount] = useState(10);
  const [state, setState] = useState<AppState>("idle");
  const [slides, setSlides] = useState<GeneratedSlide[]>([]);
  const [error, setError] = useState("");
  const [loadingMessage, setLoadingMessage] = useState("");
  const [generatedKeyword, setGeneratedKeyword] = useState("");
  const [generationTime, setGenerationTime] = useState(0);
  const [hookSource, setHookSource] = useState<"gemini" | "fallback" | null>(null);
  const [captionText, setCaptionText] = useState("");
  const [captionLoading, setCaptionLoading] = useState(false);
  const [captionError, setCaptionError] = useState("");
  const [captionCopied, setCaptionCopied] = useState(false);
  const [researchSources, setResearchSources] = useState<any[]>([]);
  const [autopilotResult, setAutopilotResult] = useState<{
    score?: number;
    critique?: string;
    message?: string;
    status?: string;
    vaultFolder?: string;
    mode?: "full" | "preview";
  } | null>(null);
  const [telegramSending, setTelegramSending] = useState(false);
  const [telegramStatus, setTelegramStatus] = useState("");
  const [telegramError, setTelegramError] = useState("");

  const [isBrandProfileOpen, setIsBrandProfileOpen] = useState(false);
  const [brandProfile, setBrandProfile] = useState<BrandProfile>(() => loadBrandProfileFromStorage());

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [nextRunTime, setNextRunTime] = useState<number | null>(null);
  const [automationKeywordIndex, setAutomationKeywordIndex] = useState(() => {
    if (typeof window === "undefined") return 0;
    const saved = Number(localStorage.getItem("content_auto_keyword_index"));
    return Number.isFinite(saved) && saved >= 0 ? Math.floor(saved) : 0;
  });
  const [autoSettings, setAutoSettings] = useState<AutomationSettings>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("content_auto_settings");
      return saved ? normalizeAutomationSettings(JSON.parse(saved)) : DEFAULT_AUTOMATION_SETTINGS;
    }
    return DEFAULT_AUTOMATION_SETTINGS;
  });

  const automationKeywords = parseAutomationKeywords(autoSettings.keywordList);
  const activeAutomationKeyword = automationKeywords.length > 0
    ? automationKeywords[automationKeywordIndex % automationKeywords.length]
    : "";
  const automationKeywordSignatureRef = useRef<string | null>(null);
  const brandDisplayName = getBrandDisplayName(brandProfile);
  const brandSlug = getBrandSlug(brandProfile);
  const isBrandReady = hasCompleteBrandProfile(brandProfile);

  // Persist brand profile to localStorage whenever it changes
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(BRAND_PROFILE_STORAGE_KEY, JSON.stringify(brandProfile));
        // also mirror to legacy keys used elsewhere
        const currentUserRaw = localStorage.getItem('conecticus_current_user');
        const userId = currentUserRaw ? JSON.parse(currentUserRaw).id : 'dev_user';
        localStorage.setItem(`conecticus_profiles_${userId}`, JSON.stringify(brandProfile));
        localStorage.setItem('conecticus_current_profile', JSON.stringify(brandProfile));
      }
    } catch (err) {
      console.warn('Failed to persist brand profile', err);
    }
  }, [brandProfile]);

  const scheduleNextRun = useCallback(() => {
    const baseMs = autoSettings.intervalHours * 60 * 60 * 1000;
    const jitterMs = (Math.random() * 2 - 1) * autoSettings.randomOffsetMins * 60 * 1000;
    const finalMs = Math.max(60000, baseMs + jitterMs);
    setNextRunTime(Date.now() + finalMs);
  }, [autoSettings.intervalHours, autoSettings.randomOffsetMins]);

  useEffect(() => {
    localStorage.setItem("content_auto_settings", JSON.stringify(autoSettings));
    if (!autoSettings.enabled) {
      setNextRunTime(null);
    } else if (!nextRunTime) {
      scheduleNextRun();
    }
  }, [autoSettings]);

  useEffect(() => {
    localStorage.setItem("content_auto_keyword_index", String(automationKeywordIndex));
  }, [automationKeywordIndex]);

  useEffect(() => {
    localStorage.setItem(BRAND_PROFILE_STORAGE_KEY, JSON.stringify(brandProfile));
  }, [brandProfile]);

  useEffect(() => {
    if (!isBrandReady) {
      setIsBrandProfileOpen(true);
    }
  }, []);

  useEffect(() => {
    const signature = automationKeywords.join("|");
    if (automationKeywordSignatureRef.current === null) {
      automationKeywordSignatureRef.current = signature;
      return;
    }

    if (automationKeywordSignatureRef.current !== signature) {
      automationKeywordSignatureRef.current = signature;
      setAutomationKeywordIndex(0);
    }
  }, [automationKeywords]);

  const [musicMood, setMusicMood] = useState("dark");
  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([]);
  const [musicLoading, setMusicLoading] = useState(false);
  const [musicError, setMusicError] = useState("");
  const [playingTrackId, setPlayingTrackId] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const generateCaptionForSlides = useCallback(async (
    slideItems: GeneratedSlide[],
    angleText?: string,
    keywordText?: string
  ): Promise<string> => {
    if (!slideItems || slideItems.length === 0) return "";
    setCaptionLoading(true);
    setCaptionError("");
    try {
      const response = await fetch("/api/caption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: keywordText || generatedKeyword || keyword || "mindset",
          angle: angleText || generatedKeyword || undefined,
          slides: slideItems.map((s) => ({ role: s.role, text: s.hookText })),
          brandProfile,
          knowledgeBaseContext: buildKnowledgeBasePromptContext(loadKnowledgeBaseFromStorage()),
          knowledgeBase: loadKnowledgeBaseFromStorage(),
        }),
      });

      const payload = await readResponsePayload<{ caption?: string; error?: string; message?: string }>(response);
      if (!response.ok) {
        throw new Error(getResponseErrorMessage(payload, `Caption API failed: ${response.status}`));
      }
      const generatedCaption = payload.data?.caption || "";
      setCaptionText(generatedCaption);
      return generatedCaption;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to generate caption.";
      setCaptionError(message);
      return "";
    } finally {
      setCaptionLoading(false);
    }
  }, [generatedKeyword, keyword, brandProfile]);

  const runGenerationFlow = useCallback(async (targetKeywordInput: string, requestedCount: number) => {
    const targetKeyword = targetKeywordInput.trim();
    if (!targetKeyword) return null;
    if (!isBrandReady) {
      setIsBrandProfileOpen(true);
      setError("Add your brand name and website before generating.");
      setState("error");
      return null;
    }

    setState("loading");
    setError("");
    setAutopilotResult(null);
    setSlides([]);
    setCaptionText("");
    setCaptionError("");
    setCaptionCopied(false);
    setTelegramStatus("");
    setTelegramError("");
    setLoadingMessage("Step 1: Brainstorming Hooks...");
    const currentKnowledgeBase = loadKnowledgeBaseFromStorage();
    const currentKnowledgeBaseContext = buildKnowledgeBasePromptContext(currentKnowledgeBase);

    try {
      const planResponse = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: targetKeyword,
          count: requestedCount,
          brandProfile,
          knowledgeBase: currentKnowledgeBase,
          knowledgeBaseContext: currentKnowledgeBaseContext,
        }),
      });

      const planPayload = await readResponsePayload<{ plan?: any; error?: string; message?: string }>(planResponse);
      if (!planResponse.ok) {
        throw new Error(getResponseErrorMessage(planPayload, `Planning failed: ${planResponse.status}`));
      }

      if (!planPayload.data || !planPayload.data.plan) {
        throw new Error(planPayload.rawText || "Planning response was invalid.");
      }

      const { plan } = planPayload.data;
      setResearchSources(plan.researchSources || []);
      const startTime = Date.now();

      setGeneratedKeyword(plan.keyword);
      setHookSource(plan.hookSource);
      
      if (plan.musicTrack) {
        setMusicTracks([plan.musicTrack]);
        setMusicMood(plan.musicTrack.tags[0] || "dark");
      }

      const processedSlides: GeneratedSlide[] = [];
      const totalSlides = plan.storySlides.length + 1;

      for (let i = 0; i < plan.storySlides.length; i++) {
        setLoadingMessage(`Step 2: Processing Slide ${i + 1} of ${totalSlides}...`);
        const hook = plan.storySlides[i];
        const photo = plan.photos?.[i];

        const res = await fetch("/api/generate/process", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageUrl: photo?.url,
            keyword: plan.keyword,
            text: hook.text,
            role: hook.role,
            photographer: photo?.photographer,
            brandProfile,
          }),
        });

        if (res.ok) {
          const slidePayload = await readResponsePayload<{ slide?: GeneratedSlide; error?: string; message?: string }>(res);
          if (!slidePayload.data || !slidePayload.data.slide) {
            throw new Error(slidePayload.rawText || `Slide processing returned an invalid response for slide ${i + 1}.`);
          }

          processedSlides.push(slidePayload.data.slide);
          setSlides([...processedSlides]);
        }
      }

      setLoadingMessage(`Step 3: Creating Final CTA...`);
      const ctaPhoto = plan.photos?.[plan.storySlides.length];
      const ctaRes = await fetch("/api/generate/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: ctaPhoto?.url,
          keyword: plan.keyword,
          text: brandProfile.ctaText || `Explore ${brandDisplayName}`,
          role: "cta",
          photographer: ctaPhoto?.photographer,
          brandProfile,
        }),
      });

      if (ctaRes.ok) {
        const ctaPayload = await readResponsePayload<{ slide?: GeneratedSlide; error?: string; message?: string }>(ctaRes);
        if (!ctaPayload.data || !ctaPayload.data.slide) {
          throw new Error(ctaPayload.rawText || "CTA processing returned an invalid response.");
        }

        processedSlides.push(ctaPayload.data.slide);
        setSlides([...processedSlides]);
      }

      const elapsed = (Date.now() - startTime) / 1000;
      setGenerationTime(Math.round(elapsed));
      setState("done");
      const generatedCaption = await generateCaptionForSlides(processedSlides, plan.winningAngle, plan.keyword);

      let resolvedMusicTrack = plan.musicTrack || null;
      if (!resolvedMusicTrack) {
        try {
          const musicResponse = await fetch(
            `/api/music?mood=${encodeURIComponent(musicMood)}&keyword=${encodeURIComponent(plan.keyword)}&count=1`
          );

          if (musicResponse.ok) {
            const musicPayload = await musicResponse.json();
            resolvedMusicTrack = musicPayload.tracks?.[0] || null;
            if (resolvedMusicTrack) {
              setMusicTracks([resolvedMusicTrack]);
            }
          }
        } catch (err) {
          console.error("Failed to fetch fallback music for generation:", err);
        }
      }

      return {
        keyword: plan.keyword,
        angle: plan.winningAngle,
        slides: processedSlides,
        caption: generatedCaption,
        musicTrack: resolvedMusicTrack,
      };

    } catch (err) {
      const message = err instanceof Error ? err.message : "Waterfall generation failed.";
      setError(message);
      setState("error");
      return null;
    }
  }, [brandDisplayName, brandProfile, generateCaptionForSlides, isBrandReady]);

  const handleGenerate = useCallback(async () => {
    await runGenerationFlow(keyword, count);
  }, [count, keyword, runGenerationFlow]);

  const handleAutopilot = useCallback(async () => {
    const targetKeyword = activeAutomationKeyword || keyword.trim();
    if (!targetKeyword) return;
    if (!isBrandReady) {
      setIsBrandProfileOpen(true);
      setError("Add your brand name and website before using autopilot.");
      setState("error");
      return;
    }

    setState("loading");
    setError("");
    setAutopilotResult(null);
    setSlides([]);
    setCaptionText("");
    setCaptionError("");
    setCaptionCopied(false);
    setTelegramStatus("");
    setTelegramError("");
    setLoadingMessage(
      activeAutomationKeyword
        ? `Agent Cabal spinning up for "${targetKeyword}"...`
        : "Agent Cabal spinning up..."
    );
    const currentKnowledgeBase = loadKnowledgeBaseFromStorage();
    const currentKnowledgeBaseContext = buildKnowledgeBasePromptContext(currentKnowledgeBase);

    if (automationKeywords.length > 0) {
      setAutomationKeywordIndex((current) => (current + 1) % automationKeywords.length);
    }

    const startTime = performance.now();
    const isLocalHost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

    if (!isLocalHost) {
      const previewCount = count;
      const previewResult = await runGenerationFlow(targetKeyword, previewCount);

      if (previewResult) {
        setAutopilotResult({
          status: "preview",
          mode: "preview",
          message: previewCount < count
            ? `Generated a ${previewCount}-slide preview to avoid deployment timeouts and sent it to Telegram.`
            : "Generated a deployed preview batch and sent it to Telegram.",
          vaultFolder: undefined,
        });

        setTelegramSending(true);
        setTelegramError("");
        setTelegramStatus("Sending Telegram approval request...");

        try {
          const response = await fetch("/api/telegram/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              keyword: targetKeyword,
              angle: previewResult.angle,
              caption: previewResult.caption,
              musicUrl: previewResult.musicTrack?.previewUrl,
              musicName: previewResult.musicTrack?.name,
              musicMood,
              slides: previewResult.slides,
              brandProfile,
              knowledgeBase: currentKnowledgeBase,
              knowledgeBaseContext: currentKnowledgeBaseContext,
            }),
          });

          const payload = await readResponsePayload<{ success?: boolean; preview?: boolean; message?: string; error?: string }>(response);
          if (!response.ok) {
            throw new Error(getResponseErrorMessage(payload, `Telegram send failed: ${response.status}`));
          }

          if (!payload.data) {
            throw new Error(payload.rawText || "Telegram send returned an invalid response.");
          }

          setTelegramStatus(payload.data.message || "Preview batch sent to Telegram.");
        } catch (err) {
          const message = err instanceof Error ? err.message : "Failed to send Telegram approval request.";
          setTelegramError(message);
          setTelegramStatus("");
        } finally {
          setTelegramSending(false);
        }
      }

      return;
    }

    try {
      const response = await fetch("/api/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: targetKeyword,
          brandProfile,
          knowledgeBase: currentKnowledgeBase,
          knowledgeBaseContext: currentKnowledgeBaseContext,
        }),
      });

      const elapsed = (performance.now() - startTime) / 1000;

      const payload = await readResponsePayload<{
        status?: string;
        score?: number;
        critique?: string;
        message?: string;
        angle?: string;
        slides?: GeneratedSlide[];
        vaultFolder?: string;
        error?: string;
      }>(response);
      
      if (!response.ok) {
        throw new Error(getResponseErrorMessage(payload, `Server error: ${response.status}`));
      }

      if (!payload.data) {
        throw new Error(payload.rawText || "Autopilot returned an invalid response.");
      }

      const data = payload.data;

      if (data.status === "failed") {
        throw new Error(`Pipeline Failed: ${data.message} ${data.critique ? '(' + data.critique + ')' : ''}`);
      }

      setAutopilotResult({
        score: data.score,
        critique: data.critique,
        message: data.message,
        status: data.status,
        mode: "full",
        vaultFolder: data.vaultFolder,
      });

      setSlides(data.slides || []);
      setGeneratedKeyword(targetKeyword);
      setGenerationTime(Math.round(elapsed));
      setHookSource("gemini");
      setState("done");
      await generateCaptionForSlides(data.slides || [], data.angle || targetKeyword, targetKeyword);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Orchestrator failed.";
      setError(message);
      setState("error");
    }
  }, [activeAutomationKeyword, automationKeywords.length, brandProfile, count, isBrandReady, keyword, musicMood, runGenerationFlow]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (autoSettings.enabled && nextRunTime) {
      interval = setInterval(() => {
        const now = Date.now();
        if (now >= nextRunTime) {
          void handleAutopilot();
          scheduleNextRun();
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [autoSettings.enabled, nextRunTime, handleAutopilot, scheduleNextRun]);

  const handleSendToTelegram = useCallback(async () => {
    if (!autopilotResult?.vaultFolder) {
      setTelegramError("No saved vault batch is available to send.");
      return;
    }

    setTelegramSending(true);
    setTelegramError("");
    setTelegramStatus("Sending Telegram approval request...");

    try {
      const response = await fetch("/api/telegram/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder: autopilotResult.vaultFolder, brandProfile }),
      });

      const payload = await readResponsePayload<{ success?: boolean; folder?: string; message?: string; error?: string }>(response);
      if (!response.ok) {
        throw new Error(getResponseErrorMessage(payload, `Telegram send failed: ${response.status}`));
      }

      if (!payload.data) {
        throw new Error(payload.rawText || "Telegram send returned an invalid response.");
      }

      setTelegramStatus(payload.data.message || `Sent ${payload.data.folder || autopilotResult.vaultFolder} to Telegram.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to send Telegram approval request.";
      setTelegramError(message);
      setTelegramStatus("");
    } finally {
      setTelegramSending(false);
    }
  }, [autopilotResult?.vaultFolder, brandProfile]);

  const handleFetchMusic = useCallback(async () => {
    setMusicLoading(true);
    setMusicError("");
    setMusicTracks([]);

    try {
      const response = await fetch(
        `/api/music?mood=${encodeURIComponent(musicMood)}&keyword=${encodeURIComponent(generatedKeyword || keyword)}&count=5`
      );
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || `Server error: ${response.status}`);
      }
      const data = await response.json();
      setMusicTracks(data.tracks);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to fetch music";
      setMusicError(message);
    } finally {
      setMusicLoading(false);
    }
  }, [musicMood, generatedKeyword, keyword]);

  const handlePlayPause = useCallback(
    (track: MusicTrack) => {
      if (playingTrackId === track.id) {
        audioRef.current?.pause();
        setPlayingTrackId(null);
      } else {
        if (audioRef.current) {
          audioRef.current.pause();
        }
        const audio = new Audio(track.previewUrl);
        audio.onended = () => setPlayingTrackId(null);
        audio.play();
        audioRef.current = audio;
        setPlayingTrackId(track.id);
      }
    },
    [playingTrackId]
  );

  const handleDownloadSingle = useCallback(
    (slide: GeneratedSlide, index: number) => {
      const link = document.createElement("a");
      link.href = slide.imageBase64;
      link.download = `${brandSlug}-slide-${String(index + 1).padStart(2, "0")}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    },
    [brandSlug]
  );

  const handleDownloadZip = useCallback(async () => {
    if (slides.length === 0) return;

    const zip = new JSZip();

    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i];
      const base64Data = slide.imageBase64.replace(
        /^data:image\/png;base64,/,
        ""
      );
      zip.file(
        `slide_${String(i + 1).padStart(2, "0")}_${slide.role}.png`,
        base64Data,
        { base64: true }
      );
    }

    if (musicTracks.length > 0) {
      const track = musicTracks[0];
      try {
        const proxyUrl = `/api/music/download?url=${encodeURIComponent(track.previewUrl)}`;
        const audioResponse = await fetch(proxyUrl);
        if (!audioResponse.ok) throw new Error("Proxy fetch failed");
        const audioBlob = await audioResponse.blob();
        zip.file(`music_${track.name.replace(/\s+/g, "_")}.mp3`, audioBlob);
      } catch (err) {
        console.error("Failed to include music in ZIP via proxy:", err);
      }
    }

    if (captionText.trim()) {
      zip.file("caption.txt", captionText.trim());
    }

    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${brandSlug}-slides-${generatedKeyword || brandSlug}-${Date.now()}.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [brandSlug, captionText, generatedKeyword, musicTracks, slides]);

  const handleGenerateCaption = useCallback(async () => {
    if (slides.length === 0) return;
    setCaptionCopied(false);
    await generateCaptionForSlides(slides, generatedKeyword, keyword);
  }, [slides, generatedKeyword, keyword, generateCaptionForSlides]);

  const handleCopyCaption = useCallback(async () => {
    if (!captionText.trim()) return;
    try {
      await navigator.clipboard.writeText(captionText.trim());
      setCaptionCopied(true);
      setTimeout(() => setCaptionCopied(false), 1800);
    } catch {
      setCaptionError("Clipboard access failed. Copy manually from the text area.");
    }
  }, [captionText]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && state !== "loading") {
        handleGenerate();
      }
    },
    [handleGenerate, state]
  );

  const formatCountdown = (target: number) => {
    const diff = Math.max(0, target - Date.now());
    const m = Math.floor(diff / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return `${m}m ${s}s`;
  };

  return (
    <div className={styles["app-container"]}>
      <BrandProfileModal
        isOpen={isBrandProfileOpen}
        onClose={() => setIsBrandProfileOpen(false)}
        profile={brandProfile}
        onSave={setBrandProfile}
      />
      <AutomationSettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        settings={autoSettings}
        onSave={setAutoSettings}
      />
      
      <div style={{ padding: '32px', maxWidth: '1400px', margin: '0 auto' }}>
        <header className={styles.header}>
          <div className={styles["header-brand"]}>
            <span className={styles["header-logo"]}>{brandDisplayName}</span>
          </div>
          <h1 className={styles["header-title"]}>Content Studio</h1>
          <p className={styles["header-subtitle"]}>
            Generate brand-ready slide batches instantly. Fast, creative, and on-brand.
          </p>
        </header>

      <section
        className={`${styles["animate-in"]} ${styles["results-header"]}`}
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "16px",
          alignItems: "center",
          marginBottom: "28px",
          background: "rgba(255,255,255,0.03)",
          border: "1px solid rgba(255,255,255,0.06)",
          backdropFilter: "blur(20px)",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <p className={styles["input-label"]} style={{ marginBottom: "6px" }}>Studio</p>
          <h2 style={{ fontSize: "24px", letterSpacing: "-0.03em", marginBottom: "6px", color: "var(--text-primary)" }}>
            Content Studio
          </h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "14px", lineHeight: 1.6 }}>
            Build a batch from your brand profile and knowledge base in the sidebar.
          </p>
        </div>
      </section>

      {/* Input Section */}
      <section className={styles["input-section"]} id="input-section">
        <div className={styles["input-row"]}>
          <div className={styles["input-group"]} style={{ flex: 3 }}>
            <label className={styles["input-label"]} htmlFor="keyword-input">
              Keyword
            </label>
            <input
              id="keyword-input"
              type="text"
              className={styles["input-field"]}
              placeholder='e.g. "product launch", "founder story", "pricing explainer"'
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={state === "loading"}
              autoFocus
            />
          </div>

          <div className={styles["input-group"]} style={{ flex: 0.7 }}>
            <label className={styles["input-label"]} htmlFor="count-select">
              Slides
            </label>
            <select
              id="count-select"
              className={styles["select-field"]}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              disabled={state === "loading"}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={15}>15</option>
              <option value={20}>20</option>
            </select>
          </div>

          <div className={`${styles["input-group"]} ${styles["input-actions-group"]}`} style={{ flex: "none" }}>
            <label className={styles["input-label"]}>&nbsp;</label>
            <div className={styles["input-actions-row"]}>
              <button
                id="generate-btn"
                className={styles["btn-generate"]}
                onClick={handleGenerate}
                disabled={state === "loading" || !keyword.trim()}
              >
                {state === "loading" ? "Generating..." : "⚡ Generate"}
              </button>
              
              <div className={styles["autopilot-controls"]}>
                <button
                  onClick={() => setIsSettingsOpen(true)}
                  className={styles["btn-settings"]}
                  title="Automation Settings"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ width: '22px', height: '22px' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </button>
                
                <button
                  onClick={handleAutopilot}
                  disabled={state === "loading" || !keyword}
                  className={styles["btn-autopilot-pro"]}
                >
                  🚀 Autopilot
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Cards Section */}
      {state === "idle" && !slides.length && (
        <section className={`${styles["platform-section"]} ${styles["animate-in"]}`}>
          <div className={styles["platform-header"]}>
            <p>Multi-Platform Export</p>
            <h2>Content Formats</h2>
            <span>Choose your output format and optimize for different platforms</span>
          </div>

          <div className={styles["platform-grid"]}>
            {/* TikTok Card */}
            <div className={styles["platform-card"]} onClick={() => alert("TikTok format (9:16 vertical video) - Coming in next update")}>
              <div>
                <div className={styles["platform-badge"]}>Format: 1080×1920</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span className={styles["platform-icon"]}>🎵</span>
                  <div className={styles["platform-info"]}>
                    <h3>TikTok Content</h3>
                    <p>Vertical video format optimized for TikTok's audience</p>
                  </div>
                </div>
              </div>
              <div className={styles["platform-specs"]}>
                <div className={styles["platform-spec-item"]}>Aspect ratio: 9:16 (vertical)</div>
                <div className={styles["platform-spec-item"]}>Music-synchronized slides</div>
                <div className={styles["platform-spec-item"]}>Auto-captioned for accessibility</div>
              </div>
              <div className={styles["platform-card-action"]}>Generate for TikTok</div>
            </div>

            {/* Instagram/Facebook Card */}
            <div className={styles["platform-card"]} onClick={() => alert("Instagram/Facebook format optimized - Coming in next update")}>
              <div>
                <div className={styles["platform-badge"]}>Format: 1080×1350</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span className={styles["platform-icon"]}>📸</span>
                  <div className={styles["platform-info"]}>
                    <h3>Instagram/Facebook</h3>
                    <p>Square and story formats for Instagram and Facebook</p>
                  </div>
                </div>
              </div>
              <div className={styles["platform-specs"]}>
                <div className={styles["platform-spec-item"]}>Feed: 1080×1350 (square)</div>
                <div className={styles["platform-spec-item"]}>Stories: 1080×1920 (full vertical)</div>
                <div className={styles["platform-spec-item"]}>Optimized for engagement</div>
              </div>
              <div className={styles["platform-card-action"]}>Generate for Instagram</div>
            </div>

            {/* All Social Media Card */}
            <div className={styles["platform-card"]} onClick={() => alert("Multi-platform format optimization - Coming in next update")}>
              <div>
                <div className={styles["platform-badge"]}>Format: Multi-Format</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span className={styles["platform-icon"]}>🌐</span>
                  <div className={styles["platform-info"]}>
                    <h3>All Social Channels</h3>
                    <p>Generates variants for every major platform</p>
                  </div>
                </div>
              </div>
              <div className={styles["platform-specs"]}>
                <div className={styles["platform-spec-item"]}>TikTok, Instagram, Facebook, LinkedIn</div>
                <div className={styles["platform-spec-item"]}>Adaptive ratio and resolution</div>
                <div className={styles["platform-spec-item"]}>Unified content strategy</div>
              </div>
              <div className={styles["platform-card-action"]}>Generate for All Platforms</div>
            </div>

            {/* Video Card - Coming Soon */}
            <div className={`${styles["platform-card"]} ${styles["coming-soon"]}`}>
              <div>
                <div className={styles["platform-badge"]} style={{ opacity: 0.5 }}>Coming Soon</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span className={styles["platform-icon"]}>🎬</span>
                  <div className={styles["platform-info"]}>
                    <h3>Video Generation</h3>
                    <p>Automatic video composition with music and transitions</p>
                  </div>
                </div>
              </div>
              <div className={styles["platform-specs"]}>
                <div className={styles["platform-spec-item"]}>MP4/MOV output formats</div>
                <div className={styles["platform-spec-item"]}>Automatic transitions and effects</div>
                <div className={styles["platform-spec-item"]}>Music and voiceover sync</div>
              </div>
              <div className={styles["platform-card-action"]} style={{ opacity: 0.5 }}>Coming Soon</div>
            </div>
          </div>
        </section>
      )}

      {(slides.length > 0 || state === "loading") && (
        <div className={styles["animate-in"]} style={{ marginTop: '32px' }}>
          {autoSettings.enabled && nextRunTime && (
            <div className={styles["autopilot-banner"]}>
              <div className={styles["autopilot-status"]}>
                <div className={styles["autopilot-pulse"]} />
                <span>Autopilot Active</span>
              </div>
              <div className={styles["autopilot-timer"]}>
                Next run in: <span className={styles["autopilot-time-value"]}>{formatCountdown(nextRunTime)}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {state === "loading" && (
        <section className={`${styles["loading-section"]} ${styles["animate-in"]}`}>
          <div className={styles["loading-spinner"]} />
          <p className={styles["loading-text"]}>{loadingMessage}</p>
          <p className={styles["loading-subtext"]}>
            Generating {count} slides for &ldquo;{keyword}&rdquo;
          </p>
          <div className={styles["progress-bar-container"]}>
            <div
              className={styles["progress-bar"]}
              style={{ width: "70%", transition: "width 8s ease" }}
            />
          </div>
        </section>
      )}

      {state === "error" && (
        <section className={`${styles["error-section"]} ${styles["animate-in"]}`}>
          <div className={styles["error-icon"]}>⚠️</div>
          <p className={styles["error-text"]}>{error}</p>
          <p className={styles["error-hint"]}>
            Try a different keyword or reduce the slide count.
          </p>
        </section>
      )}

      {state === "done" && slides.length > 0 && (
        <section className={`${styles["results-section"]} ${styles["animate-in"]}`}>
          <div className={styles["results-header"]}>
            <div>
              <h2 className={styles["results-title"]}>
                Generated Slides{" "}
                <span className={styles["results-count"]}>({slides.length})</span>
              </h2>
              <div className={styles["stats-bar"]}>
                <div className={styles["stat-item"]}>
                  <span className={styles["stat-value"]}>{slides.length}</span>
                  <span className={styles["stat-label"]}>Slides</span>
                </div>
                <div className={styles["stat-item"]}>
                  <span className={styles["stat-value"]}>{generationTime}s</span>
                  <span className={styles["stat-label"]}>Generation Time</span>
                </div>
                <div className={styles["stat-item"]}>
                  <span className={styles["stat-value"]}>1080×1920</span>
                  <span className={styles["stat-label"]}>Resolution</span>
                </div>
                <div className={styles["stat-item"]}>
                  <span className={styles["stat-value"]}>£0</span>
                  <span className={styles["stat-label"]}>Cost</span>
                </div>
                <div className={styles["stat-item"]}>
                  <span className={`${styles["stat-value"]} ${hookSource === "gemini" ? styles["stat-gemma"] : styles["stat-fallback"]}`}>
                    {hookSource === "gemini" ? "🧠 Gemini 2.5" : "📋 Templates"}
                  </span>
                  <span className={styles["stat-label"]}>Brand Engine</span>
                </div>
              </div>
            </div>

            <button
              id="download-zip-btn"
              className={styles["btn-download"]}
              onClick={handleDownloadZip}
            >
              📦 Download ZIP
            </button>
          </div>

          {autopilotResult && (
            <div style={{
              padding: "16px 20px",
              marginBottom: "24px",
              background: autopilotResult.mode === "preview"
                ? "rgba(59, 130, 246, 0.1)"
                : autopilotResult.score && autopilotResult.score >= 9 ? "rgba(16, 185, 129, 0.1)" : "rgba(245, 158, 11, 0.1)",
              border: `1px solid ${autopilotResult.mode === "preview"
                ? "rgba(59, 130, 246, 0.3)"
                : autopilotResult.score && autopilotResult.score >= 9 ? "rgba(16, 185, 129, 0.3)" : "rgba(245, 158, 11, 0.3)"}`,
              borderRadius: "12px",
              color: "#d4d4dc",
              fontFamily: "Inter, sans-serif"
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <span style={{ fontSize: '18px' }}>🚀</span>
                <strong style={{ color: '#fff' }}>
                  {autopilotResult.mode === "preview" || autopilotResult.score == null
                    ? "Autopilot Preview"
                    : `Autopilot Results: ${autopilotResult.score}/10`}
                </strong>
                <span style={{ 
                  marginLeft: 'auto', 
                  background: autopilotResult.status === 'posted'
                    ? '#10b981'
                    : autopilotResult.mode === 'preview'
                      ? '#2563eb'
                      : '#3f3f46', 
                  padding: '4px 8px', 
                  borderRadius: '4px', 
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'white'
                }}>
                  {autopilotResult.status === 'posted'
                    ? "TikTok Posted"
                    : autopilotResult.mode === 'preview'
                      ? "Preview Mode"
                      : "Saved to Vault"}
                </span>
              </div>
              {autopilotResult.critique && (
                <p style={{ margin: "0 0 4px 0", fontSize: '14px' }}>
                  <span style={{ color: '#a1a1aa' }}>Judge's Critique:</span> "{autopilotResult.critique}"
                </p>
              )}
              <p style={{ margin: "0", fontSize: '13px', color: '#a1a1aa' }}>{autopilotResult.message}</p>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '14px' }}>
                {autopilotResult.vaultFolder && (
                  <button
                    className="btn-download"
                    onClick={handleSendToTelegram}
                    disabled={telegramSending}
                    style={{ padding: '10px 18px', fontSize: '13px' }}
                  >
                    {telegramSending ? "Sending..." : "📨 Send to Telegram"}
                  </button>
                )}
              </div>
              {telegramStatus && (
                <p style={{ margin: '10px 0 0 0', fontSize: '13px', color: '#a1a1aa' }}>
                  {telegramStatus}
                </p>
              )}
              {telegramError && (
                <p style={{ margin: '10px 0 0 0', fontSize: '13px', color: '#f87171' }}>
                  {telegramError}
                </p>
              )}
            </div>
          )}

          {slides.length > 0 && researchSources.length > 0 && (
            <div className={`${styles["grounding-info"]} ${styles["animate-in"]}`}>
              <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '1px' }}>
                🧠 Intelligence Grounding
              </h4>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {researchSources.map((s, idx) => (
                  <a 
                    key={idx} 
                    href={s.source_url} 
                    target="_blank" 
                    className={styles["insight-pill"]}
                  >
                    {s.source_type.toUpperCase()}: {s.key_insight.slice(0, 40)}...
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className={styles["slide-grid"]}>
            {slides.map((slide, i) => (
              <div key={slide.id} className={styles["slide-card"]}>
                <div className={styles["slide-image-wrapper"]}>
                  <img
                    className={styles["slide-image"]}
                    src={slide.imageBase64}
                    alt={`${brandDisplayName} slide: ${slide.hookText.slice(0, 50)}`}
                    loading="lazy"
                  />
                  <div className={styles["slide-overlay"]}>
                    <button
                      className={styles["slide-download-btn"]}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadSingle(slide, i);
                      }}
                    >
                      ↓ Download
                    </button>
                  </div>
                </div>
                <div className={styles["slide-info"]}>
                  <p className={styles["slide-hook"]}>{slide.hookText}</p>
                  <span
                    className={`${styles["slide-category"]} ${slide.role === "cta" ? styles["slide-cta-badge"] : ""}`}
                  >
                    {slide.role.toUpperCase()}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className={styles["caption-studio"]}>
            <div className={styles["caption-header-row"]}>
              <div>
                <h3 className={styles["music-title"]}>Caption Studio</h3>
                <p className={styles["music-subtitle"]}>
                  Generate, edit, and copy a human storytelling caption for this batch.
                </p>
              </div>
              <button
                className={styles["btn-refresh"]}
                onClick={handleGenerateCaption}
                disabled={captionLoading}
              >
                {captionLoading ? "Generating..." : captionText ? "↻ Regenerate Caption" : "✨ Generate Caption"}
              </button>
            </div>

            <textarea
              className={styles["caption-textarea"]}
              placeholder="Your caption will appear here. You can edit before posting."
              value={captionText}
              onChange={(e) => setCaptionText(e.target.value)}
              rows={7}
            />

            <div className={styles["caption-actions"]}>
              <button
                className={styles["btn-download"]}
                onClick={handleCopyCaption}
                disabled={!captionText.trim()}
                style={{ padding: "10px 18px", fontSize: "13px" }}
              >
                {captionCopied ? "Copied" : "Copy Caption"}
              </button>
              <span className={styles["caption-hint"]}>Caption is included as caption.txt in ZIP downloads.</span>
            </div>

            {captionError && <p className={styles["caption-error"]}>{captionError}</p>}
          </div>

          <div className={styles["music-section"]}>
            <h3 className={styles["music-title"]}>🎵 Background Music</h3>
            <p className={styles["music-subtitle"]}>
              Find royalty-free instrumentals to pair with your slides
            </p>

            <div className={styles["music-controls"]}>
              <div className={styles["input-group"]} style={{ flex: 1 }}>
                <label className={styles["input-label"]} htmlFor="mood-select">
                  Mood
                </label>
                <select
                  id="mood-select"
                  className={styles["select-field"]}
                  value={musicMood}
                  onChange={(e) => setMusicMood(e.target.value)}
                  disabled={musicLoading}
                >
                  <option value="dark">Dark / Cinematic</option>
                  <option value="motivational">Motivational / Epic</option>
                  <option value="luxury">Luxury / Lounge</option>
                  <option value="gym">Gym / Intense</option>
                  <option value="success">Triumphant / Orchestral</option>
                  <option value="calm">Calm / Ambient</option>
                  <option value="aggressive">Aggressive / Trap</option>
                  <option value="emotional">Emotional / Piano</option>
                  <option value="confident">Confident / Hip-Hop</option>
                </select>
              </div>
              <button
                className={styles["btn-generate"]}
                onClick={handleFetchMusic}
                disabled={musicLoading}
                style={{ alignSelf: "flex-end" }}
              >
                {musicLoading ? "Searching..." : "🔍 Find Tracks"}
              </button>
            </div>

            {musicError && (
              <div className={styles["music-error"]}>
                <p className={styles["error-text"]}>{musicError}</p>
              </div>
            )}

            {musicTracks.length > 0 && (
              <div className={styles["music-tracks"]}>
                {musicTracks.map((track) => (
                  <div
                    key={track.id}
                    className={`${styles["track-card"]} ${playingTrackId === track.id ? styles["track-playing"] : ""}`}
                  >
                    <button
                      className={styles["track-play-btn"]}
                      onClick={() => handlePlayPause(track)}
                      aria-label={
                        playingTrackId === track.id ? "Pause" : "Play"
                      }
                    >
                      {playingTrackId === track.id ? "⏸" : "▶"}
                    </button>
                    <div className={styles["track-info"]}>
                      <span className={styles["track-name"]}>{track.name}</span>
                      <span className={styles["track-meta"]}>
                        {formatDuration(track.duration)} · by {track.username}
                      </span>
                    </div>
                    <div className={styles["track-tags"]}>
                      {track.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className={styles["track-tag"]}>
                          {tag}
                        </span>
                      ))}
                    </div>
                    <a
                      href={track.previewUrl}
                      download={`${track.name}.mp3`}
                      className={styles["track-download"]}
                      onClick={(e) => e.stopPropagation()}
                    >
                      ↓
                    </a>
                  </div>
                ))}
                <p className={styles["music-attribution"]}>
                  Music from{" "}
                  <a
                    href="https://freesound.org"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Freesound.org
                  </a>{" "}
                  — check individual track licenses for attribution
                  requirements.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {state === "idle" && !slides.length && (
        <section className={styles["empty-state"]}>
          <div className={styles["empty-icon"]}>🎬</div>
          <h3 className={styles["empty-title"]}>Ready to generate</h3>
          <p className={styles["empty-text"]}>
            Enter a keyword above and hit Generate to create branded slide
            batches. The engine uses your company profile, website, tone, and
            CTA to keep every batch on brand.
          </p>
        </section>
      )}
      </div>
    </div>
  );
}

function formatCountdown(targetTime: number): string {
  const diff = Math.max(0, targetTime - Date.now());
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const secs = Math.floor((diff % (1000 * 60)) / 1000);
  
  const parts = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0 || hours > 0) parts.push(`${mins}m`);
  parts.push(`${secs}s`);
  return parts.join(" ");
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
