import React, { useState, useEffect } from "react";
import { supabase } from "../supabaseClient.js";
import { 
  LogOut, 
  User, 
  Activity, 
  Clock, 
  Calendar, 
  Search, 
  Stethoscope, 
  ClipboardList, 
  PenTool, 
  CheckCircle, 
  FileText, 
  Thermometer, 
  Heart, 
  Check, 
  X, 
  Info, 
  AlertCircle, 
  Layers, 
  ShieldAlert, 
  UserCheck, 
  Bookmark, 
  ArrowRight,
  FlaskConical,
  Scale,
  Pill,
  History,
  Trash2,
  Plus,
  ArrowRightLeft,
  ChevronLeft,
  ChevronRight,
  Globe,
  Settings,
  Bell,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Dna
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import SettingsModal from "./SettingsModal.js";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, AreaChart, Area } from "recharts";

// Standard medical diagnostic services we want to offer
const CLINICAL_DIAG_TESTS = [
  { id: 401, item_name: "Complete Blood Count (CBC/FBC)", category: "lab", price: 5.00 },
  { id: 402, item_name: "Widal Test (Typhoid Antigens)", category: "lab", price: 4.00 },
  { id: 403, item_name: "Urinalysis (Urine Analysis)", category: "lab", price: 3.00 },
  { id: 404, item_name: "Stool Test (Microscopy)", category: "lab", price: 3.00 },
  { id: 405, item_name: "Blood Sugar (RBS/FBS)", category: "lab", price: 2.00 },
  { id: 406, item_name: "Typhoid Rapid Test (RDT)", category: "lab", price: 4.00 },
  { id: 407, item_name: "Malaria Rapid Test (RDT)", category: "lab", price: 2.00 },
  { id: 408, item_name: "Chest X-Ray Digital", category: "xray", price: 15.00 },
  { id: 409, item_name: "Pelvic Ultrasound Imaging", category: "xray", price: 20.00 }
];

// Prescriptive medicaments master database list for searchable matching
const MASTER_DRUG_DATABASE = [
  "Amoxicillin 250mg",
  "Amoxicillin 500mg",
  "Paracetamol 550mg",
  "Ciprofloxacin 500mg",
  "Ibuprofen 400mg",
  "Omeprazole 20mg",
  "Co-trimoxazole 480mg",
  "Metronidazole 400mg",
  "Azithromycin 500mg",
  "Artemether / Lumefantrine (Coartem)",
  "Oral Rehydration Salts (ORS)",
  "Augmentin (Amoxicillin/Clavulanate) 625mg",
  "Salbutamol Inhaler 100mcg",
  "Doxycycline 100mg",
  "Ceftriaxone 1g Injection",
  "Artesunate Injection 60mg"
];

const TRANSLATIONS = {
  en: {
    // Header & Base
    maida_clinical_hub: "Ma'ida Clinical Hub",
    outpatient_consultations: "Outpatient consultations & real-time ordering system",
    sign_out: "Sign Out",
    room: "ROOM",
    md_portal: "MD Portal",
    
    // Sidebar / Consultation Queue
    waiting_queue: "Consultation Queue",
    active: "Active",
    search_placeholder: "Search by PT Reference / Name...",
    initial_consultations: "Initial Consultations (New)",
    retests_results: "Retests & Results (Return)",
    no_active_patients: "No active patients in this category.",
    all_clear: "All Clear!",
    choose_candidate: "Choose an outpatient candidate from the active waiting consultative room queue on the left sidebar to review intake vitals, enter clinical notes, or request diagnostics.",
    clinician_medical_desk: "Clinician Medical Desk",
    patients_pending: "Patients Pending Room Queue",
    secure_billing: "100% Secure Billing Integration",

    // Vitals block
    view_history: "View History",
    history: "History",
    triage: "Triage",
    vitals_readings: "Outpatient Intake Vital Readings",
    retrieving_intake: "Retrieving intake file ...",
    no_vitals_found: "No vital stats records found.",
    triage_symptoms: "Triage Symptoms & Chief complaints:",
    bp_murg: "BP (Blood Pressure)",
    pulse_rate: "Pulse Rate",
    temp: "Temp",
    weight: "Weight",
    allergies: "Allergies",
    nkda: "NKDA",

    // Past History Log
    taariikhda_caafimaad: "Medical History",
    searching_medical_archives: "Searching medical archives...",
    no_ancient_files: "No medical history records found for this patient.",
    visit_date: "Visit Date",
    default_discharge: "Default Discharge",
    chief_complaint_hist: "Chief Complaint",
    assessment_diagnosis: "Assessment & Diagnosis",
    no_written_diagnosis: "No written diagnosis details.",
    no_consultation_notes: "No consultation notes logged for this session.",
    lab_tests_ordered: "Lab Tests Ordered",
    pending_results: "Pending results",
    prescriptions_list: "Pharmacy Prescriptions List",
    close_records: "Close Records",

    // Clinical Charting & Notes
    consultation_notes: "Consultation Notes",
    chief_complaint: "Chief Complaint",
    chief_complaint_req: "Chief Complaint *",
    write_outpatient_complaints: "Write outpatient's main clinical complaints & duration...",
    loading_studies: "Loading diagnostic studies...",
    lab_imaging_findings: "Laboratory & Imaging Findings",
    study_pending: "Study Pending",
    no_result_recorded: "No result recorded",
    diagnosis_treatment_plan: "Diagnosis / Treatment Plan",
    state_differential_assessment: "State diagnostic results, differential assessment findings, treatment schedules and counseling details...",
    diagnosis_plan_cudur: "Diagnosis / Treatment Plan",

    // Internal Routing
    internal_routing_dispatch: "Internal Routing & Dispatch",
    action_medical_destination: "Action Medical Destination Protocol",
    discharge_home: "Discharge Home",
    send_to_lab: "Send to Lab/X-Ray",
    admit_to_ward: "Admit to Ward",
    refer_to_specialist: "Refer to Specialist",
    misfit_warning_title: "Misfit Protocol Warning",
    misfit_warning_desc: "You wrote {count} tests but the protocol is \"{routing}\". Please change to \"Send to Lab/X-Ray\" to request studies, or remove diagnostics to discharge under \"{routing}\".",
    no_studies_title: "No Diagnostics Selected",
    no_studies_desc: "You have selected the 'Send to Lab/X-Ray' protocol but no diagnostics are selected. Please select from the list.",

    // Laboratory & scan ordering
    laboratory_requests: "Laboratory Requests",
    laboratory_requests_sheybaar: "Laboratory Requests",
    selected_count: "Selected",
    search_blood_tests: "Search blood/fluid tests catalog...",
    no_matching_lab_item: "No matching lab item.",
    subtotal_lab: "Subtotal Lab",
    radiology_imaging: "Radiology & Imaging",
    radiology_imaging_raajada: "Radiology & Imaging",
    search_scans: "Search scans and imaging...",
    no_matching_radiology: "No matching radiology item.",
    subtotal_radiology: "Subtotal Radiology",
    total_lab_subtotal: "Total Laboratory Subtotal",
    total_radiology_subtotal: "Total Radiology Subtotal",
    total_diagnostics_quote: "Total Diagnostics Quote",
    combined_quote_text: "* Combined quote; Releases diagnostic lock upon Cashier clearance",

    // Pharmacy ordering
    pharmacy_prescription_orders: "Pharmacy Prescription Orders",
    meds_count: "Meds",
    medication_search: "Medication Search",
    dosage_label: "Dosage (e.g. 500mg)",
    route_form: "Route/Form",
    frequency_schedule: "Frequency Schedule",
    duration_days: "Duration (Days)",
    add_medication_btn: "Add Medication To Prescription",
    no_medications_prescribed: "No medications currently prescribed.",
    prescribe_correct_combinations: "Please prescribe correct combinations & check patient sensitivity records before saving.",

    // Action button
    send_orders_clear_btn: "Send Orders & Clear Outpatient",

    // Follow up modal
    confirm_followup: "Confirm Follow-Up Scheduling",
    patient_pt: "Patient",
    followup_question: "Is today's visit completed or is a follow-up required?",
    followup_subtext: "The patient has received their prescribed medications. Please select one of the routing options below.",
    discharge_patient_btn_title: "Conclude and Discharge",
    discharge_patient_btn_sub: "DISCHARGE PATIENT",
    schedule_date_btn_title: "Schedule Follow-Up",
    schedule_date_btn_sub: "SCHEDULE DATE",
    quick_presets: "Quick Presets",
    choose_specific_date: "Or Choose Specific Date",
    close_without_saving: "Close Without Saving",
    past: "Past",
    today: "Today",

    // Success outcomes
    consultation_saved_success: "Consultation Saved Successfully!",
    outpatient_reference: "Outpatient",
    file_cleared_msg: "Patient room visit file cleared.",
    diagnostics_booked_msg: "{count} diagnostics booked onto database ledger.",
    pending_lab_payment_msg: "Outpatient moved to \"Pending Lab Payment\". Patient must visit Cashier Counter immediately.",
    medicines_saved_msg: "Outpatient medicines saved to pharmacy order desk.",
    close_next_patient: "Close & Next Patient",
    saved_with_followup: "Consultation and follow-up appointment ({date}) finalized perfectly for {name}!",
    consultation_perfect: "Consultation finalized perfectly for {name}.",
    orders_routed: "Orders successfully routed to Main Cashier & Pharmacy desking counters!"
  },
  so: {
    // Header & Base
    maida_clinical_hub: "Ma'ida Clinical Hub",
    outpatient_consultations: "La-tashiyada bukaan-socodka & dalabaadka degdega ah",
    sign_out: "Ka bax",
    room: "QOLKA",
    md_portal: "MD Portal",

    // Sidebar / Consultation Queue
    waiting_queue: "Safka Sugitaanka",
    active: "Shaqaynaya",
    search_placeholder: "Ka raadi PT Reference / Magaca...",
    initial_consultations: "Bukaanada Cusub (New)",
    retests_results: "Kuwa soo laabtay / Baaritaan (Return)",
    no_active_patients: "Ma jiraan bukaan ku jiro qaybtaan.",
    all_clear: "Dhammaan waa nadiif!",
    choose_candidate: "Fadlan dooro bukaan ku jira safka si aad u bilowdo. Calaamadaha muhiimka ah (Vitals) iyo qoraallada bukaan-socodka ayaa si toos ah u soo baxaya.",
    clinician_medical_desk: "Xafiiska Dhakhtarka",
    patients_pending: "Bukaanada ku Sugan Safka",
    secure_billing: "Isku-xidhka Lacag-bixinta oo Sugan 100%",

    // Vitals block
    view_history: "Eeg Taariikhda",
    history: "Taariikhda",
    triage: "Heerka Degdegga",
    vitals_readings: "Calaamadaha Muhiimka ah (Vitals)",
    retrieving_intake: "La soo rarayaa calaamadaha...",
    no_vitals_found: "Wax calaamado muhiim ah (Vitals) laguma soo qorin Triage-ka.",
    triage_symptoms: "Astaamaha ka soo baxay Triage-ka:",
    bp_murg: "Cadaadiska Dhiigga (BP)",
    pulse_rate: "Garaaca Wadnaha",
    temp: "Heerkulka",
    weight: "Miisaanka",
    allergies: "Xasaasiyadaha",
    nkda: "NKDA",

    // Past History Log
    taariikhda_caafimaad: "Taariikhda Caafimaad",
    searching_medical_archives: "La baarayo taariikhda bukaanka...",
    no_ancient_files: "Ma jirto taariikh caafimaad oo hore oo loo hayo bukaankan.",
    visit_date: "Taariikhda Booqashada",
    default_discharge: "Bixid Caadi ah",
    chief_complaint_hist: "Cabashada Bukaanka",
    assessment_diagnosis: "Baadhista & Cudur-aqoonsiga",
    no_written_diagnosis: "Ma jiro faahfaahin cudur-aqoonsi oo la qoray.",
    no_consultation_notes: "Ma jiraan qoraallo wada-tashi oo la diiwaan-geliyey intii lagu jiray casharkan.",
    lab_tests_ordered: "Baaritaanka Laboratory-ga ee la Dalbaday",
    pending_results: "Natiijooyinka oo dhiman",
    prescriptions_list: "Liiska Daawooyinka Farmasiga",
    close_records: "Xidh",

    // Clinical Charting & Notes
    consultation_notes: "Qoraallada dhakhtarka (Wada-tashiga)",
    chief_complaint: "Cabashada Bukaanka (Chief Complaint)",
    chief_complaint_req: "Cabashada Bukaanka *",
    write_outpatient_complaints: "Ku qor halkan dhibaatooyinka caafimaad & mudada ay socdeen...",
    loading_studies: "La soo rarayaa natiijooyinka baaritaanada...",
    lab_imaging_findings: "Natiijooyinka Sheybaarka & Raajada",
    study_pending: "Baadhista oo socota",
    no_result_recorded: "Wax natiijo ah lama hayo",
    diagnosis_treatment_plan: "Diagnosis / Qorshaha Daawaynta",
    state_differential_assessment: "Ku qor halkan qorshaha guud ee daawaynta, cudur-aqoonsiga iyo talooyinka bukaanka...",
    diagnosis_plan_cudur: "Cudur-Aqoonsiga & Qorshaha Daawaynta",

    // Internal Routing
    internal_routing_dispatch: "U Wareejinta & Dirista Bukaanka",
    action_medical_destination: "Goobta Xigta ee Bukaanka",
    discharge_home: "U fasax Guriga",
    send_to_lab: "U dir Sheybaarka/Raajada",
    admit_to_ward: "Seexi Qaybta Bukaan-jiifka",
    refer_to_specialist: "U wareeji Dhakhtar Kale",
    misfit_warning_title: "Digniin ku saabsan protocol-ka (Misfit)",
    misfit_warning_desc: "Waxaad dooratay {count} baaritaan laakiin protocol-ka aad dooratay waa \"{routing}\". Fadlan dooro \"Send to Lab/X-Ray\" si loo diro dalabaadka, ama ka saar baaritaanada si bukaanka loo fasaxo.",
    no_studies_title: "La'aanta Baaritaanada (No studies listed)",
    no_studies_desc: "Waxa aad doortay protocol-ka \"Send to Lab/X-Ray\" balse wax baaritaan ah (Laboratory/X-Ray) wali ma aadan dooran. Fadlan ka dooro liiska dhanka midig.",

    // Laboratory & Scan ordering
    laboratory_requests: "Dalabaadka Sheybaarka",
    laboratory_requests_sheybaar: "Dalabaadka Sheybaarka",
    selected_count: "La doortay",
    search_blood_tests: "Raadi dalabaadka sheybaarka...",
    no_matching_lab_item: "Sheybaar ku habboon lama helin.",
    subtotal_lab: "Subtotal Sheybaar",
    radiology_imaging: "Raajada & Sawirada",
    radiology_imaging_raajada: "Raajada & Sawirada",
    search_scans: "Raadi nooca raajada...",
    no_matching_radiology: "Cilmi-baaris ku habboon lama helin.",
    subtotal_radiology: "Subtotal Raajo",
    total_lab_subtotal: "Wadar Lab",
    total_radiology_subtotal: "Wadar Raajo & Sawiro",
    total_diagnostics_quote: "Wadarta Dalabaadka Baaritaanada",
    combined_quote_text: "* Wadar isugu jir; Waxay furmi doontaa marka Khasnaddaydu lacagta xaqiijiso",

    // Pharmacy ordering
    pharmacy_prescription_orders: "Dalabaadka Dawooyinka Farmasiga",
    meds_count: "Daawo",
    medication_search: "Raadi Dawada (Magaca)",
    dosage_label: "Qiyaasta (Tusaale: 500mg)",
    route_form: "QAABKA / MEESHA LOO MARINAYO",
    frequency_schedule: "MUGGA / GOORNAHA QAADASHADA",
    duration_days: "Mudada (Maalmo)",
    add_medication_btn: "Ku dar Dawada Resaytka",
    no_medications_prescribed: "Wali wax dawo ah laguma qorin warqaddan.",
    prescribe_correct_combinations: "Fadlan iska hubi isku-dhafka saxda ah adoo xisaabinaya xasaasiyadda bukaanka ka hor kaydinta dhabta ah.",

    // Action button
    send_orders_clear_btn: "Xaqiiji oo Sii-daay Bukaanka",

    // Follow up modal
    confirm_followup: "Xaqiijinta Booqashada Labaad",
    patient_pt: "Bukaanka",
    followup_question: "Ma isku dhammaatay booqashada maanta mise Follow-Up (Ballan labaad) ayaa u baahan?",
    followup_subtext: "Bukaan-socodku wuxuu qaatay dawooyin lagugu qoray warqadda dhakhtarka. Fadlan dooro mid ka mid ah labada wadiiqo ee hoose.",
    discharge_patient_btn_title: "Xaqiiji xaaladda",
    discharge_patient_btn_sub: "DIIWAANGELI KA SAARISTA",
    schedule_date_btn_title: "Samee Follow-Up",
    schedule_date_btn_sub: "DOORO TAARIIKHDII",
    quick_presets: "Qorsheyn Degdeg ah (Quick Presets)",
    choose_specific_date: "Ama Dooro Taariikh Gaar ah",
    close_without_saving: "Xidh adoon badbaadin",
    past: "Hore",
    today: "Maanta",

    // Success outcomes
    consultation_saved_success: "La xaqiijiyey oo si guul leh loo kaydiyey!",
    outpatient_reference: "Bukaanka",
    file_cleared_msg: "Faylka booqashada qolka waa la nadiifiyey.",
    diagnostics_booked_msg: "{count} baaritaan ayaa lagu qoray dhabarka nidaamka database-ka.",
    pending_lab_payment_msg: "Bukaanka waxaa loo wareejiyey \"Pending Lab Payment\". Fadlan u dir dhanka qaataha lacagta khasnadda.",
    medicines_saved_msg: "Daawooyinka waxaa lagu guuleystay in loo soo bandhigo miiska farmasiga.",
    close_next_patient: "Xidh & Bukaan-socodka Xiga",
    saved_with_followup: "Consultation iyo ballantii dambe ({date}) si habboon ayaa loogu kaydiyay {name}!",
    consultation_perfect: "Wada-tashiga waxaa si guul leh loogu kaydiyay {name}.",
    orders_routed: "Dalabaadka si guul leh ayaa loogu gudbiyay Main Cashier & Farmasiga!"
  }
};

