# Brand Content Engine

Brand Content Engine is a white-label content generation workspace. A user can onboard a company profile, share the website and brand details, enter a keyword, and generate on-brand slide batches, captions, ZIP exports, and optional Telegram review packages.

## What It Does

- Collects a brand profile with company name, website, audience, tone, offer, keywords, CTA text, and accent color.
- Uses that profile to steer the prompt engine, captions, filenames, and review messages.
- Generates TikTok-ready vertical slides from the keyword plus the brand context.
- Builds captions, downloadable ZIP files, and optional Telegram HITL approval packages.
- Supports an autopilot flow that can save batches locally and pass them into the TikTok upload path after approval.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

The first run will prompt you to fill in the brand setup modal. For now, the profile is stored in local browser storage. Authentication can be added later without changing the content engine.

## Telegram Review

If you want the approval flow, run the Telegram listener in a separate terminal:

```bash
npm run tg
```

## Environment Variables

Create a `.env.local` file with the services you want to use:

```bash
GEMINI_API_KEY=
PEXELS_API_KEY=
FREESOUND_API_KEY=
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
BRAND_VAULT_ROOT=
BRAND_STORAGE_BUCKET=
```

`TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are only needed if you want HITL review. `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` enable persistence for research and generation history.

## Flow

1. Enter the company profile.
2. Type a keyword for the batch.
3. Generate slides or run autopilot.
4. Review the output, edit the caption, download the ZIP, or send it through Telegram approval.

## Notes

- The engine is intentionally generic now. It no longer depends on the old internal brand.
- Auth is not wired yet. The current profile storage is local-only and can be replaced with user accounts later.
- Some research and automation routes are still optional. They only matter if you connect the related APIs.
