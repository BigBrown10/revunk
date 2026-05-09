"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from 'next/navigation';
import {
  BrandProfile,
  buildBrandCta,
  buildBrandPromptContext,
  getBrandDisplayName,
  normalizeBrandProfile,
} from "@/lib/brand-profile";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  profile: BrandProfile;
  onSave: (profile: BrandProfile) => void;
}

const fieldStyle = {
  width: "100%",
} as const;

export default function BrandProfileModal({ isOpen, onClose, profile, onSave }: Props) {
  const [localProfile, setLocalProfile] = useState<BrandProfile>(profile);

  useEffect(() => {
    if (isOpen) {
      setLocalProfile(profile);
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const displayName = getBrandDisplayName(localProfile);
  const brandCta = buildBrandCta(localProfile);
  const promptContext = buildBrandPromptContext(localProfile);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(event) => event.stopPropagation()}
        style={{
          maxWidth: "1120px",
          width: "calc(100% - 32px)",
          background: "linear-gradient(180deg, rgba(16, 18, 26, 0.98) 0%, rgba(10, 12, 18, 0.98) 100%)",
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 32px 80px rgba(0,0,0,0.45)",
        }}
      >
        <div className="results-header" style={{ marginBottom: "28px" }}>
          <div>
            <h2 className="results-title" style={{ letterSpacing: "-0.03em" }}>
              Brand Setup
            </h2>
            <p className="results-meta">
              Add the company details the engine should write from.
            </p>
          </div>
          <button
            onClick={onClose}
            className="track-play-btn"
            style={{ background: "var(--bg-input)", border: "1px solid var(--border)" }}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1.2fr) minmax(280px, 0.8fr)",
            gap: "24px",
            alignItems: "start",
          }}
        >
          <div style={{ display: "grid", gap: "16px" }}>
            <div className="input-group">
              <label className="input-label">Company / Brand Name</label>
              <input
                className="input-field"
                style={fieldStyle}
                value={localProfile.companyName}
                onChange={(event) => setLocalProfile((current) => ({ ...current, companyName: event.target.value }))}
                placeholder="Acme Studio"
              />
            </div>

            <div className="input-group">
              <label className="input-label">Website</label>
              <input
                className="input-field"
                style={fieldStyle}
                value={localProfile.website}
                onChange={(event) => setLocalProfile((current) => ({ ...current, website: event.target.value }))}
                placeholder="https://acme.com"
              />
            </div>

            <div className="input-group">
              <label className="input-label">Logo URL (optional)</label>
              <input
                className="input-field"
                style={fieldStyle}
                value={(localProfile as any).logoUrl || ""}
                onChange={(event) => setLocalProfile((current) => ({ ...current, logoUrl: event.target.value } as BrandProfile))}
                placeholder="https://acme.com/logo.png"
              />
            </div>

            <div className="input-group">
              <label className="input-label">About</label>
              <textarea
                className="caption-textarea"
                rows={4}
                value={localProfile.about}
                onChange={(event) => setLocalProfile((current) => ({ ...current, about: event.target.value }))}
                placeholder="What the company does, who it serves, and what makes it different."
              />
            </div>

            <div className="input-group">
              <label className="input-label">Audience</label>
              <input
                className="input-field"
                style={fieldStyle}
                value={localProfile.audience}
                onChange={(event) => setLocalProfile((current) => ({ ...current, audience: event.target.value }))}
                placeholder="Founders, small teams, consumers, operators..."
              />
            </div>

            <div className="input-group">
              <label className="input-label">Tone</label>
              <input
                className="input-field"
                style={fieldStyle}
                value={localProfile.tone}
                onChange={(event) => setLocalProfile((current) => ({ ...current, tone: event.target.value }))}
                placeholder="Premium, direct, calm, sharp..."
              />
            </div>

            <div className="input-group">
              <label className="input-label">Primary Offer</label>
              <input
                className="input-field"
                style={fieldStyle}
                value={localProfile.primaryOffer}
                onChange={(event) => setLocalProfile((current) => ({ ...current, primaryOffer: event.target.value }))}
                placeholder="Free trial, demo, product launch, consultation..."
              />
            </div>

            <div className="input-group">
              <label className="input-label">Content Keywords</label>
              <textarea
                className="caption-textarea"
                rows={4}
                value={localProfile.keywords}
                onChange={(event) => setLocalProfile((current) => ({ ...current, keywords: event.target.value }))}
                placeholder="pricing, onboarding, automation, design system"
              />
            </div>

            <div className="input-group">
              <label className="input-label">CTA Text</label>
              <input
                className="input-field"
                style={fieldStyle}
                value={localProfile.ctaText}
                onChange={(event) => setLocalProfile((current) => ({ ...current, ctaText: event.target.value }))}
                placeholder="Book a demo"
              />
            </div>

            <div className="input-group">
              <label className="input-label">Accent Color</label>
              <input
                className="input-field"
                style={{ ...fieldStyle, padding: "10px 12px", height: "48px" }}
                value={localProfile.accentColor}
                onChange={(event) => setLocalProfile((current) => ({ ...current, accentColor: event.target.value }))}
                placeholder="#0A84FF"
              />
            </div>
          </div>

          <aside
            style={{
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "16px",
              padding: "20px",
              background: "linear-gradient(180deg, rgba(20, 24, 34, 0.95) 0%, rgba(13, 15, 22, 0.95) 100%)",
              position: "sticky",
              top: "16px",
            }}
          >
            <div style={{ display: "grid", gap: "16px" }}>
              <div>
                <p style={{ fontSize: "12px", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "1px" }}>
                  Preview
                </p>
                <h3 style={{ marginTop: "6px", fontSize: "26px", lineHeight: 1.1, letterSpacing: "-0.03em" }}>
                  {displayName}
                </h3>
                <div style={{ marginTop: "8px", display: "flex", alignItems: "center", gap: "10px" }}>
                  {localProfile.logoUrl ? (
                    <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: "#fff", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <img
                        src={localProfile.logoUrl}
                        alt={`${displayName} logo`}
                        style={{ width: "100%", height: "100%", objectFit: "contain", padding: "4px" }}
                      />
                    </div>
                  ) : null}
                  <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "14px", lineHeight: 1.5 }}>
                    {localProfile.website || "Website is required to unlock the default brand voice."}
                  </p>
                </div>
              </div>

              <div style={{ display: "grid", gap: "10px" }}>
                <div style={{ padding: "12px 14px", borderRadius: "12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <p style={{ fontSize: "11px", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "1px" }}>CTA</p>
                  <p style={{ marginTop: "6px", color: "white", fontWeight: 600 }}>{brandCta.heading}</p>
                  <p style={{ marginTop: "4px", color: "var(--text-secondary)", fontSize: "13px" }}>{brandCta.subtext}</p>
                </div>

                <div style={{ padding: "12px 14px", borderRadius: "12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <p style={{ fontSize: "11px", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "1px" }}>Voice</p>
                  <p style={{ marginTop: "6px", color: "white", fontWeight: 600 }}>{localProfile.tone || "Direct and premium"}</p>
                </div>

                <div style={{ padding: "12px 14px", borderRadius: "12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <p style={{ fontSize: "11px", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "1px" }}>Brand Context</p>
                  <p style={{ marginTop: "6px", color: "var(--text-secondary)", fontSize: "13px", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                    {promptContext || "Fill in the fields to generate a prompt-ready brand brief."}
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", marginTop: "24px", flexWrap: "wrap" }}>
          <div>
            <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: 0 }}>
              The engine will use this profile for prompts, captions, filenames, and review messages.
            </p>
            <p style={{ color: "var(--text-secondary)", fontSize: "12px", marginTop: "6px" }}>
              Tip: edits made through the onboarding chat are considered authoritative. Use "Edit via Chat" for guided updates.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button
              onClick={() => {
                onSave(normalizeBrandProfile(localProfile));
                onClose();
              }}
              className="btn-generate"
              style={{ minWidth: "200px" }}
            >
              Save Brand Profile
            </button>
            <EditViaChatButton />
          </div>
        </div>
      </div>
    </div>
  );
}

function EditViaChatButton() {
  const router = useRouter();
  return (
    <button
      onClick={() => router.push('/onboard')}
      className="btn-ghost"
      style={{ minWidth: 140, padding: '10px 12px', border: '1px solid rgba(255,255,255,0.06)' }}
    >
      Edit via Chat
    </button>
  );
}
