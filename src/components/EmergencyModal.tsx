import React, { useState } from 'react';
import { PhoneCall, MapPin, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { Language, UserProfile } from '../types';

interface EmergencyModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  profile: UserProfile | null;
  onDispatchEmergency: (locationText: string) => Promise<void>;
}

export const EmergencyModal: React.FC<EmergencyModalProps> = ({
  open,
  onClose,
  lang,
  profile,
  onDispatchEmergency,
}) => {
  const [locating, setLocating] = useState(false);
  const [locationText, setLocationText] = useState(profile?.city || '');
  const [dispatched, setDispatched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const fetchGpsLocation = () => {
    setError(null);
    if (!navigator.geolocation) {
      setError('Geolocation is not available on this device.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `GPS: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)} (${profile?.city || 'India'})`;
        setLocationText(coords);
        setLocating(false);
      },
      () => {
        setLocationText(profile?.city ? `${profile.city} (Manual location)` : 'Location permission declined');
        setLocating(false);
      },
      { timeout: 8000 }
    );
  };

  const handleDispatch = async () => {
    setError(null);
    try {
      await onDispatchEmergency(locationText.trim() || profile?.city || 'Current Location');
      setDispatched(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to log emergency alert.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#171a1d] text-[#15181b] dark:text-[#f2efe8] rounded-2xl max-w-md w-full border border-red-300 dark:border-red-500/30 overflow-hidden shadow-2xl">
        <div className="bg-red-600 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            <h2 className="font-display text-base font-semibold">
              {lang === 'hi' ? 'इमरजेंसी SOS सहायता' : 'Emergency SOS Dispatch'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-red-700 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-[#3a3f44] dark:text-[#c2beb4] leading-relaxed">
            {lang === 'hi'
              ? 'गंभीर आपात स्थिति में तुरंत 108 एम्बुलेंस को कॉल करें और अपनी लोकेशन नजदीकी अस्पताल को भेजें।'
              : 'In a medical emergency, call 108 Ambulance immediately and share your GPS location with the nearest hospital ER.'}
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <a
              href="tel:108"
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Call 108</span>
            </a>
            <a
              href="tel:102"
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#15181b] dark:bg-[#23282e] hover:bg-black dark:hover:bg-[#2d333b] text-white text-sm font-semibold transition-colors"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Call 102</span>
            </a>
          </div>

          <div className="space-y-2 pt-2 border-t border-black/10 dark:border-[#f2efe8]/12">
            <label className="block text-xs font-medium text-[#3a3f44] dark:text-[#c2beb4]">
              {lang === 'hi' ? 'आपकी लोकेशन' : 'Your Emergency Location'}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="City / GPS coordinates"
                className="flex-1 px-3 py-2 text-sm border border-black/15 dark:border-[#f2efe8]/15 rounded-lg bg-[#f7f6f3] dark:bg-[#111316] text-[#15181b] dark:text-[#f2efe8] placeholder:text-[#8f8c85] focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <button
                type="button"
                onClick={fetchGpsLocation}
                disabled={locating}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#eceae4] dark:bg-[#1c2024] hover:bg-[#e1ded6] dark:hover:bg-[#252a30] text-[#15181b] dark:text-[#f2efe8] text-xs font-medium whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>{locating ? 'Locating...' : 'GPS'}</span>
              </button>
            </div>
          </div>

          {error && <p className="text-xs text-red-600 dark:text-[#f2937c]">{error}</p>}

          {dispatched ? (
            <div className="p-3.5 rounded-xl bg-[#7fd0a8]/15 border border-[#7fd0a8]/40 flex items-center gap-2 text-xs text-[#0f5132] dark:text-[#7fd0a8] font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'hi'
                  ? 'आपातकालीन अलर्ट और लोकेशन हॉस्पिटल इमरजेंसी डेस्क को भेज दी गई है!'
                  : 'Emergency alert and location have been dispatched to ArogyaSetu Hospital ER!'}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleDispatch}
              className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
            >
              {lang === 'hi' ? 'नजदीकी अस्पताल को लोकेशन व अलर्ट भेजें' : 'Send Location & Alert Nearest Hospital'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
