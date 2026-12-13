import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  LogOut,
  Mic,
  History,
  Calendar,
  BedDouble,
  FileText,
  CreditCard,
  ClipboardList,
  Bell,
  Users,
  Video,
  Star,
  Sun,
  Moon,
  ArrowUp,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { TRANSLATIONS } from './i18n';
import {
  HOSPITAL_DOCTORS,
  WARD_RATES,
  type AdmissionRecord,
  type AppointmentRecord,
  type ConsultationRecord,
  type DoctorRatingRecord,
  type EmergencyAlertRecord,
  type FamilyMember,
  type Language,
  type MedicalReportRecord,
  type MedicineItem,
  type MedicineReminderRecord,
  type PaymentRecord,
  type PortalRole,
  type PrescriptionSlipRecord,
  type SidebarTab,
  type UserProfile,
} from './types';
import { LoginPortal } from './components/LoginPortal';
import { HospitalViewport3D } from './components/HospitalViewport3D';
import { VoiceConsultPanel } from './components/VoiceConsultPanel';
import { ClinicalModules } from './components/ClinicalModules';
import { DoctorDeskView, AdminDashboardView } from './components/DoctorAdminViews';
import { EmergencyModal } from './components/EmergencyModal';

type TopSection = 'clinic' | 'records' | 'doctor' | 'admin';

const ADMIN_EMAIL = 'shanikumer528@gmail.com';

