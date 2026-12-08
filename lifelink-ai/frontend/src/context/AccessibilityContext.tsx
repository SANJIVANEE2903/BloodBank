'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type A11yLang = 'en' | 'hi' | 'mr';

interface AccessibilityContextValue {
  lang: A11yLang;
  setLang: (lang: A11yLang) => void;
  highContrast: boolean;
  setHighContrast: (v: boolean) => void;
  lowBandwidth: boolean;
  setLowBandwidth: (v: boolean) => void;
  largeSos: boolean;
  setLargeSos: (v: boolean) => void;
  t: (key: string) => string;
}

const DICT: Record<A11yLang, Record<string, string>> = {
  en: {
    sos: 'EMERGENCY SOS',
    voice: 'Voice Nav',
    contrast: 'High Contrast',
    bandwidth: 'Low Data',
    sms: 'SMS Fallback',
    a11y: 'Accessibility',
  },
  hi: {
    sos: 'आपातकालीन रक्त SOS',
    voice: 'आवाज़ नेविगेशन',
    contrast: 'उच्च कंट्रास्ट',
    bandwidth: 'कम डेटा मोड',
    sms: 'SMS बैकअप',
    a11y: 'सुगम्यता',
  },
  mr: {
    sos: 'तातडीची रक्त SOS',
    voice: 'व्हॉइस नेव्हिगेशन',
    contrast: 'हाय कॉन्ट्रास्ट',
    bandwidth: 'कमी डेटा मोड',
    sms: 'SMS पर्याय',
    a11y: 'सुलभता',
  },
};

const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<A11yLang>('en');
  const [highContrast, setHighContrast] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [largeSos, setLargeSos] = useState(false);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.contrast = highContrast ? 'high' : 'normal';
  }, [highContrast]);

  useEffect(() => {
    document.documentElement.dataset.bandwidth = lowBandwidth ? 'low' : 'normal';
  }, [lowBandwidth]);

  const t = (key: string) => DICT[lang][key] || DICT.en[key] || key;

  return (
    <AccessibilityContext.Provider
      value={{
        lang,
        setLang,
        highContrast,
        setHighContrast,
        lowBandwidth,
        setLowBandwidth,
        largeSos,
        setLargeSos,
        t,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error('useAccessibility must be used inside AccessibilityProvider');
  return ctx;
}
