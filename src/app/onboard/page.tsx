'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { BusinessProfile, DEFAULT_BUSINESS_PROFILE, normalizeBusinessProfile } from '@/lib/business-profile';
import { BRAND_PROFILE_STORAGE_KEY, normalizeBrandProfile } from '@/lib/brand-profile';

interface KnowledgeBaseDraft {
  articleUrls: string;
  extraNotes: string;
}

interface ChatMessage {
  id: string;
  type: 'bot' | 'user';
  text: string;
  loading?: boolean;
}

export default function OnboardingPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [profile, setProfile] = useState<BusinessProfile>(DEFAULT_BUSINESS_PROFILE);
  const [userInput, setUserInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const conversationRef = useRef<string>('');
  const profileDataRef = useRef<Partial<BusinessProfile>>({});
  const messageCountRef = useRef<number>(0);
  const startedRef = useRef<boolean>(false);

  // Minimal 5-question onboarding flow - rest editable in brand profile
  const ONBOARDING_FLOW: Array<{ key: keyof BusinessProfile; question: string }> = [
    { key: 'companyName', question: "What's your company or brand called?" },
    { key: 'website', question: "What's your website (include https://)?" },
    { key: 'audience', question: "Who is your primary audience?" },
    { key: 'primaryOffer', question: "What's your primary offer or service?" },
    { key: 'keywords', question: "List a few content keywords (comma-separated)." },
  ];

  function getNextFlowQuestion(collected: Partial<BusinessProfile>) {
    for (const item of ONBOARDING_FLOW) {
      const v = item.key === 'logoUrl'
        ? brandAssetRef.current.logoUrl
        : (collected as any)[item.key];
      if (!v || (typeof v === 'string' && v.trim() === '')) {
        return item;
      }
    }
    return null;
  }

  const persistProfileDraft = (collected: Partial<BusinessProfile>) => {
    try {
      const currentUser = JSON.parse(localStorage.getItem('conecticus_current_user') || '{}');
      const resolvedUserId = profile.userId || currentUser.id || 'dev_user';

      const draftBusiness = normalizeBusinessProfile({
        ...DEFAULT_BUSINESS_PROFILE,
        userId: resolvedUserId,
        ...collected,
      });

      const draftBrand = normalizeBrandProfile({
        companyName: draftBusiness.companyName,
        website: draftBusiness.website,
        logoUrl: brandAssetRef.current.logoUrl,
        about: draftBusiness.about,
        audience: draftBusiness.audience,
        tone: draftBusiness.tone,
        keywords: draftBusiness.keywords,
        primaryOffer: draftBusiness.primaryOffer,
        ctaText: draftBusiness.ctaText,
        accentColor: (collected as any).accentColor,
      });

      localStorage.setItem(`conecticus_profiles_${resolvedUserId}`, JSON.stringify(draftBusiness));
      localStorage.setItem('conecticus_current_profile', JSON.stringify(draftBusiness));
      localStorage.setItem(BRAND_PROFILE_STORAGE_KEY, JSON.stringify(draftBrand));
    } catch (err) {
      console.warn('Failed to persist onboarding draft', err);
    }
  };

  // Check auth and start chat
  useEffect(() => {
    const authToken = localStorage.getItem('conecticus_auth_token');
    if (!authToken) {
      router.push('/auth');
      return;
    }

    const currentUser = JSON.parse(localStorage.getItem('conecticus_current_user') || '{}');
    setProfile(prev => ({ ...prev, userId: currentUser.id }));

    // Start conversation (guarded so React Strict Mode/dev double-mounts don't duplicate)
    if (!startedRef.current) {
      startedRef.current = true;
      const firstQuestion = getNextFlowQuestion({});
      if (firstQuestion) {
        addBotMessage(firstQuestion.question);
      }
    }
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const addMessage = (type: 'bot' | 'user', text: string) => {
    const message: ChatMessage = {
      id: `msg_${messageCountRef.current++}`,
      type,
      text,
    };
    setMessages(prev => [...prev, message]);
    if (type === 'user') {
      conversationRef.current += `User: ${text}\n`;
    }
  };

  const addBotMessage = (text: string) => {
    addMessage('bot', text);
    conversationRef.current += `Bot: ${text}\n`;
  };

  const handleSendMessage = async () => {
    if (!userInput.trim()) return;

    const userMessage = userInput;
    setUserInput('');
    addMessage('user', userMessage);
    setLoading(true);

    try {
      // If we're currently on a known local flow item, map the user's reply directly
      const currentFlow = getNextFlowQuestion(profileDataRef.current);
      if (currentFlow) {
        // Store the user's raw answer into the matching field (local authoritative)
        (profileDataRef.current as any)[currentFlow.key] = userMessage;
        persistProfileDraft(profileDataRef.current);
      }

      // Call API to get next question and extract data (AI is advisory; local flow is authoritative)
      const response = await fetch('/api/onboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userMessage,
          conversation: conversationRef.current,
          collectedData: profileDataRef.current,
        }),
      });

      if (!response.ok) {
        // fall back to local flow when API fails
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();

      // Update collected data
      if (data.extractedData) {
        profileDataRef.current = { ...profileDataRef.current, ...data.extractedData };
        persistProfileDraft(profileDataRef.current);
      }

      // Prefer local flow question if any remain, otherwise use AI-provided next question
      const nextFlow = getNextFlowQuestion(profileDataRef.current);
      let nextQuestion = nextFlow ? nextFlow.question : data.nextQuestion;

      if (nextQuestion) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        addBotMessage(nextQuestion);
      }

      // If AI says complete or local flow finished, complete onboarding
      const completeFlag = Boolean(data.isComplete) || getNextFlowQuestion(profileDataRef.current) === null;
      if (completeFlag) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        completeOnboarding();
      }
    } catch (error) {
      console.error('Error in onboarding:', error);
      // On error, continue with local flow questions so onboarding is deterministic
      const next = getNextFlowQuestion(profileDataRef.current);
      if (next) {
        addBotMessage(next.question);
      } else {
        addBotMessage('Thanks — I have everything I need. Finishing setup now.');
        setTimeout(() => completeOnboarding(), 800);
      }
    } finally {
      setLoading(false);
      // Auto-focus the input after sending
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const completeOnboarding = () => {
    const currentUser = JSON.parse(localStorage.getItem('conecticus_current_user') || '{}');
    const resolvedUserId = profile.userId || currentUser.id || 'dev_user';

    // Build final profile from collected data
    const finalProfile = normalizeBusinessProfile({
      ...DEFAULT_BUSINESS_PROFILE,
      userId: resolvedUserId,
      ctaText: (profileDataRef.current.primaryOffer || DEFAULT_BUSINESS_PROFILE.ctaText),
      ...profileDataRef.current,
    });

    setProfile(finalProfile);

    const brandProfileForDashboard = normalizeBrandProfile({
      companyName: finalProfile.companyName,
      website: finalProfile.website,
      about: finalProfile.about,
      audience: finalProfile.audience,
      tone: finalProfile.tone,
      keywords: finalProfile.keywords,
      primaryOffer: finalProfile.primaryOffer,
      ctaText: finalProfile.ctaText,
    });

    // Save to localStorage
    localStorage.setItem(`conecticus_profiles_${resolvedUserId}`, JSON.stringify(finalProfile));
    localStorage.setItem('conecticus_current_profile', JSON.stringify(finalProfile));
    localStorage.setItem(BRAND_PROFILE_STORAGE_KEY, JSON.stringify(brandProfileForDashboard));

    void fetch('/api/knowledge-base/enrich', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        website: finalProfile.website,
        articleUrls: '',
        extraNotes: '',
      }),
    }).catch((err) => {
      console.warn('Knowledge base enrichment failed', err);
    });

    // Redirect after delay
    setTimeout(() => {
      router.push('/dashboard');
    }, 1500);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) {
      handleSendMessage();
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #050505 0%, #0a0a0f 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '600px',
        background: '#111111',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '16px',
        display: 'flex',
        flexDirection: 'column',
        height: '90vh',
        maxHeight: '700px',
      }}>
        {/* Header */}
        <div style={{
          padding: '24px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        }}>
          <h1 style={{
            fontSize: '20px',
            fontWeight: '700',
            color: '#ebebeb',
            margin: '0 0 4px 0',
          }}>
            Welcome to Revunk
          </h1>
          <p style={{
            fontSize: '13px',
            color: '#888888',
            margin: 0,
          }}>
            Let's set up your brand in 2 minutes
          </p>
        </div>

        {/* Messages */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}>
          {messages.map((msg) => (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                justifyContent: msg.type === 'user' ? 'flex-end' : 'flex-start',
              }}
            >
              <div
                style={{
                  maxWidth: '80%',
                  padding: '12px 16px',
                  borderRadius: '12px',
                  background: msg.type === 'user' ? '#FF6B50' : 'rgba(255, 255, 255, 0.08)',
                  color: msg.type === 'user' ? '#000' : '#ebebeb',
                  fontSize: '14px',
                  lineHeight: '1.5',
                  wordWrap: 'break-word',
                }}
              >
                {msg.text}
              </div>
            </div>
          ))}

          {loading && (
            <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: '12px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  display: 'flex',
                  gap: '4px',
                  alignItems: 'center',
                }}
              >
                <div style={{
                  width: '6px',
                  height: '6px',
                  background: '#FF6B50',
                  borderRadius: '50%',
                  animation: 'pulse 1.5s ease-in-out infinite',
                }} />
                <div style={{
                  width: '6px',
                  height: '6px',
                  background: '#FF6B50',
                  borderRadius: '50%',
                  animation: 'pulse 1.5s ease-in-out infinite',
                  animationDelay: '0.2s',
                }} />
                <div style={{
                  width: '6px',
                  height: '6px',
                  background: '#FF6B50',
                  borderRadius: '50%',
                  animation: 'pulse 1.5s ease-in-out infinite',
                  animationDelay: '0.4s',
                }} />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div style={{
          padding: '16px 24px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          gap: '8px',
        }}>
          <input
            ref={inputRef}
            type="text"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Type your answer..."
            disabled={loading}
            style={{
              flex: 1,
              background: '#0a0a0c',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
              padding: '12px 16px',
              color: '#ebebeb',
              fontSize: '14px',
              fontFamily: 'inherit',
              transition: 'all 150ms ease-out',
              outline: 'none',
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = 'rgba(255, 107, 80, 0.5)';
              e.currentTarget.style.background = 'rgba(255, 107, 80, 0.02)';
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
              e.currentTarget.style.background = '#0a0a0c';
            }}
          />
          <button
            onClick={handleSendMessage}
            disabled={loading || !userInput.trim()}
            style={{
              background: '#FF6B50',
              color: '#000',
              border: 'none',
              borderRadius: '8px',
              padding: '12px 20px',
              cursor: loading || !userInput.trim() ? 'not-allowed' : 'pointer',
              fontWeight: '600',
              fontSize: '14px',
              transition: 'all 150ms ease-out',
              opacity: loading || !userInput.trim() ? 0.5 : 1,
            }}
            onMouseEnter={(e) => {
              if (!loading && userInput.trim()) {
                e.currentTarget.style.background = '#E55A40';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#FF6B50';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            Send
          </button>
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}

