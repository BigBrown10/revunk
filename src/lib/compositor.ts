import fs from "fs";
import path from "path";
import * as opentype from "opentype.js";
import sharp from "sharp";
import { SLIDE_WIDTH, SLIDE_HEIGHT } from "./types";
import {
  BrandProfile,
  buildBrandCta,
  getBrandDisplayName,
  getBrandSlug,
  normalizeBrandProfile,
} from "./brand-profile";

type PlatformFormat = "tiktok" | "instagram" | "multi" | null;

function getPlatformDimensions(platform?: PlatformFormat | string): { width: number; height: number } {
  if (platform === "instagram") {
    return { width: 1080, height: 1350 };
  }
  if (platform === "multi") {
    // For multi, use TikTok dimensions (will be resized later if needed)
    return { width: 1080, height: 1920 };
  }
  // Default to TikTok (1080x1920)
  return { width: 1080, height: 1920 };
}

const DISPLAY_FONT_WOFF_PATH = path.join(
  process.cwd(),
  "public",
  "fonts",
  "Montserrat-ExtraBold.woff"
);

const DISPLAY_FONT_BUFFER = fs.readFileSync(DISPLAY_FONT_WOFF_PATH);
const DISPLAY_FONT = opentype.parse(
  DISPLAY_FONT_BUFFER.buffer.slice(
    DISPLAY_FONT_BUFFER.byteOffset,
    DISPLAY_FONT_BUFFER.byteOffset + DISPLAY_FONT_BUFFER.byteLength
  )
);

/**
 * Brand Slide Compositor
 *
 * Composites a Pexels photo into a TikTok-ready 1080×1920 slide with:
 * 1. Full-bleed background image (cover-cropped)
 * 2. Dark gradient overlay (bottom 60%)
 * 3. Brand wordmark (top-left)
 * 4. Hook text (bold, white, centered, bottom third)
 * 5. CTA line derived from the brand profile
 */
export async function compositeSlide(
  imageUrl: string,
  hookText: string,
  brandProfile?: BrandProfile,
  platform?: PlatformFormat | string
): Promise<Buffer> {
  const profile = normalizeBrandProfile(brandProfile);
  const logoText = resolveWordmark(profile);
  const { width, height } = getPlatformDimensions(platform);

  // 1. Fetch the image from Pexels
  const imageBuffer = await loadImageBuffer(imageUrl, profile);

  // 2. Resize/crop to exact slide dimensions
  const baseImage = sharp(imageBuffer).resize(width, height, {
    fit: "cover",
    position: "centre",
  });

  // 3. Create gradient overlay SVG (bottom 60%)
  const gradientOverlay = createGradientOverlay();

  // 4. Create brand wordmark SVG
  const logoOverlay = createLogoOverlay(logoText);

  // 5. Create hook text SVG
  const hookOverlay = createHookTextOverlay(hookText);
  // Calculate raw line count for positioning logic
  const linesCount = wrapText(hookText, 25).length;

  // 7. Composite all layers
  const result = await baseImage
    .composite([
      { input: gradientOverlay, top: 0, left: 0 },
      { input: logoOverlay, top: 60, left: 48 },
      { input: hookOverlay, top: height - (450 + (linesCount * 30)), left: 0 },
    ])
    .png({ quality: 90 })
    .toBuffer();

  return result;
}

/**
 * Composites the FINAL CTA slide — different layout:
 * - Heavier dark overlay (entire image)
 * - Large brand wordmark centered
 * - CTA heading text
 * - Subtext derived from the brand profile
 */
