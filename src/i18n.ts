import type { Language } from './types';

export interface Translations {
  appName: string;
  emergencyBtn: string;
  navClinic: string;
  navRecords: string;
  navDoctorDesk: string;
  navHospitalAdmin: string;
  loginTitle: string;
  loginSubtitle: string;
  patientPortal: string;
  doctorPortal: string;
  adminPortal: string;
  googleSignIn: string;
  mobileLabel: string;
  sendOtp: string;
  otpLabel: string;
  verifyOtp: string;
  fullName: string;
  age: string;
  cityVillage: string;
  enterClinic: string;
  doctorIdLabel: string;
  doctorPinLabel: string;
  disclaimer: string;
  micStart: string;
  micStop: string;
  askPlaceholder: string;
  send: string;
  speakReply: string;
  stopVoice: string;
  resetView: string;
  screenFocus: string;
  replayWalk: string;
  fanToggle: string;
  uploadGlb: string;
  hideControls: string;
  showControls: string;
  tabs: {
    consult: string;
    history: string;
    appointments: string;
    admit: string;
    reports: string;
    payments: string;
    slip: string;
    reminders: string;
    family: string;
    video: string;
    rating: string;
  };
  printSlip: string;
  createSlipFromConsult: string;
  bookAppointment: string;
  admitPatient: string;
  payNow: string;
  downloadReport: string;
  printReport: string;
  signOut: string;
  activeMember: string;
  noDataYet: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  hi: {
    appName: 'आरोग्यसेतु 3D क्लिनिक',
    emergencyBtn: 'इमरजेंसी SOS',
    navClinic: '3D क्लिनिक',
    navRecords: 'सेवाएं व रिकॉर्ड',
    navDoctorDesk: 'डॉक्टर डेस्क',
    navHospitalAdmin: 'हॉस्पिटल एडमिन',
    loginTitle: 'आरोग्यसेतु 3D अस्पताल में स्वागत है',
    loginSubtitle: 'मोबाइल OTP, डॉक्टर ID या हॉस्पिटल एडमिन से सुरक्षित लॉगिन करें।',
    patientPortal: 'मरीज लॉगिन',
    doctorPortal: 'डॉक्टर लॉगिन',
    adminPortal: 'एडमिन / हॉस्पिटल',
    googleSignIn: 'Google से सुरक्षित साइन इन करें',
    mobileLabel: 'मोबाइल नंबर',
    sendOtp: 'OTP भेजें',
    otpLabel: '6-अंकों का OTP दर्ज करें',
    verifyOtp: 'OTP सत्यापित करें',
    fullName: 'पूरा नाम',
    age: 'उम्र',
    cityVillage: 'गाँव / शहर',
    enterClinic: '3D क्लिनिक में प्रवेश करें',
    doctorIdLabel: 'डॉक्टर ID (जैसे DOC-101)',
    doctorPinLabel: 'डॉक्टर पिन / OTP',
    disclaimer: 'यह केवल सामान्य जानकारी है, सही इलाज के लिए योग्य डॉक्टर से मिलें।',
    micStart: 'माइक से बोलें',
    micStop: 'सुन रहा है... रोकें',
    askPlaceholder: 'अपनी बीमारी या लक्षण हिंदी या इंग्लिश में लिखें...',
    send: 'भेजें',
    speakReply: 'आवाज़ में सुनें',
    stopVoice: 'आवाज़ रोकें',
    resetView: 'पूरा कमरा देखें',
    screenFocus: 'स्क्रीन के पास',
    replayWalk: 'दोबारा एंट्री',
    fanToggle: 'पंखा',
    uploadGlb: '.GLB मॉडल',
    hideControls: 'कंट्रोल छुपाएं',
    showControls: '3D कंट्रोल',
    tabs: {
      consult: 'AI डॉक्टर',
      history: 'इतिहास',
      appointments: 'अपॉइंटमेंट',
      admit: 'भर्ती (वार्ड)',
      reports: 'रिपोर्ट्स',
      payments: 'भुगतान',
      slip: 'पर्ची / स्लिप',
      reminders: 'दवा रिमाइंडर',
      family: 'परिवार खाता',
      video: 'वीडियो कॉल',
      rating: 'रेटिंग',
    },
    printSlip: 'पर्ची प्रिंट करें',
    createSlipFromConsult: 'इस सलाह से पर्ची बनाएं',
    bookAppointment: 'अपॉइंटमेंट बुक करें',
    admitPatient: 'वार्ड में भर्ती करें',
    payNow: 'अभी भुगतान करें',
    downloadReport: 'PDF/रिपोर्ट डाउनलोड',
    printReport: 'प्रिंट करें',
    signOut: 'लॉग आउट',
    activeMember: 'सक्रिय सदस्य',
    noDataYet: 'अभी कोई रिकॉर्ड दर्ज नहीं है।',
  },
  hinglish: {
    appName: 'ArogyaSetu 3D Clinic',
    emergencyBtn: 'Emergency SOS',
    navClinic: '3D Clinic',
    navRecords: 'Records & Tools',
    navDoctorDesk: 'Doctor Desk',
    navHospitalAdmin: 'Hospital Admin',
    loginTitle: 'ArogyaSetu 3D Hospital me Swagat Hai',
    loginSubtitle: 'Mobile OTP, Doctor ID ya Hospital Admin se surakshit login karein.',
    patientPortal: 'Patient Login',
    doctorPortal: 'Doctor Login',
    adminPortal: 'Admin / Hospital',
    googleSignIn: 'Google se Secure Sign In karein',
    mobileLabel: 'Mobile Number',
    sendOtp: 'OTP Bhejein',
    otpLabel: '6-digit OTP dalein',
    verifyOtp: 'OTP Verify karein',
    fullName: 'Poora Naam',
    age: 'Umr (Age)',
    cityVillage: 'Gaon / Sheher',
    enterClinic: '3D Room me Entry karein',
    doctorIdLabel: 'Doctor ID (jaise DOC-101)',
    doctorPinLabel: 'Doctor PIN / OTP',
    disclaimer: 'Ye sirf samanya jaankari hai, sahi ilaj ke liye doctor se mile.',
    micStart: 'Mic se Bolein',
    micStop: 'Sun raha hai... Rokein',
    askPlaceholder: 'Apni bimari ya lakshan Hindi ya English me likhein...',
    send: 'Bhejein',
    speakReply: 'Awaaz me Sunein',
    stopVoice: 'Awaaz Rokein',
    resetView: 'Reset View',
    screenFocus: 'Screen Focus',
    replayWalk: 'Replay Entry',
    fanToggle: 'Fan',
    uploadGlb: 'Load .GLB',
    hideControls: 'Controls Chhupayein',
    showControls: '3D Controls',
    tabs: {
      consult: 'AI Doctor',
      history: 'History',
      appointments: 'Appointment',
      admit: 'Admit / Bharti',
      reports: 'Reports',
      payments: 'Payment',
      slip: 'Slip / Parchi',
      reminders: 'Dawa Reminder',
      family: 'Family Account',
      video: 'Video Call',
      rating: 'Rating',
    },
    printSlip: 'Print Slip',
    createSlipFromConsult: 'Is Salah se Parchi Banayein',
    bookAppointment: 'Appointment Book Karein',
    admitPatient: 'Ward me Bharti Karein',
    payNow: 'Payment Karein',
    downloadReport: 'Download Report',
    printReport: 'Print Karein',
    signOut: 'Logout',
    activeMember: 'Active Member',
    noDataYet: 'Abhi koi record nahi hai.',
  },
  en: {
    appName: 'ArogyaSetu 3D Clinic',
    emergencyBtn: 'Emergency SOS',
    navClinic: '3D Clinic',
    navRecords: 'Records & Care',
    navDoctorDesk: 'Doctor Desk',
    navHospitalAdmin: 'Hospital Admin',
    loginTitle: 'Welcome to ArogyaSetu 3D Hospital',
    loginSubtitle: 'Secure login with Mobile OTP, Doctor ID, or Hospital Admin access.',
    patientPortal: 'Patient Login',
    doctorPortal: 'Doctor Login',
    adminPortal: 'Admin / Hospital',
    googleSignIn: 'Continue with Google',
    mobileLabel: 'Mobile Number',
    sendOtp: 'Send OTP',
    otpLabel: 'Enter 6-digit OTP',
    verifyOtp: 'Verify OTP',
    fullName: 'Full Name',
    age: 'Age',
    cityVillage: 'Village / City',
    enterClinic: 'Enter 3D Clinic Room',
    doctorIdLabel: 'Doctor ID (e.g. DOC-101)',
    doctorPinLabel: 'Doctor PIN / OTP',
    disclaimer: 'This is for general information only; please consult a qualified doctor for proper treatment.',
    micStart: 'Speak via Mic',
    micStop: 'Listening... Stop',
    askPlaceholder: 'Describe your symptoms in Hindi, Hinglish, or English...',
    send: 'Send',
    speakReply: 'Listen',
    stopVoice: 'Stop Audio',
    resetView: 'Reset View',
    screenFocus: 'Screen Focus',
    replayWalk: 'Replay Entry',
    fanToggle: 'Fan',
    uploadGlb: 'Load .GLB',
    hideControls: 'Hide Controls',
    showControls: '3D Controls',
    tabs: {
      consult: 'AI Doctor',
      history: 'History',
      appointments: 'Appointments',
      admit: 'Ward Admit',
      reports: 'Reports',
      payments: 'Payments',
      slip: 'OPD Slip',
      reminders: 'Medicine Alert',
      family: 'Family Account',
      video: 'Video Call',
      rating: 'Doctor Rating',
    },
    printSlip: 'Print Slip',
    createSlipFromConsult: 'Generate OPD Slip',
    bookAppointment: 'Book Appointment',
    admitPatient: 'Confirm Admission',
    payNow: 'Pay & Generate Receipt',
    downloadReport: 'Download Report',
    printReport: 'Print',
    signOut: 'Sign Out',
    activeMember: 'Active Profile',
    noDataYet: 'No records saved yet.',
  },
};
