'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Accessibility, Contrast, MessageSquare, Mic, Siren, WifiOff, X } from 'lucide-react';
import { useAccessibility, type A11yLang } from '@/context/AccessibilityContext';
import { useLifeLink } from '@/context/LifeLinkContext';

export function AccessibilityToolbar() {
  const router = useRouter();
  const { pushToast } = useLifeLink();
  const {
    lang,
    setLang,
    highContrast,
    setHighContrast,
    lowBandwidth,
    setLowBandwidth,
    largeSos,
    setLargeSos,
    t,
  } = useAccessibility();
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);

  function startVoiceNav() {
    const win = window as unknown as {
      SpeechRecognition?: new () => { lang: string; onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void; onend: () => void; start: () => void };
      webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void; onend: () => void; start: () => void };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      pushToast({ type: 'info', title: 'Voice navigation requires a browser with Web Speech API' });
      return;
    }
    const rec = new SR();
    rec.lang = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';
    setListening(true);
    rec.onresult = (e) => {
      const cmd = (e.results[0]?.[0]?.transcript || '').toLowerCase();
      if (cmd.includes('sos') || cmd.includes('emergency') || cmd.includes('blood') || cmd.includes('रक्त')) {
        router.push('/emergency/sos');
      } else if (cmd.includes('command')) {
        router.push('/command-center');
      } else if (cmd.includes('camp')) {
        router.push('/camps');
      } else if (cmd.includes('family')) {
        router.push('/family-control-room');
      } else if (cmd.includes('impact')) {
        router.push('/impact');
      } else {
        pushToast({ type: 'info', title: `Heard: "${cmd}"`, description: 'Try saying "Emergency SOS", "Command Center", "Camps", or "Family".' });
      }
    };
    rec.onend = () => setListening(false);
    rec.start();
  }

  return (
    <>
      {/* Large SOS Quick Button when Emergency Accessibility Mode is active */}
      {largeSos && (
        <Link
          href="/emergency/sos"
          aria-label={t('sos')}
          className="fixed bottom-5 left-5 z-40 flex items-center gap-3 rounded-2xl border-2 border-white bg-[#F04452] px-6 py-4 text-base font-extrabold text-white shadow-2xl hover:bg-red-500"
        >
          <Siren className="h-7 w-7" />
          <span>{t('sos')}</span>
        </Link>
      )}

      {/* Floating Accessibility Toggle */}
      <div className="fixed bottom-5 left-5 z-40" style={{ display: largeSos ? 'none' : 'block' }}>
        <button
          type="button"
          aria-label="Open Emergency Accessibility Mode"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="focus-ring flex items-center gap-2 rounded-full border border-[#16C7E8]/40 bg-[#101B2D]/95 px-3.5 py-2.5 text-xs font-semibold text-[#16C7E8] shadow-xl backdrop-blur-md hover:bg-[#14243A]"
        >
          <Accessibility className="h-4 w-4" />
          <span className="hidden sm:inline">{t('a11y')}</span>
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Emergency Accessibility Controls"
          className="glass-panel fixed bottom-16 left-4 z-40 w-[calc(100vw-2rem)] max-w-xs rounded-2xl p-4"
        >
          <div className="flex items-center justify-between border-b border-[#16C7E8]/15 pb-2.5">
            <span className="text-xs font-bold text-[#F5F8FC]">{t('a11y')} (EN / HI / MR)</span>
            <button
              type="button"
              aria-label="Close accessibility panel"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-[#91A4BB] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#91A4BB]">Language</span>
              <div className="flex gap-1">
                {(['en', 'hi', 'mr'] as A11yLang[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold uppercase ${
                      lang === l ? 'bg-[#16C7E8] text-[#0B1220]' : 'bg-[#0B1220] text-[#91A4BB]'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLargeSos(!largeSos)}
              className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 font-semibold ${
                largeSos ? 'border-[#F04452] bg-[#F04452]/20 text-white' : 'border-[#16C7E8]/20 bg-[#0B1220]/70 text-[#91A4BB]'
              }`}
            >
              <span className="flex items-center gap-2"><Siren className="h-3.5 w-3.5 text-[#F04452]" /> {t('sos')}</span>
              <span>{largeSos ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setHighContrast(!highContrast)}
              className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 font-semibold ${
                highContrast ? 'border-[#16C7E8] bg-[#16C7E8]/20 text-white' : 'border-[#16C7E8]/20 bg-[#0B1220]/70 text-[#91A4BB]'
              }`}
            >
              <span className="flex items-center gap-2"><Contrast className="h-3.5 w-3.5 text-[#16C7E8]" /> {t('contrast')}</span>
              <span>{highContrast ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setLowBandwidth(!lowBandwidth)}
              className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 font-semibold ${
                lowBandwidth ? 'border-[#20C997] bg-[#20C997]/20 text-white' : 'border-[#16C7E8]/20 bg-[#0B1220]/70 text-[#91A4BB]'
              }`}
            >
              <span className="flex items-center gap-2"><WifiOff className="h-3.5 w-3.5 text-[#20C997]" /> {t('bandwidth')}</span>
              <span>{lowBandwidth ? 'ON' : 'OFF'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={startVoiceNav}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16C7E8]/15 px-3 py-2 font-semibold text-[#16C7E8]"
              >
                <Mic className="h-3.5 w-3.5" /> {listening ? 'Listening...' : t('voice')}
              </button>
              <a
                href="sms:+91104?body=LIFELINK%20SOS%20NEED%20BLOOD"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F04452]/40 bg-[#F04452]/15 px-3 py-2 font-semibold text-[#F04452]"
              >
                <MessageSquare className="h-3.5 w-3.5" /> {t('sms')}
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