export async function compositeCtaSlide(
  imageUrl: string,
  ctaHeading: string,
  ctaSubtext: string,
  brandProfile?: BrandProfile,
  platform?: PlatformFormat | string
): Promise<Buffer> {
  const profile = normalizeBrandProfile(brandProfile);
  const logoText = resolveWordmark(profile);
  const resolvedCta = buildBrandCta(profile);
  const headingText = ctaHeading || resolvedCta.heading;
  const subtextText = ctaSubtext || resolvedCta.subtext;
  const { width, height } = getPlatformDimensions(platform);

  const imageBuffer = await loadImageBuffer(imageUrl, profile);

  const baseImage = sharp(imageBuffer).resize(width, height, {
    fit: "cover",
    position: "centre",
  });

  const darkOverlay = createFullDarkOverlay();
  const bigLogo = createBigLogoOverlay(logoText);
  const ctaHeadingOverlay = createCtaHeadingOverlay(headingText);
  const ctaSubOverlay = createCtaSubtextOverlay(subtextText, profile.accentColor);

  const result = await baseImage
    .composite([
      { input: darkOverlay, top: 0, left: 0 },
      { input: bigLogo, top: 500, left: (SLIDE_WIDTH - 500) / 2 },
      { input: ctaHeadingOverlay, top: 900, left: 0 },
      { input: ctaSubOverlay, top: 1400, left: 0 },
    ])
    .png({ quality: 90 })
    .toBuffer();

  return result;
}

async function loadImageBuffer(imageUrl: string, profile: BrandProfile): Promise<Buffer> {
  try {
    if (imageUrl.startsWith("data:")) {
      const commaIndex = imageUrl.indexOf(",");
      const payload = commaIndex >= 0 ? imageUrl.slice(commaIndex + 1) : "";
      return Buffer.from(payload, imageUrl.includes(";base64,") ? "base64" : "utf8");
    }

    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      throw new Error(`Failed to fetch image: ${imageResponse.status}`);
    }
    return Buffer.from(await imageResponse.arrayBuffer());
  } catch {
    return createFallbackImage(profile);
  }
}

