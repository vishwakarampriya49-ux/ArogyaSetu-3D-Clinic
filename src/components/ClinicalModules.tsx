import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  BedDouble,
  FileDown,
  Printer,
  CreditCard,
  Bell,
  Users,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Star,
  Check,
  Plus,
  XCircle,
  Clock,
} from 'lucide-react';
import {
  HOSPITAL_DOCTORS,
  WARD_RATES,
  type AdmissionRecord,
  type AppointmentRecord,
  type ConsultationRecord,
  type DoctorRatingRecord,
  type FamilyMember,
  type Language,
  type MedicalReportRecord,
  type MedicineReminderRecord,
  type PaymentRecord,
  type PrescriptionSlipRecord,
  type SidebarTab,
  type UserProfile,
} from '../types';
import type { Translations } from '../i18n';

interface ClinicalModulesProps {
  activeTab: SidebarTab;
  t: Translations;
  lang: Language;
  profile: UserProfile;
  activeMember: FamilyMember | null;
  familyMembers: FamilyMember[];
  consultations: ConsultationRecord[];
  appointments: AppointmentRecord[];
  admissions: AdmissionRecord[];
  reports: MedicalReportRecord[];
  payments: PaymentRecord[];
  slips: PrescriptionSlipRecord[];
  reminders: MedicineReminderRecord[];
  ratings: DoctorRatingRecord[];
  onSelectFamilyMember: (member: FamilyMember | null) => void;
  onAddFamilyMember: (data: { name: string; relation: string; age: number; gender: 'Male' | 'Female' | 'Other' }) => Promise<void>;
  onBookAppointment: (data: { doctorId: string; date: string; timeSlot: string; notes: string }) => Promise<void>;
  onCancelAppointment: (id: string) => Promise<void>;
  onCreateAdmission: (data: { wardType: 'General' | 'Private' | 'ICU'; days: number }) => Promise<void>;
  onCreateReport: (data: { reportType: 'Blood Test' | 'X-Ray' | 'Ultrasound' | 'Doctor Note'; title: string; summary: string; findings: string }) => Promise<void>;
  onPayBill: (paymentId: string, payAmount: number, method: 'UPI' | 'Card' | 'Cash') => Promise<void>;
  onCreateQuickPayment: (description: string, totalAmount: number, method: 'UPI' | 'Card' | 'Cash') => Promise<void>;
  onCreateCustomSlip: (data: { illness: string; doctorName: string; medicineText: string; advice: string }) => Promise<void>;
  onAddReminder: (data: { medicineName: string; dosage: string; timeLabel: string }) => Promise<void>;
  onToggleReminderTaken: (reminder: MedicineReminderRecord) => Promise<void>;
  onSubmitRating: (data: { doctorId: string; stars: number; comment: string }) => Promise<void>;
}