export default function App() {
  const [lang, setLang] = useState<Language>('hinglish');
  const t = TRANSLATIONS[lang];

  // CORE Architectural Theme (Dark default matching CORE, toggleable to Light)
  const [darkMode, setDarkMode] = useState(true);

  // Auth & Profile state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [enteredClinic, setEnteredClinic] = useState(false);
  const [activePortal, setActivePortal] = useState<PortalRole>('patient');
  const [topSection, setTopSection] = useState<TopSection>('clinic');
  const [activeTab, setActiveTab] = useState<SidebarTab>('history');

  // 3D Scene & Scroll Stage reactive state
  const scrollStageRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [entryTriggerKey, setEntryTriggerKey] = useState(0);
  const [patientSpeaking, setPatientSpeaking] = useState(false);
  const [doctorSpeaking, setDoctorSpeaking] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);

  // Domain Records
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [activeMember, setActiveMember] = useState<FamilyMember | null>(null);
  const [consultations, setConsultations] = useState<ConsultationRecord[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>([]);
  const [reports, setReports] = useState<MedicalReportRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [slips, setSlips] = useState<PrescriptionSlipRecord[]>([]);
  const [reminders, setReminders] = useState<MedicineReminderRecord[]>([]);
  const [ratings, setRatings] = useState<DoctorRatingRecord[]>([]);
  const [emergencies, setEmergencies] = useState<EmergencyAlertRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const isSuperAdmin = Boolean(
    firebaseUser?.email === ADMIN_EMAIL && firebaseUser?.emailVerified
  );

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Scroll-driven 3D camera progress (0% -> 50% -> 100%) across the tall 3D stage
  useEffect(() => {
    if (!enteredClinic || topSection !== 'clinic') {
      return;
    }

    const updateProgress = () => {
      const stage = scrollStageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const viewportH = window.innerHeight - 98;
      const maxScroll = Math.max(1, stage.offsetHeight - viewportH);
      const scrolled = Math.max(0, 98 - rect.top);
      const next = Math.max(0, Math.min(1, scrolled / maxScroll));
      setScrollProgress(next);
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, [enteredClinic, topSection]);

  const handleJumpScroll = useCallback((target01: number) => {
    const stage = scrollStageRef.current;
    if (!stage) return;
    const viewportH = window.innerHeight - 98;
    const maxScroll = Math.max(1, stage.offsetHeight - viewportH);
    const stageTop = stage.getBoundingClientRect().top + window.scrollY - 98;
    const targetY = Math.max(0, stageTop + target01 * maxScroll);
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  }, []);

  // 1. Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const snap = await getDoc(doc(db, 'users', user.uid));
          if (snap.exists()) {
            const loaded = snap.data() as UserProfile;
            setProfile(loaded);
          } else {
            setProfile(null);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }
      } else {
        setProfile(null);
        setEnteredClinic(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // 2. Load clinical collections safely scoped by ownerUid (or full hospital for verified Admin/Staff)
  const loadClinicData = useCallback(
    async (uid: string, loadAllHospital: boolean) => {
      setDataLoading(true);
      const scopedQuery = (colName: string) =>
        loadAllHospital
          ? query(collection(db, colName), limit(50))
          : query(collection(db, colName), where('ownerUid', '==', uid), limit(50));

      const fetchCol = async (colName: string, q: ReturnType<typeof query>) => {
        try {
          return await getDocs(q);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, colName);
          throw err;
        }
      };

      try {
        const [
          famSnap,
          consSnap,
          apptSnap,
          admSnap,
          repSnap,
          paySnap,
          slipSnap,
          remSnap,
          rateSnap,
          emSnap,
        ] = await Promise.all([
          fetchCol('familyMembers', query(collection(db, 'familyMembers'), where('ownerUid', '==', uid), limit(20))),
          fetchCol('consultations', scopedQuery('consultations')),
          fetchCol('appointments', scopedQuery('appointments')),
          fetchCol('admissions', scopedQuery('admissions')),
          fetchCol('reports', scopedQuery('reports')),
          fetchCol('payments', scopedQuery('payments')),
          fetchCol('slips', scopedQuery('slips')),
          fetchCol('reminders', query(collection(db, 'reminders'), where('ownerUid', '==', uid), limit(30))),
          fetchCol(
            'ratings',
            query(collection(db, 'ratings'), where('stars', '>=', 1), where('stars', '<=', 5), limit(30))
          ),
          fetchCol('emergencies', scopedQuery('emergencies')),
        ]);

        setFamilyMembers(famSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FamilyMember, 'id'>) })));
        setConsultations(consSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ConsultationRecord, 'id'>) })));
        setAppointments(apptSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppointmentRecord, 'id'>) })));
        setAdmissions(admSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdmissionRecord, 'id'>) })));
        setReports(repSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MedicalReportRecord, 'id'>) })));
        setPayments(paySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) })));
        setSlips(slipSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PrescriptionSlipRecord, 'id'>) })));
        setReminders(remSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MedicineReminderRecord, 'id'>) })));
        setRatings(rateSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DoctorRatingRecord, 'id'>) })));
        setEmergencies(emSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EmergencyAlertRecord, 'id'>) })));
      } finally {
        setDataLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (authReady && firebaseUser && enteredClinic) {
      const fetchAll =
        isSuperAdmin &&
        (activePortal === 'admin' ||
          activePortal === 'doctor' ||
          topSection === 'admin' ||
          topSection === 'doctor');
      void loadClinicData(firebaseUser.uid, fetchAll);
    }
  }, [authReady, firebaseUser, enteredClinic, isSuperAdmin, activePortal, topSection, loadClinicData]);

  // 3. Complete Onboarding & Save User Profile
  const handleCompleteOnboarding = async (data: {
    name: string;
    age: number;
    city: string;
    mobile: string;
    portalMode: PortalRole;
    doctorId?: string;
    specialty?: string;
  }) => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    const userRef = doc(db, 'users', uid);

    try {
      const existingSnap = await getDoc(userRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as UserProfile;
        await updateDoc(userRef, {
          name: data.name,
          age: data.age,
          city: data.city,
          mobile: data.mobile,
          doctorId: data.doctorId || existingData.doctorId || '',
          specialty: data.specialty || existingData.specialty || '',
          otpVerified: true,
          updatedAt: serverTimestamp(),
        });
        setProfile({
          ...existingData,
          name: data.name,
          age: data.age,
          city: data.city,
          mobile: data.mobile,
          doctorId: data.doctorId || existingData.doctorId,
          specialty: data.specialty || existingData.specialty,
          otpVerified: true,
        });
      } else {
        const safeDbRole: PortalRole = isSuperAdmin && data.portalMode === 'admin' ? 'admin' : 'patient';
        const newProfile = {
          uid,
          name: data.name,
          age: data.age,
          city: data.city,
          mobile: data.mobile,
          email: firebaseUser.email || '',
          role: safeDbRole,
          doctorId: data.doctorId || '',
          specialty: data.specialty || '',
          otpVerified: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newProfile);
        setProfile({ ...newProfile, role: safeDbRole });
      }

      setActivePortal(data.portalMode);
      setTopSection(
        data.portalMode === 'admin' ? 'admin' : data.portalMode === 'doctor' ? 'doctor' : 'clinic'
      );
      setEnteredClinic(true);
      setEntryTriggerKey((k) => k + 1);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  };

  // Filtered consultations by active Family Member
  const activeMemberName = activeMember ? activeMember.name : profile?.name || 'Patient';
  const activeMemberId = activeMember ? activeMember.id : 'self';
  const activeDoctorName = activePortal === 'doctor' ? profile?.name || HOSPITAL_DOCTORS[0].name : HOSPITAL_DOCTORS[0].name;

  const memberConsultations = useMemo(
    () =>
      consultations.filter(
        (c) => c.familyMemberId === activeMemberId || (!activeMember && c.familyMemberId === 'self')
      ),
    [consultations, activeMemberId, activeMember]
  );

  // Firestore Write Handlers
  const handleSaveConsultation = async (payload: {
    userMessage: string;
    aiReply: string;
    detectedLanguage: Language;
    possibleCondition: string;
    urgencyLevel: 'routine' | 'moderate' | 'urgent';
    suggestedMedicines: MedicineItem[];
    smartFollowUps: string[];
  }) => {
    if (!firebaseUser || !profile) return;
    const todayKey = new Date().toISOString().slice(0, 10);
    const record = {
      ownerUid: firebaseUser.uid,
      familyMemberId: activeMemberId,
      familyMemberName: activeMemberName,
      patientName: profile.name,
      doctorName: HOSPITAL_DOCTORS[0].name,
      dateKey: todayKey,
      userMessage: payload.userMessage.slice(0, 2000),
      aiReply: payload.aiReply.slice(0, 4000),
      language: payload.detectedLanguage,
      possibleCondition: payload.possibleCondition.slice(0, 200),
      urgencyLevel: payload.urgencyLevel,
      suggestedMedicines: payload.suggestedMedicines.slice(0, 10),
      smartFollowUps: payload.smartFollowUps.slice(0, 6),
      createdAt: serverTimestamp(),
    };

    try {
      const ref = await addDoc(collection(db, 'consultations'), record);
      setConsultations((prev) => [...prev, { id: ref.id, ...record }]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'consultations');
    }
  };

  // Step 9: Doctor Direct Reply into Patient's Chat History
  const handleDoctorReplyToPatient = async (payload: {
    targetOwnerUid: string;
    familyMemberId: string;
    familyMemberName: string;
    patientName: string;
    doctorReply: string;
  }) => {
    if (!firebaseUser || !profile) return;
    const todayKey = new Date().toISOString().slice(0, 10);
    const record = {
      ownerUid: payload.targetOwnerUid,
      familyMemberId: payload.familyMemberId,
      familyMemberName: payload.familyMemberName,
      patientName: payload.patientName,
      doctorName: activeDoctorName,
      dateKey: todayKey,
      userMessage: '[Doctor Direct Clinical Reply]',
      aiReply: payload.doctorReply.slice(0, 4000),
      language: lang,
      possibleCondition: 'Doctor Direct Reply',
      urgencyLevel: 'routine' as const,
      suggestedMedicines: [] as MedicineItem[],
      smartFollowUps: [] as string[],
      createdAt: serverTimestamp(),
    };

    try {
      const ref = await addDoc(collection(db, 'consultations'), record);
      setConsultations((prev) => [...prev, { id: ref.id, ...record }]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'consultations');
    }
  };

  const handleGenerateSlipFromConsult = async (consult: ConsultationRecord) => {
    if (!firebaseUser || !profile) return;
    const slipNo = `OPD-${Math.floor(10000 + Math.random() * 90000)}`;
    const record = {
      ownerUid: firebaseUser.uid,
      slipNo,
      patientName: profile.name,
      patientAge: activeMember ? activeMember.age : profile.age,
      patientCity: profile.city,
      familyMemberName: consult.familyMemberName,
      illness: consult.possibleCondition.slice(0, 300),
      doctorName: consult.doctorName,
      medicines: consult.suggestedMedicines.slice(0, 12),
      advice: consult.aiReply.slice(0, 950),
      createdAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'slips'), record);
      setSlips((prev) => [{ id: ref.id, ...record }, ...prev]);
      setActiveTab('slip');
      setTopSection('records');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'slips');
    }
  };

  const handleCreateCustomSlip = async (data: {
    illness: string;
    doctorName: string;
    medicineText: string;
    advice: string;
  }) => {
    if (!firebaseUser || !profile) return;
    const slipNo = `OPD-${Math.floor(10000 + Math.random() * 90000)}`;
    const meds: MedicineItem[] = data.medicineText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8)
      .map((name) => ({ name, dosage: 'As directed', timing: 'Morning / Night' }));

    const record = {
      ownerUid: firebaseUser.uid,
      slipNo,
      patientName: profile.name,
      patientAge: activeMember ? activeMember.age : profile.age,
      patientCity: profile.city,
      familyMemberName: activeMemberName,
      illness: data.illness.slice(0, 300),
      doctorName: data.doctorName,
      medicines: meds,
      advice: data.advice.slice(0, 950),
      createdAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'slips'), record);
      setSlips((prev) => [{ id: ref.id, ...record }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'slips');
    }
  };

  const handleAddReminder = async (data: { medicineName: string; dosage: string; timeLabel: string }) => {
    if (!firebaseUser) return;
    const record = {
      ownerUid: firebaseUser.uid,
      familyMemberName: activeMemberName,
      medicineName: data.medicineName.slice(0, 120),
      dosage: data.dosage.slice(0, 120),
      timeLabel: data.timeLabel.slice(0, 60),
      takenToday: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'reminders'), record);
      setReminders((prev) => [{ id: ref.id, ...record }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'reminders');
    }
  };

  const handleAddMedicinesToReminder = async (medicines: MedicineItem[]) => {
    if (!firebaseUser) return;
    for (const m of medicines.slice(0, 4)) {
      await handleAddReminder({
        medicineName: m.name,
        dosage: m.dosage,
        timeLabel: m.timing || 'Subah 8:00 AM',
      });
    }
  };

  const handleToggleReminderTaken = async (rem: MedicineReminderRecord) => {
    try {
      const next = !rem.takenToday;
      await updateDoc(doc(db, 'reminders', rem.id), {
        takenToday: next,
        updatedAt: serverTimestamp(),
      });
      setReminders((prev) => prev.map((r) => (r.id === rem.id ? { ...r, takenToday: next } : r)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reminders/${rem.id}`);
    }
  };

  const handleAddFamilyMember = async (data: {
    name: string;
    relation: string;
    age: number;
    gender: 'Male' | 'Female' | 'Other';
  }) => {
    if (!firebaseUser) return;
    const record = {
      ownerUid: firebaseUser.uid,
      name: data.name.slice(0, 100),
      relation: data.relation.slice(0, 40),
      age: data.age,
      gender: data.gender,
      createdAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'familyMembers'), record);
      setFamilyMembers((prev) => [...prev, { id: ref.id, ...record }]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'familyMembers');
    }
  };

  const handleBookAppointment = async (data: {
    doctorId: string;
    date: string;
    timeSlot: string;
    notes: string;
  }) => {
    if (!firebaseUser || !profile) return;
    const doctor = HOSPITAL_DOCTORS.find((d) => d.id === data.doctorId) || HOSPITAL_DOCTORS[0];
    const record = {
      ownerUid: firebaseUser.uid,
      patientName: profile.name,
      familyMemberName: activeMemberName,
      doctorId: doctor.id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      date: data.date,
      timeSlot: data.timeSlot,
      fee: doctor.fee,
      status: 'scheduled' as const,
      reminderEnabled: true,
      notes: data.notes.slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'appointments'), record);
      setAppointments((prev) => [{ id: ref.id, ...record }, ...prev]);

      const receiptNo = `RCP-${Math.floor(100000 + Math.random() * 900000)}`;
      const payRecord = {
        ownerUid: firebaseUser.uid,
        patientName: profile.name,
        description: `Appointment: ${doctor.name} (${data.date})`,
        totalAmount: doctor.fee,
        paidAmount: 0,
        dueAmount: doctor.fee,
        method: 'UPI' as const,
        receiptNo,
        status: 'pending' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const payRef = await addDoc(collection(db, 'payments'), payRecord);
      setPayments((prev) => [{ id: payRef.id, ...payRecord }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'appointments');
    }
  };

  const handleCancelAppointment = async (id: string) => {
    try {
      await updateDoc(doc(db, 'appointments', id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status: 'cancelled' } : a)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `appointments/${id}`);
    }
  };

  const handleUpdateAppointmentStatus = async (id: string, status: 'completed' | 'cancelled') => {
    try {
      await updateDoc(doc(db, 'appointments', id), {
        status,
        updatedAt: serverTimestamp(),
      });
      setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `appointments/${id}`);
    }
  };

  const handleCreateAdmission = async (data: { wardType: 'General' | 'Private' | 'ICU'; days: number }) => {
    if (!firebaseUser || !profile) return;
    const prefix = data.wardType === 'General' ? 'GEN' : data.wardType === 'Private' ? 'PVT' : 'ICU';
    const bedNumber = `${prefix}-${Math.floor(101 + Math.random() * 180)}`;
    const dailyRate = WARD_RATES[data.wardType];
    const totalCost = dailyRate * data.days;

    const record = {
      ownerUid: firebaseUser.uid,
      patientName: profile.name,
      familyMemberName: activeMemberName,
      wardType: data.wardType,
      days: data.days,
      bedNumber,
      dailyRate,
      totalCost,
      status: 'admitted' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'admissions'), record);
      setAdmissions((prev) => [{ id: ref.id, ...record }, ...prev]);

      const receiptNo = `RCP-${Math.floor(100000 + Math.random() * 900000)}`;
      const payRecord = {
        ownerUid: firebaseUser.uid,
        patientName: profile.name,
        description: `${data.wardType} Ward (${bedNumber}) × ${data.days} days`,
        totalAmount: totalCost,
        paidAmount: 0,
        dueAmount: totalCost,
        method: 'UPI' as const,
        receiptNo,
        status: 'pending' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const payRef = await addDoc(collection(db, 'payments'), payRecord);
      setPayments((prev) => [{ id: payRef.id, ...payRecord }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'admissions');
    }
  };

  const handleDischargeAdmission = async (id: string) => {
    try {
      await updateDoc(doc(db, 'admissions', id), {
        status: 'discharged',
        updatedAt: serverTimestamp(),
      });
      setAdmissions((prev) => prev.map((a) => (a.id === id ? { ...a, status: 'discharged' } : a)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `admissions/${id}`);
    }
  };

  const handleCreateReport = async (data: {
    reportType: 'Blood Test' | 'X-Ray' | 'Ultrasound' | 'Doctor Note';
    title: string;
    summary: string;
    findings: string;
  }) => {
    if (!firebaseUser || !profile) return;
    const record = {
      ownerUid: firebaseUser.uid,
      patientName: profile.name,
      familyMemberName: activeMemberName,
      reportType: data.reportType,
      title: data.title.slice(0, 150),
      doctorName: HOSPITAL_DOCTORS[0].name,
      summary: data.summary.slice(0, 1000),
      findings: data.findings.slice(0, 2500),
      reportDate: new Date().toISOString().slice(0, 10),
      createdAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'reports'), record);
      setReports((prev) => [{ id: ref.id, ...record }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'reports');
    }
  };

  const handlePayBill = async (paymentId: string, payAmount: number, method: 'UPI' | 'Card' | 'Cash') => {
    const existingPay = payments.find((p) => p.id === paymentId);
    if (!existingPay) return;
    const nextPaid = Math.min(existingPay.totalAmount, existingPay.paidAmount + payAmount);
    const nextDue = existingPay.totalAmount - nextPaid;
    const nextStatus = nextDue === 0 ? 'paid' : 'partial';

    try {
      await updateDoc(doc(db, 'payments', paymentId), {
        paidAmount: nextPaid,
        dueAmount: nextDue,
        method,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setPayments((prev) =>
        prev.map((p) =>
          p.id === paymentId
            ? { ...p, paidAmount: nextPaid, dueAmount: nextDue, method, status: nextStatus }
            : p
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `payments/${paymentId}`);
    }
  };

  const handleCreateQuickPayment = async (
    description: string,
    totalAmount: number,
    method: 'UPI' | 'Card' | 'Cash'
  ) => {
    if (!firebaseUser || !profile) return;
    const receiptNo = `RCP-${Math.floor(100000 + Math.random() * 900000)}`;
    const record = {
      ownerUid: firebaseUser.uid,
      patientName: profile.name,
      description: description.slice(0, 200),
      totalAmount,
      paidAmount: totalAmount,
      dueAmount: 0,
      method,
      receiptNo,
      status: 'paid' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'payments'), record);
      setPayments((prev) => [{ id: ref.id, ...record }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'payments');
    }
  };

  const handleSubmitRating = async (data: { doctorId: string; stars: number; comment: string }) => {
    if (!firebaseUser || !profile) return;
    const doctor = HOSPITAL_DOCTORS.find((d) => d.id === data.doctorId) || HOSPITAL_DOCTORS[0];
    const record = {
      ownerUid: firebaseUser.uid,
      patientName: profile.name,
      doctorId: doctor.id,
      doctorName: doctor.name,
      stars: data.stars,
      comment: data.comment.slice(0, 400),
      createdAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'ratings'), record);
      setRatings((prev) => [{ id: ref.id, ...record }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'ratings');
    }
  };

  const handleDispatchEmergency = async (locationText: string) => {
    if (!firebaseUser || !profile) return;
    const record = {
      ownerUid: firebaseUser.uid,
      patientName: profile.name,
      mobile: profile.mobile || '9876543210',
      locationText: locationText.slice(0, 300),
      status: 'dispatched' as const,
      createdAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'emergencies'), record);
      setEmergencies((prev) => [{ id: ref.id, ...record }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'emergencies');
    }
  };

  const handleSpeakingChange = useCallback((pSpeak: boolean, dSpeak: boolean) => {
    setPatientSpeaking(pSpeak);
    setDoctorSpeaking(dSpeak);
  }, []);

  // Loading state while auth initializes
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f6f3] dark:bg-[#0e1012] text-[#5d6368] dark:text-[#c2beb4] text-sm">
        Initializing ArogyaSetu 3D Clinic...
      </div>
    );
  }

  // Gate: CORE Architectural Login & OTP Onboarding Portal
  if (!firebaseUser || !enteredClinic || !profile) {
    return (
      <LoginPortal
        t={t}
        lang={lang}
        setLang={setLang}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        firebaseUser={firebaseUser}
        existingProfile={profile}
        onCompleteOnboarding={handleCompleteOnboarding}
      />
    );
  }

  const sidebarItems: { id: SidebarTab; label: string; icon: React.ReactNode }[] = [
    { id: 'consult', label: t.tabs.consult, icon: <Mic className="w-4 h-4" /> },
    { id: 'history', label: t.tabs.history, icon: <History className="w-4 h-4" /> },
    { id: 'slip', label: t.tabs.slip, icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'appointments', label: t.tabs.appointments, icon: <Calendar className="w-4 h-4" /> },
    { id: 'admit', label: t.tabs.admit, icon: <BedDouble className="w-4 h-4" /> },
    { id: 'reports', label: t.tabs.reports, icon: <FileText className="w-4 h-4" /> },
    { id: 'payments', label: t.tabs.payments, icon: <CreditCard className="w-4 h-4" /> },
    { id: 'reminders', label: t.tabs.reminders, icon: <Bell className="w-4 h-4" /> },
    { id: 'family', label: t.tabs.family, icon: <Users className="w-4 h-4" /> },
    { id: 'video', label: t.tabs.video, icon: <Video className="w-4 h-4" /> },
    { id: 'rating', label: t.tabs.rating, icon: <Star className="w-4 h-4" /> },
  ];

  const renderClinicalServicesSection = (showBackTo3D: boolean) => (
    <section
      id="clinic-services"
      className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6"
    >
      <div className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-black/10 dark:border-[#f2efe8]/12 pb-5">
        <div>
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#9a6208] dark:text-[#ecc27a]">
            {lang === 'hi' ? 'डिजिटल अस्पताल सेवाएं' : 'CLINICAL WORKSPACE & PATIENT DESK'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#15181b] dark:text-[#f2efe8] mt-1">
            {t.navRecords}
          </h2>
        </div>

        {showBackTo3D && (
          <button
            type="button"
            onClick={() => {
              setTopSection('clinic');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-black/10 dark:border-[#f2efe8]/15 bg-white dark:bg-[#171a1d] text-xs font-semibold text-[#15181b] dark:text-[#f2efe8] hover:border-[#d99a2b] transition-colors"
          >
            <ArrowUp className="w-3.5 h-3.5 text-[#9a6208] dark:text-[#ecc27a]" />
            <span>{lang === 'hi' ? '3D रूम पर लौटें' : 'Back to 3D Clinic'}</span>
          </button>
        )}
      </div>

      {/* Horizontal Module Navigation Bar (44px touch targets) */}
      <div className="no-print flex items-center gap-2 overflow-x-auto pb-2 clinic-scroll">
        {sidebarItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
              activeTab === item.id
                ? 'bg-[#d99a2b] text-[#0e1012] border-[#d99a2b]'
                : 'bg-white dark:bg-[#171a1d] text-[#3a3f44] dark:text-[#c2beb4] border-black/10 dark:border-[#f2efe8]/12 hover:border-[#d99a2b]/60'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* Active Clinical Module Container */}
      <div className="rounded-2xl border border-black/10 dark:border-[#f2efe8]/12 bg-white dark:bg-[#15181b] p-5 sm:p-6">
        {dataLoading && consultations.length === 0 && (
          <div className="text-xs text-[#5d6368] dark:text-[#8f8c85] pb-3">
            Syncing encrypted medical records...
          </div>
        )}

        {activeTab === 'consult' ? (
          <div className="h-[580px]">
            <VoiceConsultPanel
              t={t}
              lang={lang}
              profile={profile}
              activeMember={activeMember}
              consultations={memberConsultations}
              selectedDoctorName={activeDoctorName}
              glassMode={false}
              onSaveConsultation={handleSaveConsultation}
              onGenerateSlip={handleGenerateSlipFromConsult}
              onAddMedicinesToReminder={handleAddMedicinesToReminder}
              onSpeakingChange={handleSpeakingChange}
            />
          </div>
        ) : (
          <ClinicalModules
            activeTab={activeTab}
            t={t}
            lang={lang}
            profile={profile}
            activeMember={activeMember}
            familyMembers={familyMembers}
            consultations={memberConsultations}
            appointments={appointments}
            admissions={admissions}
            reports={reports}
            payments={payments}
            slips={slips}
            reminders={reminders}
            ratings={ratings}
            onSelectFamilyMember={setActiveMember}
            onAddFamilyMember={handleAddFamilyMember}
            onBookAppointment={handleBookAppointment}
            onCancelAppointment={handleCancelAppointment}
            onCreateAdmission={handleCreateAdmission}
            onCreateReport={handleCreateReport}
            onPayBill={handlePayBill}
            onCreateQuickPayment={handleCreateQuickPayment}
            onCreateCustomSlip={handleCreateCustomSlip}
            onAddReminder={handleAddReminder}
            onToggleReminderTaken={handleToggleReminderTaken}
            onSubmitRating={handleSubmitRating}
          />
        )}
      </div>
    </section>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f6f3] dark:bg-[#0e1012] text-[#15181b] dark:text-[#f2efe8] transition-colors">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="no-print sticky top-0 z-30 bg-[#f7f6f3]/95 dark:bg-[#0e1012]/95 border-b border-black/10 dark:border-[#f2efe8]/12 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand Title */}
        <button
          type="button"
          onClick={() => {
            setTopSection('clinic');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-display text-base sm:text-lg font-semibold tracking-tight text-[#15181b] dark:text-[#f2efe8] whitespace-nowrap shrink-0"
        >
          {t.appName}
        </button>

        {/* Zone 2: 4 Clean Single-Line Nav Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5d6368] dark:text-[#c2beb4]">
          <button
            type="button"
            onClick={() => {
              setTopSection('clinic');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
              topSection === 'clinic'
                ? 'text-[#9a6208] dark:text-[#ecc27a] border-b-2 border-[#d99a2b]'
                : 'hover:text-[#15181b] dark:hover:text-[#f2efe8]'
            }`}
          >
            {t.navClinic}
          </button>
          <button
            type="button"
            onClick={() => {
              setTopSection('records');
              if (activeTab === 'consult') setActiveTab('history');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
              topSection === 'records'
                ? 'text-[#9a6208] dark:text-[#ecc27a] border-b-2 border-[#d99a2b]'
                : 'hover:text-[#15181b] dark:hover:text-[#f2efe8]'
            }`}
          >
            {t.navRecords}
          </button>
          <button
            type="button"
            onClick={() => {
              setTopSection('doctor');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
              topSection === 'doctor'
                ? 'text-[#9a6208] dark:text-[#ecc27a] border-b-2 border-[#d99a2b]'
                : 'hover:text-[#15181b] dark:hover:text-[#f2efe8]'
            }`}
          >
            {t.navDoctorDesk}
          </button>
          <button
            type="button"
            onClick={() => {
              setTopSection('admin');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
              topSection === 'admin'
                ? 'text-[#9a6208] dark:text-[#ecc27a] border-b-2 border-[#d99a2b]'
                : 'hover:text-[#15181b] dark:hover:text-[#f2efe8]'
            }`}
          >
            {t.navHospitalAdmin}
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action (Emergency SOS) */}
        <button
          type="button"
          onClick={() => setEmergencyOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>{t.emergencyBtn}</span>
        </button>
      </header>

      {/* Workspace Utility Strip (Mobile Nav, Active Family Member, Language, Theme, Sign Out) */}
      <div className="no-print sticky top-[55px] z-20 bg-white dark:bg-[#15181b] border-b border-black/10 dark:border-[#f2efe8]/12 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 overflow-x-auto">
          {/* Mobile Section Switcher */}
          <div className="flex md:hidden items-center gap-1 bg-[#eceae4] dark:bg-[#1c2024] p-0.5 rounded-lg">
            {(['clinic', 'records', 'doctor', 'admin'] as TopSection[]).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setTopSection(sec);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
                  topSection === sec
                    ? 'bg-white dark:bg-[#0e1012] text-[#15181b] dark:text-[#ecc27a]'
                    : 'text-[#5d6368] dark:text-[#8f8c85]'
                }`}
              >
                {sec === 'clinic'
                  ? '3D Room'
                  : sec === 'records'
                  ? 'Services'
                  : sec === 'doctor'
                  ? 'Doctor'
                  : 'Admin'}
              </button>
            ))}
          </div>

          <span className="text-[#5d6368] dark:text-[#8f8c85] hidden sm:inline">
            {t.activeMember}:{' '}
            <strong className="text-[#15181b] dark:text-[#f2efe8]">{activeMemberName}</strong>
            {activeMember ? ` (${activeMember.relation})` : ' (Self)'}
          </span>
          {familyMembers.length > 0 && (
            <select
              value={activeMember?.id || 'self'}
              onChange={(e) => {
                const val = e.target.value;
                setActiveMember(val === 'self' ? null : familyMembers.find((f) => f.id === val) || null);
              }}
              className="px-2 py-1 border border-black/10 dark:border-[#f2efe8]/15 rounded-md bg-[#f7f6f3] dark:bg-[#1c2024] text-[#15181b] dark:text-[#f2efe8] text-xs font-medium"
            >
              <option value="self">{profile.name} (Self)</option>
              {familyMembers.map((fm) => (
                <option key={fm.id} value={fm.id}>
                  {fm.name} ({fm.relation})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Dark / Light Architectural Theme Switcher */}
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-black/10 dark:border-[#f2efe8]/15 bg-[#f7f6f3] dark:bg-[#1c2024] text-[#15181b] dark:text-[#f2efe8] hover:border-[#d99a2b] transition-colors whitespace-nowrap"
            title="Toggle Dark / Light Theme"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5 text-[#ecc27a]" /> : <Moon className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{darkMode ? 'Light' : 'Dark'}</span>
          </button>

          {/* Language Switcher */}
          <div className="flex items-center gap-0.5 p-0.5 bg-[#eceae4] dark:bg-[#1c2024] rounded-lg">
            {(['hi', 'hinglish', 'en'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  lang === code
                    ? 'bg-white dark:bg-[#0e1012] text-[#15181b] dark:text-[#ecc27a]'
                    : 'text-[#5d6368] dark:text-[#8f8c85] hover:text-[#15181b] dark:hover:text-[#f2efe8]'
                }`}
              >
                {code === 'hi' ? 'हिंदी' : code === 'hinglish' ? 'Hinglish' : 'EN'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={async () => {
              await signOut(auth);
              setEnteredClinic(false);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#5d6368] dark:text-[#c2beb4] hover:text-[#15181b] dark:hover:text-[#f2efe8] hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.signOut}</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col">
        {topSection === 'clinic' && (
          <>
            {/* CORE-Style Scroll-Driven 3D Hospital Room Stage (0% -> 50% -> 100%) */}
            <div ref={scrollStageRef} className="no-print relative h-[220vh] w-full">
              <div className="sticky top-[98px] h-[calc(100vh-98px)] w-full border-b border-black/10 dark:border-[#f2efe8]/12">
                <HospitalViewport3D
                  t={t}
                  darkMode={darkMode}
                  scrollProgress={scrollProgress}
                  onJumpScroll={handleJumpScroll}
                  patientName={activeMemberName}
                  doctorName={activeDoctorName}
                  patientSpeaking={patientSpeaking}
                  doctorSpeaking={doctorSpeaking}
                  entryTriggerKey={entryTriggerKey}
                  startSeated={activePortal === 'doctor'}
                  glassScreenSlot={
                    <VoiceConsultPanel
                      t={t}
                      lang={lang}
                      profile={profile}
                      activeMember={activeMember}
                      consultations={memberConsultations}
                      selectedDoctorName={activeDoctorName}
                      glassMode={true}
                      onSaveConsultation={handleSaveConsultation}
                      onGenerateSlip={handleGenerateSlipFromConsult}
                      onAddMedicinesToReminder={handleAddMedicinesToReminder}
                      onSpeakingChange={handleSpeakingChange}
                    />
                  }
                />
              </div>
            </div>

            {/* Full Hospital Modules right below the 3D scroll track */}
            {renderClinicalServicesSection(false)}
          </>
        )}

        {topSection === 'records' && renderClinicalServicesSection(true)}

        {topSection === 'doctor' && (
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <DoctorDeskView
              lang={lang}
              doctorName={activeDoctorName}
              appointments={appointments}
              consultations={consultations}
              admissions={admissions}
              onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
              onDischargeAdmission={handleDischargeAdmission}
              onDoctorReplyToPatient={handleDoctorReplyToPatient}
            />
          </div>
        )}

        {topSection === 'admin' && (
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <AdminDashboardView
              lang={lang}
              appointments={appointments}
              admissions={admissions}
              payments={payments}
              consultations={consultations}
              emergencies={emergencies}
            />
          </div>
        )}
      </main>

      <EmergencyModal
        open={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
        lang={lang}
        profile={profile}
        onDispatchEmergency={handleDispatchEmergency}
      />
    </div>
  );
}