function createFallbackImage(profile: BrandProfile): Buffer {
  const brand = getBrandDisplayName(profile);
  const svg = `
    <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0b0b12" />
          <stop offset="100%" stop-color="#171724" />
        </linearGradient>
      </defs>
      <rect width="1080" height="1920" fill="url(#bg)" />
      <text x="80" y="1800" fill="#ffffff" font-family="Arial, sans-serif" font-size="74" font-weight="700">${escapeXml(brand)}</text>
    </svg>
  `;
  return Buffer.from(svg);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// ─── SVG Layer Generators ───

function createGradientOverlay(): Buffer {
  const svg = `
    <svg width="${SLIDE_WIDTH}" height="${SLIDE_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000000" stop-opacity="0" />
          <stop offset="30%" stop-color="#000000" stop-opacity="0" />
          <stop offset="55%" stop-color="#000000" stop-opacity="0.4" />
          <stop offset="75%" stop-color="#000000" stop-opacity="0.7" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0.92" />
        </linearGradient>
      </defs>
      <rect width="${SLIDE_WIDTH}" height="${SLIDE_HEIGHT}" fill="url(#grad)" />
    </svg>
  `;
  return Buffer.from(svg);
}

interface TextPathOptions {
  x: number;
  y: number;
  fontSize: number;
  fill: string;
  opacity?: number;
}

function createTextPath(text: string, options: TextPathOptions): string {
  const path = DISPLAY_FONT.getPath(text, options.x, options.y, options.fontSize, {
    kerning: true,
  });
  const attributes = [
    `d="${path.toPathData({ optimize: true, decimalPlaces: 2 })}"`,
    `fill="${options.fill}"`,
    options.opacity !== undefined ? `opacity="${options.opacity}"` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return `<path ${attributes} />`;
}

function createCenteredTextPath(
  text: string,
  width: number,
  baselineY: number,
  fontSize: number,
  fill: string
): string {
  const textWidth = DISPLAY_FONT.getAdvanceWidth(text, fontSize, { kerning: true });
  const x = (width - textWidth) / 2;

  return createTextPath(text, {
    x,
    y: baselineY,
    fontSize,
    fill,
  });
}

/**
 * Full dark overlay for CTA slide — 75% opacity everywhere.
 */
function createFullDarkOverlay(): Buffer {
  const svg = `
    <svg width="${SLIDE_WIDTH}" height="${SLIDE_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${SLIDE_WIDTH}" height="${SLIDE_HEIGHT}" fill="#000000" opacity="0.75" />
    </svg>
  `;
  return Buffer.from(svg);
}

function createLogoOverlay(text: string): Buffer {
  const svg = `
    <svg width="240" height="70" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="logoShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#000000" flood-opacity="0.7" />
        </filter>
      </defs>
      ${createTextPath(text, { x: 0, y: 50, fontSize: 44, fill: "white" })}
    </svg>
  `;
  return Buffer.from(svg);
}

/**
 * Big centered brand wordmark for CTA slide.
 */
function createBigLogoOverlay(text: string): Buffer {
  const svg = `
    <svg width="500" height="120" xmlns="http://www.w3.org/2000/svg">
      ${createCenteredTextPath(text, 500, 90, 100, "white")}
    </svg>
  `;
  return Buffer.from(svg);
}

function createHookTextOverlay(hookText: string): Buffer {
  const fontSize = 64;
  const lineHeight = 80;
  const lines = wrapText(hookText, 25);
  const padding = 60;
  const boxHeight = (lines.length * lineHeight) + (padding * 2);
  const svgWidth = SLIDE_WIDTH;

  const textLines = lines
    .map((line, i) => {
      const yPos = padding + fontSize + (i * lineHeight) - 10;
      return createCenteredTextPath(line, svgWidth, yPos, fontSize, "#ffffff");
    })
    .join("\n");

  const svg = `
    <svg 
      width="${svgWidth}" 
      height="${boxHeight}" 
      viewBox="0 0 ${svgWidth} ${boxHeight}" 
      xmlns="http://www.w3.org/2000/svg"
    >
      <!-- High-Prestige Cinematic Shadow Box -->
      <rect x="0" y="0" width="${svgWidth}" height="${boxHeight}" fill="#000000" fill-opacity="0.6" />
      ${textLines}
    </svg>
  `;
  return Buffer.from(svg);
}

/**
 * CTA heading for the final slide — larger text, gold accent.
 */
function createCtaHeadingOverlay(text: string): Buffer {
  const fontSize = 48;
  const lineHeight = 60;
  const lines = wrapText(text, 24);
  const svgHeight = 450;
  const totalTextHeight = lines.length * lineHeight;
  const startY = (svgHeight - totalTextHeight) / 2 + fontSize;

  const textLines = lines
    .map((line, i) => {
      const yPos = startY + (i * lineHeight);
      return createCenteredTextPath(line, SLIDE_WIDTH, yPos, fontSize, "white");
    })
    .join("\n");

  const svg = `
    <svg width="${SLIDE_WIDTH}" height="${svgHeight}" viewBox="0 0 ${SLIDE_WIDTH} ${svgHeight}" xmlns="http://www.w3.org/2000/svg">
      ${textLines}
    </svg>
  `;
  return Buffer.from(svg);
}

/**
 * Subtext for CTA slide ("Link in bio →").
 */
function createCtaSubtextOverlay(text: string, fill: string = "#0A84FF"): Buffer {
  const svg = `
    <svg width="${SLIDE_WIDTH}" height="80" viewBox="0 0 ${SLIDE_WIDTH} 80" xmlns="http://www.w3.org/2000/svg">
      ${createCenteredTextPath(text, SLIDE_WIDTH, 50, 32, fill)}
    </svg>
  `;
  return Buffer.from(svg);
}

function createCtaOverlay(text: string): Buffer {
  const svg = `
    <svg width="${SLIDE_WIDTH}" height="80" viewBox="0 0 ${SLIDE_WIDTH} 80" xmlns="http://www.w3.org/2000/svg">
      ${createCenteredTextPath(text, SLIDE_WIDTH, 40, 26, "white")}
    </svg>
  `;
  return Buffer.from(svg);
}

function resolveWordmark(profile: BrandProfile): string {
  const displayName = getBrandDisplayName(profile).trim();
  if (displayName.length <= 18) {
    return displayName.toUpperCase();
  }

  return getBrandSlug(profile).toUpperCase();
}

// ─── Utilities ───

function wrapText(text: string, maxChars: number): string[] {
  // Handle explicit newlines first
  const paragraphs = text.split("\n").filter((p) => p.trim().length > 0);
  const allLines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.split(" ");
    let currentLine = "";

    for (const word of words) {
      if (currentLine.length + word.length + 1 <= maxChars) {
        currentLine += (currentLine ? " " : "") + word;
      } else {
        if (currentLine) allLines.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine) allLines.push(currentLine);
  }

  return allLines;
}

// CLEAN REVERTED DEPLOYMENT