function downloadPrintableHtml(filename: string, title: string, bodyHtml: string) {
  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; padding: 32px; max-width: 780px; margin: auto; }
  h1 { color: #9a6208; margin-bottom: 4px; }
  .meta { color: #475569; font-size: 13px; margin-bottom: 20px; border-bottom: 2px solid #d99a2b; padding-bottom: 12px; }
  .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; margin-top: 16px; white-space: pre-line; line-height: 1.6; }
  .footer { margin-top: 28px; font-size: 12px; color: #64748b; }
</style>
</head>
<body>
  <h1>ArogyaSetu 3D Clinic — Official Medical Document</h1>
  ${bodyHtml}
  <p class="footer">Generated digitally by ArogyaSetu 3D Clinic. Ye samanya jaankari hai, sahi ilaj ke liye doctor se mile.</p>
</body>
</html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const INPUT_CLS =
  'w-full px-3 py-2 text-xs sm:text-sm border border-black/15 dark:border-[#f2efe8]/15 rounded-lg bg-[#f7f6f3] dark:bg-[#111316] text-[#15181b] dark:text-[#f2efe8] placeholder:text-[#8f8c85] focus:outline-none focus:ring-2 focus:ring-[#d99a2b]/60';

const CARD_CLS =
  'p-4 bg-[#faf9f6] dark:bg-[#1c2024] border border-black/10 dark:border-[#f2efe8]/12 rounded-xl';

const NOTICE_CLS =
  'p-3 rounded-lg bg-[#d99a2b]/15 border border-[#d99a2b]/35 text-xs text-[#9a6208] dark:text-[#ecc27a] font-medium';

const PRIMARY_BTN =
  'py-2.5 px-4 rounded-lg bg-[#d99a2b] hover:bg-[#c58922] text-[#0e1012] text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2';

export const ClinicalModules: React.FC<ClinicalModulesProps> = ({
  activeTab,
  t,
  lang,
  profile,
  activeMember,
  familyMembers,
  consultations,
  appointments,
  admissions,
  reports,
  payments,
  slips,
  reminders,
  ratings,
  onSelectFamilyMember,
  onAddFamilyMember,
  onBookAppointment,
  onCancelAppointment,
  onCreateAdmission,
  onCreateReport,
  onPayBill,
  onCreateQuickPayment,
  onCreateCustomSlip,
  onAddReminder,
  onToggleReminderTaken,
  onSubmitRating,
}) => {
  // Appointment form state
  const [apptDocId, setApptDocId] = useState(HOSPITAL_DOCTORS[0].id);
  const [apptDate, setApptDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [apptTime, setApptTime] = useState(HOSPITAL_DOCTORS[0].availableSlots[0]);
  const [apptNotes, setApptNotes] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Admission state
  const [wardType, setWardType] = useState<'General' | 'Private' | 'ICU'>('General');
  const [admitDays, setAdmitDays] = useState(2);

  // Report state
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [newRepType, setNewRepType] = useState<'Blood Test' | 'X-Ray' | 'Ultrasound' | 'Doctor Note'>('Blood Test');

  // Payment state
  const [payMethod, setPayMethod] = useState<'UPI' | 'Card' | 'Cash'>('UPI');
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);

  // Slip state
  const [selectedSlipId, setSelectedSlipId] = useState<string | null>(null);
  const [slipIllness, setSlipIllness] = useState('');
  const [slipMedicineText, setSlipMedicineText] = useState('');
  const [slipAdvice, setSlipAdvice] = useState('');

  // Reminder state
  const [remMedName, setRemMedName] = useState('');
  const [remDosage, setRemDosage] = useState('1 Tablet after meal');
  const [remTime, setRemTime] = useState('Subah 8:00 AM');

  // Family state
  const [famName, setFamName] = useState('');
  const [famRelation, setFamRelation] = useState('Papa');
  const [famAge, setFamAge] = useState('52');
  const [famGender, setFamGender] = useState<'Male' | 'Female' | 'Other'>('Male');

  // Video call state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [callActive, setCallActive] = useState(false);
  const [camMuted, setCamMuted] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);

  // Rating state
  const [rateDocId, setRateDocId] = useState(HOSPITAL_DOCTORS[0].id);
  const [rateStars, setRateStars] = useState(5);
  const [rateComment, setRateComment] = useState('');

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3500);
  };

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    };
  }, [activeTab]);

  const startVideoCall = async () => {
    setCallError(null);
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        streamRef.current = stream;
        setCallActive(true);
        setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        }, 60);
      } else {
        setCallActive(true);
        setCallError('Camera API unavailable — connected in Audio/3D Tele-Consult mode.');
      }
    } catch {
      setCallActive(true);
      setCallError('Camera permission not granted — connected to Doctor 3D Consultation Room.');
    }
  };

  const endVideoCall = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCallActive(false);
    setCamMuted(false);
    setMicMuted(false);
  };

  const toggleCam = () => {
    const next = !camMuted;
    setCamMuted(next);
    streamRef.current?.getVideoTracks().forEach((tr) => {
      tr.enabled = !next;
    });
  };

  const toggleCallMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    streamRef.current?.getAudioTracks().forEach((tr) => {
      tr.enabled = !next;
    });
  };

  // --- 11. HISTORY (Date-wise) ---
  if (activeTab === 'history') {
    const grouped = consultations.reduce<Record<string, ConsultationRecord[]>>((acc, item) => {
      const key = item.dateKey || 'Today';
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    }, {});
    const dateKeys = Object.keys(grouped).sort().reverse();

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-black/10 dark:border-[#f2efe8]/12 pb-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#15181b] dark:text-[#f2efe8]">
              {t.tabs.history}
            </h2>
            <p className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
              {activeMember ? `${activeMember.name} (${activeMember.relation})` : profile.name} ·{' '}
              {consultations.length} records
            </p>
          </div>
        </div>

        {dateKeys.length === 0 ? (
          <p className="text-sm text-[#5d6368] dark:text-[#8f8c85] py-8 text-center">{t.noDataYet}</p>
        ) : (
          <div className="space-y-5">
            {dateKeys.map((dk) => (
              <div key={dk} className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#9a6208] dark:text-[#ecc27a] font-mono-tabular">
                  {dk}
                </h3>
                {grouped[dk].map((c) => (
                  <div key={c.id} className={`${CARD_CLS} space-y-2`}>
                    <div className="flex items-center justify-between text-xs text-[#5d6368] dark:text-[#8f8c85]">
                      <span className="font-semibold text-[#15181b] dark:text-[#f2efe8]">
                        {c.possibleCondition}
                      </span>
                      <span>{c.doctorName}</span>
                    </div>
                    <p className="text-xs text-[#3a3f44] dark:text-[#c2beb4]">
                      <span className="font-semibold text-[#15181b] dark:text-[#f2efe8]">Q:</span> {c.userMessage}
                    </p>
                    <p className="text-xs text-[#3a3f44] dark:text-[#c2beb4] leading-relaxed">
                      <span className="font-semibold text-[#9a6208] dark:text-[#ecc27a]">Doctor:</span> {c.aiReply}
                    </p>
                    {c.suggestedMedicines.length > 0 && (
                      <div className="pt-1.5 border-t border-black/10 dark:border-[#f2efe8]/10 text-xs text-[#5d6368] dark:text-[#c2beb4]">
                        <span className="font-medium text-[#15181b] dark:text-[#f2efe8]">Care Notes: </span>
                        {c.suggestedMedicines.map((m) => `${m.name} (${m.timing})`).join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // --- 12. APPOINTMENTS ---
  if (activeTab === 'appointments') {
    const selectedDoc = HOSPITAL_DOCTORS.find((d) => d.id === apptDocId) || HOSPITAL_DOCTORS[0];

    return (
      <div className="space-y-5">
        <div className="border-b border-black/10 dark:border-[#f2efe8]/12 pb-3">
          <h2 className="font-display text-lg font-semibold text-[#15181b] dark:text-[#f2efe8]">
            {t.tabs.appointments}
          </h2>
          <p className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
            {lang === 'hi'
              ? 'डॉक्टर, तारीख और समय चुनें — अपॉइंटमेंट से 30 मिनट पहले अलर्ट मिलेगा।'
              : 'Select doctor, date, and slot. Automated 30-minute reminder included.'}
          </p>
        </div>

        {statusNotice && <div className={NOTICE_CLS}>{statusNotice}</div>}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onBookAppointment({
              doctorId: apptDocId,
              date: apptDate,
              timeSlot: apptTime,
              notes: apptNotes.trim(),
            });
            setApptNotes('');
            showToast(
              lang === 'hi'
                ? 'अपॉइंटमेंट बुक हो गया! 30 मिनट पहले SMS/नोटिफिकेशन अलर्ट सक्रिय है।'
                : 'Appointment confirmed! 30-min pre-visit alert enabled.'
            );
          }}
          className={`${CARD_CLS} space-y-3`}
        >
          <div>
            <label className="block text-xs font-medium text-[#3a3f44] dark:text-[#c2beb4] mb-1">
              Doctor
            </label>
            <select
              value={apptDocId}
              onChange={(e) => {
                setApptDocId(e.target.value);
                const doc = HOSPITAL_DOCTORS.find((d) => d.id === e.target.value);
                if (doc) setApptTime(doc.availableSlots[0]);
              }}
              className={INPUT_CLS}
            >
              {HOSPITAL_DOCTORS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {lang === 'hi' ? d.specialtyHi : d.specialty} (₹{d.fee})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3a3f44] dark:text-[#c2beb4] mb-1">
                Date
              </label>
              <input
                type="date"
                value={apptDate}
                onChange={(e) => setApptDate(e.target.value)}
                className={`${INPUT_CLS} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3a3f44] dark:text-[#c2beb4] mb-1">
                Time Slot
              </label>
              <select
                value={apptTime}
                onChange={(e) => setApptTime(e.target.value)}
                className={`${INPUT_CLS} font-mono-tabular`}
              >
                {selectedDoc.availableSlots.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3a3f44] dark:text-[#c2beb4] mb-1">
              Reason / Notes
            </label>
            <input
              type="text"
              value={apptNotes}
              onChange={(e) => setApptNotes(e.target.value)}
              placeholder={lang === 'hi' ? 'जैसे: बुखार जांच' : 'e.g. Fever checkup'}
              maxLength={300}
              className={INPUT_CLS}
            />
          </div>

          <button type="submit" className={`w-full ${PRIMARY_BTN}`}>
            <Calendar className="w-4 h-4" />
            <span>
              {t.bookAppointment} · ₹{selectedDoc.fee}
            </span>
          </button>
        </form>

        {/* Booked List */}
        <div className="space-y-2.5">
          {appointments.length === 0 ? (
            <p className="text-xs text-[#5d6368] dark:text-[#8f8c85] text-center py-4">{t.noDataYet}</p>
          ) : (
            appointments.map((a) => (
              <div key={a.id} className={`${CARD_CLS} flex items-start justify-between gap-3`}>
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-semibold text-[#15181b] dark:text-[#f2efe8]">{a.doctorName}</div>
                  <div className="text-xs text-[#5d6368] dark:text-[#c2beb4] font-mono-tabular">
                    {a.date} · {a.timeSlot} · ₹{a.fee}
                  </div>
                  <div className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
                    {a.familyMemberName} · Status:{' '}
                    <span
                      className={
                        a.status === 'cancelled'
                          ? 'text-red-600 dark:text-[#f2937c] font-medium'
                          : a.status === 'completed'
                          ? 'text-emerald-700 dark:text-[#7fd0a8] font-medium'
                          : 'text-[#9a6208] dark:text-[#ecc27a] font-medium'
                      }
                    >
                      {a.status}
                    </span>
                    {a.reminderEnabled && a.status === 'scheduled' ? ' · 30m Alert ON' : ''}
                  </div>
                </div>
                {a.status === 'scheduled' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onCancelAppointment(a.id);
                      showToast('Appointment cancelled.');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-700 dark:text-[#f2937c] text-xs font-medium shrink-0"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // --- 13. ADMIT / BHARTI ---
  if (activeTab === 'admit') {
    const dailyRate = WARD_RATES[wardType];
    const totalEstimate = dailyRate * admitDays;

    return (
      <div className="space-y-5">
        <div className="border-b border-black/10 dark:border-[#f2efe8]/12 pb-3">
          <h2 className="font-display text-lg font-semibold text-[#15181b] dark:text-[#f2efe8]">
            {t.tabs.admit}
          </h2>
          <p className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
            {lang === 'hi'
              ? 'वार्ड चुनें — बेड नंबर अपने आप अलॉट हो जाएगा।'
              : 'Choose ward and duration — Bed Number is auto-assigned immediately.'}
          </p>
        </div>

        {statusNotice && <div className={NOTICE_CLS}>{statusNotice}</div>}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onCreateAdmission({ wardType, days: admitDays });
            showToast(
              lang === 'hi'
                ? 'भर्ती पक्की हो गई है और बेड नंबर जारी कर दिया गया है!'
                : 'Ward admission confirmed and bed number assigned!'
            );
          }}
          className={`${CARD_CLS} space-y-4`}
        >
          <div className="grid grid-cols-3 gap-2">
            {(['General', 'Private', 'ICU'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWardType(w)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  wardType === w
                    ? 'border-[#d99a2b] bg-[#d99a2b]/15 text-[#15181b] dark:text-[#f2efe8]'
                    : 'border-black/10 dark:border-[#f2efe8]/12 bg-white dark:bg-[#15181b] text-[#3a3f44] dark:text-[#c2beb4]'
                }`}
              >
                <div className="text-xs font-bold">{w}</div>
                <div className="text-xs font-mono-tabular text-[#5d6368] dark:text-[#8f8c85] mt-1">
                  ₹{WARD_RATES[w]}/day
                </div>
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3a3f44] dark:text-[#c2beb4] mb-1">
              {lang === 'hi' ? 'कितने दिन के लिए भर्ती' : 'Duration (Days)'}
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={admitDays}
              onChange={(e) => setAdmitDays(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
              className={`${INPUT_CLS} font-mono-tabular`}
            />
          </div>

          <div className="flex items-center justify-between text-sm bg-white dark:bg-[#15181b] border border-black/10 dark:border-[#f2efe8]/10 px-3.5 py-2.5 rounded-lg">
            <span className="text-[#5d6368] dark:text-[#c2beb4]">Estimated Ward Charge</span>
            <span className="font-mono-tabular font-bold text-[#15181b] dark:text-[#ecc27a]">
              ₹{totalEstimate.toLocaleString('en-IN')}
            </span>
          </div>

          <button type="submit" className={`w-full ${PRIMARY_BTN}`}>
            <BedDouble className="w-4 h-4" />
            <span>{t.admitPatient}</span>
          </button>
        </form>

        <div className="space-y-2.5">
          {admissions.map((ad) => (
            <div key={ad.id} className={`${CARD_CLS} flex items-center justify-between gap-3`}>
              <div>
                <div className="text-sm font-bold text-[#15181b] dark:text-[#f2efe8] font-mono-tabular">
                  Bed {ad.bedNumber} · {ad.wardType} Ward
                </div>
                <div className="text-xs text-[#5d6368] dark:text-[#c2beb4] mt-0.5">
                  {ad.familyMemberName} · {ad.days} days · ₹{ad.totalCost.toLocaleString('en-IN')} · {ad.status}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- 14. HOSPITAL REPORTS ---
  if (activeTab === 'reports') {
    const activeReport = reports.find((r) => r.id === selectedReportId) || reports[0] || null;

    const handleAddLabReport = async () => {
      const presets: Record<typeof newRepType, { title: string; summary: string; findings: string }> = {
        'Blood Test': {
          title: 'Complete Blood Count (CBC)',
          summary: 'Hemoglobin 13.8 g/dL, WBC 7,200 /µL, Platelets 2.4 Lakh/µL — Within Normal Range',
          findings:
            'Hemoglobin: 13.8 g/dL (Ref: 13.0-17.0)\nRBC Count: 4.8 million/µL\nWBC Count: 7,200 /µL\nPlatelet Count: 240,000 /µL\nESR: 12 mm/hr\nImpression: Normal hematological profile.',
        },
        'X-Ray': {
          title: 'Digital Chest X-Ray (PA View)',
          summary: 'Clear bilateral lung fields. Normal cardiothoracic ratio.',
          findings:
            'Trachea is central. Both lung fields are clear with no focal consolidation or effusion. Cardiac silhouette is normal in size. Costophrenic angles are sharp.',
        },
        Ultrasound: {
          title: 'Abdomen & Pelvis Ultrasound',
          summary: 'Normal liver, gallbladder, kidneys, and spleen echotexture.',
          findings:
            'Liver: Normal size (13.6 cm) and homogeneous echotexture.\nGallbladder: Well-distended, no calculus.\nKidneys: Bilateral normal cortical thickness, no hydronephrosis.',
        },
        'Doctor Note': {
          title: 'OPD Clinical Evaluation Report',
          summary: 'Vitals stable (BP 120/78 mmHg, SpO2 99%, Pulse 76 bpm).',
          findings:
            'Patient examined in OPD Room 101. Hydration advised along with symptomatic supportive care and follow-up review in 3 days if symptoms persist.',
        },
      };
      const preset = presets[newRepType];
      await onCreateReport({
        reportType: newRepType,
        ...preset,
      });
      showToast(`${newRepType} report added to your private locker.`);
    };

    return (
      <div className="space-y-4">
        <div className="border-b border-black/10 dark:border-[#f2efe8]/12 pb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#15181b] dark:text-[#f2efe8]">
              {t.tabs.reports}
            </h2>
            <p className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
              {lang === 'hi' ? 'केवल आपके खाते के लिए सुरक्षित रिपोर्ट्स' : 'Private diagnostic & doctor reports'}
            </p>
          </div>
        </div>

        {statusNotice && <div className={NOTICE_CLS}>{statusNotice}</div>}

        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={newRepType}
            onChange={(e) => setNewRepType(e.target.value as typeof newRepType)}
            className={`${INPUT_CLS} sm:flex-1`}
          >
            <option value="Blood Test">Blood Test (CBC)</option>
            <option value="X-Ray">Chest X-Ray</option>
            <option value="Ultrasound">Ultrasound Scan</option>
            <option value="Doctor Note">Doctor Clinical Note</option>
          </select>
          <button type="button" onClick={handleAddLabReport} className={`${PRIMARY_BTN} whitespace-nowrap`}>
            + Add Lab Report
          </button>
        </div>

        {reports.length === 0 ? (
          <p className="text-xs text-[#5d6368] dark:text-[#8f8c85] text-center py-6">{t.noDataYet}</p>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {reports.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedReportId(r.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    activeReport?.id === r.id
                      ? 'bg-[#d99a2b] text-[#0e1012] border-[#d99a2b] font-semibold'
                      : 'bg-white dark:bg-[#1c2024] text-[#3a3f44] dark:text-[#c2beb4] border-black/10 dark:border-[#f2efe8]/12'
                  }`}
                >
                  {r.reportType} · {r.reportDate}
                </button>
              ))}
            </div>

            {activeReport && (
              <div className="printable-document p-5 bg-white dark:bg-[#1c2024] border border-black/15 dark:border-[#f2efe8]/15 rounded-xl space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-black/10 dark:border-[#f2efe8]/12 pb-3">
                  <div>
                    <p className="text-xs font-medium text-[#9a6208] dark:text-[#ecc27a]">
                      {activeReport.reportType}
                    </p>
                    <h3 className="font-display text-base font-semibold text-[#15181b] dark:text-[#f2efe8]">
                      {activeReport.title}
                    </h3>
                    <p className="text-xs text-[#5d6368] dark:text-[#8f8c85] mt-0.5">
                      Patient: {activeReport.familyMemberName} · {activeReport.doctorName} · {activeReport.reportDate}
                    </p>
                  </div>
                </div>

                <div className="text-xs text-[#15181b] dark:text-[#f2efe8] font-medium">
                  {activeReport.summary}
                </div>
                <pre className="text-xs text-[#3a3f44] dark:text-[#c2beb4] bg-[#f7f6f3] dark:bg-[#111316] p-3.5 rounded-lg whitespace-pre-wrap font-sans leading-relaxed">
                  {activeReport.findings}
                </pre>

                <div className="no-print flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadPrintableHtml(
                        `${activeReport.reportType.replace(/\s+/g, '_')}_${activeReport.reportDate}.html`,
                        activeReport.title,
                        `<div class="meta"><strong>Patient:</strong> ${activeReport.familyMemberName} | <strong>Doctor:</strong> ${activeReport.doctorName} | <strong>Date:</strong> ${activeReport.reportDate}</div>
                        <h2>${activeReport.title}</h2>
                        <p><strong>Summary:</strong> ${activeReport.summary}</p>
                        <div class="box">${activeReport.findings}</div>`
                      )
                    }
                    className={`flex-1 ${PRIMARY_BTN}`}
                  >
                    <FileDown className="w-4 h-4" />
                    <span>{t.downloadReport}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-lg bg-[#eceae4] dark:bg-[#252a30] hover:bg-[#e0ddd4] dark:hover:bg-[#30363e] text-[#15181b] dark:text-[#f2efe8] text-xs font-semibold"
                  >
                    <Printer className="w-4 h-4" />
                    <span>{t.printReport}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // --- 15. PAYMENTS & RECEIPT ---
  if (activeTab === 'payments') {
    const totalBilled = payments.reduce((s, p) => s + p.totalAmount, 0);
    const totalPaid = payments.reduce((s, p) => s + p.paidAmount, 0);
    const totalDue = payments.reduce((s, p) => s + p.dueAmount, 0);
    const receipt = payments.find((p) => p.id === selectedReceiptId) || null;

    return (
      <div className="space-y-4">
        <div className="border-b border-black/10 dark:border-[#f2efe8]/12 pb-3">
          <h2 className="font-display text-lg font-semibold text-[#15181b] dark:text-[#f2efe8]">
            {t.tabs.payments}
          </h2>
          <p className="text-xs text-[#5d6368] dark:text-[#8f8c85]">UPI · Card · Cash · Instant Receipt</p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className={CARD_CLS}>
            <div className="text-[11px] text-[#5d6368] dark:text-[#8f8c85]">Total Fees</div>
            <div className="text-base font-bold font-mono-tabular text-[#15181b] dark:text-[#f2efe8] mt-0.5">
              ₹{totalBilled.toLocaleString('en-IN')}
            </div>
          </div>
          <div className={CARD_CLS}>
            <div className="text-[11px] text-[#5d6368] dark:text-[#8f8c85]">Paid</div>
            <div className="text-base font-bold font-mono-tabular text-emerald-700 dark:text-[#7fd0a8] mt-0.5">
              ₹{totalPaid.toLocaleString('en-IN')}
            </div>
          </div>
          <div className={CARD_CLS}>
            <div className="text-[11px] text-[#5d6368] dark:text-[#8f8c85]">Remaining</div>
            <div className="text-base font-bold font-mono-tabular text-red-600 dark:text-[#f2937c] mt-0.5">
              ₹{totalDue.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        <div className={`${CARD_CLS} space-y-3`}>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#eceae4] dark:bg-[#111316] rounded-lg">
            {(['UPI', 'Card', 'Cash'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPayMethod(m)}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  payMethod === m
                    ? 'bg-white dark:bg-[#23282e] text-[#15181b] dark:text-[#ecc27a]'
                    : 'text-[#5d6368] dark:text-[#8f8c85]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={async () => {
              await onCreateQuickPayment('OPD Consultation Fee', 400, payMethod);
              showToast('OPD Fee ₹400 paid — Receipt generated!');
            }}
            className={`w-full ${PRIMARY_BTN}`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Pay Standard OPD Fee (₹400 via {payMethod})</span>
          </button>
        </div>

        {statusNotice && <div className={NOTICE_CLS}>{statusNotice}</div>}

        <div className="space-y-2.5">
          {payments.map((p) => (
            <div key={p.id} className={`${CARD_CLS} space-y-2`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#15181b] dark:text-[#f2efe8]">{p.description}</div>
                  <div className="text-xs text-[#5d6368] dark:text-[#8f8c85] font-mono-tabular">
                    Receipt {p.receiptNo} · {p.method} · {p.status.toUpperCase()}
                  </div>
                </div>
                <div className="text-right font-mono-tabular">
                  <div className="text-sm font-bold text-[#15181b] dark:text-[#f2efe8]">
                    ₹{p.totalAmount.toLocaleString('en-IN')}
                  </div>
                  {p.dueAmount > 0 && (
                    <div className="text-[11px] text-red-600 dark:text-[#f2937c]">
                      Due ₹{p.dueAmount.toLocaleString('en-IN')}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {p.dueAmount > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onPayBill(p.id, p.dueAmount, payMethod);
                      setSelectedReceiptId(p.id);
                      showToast(`Paid ₹${p.dueAmount} via ${payMethod}!`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#d99a2b] hover:bg-[#c58922] text-[#0e1012] text-xs font-semibold"
                  >
                    {t.payNow} (₹{p.dueAmount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedReceiptId(p.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#eceae4] dark:bg-[#252a30] hover:bg-[#e0ddd4] dark:hover:bg-[#30363e] text-[#15181b] dark:text-[#f2efe8] text-xs font-medium"
                >
                  View Receipt
                </button>
              </div>
            </div>
          ))}
        </div>

        {receipt && (
          <div className="printable-document p-5 bg-white dark:bg-[#1c2024] border-2 border-[#d99a2b]/50 rounded-xl space-y-2">
            <div className="flex items-center justify-between border-b border-black/10 dark:border-[#f2efe8]/12 pb-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#9a6208] dark:text-[#ecc27a]">
                  AROGYASETU 3D CLINIC · RECEIPT
                </h3>
                <p className="text-xs text-[#5d6368] dark:text-[#8f8c85] font-mono-tabular">{receipt.receiptNo}</p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#15181b] dark:bg-[#d99a2b] text-white dark:text-[#0e1012] text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
            </div>
            <div className="text-xs text-[#3a3f44] dark:text-[#c2beb4] space-y-1 pt-1">
              <p>
                Patient: <strong className="text-[#15181b] dark:text-[#f2efe8]">{receipt.patientName}</strong>
              </p>
              <p>Service: {receipt.description}</p>
              <p className="font-mono-tabular">
                Total: ₹{receipt.totalAmount} · Paid: ₹{receipt.paidAmount} · Due: ₹{receipt.dueAmount} ({receipt.method})
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- 16. SLIP / PARCHI ---
  if (activeTab === 'slip') {
    const activeSlip = slips.find((s) => s.id === selectedSlipId) || slips[0] || null;

    return (
      <div className="space-y-4">
        <div className="border-b border-black/10 dark:border-[#f2efe8]/12 pb-3">
          <h2 className="font-display text-lg font-semibold text-[#15181b] dark:text-[#f2efe8]">
            {t.tabs.slip}
          </h2>
          <p className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
            {lang === 'hi'
              ? 'मरीज का नाम, उम्र, बीमारी, डॉक्टर व सलाह के साथ प्रिंट करने योग्य OPD पर्ची।'
              : 'Official hospital OPD consultation slip ready for direct printing.'}
          </p>
        </div>

        {slips.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {slips.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSlipId(s.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono-tabular font-medium whitespace-nowrap shrink-0 border ${
                  activeSlip?.id === s.id
                    ? 'bg-[#d99a2b] text-[#0e1012] border-[#d99a2b] font-semibold'
                    : 'bg-white dark:bg-[#1c2024] text-[#3a3f44] dark:text-[#c2beb4] border-black/10 dark:border-[#f2efe8]/12'
                }`}
              >
                {s.slipNo}
              </button>
            ))}
          </div>
        )}

        {activeSlip ? (
          <div className="printable-document bg-white dark:bg-[#1c2024] border border-black/15 dark:border-[#f2efe8]/15 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between border-b-2 border-[#d99a2b] pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#9a6208] dark:text-[#ecc27a]">
                  AROGYASETU 3D HOSPITAL
                </h3>
                <p className="text-xs text-[#5d6368] dark:text-[#c2beb4]">Digital OPD Consultation Slip / Parchi</p>
              </div>
              <div className="text-right text-xs font-mono-tabular text-[#5d6368] dark:text-[#8f8c85]">
                <div className="font-bold text-[#15181b] dark:text-[#f2efe8]">{activeSlip.slipNo}</div>
                <div>{new Date().toLocaleDateString('en-IN')}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-[#3a3f44] dark:text-[#c2beb4] bg-[#f7f6f3] dark:bg-[#111316] p-3 rounded-lg">
              <div>
                Name: <strong className="text-[#15181b] dark:text-[#f2efe8]">{activeSlip.familyMemberName}</strong>
              </div>
              <div>
                Age:{' '}
                <strong className="font-mono-tabular text-[#15181b] dark:text-[#f2efe8]">
                  {activeSlip.patientAge} yrs
                </strong>
              </div>
              <div>
                City/Village: <strong className="text-[#15181b] dark:text-[#f2efe8]">{activeSlip.patientCity}</strong>
              </div>
              <div>
                Doctor: <strong className="text-[#15181b] dark:text-[#f2efe8]">{activeSlip.doctorName}</strong>
              </div>
            </div>

            <div className="text-xs">
              <span className="text-[#5d6368] dark:text-[#8f8c85]">Illness / Complaint: </span>
              <strong className="text-[#15181b] dark:text-[#f2efe8]">{activeSlip.illness}</strong>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#9a6208] dark:text-[#ecc27a]">
                Care Plan & Doctor Reference
              </div>
              {activeSlip.medicines.length === 0 ? (
                <p className="text-xs text-[#5d6368] dark:text-[#8f8c85]">Follow general advice below.</p>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-black/10 dark:border-[#f2efe8]/12 text-left text-[#5d6368] dark:text-[#8f8c85]">
                      <th className="py-1.5">Item</th>
                      <th className="py-1.5">Guidance</th>
                      <th className="py-1.5">Timing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeSlip.medicines.map((m, i) => (
                      <tr key={i} className="border-b border-black/5 dark:border-[#f2efe8]/8">
                        <td className="py-1.5 font-medium text-[#15181b] dark:text-[#f2efe8]">{m.name}</td>
                        <td className="py-1.5 text-[#3a3f44] dark:text-[#c2beb4]">{m.dosage}</td>
                        <td className="py-1.5 text-[#5d6368] dark:text-[#8f8c85]">{m.timing}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {activeSlip.advice && (
              <div className="text-xs text-[#3a3f44] dark:text-[#c2beb4] pt-2 border-t border-black/10 dark:border-[#f2efe8]/12">
                <span className="font-semibold text-[#15181b] dark:text-[#f2efe8]">Advice: </span>
                {activeSlip.advice}
              </div>
            )}

            <p className="text-[11px] text-[#5d6368] dark:text-[#8f8c85] italic">{t.disclaimer}</p>

            <button
              type="button"
              onClick={() => window.print()}
              className={`no-print w-full ${PRIMARY_BTN}`}
            >
              <Printer className="w-4 h-4" />
              <span>{t.printSlip}</span>
            </button>
          </div>
        ) : (
          <p className="text-xs text-[#5d6368] dark:text-[#8f8c85] text-center py-4">
            {lang === 'hi'
              ? 'AI डॉक्टर से बात करके "पर्ची बनाएं" दबाएं या नीचे नई पर्ची जोड़ें।'
              : 'Chat with the AI Doctor and tap "Generate OPD Slip", or create one below.'}
          </p>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!slipIllness.trim()) return;
            await onCreateCustomSlip({
              illness: slipIllness.trim(),
              doctorName: HOSPITAL_DOCTORS[0].name,
              medicineText: slipMedicineText.trim() || 'Hydration, Warm Fluids',
              advice: slipAdvice.trim() || 'Rest well and consult a licensed doctor in person.',
            });
            setSlipIllness('');
            setSlipMedicineText('');
            setSlipAdvice('');
            showToast('New OPD Slip created!');
          }}
          className={`${CARD_CLS} space-y-2.5`}
        >
          <div className="text-xs font-semibold text-[#15181b] dark:text-[#f2efe8]">Create New OPD Slip</div>
          <input
            type="text"
            value={slipIllness}
            onChange={(e) => setSlipIllness(e.target.value)}
            placeholder={lang === 'hi' ? 'बीमारी / लक्षण (जैसे बुखार)' : 'Illness / Complaint (e.g. Fever)'}
            className={INPUT_CLS}
          />
          <input
            type="text"
            value={slipMedicineText}
            onChange={(e) => setSlipMedicineText(e.target.value)}
            placeholder="Care items (e.g. ORS, Warm Fluids)"
            className={INPUT_CLS}
          />
          <input
            type="text"
            value={slipAdvice}
            onChange={(e) => setSlipAdvice(e.target.value)}
            placeholder="Doctor Advice"
            className={INPUT_CLS}
          />
          <button type="submit" className={`w-full ${PRIMARY_BTN}`}>
            Generate Slip
          </button>
        </form>
      </div>
    );
  }

  // --- 18. MEDICINE REMINDERS ---
  if (activeTab === 'reminders') {
    return (
      <div className="space-y-4">
        <div className="border-b border-black/10 dark:border-[#f2efe8]/12 pb-3">
          <h2 className="font-display text-lg font-semibold text-[#15181b] dark:text-[#f2efe8]">
            {t.tabs.reminders}
          </h2>
          <p className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
            {lang === 'hi'
              ? 'दवा खाने का समय याद दिलाने के लिए अलर्ट सेट करें।'
              : 'Daily medication schedule & dose tracking.'}
          </p>
        </div>

        {statusNotice && <div className={NOTICE_CLS}>{statusNotice}</div>}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!remMedName.trim()) return;
            await onAddReminder({
              medicineName: remMedName.trim(),
              dosage: remDosage.trim() || '1 Tablet',
              timeLabel: remTime.trim() || 'Subah 8:00 AM',
            });
            setRemMedName('');
            showToast('Medicine reminder saved!');
          }}
          className={`${CARD_CLS} space-y-2.5`}
        >
          <input
            type="text"
            value={remMedName}
            onChange={(e) => setRemMedName(e.target.value)}
            placeholder={lang === 'hi' ? 'दवा का नाम (डॉक्टर द्वारा लिखी गई)' : 'Medicine Name (as prescribed)'}
            className={INPUT_CLS}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={remDosage}
              onChange={(e) => setRemDosage(e.target.value)}
              placeholder="Dosage"
              className={INPUT_CLS}
            />
            <input
              type="text"
              value={remTime}
              onChange={(e) => setRemTime(e.target.value)}
              placeholder="Subah 8 baje"
              className={INPUT_CLS}
            />
          </div>
          <button type="submit" className={`w-full ${PRIMARY_BTN}`}>
            <Bell className="w-3.5 h-3.5" />
            <span>Add Reminder</span>
          </button>
        </form>

        <div className="space-y-2">
          {reminders.length === 0 ? (
            <p className="text-xs text-[#5d6368] dark:text-[#8f8c85] text-center py-6">{t.noDataYet}</p>
          ) : (
            reminders.map((rem) => (
              <div key={rem.id} className={`${CARD_CLS} flex items-center justify-between gap-3`}>
                <div>
                  <div
                    className={`text-sm font-semibold ${
                      rem.takenToday
                        ? 'line-through text-[#8f8c85]'
                        : 'text-[#15181b] dark:text-[#f2efe8]'
                    }`}
                  >
                    {rem.medicineName}
                  </div>
                  <div className="text-xs text-[#5d6368] dark:text-[#8f8c85] flex items-center gap-1.5 mt-0.5">
                    <Clock className="w-3 h-3" />
                    <span>
                      {rem.timeLabel} · {rem.dosage} · {rem.familyMemberName}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onToggleReminderTaken(rem)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                    rem.takenToday
                      ? 'bg-[#7fd0a8]/20 text-emerald-800 dark:text-[#7fd0a8]'
                      : 'bg-[#15181b] dark:bg-[#d99a2b] text-white dark:text-[#0e1012]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{rem.takenToday ? 'Taken' : 'Mark Taken'}</span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // --- 19. FAMILY ACCOUNT ---
  if (activeTab === 'family') {
    return (
      <div className="space-y-4">
        <div className="border-b border-black/10 dark:border-[#f2efe8]/12 pb-3">
          <h2 className="font-display text-lg font-semibold text-[#15181b] dark:text-[#f2efe8]">
            {t.tabs.family}
          </h2>
          <p className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
            {lang === 'hi'
              ? 'एक खाते में पूरे परिवार (पापा, मम्मी, बच्चे) का अलग-अलग मेडिकल इतिहास।'
              : 'Separate history, slips, and appointments for every family member.'}
          </p>
        </div>

        {statusNotice && <div className={NOTICE_CLS}>{statusNotice}</div>}

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => onSelectFamilyMember(null)}
            className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-colors ${
              activeMember === null
                ? 'border-[#d99a2b] bg-[#d99a2b]/15'
                : 'border-black/10 dark:border-[#f2efe8]/12 bg-[#faf9f6] dark:bg-[#1c2024]'
            }`}
          >
            <div>
              <div className="text-sm font-semibold text-[#15181b] dark:text-[#f2efe8]">{profile.name} (Self)</div>
              <div className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
                Age {profile.age} · {profile.city}
              </div>
            </div>
            {activeMember === null && (
              <span className="text-xs font-semibold text-[#9a6208] dark:text-[#ecc27a]">Active</span>
            )}
          </button>

          {familyMembers.map((fm) => (
            <button
              key={fm.id}
              type="button"
              onClick={() => onSelectFamilyMember(fm)}
              className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-colors ${
                activeMember?.id === fm.id
                  ? 'border-[#d99a2b] bg-[#d99a2b]/15'
                  : 'border-black/10 dark:border-[#f2efe8]/12 bg-[#faf9f6] dark:bg-[#1c2024]'
              }`}
            >
              <div>
                <div className="text-sm font-semibold text-[#15181b] dark:text-[#f2efe8]">
                  {fm.name} ({fm.relation})
                </div>
                <div className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
                  Age {fm.age} · {fm.gender}
                </div>
              </div>
              {activeMember?.id === fm.id && (
                <span className="text-xs font-semibold text-[#9a6208] dark:text-[#ecc27a]">Active</span>
              )}
            </button>
          ))}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!famName.trim()) return;
            await onAddFamilyMember({
              name: famName.trim(),
              relation: famRelation,
              age: Math.max(0, Math.min(120, Number(famAge) || 30)),
              gender: famGender,
            });
            setFamName('');
            showToast('Family member added!');
          }}
          className={`${CARD_CLS} space-y-3`}
        >
          <div className="text-xs font-semibold text-[#15181b] dark:text-[#f2efe8] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#9a6208] dark:text-[#ecc27a]" />
            <span>Add Family Member</span>
          </div>
          <input
            type="text"
            value={famName}
            onChange={(e) => setFamName(e.target.value)}
            placeholder="Member Full Name"
            className={INPUT_CLS}
          />
          <div className="grid grid-cols-3 gap-2">
            <select value={famRelation} onChange={(e) => setFamRelation(e.target.value)} className={INPUT_CLS}>
              <option value="Papa">Papa</option>
              <option value="Mummy">Mummy</option>
              <option value="Child">Child</option>
              <option value="Spouse">Spouse</option>
              <option value="Sibling">Sibling</option>
            </select>
            <input
              type="number"
              min={0}
              max={120}
              value={famAge}
              onChange={(e) => setFamAge(e.target.value)}
              placeholder="Age"
              className={`${INPUT_CLS} font-mono-tabular`}
            />
            <select
              value={famGender}
              onChange={(e) => setFamGender(e.target.value as typeof famGender)}
              className={INPUT_CLS}
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <button type="submit" className={`w-full ${PRIMARY_BTN}`}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add Member</span>
          </button>
        </form>
      </div>
    );
  }

  // --- 20. VIDEO CALL WITH DOCTOR ---
  if (activeTab === 'video') {
    return (
      <div className="space-y-4">
        <div className="border-b border-black/10 dark:border-[#f2efe8]/12 pb-3">
          <h2 className="font-display text-lg font-semibold text-[#15181b] dark:text-[#f2efe8]">
            {t.tabs.video}
          </h2>
          <p className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
            {lang === 'hi'
              ? 'घर बैठे 3D क्लिनिक रूम में डॉक्टर से वीडियो परामर्श करें।'
              : 'Live home tele-consultation connected to the 3D Hospital Room.'}
          </p>
        </div>

        <div className="rounded-2xl bg-[#0e1012] text-[#f2efe8] overflow-hidden border border-[#f2efe8]/12">
          <div className="aspect-video relative flex items-center justify-center bg-[#090b0d]">
            {callActive ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${camMuted ? 'opacity-10' : 'opacity-100'}`}
                />
                <div className="absolute top-3 left-3 bg-[#15181b]/90 border border-[#f2efe8]/15 px-3 py-1.5 rounded-lg text-xs">
                  Connected: Dr. Aarav Sharma (OPD-101)
                </div>
              </>
            ) : (
              <div className="text-center p-6 space-y-2">
                <Video className="w-10 h-10 text-[#ecc27a] mx-auto" />
                <p className="text-sm font-medium">Dr. Aarav Sharma is available in 3D Room 101</p>
                <p className="text-xs text-[#8f8c85]">Start video tele-consult from home</p>
              </div>
            )}
          </div>

          {callError && <p className="px-4 py-2 text-xs text-[#ecc27a] bg-[#171a1d]">{callError}</p>}

          <div className="p-3.5 flex items-center justify-center gap-2.5 bg-[#15181b]">
            {!callActive ? (
              <button
                type="button"
                onClick={startVideoCall}
                className="px-5 py-2.5 rounded-xl bg-[#d99a2b] hover:bg-[#c58922] text-[#0e1012] text-xs font-semibold flex items-center gap-2"
              >
                <Video className="w-4 h-4" />
                <span>Start Video Call</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleCallMic}
                  className="p-2.5 rounded-xl bg-[#23282e] hover:bg-[#2f353d] text-[#f2efe8]"
                >
                  {micMuted ? <MicOff className="w-4 h-4 text-[#f2937c]" /> : <Mic className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleCam}
                  className="p-2.5 rounded-xl bg-[#23282e] hover:bg-[#2f353d] text-[#f2efe8]"
                >
                  {camMuted ? <VideoOff className="w-4 h-4 text-[#f2937c]" /> : <Video className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={endVideoCall}
                  className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                >
                  End Call
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- 22. DOCTOR RATING ---
  return (
    <div className="space-y-4">
      <div className="border-b border-black/10 dark:border-[#f2efe8]/12 pb-3">
        <h2 className="font-display text-lg font-semibold text-[#15181b] dark:text-[#f2efe8]">
          {t.tabs.rating}
        </h2>
        <p className="text-xs text-[#5d6368] dark:text-[#8f8c85]">
          {lang === 'hi' ? 'चेकअप के बाद डॉक्टर को स्टार रेटिंग दें।' : 'Share your post-checkup doctor feedback.'}
        </p>
      </div>

      {statusNotice && <div className={NOTICE_CLS}>{statusNotice}</div>}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await onSubmitRating({
            doctorId: rateDocId,
            stars: rateStars,
            comment: rateComment.trim(),
          });
          setRateComment('');
          showToast('Thank you for rating your doctor!');
        }}
        className={`${CARD_CLS} space-y-3`}
      >
        <select value={rateDocId} onChange={(e) => setRateDocId(e.target.value)} className={INPUT_CLS}>
          {HOSPITAL_DOCTORS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.specialty})
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRateStars(n)}
              className="p-1.5 rounded-lg hover:bg-[#d99a2b]/15 transition-colors"
              aria-label={`${n} Stars`}
            >
              <Star
                className={`w-6 h-6 ${
                  n <= rateStars
                    ? 'fill-[#d99a2b] text-[#d99a2b]'
                    : 'text-black/20 dark:text-[#f2efe8]/20'
                }`}
              />
            </button>
          ))}
          <span className="text-xs font-mono-tabular font-semibold text-[#15181b] dark:text-[#f2efe8] ml-2">
            {rateStars} / 5
          </span>
        </div>

        <textarea
          value={rateComment}
          onChange={(e) => setRateComment(e.target.value)}
          rows={2}
          maxLength={350}
          placeholder={lang === 'hi' ? 'अपना अनुभव लिखें...' : 'Write your consultation experience...'}
          className={INPUT_CLS}
        />

        <button type="submit" className={`w-full ${PRIMARY_BTN}`}>
          Submit Rating
        </button>
      </form>

      <div className="space-y-2">
        {ratings.map((r) => (
          <div key={r.id} className={`${CARD_CLS} space-y-1`}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#15181b] dark:text-[#f2efe8]">{r.doctorName}</span>
              <span className="font-mono-tabular text-[#9a6208] dark:text-[#ecc27a] font-bold">{r.stars} ★</span>
            </div>
            {r.comment && <p className="text-xs text-[#3a3f44] dark:text-[#c2beb4]">{r.comment}</p>}
            <p className="text-[11px] text-[#5d6368] dark:text-[#8f8c85]">By {r.patientName}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
