export interface BrandProfile {
  companyName: string;
  website: string;
  logoUrl: string;
  about: string;
  audience: string;
  tone: string;
  keywords: string;
  primaryOffer: string;
  ctaText: string;
  accentColor: string;
}

export const BRAND_PROFILE_STORAGE_KEY = "brand_profile_v1";

export const DEFAULT_BRAND_PROFILE: BrandProfile = {
  companyName: "",
  website: "",
  logoUrl: "",
  about: "",
  audience: "",
  tone: "clear, premium, and direct",
  keywords: "",
  primaryOffer: "",
  ctaText: "Learn more",
  accentColor: "#0A84FF",
};

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function getBrandSource(profile: BrandProfile): string {
  return cleanText(profile.companyName) || cleanText(profile.website) || "Brand";
}

export function normalizeBrandProfile(profile?: Partial<BrandProfile> | null): BrandProfile {
  const companyName = cleanText(profile?.companyName);
  const website = cleanText(profile?.website);
  const logoUrl = cleanText(profile?.logoUrl);
  const about = cleanText(profile?.about);
  const audience = cleanText(profile?.audience);
  const tone = cleanText(profile?.tone) || DEFAULT_BRAND_PROFILE.tone;
  const keywords = cleanText(profile?.keywords);
  const primaryOffer = cleanText(profile?.primaryOffer);
  const ctaText = cleanText(profile?.ctaText) || DEFAULT_BRAND_PROFILE.ctaText;
  const accentColor = cleanText(profile?.accentColor) || DEFAULT_BRAND_PROFILE.accentColor;

  return {
    companyName,
    website,
    logoUrl,
    about,
    audience,
    tone,
    keywords,
    primaryOffer,
    ctaText,
    accentColor,
  };
}

export function getBrandDisplayName(profile: BrandProfile): string {
  return getBrandSource(profile) || "Your Brand";
}

export function getBrandSlug(profile: BrandProfile): string {
  const source = cleanText(profile.companyName) || cleanText(profile.website) || "brand";
  const hostname = source.replace(/^https?:\/\//i, "");
  return hostname
    .replace(/^www\./i, "")
    .replace(/\.[a-z]{2,}(?:\/.*)?$/i, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase() || "brand";
}

export function buildBrandPromptContext(profile: BrandProfile): string {
  const lines = [
    `Brand name: ${getBrandDisplayName(profile)}`,
    profile.logoUrl ? `Logo: ${profile.logoUrl}` : "",
    profile.website ? `Website: ${profile.website}` : "",
    profile.about ? `About: ${profile.about}` : "",
    profile.audience ? `Audience: ${profile.audience}` : "",
    profile.tone ? `Tone: ${profile.tone}` : "",
    profile.keywords ? `Keywords: ${profile.keywords}` : "",
    profile.primaryOffer ? `Primary offer: ${profile.primaryOffer}` : "",
  ];

  return lines.filter(Boolean).join("\n");
}

export function buildBrandHashtag(profile: BrandProfile): string {
  return `#${getBrandSlug(profile)}`;
}

export function buildBrandCta(profile: BrandProfile): { heading: string; subtext: string } {
  const displayName = getBrandDisplayName(profile);
  const website = cleanText(profile.website);
  const offer = cleanText(profile.primaryOffer);
  const heading = cleanText(profile.ctaText) || (offer ? `Explore ${displayName} ${offer}` : `Explore ${displayName}`);

  return {
    heading,
    subtext: website || displayName,
  };
}
