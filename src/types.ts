export type Language = 'hi' | 'en' | 'hinglish';
export type PortalRole = 'patient' | 'doctor' | 'admin';
export type SidebarTab =
  | 'consult'
  | 'history'
  | 'appointments'
  | 'admit'
  | 'reports'
  | 'payments'
  | 'slip'
  | 'reminders'
  | 'family'
  | 'video'
  | 'rating';

export interface MedicineItem {
  name: string;
  dosage: string;
  timing: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  age: number;
  city: string;
  mobile: string;
  email?: string;
  role: PortalRole;
  doctorId?: string;
  specialty?: string;
  otpVerified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyMember {
  id: string;
  ownerUid: string;
  name: string;
  relation: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  createdAt?: unknown;
}

export interface ConsultationRecord {
  id: string;
  ownerUid: string;
  familyMemberId: string;
  familyMemberName: string;
  patientName: string;
  doctorName: string;
  dateKey: string;
  userMessage: string;
  aiReply: string;
  language: Language;
  possibleCondition: string;
  urgencyLevel: 'routine' | 'moderate' | 'urgent';
  suggestedMedicines: MedicineItem[];
  smartFollowUps: string[];
  createdAt?: unknown;
}

export interface AppointmentRecord {
  id: string;
  ownerUid: string;
  patientName: string;
  familyMemberName: string;
  doctorId: string;
  doctorName: string;
  specialty: string;
  date: string;
  timeSlot: string;
  fee: number;
  status: 'scheduled' | 'completed' | 'cancelled';
  reminderEnabled: boolean;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdmissionRecord {
  id: string;
  ownerUid: string;
  patientName: string;
  familyMemberName: string;
  wardType: 'General' | 'Private' | 'ICU';
  days: number;
  bedNumber: string;
  dailyRate: number;
  totalCost: number;
  status: 'admitted' | 'discharged';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MedicalReportRecord {
  id: string;
  ownerUid: string;
  patientName: string;
  familyMemberName: string;
  reportType: 'Blood Test' | 'X-Ray' | 'Ultrasound' | 'Doctor Note';
  title: string;
  doctorName: string;
  summary: string;
  findings: string;
  reportDate: string;
  createdAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  ownerUid: string;
  patientName: string;
  description: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  method: 'UPI' | 'Card' | 'Cash';
  receiptNo: string;
  status: 'paid' | 'partial' | 'pending';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrescriptionSlipRecord {
  id: string;
  ownerUid: string;
  slipNo: string;
  patientName: string;
  patientAge: number;
  patientCity: string;
  familyMemberName: string;
  illness: string;
  doctorName: string;
  medicines: MedicineItem[];
  advice: string;
  createdAt?: unknown;
}

export interface MedicineReminderRecord {
  id: string;
  ownerUid: string;
  familyMemberName: string;
  medicineName: string;
  dosage: string;
  timeLabel: string;
  takenToday: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DoctorRatingRecord {
  id: string;
  ownerUid: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  stars: number;
  comment: string;
  createdAt?: unknown;
}

export interface EmergencyAlertRecord {
  id: string;
  ownerUid: string;
  patientName: string;
  mobile: string;
  locationText: string;
  status: 'dispatched' | 'resolved';
  createdAt?: unknown;
}

export interface HospitalDoctor {
  id: string;
  name: string;
  specialty: string;
  specialtyHi: string;
  experience: string;
  fee: number;
  availableSlots: string[];
  roomNo: string;
}

export const HOSPITAL_DOCTORS: HospitalDoctor[] = [
  {
    id: 'DOC-101',
    name: 'Dr. Aarav Sharma',
    specialty: 'General Medicine',
    specialtyHi: 'सामान्य चिकित्सा (MD)',
    experience: '12 yrs',
    fee: 400,
    availableSlots: ['09:30 AM', '11:00 AM', '02:30 PM', '05:00 PM'],
    roomNo: 'OPD-101',
  },
  {
    id: 'DOC-102',
    name: 'Dr. Priya Verma',
    specialty: 'Pediatrics & Child Care',
    specialtyHi: 'बाल रोग विशेषज्ञ',
    experience: '9 yrs',
    fee: 450,
    availableSlots: ['10:00 AM', '12:00 PM', '04:00 PM', '06:00 PM'],
    roomNo: 'OPD-104',
  },
  {
    id: 'DOC-103',
    name: 'Dr. Rajeshwar Singh',
    specialty: 'Cardiology',
    specialtyHi: 'हृदय रोग विशेषज्ञ',
    experience: '16 yrs',
    fee: 700,
    availableSlots: ['10:30 AM', '01:00 PM', '03:30 PM'],
    roomNo: 'OPD-202',
  },
  {
    id: 'DOC-104',
    name: 'Dr. Neha Kulkarni',
    specialty: 'Orthopedics & ENT',
    specialtyHi: 'हड्डी व नाक-कान-गला रोग',
    experience: '11 yrs',
    fee: 500,
    availableSlots: ['09:00 AM', '11:30 AM', '03:00 PM', '05:30 PM'],
    roomNo: 'OPD-108',
  },
];

export const WARD_RATES: Record<'General' | 'Private' | 'ICU', number> = {
  General: 1200,
  Private: 3500,
  ICU: 8500,
};