export default function DoctorDashboard({ user, onLogout, onProfileUpdate }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Dynamic Language Selector State & Persistence (Session Persistent with Zero Refresh)
  const [lang, setLang] = useState(localStorage.getItem("doctor_dashboard_lang") || "en");

  const changeLanguage = (newLang) => {
    setLang(newLang);
    localStorage.setItem("doctor_dashboard_lang", newLang);
  };

  const t = (key, params = {}) => {
    const translations = TRANSLATIONS[lang] || TRANSLATIONS["en"];
    let text = translations[key] || TRANSLATIONS["en"][key] || key;
    Object.keys(params).forEach((paramKey) => {
      text = text.replaceAll(`{${paramKey}}`, params[paramKey]);
    });
    return text;
  };

  // Consultation Waiting Queue and Search filters
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeQueueTab, setActiveQueueTab] = useState("new"); // "new" or "return"
  const [tickerTime, setTickerTime] = useState(Date.now());

  // Active Consult Patient Session state
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [vitals, setVitals] = useState(null);
  const [vitalsLoading, setVitalsLoading] = useState(false);
  const [activeVisitLabOrders, setActiveVisitLabOrders] = useState([]);
  const [activeVisitRadOrders, setActiveVisitRadOrders] = useState([]);
  const [activeVisitLabOrdersLoading, setActiveVisitLabOrdersLoading] = useState(false);
  const [activeVisitRadOrdersLoading, setActiveVisitRadOrdersLoading] = useState(false);

  // SECTION 1: Laboratory & X-Ray checklist
  const [allLabDiagnostics, setAllLabDiagnostics] = useState([]);
  const [allRadiologyDiagnostics, setAllRadiologyDiagnostics] = useState([]);
  const [selectedLabs, setSelectedLabs] = useState([]);
  const [selectedRadiology, setSelectedRadiology] = useState([]);
  const [labSearch, setLabSearch] = useState("");
  const [radiologySearch, setRadiologySearch] = useState("");

  // SECTION 2: Pharmacy Prescriptions Terminal states
  const [prescriptions, setPrescriptions] = useState([]); 
  const [pendingPrescriptions, setPendingPrescriptions] = useState([]);
  const [medQuery, setMedQuery] = useState("");
  const [medicationsInventory, setMedicationsInventory] = useState([]);
  const [showMedsDropdown, setShowMedsDropdown] = useState(false);
  
  // Custom configured prescription form inputs
  const [formMedication, setFormMedication] = useState("");
  const [selectedMedObject, setSelectedMedObject] = useState(null);
  const [formDosage, setFormDosage] = useState("500mg");
  const [customStrength, setCustomStrength] = useState("");
  const [formRoute, setFormRoute] = useState("Oral");
  const [formFrequency, setFormFrequency] = useState("1x3");
  const [formDuration, setFormDuration] = useState("5");
  const [formDoseAmount, setFormDoseAmount] = useState("1");
  const [formDoseUnit, setFormDoseUnit] = useState("Tablet(s)");
  const [formTiming, setFormTiming] = useState("After Meals");
  const [isCustomInstructions, setIsCustomInstructions] = useState(false);
  const [customInstructionsText, setCustomInstructionsText] = useState("");

  // SECTION 3: Clinical Notes and Routing
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [diagnosisNote, setDiagnosisNote] = useState("");
  const [internalRouting, setInternalRouting] = useState("Discharge Home"); 

  // Wait time real-time ticker effect
  useEffect(() => {
    const timer = setInterval(() => {
      setTickerTime(Date.now());
    }, 60000); // Trigger re-render every minute
    return () => clearInterval(timer);
  }, []);

  // Auto-detect and restrict route based on medication selection (Tablet/Oral vs Injection)
  useEffect(() => {
    if (!formMedication) return;
    const lower = formMedication.toLowerCase();
    const isInj = lower.includes("injection") || 
                  lower.includes("vial") || 
                  lower.includes("ampotle") || 
                  lower.includes("ampoule") || 
                  lower.includes(" im ") || 
                  lower.includes(" iv ") || 
                  lower.endsWith(" iv") || 
                  lower.endsWith(" im") || 
                  (selectedMedObject && (selectedMedObject.item_type || "").toLowerCase().includes("injection"));
    if (isInj) {
      if (formRoute === "Oral") {
        setFormRoute("IV");
      }
    } else {
      if (formRoute === "IV" || formRoute === "IM") {
        setFormRoute("Oral");
      }
    }
  }, [formMedication, selectedMedObject, formRoute]);

  // SECTION 4: Past Medical History Timeline drawer
  const [showHistory, setShowHistory] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [patientHistoryList, setPatientHistoryList] = useState([]);
  const [historyPatient, setHistoryPatient] = useState(null);

  // Toast / Status elements
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [lastSubmittedPatient, setLastSubmittedPatient] = useState("");
  const [lastSubmittedLabsCount, setLastSubmittedLabsCount] = useState(0);

  // SECTION 5: Conditional Follow-Up Modal state and variables
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [showCalendarInModal, setShowCalendarInModal] = useState(false);
  const [selectedFollowUpDate, setSelectedFollowUpDate] = useState("");
  const [currentCalendarMonth, setCurrentCalendarMonth] = useState(new Date("2026-06-08"));
  const [modalError, setModalError] = useState(null);
  const [viewingResult, setViewingResult] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);

  // ================= CLINICAL COMMAND CENTER STATES & LOGIC =================
  const [activeMainTab, setActiveMainTab] = useState("dashboard"); // "dashboard" | "appointments" | "reports" | "settings"
  const [sidebarExpanded, setSidebarExpanded] = useState(() => {
    const saved = localStorage.getItem("doctor_sidebar_expanded");
    return saved === null ? true : saved === "true";
  });
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("doctor_theme") || "light";
  });

  // Appointments Calendar States
  const [appointmentsList, setAppointmentsList] = useState([]);
  const [aptLoading, setAptLoading] = useState(false);
  const [aptViewMode, setAptViewMode] = useState("daily"); // "daily" | "range"
  const [aptStartDate, setAptStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [aptEndDate, setAptEndDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
  const [aptSearch, setAptSearch] = useState("");

  // Reports and Analytics States
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsVisits, setReportsVisits] = useState([]);
  const [reportsInterval, setReportsInterval] = useState("30"); // "7" | "30" | "90"

  // Settings custom states
  const [settingsRoom, setSettingsRoom] = useState(user?.room_number || "");
  const [settingsName, setSettingsName] = useState(user?.full_name || "");
  const [settingsCurrentPass, setSettingsCurrentPass] = useState("");
  const [settingsNewPass, setSettingsNewPass] = useState("");
  const [settingsConfirmPass, setSettingsConfirmPass] = useState("");
  const [settingsMsg, setSettingsMsg] = useState(null);
  const [settingsSubmitting, setSettingsSubmitting] = useState(false);

  // Constants
  const todayStr = new Date().toISOString().split('T')[0];

  // Toggle Sidebar Collapse
  const handleToggleSidebar = () => {
    const nextVal = !sidebarExpanded;
    setSidebarExpanded(nextVal);
    localStorage.setItem("doctor_sidebar_expanded", String(nextVal));
  };

  // Toggle UI Theme Preference
  const handleToggleTheme = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    localStorage.setItem("doctor_theme", nextTheme);
  };

  // Fetch Scheduled Appointments Joined with Patients & Visits
  const fetchScheduledAppointments = async () => {
    setAptLoading(true);
    try {
      let query = supabase
        .from("appointments")
        .select(`
          *,
          patient:patients(id, full_name, mrn, phone),
          visit:visits(visit_type)
        `)
        .eq("doctor_id", user?.id);

      if (aptViewMode === "daily") {
        query = query.eq("appointment_date", todayStr);
      } else {
        if (aptStartDate) query = query.gte("appointment_date", aptStartDate);
        if (aptEndDate) query = query.lte("appointment_date", aptEndDate);
      }

      const { data, error } = await query.order("appointment_date", { ascending: true });
      if (error) throw error;
      setAppointmentsList(data || []);
    } catch (err) {
      console.error("Failed to fetch doctor appointments:", err);
    } finally {
      setAptLoading(false);
    }
  };

  // Fetch Reports Productivity Statistics
  const fetchDoctorReportsData = async () => {
    setReportsLoading(true);
    try {
      const { data, error } = await supabase
        .from("visits")
        .select(`
          *,
          patient:patients(full_name, mrn),
          consultations(created_at)
        `)
        .eq("doctor_id", user?.id)
        .order("created_at", { ascending: true });

      if (error) throw error;
      setReportsVisits(data || []);
    } catch (err) {
      console.error("Failed to fetch reports data:", err);
    } finally {
      setReportsLoading(false);
    }
  };

  // Profile Form Handler
  const handleUpdateDoctorProfile = async (e) => {
    e.preventDefault();
    if (!settingsName.trim()) {
      setSettingsMsg({ type: "error", text: "Display Name cannot be empty." });
      return;
    }
    setSettingsSubmitting(true);
    setSettingsMsg(null);
    try {
      const { error } = await supabase
        .from("users")
        .update({
          full_name: settingsName.trim(),
          room_number: settingsRoom.trim()
        })
        .eq("id", user.id);

      if (error) throw error;

      if (onProfileUpdate) {
        onProfileUpdate({
          ...user,
          full_name: settingsName.trim(),
          room_number: settingsRoom.trim()
        });
      }
      setSettingsMsg({ type: "success", text: "Profile information saved successfully!" });
    } catch (err) {
      setSettingsMsg({ type: "error", text: err.message || "Failed to update profile." });
    } finally {
      setSettingsSubmitting(false);
    }
  };

  // Password Form Handler
  const handleUpdateDoctorPassword = async (e) => {
    e.preventDefault();
    if (!settingsCurrentPass) {
      setSettingsMsg({ type: "error", text: "Please enter your current password." });
      return;
    }
    if (settingsNewPass.length < 6) {
      setSettingsMsg({ type: "error", text: "New password must be at least 6 characters." });
      return;
    }
    if (settingsNewPass !== settingsConfirmPass) {
      setSettingsMsg({ type: "error", text: "Passwords do not match." });
      return;
    }

    setSettingsSubmitting(true);
    setSettingsMsg(null);
    try {
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: settingsCurrentPass
      });

      if (verifyError) {
        throw new Error("Invalid current password.");
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: settingsNewPass
      });

      if (updateError) throw updateError;

      setSettingsMsg({ type: "success", text: "Password changed successfully!" });
      setSettingsCurrentPass("");
      setSettingsNewPass("");
      setSettingsConfirmPass("");
    } catch (err) {
      setSettingsMsg({ type: "error", text: err.message || "Failed to change password." });
    } finally {
      setSettingsSubmitting(false);
    }
  };

  // Trigger loading of dynamic clinical views
  useEffect(() => {
    if (activeMainTab === "appointments") {
      fetchScheduledAppointments();
    }
  }, [activeMainTab, aptViewMode, aptStartDate, aptEndDate]);

  useEffect(() => {
    if (activeMainTab === "reports") {
      fetchDoctorReportsData();
    }
  }, [activeMainTab, reportsInterval]);

  // Redesign Accordion States
  const [accordionOpen, setAccordionOpen] = useState({
    labs: true,
    radiology: false,
    pharmacy: true
  });

  const toggleAccordion = (key) => {
    setAccordionOpen(prev => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    fetchNotifications();
    const chan = supabase
      .channel('doctor-alerts')
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'system_notifications', 
        filter: `recipient_id=eq.${user.id}` 
      }, (payload) => {
        setNotifications(prev => [payload.new, ...prev]);
      })
      .subscribe();
    return () => supabase.removeChannel(chan);
  }, [user.id]);

  const fetchNotifications = async () => {
    const { data } = await supabase
      .from('system_notifications')
      .select('*')
      .eq('recipient_id', user.id)
      .eq('is_read', false)
      .order('created_at', { ascending: false });
    if (data) setNotifications(data);
  };

  const markRead = async (id) => {
    await supabase.from('system_notifications').update({ is_read: true }).eq('id', id);
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  // Initialize and subscribe to real-time visit changes
  useEffect(() => {
    fetchQueue();
    fetchDiagnosticsPricing();
    fetchInventory();

    const channel = supabase
      .channel("doctor-visits-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "visits" },
        (payload) => {
          fetchQueue();
          if (payload.eventType === 'UPDATE' && payload.new.status === 'Results Ready for Review' && payload.new.doctor_id === user.id) {
            // Find patient name in existing queue for better toast
            const patientObj = queue.find(v => v.id === payload.new.id)?.patient;
            const patientName = patientObj?.full_name || "Patient";
            
            setMsg({ 
              type: "success", 
              text: lang === "so" 
                ? `Natiijadii baaritaanka ${patientName} waa diyaar! Bukaanka wuxuu ku jiraa safka Celiska.` 
                : `Diagnostic report ready for ${patientName}! Patient moved to the Return queue.` 
            });
          }
        }
      )
      .subscribe();

    // Subscribe to inventory changes
    const inventoryChannel = supabase
      .channel("inventory-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "medications_inventory" }, () => fetchInventory())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(inventoryChannel);
    };
  }, []);

  const fetchInventory = async () => {
    try {
      const { data, error } = await supabase
        .from("medications_inventory")
        .select("*")
        .order("medication_name");
      if (error) throw error;
      setMedicationsInventory(data || []);
    } catch (err) {
      console.error("Inventory fetch failed:", err);
    }
  };

  const fetchPrescriptions = async (visitId) => {
    try {
      const { data, error } = await supabase
        .from("prescriptions")
        .select("*")
        .eq("visit_id", visitId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      setPrescriptions(data || []);
    } catch (err) {
      console.error("Failed to load active visit prescriptions:", err);
    }
  };

  // Fetch inpatient doctor queues
  const fetchQueue = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("visits")
        .select(`
          *, 
          patient:patients(*, appointments(*)),
          lab_orders(status),
          radiology_orders(status)
        `)
        .eq("doctor_id", user.id)
        .in("status", ["Pending Consultation", "sent_to_diagnostics", "Pending Lab Test", "Pending Lab Payment", "Ready for Consultation", "Results Ready for Review"])
        .order("created_at", { ascending: true });

      if (error) throw error;
      setQueue(data || []);
    } catch (err) {
      console.error("Queue query failed:", err);
      setMsg({ type: "error", text: "Ma heli karo bukaannada halkan: " + err.message });
    } finally {
      setLoading(false);
    }
  };

  // Pull diagnostics services
  const fetchDiagnosticsPricing = async () => {
    try {
      const { data, error } = await supabase
        .from("services_master_pricing")
        .select("*")
        .in("category", ["lab", "xray"])
        .order("item_name", { ascending: true });

      if (error) throw error;
      
      const labData = data?.filter(item => item.category === 'lab') || [];
      const xrayData = data?.filter(item => item.category === 'xray') || [];

      if (labData.length > 0 || xrayData.length > 0) {
        setAllLabDiagnostics(labData);
        setAllRadiologyDiagnostics(xrayData);
      } else {
        setAllLabDiagnostics(CLINICAL_DIAG_TESTS.filter(t => t.category === 'lab'));
        setAllRadiologyDiagnostics(CLINICAL_DIAG_TESTS.filter(t => t.category === 'xray'));
      }
    } catch (err) {
      console.warn("Pricing table lookup failed, using clinical fallback tests:", err);
      setAllLabDiagnostics(CLINICAL_DIAG_TESTS.filter(t => t.category === 'lab'));
      setAllRadiologyDiagnostics(CLINICAL_DIAG_TESTS.filter(t => t.category === 'xray'));
    }
  };

  // Handle selected outpatient session loading
  const handleSelectVisit = async (visit) => {
    setSelectedVisit(visit);
    setSelectedLabs([]);
    setSelectedRadiology([]);
    setPrescriptions([]);
    setPendingPrescriptions([]); // Clear local doctor script batch
    setDiagnosisNote("");
    setInternalRouting("Discharge Home");
    setMsg(null);
    setActiveVisitLabOrders([]);
    
    // Load live prescriptions from DB
    fetchPrescriptions(visit.id);

    // Load active patient lab and radiology studies
    setActiveVisitLabOrdersLoading(true);
    setActiveVisitRadOrdersLoading(true);
    try {
      const { data: labs, error: labsErr } = await supabase
        .from("lab_orders")
        .select("*")
        .eq("visit_id", visit.id);
      if (labsErr) throw labsErr;
      setActiveVisitLabOrders(labs || []);

      const { data: rads, error: radsErr } = await supabase
        .from("radiology_orders")
        .select("*")
        .eq("visit_id", visit.id);
      if (radsErr) throw radsErr;
      setActiveVisitRadOrders(rads || []);

    } catch (e) {
      console.error("Failed loading active patient diagnostic orders:", e);
    } finally {
      setActiveVisitLabOrdersLoading(false);
      setActiveVisitRadOrdersLoading(false);
    }

    // Load patient vitals
    setVitalsLoading(true);
    try {
      const { data: vv, error: ev } = await supabase
        .from("visit_vitals")
        .select("*")
        .eq("visit_id", visit.id)
        .maybeSingle();

      if (vv) {
        setVitals(vv);
        setChiefComplaint(vv.reason_for_visit || "");
      } else {
        // Fallback to patient_vitals
        const { data: pv, error: ep } = await supabase
          .from("patient_vitals")
          .select("*")
          .eq("visit_id", visit.id)
          .maybeSingle();

        if (pv) {
          setVitals({
            blood_pressure: pv.blood_pressure,
            systolic_bp: pv.blood_pressure ? parseInt(pv.blood_pressure.split("/")[0]) : null,
            diastolic_bp: pv.blood_pressure ? parseInt(pv.blood_pressure.split("/")[1]) : null,
            temperature: pv.temperature,
            heart_rate: pv.pulse_rate,
            weight_kg: pv.weight,
            height_cm: pv.height,
            reason_for_visit: "Basic vitals recorded by nurse.",
            known_allergies: "NKDA"
          });
          setChiefComplaint("Basic clinical physical examination requested.");
        } else {
          setVitals(null);
          setChiefComplaint("");
        }
      }
    } catch (err) {
      console.error("Vitals load failed:", err);
      setVitals(null);
      setChiefComplaint("");
    } finally {
      setVitalsLoading(false);
    }
  };

  // Open & query patient history chronology
  const handleOpenHistoryDrawer = async (customPatient = null) => {
    const targetPatient = customPatient || selectedVisit?.patient;
    if (!targetPatient?.id) return;
    setHistoryPatient(targetPatient);
    setShowHistory(true);
    setHistoryLoading(true);
    try {
      let { data, error } = await supabase
        .from("visits")
        .select(`
          id,
          created_at,
          status,
          triage_level,
          internal_routing,
          consultations (
            chief_complaint,
            diagnosis
          ),
          lab_orders (
            test_name,
            results,
            status,
            payment_status
          ),
          prescriptions (
            medication,
            dosage,
            route,
            frequency,
            duration,
            status
          )
        `)
        .eq("patient_id", targetPatient.id)
        .order("created_at", { ascending: false });

      if (error && (error.code === "PGRST204" || error.code === "42703" || error.message?.includes("could not find"))) {
        console.warn("Retrying history fetch without newer schema columns");
        const retryRes = await supabase
          .from("visits")
          .select(`
            id,
            created_at,
            status,
            triage_level,
            consultations (
              chief_complaint,
              diagnosis
            ),
            lab_orders (
              test_name,
              results,
              status,
              payment_status
            ),
            prescriptions (
              medication,
              dosage,
              status
            )
          `)
          .eq("patient_id", targetPatient.id)
          .order("created_at", { ascending: false });
        data = retryRes.data;
        error = retryRes.error;
      }

      if (error) throw error;
      setPatientHistoryList(data || []);
    } catch (err) {
      console.error("Historical record loading failed:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  // Lab checklist management
  const handleToggleLab = (item) => {
    let nextLabs;
    if (selectedLabs.some((l) => l.item_name === item.item_name)) {
      nextLabs = selectedLabs.filter((l) => l.item_name !== item.item_name);
    } else {
      nextLabs = [...selectedLabs, item];
    }
    setSelectedLabs(nextLabs);
    if (nextLabs.length > 0 || selectedRadiology.length > 0) {
      setInternalRouting("Send to Lab/X-Ray");
    } else {
      setInternalRouting("Discharge Home");
    }
  };

  // Radiology checklist management
  const handleToggleRadiology = (item) => {
    let nextRad;
    if (selectedRadiology.some((l) => l.item_name === item.item_name)) {
        nextRad = selectedRadiology.filter((l) => l.item_name !== item.item_name);
    } else {
        nextRad = [...selectedRadiology, item];
    }
    setSelectedRadiology(nextRad);
    if (nextRad.length > 0 || selectedLabs.length > 0) {
      setInternalRouting("Send to Lab/X-Ray");
    } else {
      setInternalRouting("Discharge Home");
    }
  };

  // Auto-populate helper upon selecting a medication from the autocomplete search results
  const handleSelectMedicationItem = (medItem) => {
    const medName = typeof medItem === 'string' ? medItem : medItem.medication_name;
    const isObj = typeof medItem === 'object';
    
    setFormMedication(medName);
    setMedQuery("");
    const selectedObj = isObj ? medItem : null;
    setSelectedMedObject(selectedObj);
    setShowMedsDropdown(false);

    // Auto-populate: check if name or item_type implies injectable
    const lower = medName.toLowerCase();
    
    let route = "Oral";
    let doseUnit = "Tablet(s)";
    
    if (selectedObj?.route) {
        route = selectedObj.route;
    } else {
        if (lower.includes(" iv ") || lower.endsWith(" iv")) route = "IV";
        else if (lower.includes(" im ") || lower.endsWith(" im")) route = "IM";
        else if (lower.includes("injection") || lower.includes("vial") || lower.includes("ampoule")) route = "Injection";
    }
    
    if (selectedObj?.dosage_type) {
        doseUnit = selectedObj.dosage_type;
    } else if (selectedObj?.item_type) {
        doseUnit = selectedObj.item_type;
    } else {
        if (lower.includes("syrup") || lower.includes("susp")) doseUnit = "Syrup (ml)";
        else if (lower.includes("injection") || lower.includes("vial")) doseUnit = "Injection(s)";
        else if (lower.includes("capsule")) doseUnit = "Capsule(s)";
    }
    
    setFormRoute(route);
    setFormDoseUnit(doseUnit);

    const isInj = route === "IV" || route === "IM" || route === "Injection";

    if (isInj) {
      // Auto-populate dosage with common injectable units
      let matchedDose = "1 vial";
      if (lower.includes("1g")) matchedDose = "1g";
      else if (lower.includes("2g")) matchedDose = "2g";
      else if (lower.includes("500mg")) matchedDose = "500mg";
      else if (lower.includes("250mg")) matchedDose = "250mg";
      else if (lower.includes("60mg")) matchedDose = "1 vial"; // e.g. Artesunate 60mg
      setFormDosage(matchedDose);
    } else {
      // Auto-populate dosage with common oral units
      let matchedDose = "500mg";
      if (lower.includes("125mg")) matchedDose = "125mg";
      else if (lower.includes("250mg")) matchedDose = "250mg";
      else if (lower.includes("1g")) matchedDose = "1g";
      else if (lower.includes("1.5g")) matchedDose = "1.5g";
      else if (lower.includes("5ml")) matchedDose = "5ml";
      else if (lower.includes("10ml")) matchedDose = "10ml";
      else if (lower.includes("2 pills")) matchedDose = "2 pills";
      setFormDosage(matchedDose);
    }

    // Reset timing, frequency, duration, quantity to standard defaults to prevent cross-contamination
    setFormTiming("With Food");
    setFormFrequency("1x3");
    setFormDoseAmount("1");
    setFormDuration("5");
    setCustomStrength("");
  };

  // Prescription session list management - Batch Cart additions
  const handleAddNewScriptToBatch = () => {
    if (!formMedication || !formMedication.trim()) {
      alert(lang === "en" ? "Please specify or select a medication first." : "Fadlan horta dooro ama qor daawada.");
      return;
    }

    // Check stock if selected from inventory
    if (selectedMedObject && selectedMedObject.stock_quantity <= 0) {
      alert(lang === "so" ? "Dawadan hadda diyaar maahan (Out of Stock)" : "This medication is currently out of stock.");
      return;
    }

    // Validation
    let finalDosage = "";
    let finalInstructions = "";

    // Determine strength unit
    const activeDosage = formDosage === "Custom Strength" ? customStrength : formDosage;
    if (!activeDosage) {
      alert(lang === "en" ? "Please specify a dosage strength." : "Fadlan qor qiyaasta daawada.");
      return;
    }
    finalDosage = activeDosage;
    finalInstructions = `Dose: ${formDoseAmount} ${formDoseUnit} • Freq: ${formFrequency} • Timing: ${formTiming}`;

    const newRx = {
      medication_id: selectedMedObject?.id || null,
      medication_name: formMedication,
      dosage: finalDosage,
      duration: parseInt(formDuration) || 5,
      frequency: formFrequency,
      route: formRoute,
      dose_amount: formDoseAmount,
      dose_unit: formDoseUnit,
      timing: formTiming || "After Meals",
      doctor_notes: finalInstructions
    };

    setPendingPrescriptions([...pendingPrescriptions, newRx]);
    
    // Clear and reset config
    setFormMedication("");
    setSelectedMedObject(null);
    setMedQuery("");
    setShowMedsDropdown(false);
    
    setFormDosage("500mg");
    setCustomStrength("");
    setFormDuration("5");
    setFormDoseAmount("1");
    setFormFrequency("1x3");
    setFormTiming("After Meals");
    
    setMsg({
      type: "success",
      text: lang === "en" ? "Added to pending compilation batch." : "Daawada waxaa lagu daray liiska ku-meel-gaarka ah."
    });
  };

  const handleEditPendingPrescription = (index) => {
    const rx = pendingPrescriptions[index];
    if (!rx) return;

    // Load values back into interactive states
    setFormMedication(rx.medication_name);
    // Find matching object if inventory is loaded
    const matchedObj = medicationsInventory.find(m => m.id === rx.medication_id || m.medication_name === rx.medication_name);
    setSelectedMedObject(matchedObj || null);

    const standardDoseUnits = ["125mg", "250mg", "500mg", "1g", "5ml susp", "1 vial", "2ml", "5ml", "10ml"];
    if (standardDoseUnits.includes(rx.dosage)) {
      setFormDosage(rx.dosage);
      setCustomStrength("");
    } else {
      setFormDosage("Custom Strength");
      setCustomStrength(rx.dosage);
    }

    setFormRoute(rx.route || "Oral");
    setFormFrequency(rx.frequency);
    setFormDuration(String(rx.duration));
    setFormDoseAmount(String(rx.dose_amount || "1"));
    setFormDoseUnit(rx.dose_unit || "Tablet(s)");
    setFormTiming(rx.timing || "After Meals");
    setIsCustomInstructions(rx.isCustom || false);
    setCustomInstructionsText(rx.customText || "");

    // Remove from compilation shopping cart so they can edit it and re-add it
    setPendingPrescriptions(pendingPrescriptions.filter((_, idx) => idx !== index));
    setMsg({
      type: "success",
      text: lang === "en" ? "Transferred script back to form for editing." : "Daawadii waa lagu soo celiyey foomka si aad u saxdo."
    });
  };

  const handleRemovePendingPrescription = (index) => {
    setPendingPrescriptions(pendingPrescriptions.filter((_, idx) => idx !== index));
  };

  const handleSendAllToPharmacy = async () => {
    if (!selectedVisit) {
      alert("No active patient selected.");
      return;
    }

    if (pendingPrescriptions.length === 0) {
      alert(lang === "en" ? "Pending prescription shopping cart is empty." : "Ma jiraan wax dawooyin ah oo ku jira liiska.");
      return;
    }

    setSubmitting(true);
    setMsg(null);

    try {
      // 1. Prepare dynamic batch insert payloads with fallback for doctor_id and doctor_notes
      const payloads = pendingPrescriptions.map(rx => ({
        visit_id: selectedVisit.id,
        medication_id: rx.medication_id || null,
        medication_name: rx.medication_name,
        dosage: `${rx.dosage} (${rx.dose_amount} ${rx.dose_unit})`,
        route: rx.route || "Oral",
        frequency: rx.frequency || "1x1",
        duration: parseInt(rx.duration) || 5,
        payment_status: "Pending Payment",
        status: "Sent to Pharmacy",
        doctor_id: user?.id || null,
        doctor_notes: rx.doctor_notes
      }));

      let rxError = null;
      let rxResponse = null;

      try {
        const primaryRes = await supabase
          .from("prescriptions")
          .insert(payloads)
          .select();
        rxError = primaryRes.error;
        rxResponse = primaryRes.data;
      } catch (err) {
        rxError = err;
      }

      // If schema cache states that 'doctor_notes' or 'doctor_id' doesn't exist yet, retry by stripping and appending notes inside dosage
      if (rxError && (
        rxError.message?.includes("doctor_notes") || 
        rxError.message?.includes("doctor_id") || 
        rxError.code === "PGRST204" || 
        String(rxError.message || "").toLowerCase().includes("doctor_notes") ||
        String(rxError.message || "").toLowerCase().includes("doctor_id")
      )) {
        console.warn("Retrying batch prescription insert by stripping doctor_notes due to cached DB schema state...");
        const strippedPayloads = pendingPrescriptions.map(rx => ({
          visit_id: selectedVisit.id,
          medication_id: rx.medication_id || null,
          medication_name: rx.medication_name,
          dosage: `${rx.dosage} (${rx.dose_amount} ${rx.dose_unit})`,
          route: rx.route || "Oral",
          frequency: rx.frequency || "1x1",
          duration: parseInt(rx.duration) || 5,
          payment_status: "Pending Payment",
          status: "Sent to Pharmacy"
        }));

        const retryRes = await supabase
          .from("prescriptions")
          .insert(strippedPayloads)
          .select();
        rxError = retryRes.error;
        rxResponse = retryRes.data;
      }

      if (rxError) throw rxError;

      // 2. Dual write to visit_prescriptions compatibility dual ledger table for checkout
      try {
        const dualLedgers = pendingPrescriptions.map(rx => ({
          visit_id: selectedVisit.id,
          medication: rx.medication_name,
          dosage: `${rx.dosage} (${rx.dose_amount} ${rx.dose_unit})`,
          route: rx.route || "Oral",
          frequency: rx.frequency || "1x1",
          duration: parseInt(rx.duration) || 5,
          payment_status: "Pending Payment",
          status: "Sent to Pharmacy",
          pharmacy_billing_status: "unpaid"
        }));
        await supabase.from("visit_prescriptions").insert(dualLedgers);
      } catch (dualErr) {
        console.warn("Dual compatibility fallback insertion failure ignored:", dualErr);
      }

      // 3. Change visit status to Pending Pharmacy Payment
      const { error: visitErr } = await supabase
        .from("visits")
        .update({ status: "Pending Pharmacy Payment" })
        .eq("id", selectedVisit.id);

      if (visitErr) throw visitErr;

      // 4. System wide notification trigger for realtime UI refreshing
      try {
        const medNames = pendingPrescriptions.map(rx => rx.medication_name).join(", ");
        await supabase.from("system_notifications").insert({
          recipient_id: null,
          sender_id: user?.id,
          visit_id: selectedVisit.id,
          message: `PRESCRIPTIONS SENT: ${pendingPrescriptions.length} items (${medNames}) sent to pharmacy for ${selectedVisit.patient?.full_name}. visit status: Pending Pharmacy Payment.`,
          priority: "high"
        });
        
        // Specifically trigger the pharmacy_dashboard_view real-time channel
        const pharmacyChannel = supabase.channel('pharmacy_dashboard_view');
        pharmacyChannel.send({
          type: 'broadcast',
          event: 'prescriptions_updated',
          payload: { visit_id: selectedVisit.id, timestamp: new Date().toISOString() }
        });
        supabase.removeChannel(pharmacyChannel);

      } catch (eNot) {
        console.warn("Realtime system notification trigger skipped:", eNot);
      }

      // 5. Audit logs
      try {
        const medNames = pendingPrescriptions.map(rx => rx.medication_name).join(", ");
        await supabase.from("activity_logs").insert({
          user_id: user?.id,
          action: "DOCTOR_PRESCRIBE",
          details: `Sent ${pendingPrescriptions.length} prescriptions (${medNames}) to the Pharmacy for patient ${selectedVisit.patient?.full_name}.`
        });
      } catch (eLog) {
        console.warn("Audit activity log insertion skipped:", eLog);
      }

      // 6. Refresh
      await fetchPrescriptions(selectedVisit.id);
      if (typeof fetchQueue === "function") {
        fetchQueue();
      }

      const scriptCount = pendingPrescriptions.length;
      setPendingPrescriptions([]); // Clear cart

      setMsg({
        type: "success",
        text: lang === "en" 
          ? `Successfully sent [${scriptCount}] prescriptions to the Pharmacy.` 
          : `Si guul leh baa loogu diray [${scriptCount}] dawooyin Farmasiga.`
      });

    } catch (err) {
      console.error("Batch prescription submission failed:", err);
      setMsg({
        type: "error",
        text: `Prescription transmission error: ${err.message}`
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveMedication = async (index) => {
    const rx = prescriptions[index];
    if (rx && rx.id) {
      const confirmDelete = window.confirm(
        lang === "en" 
          ? `Are you sure you want to delete and remove this prescription (${rx.medication_name}) from the Patient's Pharmacy order queue?` 
          : `Ma hubtaa inaad rabto inaad ka saarto daawadan (${rx.medication_name}) warqadda loo diray farmasiga?`
      );
      if (!confirmDelete) return;

      try {
        const { error } = await supabase
          .from("prescriptions")
          .delete()
          .eq("id", rx.id);
        if (error) throw error;

        // Force reload from database
        if (selectedVisit) {
          await fetchPrescriptions(selectedVisit.id);
        }
        setMsg({
          type: "success",
          text: lang === "en" ? "Prescription removed successfully." : "Daawada waa laga tirtiray diiwaanka farmasiga."
        });
      } catch (err) {
        console.error("Prescription deletion fail:", err);
        alert("Failed to delete prescription: " + err.message);
      }
    } else {
      setPrescriptions(prescriptions.filter((_, idx) => idx !== index));
    }
  };

  // Compute live diagnostic and pricing logs
  const subtotalLab = selectedLabs
    .reduce((sum, item) => sum + parseFloat(item.price || 0), 0);

  const subtotalRadiology = selectedRadiology
    .reduce((sum, item) => sum + parseFloat(item.price || 0), 0);

  const totalDiagnosticsQuote = subtotalLab + subtotalRadiology;

  // Real-time button text caption calculator
  const getDynamicButtonLabel = () => {
    const hasLab = selectedLabs.length > 0;
    const hasXray = selectedRadiology.length > 0;
    const hasPharmacy = prescriptions.length > 0;

    if (lang === "so") {
      if (hasLab && hasXray && hasPharmacy) {
        return "➡️ Dir Dhammaan Dalabaadka (L, Raajo, Rx)";
      }
      if (hasLab && hasPharmacy) {
        return "➡️ Dir Sheybaarka & Farmasiga";
      }
      if (hasXray && hasPharmacy) {
        return "➡️ Dir Raajada & Farmasiga";
      }
      if (hasLab && hasXray) {
        return "➡️ Dir Sheybaarka & Raajada";
      }
      if (hasLab) {
        return "➡️ Dir Sheybaarka";
      }
      if (hasXray) {
        return "➡️ Dir Raajada";
      }
      if (hasPharmacy) {
        return "➡️ Dir Farmasiga";
      }
      return t("send_orders_clear_btn");
    } else {
      if (hasLab && hasXray && hasPharmacy) {
        return "➡️ Send All Orders (Lab, X-Ray, Rx)";
      }
      if (hasLab && hasPharmacy) {
        return "➡️ Send Lab & Pharmacy";
      }
      if (hasXray && hasPharmacy) {
        return "➡️ Send X-Ray & Pharmacy";
      }
      if (hasLab && hasXray) {
        return "➡️ Send Lab & X-Ray";
      }
      if (hasLab) {
        return "➡️ Send Lab";
      }
      if (hasXray) {
        return "➡️ Send X-Ray";
      }
      if (hasPharmacy) {
        return "➡️ Send Pharmacy";
      }
      return t("send_orders_clear_btn");
    }
  };

  // Intercepting dynamic checkout workflow
  const handleSubmitForm = async (e) => {
    if (e) e.preventDefault();
    if (!selectedVisit) return;
    if (!chiefComplaint.trim()) {
      setMsg({ 
        type: "error", 
        text: lang === "so" 
          ? "Fadlan buuxi cabashada bukaanka (Chief complaint waa lagama maarmaan)." 
          : "Please enter the patient's chief complaint."
      });
      return;
    }

    // Clinical and Routing Validation
    if (selectedLabs.length > 0 && internalRouting !== "Send to Lab/X-Ray") {
      setMsg({ 
        type: "error", 
        text: lang === "so" 
          ? `Fadlan u dooro 'Send to Lab/X-Ray' liiska u-jeedooyinka madaama aad u qortay baaritaan (Laboratory/X-Ray), ama ka saar calaamadaha baaritaanada si aad u dalbato '${internalRouting}'.` 
          : `Please set protocol to 'Send to Lab/X-Ray' as you ordered laboratory or radiology studies, or remove studies to discharge under '${internalRouting}'.`
      });
      return;
    }

    if (internalRouting === "Send to Lab/X-Ray" && selectedLabs.length === 0) {
      setMsg({ 
        type: "error", 
        text: lang === "so"
          ? "Fadlan ugu yaraan hal baaritaan ka dooro liiska sare ee Laboratory/X-Ray ka hor inta aadan u dirin baaritaanka." 
          : "Please select at least one laboratory or radiology test before choosing 'Send to Lab/X-Ray' protocol."
      });
      return;
    }

    // Routing Modal Logic
    if (internalRouting === "Discharge Home") {
      setShowFollowUpModal(true);
      return;
    }

    // Direct submit for other routings (like Lab/X-Ray)
    await handleCheckoutConsultation(null);
  };

  // Submit complete clinical consultation with dual-ledger split billing to separate cashiers
  const handleCheckoutConsultation = async (followUpDateSelected = null) => {
    if (!selectedVisit) return;

    setSubmitting(true);
    setMsg(null);
    setModalError(null);

    try {
      // 1. Write the Consultation notes
      const { error: conError } = await supabase
        .from("consultations")
        .insert([{
          visit_id: selectedVisit.id,
          doctor_id: user.id,
          chief_complaint: chiefComplaint,
          diagnosis: diagnosisNote || "Under Investigation"
        }]);

      if (conError) {
        console.warn("DB Consult insertion warning:", conError.message);
      }

      // 2. Write Selected laboratory orders to lab_orders
      if (selectedLabs.length > 0) {
        let labRequisitions = selectedLabs.map((lab) => ({
          visit_id: selectedVisit.id,
          test_name: lab.item_name,
          price: parseFloat(lab.price || 0),
          category: "lab",
          payment_status: "Pending Payment",
          status: "Ordered"
        }));

        let { error: labError } = await supabase
          .from("lab_orders")
          .insert(labRequisitions);

        if (labError) throw labError;

        // Write to visit_orders ledger
        await supabase.from("visit_orders").insert(labRequisitions.map(l => ({...l, payment_status: "unpaid", cashier_desk: "Main Cashier"})));
      }

      // Write Selected radiology orders to radiology_orders
      if (selectedRadiology.length > 0) {
        let radRequisitions = selectedRadiology.map((rad) => ({
          visit_id: selectedVisit.id,
          test_name: rad.item_name,
          price: parseFloat(rad.price || 0),
          category: "radiology",
          payment_status: "Pending Payment",
          status: "Ordered"
        }));

        let { error: radError } = await supabase
          .from("radiology_orders")
          .insert(radRequisitions);

        if (radError) throw radError;
        
        // Write to visit_orders ledger
        await supabase.from("visit_orders").insert(radRequisitions.map(r => ({...r, payment_status: "unpaid", cashier_desk: "Main Cashier"})));
      }

      // 3. Write prescribed medications into prescriptions & visit_prescriptions tables
      let pendingInsert = [...pendingPrescriptions];
      if (formMedication && formMedication.trim()) {
        pendingInsert.push({
          medication_id: selectedMedObject?.id || null,
          medication_name: formMedication,
          dosage: formDosage,
          dose_amount: formDoseAmount,
          dose_unit: formDoseUnit,
          route: formRoute,
          frequency: formFrequency,
          duration: formDuration,
          doctor_notes: formDoctorNotes
        });
      }
      if (pendingInsert.length > 0) {
        const prescriptionPayloads = pendingInsert.map((rx) => ({
          visit_id: selectedVisit.id,
          medication_id: rx.medication_id || null,
          medication_name: rx.medication_name || rx.medication,
          dosage: `${rx.dosage} (${rx.dose_amount} ${rx.dose_unit})`,
          route: rx.route || "Oral",
          frequency: rx.frequency || "1x1",
          duration: parseInt(rx.duration) || 5,
          payment_status: "Pending Payment",
          status: "Sent to Pharmacy",
          doctor_id: user?.id || null,
          doctor_notes: rx.doctor_notes
        }));

        let rxError = null;
        try {
          const primaryRes = await supabase
            .from("prescriptions")
            .insert(prescriptionPayloads);
          rxError = primaryRes.error;
        } catch (err) {
          rxError = err;
        }

        if (rxError && (
          rxError.message?.includes("doctor_notes") || 
          rxError.message?.includes("doctor_id") || 
          rxError.code === "PGRST204" || 
          String(rxError.message || "").toLowerCase().includes("doctor_notes") ||
          String(rxError.message || "").toLowerCase().includes("doctor_id")
        )) {
          const strippedPayloads = pendingInsert.map((rx) => ({
            visit_id: selectedVisit.id,
            medication_id: rx.medication_id || null,
            medication_name: rx.medication_name || rx.medication,
            dosage: `${rx.dosage} (${rx.dose_amount} ${rx.dose_unit})`,
            route: rx.route || "Oral",
            frequency: rx.frequency || "1x1",
            duration: parseInt(rx.duration) || 5,
            payment_status: "Pending Payment",
            status: "Sent to Pharmacy"
          }));

          const retryRes = await supabase
            .from("prescriptions")
            .insert(strippedPayloads);
          rxError = retryRes.error;
        }

        if (rxError) throw rxError;

        // 3b. Dual write to visit_prescriptions table (Pharmacy Cashier 'unpaid' status ledger)
        try {
          let visitPrescriptionPayloads = pendingInsert.map((rx) => ({
            visit_id: selectedVisit.id,
            medication: rx.medication_name || rx.medication,
            dosage: `${rx.dosage} (${rx.dose_amount} ${rx.dose_unit})`,
            route: rx.route || "Oral",
            frequency: rx.frequency || "1x1",
            duration: parseInt(rx.duration) || 5,
            payment_status: "Pending Payment",
            status: "Sent to Pharmacy",
            pharmacy_billing_status: "unpaid"
          }));

          let { error: rxVisitError } = await supabase
            .from("visit_prescriptions")
            .insert(visitPrescriptionPayloads);

          if (rxVisitError && (rxVisitError.code === "PGRST204" || rxVisitError.code === "42P01" || rxVisitError.message?.includes("does not exist"))) {
            const fallbackRxVo = visitPrescriptionPayloads.map(({ pharmacy_billing_status, ...rest }) => rest);
            const { error: retryRxVoError } = fallbackRxVo.length > 0 ? await supabase.from("visit_prescriptions").insert(fallbackRxVo) : {error: null};
            rxVisitError = retryRxVoError;
          }

          if (rxVisitError) {
            console.warn("Soft insertion warning for visit_prescriptions compatibility:", rxVisitError.message);
          }
        } catch (vpErr) {
          console.warn("Could not write dual log to visit_prescriptions:", vpErr);
        }
      }

      // 3c. Write follow-up appointment if selected
      if (followUpDateSelected) {
        try {
          const { error: apptError } = await supabase
            .from("appointments")
            .insert([{
              patient_id: selectedVisit.patient_id,
              doctor_id: user.id || selectedVisit.doctor_id,
              appointment_date: followUpDateSelected,
              visit_id: selectedVisit.id,
              status: 'pending',
              notes: 'Booqasho labaad (Follow-up appointment scheduled from Doctor Room).'
            }]);
          if (apptError) console.warn("Could not insert appointment log:", apptError.message);

          // Visit Pre-creation
          const { error: visitPreCreateError } = await supabase
            .from("visits")
            .insert([{
              patient_id: selectedVisit.patient_id,
              doctor_id: user.id || selectedVisit.doctor_id,
              status: "Pending Arrival",
              visit_type: "Follow-up",
              appointment_date: followUpDateSelected,
              fee: 0
            }]);
          if (visitPreCreateError) console.warn("Could not pre-create follow-up visit:", visitPreCreateError.message);

          // Audit Log
          await supabase.from("activity_logs").insert({
            user_id: user?.id,
            action: `SCHEDULED_FOLLOW_UP`,
            details: `Doctor scheduled follow-up for Patient on ${followUpDateSelected}.`
          });
        } catch (err) {
          console.warn("Follow-up scheduling block failed:", err);
        }
      }

      // 4. Update the visit status and routing options
      let updatedStatus = "completed_consultation";
      if (internalRouting === "Send to Lab/X-Ray") {
        updatedStatus = "sent_to_diagnostics";
      } else if (prescriptions.length > 0) {
        // If there are meds, they must go to pharmacy even if being discharged or followed up
        updatedStatus = "Pending Pharmacy";
      } else if (internalRouting === "Discharge Home") {
        updatedStatus = "completed_consultation";
      } else if (internalRouting === "Admit to Ward") {
        updatedStatus = "Admitted";
      } else if (internalRouting === "Refer to Specialist") {
        updatedStatus = "Referred";
      }

      let { error: updateError } = await supabase
        .from("visits")
        .update({
          status: updatedStatus,
          internal_routing: internalRouting
        })
        .eq("id", selectedVisit.id);

      if (updateError && (updateError.code === "PGRST204" || updateError.code === "42703" || updateError.message?.includes("could not find"))) {
         console.warn("Retrying visits update without 'internal_routing' column (schema mismatch)");
         const { error: retryError } = await supabase.from("visits").update({ status: updatedStatus }).eq("id", selectedVisit.id);
         updateError = retryError;
      }

      if (updateError) throw updateError;

      // 5. Audit logs
      try {
        await supabase.from("activity_logs").insert({
          user_id: user?.id,
          action: `DOCTOR_ROUTING_${internalRouting.toUpperCase().replace(/[^A-Z]/g, "_")}`,
          details: `Doctor routed patient ${selectedVisit.patient?.full_name} (${internalRouting}). Status updated to: ${updatedStatus}.`
        });
      } catch (eLog) {
        console.warn("Audit activity log insertion skipped:", eLog);
      }

      // Log success cache values for reports
      setLastSubmittedPatient(selectedVisit.patient?.full_name || "Bukaan");
      setLastSubmittedLabsCount(selectedLabs.length);

      // Single Unified success Toast notification feedback (Gacanta horta badbaado leh)
      setMsg({ 
        type: "success", 
        text: followUpDateSelected 
          ? t("saved_with_followup", { date: followUpDateSelected, name: selectedVisit.patient?.full_name || "Bukaan" })
          : t("consultation_perfect", { name: selectedVisit.patient?.full_name || "Bukaan" }) + " " + t("orders_routed")
      });

      // Post-Submission Clean / Instant workspace reset to null
      setSelectedVisit(null);
      setVitals(null);
      setChiefComplaint("");
      setDiagnosisNote("");
      setSelectedLabs([]);
      setPrescriptions([]);
      setLabSearch("");
      setRadiologySearch("");
      setMedQuery("");
      setShowMedsDropdown(false);
      setFormMedication("");
      setFormDosage("500mg");
      setFormRoute("Oral");
      setFormFrequency("1x3 (Every 8 hrs)");
      setFormDuration("5");
      setInternalRouting("Discharge Home");
      setActiveVisitLabOrders([]);
      setShowFollowUpModal(false);
      setShowCalendarInModal(false);
      setSelectedFollowUpDate("");
      setShowSuccessModal(true);

      // Reload Outpatient Queuings
      fetchQueue();
    } catch (err) {
      console.error("Consultation clearance failed:", err);
      const errMsg = lang === "so" 
        ? "Wada-tashiga ma uusan guulaysan: " + err.message 
        : "Consultation failed: " + err.message;
      setMsg({ 
        type: "error", 
        text: errMsg
      });
      setModalError(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  // CSS and Color mappings helper
  const getTriageBadge = (level) => {
    switch (level?.toLowerCase()) {
      case "red (emergency)":
      case "red":
        return "bg-rose-50 text-rose-700 border-rose-250 animate-pulse font-extrabold";
      case "yellow (urgent)":
      case "yellow":
        return "bg-amber-50 text-amber-750 border-amber-200 font-extrabold";
      default:
        return "bg-emerald-50 text-emerald-700 border-emerald-200 font-extrabold";
    }
  };

  const getTriageColorBar = (level) => {
    switch (level?.toLowerCase()) {
      case "red (emergency)":
      case "red":
        return "bg-gradient-to-b from-rose-500 to-rose-600";
      case "yellow (urgent)":
      case "yellow":
        return "bg-gradient-to-b from-amber-400 to-amber-500";
      default:
        return "bg-gradient-to-b from-emerald-400 to-emerald-500";
    }
  };

  // Filter items
  const filteredQueue = queue.filter((item) => {
    const query = searchQuery.toLowerCase();
    return (
      item.patient?.full_name?.toLowerCase().includes(query) ||
      item.patient?.mrn?.toLowerCase().includes(query)
    );
  });

  const getPatientCategory = (item) => {
    // If the patient is sent to diagnostics and does not have completed results yet, hide them from active tabs
    const isUndergoingDiagnostics = (item.status === "sent_to_diagnostics" || item.status === "Pending Lab Test" || item.status === "Pending Lab Payment");
    const hasResultsReady = item.status === "Results Ready for Review" || 
      item.lab_orders?.some(o => o.status === 'Completed' || o.status === 'Results Ready') || 
      item.radiology_orders?.some(o => o.status === 'Results Ready');

    if (isUndergoingDiagnostics && !hasResultsReady) {
      return "undergoing_diagnostics";
    }

    // RULE A: Follow-Up / Review Queue (Today's Scheduled Appointments)
    const hasTodayAppt = item.patient?.appointments?.some(a => 
      a.appointment_date === todayStr && a.status === 'pending'
    );
    if (hasTodayAppt) return "review";

    // RULE B: Returned for Results / Return Queue (Diagnostic Results Ready)
    if (hasResultsReady) return "return";

    // RULE C: New Patients / New Queue (Default)
    return "new";
  };

  const filteredLabDiagnostics = allLabDiagnostics
    .filter((diag) => diag.item_name.toLowerCase().includes(labSearch.toLowerCase()));

  const filteredRadiologyDiagnostics = allRadiologyDiagnostics
    .filter((diag) => diag.item_name.toLowerCase().includes(radiologySearch.toLowerCase()));

  const matchedMedications = medicationsInventory.length > 0 
    ? medicationsInventory.filter((med) => med.medication_name.toLowerCase().includes(medQuery.toLowerCase()) && (med.stock_quantity || 0) > 0)
    : MASTER_DRUG_DATABASE.filter((med) => med.toLowerCase().includes(medQuery.toLowerCase()));

  const getNewCount = () => queue.filter(item => getPatientCategory(item) === "new").length;
  const getReturnCount = () => queue.filter(item => getPatientCategory(item) === "return").length;
  const getFollowUpCount = () => queue.filter(item => getPatientCategory(item) === "review").length;

  return (
    <div className="h-screen overflow-hidden font-sans flex bg-brand-bg text-brand-navy antialiased">
      
      {/* ================= SIDEBAR MENU - Maida Branded ================= */}
      <aside className={`shrink-0 flex flex-col sticky top-0 h-screen transition-all duration-300 z-20 bg-brand-navy border-r border-white/5 shadow-2xl ${sidebarExpanded ? "w-64" : "w-20"}`}>
        {/* Sidebar Header */}
        <div className="p-6 pb-4 flex flex-col items-center border-b border-white/5 shrink-0">
          {sidebarExpanded ? (
            <>
              <img src="/logo.jpg" alt="Maida Logo" className="h-16 w-auto" referrerPolicy="no-referrer" />
              <p className="text-[10px] font-black text-brand-teal mt-2 uppercase tracking-[0.2em]">Medical Desk</p>
              <p className="text-[8px] font-bold text-slate-500 italic mt-1 leading-tight text-center">
                "Caafimaadkaaga, Waa Mudnaanteenna Koowaad."
              </p>
            </>
          ) : (
             <div className="h-10 w-10 rounded-xl bg-brand-teal flex items-center justify-center text-white shadow-md">
               <Stethoscope size={20} />
             </div>
          )}
        </div>

        {/* Sidebar Middle Menu Items */}
        <div className="flex-1 py-6 px-3 space-y-1.5 overflow-y-auto custom-scrollbar">
          {[
            { id: "dashboard", label: "Dashboard", sub: "Clinical Queue", icon: LayoutGrid },
            { id: "appointments", label: "Appointments", sub: "Follow-ups", icon: Calendar, badge: appointmentsList.length > 0 ? appointmentsList.length : null },
            { id: "reports", label: "Analytics", sub: "Productivity", icon: Activity },
            { id: "settings", label: "Settings", sub: "Profile", icon: Settings },
          ].map((item) => {
            const isActive = activeMainTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveMainTab(item.id);
                  if (item.id === "settings") {
                    setSettingsRoom(user?.room_number || "");
                    setSettingsName(user?.full_name || "");
                  }
                }}
                className={`w-full flex items-center gap-3.5 p-3 rounded-2xl transition duration-150 relative cursor-pointer ${
                  isActive 
                    ? "bg-brand-teal text-white shadow-lg shadow-brand-teal/20" 
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon size={18} className={isActive ? "text-white" : "text-slate-500"} />
                {sidebarExpanded && (
                  <div className="text-left min-w-0 flex-1">
                    <p className="text-xs font-bold leading-none">{item.label}</p>
                    <p className={`text-[8px] font-bold tracking-tight truncate mt-1 ${isActive ? "text-white/60" : "text-slate-500"}`}>{item.sub}</p>
                  </div>
                )}
                {item.badge !== null && sidebarExpanded && (
                  <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${isActive ? "bg-white text-brand-teal" : "bg-brand-teal text-white"}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-white/5 shrink-0 bg-brand-navy/50">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="h-9 w-9 shrink-0 rounded-xl bg-brand-teal/20 text-brand-teal flex items-center justify-center font-extrabold text-xs border border-brand-teal/30">
              {user?.full_name?.substring(0, 2).toUpperCase() || "MD"}
            </div>
            {sidebarExpanded && (
              <div className="text-left min-w-0">
                <p className="text-[11px] font-black truncate leading-none text-white">{user?.full_name}</p>
                <p className="text-[9px] font-bold text-slate-500 font-mono tracking-tighter uppercase mt-1">Room {user?.room_number || "A-30"}</p>
              </div>
            )}
          </div>
          {sidebarExpanded && (
            <button
              onClick={onLogout}
              className="w-full mt-4 flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-white text-[10px] font-black transition border border-white/10"
            >
              <LogOut size={12} />
              <span>TERMINATE SESSION</span>
            </button>
          )}
        </div>
      </aside>

      {/* ================= RIGHT MAIN WORKSPACE AREA ================= */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        
        {/* Clinician Top Hub Header */}
        <header className="h-20 shrink-0 border-b border-slate-100 bg-white px-8 flex items-center justify-between shadow-sm z-10 transition-all">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-brand-teal/10 p-3 text-brand-teal border border-brand-teal/20 flex items-center justify-center shadow-sm">
              <Stethoscope size={24} id="doc-stethoscope-icon" />
            </div>
            <div className="text-left">
              <h1 className="text-lg font-black text-brand-navy tracking-tight flex items-center gap-2">
                {t("maida_clinical_hub")}
                <span className="rounded-full bg-slate-50 border border-slate-100 px-2.5 py-0.5 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  {t("md_portal")}
                </span>
              </h1>
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                {t("outpatient_consultations")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Custom Language Dropdown Switcher */}
            <div className="relative inline-block text-left" id="language-switcher-dropdown">
              <select
                value={lang}
                onChange={(e) => changeLanguage(e.target.value)}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:text-slate-200 text-slate-700 text-xs font-bold rounded-xl pl-8 pr-8 py-1.5 outline-none focus:ring-1 focus:ring-indigo-500 transition cursor-pointer appearance-none select-none"
                style={{
                  backgroundImage: 'url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23475569\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3e%3cpolyline points=\'6 9 12 15 18 9\'%3e%3c/polyline%3e%3c/svg%3e")',
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'right 8px center',
                  backgroundSize: '12px'
                }}
              >
                <option value="en">English (EN)</option>
                <option value="so">Af-Somali (SO)</option>
              </select>
              <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
                <Globe size={14} className="text-slate-500" />
              </div>
            </div>

            <div className="hidden md:flex flex-col text-right">
              <span className="text-xs font-black text-slate-800 dark:text-slate-200 leading-none">{user.full_name}</span>
              <span className="text-[9px] text-indigo-650 dark:text-indigo-400 font-mono font-bold mt-1 uppercase">
                {t("room")} {user.room_number || "A-30"}
              </span>
            </div>
            <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-indigo-100 to-indigo-50 border border-indigo-150 flex items-center justify-center text-indigo-700 font-extrabold text-xs shadow-inner uppercase">
              {user.full_name?.substring(0, 2) || "MD"}
            </div>

            {/* Notifications Bell */}
            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className={`h-9 w-9 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-900 flex items-center justify-center border border-slate-200 dark:border-slate-700 transition relative ${notifications.length > 0 ? 'text-rose-600 border-rose-200 bg-rose-50/30' : 'text-slate-500'}`}
              >
                <Bell size={16} />
                {notifications.length > 0 && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-rose-600 border border-white"></span>}
              </button>
              
              {showNotifications && (
                <div className="absolute right-0 mt-3 w-80 bg-white dark:bg-slate-800 border border-slate-250 rounded-2xl shadow-2xl z-[100] overflow-hidden font-sans text-left animate-in slide-in-from-top-2 duration-200">
                  <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-505">System Alerts</h4>
                    <span className="text-[10px] bg-rose-500 text-white px-2 py-0.5 rounded-full font-black">{notifications.length} NEW</span>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-10 text-center flex flex-col items-center gap-2">
                         <div className="h-10 w-10 bg-slate-50 dark:bg-slate-900 rounded-full flex items-center justify-center text-slate-300"><Bell size={18}/></div>
                         <p className="text-xs text-slate-400 font-bold italic">No unread alerts.</p>
                      </div>
                    ) : (
                      notifications.map(n => (
                        <div key={n.id} className="p-4 border-b border-slate-50 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition relative group">
                          <p className={`text-xs leading-relaxed ${n.priority === 'high' ? 'font-black text-rose-700' : 'font-bold text-slate-700 dark:text-slate-300'}`}>
                            {n.message}
                          </p>
                          <div className="flex items-center justify-between mt-2">
                             <p className="text-[9px] text-slate-400 font-bold tracking-tighter uppercase">{new Date(n.created_at).toLocaleTimeString()}</p>
                             <button 
                               onClick={(e) => { e.stopPropagation(); markRead(n.id); }}
                               className="text-[9px] font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-950/25 px-2 py-0.5 rounded cursor-pointer hover:bg-emerald-100"
                             >
                               Dismiss
                             </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setSettingsOpen(true)}
              id="doc-settings-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-55 hover:bg-slate-105 text-slate-700 border border-slate-250 px-3 py-1.5 text-xs font-bold transition active:scale-95 cursor-pointer dark:text-slate-300 dark:border-slate-700"
            >
              <Settings size={13} />
              <span>Settings</span>
            </button>
            <button
              onClick={onLogout}
              id="doc-logout-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-100 px-3 py-1.5 text-xs font-bold transition active:scale-95 cursor-pointer dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900"
            >
              <LogOut size={13} />
              <span>{t("sign_out")}</span>
            </button>
          </div>
        </header>

        <SettingsModal 
          isOpen={settingsOpen} 
          onClose={() => setSettingsOpen(false)} 
          user={user} 
          onProfileUpdate={onProfileUpdate} 
        />

        {/* Dashboard live counters banner */}
        {activeMainTab === "dashboard" && (
          <div className={`p-4 border-b flex flex-wrap items-center justify-between gap-4 select-none ${theme === "dark" ? "bg-slate-900 border-slate-800" : "bg-white border-slate-150"}`}>
            <div className="flex items-center gap-2 text-left">
              <span className="h-2 w-2 rounded-full bg-indigo-500 animate-pulse"></span>
              <p className="text-xs font-black tracking-tighter uppercase text-slate-500">Live Clinical Queue Monitor</p>
            </div>
            <div className="flex items-center gap-3">
              {/* Blue Badge for New Patients */}
              <button 
                onClick={() => setActiveQueueTab("new")}
                className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-black transition cursor-pointer select-none active:scale-95 ${
                  activeQueueTab === "new"
                    ? "bg-blue-100 border-blue-300 text-blue-700 dark:bg-blue-900/30 dark:border-blue-750 dark:text-blue-300 ring-2 ring-blue-400/20"
                    : "bg-blue-50/50 border-blue-100/70 text-blue-650 dark:bg-blue-950/10 dark:border-blue-950/20 dark:text-blue-400 hover:bg-blue-50"
                }`}
              >
                <span>New:</span>
                <span className="font-mono bg-blue-600 text-white px-2 py-0.5 rounded-full text-[10px] font-black">{getNewCount()}</span>
              </button>

              {/* Amber Badge for Returns */}
              <button 
                onClick={() => setActiveQueueTab("return")}
                className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-black transition cursor-pointer select-none active:scale-95 ${
                  activeQueueTab === "return"
                    ? "bg-amber-100 border-amber-300 text-amber-700 dark:bg-amber-900/40 dark:border-amber-750 dark:text-amber-303 ring-2 ring-amber-400/20"
                    : "bg-amber-50/50 border-amber-100/70 text-amber-650 dark:bg-amber-950/10 dark:border-amber-950/20 dark:text-amber-400 hover:bg-amber-50"
                }`}
              >
                <span>Return:</span>
                <span className="font-mono bg-amber-550 text-white px-2 py-0.5 rounded-full text-[10px] font-black">{getReturnCount()}</span>
              </button>

              {/* Green Badge for Follow-Ups */}
              <button 
                onClick={() => setActiveQueueTab("review")}
                className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-black transition cursor-pointer select-none active:scale-95 ${
                  activeQueueTab === "review"
                    ? "bg-emerald-100 border-emerald-300 text-emerald-700 dark:bg-emerald-900/40 dark:border-emerald-750 dark:text-emerald-300 ring-2 ring-emerald-400/20"
                    : "bg-emerald-50/50 border-emerald-100/70 text-emerald-650 dark:bg-emerald-950/10 dark:border-emerald-950/20 dark:text-emerald-400 hover:bg-emerald-50"
                }`}
              >
                <span>Follow-up:</span>
                <span className="font-mono bg-emerald-600 text-white px-2 py-0.5 rounded-full text-[10px] font-black">{getFollowUpCount()}</span>
              </button>
            </div>
          </div>
        )}

        {/* Primary Workspace Panels - Clinical Command Center Layout */}
        <main className="flex-1 flex overflow-hidden bg-slate-100/50" style={{ display: activeMainTab === "dashboard" ? "flex" : "none" }}>
        
        {/* ================= COLUMN 1: PATIENT QUEUE (20%) ================= */}
        <aside className="w-[20%] hidden md:flex flex-col bg-white border-r border-slate-200">
          <div className="p-4 border-b border-slate-100 bg-white sticky top-0 z-10">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                <ClipboardList size={14} className="text-indigo-600" />
                {t("waiting_queue")}
              </h3>
              <span className="bg-indigo-50 text-indigo-700 text-[10px] font-black px-2 py-0.5 rounded-lg border border-indigo-100">
                {queue.length}
              </span>
            </div>
            
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("search_placeholder")}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-[11px] font-bold outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {filteredQueue.filter(item => getPatientCategory(item) === activeQueueTab).map((item) => {
              const isSelected = selectedVisit?.id === item.id;
              return (
                <motion.button
                  key={item.id}
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleSelectVisit(item)}
                  className={`w-full text-left p-3 rounded-2xl border transition-all relative overflow-hidden group ${
                    isSelected 
                      ? "bg-indigo-50 border-indigo-300 shadow-sm" 
                      : "bg-white border-slate-100 hover:border-slate-300"
                  }`}
                >
                  <div className={`absolute top-0 bottom-0 left-0 w-1 ${getTriageColorBar(item.triage_level)}`} />
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between items-start">
                      <span className="text-[11px] font-black text-slate-900 truncate pr-2">
                        {item.patient?.full_name}
                      </span>
                      <span className="text-[8px] font-mono font-black text-slate-400 uppercase">
                        {item.patient?.mrn?.split('-').pop()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase border ${getTriageBadge(item.triage_level)}`}>
                        {item.triage_level || "Routine"}
                      </span>
                      <span className="text-[9px] text-slate-400 font-bold flex items-center gap-1">
                        <Clock size={10} />
                        {(() => {
                           const diff = Date.now() - new Date(item.created_at).getTime();
                           return `${Math.floor(diff/60000)}m`;
                        })()}
                      </span>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          <div className="p-3 border-t border-slate-100 bg-slate-50/50 sticky bottom-0">
            <div className="flex gap-1 bg-white p-1 rounded-xl border border-slate-200">
              {["new", "return", "review"].map((tab) => {
                const count = tab === "new" ? getNewCount() : tab === "return" ? getReturnCount() : getFollowUpCount();
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveQueueTab(tab)}
                    className={`flex-1 py-1.5 rounded-lg text-[9px] font-black transition-all flex flex-col items-center justify-center cursor-pointer select-none ${
                      activeQueueTab === tab 
                        ? "bg-indigo-600 text-white shadow-xs" 
                        : "text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    <span>{tab === "new" ? "New" : tab === "return" ? "Return" : "Follow-up"}</span>
                    <span className={`text-[8px] font-mono mt-0.5 px-1.5 py-0.2 rounded-full ${activeQueueTab === tab ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* ================= COLUMN 2: ACTIVE PATIENT CANVAS (50%) ================= */}
        <section className="w-[50%] flex flex-col bg-white border-r border-slate-200 overflow-hidden">
          {selectedVisit ? (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Central Clinical Canvas: Scrollable content */}
              <div className="flex-1 overflow-y-auto p-8 space-y-10 custom-scrollbar">
                
                {/* 1. Patient Identity & Vitals Section */}
                <div id="patient-identity-canvas" className="space-y-6">
                  <header className="flex items-center justify-between border-l-4 border-indigo-600 pl-4 py-1">
                    <div className="text-left">
                      <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none">
                        {selectedVisit.patient?.full_name}
                      </h2>
                      <p className="text-xs font-mono font-bold text-slate-400 mt-2 flex items-center gap-3">
                        <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 shadow-sm">MRN: {selectedVisit.patient?.mrn}</span>
                        <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 shadow-sm">AGE: {selectedVisit.patient?.age}y</span>
                        <span className="bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded border border-indigo-100 uppercase">{selectedVisit.patient?.gender}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenHistoryDrawer}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-150 rounded-xl text-xs font-black transition cursor-pointer select-none active:scale-95"
                    >
                      <History size={14} />
                      <span>{t("view_history")}</span>
                    </button>
                  </header>
                  <div className="grid grid-cols-4 gap-4">
                    {[
                      { icon: Activity, label: "BP", value: vitals?.blood_pressure || (vitals?.systolic_bp && vitals?.diastolic_bp ? (vitals?.systolic_bp + "/" + vitals?.diastolic_bp) : "---"), color: "text-indigo-600" },
                      { icon: Heart, label: "PULSE", value: (vitals?.pulse_rate || vitals?.heart_rate) ? `${vitals?.pulse_rate || vitals?.heart_rate} bpm` : "---", color: "text-rose-600" },
                      { icon: Thermometer, label: "TEMP", value: vitals?.temperature ? `${vitals?.temperature}°C` : "---", color: "text-amber-500" },
                      { icon: Scale, label: "WEIGHT", value: (vitals?.weight || vitals?.weight_kg) ? `${vitals?.weight || vitals?.weight_kg} kg` : "---", color: "text-emerald-600" }
                    ].map((v, i) => (
                      <div key={i} className="bg-slate-50/50 border border-slate-150 p-3 rounded-2xl text-left">
                        <div className="flex items-center gap-2 mb-1">
                          <v.icon size={12} className={v.color} />
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{v.label}</span>
                        </div>
                        <p className="text-sm font-black text-slate-800 font-mono tracking-tight">{v.value}</p>
                      </div>
                    ))}
                  </div>

                  <div id="consultation-notes-canvas" className="space-y-6 text-left">
                    <div className="flex items-center gap-2">
                      <PenTool size={18} className="text-slate-400" />
                      <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">Consultation Notes</h3>
                    </div>
                    
                    <div className="space-y-5">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-450 uppercase block">Presenting Complaint *</label>
                        <textarea
                          rows={3}
                          value={chiefComplaint}
                          onChange={(e) => setChiefComplaint(e.target.value)}
                          placeholder="Detail the patient's symptoms and duration..."
                          className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 transition-all leading-relaxed"
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-455 uppercase block">Diagnosis & Treatment Plan</label>
                        <textarea
                          rows={5}
                          value={diagnosisNote}
                          onChange={(e) => setDiagnosisNote(e.target.value)}
                          placeholder="Enter assessment findings..."
                          className="w-full bg-white border border-slate-200 rounded-2xl p-4 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 transition-all leading-relaxed shadow-sm italic"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {["Discharge Home", "Send to Lab/X-Ray", "Admit to Ward", "Refer to Specialist"].map((opt) => {
                          let isDisabled = false;
                          const hasDiagnostics = selectedLabs.length > 0 || selectedRadiology.length > 0;
                          
                          if (hasDiagnostics && (opt === "Discharge Home" || opt === "Admit to Ward")) {
                            isDisabled = true;
                          }
                          
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => !isDisabled && setInternalRouting(opt)}
                              disabled={isDisabled}
                              className={`px-4 py-2 rounded-xl text-[11px] font-black transition-all border ${
                                isDisabled 
                                  ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-60"
                                  : internalRouting === opt 
                                    ? "bg-slate-900 border-slate-900 text-white shadow-md shadow-slate-200" 
                                    : "bg-white border-slate-200 text-slate-600 hover:border-slate-400"
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div id="findings-table-canvas" className="px-8 pb-10 space-y-4 text-left border-t border-slate-100 pt-8">
                {(activeVisitLabOrders.length > 0 || activeVisitRadOrders.length > 0) ? (
                  <>
                    <div className="flex items-center gap-2">
                      <Dna size={18} className="text-emerald-500" />
                      <h3 className="text-sm font-black text-slate-900 uppercase">Diagnostic Results</h3>
                    </div>
                    
                    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200">
                            <th className="px-5 py-3 text-[10px] font-black text-slate-400 uppercase">Study Name</th>
                            <th className="px-5 py-3 text-[10px] font-black text-slate-400 uppercase text-center">Payment</th>
                            <th className="px-5 py-3 text-[10px] font-black text-slate-400 uppercase text-center">Status</th>
                            <th className="px-5 py-3 text-[10px] font-black text-slate-400 uppercase text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...activeVisitLabOrders, ...activeVisitRadOrders].map((ord, idx) => (
                            <tr key={idx} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50 transition-colors">
                              <td className="px-5 py-3">
                                <p className="text-[11px] font-black text-slate-800">{ord.test_name}</p>
                                <span className={`text-[8px] font-mono font-black uppercase px-2 py-0.5 rounded border mt-1 inline-block ${
                                  ord.category === 'radiology' ? 'bg-purple-50 text-purple-600 border-purple-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'
                                }`}>
                                  {ord.category || 'LAB'}
                                </span>
                              </td>
                              <td className="px-5 py-3 text-center">
                                <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-full ${
                                  ord.payment_status === 'Paid' 
                                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' 
                                    : 'bg-rose-50 text-rose-600 border border-rose-100'
                                }`}>
                                  {ord.payment_status || 'Pending'}
                                </span>
                              </td>
                              <td className="px-5 py-3 text-center">
                                <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-full ${
                                  (ord.status === 'Completed' || ord.status === 'Results Ready') 
                                    ? 'bg-emerald-100 text-emerald-700' 
                                    : 'bg-amber-100 text-amber-700'
                                }`}>
                                  {ord.status || 'Pending'}
                                </span>
                              </td>
                              <td className="px-5 py-3 text-right">
                                {(ord.status === 'Completed' || ord.status === 'Results Ready') && (
                                  <button 
                                    type="button"
                                    onClick={() => setViewingResult(ord)}
                                    className="text-[10px] font-black text-indigo-600 hover:underline"
                                  >
                                    VIEW RESULTS
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <div className="py-6 text-center">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic"> No previous results recorded for this visit. </p>
                  </div>
                )}
              </div>

              <footer className="shrink-0 p-5 bg-white border-t border-slate-200 flex items-center justify-between shadow-[0_-4px_20px_0_rgba(0,0,0,0.03)] z-20">
                <button 
                  type="button"
                  onClick={() => { setSelectedVisit(null); setVitals(null); }}
                  className="h-11 px-6 rounded-2xl bg-white border border-slate-300 text-slate-600 text-xs font-black hover:bg-slate-50 transition cursor-pointer"
                >
                  Clear Patient
                </button>
                <button
                  type="button"
                  onClick={handleSubmitForm}
                  className="h-11 px-10 rounded-2xl bg-slate-900 border border-slate-900 text-white text-sm font-black hover:bg-slate-800 transition shadow-lg shadow-slate-200 flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle size={18} className="text-emerald-400" />
                  <span>Send Orders</span>
                </button>
              </footer>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-20 text-center space-y-4">
               <div className="h-24 w-24 rounded-3xl bg-slate-50 border-2 border-dashed border-slate-200 flex items-center justify-center text-slate-300">
                  <User size={40} strokeWidth={1} />
               </div>
               <div className="text-center">
                 <h2 className="text-xl font-black text-slate-900 leading-tight">No Patient Canvas</h2>
                 <p className="text-xs text-slate-400 font-bold max-w-sm mt-2 leading-relaxed mx-auto">
                   Please select an outpatient from the queue on the left to begin consultation recording.
                 </p>
               </div>
            </div>
          )}
        </section>


        {/* ================= COLUMN 3: ORDERING & PHARMACY (30%) ================= */}
        <aside className="w-[30%] flex flex-col bg-slate-50 overflow-hidden border-l border-slate-200">
          <div className="p-4 border-b border-slate-200 bg-white sticky top-0 z-10 flex items-center justify-between">
            <h3 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
              <ClipboardList size={14} className="text-indigo-600" />
              ORDERING HUB
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-slate-400">BATCH: {selectedLabs.length + selectedRadiology.length + pendingPrescriptions.length}</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Laboratory Accordion */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <button 
                type="button"
                onClick={() => toggleAccordion('lab')}
                className="w-full p-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                    <FlaskConical size={16} />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-black text-slate-900 leading-tight">LABORATORY</p>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">{selectedLabs.length} ITEMS SELECTED</p>
                  </div>
                </div>
                {accordionOpen.lab ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
              </button>
              
              <AnimatePresence>
                {accordionOpen.lab && (
                  <motion.div 
                    initial={{ height: 0 }}
                    animate={{ height: 'auto' }}
                    exit={{ height: 0 }}
                    className="overflow-hidden border-t border-slate-100 bg-slate-50/30"
                  >
                    <div className="p-4 space-y-3">
                      <div className="relative">
                        <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input 
                          type="text"
                          value={labSearch}
                          onChange={(e) => setLabSearch(e.target.value)}
                          placeholder="Search tests..."
                          className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-[11px] font-bold outline-none"
                        />
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                        {filteredLabDiagnostics.map(item => {
                          const isAdded = selectedLabs.some(l => l.item_name === item.item_name);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleToggleLab(item)}
                              className={`w-full flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                                isAdded ? "bg-indigo-50 border-indigo-200 shadow-sm" : "bg-white border-slate-150"
                              }`}
                            >
                              <span className="text-[10px] font-bold text-slate-700">{item.item_name}</span>
                              <span className="text-[9px] font-black text-slate-400 font-mono">${parseFloat(item.price).toFixed(2)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Radiology Accordion */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <button 
                type="button"
                onClick={() => toggleAccordion('radiology')}
                className="w-full p-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600">
                    <LayoutGrid size={16} />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-black text-slate-900 leading-tight">RADIOLOGY</p>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">{selectedRadiology.length} SCANS SELECTED</p>
                  </div>
                </div>
                {accordionOpen.radiology ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
              </button>

              <AnimatePresence>
                {accordionOpen.radiology && (
                  <motion.div 
                    initial={{ height: 0 }}
                    animate={{ height: 'auto' }}
                    exit={{ height: 0 }}
                    className="overflow-hidden border-t border-slate-100 bg-slate-50/30"
                  >
                    <div className="p-4 space-y-3">
                      <div className="relative">
                        <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input 
                          type="text"
                          value={radiologySearch}
                          onChange={(e) => setRadiologySearch(e.target.value)}
                          placeholder="Search scans..."
                          className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-[11px] font-bold outline-none"
                        />
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                        {filteredRadiologyDiagnostics.map(item => {
                          const isAdded = selectedRadiology.some(l => l.item_name === item.item_name);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleToggleRadiology(item)}
                              className={`w-full flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                                isAdded ? "bg-purple-50 border-purple-200 shadow-sm" : "bg-white border-slate-150"
                              }`}
                            >
                              <span className="text-[10px] font-bold text-slate-700">{item.item_name}</span>
                              <span className="text-[9px] font-black text-slate-400 font-mono">${parseFloat(item.price).toFixed(2)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Smart Prescription Panel */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <button 
                type="button"
                onClick={() => toggleAccordion('pharmacy')}
                className="w-full p-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                    <Pill size={16} />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-black text-slate-900 leading-tight">PHARMACY</p>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">{pendingPrescriptions.length} MEDS IN BATCH</p>
                  </div>
                </div>
                {accordionOpen.pharmacy ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
              </button>

              <AnimatePresence>
                {accordionOpen.pharmacy && (
                  <motion.div 
                    initial={{ height: 0 }}
                    animate={{ height: 'auto' }}
                    exit={{ height: 0 }}
                    className="overflow-hidden border-t border-slate-100 bg-slate-50/30 text-slate-800"
                  >
                    <div className="p-4 space-y-4">
                      <div className="space-y-1 relative">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Medication Name</label>
                        <div className="relative">
                          <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                          <input 
                            type="text"
                            value={formMedication}
                            onChange={(e) => {
                              setFormMedication(e.target.value);
                              setMedQuery(e.target.value);
                              setShowMedsDropdown(true);
                            }}
                            placeholder="Search pharmacy stock..."
                            className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-[11px] font-bold outline-none text-slate-800"
                          />
                        </div>

                        {showMedsDropdown && medQuery && (
                          <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-20 max-h-40 overflow-y-auto text-slate-800">
                            {matchedMedications.map((m, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleSelectMedicationItem(m)}
                                className="w-full text-left px-3 py-2 text-[10px] font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-950 border-b border-slate-50 last:border-0 cursor-pointer"
                              >
                                {m.medication_name || m}
                                {m.stock_quantity !== undefined && (
                                  <span className="ml-2 text-[8px] text-slate-400">[{m.stock_quantity}]</span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                        <div className="grid grid-cols-4 gap-2">
                          <div className="space-y-1 col-span-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{lang === 'so' ? 'Qiyaasta' : 'Dosage'}</label>
                            <input 
                              type="text"
                              value={formDosage}
                              onChange={(e) => setFormDosage(e.target.value)}
                              placeholder="500mg"
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-bold outline-none text-slate-800"
                            />
                          </div>
                          <div className="space-y-1 col-span-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{lang === 'so' ? 'Xadiga' : 'Amount'}</label>
                            <input 
                              type="text"
                              value={formDoseAmount}
                              onChange={(e) => setFormDoseAmount(e.target.value)}
                              placeholder="1"
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-bold outline-none text-slate-800"
                            />
                          </div>
                          <div className="space-y-1 col-span-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{lang === 'so' ? 'Tiro-goor' : 'Frequency'}</label>
                            <select 
                              value={formFrequency}
                              onChange={(e) => setFormFrequency(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-bold outline-none text-slate-800"
                            >
                              <option value="1x1">1x1</option>
                              <option value="1x2">1x2</option>
                              <option value="1x3">1x3</option>
                              <option value="1x4">1x4</option>
                              <option value="PRN">PRN</option>
                            </select>
                          </div>
                          <div className="space-y-1 col-span-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{lang === 'so' ? 'Mudada' : 'Duration'}</label>
                            <input 
                              type="number"
                              value={formDuration}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => setFormDuration(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-bold outline-none text-slate-800"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Route</label>
                            <input
                              type="text"
                              value={formRoute}
                              readOnly={!!selectedMedObject}
                              onChange={(e) => setFormRoute(e.target.value)}
                              className={`w-full border rounded-lg px-2 py-1.5 text-[11px] font-bold outline-none ${
                                !!selectedMedObject 
                                  ? "bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed" 
                                  : "bg-white border-slate-200 text-slate-800"
                              }`}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{lang === 'so' ? 'Nooca' : 'Type'}</label>
                            <input
                              type="text"
                              value={formDoseUnit}
                              readOnly={!!selectedMedObject}
                              onChange={(e) => setFormDoseUnit(e.target.value)}
                              className={`w-full border rounded-lg px-2 py-1.5 text-[11px] font-bold outline-none ${
                                !!selectedMedObject 
                                  ? "bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed" 
                                  : "bg-white border-slate-200 text-slate-800"
                              }`}
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{lang === 'so' ? 'Waqtiga Qaadashada' : 'Timing (Take...)'}</label>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { en: "Before Meals", so: "Cuntada Horteed" },
                              { en: "After Meals", so: "Cuntada Kadib" },
                              { en: "With Food", so: "Cuntada la soco" },
                              { en: "At Night", so: "Habeenkii" }
                            ].map(t => (
                              <button
                                key={t.en}
                                type="button"
                                onClick={() => setFormTiming(t.en)}
                                className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all ${
                                  formTiming === t.en ? "bg-emerald-600 border-emerald-600 text-white shadow-sm" : "bg-white border-slate-200 text-slate-650 hover:border-slate-300 hover:bg-slate-50 text-slate-800"
                                }`}
                              >
                                {lang === 'so' ? t.so : t.en}
                              </button>
                            ))}
                          </div>
                        </div>

                      <button
                        type="button"
                        onClick={handleAddNewScriptToBatch}
                        className="w-full py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-black hover:bg-emerald-700 transition shadow-sm cursor-pointer"
                      >
                        ADD TO BATCH
                      </button>

                      {pendingPrescriptions.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-100">
                          {pendingPrescriptions.map((rx, idx) => (
                            <div key={idx} className="bg-white border border-slate-150 p-2 rounded-lg flex items-center justify-between">
                              <div className="min-w-0 pr-2">
                                <p className="text-[10px] font-black text-slate-800 truncate">{rx.medication_name}</p>
                                <p className="text-[8px] font-bold text-slate-400">
                                  {rx.dose_amount} {rx.dose_unit} • {rx.frequency} • {rx.duration}D • {rx.timing}
                                </p>
                              </div>
                              <button 
                                type="button" 
                                onClick={() => handleRemovePendingPrescription(idx)}
                                className="text-slate-300 hover:text-rose-500"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ))}

                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Active Visit Prescriptions Ledger */}
            {prescriptions.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <div className="p-3 bg-slate-50 border-b border-slate-150 flex items-center justify-between">
                  <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">ACTIVE SCRIPTS LEDGER</h4>
                  <span className="bg-emerald-100 text-emerald-700 text-[9px] font-black px-2 py-0.5 rounded-full">{prescriptions.length} TOTAL</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {prescriptions.map((rx, idx) => (
                    <div key={rx.id || idx} className="p-3 hover:bg-slate-50 transition-colors">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-[11px] font-black text-slate-900">{rx.medication_name}</p>
                        <button 
                          onClick={() => handleRemoveMedication(idx)}
                          className="text-slate-300 hover:text-rose-500 transition-colors"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-[9px] font-bold text-slate-400 uppercase">
                        <span>{rx.dosage}</span>
                        <span>•</span>
                        <span>{rx.dose_amount} {rx.dose_unit}</span>
                        <span>•</span>
                        <span>{rx.frequency}</span>
                        <span>•</span>
                        <span>{rx.duration} Days</span>
                        <span className="ml-auto bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded border border-slate-150 lowercase italic">
                          {rx.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Total Quote Sticky Board */}
            {(selectedLabs.length > 0 || selectedRadiology.length > 0) && (
              <div className="bg-slate-900 rounded-2xl p-4 shadow-lg text-left">
                <p className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] mb-1">TOTAL DIAGNOSTICS QUOTE</p>
                <p className="text-xl font-black text-white font-mono tracking-tighter">
                  ${(selectedLabs.reduce((sum, item) => sum + parseFloat(item.price || 0), 0) + 
                     selectedRadiology.reduce((sum, item) => sum + parseFloat(item.price || 0), 0)).toFixed(2)}
                </p>
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* ================= VIEW 2: APPOINTMENTS ================= */}
      {activeMainTab === "appointments" && (
         <div className={`flex-1 overflow-auto p-8 flex flex-col gap-6 select-none ${theme === "dark" ? "bg-slate-900" : "bg-slate-50"}`}>
           {/* Header */}
           <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b pb-6 border-slate-200 dark:border-slate-800 text-left">
             <div>
               <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                 <Calendar className="text-indigo-600" size={22} />
                 Scheduled Outpatient Appointments
               </h2>
               <p className="text-xs text-slate-400 mt-1 font-bold uppercase tracking-wider">
                 Overview and date-range reporting engine of Doctor's Clinic Calendar
               </p>
             </div>
             
             {/* Controls */}
             <div className="flex flex-wrap items-center gap-3">
               <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border dark:border-slate-700">
                 <button
                   onClick={() => setAptViewMode("daily")}
                   className={`px-3 py-1.5 text-xs font-black rounded-lg transition-all cursor-pointer ${
                     aptViewMode === "daily" 
                       ? "bg-white dark:bg-slate-700 text-indigo-700 dark:text-white shadow-sm" 
                       : "text-slate-500 dark:text-slate-400"
                   }`}
                 >
                   Daily View
                 </button>
                 <button
                   onClick={() => setAptViewMode("range")}
                   className={`px-3 py-1.5 text-xs font-black rounded-lg transition-all cursor-pointer ${
                     aptViewMode === "range" 
                       ? "bg-white dark:bg-slate-700 text-indigo-700 dark:text-white shadow-sm" 
                       : "text-slate-500 dark:text-slate-400"
                   }`}
                 >
                   Custom Range
                 </button>
               </div>
               
               <button 
                 onClick={fetchScheduledAppointments}
                 className="p-2 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 rounded-xl hover:bg-slate-100 dark:hover:bg-indigo-900/30 transition border border-indigo-100/50 cursor-pointer"
                 title="Refresh appointments"
               >
                 <RefreshCw size={14} className={aptLoading ? "animate-spin" : ""} />
               </button>
             </div>
           </div>

           {/* Range picker panel */}
           {aptViewMode === "range" && (
             <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-150 dark:border-slate-700 flex flex-wrap items-center gap-4 text-left shadow-xs">
               <div className="flex flex-col gap-1">
                 <label className="text-[10px] font-black text-slate-405 uppercase tracking-widest">Start Date</label>
                 <input
                   type="date"
                   value={aptStartDate}
                   onChange={(e) => setAptStartDate(e.target.value)}
                   className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200 outline-none focus:ring-1 focus:ring-indigo-500"
                 />
               </div>
               <div className="flex flex-col gap-1">
                 <label className="text-[10px] font-black text-slate-405 uppercase tracking-widest">End Date</label>
                 <input
                   type="date"
                   value={aptEndDate}
                   onChange={(e) => setAptEndDate(e.target.value)}
                   className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200 outline-none focus:ring-1 focus:ring-indigo-500"
                 />
               </div>
               <div className="md:ml-auto flex items-center self-end relative w-full md:w-64 mt-2 md:mt-0">
                 <Search className="absolute left-3 text-slate-450" size={14} />
                 <input
                   type="text"
                   placeholder="Search schedule by name / MRN..."
                   value={aptSearch}
                   onChange={(e) => setAptSearch(e.target.value)}
                   className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold rounded-xl pl-9 pr-3 py-2 outline-none focus:ring-1 focus:ring-indigo-500 text-slate-850 dark:text-slate-200"
                 />
               </div>
             </div>
           )}

           {/* Daily View Search Bar */}
           {aptViewMode === "daily" && (
             <div className="flex justify-end select-none">
               <div className="relative w-full md:w-64">
                 <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                 <input
                   type="text"
                   placeholder="Search today's patient by name..."
                   value={aptSearch}
                   onChange={(e) => setAptSearch(e.target.value)}
                   className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold rounded-xl pl-9 pr-3 py-2 outline-none focus:ring-1 focus:ring-indigo-500 text-slate-850 dark:text-slate-200"
                 />
               </div>
             </div>
           )}

           {/* Data Table */}
           <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-150 dark:border-slate-700 shadow-xs overflow-hidden flex-1 flex flex-col">
             <div className="overflow-x-auto flex-1">
               <table className="w-full text-left font-sans text-xs">
                 <thead className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700">
                   <tr className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                     <th className="p-4 pl-6">Patient Name</th>
                     <th className="p-4">Patient ID / MRN</th>
                     <th className="p-4">Phone / WhatsApp</th>
                     <th className="p-4">Scheduled Date</th>
                     <th className="p-4">Scheduled Time</th>
                     <th className="p-4 font-black">Status</th>
                     <th className="p-4 pr-6 text-right">Actions</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                   {aptLoading ? (
                     <tr>
                       <td colSpan={7} className="p-12 text-center text-slate-450 font-bold italic">
                         <div className="flex flex-col items-center gap-3">
                           <RefreshCw className="animate-spin text-indigo-650" size={24} />
                           <span>Loading calendar appointments...</span>
                         </div>
                       </td>
                     </tr>
                   ) : (() => {
                     const filtered = appointmentsList.filter(appt => {
                       const ptName = appt.patient?.full_name?.toLowerCase() || "";
                       const ptMrn = appt.patient?.mrn?.toLowerCase() || "";
                       const s = aptSearch.toLowerCase();
                       return ptName.includes(s) || ptMrn.includes(s);
                     });

                     if (filtered.length === 0) {
                       return (
                         <tr>
                           <td colSpan={7} className="p-12 text-center text-slate-400 font-bold italic">
                             No scheduled outpatient appointments found for this selection.
                           </td>
                         </tr>
                       );
                     }

                     return filtered.map((appt) => (
                       <tr key={appt.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition duration-100">
                         <td className="p-4 pl-6 font-black text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline cursor-pointer" onClick={() => handleOpenHistoryDrawer(appt.patient)}>
                           {appt.patient?.full_name}
                         </td>
                         <td className="p-4">
                           <span className="font-mono bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded text-[10px] font-bold text-slate-600 dark:text-slate-400">
                             {appt.patient?.mrn}
                           </span>
                         </td>
                         <td className="p-4 font-bold text-slate-500 dark:text-slate-400">
                           {appt.patient?.phone || "N/A"}
                         </td>
                         <td className="p-4 font-bold font-mono text-slate-600 dark:text-slate-300">
                           {appt.appointment_date}
                          </td>
                          <td className="p-4 font-bold font-mono text-slate-600 dark:text-slate-300">
                            {appt.created_at ? new Date(appt.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "09:30 AM"}
                         </td>
                         <td className="p-4">
                           <span className={`text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                             appt.status === "completed" 
                               ? "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-900/10 dark:border-emerald-800 dark:text-emerald-400"
                               : appt.status === "pending"
                                 ? "bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-900/10 dark:border-amber-800 dark:text-amber-400"
                                 : "bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-900/10 dark:border-rose-800 dark:text-rose-400"
                           }`}>
                             {appt.status}
                           </span>
                         </td>
                         <td className="p-4 pr-6 text-right">
                           <button
                             onClick={() => {
                               if (appt.visit_id) {
                                 const linkedVisit = queue.find(v => v.id === appt.visit_id);
                                 if (linkedVisit) {
                                   handleSelectVisit(linkedVisit);
                                   setActiveMainTab("dashboard");
                                 } else {
                                   alert("This patient hasn't been active in outpatient room queue yet.");
                                 }
                               } else {
                                 alert("This scheduled calendar slot has no active checked in visit.");
                               }
                             }}
                             className="px-3 py-1 bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 rounded-lg text-[10px] font-black hover:bg-indigo-100 dark:hover:bg-indigo-900/30 transition cursor-pointer"
                           >
                             Open Consultation
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenHistoryDrawer(appt.patient)}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-650 text-slate-705 dark:text-slate-205 rounded-lg text-[10px] font-black transition cursor-pointer inline-flex items-center gap-1 select-none ml-2"
                              title="View Patient medical archives"
                            >
                              <History size={11} className="text-slate-500 dark:text-slate-400" />
                              <span>History</span>
                           </button>
                         </td>
                       </tr>
                     ));
                   })()}
                 </tbody>
               </table>
             </div>
             <div className="p-4 bg-slate-50/50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 text-slate-400 font-bold font-mono text-[9px] text-right">
               TOTAL CALENDAR APPOINTMENTS: {appointmentsList.length}
             </div>
           </div>
         </div>
      )}

      {/* ================= VIEW 3: REPORTS & ANALYTICS ================= */}
      {activeMainTab === "reports" && (
         <div className={`flex-1 overflow-auto p-8 flex flex-col gap-8 select-none text-left ${theme === "dark" ? "bg-slate-900 text-slate-100" : "bg-slate-50 text-slate-800"}`}>
           {/* Header */}
           <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b pb-6 border-slate-200 dark:border-slate-800">
             <div>
               <h2 className="text-xl font-black text-slate-905 dark:text-white flex items-center gap-2">
                 <Activity className="text-indigo-600" size={22} />
                 Clinical Productivity Analyst
               </h2>
               <p className="text-xs text-slate-400 mt-1 font-bold uppercase tracking-wider">
                 Full productivity insights and chronological reports for your medical consultations
               </p>
             </div>
             
             {/* Filters */}
             <div className="flex items-center gap-3">
               <select
                 value={reportsInterval}
                 onChange={(e) => setReportsInterval(e.target.value)}
                 className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold rounded-xl px-3 py-1.5 outline-none focus:ring-1 focus:ring-indigo-500 text-slate-700 dark:text-slate-350"
               >
                 <option value="7">Last 7 Days</option>
                 <option value="30">Last 30 Days</option>
                 <option value="90">Last 90 Days</option>
               </select>
               
               <button 
                 onClick={fetchDoctorReportsData}
                 className="p-2 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 rounded-xl hover:bg-slate-100 dark:hover:bg-indigo-900/30 transition border border-indigo-100/50 cursor-pointer"
               >
                 <RefreshCw size={14} className={reportsLoading ? "animate-spin" : ""} />
               </button>
             </div>
           </div>

           {reportsLoading ? (
             <div className="flex-1 flex flex-col items-center justify-center py-20 text-slate-400 gap-3 font-bold italic">
               <RefreshCw className="animate-spin text-indigo-600" size={32} />
               <span>Analyzing medical archives & building dashboard...</span>
             </div>
           ) : (() => {
             const totalVisitsCount = reportsVisits.length;
             const completedVisits = reportsVisits.filter(v => v.status === "completed" || v.internal_routing === "Discharge Home" || v.status === "Discharged").length;
             const urgentVisits = reportsVisits.filter(v => 
               v.triage_level?.toLowerCase().includes("red") || 
               v.triage_level?.toLowerCase().includes("orange") || 
               v.triage_level?.toLowerCase().includes("yellow")
             ).length;
             const referralsCount = reportsVisits.filter(v => v.internal_routing === "Admit to Ward" || v.internal_routing === "Refer to Specialist").length;

             // Group by date for line chart
             const dateGroups = {};
             reportsVisits.forEach(v => {
               const d = new Date(v.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
               dateGroups[d] = (dateGroups[d] || 0) + 1;
             });
             const chartData = Object.keys(dateGroups).map(date => ({
               date,
               Consultations: dateGroups[date]
             })).slice(-7);

             // Group by Triage Level
             const triageCounts = {
               Red: reportsVisits.filter(v => v.triage_level?.toLowerCase().includes("red")).length,
               Yellow: reportsVisits.filter(v => v.triage_level?.toLowerCase().includes("yellow") || v.triage_level?.toLowerCase().includes("orange")).length,
               Green: reportsVisits.filter(v => v.triage_level?.toLowerCase().includes("green") || !v.triage_level).length,
             };
             const triageChartData = [
               { name: "Emergency", value: triageCounts.Red, fill: "#ef4444" },
               { name: "Urgent", value: triageCounts.Yellow, fill: "#f59e0b" },
               { name: "Routine", value: triageCounts.Green, fill: "#10b981" },
             ];

             // Group by Internal Routing
             const routingGroups = {};
             reportsVisits.forEach(v => {
               const routing = v.internal_routing || "Discharge Home";
               routingGroups[routing] = (routingGroups[routing] || 0) + 1;
             });
             const routingChartData = Object.keys(routingGroups).map(key => ({
               name: key,
               count: routingGroups[key]
             }));

             return (
               <div className="space-y-8">
                 {/* KPI Cards */}
                 <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                   {[
                     { label: "Total Consultations", value: totalVisitsCount, desc: `Visited in past ${reportsInterval}d`, color: "border-indigo-500" },
                     { label: "Patient Discharges", value: completedVisits, desc: `${((completedVisits / (totalVisitsCount || 1)) * 105).toFixed(0)}% completion`, color: "border-emerald-500" },
                     { label: "Urgent Care Visits", value: urgentVisits, desc: "High priority triage patients", color: "border-amber-500" },
                     { label: "Ward Admissions", value: referralsCount, desc: "In-patient routing protocols", color: "border-rose-500" }
                   ].map((c, i) => (
                     <div key={i} className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-150 dark:border-slate-700 border-l-4 text-left shadow-xs">
                       <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider leading-none">{c.label}</p>
                       <p className="text-2xl font-black text-slate-900 dark:text-white mt-2 leading-none font-mono">{c.value}</p>
                       <p className="text-[9px] text-slate-400 font-bold mt-2 uppercase">{c.desc}</p>
                     </div>
                   ))}
                 </div>

                 {/* Charts Grid */}
                 <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                   <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-150 dark:border-slate-700 shadow-xs flex flex-col h-[320px]">
                     <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider mb-4">
                       Consultation Frequency Timeline
                     </h3>
                     <div className="flex-1 w-full min-h-0 text-[10px] font-bold">
                       {chartData.length === 0 ? (
                         <div className="h-full flex items-center justify-center text-slate-400 italic">No chronological data logged.</div>
                       ) : (
                         <ResponsiveContainer width="100%" height={240}>
                           <LineChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                             <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === "dark" ? "#334155" : "#e2e8f0"} />
                             <XAxis dataKey="date" stroke="#94a3b8" />
                             <YAxis stroke="#94a3b8" />
                             <Tooltip 
                               contentStyle={{ 
                                 backgroundColor: theme === "dark" ? "#1e293b" : "#ffffff",
                                 borderColor: theme === "dark" ? "#334155" : "#e2e8f0",
                                 color: theme === "dark" ? "#f1f5f9" : "#1e293b",
                                 borderRadius: "12px",
                                 fontSize: "11px"
                               }} 
                             />
                             <Line type="monotone" dataKey="Consultations" stroke="#4f46e5" strokeWidth={3} activeDot={{ r: 6 }} dot={{ r: 4 }} />
                           </LineChart>
                         </ResponsiveContainer>
                       )}
                     </div>
                   </div>

                   <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-150 dark:border-slate-700 shadow-xs flex flex-col h-[320px]">
                     <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider mb-4">
                       Triage Severity Distribution
                     </h3>
                     <div className="flex-1 w-full min-h-0 text-[10px] font-bold">
                       {reportsVisits.length === 0 ? (
                         <div className="h-full flex items-center justify-center text-slate-400 italic">No triage records logged.</div>
                       ) : (
                         <ResponsiveContainer width="100%" height={240}>
                           <BarChart data={triageChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                             <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === "dark" ? "#334155" : "#e2e8f0"} />
                             <XAxis dataKey="name" stroke="#94a3b8" />
                             <YAxis stroke="#94a3b8" />
                             <Tooltip 
                               contentStyle={{ 
                                 backgroundColor: theme === "dark" ? "#1e293b" : "#ffffff",
                                 borderColor: theme === "dark" ? "#334155" : "#e2e8f0",
                                 color: theme === "dark" ? "#f1f5f9" : "#1e293b",
                                 borderRadius: "12px",
                                 fontSize: "11px"
                               }} 
                             />
                             <Bar dataKey="value" name="Patients" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                           </BarChart>
                         </ResponsiveContainer>
                       )}
                     </div>
                   </div>

                   <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-150 dark:border-slate-700 shadow-xs col-span-1 lg:col-span-2">
                     <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider mb-4">
                       Internal Routing Protocols Breakdown
                     </h3>
                     <div className="space-y-4">
                       {routingChartData.length === 0 ? (
                         <p className="text-slate-400 italic text-center py-6">No patient routing records recorded.</p>
                       ) : (
                         routingChartData.map((route, index) => {
                           const pct = ((route.count / (totalVisitsCount || 1)) * 100).toFixed(0);
                           return (
                             <div key={index} className="space-y-1">
                               <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-500">
                                 <span>{route.name}</span>
                                 <span>{route.count} Patients ({pct}%)</span>
                               </div>
                               <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-900 overflow-hidden">
                                 <div 
                                   className="h-full bg-indigo-600 rounded-full transition-all duration-500" 
                                   style={{ width: `${pct}%` }}
                                 />
                               </div>
                             </div>
                           );
                         })
                       )}
                     </div>
                   </div>
                 </div>
               </div>
             );
           })()}
         </div>
      )}

      {/* ================= VIEW 4: SETTINGS ================= */}
      {activeMainTab === "settings" && (
         <div className={`flex-1 overflow-auto p-8 flex flex-col gap-8 select-none text-left ${theme === "dark" ? "bg-slate-900 text-slate-150" : "bg-slate-50 text-slate-800"}`}>
           {/* Header */}
           <div className="border-b pb-6 border-slate-200 dark:border-slate-800">
             <h2 className="text-xl font-black text-slate-905 dark:text-white flex items-center gap-2">
               <Settings className="text-indigo-600" size={22} />
               MD Portal Preferences & Customization
             </h2>
             <p className="text-xs text-slate-400 mt-1 font-bold uppercase tracking-wider">
               Manage hospital room registration, update credentials, choose UI styles, and customize signatures
             </p>
           </div>

           {/* Status Banners */}
           {settingsMsg && (
             <div className={`p-4 rounded-2xl border text-xs font-bold leading-relaxed ${
               settingsMsg.type === "success" 
                 ? "bg-emerald-50 dark:bg-emerald-950/10 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400" 
                 : "bg-rose-50 dark:bg-rose-950/10 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400"
             }`}>
               {settingsMsg.text}
             </div>
           )}

           <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             {/* Column 1: Clinic ID & Theme Styles */}
             <div className="space-y-6">
               <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-150 dark:border-slate-700 shadow-xs">
                 <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider border-b pb-3 border-slate-100 dark:border-slate-700 mb-4">
                   Hospital Room Assignment
                 </h3>
                 <form onSubmit={handleUpdateDoctorProfile} className="space-y-4">
                   <div className="space-y-1.5">
                     <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Account Full Name</label>
                     <input
                       type="text"
                       value={settingsName}
                       onChange={(e) => setSettingsName(e.target.value)}
                       placeholder="Dr. Name"
                       className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold rounded-xl px-4 py-3 outline-none focus:ring-1 focus:ring-indigo-505 text-slate-800 dark:text-slate-200"
                     />
                   </div>
                   <div className="space-y-1.5">
                     <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Hospital Room / Clinic ID</label>
                     <input
                       type="text"
                       value={settingsRoom}
                       onChange={(e) => setSettingsRoom(e.target.value)}
                       placeholder="e.g. Room A-30"
                       className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold rounded-xl px-4 py-3 outline-none focus:ring-1 focus:ring-indigo-505 text-slate-800 dark:text-slate-200"
                     />
                   </div>
                   <button
                     type="submit"
                     disabled={settingsSubmitting}
                     className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition cursor-pointer disabled:bg-slate-400"
                   >
                     {settingsSubmitting ? "SAVING..." : "COMMIT GENERAL PROFILE CHANGES"}
                   </button>
                 </form>
               </div>

               <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-150 dark:border-slate-700 shadow-xs">
                 <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider border-b pb-3 border-slate-100 dark:border-slate-700 mb-4">
                   UI Preferences & Themes
                 </h3>
                 <div className="flex items-center justify-between">
                   <div className="text-left">
                     <p className="text-xs font-black text-slate-850 dark:text-white">Active Theme Mode</p>
                     <p className="text-[10px] text-slate-404 font-bold uppercase mt-1">Select your preferred lighting style for clinical workspace</p>
                   </div>
                   <button
                     type="button"
                     onClick={handleToggleTheme}
                     className="px-4 py-2 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border dark:border-slate-700 rounded-xl text-xs font-black hover:bg-slate-150 dark:hover:bg-slate-800 transition cursor-pointer shadow-xs capitalize"
                   >
                     Toggle to {theme === "light" ? "Dark Mode 🌙" : "Light Mode ☀️"}
                   </button>
                 </div>
               </div>
             </div>

             {/* Column 2: Password Authentication */}
             <div className="space-y-6">
               <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-150 dark:border-slate-700 shadow-xs">
                 <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider border-b pb-3 border-slate-100 dark:border-slate-700 mb-4">
                   Modify Authentication Credentials
                 </h3>
                 <form onSubmit={handleUpdateDoctorPassword} className="space-y-4">
                   <div className="space-y-1.5">
                     <label className="text-[9px] font-black text-slate-404 uppercase tracking-widest block font-sans">Current Password</label>
                     <input
                       type="password"
                       value={settingsCurrentPass}
                       onChange={(e) => setSettingsCurrentPass(e.target.value)}
                       placeholder="••••••••"
                       className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-705 text-xs font-bold rounded-xl px-4 py-3 outline-none focus:ring-1 focus:ring-indigo-505 text-slate-800 dark:text-slate-200"
                     />
                   </div>
                   <div className="space-y-1.5">
                     <label className="text-[9px] font-black text-slate-404 uppercase tracking-widest block font-sans">New Password</label>
                     <input
                       type="password"
                       value={settingsNewPass}
                       onChange={(e) => setSettingsNewPass(e.target.value)}
                       placeholder="••••••••"
                       className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-705 text-xs font-bold rounded-xl px-4 py-3 outline-none focus:ring-1 focus:ring-indigo-505 text-slate-800 dark:text-slate-200"
                     />
                   </div>
                   <div className="space-y-1.5">
                     <label className="text-[9px] font-black text-slate-404 uppercase tracking-widest block font-sans">Confirm New Password</label>
                     <input
                       type="password"
                       value={settingsConfirmPass}
                       onChange={(e) => setSettingsConfirmPass(e.target.value)}
                       placeholder="••••••••"
                       className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-705 text-xs font-bold rounded-xl px-4 py-3 outline-none focus:ring-1 focus:ring-indigo-505 text-slate-800 dark:text-slate-200"
                     />
                   </div>
                   <button
                     type="submit"
                     disabled={settingsSubmitting}
                     className="w-full py-3 bg-slate-900 hover:bg-slate-805 text-white rounded-xl text-xs font-black transition cursor-pointer disabled:bg-slate-400"
                   >
                     {settingsSubmitting ? "UPDATING..." : "COMMIT PASSWORD CHANGES"}
                   </button>
                 </form>
               </div>
             </div>
           </div>
         </div>
      )}

      {/* CHRONOLOGICAL HISTORICAL RECORDS MODAL DIALOG */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none text-left">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-150 flex flex-col max-h-[85vh]">
            <div className="p-5 border-b border-slate-150 flex items-center justify-between bg-indigo-50/50">
              <div className="flex items-center gap-2">
                <History className="text-indigo-600" size={17} />
                <h3 className="text-sm font-black text-slate-900">
                  Taariikhda Caafimaad: {(historyPatient || selectedVisit?.patient)?.full_name} ({(historyPatient || selectedVisit?.patient)?.mrn})
                </h3>
              </div>
              <button 
                onClick={() => setShowHistory(false)}
                className="hover:bg-slate-200 rounded-full p-1 text-slate-500 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {historyLoading ? (
                <div className="py-20 text-center text-slate-400 animate-pulse text-xs font-bold uppercase tracking-wider">
                  Searching medical archives...
                </div>
              ) : patientHistoryList.length === 0 ? (
                <div className="py-12 border border-dashed border-slate-200 rounded-2xl text-center bg-slate-50/30">
                  <p className="text-xs text-slate-455 font-bold">No ancient healthcare files declared for this Patient's MRN.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {patientHistoryList.map((hist, index) => {
                    const formattedDate = new Date(hist.created_at).toLocaleDateString([], {
                      year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
                    });
                    const consult = hist.consultations?.[0] || hist.consultation?.[0] || null;
                    const ordersList = hist.lab_orders || hist.labs || [];
                    const rxesList = hist.prescriptions || [];

                    return (
                      <div key={hist.id} className="border border-slate-150 rounded-2xl overflow-hidden shadow-xs hover:border-slate-200 transition">
                        {/* Session block header */}
                        <div className="bg-slate-50 border-b border-slate-150 p-3 flex items-center justify-between text-xs">
                          <span className="font-extrabold text-slate-650 flex items-center gap-1">
                            <Clock size={12} />
                            Visit Date: {formattedDate}
                          </span>
                          <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold">
                            <span className="bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-100 uppercase">
                              {hist.status}
                            </span>
                            <span className="bg-slate-100 text-slate-605 px-1.5 py-0.5 rounded border border-slate-200">
                              {hist.internal_routing || "Default Discharge"}
                            </span>
                          </div>
                        </div>

                        {/* Session detailed findings content */}
                        <div className="p-4 space-y-3">
                          {/* Consult Diagnosis */}
                          {consult ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-sans">
                              <div className="bg-indigo-50/30 p-3 rounded-xl border border-indigo-100/55">
                                <span className="block text-[8px] uppercase tracking-wider font-extrabold text-indigo-500 mb-1">Chief Complaint</span>
                                <p className="font-bold text-slate-805 leading-relaxed">"{consult.chief_complaint}"</p>
                              </div>
                              <div className="bg-slate-50/50 p-3 rounded-xl border border-slate-200">
                                <span className="block text-[8px] uppercase tracking-wider font-extrabold text-slate-400 mb-1">Assessment & Diagnosis</span>
                                <p className="font-bold text-slate-800 leading-relaxed font-sans">{consult.diagnosis || "No written diagnosis details."}</p>
                              </div>
                            </div>
                          ) : (
                            <p className="text-[10px] text-slate-400 font-bold italic">No consultation notes logged for this session.</p>
                          )}

                          {/* Historical Labs */}
                          {ordersList.length > 0 && (
                            <div className="pt-2">
                              <span className="block text-[8px] uppercase tracking-wider font-extrabold text-slate-400 mb-1.5">Lab Tests Ordered</span>
                              <div className="flex flex-wrap gap-1.5">
                                {ordersList.map((ol, oIdx) => (
                                  <div key={oIdx} className="bg-slate-50 border border-slate-200 text-[10px] rounded-lg px-2.5 py-1 text-slate-705 flex items-center gap-1.5 font-semibold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                                    <span>{ol.test_name}:</span>
                                    <strong className="text-indigo-905">{ol.results || "Pending results"}</strong>
                                    <span className="text-[8px] font-mono font-bold text-slate-450 uppercase">({ol.payment_status})</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Historical Prescriptions */}
                          {rxesList.length > 0 && (
                            <div className="pt-2">
                              <span className="block text-[8px] uppercase tracking-wider font-extrabold text-slate-400 mb-1.5">Pharmacy Prescriptions List</span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                {rxesList.map((phRx, rxIdx) => (
                                  <div key={rxIdx} className="bg-emerald-50/30 border border-emerald-100 rounded-xl p-2 text-[10px] flex items-center justify-between">
                                    <div>
                                      <strong className="text-slate-800 font-extrabold block">{phRx.medication}</strong>
                                      <span className="text-slate-500 font-mono font-semibold text-[9px] block">
                                        {phRx.dosage} • {phRx.route} • {phRx.frequency}
                                      </span>
                                    </div>
                                    <span className="font-mono text-emerald-805 font-bold text-[9px] shrink-0">{phRx.duration} Days</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-150 flex justify-end">
              <button
                onClick={() => setShowHistory(false)}
                className="bg-slate-900 border border-slate-800 hover:bg-slate-800 text-white font-extrabold text-xs px-4 py-2 rounded-xl transition cursor-pointer"
              >
                {t("close_records")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONDITIONAL FOLLOW-UP APPOINTMENT DIALOG (Pharmacy Prescription Intercept) */}
      {showFollowUpModal && selectedVisit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-150 flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="p-6 pb-4 border-b border-sidebar border-slate-100 flex items-start justify-between">
              <div className="flex items-center gap-3 text-left">
                <div className="h-10 w-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                  <Calendar size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 leading-snug">
                    {t("confirm_followup")}
                  </h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-mono">
                    {t("patient_pt")}: {selectedVisit.patient?.full_name}
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => {
                  setShowFollowUpModal(false);
                  setShowCalendarInModal(false);
                }}
                className="h-7 w-7 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer transition"
              >
                <X size={15} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 overflow-y-auto space-y-5 text-left relative min-h-[220px]">
              
              {/* Feedback modal error */}
              {modalError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-bold flex items-start gap-2.5 animate-in fade-in duration-150">
                  <AlertCircle size={15} className="text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <span className="block font-black">{lang === "en" ? "Clearance Failed" : "Dhammaystirka waa fashilmay"}</span>
                    <span className="block text-rose-700 font-medium leading-relaxed text-[11px]">{modalError}</span>
                  </div>
                </div>
              )}

              {/* Loader Submitting Overlay */}
              {submitting && (
                <div className="absolute inset-0 bg-white/85 backdrop-blur-xs flex flex-col items-center justify-center z-30 space-y-3">
                  <div className="h-8 w-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-slate-800 text-xs font-extrabold font-sans">
                    {lang === "en" ? "Saving and finalizing, please wait..." : "La keydinayaa oo la dhammaystirayaa, fadlan sug..."}
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-extrabold text-slate-800 leading-relaxed">
                  {t("followup_question")}
                </p>
                <p className="text-[11px] text-slate-455 font-medium leading-relaxed">
                  {t("followup_subtext")}
                </p>
              </div>

              {/* Action Paths */}
              <div className="flex flex-col sm:flex-row gap-3">
                {/* Path 1: ✅ Isku Dhammaatay (Complete & Discharge) */}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => !submitting && handleCheckoutConsultation(null)}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-black text-xs px-4 py-3 rounded-2xl transition cursor-pointer flex items-center justify-center gap-2 flex-1 shadow-sm hover:scale-[1.01] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle size={15} className="text-emerald-400 shrink-0" />
                  <div className="text-left font-sans">
                    <span className="block font-black text-[12px] leading-tight">{t("discharge_patient_btn_title")}</span>
                    <span className="block text-[9px] text-slate-300 font-bold font-mono">{t("discharge_patient_btn_sub")}</span>
                  </div>
                </button>

                {/* Path 2: 🔁 Samee Follow-Up (Schedule Appointment) */}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => !submitting && setShowCalendarInModal(true)}
                  className={`border font-black text-xs px-4 py-3 rounded-2xl transition cursor-pointer flex items-center justify-center gap-2 flex-1 shadow-sm hover:scale-[1.01] disabled:opacity-50 disabled:cursor-not-allowed ${
                    showCalendarInModal 
                      ? "bg-indigo-600 border-indigo-600 text-white" 
                      : "bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100"
                  }`}
                >
                  <Calendar size={15} className={showCalendarInModal ? "text-white shrink-0" : "text-indigo-600 shrink-0"} />
                  <div className="text-left font-sans">
                    <span className="block font-black text-[12px] leading-tight">{t("schedule_date_btn_title")}</span>
                    <span className="block text-[9px] font-bold font-mono text-indigo-400">{t("schedule_date_btn_sub")}</span>
                  </div>
                </button>
              </div>

              {/* Dynamic Calendar Section */}
              {showCalendarInModal && (
                <div className="border border-slate-150 rounded-2xl bg-slate-50 p-4 space-y-4 animate-in slide-in-from-top-3 duration-200 text-left">
                  
                  {/* Preset Rapid Schedule Dates */}
                  <div className="space-y-1.5">
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 font-mono">
                      {t("quick_presets")}
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: lang === "en" ? "+3 Days" : "+3 Maalmood", days: 3 },
                        { label: lang === "en" ? "+1 Week" : "+1 Toddobaad", days: 7 },
                        { label: lang === "en" ? "+2 Weeks" : "+2 Toddobaad", days: 14 },
                        { label: lang === "en" ? "+1 Month" : "+1 Bil", days: 30 }
                      ].map((preset) => {
                        const targetDate = new Date(Date.now() + preset.days * 24 * 60 * 60 * 1000);
                        const formatted = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, "0")}-${String(targetDate.getDate()).padStart(2, "0")}`;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            disabled={submitting}
                            onClick={() => !submitting && handleCheckoutConsultation(formatted)}
                            className="bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-slate-750 text-[10px] font-black py-2 px-1 rounded-xl transition cursor-pointer text-center disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <span className="block">{preset.label}</span>
                            <span className="block text-[8px] text-slate-400 font-mono font-bold leading-none">{targetDate.getDate()}/{targetDate.getMonth() + 1}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="relative flex items-center justify-center my-3 animate-none">
                    <div className="absolute inset-0 flex items-center" aria-hidden="true">
                      <div className="w-full border-t border-slate-200"></div>
                    </div>
                    <span className="relative bg-slate-50 px-3 text-[9px] font-black uppercase tracking-wider text-slate-400">
                      {t("choose_specific_date")}
                    </span>
                  </div>

                  {/* Month / Year header and Navigation controls */}
                  <div className="flex items-center justify-between px-1">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        if (submitting) return;
                        const prev = new Date(currentCalendarMonth);
                        prev.setMonth(prev.getMonth() - 1);
                        setCurrentCalendarMonth(prev);
                      }}
                      className="h-7 w-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    
                    <span className="text-xs font-black text-slate-800 capitalize">
                      {currentCalendarMonth.toLocaleString("default", { month: "long" })} {currentCalendarMonth.getFullYear()}
                    </span>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        if (submitting) return;
                        const next = new Date(currentCalendarMonth);
                        next.setMonth(next.getMonth() + 1);
                        setCurrentCalendarMonth(next);
                      }}
                      className="h-7 w-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>

                  {/* Weekly header labels */}
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 font-mono">
                    {(lang === "en" ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["Ahd", "Isn", "Tal", "Arb", "Kha", "Jim", "Sub"]).map((dayName) => (
                      <span key={dayName} className="py-1">{dayName}</span>
                    ))}
                  </div>

                  {/* Real Grid of Days */}
                  <div className="grid grid-cols-7 gap-1">
                    {(() => {
                      const yr = currentCalendarMonth.getFullYear();
                      const mo = currentCalendarMonth.getMonth();
                      
                      const firstDayIndex = new Date(yr, mo, 1).getDay();
                      const totalDaysOfMo = new Date(yr, mo + 1, 0).getDate();

                      // Blank padding before month days
                      const blocks = [];
                      for (let b = 0; b < firstDayIndex; b++) {
                        blocks.push(<div key={`blank-${b}`} className="aspect-square"></div>);
                      }

                      // Actual days
                      const todayDateValStr = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
                      
                      for (let d = 1; d <= totalDaysOfMo; d++) {
                        const currentDayStr = `${yr}-${String(mo + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                        const isPast = currentDayStr < todayDateValStr;

                        blocks.push(
                          <button
                            key={`day-${d}`}
                            type="button"
                            disabled={isPast || submitting}
                            onClick={() => {
                              if (submitting) return;
                              const paddedMonth = String(mo + 1).padStart(2, "0");
                              const paddedDay = String(d).padStart(2, "0");
                              handleCheckoutConsultation(`${yr}-${paddedMonth}-${paddedDay}`);
                            }}
                            className={`aspect-square rounded-lg flex flex-col items-center justify-center text-xs font-black transition relative ${
                              isPast
                                ? "text-slate-300 cursor-not-allowed bg-transparent"
                                : "bg-white border border-slate-150 hover:bg-indigo-50 hover:border-indigo-300 text-slate-700 cursor-pointer hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                            }`}
                          >
                            <span>{d}</span>
                            {currentDayStr === todayDateValStr && (
                              <span className="absolute bottom-1 h-1 w-1 rounded-full bg-indigo-500"></span>
                            )}
                          </button>
                        );
                      }

                      return blocks;
                    })()}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowFollowUpModal(false);
                  setShowCalendarInModal(false);
                }}
                className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-extrabold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer select-none"
              >
                {t("close_without_saving")}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* SUCCESS CHECKOUT REPORT DIALOG */}
      {/* Result Detail Modal */}
      {viewingResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-150 flex flex-col max-h-[85vh]">
            <div className="p-5 border-b border-slate-150 flex items-center justify-between bg-violet-50/50">
              <div className="flex items-center gap-2">
                <FlaskConical className="text-violet-600" size={17} />
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-tight">
                  {lang === "en" ? "Diagnostic Result" : "Natiijada Baaritaanka"}
                </h3>
              </div>
              <button 
                onClick={() => setViewingResult(null)}
                className="hover:bg-slate-200 rounded-full p-1 text-slate-500 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-left">
              <div>
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Test Name / Category</h4>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-slate-900">{viewingResult.test_name}</span>
                  <span className="bg-slate-100 text-slate-500 text-[9px] font-black px-2 py-0.5 rounded border border-slate-200 uppercase">
                    {viewingResult.category || 'lab'}
                  </span>
                </div>
              </div>

              {viewingResult.category === 'radiology' ? (
                <>
                  <div className="space-y-1.5">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Technician Findings</h4>
                    <div className="p-4 bg-slate-50 border border-slate-150 rounded-2xl text-xs font-bold text-slate-800 leading-relaxed whitespace-pre-wrap min-h-[100px]">
                      {viewingResult.findings || "No findings recorded."}
                    </div>
                  </div>
                  {viewingResult.image_url && (
                    <div className="space-y-1.5">
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Imaging Scan</h4>
                      <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm transition hover:shadow-md">
                        <img 
                          src={viewingResult.image_url} 
                          alt="Imaging Scan" 
                          className="w-full h-auto object-contain bg-black max-h-[300px]"
                        />
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Laboratory Results</h4>
                    <div className="p-4 bg-indigo-50/30 border border-indigo-100 rounded-2xl text-lg font-black text-indigo-900 font-mono tracking-tight">
                      {viewingResult.results || "No results recorded."}
                    </div>
                  </div>
                  {viewingResult.technician_notes && (
                    <div className="space-y-1.5">
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Technician Reminders</h4>
                      <div className="p-4 bg-amber-50/50 border border-amber-100 rounded-2xl text-xs font-bold text-slate-700 italic leading-relaxed">
                        {viewingResult.technician_notes}
                      </div>
                    </div>
                  )}
                </>
              )}
              
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase trekking-wider">
                <span>Completed At: {viewingResult.completed_at ? new Date(viewingResult.completed_at).toLocaleString() : 'N/A'}</span>
              </div>
            </div>
            <div className="p-5 bg-slate-50/50 border-t border-slate-150">
              <button
                onClick={() => setViewingResult(null)}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black py-3 rounded-xl text-xs transition active:scale-[0.98] cursor-pointer"
              >
                Done / Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-150 text-center">
            <div className="p-6 text-center">
              <div className="h-12 w-12 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-105 flex items-center justify-center mx-auto mb-4 animate-bounce">
                <CheckCircle size={24} />
              </div>

              <h3 className="text-base font-extrabold text-slate-900 mb-1">
                {t("consultation_saved_success")}
              </h3>
              <p className="text-xs text-slate-550 font-bold uppercase tracking-wider font-mono">
                {t("outpatient_reference")}: {lastSubmittedPatient}
              </p>

              <div className="my-5 p-4 rounded-2xl bg-slate-50 border border-slate-150 text-left space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-705">
                  <div className="h-4 w-4 bg-emerald-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center">1</div>
                  <span>{t("file_cleared_msg")}</span>
                </div>
                {lastSubmittedLabsCount > 0 ? (
                  <>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-705">
                      <div className="h-4 w-4 bg-emerald-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center">2</div>
                      <span>
                        {lang === "en" 
                          ? `${lastSubmittedLabsCount} diagnostics booked onto database ledger.` 
                          : `${lastSubmittedLabsCount} baaritaan caafimaad ayaa lagu kaydiyey xogta.`}
                      </span>
                    </div>
                    <div className="flex items-start gap-2 text-[11px] font-bold text-emerald-800 bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100">
                      <Info size={14} className="shrink-0 mt-0.5" />
                      <span>
                        {t("pending_lab_payment_msg")}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-705">
                    <div className="h-4 w-4 bg-emerald-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center">2</div>
                    <span>{t("medicines_saved_msg")}</span>
                  </div>
                )}
              </div>

              <button
                onClick={() => setShowSuccessModal(false)}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs transition cursor-pointer select-none"
              >
                {t("close_next_patient")}
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
    </div>
  );
}
