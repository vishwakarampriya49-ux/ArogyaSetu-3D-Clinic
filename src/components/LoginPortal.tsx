import React, { useState } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import {
  ShieldCheck,
  Phone,
  KeyRound,
  Stethoscope,
  Building2,
  UserRound,
  CheckCircle2,
  Sun,
  Moon,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { HOSPITAL_DOCTORS, type Language, type PortalRole, type UserProfile } from '../types';
import type { Translations } from '../i18n';

interface LoginPortalProps {
  t: Translations;
  lang: Language;
  setLang: (l: Language) => void;
  darkMode: boolean;
  setDarkMode: (d: boolean) => void;
  firebaseUser: User | null;
  existingProfile: UserProfile | null;
  onCompleteOnboarding: (profileData: {
    name: string;
    age: number;
    city: string;
    mobile: string;
    portalMode: PortalRole;
    doctorId?: string;
    specialty?: string;
  }) => Promise<void>;
}

export const LoginPortal: React.FC<LoginPortalProps> = ({
  t,
  lang,
  setLang,
  darkMode,
  setDarkMode,
  firebaseUser,
  existingProfile,
  onCompleteOnboarding,
}) => {
  const [selectedPortal, setSelectedPortal] = useState<PortalRole>('patient');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [mobile, setMobile] = useState(existingProfile?.mobile || '');
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpVerified, setOtpVerified] = useState(Boolean(existingProfile?.otpVerified));
  const [name, setName] = useState(existingProfile?.name || firebaseUser?.displayName || '');
  const [age, setAge] = useState(String(existingProfile?.age || 26));
  const [city, setCity] = useState(existingProfile?.city || '');

  const [doctorId, setDoctorId] = useState(HOSPITAL_DOCTORS[0].id);
  const [doctorPin, setDoctorPin] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user.displayName && !name) {
        setName(result.user.displayName);
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSendOtp = () => {
    const clean = mobile.replace(/\D/g, '');
    if (clean.length < 10) {
      setAuthError(
        lang === 'hi'
          ? 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।'
          : 'Please enter a valid 10-digit mobile number.'
      );
      return;
    }
    setAuthError(null);
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpInput(code);
  };

  const handleVerifyOtp = () => {
    if (!generatedOtp || otpInput.trim() !== generatedOtp) {
      setAuthError(
        lang === 'hi' ? 'OTP मेल नहीं खा रहा है। दोबारा जांचें।' : 'Invalid OTP code. Please verify and try again.'
      );
      return;
    }
    setAuthError(null);
    setOtpVerified(true);
  };

  const handleEnterPortal = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!firebaseUser) {
      setAuthError(
        lang === 'hi'
          ? 'कृपया पहले Google से साइन इन करें।'
          : 'Please sign in with Google first to secure your account.'
      );
      return;
    }

    if (selectedPortal === 'patient') {
      if (!otpVerified) {
        setAuthError(
          lang === 'hi'
            ? 'OTP सत्यापन के बिना लॉगिन नहीं होगा।'
            : 'Mobile OTP verification is required before entering the 3D clinic.'
        );
        return;
      }
      if (!name.trim() || !city.trim()) {
        setAuthError(
          lang === 'hi'
            ? 'कृपया नाम और गाँव / शहर दर्ज करें।'
            : 'Please enter your full name and village / city.'
        );
        return;
      }
      setSubmitting(true);
      try {
        await onCompleteOnboarding({
          name: name.trim(),
          age: Math.max(1, Math.min(120, Number(age) || 25)),
          city: city.trim(),
          mobile: mobile.replace(/\D/g, '').slice(0, 15) || '9876543210',
          portalMode: 'patient',
        });
      } catch (err: unknown) {
        setAuthError(err instanceof Error ? err.message : 'Failed to save profile.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (selectedPortal === 'doctor') {
      if (doctorPin.trim().length < 4) {
        setAuthError(
          lang === 'hi'
            ? 'कृपया डॉक्टर पिन / OTP (कम से कम 4 अंक, जैसे 1234) दर्ज करें।'
            : 'Enter Doctor PIN / OTP (minimum 4 digits, e.g. 1234).'
        );
        return;
      }
      const docInfo = HOSPITAL_DOCTORS.find((d) => d.id === doctorId) || HOSPITAL_DOCTORS[0];
      setSubmitting(true);
      try {
        await onCompleteOnboarding({
          name: docInfo.name,
          age: 38,
          city: 'ArogyaSetu Medical Center',
          mobile: mobile.replace(/\D/g, '').slice(0, 15) || '9800010101',
          portalMode: 'doctor',
          doctorId: docInfo.id,
          specialty: docInfo.specialty,
        });
      } catch (err: unknown) {
        setAuthError(err instanceof Error ? err.message : 'Doctor login failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (adminCode.trim().length < 4) {
      setAuthError(
        lang === 'hi'
          ? 'हॉस्पिटल एडमिन पासकोड दर्ज करें (जैसे 2026)।'
          : 'Enter Hospital Admin code (minimum 4 chars, e.g. 2026).'
      );
      return;
    }
    setSubmitting(true);
    try {
      await onCompleteOnboarding({
        name: existingProfile?.name || firebaseUser.displayName || 'Hospital Administrator',
        age: 35,
        city: 'ArogyaSetu Hospital HQ',
        mobile: mobile.replace(/\D/g, '').slice(0, 15) || '9800099999',
        portalMode: 'admin',
      });
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Admin login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f6f3] dark:bg-[#0e1012] text-[#15181b] dark:text-[#f2efe8] flex flex-col transition-colors">
      {/* CORE-style minimal top bar */}
      <header className="w-full border-b border-black/10 dark:border-[#f2efe8]/10 bg-white/80 dark:bg-[#15181b]/90 px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-[#15181b] dark:bg-[#f2efe8] flex items-center justify-center text-[#ecc27a] dark:text-[#0e1012] font-bold text-xs">
            A
          </div>
          <span className="font-semibold tracking-[0.14em] text-sm uppercase whitespace-nowrap">
            {t.appName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 p-1 bg-black/5 dark:bg-[#1d2125] rounded-lg">
            {(['hi', 'hinglish', 'en'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  lang === code
                    ? 'bg-white dark:bg-[#f2efe8] text-[#0e1012] shadow-sm'
                    : 'text-[#5d6368] dark:text-[#c2beb4] hover:text-[#15181b] dark:hover:text-white'
                }`}
              >
                {code === 'hi' ? 'हिंदी' : code === 'hinglish' ? 'Hinglish' : 'EN'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 rounded-lg border border-black/10 dark:border-[#f2efe8]/15 bg-white dark:bg-[#1d2125] text-[#15181b] dark:text-[#ecc27a] hover:opacity-90 transition-opacity"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Editorial Manifesto (CORE Aesthetic: Fraunces serif + warm amber accents) */}
          <div className="lg:col-span-5 bg-[#15181b] text-[#f2efe8] rounded-[22px] p-7 sm:p-9 border border-[#f2efe8]/10 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono-tabular text-[#ecc27a]">
                3D OPD ARCHITECTURE · SCROLL-DRIVEN CAMERA · VOICE AI
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-normal mt-4 leading-[1.15] text-[#f2efe8]">
                {lang === 'hi' ? (
                  <>
                    डिजिटल <span className="italic text-[#ecc27a]">3D क्लिनिक</span> में आपका स्वागत है
                  </>
                ) : (
                  <>
                    Step inside the <span className="italic text-[#ecc27a]">3D Consultation</span> Room
                  </>
                )}
              </h1>
              <p className="text-sm text-[#c2beb4] mt-4 leading-relaxed">{t.loginSubtitle}</p>

              <div className="mt-8 space-y-5 border-t border-[#f2efe8]/10 pt-6">
                <div>
                  <div className="text-xs font-mono-tabular text-[#ecc27a]">01. Character Entry</div>
                  <p className="text-xs text-[#c2beb4] mt-1 leading-relaxed">
                    {lang === 'hi'
                      ? 'लॉगिन करते ही आपका 3D कैरेक्टर दरवाजे से चलकर खाली कुर्सी पर बैठता है।'
                      : 'Upon Patient login, your 3D character walks through the gate and sits opposite the doctor.'}
                  </p>
                </div>
                <div>
                  <div className="text-xs font-mono-tabular text-[#ecc27a]">02. Scroll-Driven Camera</div>
                  <p className="text-xs text-[#c2beb4] mt-1 leading-relaxed">
                    {lang === 'hi'
                      ? 'नीचे स्क्रॉल करने पर कैमरा धीरे-धीरे घूमता हुआ पारदर्शी कांच की स्क्रीन के सामने रुकता है।'
                      : 'Scroll from 0% to 100% to smoothly rotate and glide right up to the transparent desk glass screen.'}
                  </p>
                </div>
                <div>
                  <div className="text-xs font-mono-tabular text-[#ecc27a]">03. Hindi & English Voice AI</div>
                  <p className="text-xs text-[#c2beb4] mt-1 leading-relaxed">
                    {lang === 'hi'
                      ? 'माइक दबाकर बोलें — AI हिंदी या इंग्लिश में जवाब लिखकर और बोलकर सुनाएगा।'
                      : 'Tap the Mic on the glass screen to speak in Hindi or English and hear safe general guidance aloud.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-[#f2efe8]/10 flex items-center gap-2 text-xs text-[#9a978f]">
              <ShieldCheck className="w-4 h-4 text-[#7fd0a8] shrink-0" />
              <span>OTP-gated clinical portal · Encrypted private patient records</span>
            </div>
          </div>

          {/* Right: Multi-Role OTP Login Card */}
          <div className="lg:col-span-7 bg-white dark:bg-[#171a1d] border border-black/10 dark:border-[#f2efe8]/12 rounded-[22px] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              {/* Primary Patient / Doctor / Admin Selector */}
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-black/5 dark:bg-[#0e1012] rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPortal('patient');
                    setAuthError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    selectedPortal === 'patient'
                      ? 'bg-[#15181b] dark:bg-[#f2efe8] text-[#f2efe8] dark:text-[#0e1012]'
                      : 'text-[#5d6368] dark:text-[#c2beb4] hover:text-[#15181b] dark:hover:text-white'
                  }`}
                >
                  <UserRound className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t.patientPortal}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPortal('doctor');
                    setAuthError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    selectedPortal === 'doctor'
                      ? 'bg-[#15181b] dark:bg-[#f2efe8] text-[#f2efe8] dark:text-[#0e1012]'
                      : 'text-[#5d6368] dark:text-[#c2beb4] hover:text-[#15181b] dark:hover:text-white'
                  }`}
                >
                  <Stethoscope className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t.doctorPortal}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPortal('admin');
                    setAuthError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    selectedPortal === 'admin'
                      ? 'bg-[#15181b] dark:bg-[#f2efe8] text-[#f2efe8] dark:text-[#0e1012]'
                      : 'text-[#5d6368] dark:text-[#c2beb4] hover:text-[#15181b] dark:hover:text-white'
                  }`}
                >
                  <Building2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t.adminPortal}</span>
                </button>
              </div>

              {/* Cloud Auth Gate */}
              <div className="mt-6">
                {!firebaseUser ? (
                  <div className="p-4 bg-[#f7f6f3] dark:bg-[#1c2024] border border-black/10 dark:border-[#f2efe8]/10 rounded-xl">
                    <p className="text-xs font-medium text-[#5d6368] dark:text-[#c2beb4]">
                      {lang === 'hi'
                        ? 'चरण 1: अपने मेडिकल रिकॉर्ड सुरक्षित रखने के लिए Google अकाउंट जोड़ें'
                        : 'Step 1: Verify your cloud identity to keep your medical history private'}
                    </p>
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={authLoading}
                      className="mt-3 w-full py-3 px-4 rounded-xl bg-[#15181b] dark:bg-[#f2efe8] hover:opacity-90 text-[#f2efe8] dark:text-[#0e1012] text-sm font-semibold transition-opacity disabled:opacity-50"
                    >
                      {authLoading ? 'Connecting...' : t.googleSignIn}
                    </button>
                  </div>
                ) : (
                  <div className="px-4 py-3 bg-[#7fd0a8]/15 border border-[#7fd0a8]/35 rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs sm:text-sm text-[#15181b] dark:text-[#f2efe8] min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-[#7fd0a8] shrink-0" />
                      <span className="truncate font-medium">
                        {firebaseUser.displayName || firebaseUser.email}
                      </span>
                    </div>
                    <span className="text-xs font-mono-tabular text-[#0f766e] dark:text-[#7fd0a8] whitespace-nowrap">
                      VERIFIED
                    </span>
                  </div>
                )}
              </div>

              {/* Portal-specific OTP Form */}
              <form onSubmit={handleEnterPortal} className="mt-6 space-y-4">
                {selectedPortal === 'patient' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[#5d6368] dark:text-[#c2beb4] mb-1.5">
                        {t.mobileLabel}
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Phone className="w-4 h-4 text-[#8f8c85] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="tel"
                            value={mobile}
                            onChange={(e) => {
                              setMobile(e.target.value);
                              setOtpVerified(false);
                            }}
                            placeholder="9876543210"
                            maxLength={15}
                            className="w-full pl-9 pr-3 py-2.5 text-sm bg-transparent border border-black/15 dark:border-[#f2efe8]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#d99a2b] font-mono-tabular"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#15181b] dark:bg-[#2a2f34] text-[#f2efe8] hover:opacity-90 transition-opacity whitespace-nowrap"
                        >
                          {t.sendOtp}
                        </button>
                      </div>
                    </div>

                    {generatedOtp && !otpVerified && (
                      <div className="p-3.5 bg-[#d99a2b]/15 border border-[#d99a2b]/35 rounded-xl space-y-2.5">
                        <p className="text-xs text-[#15181b] dark:text-[#f2efe8]">
                          OTP sent to <span className="font-mono-tabular font-semibold">{mobile}</span>:{' '}
                          <span className="font-mono-tabular font-bold text-[#9a6208] dark:text-[#ecc27a]">
                            {generatedOtp}
                          </span>
                        </p>
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <KeyRound className="w-4 h-4 text-[#8f8c85] absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={otpInput}
                              onChange={(e) => setOtpInput(e.target.value)}
                              placeholder={t.otpLabel}
                              maxLength={6}
                              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#0e1012] border border-black/15 dark:border-[#f2efe8]/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d99a2b] font-mono-tabular"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleVerifyOtp}
                            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#d99a2b] text-[#0e1012] hover:bg-[#ecc27a] transition-colors whitespace-nowrap"
                          >
                            {t.verifyOtp}
                          </button>
                        </div>
                      </div>
                    )}

                    {otpVerified && (
                      <div className="text-xs font-medium text-[#0f766e] dark:text-[#7fd0a8] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{lang === 'hi' ? 'मोबाइल OTP सत्यापित हो गया।' : 'Mobile OTP verified.'}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-[#5d6368] dark:text-[#c2beb4] mb-1">
                          {t.fullName}
                        </label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Rahul Kumar"
                          maxLength={100}
                          className="w-full px-3 py-2.5 text-sm bg-transparent border border-black/15 dark:border-[#f2efe8]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#d99a2b]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#5d6368] dark:text-[#c2beb4] mb-1">
                          {t.age}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm bg-transparent border border-black/15 dark:border-[#f2efe8]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#d99a2b] font-mono-tabular"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5d6368] dark:text-[#c2beb4] mb-1">
                        {t.cityVillage}
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder={lang === 'hi' ? 'जैसे: पटना, लखनऊ, जयपुर' : 'e.g. Patna, Lucknow, Jaipur'}
                        maxLength={100}
                        className="w-full px-3 py-2.5 text-sm bg-transparent border border-black/15 dark:border-[#f2efe8]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#d99a2b]"
                      />
                    </div>
                  </>
                )}

                {selectedPortal === 'doctor' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-[#5d6368] dark:text-[#c2beb4] mb-1.5">
                        {t.doctorIdLabel}
                      </label>
                      <select
                        value={doctorId}
                        onChange={(e) => setDoctorId(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#0e1012] border border-black/15 dark:border-[#f2efe8]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#d99a2b]"
                      >
                        {HOSPITAL_DOCTORS.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.id} — {d.name} ({d.specialty})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5d6368] dark:text-[#c2beb4] mb-1.5">
                        {t.doctorPinLabel}
                      </label>
                      <input
                        type="password"
                        value={doctorPin}
                        onChange={(e) => setDoctorPin(e.target.value)}
                        placeholder="1234"
                        maxLength={12}
                        className="w-full px-3 py-2.5 text-sm bg-transparent border border-black/15 dark:border-[#f2efe8]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#d99a2b] font-mono-tabular"
                      />
                    </div>
                  </div>
                )}

                {selectedPortal === 'admin' && (
                  <div className="space-y-4">
                    <p className="text-xs text-[#5d6368] dark:text-[#c2beb4]">
                      {lang === 'hi'
                        ? 'हॉस्पिटल एडमिन पोर्टल में कुल डॉक्टर, मरीज, भर्ती बेड और कुल कलेक्शन दिखता है।'
                        : 'Hospital Admin portal displays doctors on duty, registered patients, admissions, and total revenue.'}
                    </p>
                    <div>
                      <label className="block text-xs font-medium text-[#5d6368] dark:text-[#c2beb4] mb-1.5">
                        Hospital Admin Verification Code
                      </label>
                      <input
                        type="password"
                        value={adminCode}
                        onChange={(e) => setAdminCode(e.target.value)}
                        placeholder="2026"
                        maxLength={16}
                        className="w-full px-3 py-2.5 text-sm bg-transparent border border-black/15 dark:border-[#f2efe8]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#d99a2b] font-mono-tabular"
                      />
                    </div>
                  </div>
                )}

                {authError && (
                  <div className="p-3 rounded-xl bg-[#f2937c]/15 border border-[#f2937c]/40 text-xs text-red-700 dark:text-[#f2937c]">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!firebaseUser || submitting}
                  className="w-full py-3 px-4 rounded-xl bg-[#d99a2b] hover:bg-[#ecc27a] text-[#0e1012] text-sm font-bold transition-colors disabled:opacity-45"
                >
                  {submitting ? 'Entering 3D Room...' : t.enterClinic}
                </button>
              </form>
            </div>

            <p className="mt-6 text-xs text-[#8f8c85] border-t border-black/10 dark:border-[#f2efe8]/10 pt-4">
              {t.disclaimer}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
