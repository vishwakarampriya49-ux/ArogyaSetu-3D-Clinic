import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Stethoscope,
  Users,
  IndianRupee,
  BedDouble,
  Send,
  MessageSquare,
} from 'lucide-react';
import {
  HOSPITAL_DOCTORS,
  type AdmissionRecord,
  type AppointmentRecord,
  type ConsultationRecord,
  type EmergencyAlertRecord,
  type Language,
  type PaymentRecord,
} from '../types';

interface DoctorDeskViewProps {
  lang: Language;
  doctorName: string;
  appointments: AppointmentRecord[];
  consultations: ConsultationRecord[];
  admissions: AdmissionRecord[];
  onUpdateAppointmentStatus: (id: string, status: 'completed' | 'cancelled') => Promise<void>;
  onDischargeAdmission: (id: string) => Promise<void>;
  onDoctorReplyToPatient: (payload: {
    targetOwnerUid: string;
    familyMemberId: string;
    familyMemberName: string;
    patientName: string;
    doctorReply: string;
  }) => Promise<void>;
}

export const DoctorDeskView: React.FC<DoctorDeskViewProps> = ({
  lang,
  doctorName,
  appointments,
  consultations,
  admissions,
  onUpdateAppointmentStatus,
  onDischargeAdmission,
  onDoctorReplyToPatient,
}) => {
  // Group patients by ownerUid + familyMemberName (Step 9: All Patients List -> Click -> Chat History + Doctor Reply!)
  const patientGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        ownerUid: string;
        familyMemberId: string;
        familyMemberName: string;
        patientName: string;
        latestCondition: string;
        messages: ConsultationRecord[];
      }
    >();

    for (const c of consultations) {
      const key = `${c.ownerUid}__${c.familyMemberId}`;
      const existing = map.get(key);
      if (existing) {
        existing.messages.push(c);
        existing.latestCondition = c.possibleCondition;
      } else {
        map.set(key, {
          key,
          ownerUid: c.ownerUid,
          familyMemberId: c.familyMemberId,
          familyMemberName: c.familyMemberName,
          patientName: c.patientName,
          latestCondition: c.possibleCondition,
          messages: [c],
        });
      }
    }
    return Array.from(map.values());
  }, [consultations]);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const activePatient =
    patientGroups.find((g) => g.key === selectedKey) || patientGroups[0] || null;

  const handleSendDoctorReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatient || !replyText.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      await onDoctorReplyToPatient({
        targetOwnerUid: activePatient.ownerUid,
        familyMemberId: activePatient.familyMemberId,
        familyMemberName: activePatient.familyMemberName,
        patientName: activePatient.patientName,
        doctorReply: replyText.trim(),
      });
      setReplyText('');
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="space-y-8 text-[#15181b] dark:text-[#f2efe8]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 dark:border-[#f2efe8]/12 pb-4">
        <div>
          <p className="text-xs font-mono-tabular text-[#9a6208] dark:text-[#ecc27a]">
            DOCTOR PORTAL · SEATED AT OPD DESK
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-normal mt-1">{doctorName}</h1>
        </div>
        <div className="text-xs text-[#5d6368] dark:text-[#c2beb4] font-mono-tabular">
          {patientGroups.length} Patients · {appointments.filter((a) => a.status === 'scheduled').length} Scheduled
        </div>
      </div>

      {/* STEP 9: Patient List -> Click -> View Chat History -> Doctor Writes Direct Reply */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: All Patients List */}
        <div className="lg:col-span-4 bg-white dark:bg-[#171a1d] border border-black/10 dark:border-[#f2efe8]/12 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-black/10 dark:border-[#f2efe8]/12 text-xs font-mono-tabular text-[#5d6368] dark:text-[#ecc27a]">
            {lang === 'hi' ? 'सभी मरीजों की सूची' : 'ALL PATIENTS LIST'} ({patientGroups.length})
          </div>
          {patientGroups.length === 0 ? (
            <p className="p-5 text-xs text-[#8f8c85]">
              {lang === 'hi' ? 'अभी किसी मरीज की चैट नहीं है।' : 'No patient consultations recorded yet.'}
            </p>
          ) : (
            <div className="divide-y divide-black/5 dark:divide-[#f2efe8]/10 max-h-[420px] overflow-y-auto clinic-scroll">
              {patientGroups.map((pg) => (
                <button
                  key={pg.key}
                  type="button"
                  onClick={() => setSelectedKey(pg.key)}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    activePatient?.key === pg.key
                      ? 'bg-[#d99a2b]/15'
                      : 'hover:bg-black/5 dark:hover:bg-[#1d2125]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{pg.familyMemberName}</span>
                    <span className="text-[11px] font-mono-tabular text-[#8f8c85]">
                      {pg.messages.length} chats
                    </span>
                  </div>
                  <div className="text-xs text-[#5d6368] dark:text-[#c2beb4] mt-0.5 truncate">
                    {pg.latestCondition}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Selected Patient Chat History + Direct Doctor Reply */}
        <div className="lg:col-span-8 bg-white dark:bg-[#171a1d] border border-black/10 dark:border-[#f2efe8]/12 rounded-2xl flex flex-col min-h-[380px] max-h-[500px]">
          <div className="px-4 py-3 border-b border-black/10 dark:border-[#f2efe8]/12 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <MessageSquare className="w-4 h-4 text-[#d99a2b]" />
              <span>
                {activePatient
                  ? `${activePatient.familyMemberName} — Chat History`
                  : 'Select a patient to view chat history'}
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto clinic-scroll p-4 space-y-3">
            {!activePatient ? (
              <p className="text-xs text-[#8f8c85] text-center py-12">
                Click any patient from the list to review their symptoms and respond directly.
              </p>
            ) : (
              activePatient.messages.map((m) => (
                <div key={m.id} className="space-y-2 border-b border-black/5 dark:border-[#f2efe8]/8 pb-3">
                  <div className="text-xs text-[#5d6368] dark:text-[#c2beb4]">
                    <span className="font-semibold text-[#15181b] dark:text-[#f2efe8]">
                      {m.familyMemberName}:
                    </span>{' '}
                    {m.userMessage}
                  </div>
                  <div className="text-xs bg-[#f7f6f3] dark:bg-[#1c2024] p-3 rounded-xl">
                    <span className="font-semibold text-[#9a6208] dark:text-[#ecc27a]">
                      {m.doctorName}:
                    </span>{' '}
                    {m.aiReply}
                  </div>
                </div>
              ))
            )}
          </div>

          {activePatient && (
            <form
              onSubmit={handleSendDoctorReply}
              className="p-3 border-t border-black/10 dark:border-[#f2efe8]/12 flex items-center gap-2"
            >
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'डॉक्टर का सीधा जवाब लिखें...'
                    : 'Write your direct clinical advice to this patient...'
                }
                maxLength={1500}
                className="flex-1 px-3.5 py-2.5 text-sm bg-transparent border border-black/15 dark:border-[#f2efe8]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#d99a2b]"
              />
              <button
                type="submit"
                disabled={sendingReply || !replyText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#d99a2b] hover:bg-[#ecc27a] text-[#0e1012] text-xs font-bold disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Reply</span>
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Appointments Queue */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold">
          {lang === 'hi' ? 'अपॉइंटमेंट कतार' : 'Scheduled Appointment Queue'}
        </h2>
        {appointments.length === 0 ? (
          <p className="text-xs text-[#8f8c85] p-4 bg-white dark:bg-[#171a1d] border border-black/10 dark:border-[#f2efe8]/12 rounded-xl">
            No appointments scheduled yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {appointments.map((appt) => (
              <div
                key={appt.id}
                className="p-4 bg-white dark:bg-[#171a1d] border border-black/10 dark:border-[#f2efe8]/12 rounded-xl flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#8f8c85]">
                    <span className="font-mono-tabular">
                      {appt.date} · {appt.timeSlot}
                    </span>
                    <span className="font-semibold text-[#15181b] dark:text-[#ecc27a]">{appt.status}</span>
                  </div>
                  <div className="text-sm font-bold mt-1">{appt.familyMemberName}</div>
                  <div className="text-xs text-[#5d6368] dark:text-[#c2beb4] mt-0.5">
                    Account: {appt.patientName} · {appt.doctorName}
                  </div>
                </div>

                {appt.status === 'scheduled' && (
                  <div className="flex items-center gap-2 pt-2 border-t border-black/5 dark:border-[#f2efe8]/10">
                    <button
                      type="button"
                      onClick={() => void onUpdateAppointmentStatus(appt.id, 'completed')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#d99a2b] hover:bg-[#ecc27a] text-[#0e1012] text-xs font-bold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Complete</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onUpdateAppointmentStatus(appt.id, 'cancelled')}
                      className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg bg-[#f2937c]/20 text-red-700 dark:text-[#f2937c] text-xs font-semibold"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Admitted Ward Patients */}
      {admissions.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold">Admitted Ward Patients</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {admissions.map((ad) => (
              <div
                key={ad.id}
                className="p-4 bg-white dark:bg-[#171a1d] border border-black/10 dark:border-[#f2efe8]/12 rounded-xl flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold">
                    {ad.familyMemberName} · Bed {ad.bedNumber}
                  </div>
                  <div className="text-xs text-[#8f8c85] font-mono-tabular">
                    {ad.wardType} Ward · {ad.days} days · {ad.status}
                  </div>
                </div>
                {ad.status === 'admitted' && (
                  <button
                    type="button"
                    onClick={() => void onDischargeAdmission(ad.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#15181b] dark:bg-[#f2efe8] text-[#f2efe8] dark:text-[#0e1012] text-xs font-semibold"
                  >
                    Discharge
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface AdminDashboardViewProps {
  lang: Language;
  appointments: AppointmentRecord[];
  admissions: AdmissionRecord[];
  payments: PaymentRecord[];
  consultations: ConsultationRecord[];
  emergencies: EmergencyAlertRecord[];
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  lang,
  appointments,
  admissions,
  payments,
  consultations,
  emergencies,
}) => {
  const uniquePatients = new Set([
    ...consultations.map((c) => c.patientName),
    ...appointments.map((a) => a.patientName),
    ...payments.map((p) => p.patientName),
  ]).size;

  const totalCollected = payments.reduce((sum, p) => sum + p.paidAmount, 0);
  const totalPending = payments.reduce((sum, p) => sum + p.dueAmount, 0);
  const activeBeds = admissions.filter((a) => a.status === 'admitted').length;

  return (
    <div className="space-y-6 text-[#15181b] dark:text-[#f2efe8]">
      <div className="border-b border-black/10 dark:border-[#f2efe8]/12 pb-4">
        <p className="text-xs font-mono-tabular text-[#9a6208] dark:text-[#ecc27a]">
          HOSPITAL OPERATIONS CONSOLE
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-normal mt-1">
          {lang === 'hi' ? 'हॉस्पिटल एडमिन डैशबोर्ड' : 'ArogyaSetu Hospital Admin'}
        </h1>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 bg-white dark:bg-[#171a1d] border border-black/10 dark:border-[#f2efe8]/12 rounded-xl">
          <div className="flex items-center justify-between text-xs text-[#8f8c85]">
            <span>Doctors On Duty</span>
            <Stethoscope className="w-4 h-4 text-[#d99a2b]" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular mt-2">{HOSPITAL_DOCTORS.length}</div>
        </div>

        <div className="p-4 bg-white dark:bg-[#171a1d] border border-black/10 dark:border-[#f2efe8]/12 rounded-xl">
          <div className="flex items-center justify-between text-xs text-[#8f8c85]">
            <span>Patients Served</span>
            <Users className="w-4 h-4 text-[#d99a2b]" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular mt-2">{Math.max(uniquePatients, 1)}</div>
        </div>

        <div className="p-4 bg-white dark:bg-[#171a1d] border border-black/10 dark:border-[#f2efe8]/12 rounded-xl">
          <div className="flex items-center justify-between text-xs text-[#8f8c85]">
            <span>Revenue Collected</span>
            <IndianRupee className="w-4 h-4 text-[#7fd0a8]" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-[#0f766e] dark:text-[#7fd0a8] mt-2">
            ₹{totalCollected.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-[#8f8c85] font-mono-tabular mt-0.5">
            Pending ₹{totalPending.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-[#171a1d] border border-black/10 dark:border-[#f2efe8]/12 rounded-xl">
          <div className="flex items-center justify-between text-xs text-[#8f8c85]">
            <span>Active Ward Beds</span>
            <BedDouble className="w-4 h-4 text-[#d99a2b]" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular mt-2">{activeBeds}</div>
        </div>
      </div>

      {/* Doctors Roster */}
      <div className="bg-white dark:bg-[#171a1d] border border-black/10 dark:border-[#f2efe8]/12 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-black/10 dark:border-[#f2efe8]/12 text-sm font-bold">
          Active Hospital Doctors
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-black/5 dark:bg-[#1c2024] text-[#8f8c85]">
              <tr>
                <th className="px-4 py-2.5">Doctor ID</th>
                <th className="px-4 py-2.5">Name</th>
                <th className="px-4 py-2.5">Specialty</th>
                <th className="px-4 py-2.5">Room</th>
                <th className="px-4 py-2.5 text-right">OPD Fee</th>
              </tr>
            </thead>
            <tbody>
              {HOSPITAL_DOCTORS.map((d) => (
                <tr key={d.id} className="border-t border-black/5 dark:border-[#f2efe8]/10">
                  <td className="px-4 py-2.5 font-mono-tabular">{d.id}</td>
                  <td className="px-4 py-2.5 font-semibold">{d.name}</td>
                  <td className="px-4 py-2.5 text-[#5d6368] dark:text-[#c2beb4]">{d.specialty}</td>
                  <td className="px-4 py-2.5 font-mono-tabular text-[#8f8c85]">{d.roomNo}</td>
                  <td className="px-4 py-2.5 font-mono-tabular text-right font-semibold">₹{d.fee}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {emergencies.length > 0 && (
        <div className="bg-white dark:bg-[#171a1d] border border-[#f2937c]/40 rounded-2xl p-4 space-y-2">
          <h3 className="text-sm font-bold text-red-600 dark:text-[#f2937c]">Emergency SOS Dispatch Log</h3>
          {emergencies.map((em) => (
            <div key={em.id} className="text-xs flex justify-between gap-3 py-1.5 border-t border-black/5 dark:border-[#f2efe8]/10">
              <span>
                <strong>{em.patientName}</strong> ({em.mobile}) — {em.locationText}
              </span>
              <span className="font-mono-tabular text-red-600 dark:text-[#f2937c] font-semibold">
                {em.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
