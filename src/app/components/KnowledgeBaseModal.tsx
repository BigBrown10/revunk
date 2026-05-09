"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  buildKnowledgeBasePromptContext,
  KnowledgeBaseAttachment,
  KnowledgeBaseDraft,
  normalizeKnowledgeBaseDraft,
} from "@/lib/knowledge-base";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  draft: KnowledgeBaseDraft;
  onSave: (draft: KnowledgeBaseDraft) => void;
  onSync: (draft: KnowledgeBaseDraft) => Promise<void> | void;
}

const fieldStyle = {
  width: "100%",
} as const;

function formatBytes(size: number): string {
  if (!size) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(size) / Math.log(1024)), units.length - 1);
  const value = size / 1024 ** index;
  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

async function buildAttachment(file: File): Promise<KnowledgeBaseAttachment> {
  const textLike = /\.(txt|md|csv|json|html?|xml)$/i.test(file.name) || /text|markdown/i.test(file.type);
  let preview = "";

  if (textLike) {
    try {
      preview = (await file.text()).slice(0, 1200).trim();
    } catch {
      preview = "";
    }
  }

  return {
    name: file.name,
    type: file.type || "unknown",
    size: file.size,
    preview: preview || undefined,
  };
}

export default function KnowledgeBaseModal({ isOpen, onClose, draft, onSave, onSync }: Props) {
  const [localDraft, setLocalDraft] = useState<KnowledgeBaseDraft>(draft);
  const [syncing, setSyncing] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLocalDraft(normalizeKnowledgeBaseDraft(draft));
    }
  }, [isOpen, draft]);

  const promptContext = useMemo(() => buildKnowledgeBasePromptContext(localDraft), [localDraft]);

  if (!isOpen) return null;

  const handleFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    try {
      const attachments = await Promise.all(files.map((file) => buildAttachment(file)));
      setLocalDraft((current) => ({
        ...current,
        attachments: [...current.attachments, ...attachments],
      }));
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const removeAttachment = (index: number) => {
    setLocalDraft((current) => ({
      ...current,
      attachments: current.attachments.filter((_, attachmentIndex) => attachmentIndex !== index),
    }));
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSync(normalizeKnowledgeBaseDraft(localDraft));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(event) => event.stopPropagation()}
        style={{
          maxWidth: "1180px",
          width: "calc(100% - 32px)",
          background: "linear-gradient(180deg, rgba(16, 18, 26, 0.98) 0%, rgba(10, 12, 18, 0.98) 100%)",
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 32px 80px rgba(0,0,0,0.45)",
        }}
      >
        <div className="results-header" style={{ marginBottom: "28px" }}>
          <div>
            <h2 className="results-title" style={{ letterSpacing: "-0.03em" }}>
              Knowledge Base
            </h2>
            <p className="results-meta">
              Add websites, docs, PDFs, notes, and file uploads. The generator will use this as source material.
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
            gridTemplateColumns: "minmax(0, 1.15fr) minmax(280px, 0.85fr)",
            gap: "24px",
            alignItems: "start",
          }}
        >
          <div style={{ display: "grid", gap: "16px" }}>
            <div className="input-group">
              <label className="input-label">Primary Website</label>
              <input
                className="input-field"
                style={fieldStyle}
                value={localDraft.website}
                onChange={(event) => setLocalDraft((current) => ({ ...current, website: event.target.value }))}
                placeholder="https://acme.com"
              />
            </div>

            <div className="input-group">
              <label className="input-label">Docs / Article / PDF URLs</label>
              <textarea
                className="caption-textarea"
                rows={5}
                value={localDraft.articleUrls}
                onChange={(event) => setLocalDraft((current) => ({ ...current, articleUrls: event.target.value }))}
                placeholder="Paste one URL per line or separate with commas."
              />
            </div>

            <div className="input-group">
              <label className="input-label">Notes, excerpts, or brand context</label>
              <textarea
                className="caption-textarea"
                rows={6}
                value={localDraft.extraNotes}
                onChange={(event) => setLocalDraft((current) => ({ ...current, extraNotes: event.target.value }))}
                placeholder="Paste internal notes, call notes, PDF excerpts, or copied text from documents."
              />
            </div>

            <div className="input-group">
              <label className="input-label">Upload files</label>
              <input
                className="input-field"
                style={{ ...fieldStyle, paddingTop: "12px", paddingBottom: "12px" }}
                type="file"
                multiple
                accept=".txt,.md,.csv,.json,.html,.htm,.pdf,.docx"
                onChange={handleFiles}
              />
              <p style={{ color: "var(--text-secondary)", fontSize: "12px", margin: 0 }}>
                Uploads are stored locally and converted into prompt context. Plain text files include a text preview.
              </p>
            </div>

            <div style={{ display: "grid", gap: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <p className="input-label" style={{ margin: 0 }}>Attached Files</p>
                <span style={{ color: "var(--text-secondary)", fontSize: "12px" }}>{localDraft.attachments.length} items</span>
              </div>

              {localDraft.attachments.length === 0 ? (
                <div style={{ padding: "14px", borderRadius: "12px", border: "1px dashed rgba(255,255,255,0.12)", color: "var(--text-secondary)", fontSize: "13px" }}>
                  No uploads yet.
                </div>
              ) : (
                <div style={{ display: "grid", gap: "10px" }}>
                  {localDraft.attachments.map((attachment, index) => (
                    <div
                      key={`${attachment.name}-${index}`}
                      style={{
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderRadius: "12px",
                        padding: "12px 14px",
                        background: "rgba(255,255,255,0.04)",
                        display: "grid",
                        gap: "8px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "center" }}>
                        <div>
                          <p style={{ margin: 0, fontWeight: 700, color: "white" }}>{attachment.name}</p>
                          <p style={{ margin: "3px 0 0", color: "var(--text-secondary)", fontSize: "12px" }}>
                            {attachment.type || "unknown"} · {formatBytes(attachment.size)}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="track-play-btn"
                          style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                          onClick={() => removeAttachment(index)}
                        >
                          Remove
                        </button>
                      </div>
                      {attachment.preview ? (
                        <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "12px", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                          {attachment.preview}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}

              {uploading ? (
                <p style={{ margin: 0, color: "var(--accent)", fontSize: "12px" }}>Reading uploads...</p>
              ) : null}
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
                  Prompt Context
                </p>
                <p style={{ marginTop: "6px", color: "white", fontSize: "18px", fontWeight: 700 }}>
                  What the agents will read
                </p>
              </div>

              <div style={{ padding: "14px", borderRadius: "12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
                <p style={{ margin: 0, fontSize: "11px", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "1px" }}>Summary</p>
                <p style={{ marginTop: "6px", color: "white", fontWeight: 700 }}>{localDraft.website || "No website set yet"}</p>
                <p style={{ marginTop: "4px", color: "var(--text-secondary)", fontSize: "13px" }}>
                  {localDraft.attachments.length} file(s), {localDraft.articleUrls.trim() ? "URLs included" : "no URLs yet"}
                </p>
              </div>

              <div style={{ padding: "14px", borderRadius: "12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
                <p style={{ margin: 0, fontSize: "11px", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "1px" }}>Context preview</p>
                <p style={{ marginTop: "8px", color: "var(--text-secondary)", fontSize: "13px", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
                  {promptContext || "Add sources, files, or notes to build the content context."}
                </p>
              </div>
            </div>
          </aside>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", marginTop: "24px", flexWrap: "wrap" }}>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: 0, maxWidth: "720px" }}>
            This knowledge base is passed into generation and autopilot so hooks, captions, and slides stay anchored to the sources you add here.
          </p>
          <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
            <button
              onClick={() => {
                onSave(normalizeKnowledgeBaseDraft(localDraft));
                onClose();
              }}
              className="btn-generate"
              style={{ padding: "10px 18px" }}
            >
              Save Knowledge Base
            </button>
            <button
              onClick={handleSync}
              className="btn-refresh"
              style={{ padding: "10px 18px" }}
              disabled={syncing || !localDraft.website.trim()}
            >
              {syncing ? "Syncing..." : "Sync Sources"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}