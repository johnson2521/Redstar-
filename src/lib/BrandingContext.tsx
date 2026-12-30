import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export interface SiteBranding {
  hasCustomLogo: boolean;
  logoUrl: string | null;
  announcement: string;
  updatedAt: string | null;
}

const DEFAULT_BRANDING: SiteBranding = {
  hasCustomLogo: false,
  logoUrl: null,
  announcement: '',
  updatedAt: null,
};

interface BrandingContextValue {
  branding: SiteBranding;
  setBranding: (next: SiteBranding) => void;
  refreshBranding: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextValue>({
  branding: DEFAULT_BRANDING,
  setBranding: () => {},
  refreshBranding: async () => {},
});

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<SiteBranding>(DEFAULT_BRANDING);

  const refreshBranding = useCallback(async () => {
    try {
      const resp = await fetch('/api/public/branding');
      if (!resp.ok) return;
      const data = (await resp.json()) as Partial<SiteBranding>;
      setBranding({
        hasCustomLogo: Boolean(data.hasCustomLogo && data.logoUrl),
        logoUrl: typeof data.logoUrl === 'string' ? data.logoUrl : null,
        announcement: typeof data.announcement === 'string' ? data.announcement : '',
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
      });
    } catch {
      // Keep default wordmark if offline
    }
  }, []);

  useEffect(() => {
    refreshBranding();
  }, [refreshBranding]);

  return (
    <BrandingContext.Provider value={{ branding, setBranding, refreshBranding }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}
