import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  FileText,
  BellPlus,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import type {
  ConsultationRecord,
  FamilyMember,
  Language,
  MedicineItem,
  UserProfile,
} from '../types';
import type { Translations } from '../i18n';

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
      isFinal: boolean;
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceConsultPanelProps {
  t: Translations;
  lang: Language;
  profile: UserProfile;
  activeMember: FamilyMember | null;
  consultations: ConsultationRecord[];
  selectedDoctorName: string;
  glassMode?: boolean;
  onSaveConsultation: (payload: {
    userMessage: string;
    aiReply: string;
    detectedLanguage: Language;
    possibleCondition: string;
    urgencyLevel: 'routine' | 'moderate' | 'urgent';
    suggestedMedicines: MedicineItem[];
    smartFollowUps: string[];
  }) => Promise<void>;
  onGenerateSlip: (consult: ConsultationRecord) => Promise<void>;
  onAddMedicinesToReminder: (medicines: MedicineItem[]) => Promise<void>;
  onSpeakingChange: (patientSpeaking: boolean, doctorSpeaking: boolean) => void;
}

export const VoiceConsultPanel: React.FC<VoiceConsultPanelProps> = ({
  t,
  lang,
  profile,
  activeMember,
  consultations,
  selectedDoctorName,
  glassMode = false,
  onSaveConsultation,
  onGenerateSlip,
  onAddMedicinesToReminder,
  onSpeakingChange,
}) => {
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [micLang, setMicLang] = useState<'hi-IN' | 'en-IN'>(lang === 'en' ? 'en-IN' : 'hi-IN');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMicLang(lang === 'en' ? 'en-IN' : 'hi-IN');
  }, [lang]);

  useEffect(() => {
    onSpeakingChange(listening, isAiSpeaking);
  }, [listening, isAiSpeaking, onSpeakingChange]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [consultations.length, loading]);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsAiSpeaking(false);
  };

  const speakText = (text: string, replyLang: Language) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = replyLang === 'hi' ? 'hi-IN' : 'en-IN';
    utter.rate = 0.98;
    utter.onstart = () => setIsAiSpeaking(true);
    utter.onend = () => setIsAiSpeaking(false);
    utter.onerror = () => setIsAiSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    setErrorMsg(null);
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg(
        lang === 'hi'
          ? 'इस ब्राउज़र में माइक सपोर्ट नहीं है — कृपया नीचे टाइप करके पूछें।'
          : 'Voice recognition is unavailable in this browser — type your question below.'
      );
      return;
    }

    stopSpeech();
    const rec = new SpeechRec();
    rec.lang = micLang;
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setInput(transcript);
    };

    rec.onerror = (event) => {
      setListening(false);
      if (event.error !== 'no-speech') {
        setErrorMsg(`Mic error: ${event.error}`);
      }
    };

    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const submitMessage = async (textOverride?: string) => {
    const queryText = (textOverride ?? input).trim();
    if (!queryText || loading) return;

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }
    stopSpeech();
    setErrorMsg(null);
    setLoading(true);
    setInput('');

    try {
      const response = await fetch('/api/consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: queryText,
          language: lang,
          patientProfile: {
            name: profile.name,
            age: profile.age,
            city: profile.city,
          },
          familyMember: activeMember
            ? { name: activeMember.name, age: activeMember.age, relation: activeMember.relation }
            : null,
          history: consultations.slice(-5).map((c) => ({
            userMessage: c.userMessage,
            aiReply: c.aiReply,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'AI Doctor request failed.');
      }

      await onSaveConsultation({
        userMessage: queryText,
        aiReply: data.reply,
        detectedLanguage: data.detectedLanguage || lang,
        possibleCondition: data.possibleCondition || 'General Consultation',
        urgencyLevel: data.urgencyLevel || 'routine',
        suggestedMedicines: Array.isArray(data.suggestedMedicines) ? data.suggestedMedicines : [],
        smartFollowUps: Array.isArray(data.smartFollowUps) ? data.smartFollowUps : [],
      });

      if (autoSpeak && data.reply) {
        speakText(data.reply, data.detectedLanguage || lang);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Doctor.');
    } finally {
      setLoading(false);
    }
  };

  const latestConsult = consultations.length > 0 ? consultations[consultations.length - 1] : null;
  const previousIllness = latestConsult?.possibleCondition || (lang === 'hi' ? 'कोई पिछला रिकॉर्ड नहीं' : 'No prior history');
  const displayPatientName = activeMember ? `${activeMember.name} (${activeMember.relation})` : profile.name;
  const displayAge = activeMember ? activeMember.age : profile.age;

  const quickStarters =
    lang === 'hi'
      ? ['मुझे 2 दिन से बुखार है', 'गले में खराश और खांसी है', 'सिर दर्द और कमजोरी है']
      : lang === 'hinglish'
      ? ['Mujhe 2 din se bukhar hai', 'Gale me kharash aur khansi hai', 'Sir dard aur kamzori hai']
      : ['I have had a fever for 2 days', 'Sore throat and mild cough', 'Headache and fatigue'];

  return (
    <div
      className={`flex flex-col h-full ${
        glassMode ? 'text-[#f2efe8] p-4 sm:p-5' : 'text-[#15181b] dark:text-[#f2efe8]'
      }`}
    >
      {/* STEP 7 TOP BAR: Patient Name, Age, City, Previous Illness */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 pb-3 border-b ${
          glassMode ? 'border-[#f2efe8]/15' : 'border-black/10 dark:border-[#f2efe8]/12'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#ecc27a]">
            <span>{displayPatientName}</span>
            <span aria-hidden="true">·</span>
            <span>Age {displayAge}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{profile.city}</span>
          </div>
          <div className={`text-xs mt-0.5 ${glassMode ? 'text-[#c2beb4]' : 'text-[#5d6368] dark:text-[#c2beb4]'}`}>
            {selectedDoctorName} · Previous: {previousIllness}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMicLang((m) => (m === 'hi-IN' ? 'en-IN' : 'hi-IN'))}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              glassMode
                ? 'bg-[#22272c] hover:bg-[#2d343b] text-[#f2efe8]'
                : 'bg-black/5 dark:bg-[#22272c] text-[#15181b] dark:text-[#f2efe8]'
            }`}
          >
            {micLang === 'hi-IN' ? 'Mic: हिंदी' : 'Mic: EN'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (isAiSpeaking) stopSpeech();
              setAutoSpeak((v) => !v);
            }}
            className={`p-2 rounded-lg transition-colors ${
              autoSpeak
                ? 'bg-[#d99a2b]/20 text-[#ecc27a]'
                : glassMode
                ? 'bg-[#22272c] text-[#8f8c85]'
                : 'bg-black/5 dark:bg-[#22272c] text-[#8f8c85]'
            }`}
            title={autoSpeak ? 'Voice output ON' : 'Voice output OFF'}
          >
            {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* STEP 7 MIDDLE: Live Chat Transcript */}
      <div className="flex-1 overflow-y-auto clinic-scroll py-3.5 space-y-3.5 min-h-[160px]">
        {consultations.length === 0 && (
          <div className="py-4 space-y-4">
            <p className={`text-sm leading-relaxed ${glassMode ? 'text-[#c2beb4]' : 'text-[#5d6368] dark:text-[#c2beb4]'}`}>
              {lang === 'hi'
                ? 'नमस्ते! कांच की स्क्रीन पर माइक दबाकर बोलें या अपनी समस्या नीचे लिखें — आपको हिंदी या इंग्लिश में सुरक्षित सामान्य जानकारी मिलेगी।'
                : lang === 'hinglish'
                ? 'Namaste! Glass screen par Mic dabakar bolein ya neeche likhein — Hindi ya English me jawab milega aur awaaz me sunai dega.'
                : 'Welcome to the Transparent Consultation Screen. Tap Mic or type in Hindi or English to begin.'}
            </p>
            <div className="flex flex-wrap gap-2">
              {quickStarters.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void submitMessage(q)}
                  className={`text-left text-xs px-3 py-2 rounded-lg transition-colors ${
                    glassMode
                      ? 'bg-[#1d2125] hover:bg-[#2a2f34] text-[#f2efe8] border border-[#f2efe8]/10'
                      : 'bg-black/5 dark:bg-[#1d2125] hover:bg-[#d99a2b]/15 text-[#15181b] dark:text-[#f2efe8]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {consultations.map((item) => (
          <div key={item.id} className="space-y-2.5">
            {/* Patient message */}
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-xl bg-[#d99a2b] text-[#0e1012] px-3.5 py-2.5 text-sm font-medium leading-relaxed">
                <div className="text-[11px] opacity-75 font-mono-tabular mb-0.5">
                  {item.familyMemberName} · {item.dateKey}
                </div>
                <p>{item.userMessage}</p>
              </div>
            </div>

            {/* AI / Doctor response */}
            <div className="flex justify-start">
              <div
                className={`max-w-[94%] rounded-xl p-3.5 space-y-2.5 border ${
                  glassMode
                    ? 'bg-[#1c2024] border-[#f2efe8]/12 text-[#f2efe8]'
                    : 'bg-white dark:bg-[#1c2024] border-black/10 dark:border-[#f2efe8]/12'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#d99a2b] dark:text-[#ecc27a]">{item.doctorName}</span>
                  <span className="text-[#8f8c85]">{item.possibleCondition}</span>
                </div>

                {item.urgencyLevel === 'urgent' && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#f2937c]/15 border border-[#f2937c]/40 text-xs text-red-700 dark:text-[#f2937c]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === 'hi'
                        ? 'गंभीर लक्षण: तुरंत नजदीकी इमरजेंसी या ऊपर Emergency SOS दबाएं।'
                        : 'Urgent symptom: Please seek immediate emergency care or use Emergency SOS.'}
                    </span>
                  </div>
                )}

                <p className="text-sm leading-relaxed whitespace-pre-line">{item.aiReply}</p>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/10 dark:border-[#f2efe8]/10">
                  <button
                    type="button"
                    onClick={() => (isAiSpeaking ? stopSpeech() : speakText(item.aiReply, item.language))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      glassMode
                        ? 'bg-[#2a2f34] hover:bg-[#353b42] text-[#f2efe8]'
                        : 'bg-black/5 dark:bg-[#2a2f34] text-[#15181b] dark:text-[#f2efe8]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{isAiSpeaking ? t.stopVoice : t.speakReply}</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await onGenerateSlip(item);
                      setActionToast(lang === 'hi' ? 'OPD पर्ची तैयार हो गई।' : 'OPD Slip generated.');
                      setTimeout(() => setActionToast(null), 2600);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#d99a2b]/20 hover:bg-[#d99a2b]/30 text-[#9a6208] dark:text-[#ecc27a] text-xs font-semibold transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{t.createSlipFromConsult}</span>
                  </button>

                  {item.suggestedMedicines.length > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onAddMedicinesToReminder(item.suggestedMedicines);
                        setActionToast(lang === 'hi' ? 'दवा रिमाइंडर जुड़ गया।' : 'Added to reminders.');
                        setTimeout(() => setActionToast(null), 2600);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        glassMode
                          ? 'bg-[#2a2f34] hover:bg-[#353b42] text-[#c2beb4]'
                          : 'bg-black/5 dark:bg-[#2a2f34] text-[#5d6368] dark:text-[#c2beb4]'
                      }`}
                    >
                      <BellPlus className="w-3.5 h-3.5" />
                      <span>{t.tabs.reminders}</span>
                    </button>
                  )}
                </div>

                {/* Mandatory Safe Disclaimer (Step 8) */}
                <p className="text-[11px] text-[#8f8c85] pt-0.5 italic">{t.disclaimer}</p>
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-[#ecc27a] p-3 bg-[#1d2125] rounded-xl">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>
              {lang === 'hi' ? 'डॉक्टर जवाब तैयार कर रहे हैं...' : 'Dr. Aarav Sharma is responding...'}
            </span>
          </div>
        )}
        <div ref={listEndRef} />
      </div>

      {/* Smart Follow-Up Chips */}
      {latestConsult && latestConsult.smartFollowUps.length > 0 && !loading && (
        <div className="py-2 border-t border-black/10 dark:border-[#f2efe8]/10 flex items-center gap-1.5 overflow-x-auto">
          {latestConsult.smartFollowUps.map((sug, i) => (
            <button
              key={i}
              type="button"
              onClick={() => void submitMessage(sug)}
              className="px-3 py-1.5 rounded-lg bg-[#d99a2b]/15 hover:bg-[#d99a2b]/25 text-[#9a6208] dark:text-[#ecc27a] text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              {sug}
            </button>
          ))}
        </div>
      )}

      {actionToast && (
        <div className="mb-2 px-3 py-2 rounded-lg bg-[#7fd0a8]/20 text-[#0f766e] dark:text-[#7fd0a8] text-xs font-semibold">
          {actionToast}
        </div>
      )}

      {errorMsg && (
        <div className="mb-2 px-3 py-2 rounded-lg bg-[#f2937c]/15 border border-[#f2937c]/40 text-xs text-red-600 dark:text-[#f2937c]">
          {errorMsg}
        </div>
      )}

      {/* STEP 7 BOTTOM: Mic Button + Text Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitMessage();
        }}
        className={`pt-2.5 border-t flex items-center gap-2 ${
          glassMode ? 'border-[#f2efe8]/15' : 'border-black/10 dark:border-[#f2efe8]/12'
        }`}
      >
        <button
          type="button"
          onClick={toggleMic}
          className={`flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
            listening
              ? 'bg-red-600 hover:bg-red-700 text-white'
              : 'bg-[#d99a2b] hover:bg-[#ecc27a] text-[#0e1012]'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          <span className="hidden sm:inline">{listening ? t.micStop : t.micStart}</span>
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t.askPlaceholder}
          maxLength={2000}
          className={`flex-1 min-w-0 px-3.5 py-2.5 text-sm rounded-xl border focus:outline-none focus:ring-2 focus:ring-[#d99a2b] ${
            glassMode
              ? 'bg-[#0e1012]/80 border-[#f2efe8]/20 text-[#f2efe8] placeholder:text-[#8f8c85]'
              : 'bg-white dark:bg-[#0e1012] border-black/15 dark:border-[#f2efe8]/15 text-[#15181b] dark:text-[#f2efe8]'
          }`}
        />

        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="p-2.5 rounded-xl bg-[#f2efe8] hover:bg-white text-[#0e1012] transition-colors disabled:opacity-40 shrink-0"
          aria-label={t.send}
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
