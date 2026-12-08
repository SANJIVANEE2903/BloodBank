'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Mic, Send, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';

interface ExtractedIntent {
  language: 'en' | 'hi' | 'mr';
  blood_group: string | null;
  component_code: string | null;
  units_needed: number | null;
  urgency: string;
  hospital_name: string | null;
  district: string | null;
  missing_fields: string[];
  is_ready_for_sos: boolean;
  safety_disclaimer: string;
}

export function AiEmergencyDrawer() {
  const router = useRouter();
  const { assistantOpen, setAssistantOpen, session, pushToast } = useLifeLink();
  const [language, setLanguage] = useState<'en' | 'hi' | 'mr'>('en');
  const [input, setInput] = useState('');
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    {
      role: 'assistant',
      text: 'Hello! Describe the blood emergency in English, Hindi, or Marathi (e.g., "Need 2 units O- PRBC urgently at City General Pune").',
    },
  ]);
  const [extracted, setExtracted] = useState<ExtractedIntent | null>(null);
  const [loading, setLoading] = useState(false);

  const sendMessage = async (textToSend?: string) => {
    const msg = (textToSend ?? input).trim();
    if (!msg || loading) return;
    setMessages((prev) => [...prev, { role: 'user', text: msg }]);
    setInput('');
    setLoading(true);

    try {
      const data = await apiFetch<{
        session_id: string;
        reply: string;
        extracted: ExtractedIntent;
      }>(
        '/assistant/chat',
        {
          method: 'POST',
          body: JSON.stringify({ message: msg, language, session_id: sessionId }),
        },
        session
      );
      setSessionId(data.session_id);
      setExtracted(data.extracted);
      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch {
      // Deterministic client-side fallback if backend is offline
      const bgMatch = msg.match(/\b(AB\+|AB-|A\+|A-|B\+|B-|O\+|O-)\b/i);
      const unitMatch = msg.match(/\b(\d{1,2})\s*(?:unit|units|bag|युनिट|यूनिट)/i);
      const fallback: ExtractedIntent = {
        language,
        blood_group: bgMatch ? bgMatch[1].toUpperCase() : null,
        component_code: /platelet|प्लेटलेट/i.test(msg)
          ? 'PLATELETS'
          : /plasma|ffp/i.test(msg)
            ? 'FFP'
            : 'PRBC',
        units_needed: unitMatch ? Number(unitMatch[1]) : null,
        urgency: 'Critical',
        hospital_name: /hospital|रुग्णालय|अस्पताल/i.test(msg) ? 'Hospital mentioned' : null,
        district: 'Pune',
        missing_fields: [],
        is_ready_for_sos: Boolean(bgMatch && unitMatch),
        safety_disclaimer:
          'Coordination assistant only — does not diagnose, guarantee stock, or make clinical transfusion decisions.',
      };
      setExtracted(fallback);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Rule-based fallback captured: Group ${fallback.blood_group || '?'}, ${fallback.component_code}, Units ${fallback.units_needed || '?'}. Use the SOS form to broadcast.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const startVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      pushToast({
        type: 'info',
        title: 'Voice Input Unsupported',
        description: 'Browser Web Speech API is unavailable here. Please type your request.',
      });
      return;
    }
    const rec = new SpeechRec();
    rec.lang = language === 'hi' ? 'hi-IN' : language === 'mr' ? 'mr-IN' : 'en-IN';
    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) {
        setInput(transcript);
        void sendMessage(transcript);
      }
    };
    rec.start();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setAssistantOpen(true)}
        className="fixed right-5 bottom-5 z-40 inline-flex items-center gap-2 rounded-full border border-cyan-400/40 bg-slate-900/95 px-4 py-3 text-xs font-bold text-cyan-300 shadow-lg shadow-cyan-500/20 backdrop-blur-md transition hover:scale-105 hover:border-cyan-300"
      >
        <Bot className="h-4 w-4 text-cyan-400" />
        <span>AI Emergency Assistant</span>
      </button>

      {assistantOpen && (
        <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-cyan-500/25 bg-slate-950/95 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">LifeLink AI Assistant</h2>
                <p className="text-[11px] text-slate-400">English • हिन्दी • मराठी</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'en' | 'hi' | 'mr')}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-cyan-300"
              >
                <option value="en">EN</option>
                <option value="hi">HI</option>
                <option value="mr">MR</option>
              </select>
              <button
                type="button"
                onClick={() => setAssistantOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-[11px] text-amber-200">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              Non-clinical coordination tool. Does not diagnose, guarantee blood availability, or make transfusion decisions.
            </span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-auto bg-cyan-500/20 text-cyan-100 border border-cyan-500/30'
                    : 'bg-slate-900 text-slate-200 border border-slate-800'
                }`}
              >
                {m.text}
              </div>
            ))}

            {extracted && (
              <div className="rounded-xl border border-cyan-500/30 bg-slate-900/90 p-3 text-xs">
                <p className="font-bold text-cyan-300">Structured Extraction</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[11px] text-slate-300">
                  <span>Group: <strong>{extracted.blood_group || 'Missing'}</strong></span>
                  <span>Component: <strong>{extracted.component_code || 'Missing'}</strong></span>
                  <span>Units: <strong>{extracted.units_needed || 'Missing'}</strong></span>
                  <span>Urgency: <strong>{extracted.urgency}</strong></span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const params = new URLSearchParams();
                    if (extracted.blood_group) params.set('bg', extracted.blood_group);
                    if (extracted.component_code) params.set('comp', extracted.component_code);
                    if (extracted.units_needed) params.set('units', String(extracted.units_needed));
                    if (extracted.hospital_name) params.set('hospital', extracted.hospital_name);
                    setAssistantOpen(false);
                    router.push(`/emergency/sos?${params.toString()}`);
                  }}
                  className="mt-2.5 w-full rounded-lg bg-red-600 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  Open Pre-Filled Emergency SOS
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2 border-t border-slate-800 p-3"
          >
            <button
              type="button"
              onClick={startVoiceInput}
              title="Voice Input"
              className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-cyan-400 hover:text-cyan-300"
            >
              <Mic className="h-4 w-4" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe emergency (EN / HI / MR)..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-cyan-500 p-2 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
