// Business profile type matching the onboarding data
export interface BusinessProfile {
  id: string;
  userId: string;
  companyName: string;
  website: string;
  logoUrl?: string;
  audience: string;
  tone: string;
  primaryOffer: string;
  keywords: string;
  about: string;
  ctaText: string;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  email: string;
  createdAt: string;
  businessProfiles: BusinessProfile[];
}

export const DEFAULT_BUSINESS_PROFILE: BusinessProfile = {
  id: '',
  userId: '',
  companyName: '',
  website: '',
  audience: '',
  tone: 'Direct and premium',
  primaryOffer: '',
  keywords: '',
  about: '',
  ctaText: 'Learn more',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export function normalizeBusinessProfile(data: Partial<BusinessProfile> | null | undefined): BusinessProfile {
  if (!data) return DEFAULT_BUSINESS_PROFILE;
  return {
    id: data.id || '',
    userId: data.userId || '',
    companyName: data.companyName || '',
    website: data.website || '',
    logoUrl: data.logoUrl || '',
    audience: data.audience || '',
    tone: data.tone || 'Direct and premium',
    primaryOffer: data.primaryOffer || '',
    keywords: data.keywords || '',
    about: data.about || '',
    ctaText: data.ctaText || 'Learn more',
    createdAt: data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt || new Date().toISOString(),
  };
}
