'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BusinessProfile, normalizeBusinessProfile } from '@/lib/business-profile';
import { BRAND_PROFILE_STORAGE_KEY, normalizeBrandProfile } from '@/lib/brand-profile';
import {
  DEFAULT_KNOWLEDGE_BASE,
  KNOWLEDGE_BASE_STORAGE_KEY,
  KnowledgeBaseDraft,
  normalizeKnowledgeBaseDraft,
} from '@/lib/knowledge-base';
import Link from 'next/link';
import BrandProfileModal from '@/app/components/BrandProfileModal';
import KnowledgeBaseModal from '@/app/components/KnowledgeBaseModal';

function loadKnowledgeBaseDraftFromStorage(): KnowledgeBaseDraft {
  if (typeof window === 'undefined') {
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

function SidebarIcon({ kind }: { kind: 'generate' | 'profile' | 'knowledge' | 'collapse-left' | 'collapse-right' }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  if (kind === 'generate') {
    return (
      <svg {...common}>
        <path d="M12 3v6" />
        <path d="M12 15v6" />
        <path d="M4.5 6.5l4.2 4.2" />
        <path d="M15.3 13.3l4.2 4.2" />
        <path d="M3 12h6" />
        <path d="M15 12h6" />
      </svg>
    );
  }

  if (kind === 'profile') {
    return (
      <svg {...common}>
        <path d="M20 21a8 8 0 1 0-16 0" />
        <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
      </svg>
    );
  }

  if (kind === 'knowledge') {
    return (
      <svg {...common}>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16.5A1.5 1.5 0 0 1 18.5 21H6.5A2.5 2.5 0 0 1 4 18.5z" />
        <path d="M7 7h8" />
        <path d="M7 11h8" />
        <path d="M7 15h5" />
      </svg>
    );
  }

  if (kind === 'collapse-left') {
    return (
      <svg {...common}>
        <path d="M15 18l-6-6 6-6" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [user, setUser] = useState<any>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [knowledgeModalOpen, setKnowledgeModalOpen] = useState(false);
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBaseDraft>(() => loadKnowledgeBaseDraftFromStorage());
  const router = useRouter();

  useEffect(() => {
    const authToken = localStorage.getItem('conecticus_auth_token');
    if (!authToken) {
      router.push('/auth');
      return;
    }

    const currentUser = JSON.parse(localStorage.getItem('conecticus_current_user') || '{}');
    const brandProfileRaw = localStorage.getItem(BRAND_PROFILE_STORAGE_KEY);
    const currentProfileRaw = localStorage.getItem('conecticus_current_profile');

    let currentProfile: any = {};
    if (brandProfileRaw) {
      const brand = JSON.parse(brandProfileRaw);
      currentProfile = {
        companyName: brand.companyName,
        website: brand.website,
        logoUrl: brand.logoUrl,
        about: brand.about,
        audience: brand.audience,
        tone: brand.tone,
        primaryOffer: brand.primaryOffer,
        keywords: brand.keywords,
        ctaText: brand.ctaText,
      };
      localStorage.setItem('conecticus_current_profile', JSON.stringify(currentProfile));
    } else if (currentProfileRaw) {
      currentProfile = JSON.parse(currentProfileRaw);
    }
    
    setUser(currentUser);
    setProfile(normalizeBusinessProfile(currentProfile));
  }, [router]);

  useEffect(() => {
    try {
      localStorage.setItem(KNOWLEDGE_BASE_STORAGE_KEY, JSON.stringify(knowledgeBase));
    } catch {
      // ignore write failures
    }
  }, [knowledgeBase]);

  const handleLogout = () => {
    localStorage.removeItem('conecticus_auth_token');
    localStorage.removeItem('conecticus_current_user');
    localStorage.removeItem('conecticus_current_profile');
    router.push('/');
  };

  if (!user) return null;

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(180deg, #050505 0%, #0a0a0f 100%)',
      display: 'flex',
    }}>
      {/* Sidebar */}
      <div style={{
        width: sidebarCollapsed ? '104px' : '292px',
        background: 'rgba(10, 10, 15, 0.92)',
        backdropFilter: 'blur(18px)',
        borderRight: '1px solid rgba(255, 255, 255, 0.08)',
        display: 'flex',
        flexDirection: 'column',
        padding: '20px',
        position: 'fixed',
        height: '100vh',
        overflow: 'auto',
        transition: 'width 180ms ease, padding 180ms ease',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: sidebarCollapsed ? 'center' : 'space-between', marginBottom: '24px' }}>
          <Link href="/" style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '52px',
            height: '52px',
            background: 'white',
            borderRadius: '16px',
            color: 'black',
            fontWeight: '800',
            fontSize: '18px',
            textDecoration: 'none',
            transition: 'transform 150ms ease-out',
            overflow: 'hidden',
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
          }}
          onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.04)'}
          onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
          >
            <img src="/revunk.png" alt="Revunk" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '6px' }} />
          </Link>
          {!sidebarCollapsed ? (
            <button
              onClick={() => setSidebarCollapsed(true)}
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.08)',
                color: '#ebebeb',
                borderRadius: '999px',
                width: '34px',
                height: '34px',
                cursor: 'pointer',
              }}
              aria-label="Collapse menu"
            >
              <SidebarIcon kind="collapse-left" />
            </button>
          ) : (
            <button
              onClick={() => setSidebarCollapsed(false)}
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.08)',
                color: '#ebebeb',
                borderRadius: '999px',
                width: '34px',
                height: '34px',
                cursor: 'pointer',
              }}
              aria-label="Expand menu"
            >
              <SidebarIcon kind="collapse-right" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav style={{
          flex: 1,
          marginBottom: '24px',
        }}>
          <Link href="/dashboard" title="Generate" style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
            gap: sidebarCollapsed ? '0' : '12px',
            padding: '12px 16px',
            background: 'rgba(255,255,255,0.08)',
            color: '#f5f5f5',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '16px',
            textDecoration: 'none',
            fontWeight: '600',
            fontSize: '14px',
            marginBottom: '8px',
            transition: 'all 150ms ease-out',
          }}>
            <SidebarIcon kind="generate" />
            {!sidebarCollapsed ? <span>Generate</span> : null}
          </Link>
          <button 
            onClick={() => setBrandModalOpen(true)}
            title="Brand Profile" 
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
              gap: sidebarCollapsed ? '0' : '12px',
              padding: '12px 16px',
              color: '#a1a1aa',
              borderRadius: '16px',
              textDecoration: 'none',
              fontWeight: '500',
              fontSize: '14px',
              marginBottom: '8px',
              transition: 'all 150ms ease-out',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
              e.currentTarget.style.color = '#ebebeb';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = '#a1a1aa';
            }}
          >
            <SidebarIcon kind="profile" />
            {!sidebarCollapsed ? <span>Brand Profile</span> : null}
          </button>
          <button
            onClick={() => setKnowledgeModalOpen(true)}
            title="Knowledge Base"
            style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
            gap: sidebarCollapsed ? '0' : '12px',
            padding: '12px 16px',
            color: '#a1a1aa',
            borderRadius: '16px',
            textDecoration: 'none',
            fontWeight: '500',
            fontSize: '14px',
            transition: 'all 150ms ease-out',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
            e.currentTarget.style.color = '#ebebeb';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = '#a1a1aa';
          }}
          >
            <SidebarIcon kind="knowledge" />
            {!sidebarCollapsed ? <span>Knowledge Base</span> : null}
          </button>
        </nav>

        {/* Logout */}
        <button
          onClick={handleLogout}
          style={{
            width: '100%',
            padding: '12px 16px',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            color: '#888888',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: '500',
            fontSize: '13px',
            transition: 'all 150ms ease-out',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
            e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.2)';
            e.currentTarget.style.color = '#fca5a5';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
            e.currentTarget.style.color = '#888888';
          }}
          title="Sign Out"
        >
          ← {!sidebarCollapsed ? 'Sign Out' : ''}
        </button>
      </div>

      {/* Main Content */}
      <div style={{
        marginLeft: sidebarCollapsed ? '104px' : '292px',
        flex: 1,
        transition: 'margin-left 180ms ease',
      }}>
        {children}
      </div>

      {/* Brand Profile Modal */}
      <BrandProfileModal
        isOpen={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
        profile={profile || {} as any}
        onSave={(updatedProfile) => {
          setProfile(normalizeBusinessProfile(updatedProfile));
          localStorage.setItem(BRAND_PROFILE_STORAGE_KEY, JSON.stringify(updatedProfile));
          localStorage.setItem('conecticus_current_profile', JSON.stringify(updatedProfile));
          setBrandModalOpen(false);
        }}
      />

      <KnowledgeBaseModal
        isOpen={knowledgeModalOpen}
        onClose={() => setKnowledgeModalOpen(false)}
        draft={knowledgeBase}
        onSave={(updatedDraft) => {
          setKnowledgeBase(updatedDraft);
          setKnowledgeModalOpen(false);
        }}
        onSync={async (updatedDraft) => {
          setKnowledgeBase(updatedDraft);
          if (!updatedDraft.website.trim()) {
            return;
          }

          await fetch('/api/knowledge-base/enrich', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              website: updatedDraft.website,
              articleUrls: updatedDraft.articleUrls,
              extraNotes: updatedDraft.extraNotes,
            }),
          });
        }}
      />
    </div>
  );
}
