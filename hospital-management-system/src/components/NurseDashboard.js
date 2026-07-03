import React, { useState, useEffect, useRef } from "react";
import { supabase } from "../supabaseClient.js";
import { 
  Activity, 
  Thermometer, 
  Clock, 
  RefreshCw, 
  LogOut, 
  CheckCircle, 
  AlertCircle, 
  ChevronRight,
  Printer,
  Settings,
  Heart,
  Scale,
  User,
  MapPin,
  Check
} from "lucide-react";

const PREDEFINED_COMPLAINTS = [
  "Madax xanuun (Headache)",
  "Qandho / Kulayl (Fever)",
  "Calool xanuun (Abdominal Pain)",
  "Hargab / Duray (Flu/Cold)",
  "Shuban (Diarrhea)",
  "Qufac (Cough)",
  "Lalabbo iyo Matag (Nausea & Vomiting)",
  "Naas-nuujin / Neef qabatinka (Shortness of Breath)",
  "Dhabar xanuun (Back Pain)",
  "Sifayn / Wareer (Dizziness)",
  "Xanuun xubnaha ah (Joint Pain)",
  "Caabuq indhaha ah (Eye Infection)",
  "Maqaar cuncun (Skin Rash)",
  "Gariir / Jariirico (Chills)",
  "Tabar darro guud (General Weakness)"
];

export default function NurseDashboard({ user, onLogout }) {
  const [queue, setQueue] = useState([]);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Persistent settings stored in localStorage
  const [facilityName, setFacilityName] = useState(() => {
    return localStorage.getItem("triage_facility_name") || "Ma'ida Triage Desk";
  });
  const [triageRoom, setTriageRoom] = useState(() => {
    return localStorage.getItem("triage_room_number") || "Triage Room 1";
  });
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);

  // Form states
  const [systolicBp, setSystolicBp] = useState("");
  const [diastolicBp, setDiastolicBp] = useState("");
  const [heartRate, setHeartRate] = useState("");
  const [temperature, setTemperature] = useState("");
  const [respiratoryRate, setRespiratoryRate] = useState("");
  const [spo2, setSpo2] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [reasonForVisit, setReasonForVisit] = useState("");
  const [selectedReasons, setSelectedReasons] = useState([]);
  const [complaintSearchQuery, setComplaintSearchQuery] = useState("");
  const [complaintDropdownOpen, setComplaintDropdownOpen] = useState(false);
  const [knownAllergies, setKnownAllergies] = useState("NKDA - No Known Drug Allergies");

  const comboboxRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (comboboxRef.current && !comboboxRef.current.contains(event.target)) {
        setComplaintDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    setReasonForVisit(selectedReasons.join(", "));
  }, [selectedReasons]);

  // UI States
  const [message, setMessage] = useState(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Time clock
  const [time, setTime] = useState(new Date());

  // Message expiry timer (exact 4 seconds as requested)
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => {
        setMessage(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  // Live Clock
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch Waiting Vitals Queue
  const fetchTriageQueue = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("visits")
        .select("*, patient:patients(*), doctor:users(full_name)")
        .in("status", ["Pending Vitals", "Waiting"])
        .order("created_at", { ascending: true }); // First-in first-served triage priority

      if (error) throw error;
      setQueue(data || []);
    } catch (err) {
      console.error("Error fetching triage queue:", err);
      setMessage({ type: "error", text: "Failed to fetch triage queue. Please retry manually." });
    } finally {
      setLoading(false);
    }
  };

  // Subscribe to real-time additions/modifications to keep queue accurately synchronized
  useEffect(() => {
    fetchTriageQueue();

    const channel = supabase
      .channel("nurse_triage_sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "visits" },
        () => {
          fetchTriageQueue();
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleSelectVisit = (visit) => {
    setSelectedVisit(visit);
    // Reset form with clean template/recommended vitals
    setSystolicBp("");
    setDiastolicBp("");
    setHeartRate("");
    setTemperature("");
    setRespiratoryRate("");
    setSpo2("");
    setWeightKg("");
    setHeightCm("");
    setReasonForVisit("");
    setSelectedReasons([]);
    setComplaintSearchQuery("");
    setKnownAllergies("NKDA - No Known Drug Allergies");
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    localStorage.setItem("triage_facility_name", facilityName);
    localStorage.setItem("triage_room_number", triageRoom);
    setShowSettingsPanel(false);
    setMessage({ type: "success", text: "Triage terminal configurations updated successfully!" });
  };

  const handleSubmitVitals = async (e) => {
    if (e) e.preventDefault();
    if (!selectedVisit) return;

    // Height, respiratory rate, spo2 are optional/have fallbacks; BP, HR, Temp, Weight KG are mandatory.
    if (!systolicBp || !diastolicBp || !heartRate || !temperature || !weightKg) {
      setMessage({ type: "error", text: "Systolic BP, Diastolic BP, Heart Rate, Temperature, and Weight are mandatory clinical metrics." });
      return;
    }

    setSubmitting(true);
    try {
      // Calculate BMI
      let computedBmi = null;
      if (weightKg && heightCm) {
        const hM = parseFloat(heightCm) / 100;
        if (hM > 0) {
          computedBmi = parseFloat((parseFloat(weightKg) / (hM * hM)).toFixed(1));
        }
      }

      // 1. Insert patient vitals into new visit_vitals table
      const visitVitalsPayload = {
        visit_id: selectedVisit.id,
        recorded_by: user.id,
        systolic_bp: parseInt(systolicBp, 10),
        diastolic_bp: parseInt(diastolicBp, 10),
        heart_rate: parseInt(heartRate, 10),
        temperature: parseFloat(temperature),
        respiratory_rate: respiratoryRate ? parseInt(respiratoryRate, 10) : null,
        spo2: spo2 ? parseInt(spo2, 10) : null,
        weight_kg: parseFloat(weightKg),
        height_cm: heightCm ? parseFloat(heightCm) : null,
        calculated_bmi: computedBmi,
        reason_for_visit: reasonForVisit || "",
        known_allergies: knownAllergies || "NKDA"
      };

      console.log("Saving to visit_vitals payload...", visitVitalsPayload);
      const { error: vitalsError } = await supabase
        .from("visit_vitals")
        .insert([visitVitalsPayload]);

      if (vitalsError) {
        console.warn("Error inserting to visit_vitals, checking fallback", vitalsError.code, vitalsError.message);
        
        // Dynamic resilient fallback to old patient_vitals for seamless backward-compatibility
        const legacyPayload = {
          visit_id: selectedVisit.id,
          blood_pressure: `${systolicBp}/${diastolicBp}`,
          temperature: parseFloat(temperature),
          pulse_rate: parseInt(heartRate, 10),
          weight: parseFloat(weightKg),
          height: heightCm ? parseFloat(heightCm) : null
        };

        console.log("Attempting legacy fallback write to patient_vitals...", legacyPayload);
        const { error: legacyError } = await supabase
          .from("patient_vitals")
          .insert([legacyPayload]);

        if (legacyError) {
          if (legacyError.code === "23505") {
            throw new Error("Triage vitals have already been recorded for this visit.");
          }
          throw legacyError;
        }

        setMessage({ 
          type: "success", 
          text: `Logged! (Saved via patient_vitals fallback. Please run the SQL DDL in Settings to unlock the full visit_vitals schema.)` 
        });
      } else {
        setMessage({ 
          type: "success", 
          text: `Vitals recorded! Patient ${selectedVisit.patient?.full_name} successfully forwarded to Dr. ${selectedVisit.doctor?.full_name || 'Assigned Consultant'}.` 
        });
      }

      // 2. Update visit status to Pending Consultation
      const { error: visitError } = await supabase
        .from("visits")
        .update({ status: "Pending Consultation" })
        .eq("id", selectedVisit.id);

      if (visitError) throw visitError;

      // Clear states
      setSelectedVisit(null);
      setSystolicBp("");
      setDiastolicBp("");
      setHeartRate("");
      setTemperature("");
      setRespiratoryRate("");
      setSpo2("");
      setWeightKg("");
      setHeightCm("");
      setReasonForVisit("");
      setSelectedReasons([]);
      setComplaintSearchQuery("");
      setKnownAllergies("NKDA - No Known Drug Allergies");

      // 3. Force re-fetch queue
      await fetchTriageQueue();
    } catch (err) {
      console.error("Vitals submission error:", err);
      setMessage({ type: "error", text: err.message || "Failed to submit patient vitals. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  // Helper function to print custom receipt of measured details
  const handlePrintSlip = () => {
    window.print();
  };

  // Filtering based on search query
  const filteredQueue = queue.filter((item) => {
    const pName = item.patient?.full_name?.toLowerCase() || "";
    const pMrn = item.patient?.mrn?.toLowerCase() || "";
    const docName = item.doctor?.full_name?.toLowerCase() || "";
    const term = searchQuery.toLowerCase();
    return pName.includes(term) || pMrn.includes(term) || docName.includes(term);
  });

  // Calculate stats for widgets
  const urgentCount = queue.filter(q => {
    const lvl = q.triage_level?.toLowerCase() || "";
    return lvl.includes("red") || lvl.includes("emerg") || lvl.includes("yellow") || lvl.includes("urg");
  }).length;

  const normalCount = queue.length - urgentCount;

  return (
    <div id="nurse-dashboard-root" className="min-h-screen bg-brand-bg text-brand-navy font-sans flex antialiased">
      
      {/* SIDEBAR - Maida Branded Nurse Portal */}
      <aside className="w-64 bg-brand-navy text-slate-400 hidden lg:flex flex-col shrink-0 no-print sticky top-0 h-screen z-20 border-r border-white/5 shadow-2xl">
        <div className="p-8 pb-6 flex flex-col items-center border-b border-white/5 shrink-0">
          <img src="/logo.jpg" alt="Maida Logo" className="h-16 w-auto mb-2" referrerPolicy="no-referrer" />
          <p className="text-[10px] font-black text-brand-teal uppercase tracking-[0.2em]">Nurse Triage</p>
          <p className="text-[8px] font-bold text-slate-500 italic mt-1 leading-tight text-center">
            "Caafimaadkaaga, Waa Mudnaanteenna Koowaad."
          </p>
        </div>
        <nav className="flex-1 py-8 px-4 space-y-1.5 font-sans overflow-y-auto custom-scrollbar">
          <button 
            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm bg-brand-teal text-white shadow-lg shadow-brand-teal/20 transition-all font-sans"
          >
            <Activity size={18} />
            Dashboard
          </button>
          <button 
            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm text-slate-500 hover:bg-white/5 hover:text-white transition-all font-sans"
            onClick={() => setShowSettingsPanel(true)}
          >
            <Settings size={18} />
            Config
          </button>
        </nav>

        <div className="p-6 border-t border-white/5 shrink-0 bg-brand-navy/50">
          <div className="flex items-center gap-3 mb-4 px-2">
             <div className="h-8 w-8 rounded-full bg-brand-teal/10 border border-brand-teal/20 flex items-center justify-center text-brand-teal font-black text-xs">
                {user?.full_name?.charAt(0) || 'N'}
             </div>
             <div className="min-w-0">
                <p className="text-[10px] font-black text-white truncate leading-none mb-1 uppercase tracking-tighter">
                  {user?.full_name || 'Nurse Staff'}
                </p>
                <p className="text-[8px] text-slate-500 font-bold uppercase tracking-widest leading-none">
                  Clinical Session
                </p>
             </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-white text-[10px] font-black transition border border-white/10 font-sans"
          >
            <LogOut size={14} /> TERMINATE
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Printer Overlay Styles block */}
        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            body * {
              visibility: hidden !important;
            }
            #print-receipt-slip, #print-receipt-slip * {
              visibility: visible !important;
            }
            #print-receipt-slip {
              position: absolute !important;
              left: 50% !important;
              top: 50px !important;
              transform: translateX(-50%) !important;
              width: 300px !important;
              background: white !important;
              color: black !important;
              border: 1px dashed #000 !important;
              padding: 16px !important;
              z-index: 99999 !important;
            }
            /* Hide non-printable panels standardly */
            .no-print {
              display: none !important;
            }
          }
        ` }} />

        {/* Header bar */}
        <header className="no-print shrink-0 z-30 flex items-center justify-between border-b border-slate-100 bg-white px-8 py-5 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-brand-teal/10 p-3 text-brand-teal border border-brand-teal/20 flex items-center justify-center shadow-sm">
              <Activity size={24} className="animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-black tracking-tight text-brand-navy leading-none font-sans">
                  {facilityName}
                </h1>
                <span className="rounded-full bg-slate-50 border border-slate-100 px-2.5 py-0.5 text-[9px] font-black text-slate-400 uppercase tracking-widest font-sans">
                  TRIAGE MD
                </span>
              </div>
              <p className="text-[10px] font-bold text-slate-400 mt-1.5 flex items-center gap-1.5 leading-none font-sans">
                <span className="inline-block h-2 w-2 rounded-full bg-brand-teal"></span>
                {triageRoom} • Physiological Vitals Capture
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden sm:flex items-center gap-2 bg-slate-50 border border-slate-100 px-4 py-2 rounded-2xl text-[10px] font-black text-slate-405 uppercase tracking-wider font-sans">
              <div className={`h-2 w-2 rounded-full ${realtimeConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-400 animate-ping"}`}></div>
              {realtimeConnected ? "Live" : "Retry"}
            </div>

            <div className="hidden md:flex flex-col text-right">
              <span className="text-sm font-black text-brand-navy font-sans">{user.full_name || "Staff Nurse"}</span>
              <span className="text-[10px] font-bold text-brand-teal uppercase tracking-widest font-sans">{user.username || "portal_auth"}</span>
            </div>
            <button
               onClick={onLogout}
               className="lg:hidden p-2 rounded-xl bg-slate-50 text-slate-400 hover:text-rose-500 border border-slate-100 transition"
            >
               <LogOut size={20} />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto no-print">

      {/* Settings Panel Overlay */}
      {showSettingsPanel && (
        <div className="no-print fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 p-6 shadow-2xl relative animate-in zoom-in-95 duration-150">
            <h3 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
              ⚙️ Terminal Configurations
            </h3>
            <p className="text-xs text-slate-400 mb-4 font-semibold">Change local workspace parameters and display names.</p>
            
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Triage Facility Name</label>
                <input 
                  type="text"
                  value={facilityName}
                  onChange={(e) => setFacilityName(e.target.value)}
                  className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-violet-500 transition"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Assigned Triage Room / Desk</label>
                <input 
                  type="text"
                  value={triageRoom}
                  onChange={(e) => setTriageRoom(e.target.value)}
                  className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-violet-500 transition"
                  required
                />
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowSettingsPanel(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-650 rounded-xl text-xs font-bold font-sans cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold font-sans cursor-pointer transition active:scale-95"
                >
                  Save Configurations
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hero Interactive Stats Row (Inspired by Reception Dashboard layout) */}
      <div className="no-print bg-white border-b border-slate-200 p-4 md:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-4">
          
          {/* Stat 1: Queue headcount */}
          <div className="bg-gradient-to-br from-violet-50 to-violet-100/50 border border-violet-150 p-4 rounded-2xl flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-extrabold text-violet-500 uppercase tracking-widest block leading-none">Triage Active Queue</span>
              <span className="font-mono text-2xl font-black text-violet-850 leading-none block pt-1">{queue.length}</span>
              <span className="text-[10px] text-slate-450 block font-bold">First-In First-Served</span>
            </div>
            <div className="h-10 w-10 rounded-xl bg-violet-600/10 text-violet-750 flex items-center justify-center font-bold text-lg select-none">
              📋
            </div>
          </div>

          {/* Stat 2: Critical alerts */}
          <div className="bg-gradient-to-br from-rose-50 to-rose-100/30 border border-rose-150 p-4 rounded-2xl flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-extrabold text-rose-500 uppercase tracking-widest block leading-none">High Urgent Cases</span>
              <span className="font-mono text-2xl font-black text-rose-850 leading-none block pt-1">{urgentCount}</span>
              <span className="text-[10px] text-slate-450 block font-bold">Needs Immediate Action</span>
            </div>
            <div className="h-10 w-10 rounded-xl bg-rose-600/10 text-rose-750 flex items-center justify-center font-bold text-lg select-none">
              🚨
            </div>
          </div>

          {/* Stat 3: Normal Priority waiting */}
          <div className="bg-gradient-to-br from-emerald-50 to-emerald-100/30 border border-emerald-150 p-4 rounded-2xl flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-extrabold text-emerald-500 uppercase tracking-widest block leading-none">Routine Waiting</span>
              <span className="font-mono text-2xl font-black text-emerald-850 leading-none block pt-1">{normalCount}</span>
              <span className="text-[10px] text-slate-450 block font-bold">Physiological Stable</span>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-600/10 text-emerald-750 flex items-center justify-center font-bold text-lg select-none">
              💚
            </div>
          </div>

          {/* Stat 4: Desk room info and sync */}
          <div className="bg-gradient-to-br from-slate-50 to-slate-100/80 border border-slate-200 p-4 rounded-2xl flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block leading-none">Assigned Station</span>
              <span className="font-sans text-sm font-black text-slate-800 leading-none block pt-2 truncate max-w-[124px]">{triageRoom}</span>
              <span className="text-[10px] text-slate-450 block font-bold flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Synchronized State
              </span>
            </div>
            <div className="h-10 w-10 rounded-xl bg-slate-600/10 text-slate-600 flex items-center justify-center font-bold text-lg select-none">
              📍
            </div>
          </div>

        </div>
      </div>

      {/* Print Preview Floating Modal (Renders printable block during non-print window if needed, or provides a receipt frame) */}
      {showPrintModal && selectedVisit && (
        <div className="no-print fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-6 shadow-2xl relative animate-in zoom-in-95 duration-150">
            <button 
              onClick={() => setShowPrintModal(false)}
              className="absolute top-4 right-4 text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              ✕
            </button>
            <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-100">
              <span className="text-base">📇</span>
              <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest">Triage Slip Receipt Preview</h3>
            </div>

            {/* Receipt Thermal Frame */}
            <div id="print-receipt-slip" className="bg-[#fcfbf7] border border-dashed border-slate-350 p-4 rounded-xl text-xs font-mono font-bold text-slate-800 space-y-3 shadow-inner">
              <div className="text-center py-2 border-b border-dashed border-slate-300">
                <h4 className="font-black text-slate-950 uppercase text-sm tracking-wide">{facilityName}</h4>
                <p className="text-[10px] text-slate-500 mt-0.5">{triageRoom}</p>
                <p className="text-[9px] text-slate-450 font-semibold">{new Date().toLocaleString()}</p>
              </div>

              <div className="space-y-1 text-[11px] py-1 border-b border-dashed border-slate-300">
                <p><span className="text-slate-400">PATIENT:</span> {selectedVisit.patient?.full_name}</p>
                <p><span className="text-slate-400">MRN ID:</span> <span className="underline">{selectedVisit.patient?.mrn}</span></p>
                <p><span className="text-slate-400">AGE/GENDER:</span> {selectedVisit.patient?.age || "N/A"} yrs / {selectedVisit.patient?.gender}</p>
                <p><span className="text-slate-400">CONSULTING:</span> Dr. {selectedVisit.doctor?.full_name || "Assigned Doc"}</p>
              </div>

              <div className="space-y-2 py-1.5 text-[11px]">
                <p className="text-[10px] font-black text-violet-850 uppercase tracking-wide border-b border-dashed border-slate-200 pb-0.5">Recorded Clinical Metrics</p>
                <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 font-mono">
                  <p><span className="text-slate-400">BP:</span> {(systolicBp && diastolicBp) ? `${systolicBp}/${diastolicBp} mmHg` : "—"}</p>
                  <p><span className="text-slate-400">Heart Rate:</span> {heartRate ? `${heartRate} BPM` : "—"}</p>
                  <p><span className="text-slate-400">Temp:</span> {temperature ? `${temperature} °C` : "—"}</p>
                  <p><span className="text-slate-400">Respiratory:</span> {respiratoryRate ? `${respiratoryRate} /m` : "—"}</p>
                  <p><span className="text-slate-400">SpO2:</span> {spo2 ? `${spo2} %` : "—"}</p>
                  <p><span className="text-slate-400">Weight:</span> {weightKg ? `${weightKg} kg` : "—"}</p>
                  <p className="col-span-2"><span className="text-slate-400">Height:</span> {heightCm ? `${heightCm} cm` : "—"}</p>
                  
                  {weightKg && heightCm && (
                    <p className="col-span-2 text-[10px] text-slate-900 font-extrabold bg-slate-100 py-1 px-1.5 rounded-sm flex justify-between">
                      <span>ESTIMATED BMI:</span>
                      <span>{(parseFloat(weightKg) / Math.pow(parseFloat(heightCm) / 100, 2)).toFixed(1)}</span>
                    </p>
                  )}

                  {reasonForVisit && (
                    <p className="col-span-2 text-[10px] text-slate-700 bg-slate-50/80 p-1.5 rounded border border-slate-100">
                      <span className="text-slate-400 font-extrabold block text-[8px] uppercase">Reason for Visit</span>
                      <span className="font-sans block text-slate-600 font-semibold">{reasonForVisit}</span>
                    </p>
                  )}

                  {knownAllergies && (
                    <p className="col-span-2 text-[10px] text-rose-800 bg-rose-50/50 p-1.5 rounded border border-rose-100">
                      <span className="text-rose-500 font-extrabold block text-[8px] uppercase">Known Allergies</span>
                      <span className="font-sans block font-semibold">{knownAllergies}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="text-center pt-2 border-t border-dashed border-slate-300">
                <p className="text-[10px] tracking-wide text-slate-900 border border-slate-300 rounded py-1 bg-white font-sans font-black uppercase">
                  ⭐ PRIORITY: {selectedVisit.triage_level || "Routine (Green)"}
                </p>
                <p className="text-[9px] text-slate-400 mt-2 font-sans italic">Please present this slip at doctor consultation</p>
              </div>
            </div>

            <div className="flex gap-2 justify-end mt-5 pt-3 border-t border-slate-100">
              <button 
                type="button" 
                onClick={() => setShowPrintModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-650 rounded-xl text-xs font-bold font-sans cursor-pointer"
              >
                Close Preview
              </button>
              <button 
                type="button" 
                onClick={handlePrintSlip}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold font-sans cursor-pointer flex items-center gap-1.5 active:scale-95 transition"
              >
                <Printer size={13} /> Print Ticket Slip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid Workspace */}
      <main className="no-print flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-5 gap-6">
        
        {/* Left Interactive Queue Sidebar (Col-Span 2) */}
        <section className="lg:col-span-2 flex flex-col space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col h-full min-h-[480px]">
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-lg">📋</span>
                <h2 className="text-md font-extrabold text-slate-900 tracking-tight">Triage Waiting Queue</h2>
              </div>
              <button
                onClick={fetchTriageQueue}
                disabled={loading}
                className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 active:scale-95 transition-all text-slate-500 disabled:opacity-50 cursor-pointer"
                title="Refresh Queue"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
            </div>

            <p className="text-[11px] text-slate-455 font-semibold mt-1 text-slate-400">
              Select an admitted patient below to populate the clinical vitals capture console.
            </p>

            {/* Quick Filter Search Box */}
            <div className="mt-3 relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="🔍 Search name, MRN, or consulting doctor..."
                className="w-full bg-[#f8fafc] border border-slate-200 text-xs font-bold rounded-xl px-4 py-2.5 outline-none focus:bg-white focus:ring-2 focus:ring-violet-500/10 focus:border-violet-500 transition-all text-slate-705 placeholder:text-slate-400"
              />
            </div>

            {/* Queue List */}
            <div className="flex-1 mt-4 overflow-y-auto max-h-[450px] space-y-2.5 pr-1">
              {loading && queue.length === 0 ? (
                <div className="h-44 flex flex-col items-center justify-center gap-2 text-slate-400">
                  <div className="h-6 w-6 border-2 border-violet-600 border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-xs font-bold uppercase tracking-wider">Loading active patients...</span>
                </div>
              ) : filteredQueue.length === 0 ? (
                <div className="h-44 border border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center text-center p-6 text-slate-400 bg-slate-50/50">
                  <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-350 font-bold text-lg mb-2">
                    ✓
                  </div>
                  <h4 className="text-xs font-bold text-slate-700">All Patient Triage Clear!</h4>
                  <p className="text-[10px] text-slate-400 mt-1 max-w-[200px]">
                    No visits are currently in 'Pending Vitals' status. Patient check-ins will automatically cascade here instantly.
                  </p>
                </div>
              ) : (
                filteredQueue.map((item) => {
                  const isSelected = selectedVisit?.id === item.id;
                  // Color code patient triage urgency
                  let triageBg = "bg-emerald-50 border-emerald-100 text-emerald-700";
                  if (item.triage_level?.toLowerCase().includes("red") || item.triage_level?.toLowerCase().includes("emerg")) {
                    triageBg = "bg-rose-50 border-rose-100 text-rose-700 animate-pulse";
                  } else if (item.triage_level?.toLowerCase().includes("yellow") || item.triage_level?.toLowerCase().includes("urg")) {
                    triageBg = "bg-amber-50 border-amber-100 text-amber-700";
                  }

                  return (
                    <div
                      key={item.id}
                      onClick={() => handleSelectVisit(item)}
                      className={`group border rounded-xl p-4 transition-all duration-200 cursor-pointer text-left select-none relative overflow-hidden ${isSelected ? "border-violet-600 bg-violet-50/40 shadow-inner" : "border-slate-150 bg-white hover:border-slate-300 hover:shadow-sm"}`}
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-xs font-black text-slate-900 group-hover:text-violet-750 uppercase tracking-tight transition-colors">
                              {item.patient?.full_name}
                            </h4>
                            <span className="font-mono text-[9px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-slate-500 font-bold">
                              {item.patient?.mrn}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-450 mt-1">
                            <span>Age: <strong className="text-slate-700">{item.patient?.age || "N/A"} yrs</strong></span>
                            <span>•</span>
                            <span>Gender: <strong className="text-slate-705 capitalize">{item.patient?.gender || "N/A"}</strong></span>
                          </div>

                          <div className="text-[10px] font-bold text-slate-500 mt-1">
                            Consultant: <strong className="text-violet-700">Dr. {item.doctor?.full_name || "Unassigned"}</strong>
                          </div>

                          {item.specialty && (
                            <span className="inline-block mt-2 font-sans font-extrabold text-[8px] uppercase text-slate-400 tracking-wider">
                              {item.specialty} Specialty
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-1.5">
                          <span className={`px-2 py-0.5 rounded text-[8px] font-extrabold uppercase tracking-wider border ${triageBg}`}>
                            {item.triage_level || "Green (Routine)"}
                          </span>
                          <span className="font-mono text-[8px] text-slate-400">
                            {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 mt-4 flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase select-none">
              <span>Total queue</span>
              <span className="font-mono text-slate-700">{filteredQueue.length} Admits</span>
            </div>
          </div>
        </section>

        {/* Right Capture Form Section (Col-Span 3) */}
        <section className="lg:col-span-3 flex flex-col space-y-4">
          
          {/* Action Notification Area (Exactly 4 second auto-timeout) */}
          {message && (
            <div 
              className={`p-4 rounded-xl border flex items-start gap-3 shadow-md animate-in slide-in-from-top-4 duration-300 ${message.type === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-rose-50 border-rose-200 text-rose-800"}`}
            >
              {message.type === "success" ? (
                <CheckCircle size={18} className="text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5 flex-1">
                <span className="text-xs font-bold leading-normal block">{message.text}</span>
              </div>
              <button 
                onClick={() => setMessage(null)} 
                className="text-[10px] text-slate-400 hover:text-slate-700 font-extrabold self-center pl-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Vitals Form Console panel */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-full min-h-[480px]">
            
            {/* Conditional Rendering based on state selection */}
            {!selectedVisit ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50/20 rounded-2xl">
                <div className="h-16 w-16 bg-violet-50 text-violet-600 border border-violet-100/50 rounded-2xl flex items-center justify-center mb-4 shadow-sm">
                  <Activity size={32} className="opacity-80" />
                </div>
                <h3 className="text-md font-extrabold text-slate-800">Triage Terminal Waiting</h3>
                <p className="text-xs font-bold text-slate-400 mt-1 max-w-sm leading-relaxed">
                  Please select an active patient from the triage waiting list on the left to begin assessment logs and vitals telemetry insertion.
                </p>

                {queue.length > 0 && (
                  <div className="mt-4 animate-bounce">
                    <span className="bg-violet-100 text-violet-800 text-[10px] font-black uppercase px-3 py-1.5 rounded-full border border-violet-200 shadow-sm">
                      👈 Click Patient from Waiting Queue
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmitVitals} className="flex flex-col h-full">
                
                {/* Active Patient Hero Card Banner */}
                <div className="p-6 border-b border-slate-200 bg-slate-50/50 rounded-t-2xl flex flex-wrap gap-4 items-center justify-between">
                  <div className="flex items-center gap-3 text-left">
                    <div className="h-12 w-12 rounded-xl bg-violet-600 text-white font-bold text-center flex flex-col justify-center items-center font-sans tracking-tighter uppercase shrink-0">
                      <span className="text-[10px] leading-none opacity-85">PAT</span>
                      <span className="text-base font-black leading-none">VT</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-black text-slate-900 uppercase">{selectedVisit.patient?.full_name}</h3>
                        <span className="font-mono text-[9px] bg-white border border-slate-200 rounded px-1.5 py-0.5 font-bold text-slate-500">
                          {selectedVisit.patient?.mrn}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] font-bold text-slate-450 mt-1">
                        <span>Age: <strong className="text-slate-800">{selectedVisit.patient?.age || "N/A"} yrs</strong></span>
                        <span>•</span>
                        <span>Gender: <strong className="text-slate-800 capitalize">{selectedVisit.patient?.gender || "N/A"}</strong></span>
                        {selectedVisit.patient?.phone && (
                          <>
                            <span>•</span>
                            <span>Phone: <strong className="text-slate-800">{selectedVisit.patient.phone}</strong></span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end text-right">
                    <span className="text-[10px] text-slate-400 font-bold uppercase pl-1">Consulting Physician</span>
                    <span className="text-xs font-black text-violet-700 mt-0.5">Dr. {selectedVisit.doctor?.full_name || "Assigned Consultant"}</span>
                  </div>
                </div>

                {/* Patient Vitals Inputs fields */}
                <div id="vitals-inputs-container" className="p-6 flex-1 space-y-5">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-sans">📝</span>
                      <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest leading-relaxed font-sans">
                        Clinical Metric Registration
                      </h3>
                    </div>

                    {/* Pre-fill or print coupon button */}
                    <button
                      type="button"
                      onClick={() => setShowPrintModal(true)}
                      className="px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-200 hover:bg-blue-50/50 bg-white rounded-lg flex items-center gap-1.5 cursor-pointer select-none active:scale-95 transition"
                    >
                      <Printer size={13} />
                      <span>Print Receipt Slide</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    
                    {/* Blood Pressure Input block */}
                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-sans">
                        Blood Pressure (BP) <span className="text-rose-500">*</span>
                      </label>
                      <div className="flex gap-3 items-center">
                        <div className="relative flex-1">
                          <input
                            type="number"
                            required
                            value={systolicBp}
                            onChange={(e) => setSystolicBp(e.target.value)}
                            placeholder="Systolic (e.g. 120)"
                            className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl pl-4 pr-12 py-3 outline-none focus:ring-2 focus:ring-violet-500/10 focus:border-violet-500 transition-all font-mono text-sm font-bold text-slate-900"
                          />
                          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-sans font-bold text-slate-400 text-[10px]">mmHg</span>
                        </div>
                        <span className="text-slate-400 font-bold text-base">/</span>
                        <div className="relative flex-1">
                          <input
                            type="number"
                            required
                            value={diastolicBp}
                            onChange={(e) => setDiastolicBp(e.target.value)}
                            placeholder="Diastolic (e.g. 80)"
                            className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl pl-4 pr-12 py-3 outline-none focus:ring-2 focus:ring-violet-500/10 focus:border-violet-500 transition-all font-mono text-sm font-bold text-slate-900"
                          />
                          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-sans font-bold text-slate-400 text-[10px]">mmHg</span>
                        </div>
                      </div>
                      <p className="text-[9px] text-slate-400 font-semibold pl-1">Systolic and Diastolic measurements. Normal clinical reference: ~120/80 mmHg</p>
                    </div>

                    {/* Weight KG input */}
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-sans">
                        Body Weight (Weight) <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.1"
                          required
                          value={weightKg}
                          onChange={(e) => setWeightKg(e.target.value)}
                          placeholder="e.g. 70.5"
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-violet-500/10 focus:border-violet-500 transition-all font-mono text-sm font-bold text-slate-900"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-sans font-bold text-slate-400 text-xs">kg</span>
                      </div>
                      <p className="text-[9px] text-slate-400 font-semibold pl-1">Standard weighing scales. E.g. 70.2 kg</p>
                    </div>

                    {/* Pulse rate input */}
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-sans">
                        Heart / Pulse Rate <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="1"
                          required
                          value={heartRate}
                          onChange={(e) => setHeartRate(e.target.value)}
                          placeholder="e.g. 75"
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-violet-500/10 focus:border-violet-500 transition-all font-mono text-sm font-bold text-slate-900"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-sans font-bold text-slate-400 text-xs text-slate-500">BPM</span>
                      </div>
                      <p className="text-[9px] text-slate-400 font-semibold pl-1">Beats Per Minute (BPM). Normal scope: 60 - 100 BPM</p>
                    </div>

                    {/* Temp input */}
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-sans">
                        Body Temperature <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.1"
                          required
                          value={temperature}
                          onChange={(e) => setTemperature(e.target.value)}
                          placeholder="e.g. 37.0"
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-violet-500/10 focus:border-violet-500 transition-all font-mono text-sm font-bold text-slate-900"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-sans font-bold text-slate-400 text-xs text-slate-500">°C</span>
                      </div>
                      <p className="text-[9px] text-slate-400 font-semibold pl-1">Oral/Axillary. Normal average: 36.5°C to 37.2°C</p>
                    </div>

                    {/* Respiratory Rate input */}
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-sans">
                        Respiratory Rate
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={respiratoryRate}
                          onChange={(e) => setRespiratoryRate(e.target.value)}
                          placeholder="e.g. 16"
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-violet-500/10 focus:border-violet-500 transition-all font-mono text-sm font-bold text-slate-900"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-sans font-bold text-slate-400 text-xs text-slate-500">breaths/min</span>
                      </div>
                      <p className="text-[9px] text-slate-400 font-semibold pl-1">Exhalations counted per minute. Normal scope: 12 - 20 breaths/min</p>
                    </div>

                    {/* Oxygen Saturation SpO2 input */}
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-sans">
                        Oxygen Saturation / SpO2
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={spo2}
                          onChange={(e) => setSpo2(e.target.value)}
                          placeholder="e.g. 98"
                          min="0"
                          max="100"
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-violet-500/10 focus:border-violet-500 transition-all font-mono text-sm font-bold text-slate-900"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-sans font-bold text-slate-400 text-xs text-slate-500">%</span>
                      </div>
                      <p className="text-[9px] text-slate-400 font-semibold pl-1">Pulse Ox percent measurement. Normal target range: 95% - 100%</p>
                    </div>

                    {/* Height Column - (OPTIONAL) */}
                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center justify-between font-sans">
                        <span>Patient Height</span>
                        <span className="text-slate-450 text-[9px] font-semibold tracking-normal normal-case italic">Optional</span>
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.5"
                          value={heightCm}
                          onChange={(e) => setHeightCm(e.target.value)}
                          placeholder="e.g. 175 (Optional)"
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-violet-500/10 focus:border-violet-500 transition-all font-mono text-sm font-bold text-slate-900"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-sans font-bold text-slate-400 text-xs text-slate-500">cm</span>
                      </div>
                      <p className="text-[9px] text-slate-400 font-semibold pl-1">Measured height in centimeters. Leave blank if not required.</p>
                    </div>
                  </div>

                  {/* BMI Visual Indicator card */}
                  {weightKg && heightCm && (
                    <div className="p-4 bg-slate-50 border border-slate-150 rounded-xl flex items-center justify-between text-xs font-bold font-sans">
                      <div className="space-y-1">
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Estimated BMI Analytics</span>
                        <span className="text-slate-800">
                          BMI Value:{" "}
                          <strong className="text-teal-600 font-mono text-base">
                            {(parseFloat(weightKg) / Math.pow(parseFloat(heightCm) / 100, 2)).toFixed(1)}
                          </strong>
                        </span>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 text-[9px] font-black uppercase tracking-wider">
                        Auto Computed
                      </span>
                    </div>
                  )}

                  {/* Nurse Input Integration (Bypassing Doctor's Domain) */}
                  <div className="space-y-4 pt-4 border-t border-slate-100">
                    
                    {/* Reason for Visit / Nurse Notes */}
                    <div ref={comboboxRef} className="space-y-1.5 flex flex-col items-stretch relative">
                      <label className="block text-[10px] font-black text-slate-600 uppercase tracking-wider font-sans text-left">
                        Reason for Visit / Nurse Intake Notes <span className="text-rose-500">*</span>
                      </label>

                      {/* Hidden validator input to leverage native HTML5 constraint validation */}
                      <input
                        type="text"
                        required
                        value={reasonForVisit}
                        onChange={() => {}}
                        className="opacity-0 h-0 w-0 absolute pointer-events-none"
                      />

                      {/* Interactive Combobox Input container */}
                      <div 
                        className="min-h-12 w-full bg-[#f8fafc] border border-slate-200 rounded-xl p-2 outline-none focus-within:ring-2 focus-within:ring-violet-500/10 focus-within:border-violet-500 transition-all flex flex-wrap gap-1.5 items-center cursor-text"
                        onClick={() => setComplaintDropdownOpen(true)}
                      >
                        {selectedReasons.map((tag, idx) => (
                          <span 
                            key={idx} 
                            className="inline-flex items-center gap-1.5 bg-violet-50 text-violet-800 border border-violet-100 rounded-lg px-2.5 py-1 text-xs font-bold animate-in duration-100 scale-in"
                          >
                            <span>{tag}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedReasons(selectedReasons.filter((_, i) => i !== idx));
                              }}
                              className="text-violet-400 hover:text-violet-600 font-extrabold focus:outline-none text-[11px] px-0.5 cursor-pointer flex items-center justify-center leading-none"
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                        <input
                          type="text"
                          value={complaintSearchQuery}
                          onChange={(e) => {
                            setComplaintSearchQuery(e.target.value);
                            setComplaintDropdownOpen(true);
                          }}
                          onFocus={() => setComplaintDropdownOpen(true)}
                          placeholder={selectedReasons.length === 0 ? "Select patient complaints or type custom..." : "Add complaint..."}
                          className="flex-1 min-w-[150px] bg-transparent border-none outline-none text-xs font-bold text-slate-800 py-1.5 px-2 font-sans placeholder:text-slate-400"
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && complaintSearchQuery.trim() !== "") {
                              e.preventDefault();
                              const trimmed = complaintSearchQuery.trim();
                              if (!selectedReasons.includes(trimmed)) {
                                setSelectedReasons([...selectedReasons, trimmed]);
                              }
                              setComplaintSearchQuery("");
                            }
                          }}
                        />
                      </div>

                      {/* Predefined / Custom suggest list dropdown */}
                      {complaintDropdownOpen && (
                        <div className="absolute z-40 left-0 right-0 top-full mt-1 max-h-56 overflow-y-auto bg-white border border-slate-250 rounded-xl shadow-xl divide-y divide-slate-50 animate-in slide-in-from-top-1 duration-100 flex flex-col items-stretch">
                          
                          {/* Matching options */}
                          {PREDEFINED_COMPLAINTS.filter(item => {
                            const query = complaintSearchQuery.trim().toLowerCase();
                            const matches = item.toLowerCase().includes(query);
                            const chosen = selectedReasons.includes(item);
                            return matches && !chosen;
                          }).map((item, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setSelectedReasons([...selectedReasons, item]);
                                setComplaintSearchQuery("");
                              }}
                              className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-violet-700 transition cursor-pointer flex justify-between items-center text-left"
                            >
                              <span>{item}</span>
                              <span className="text-[10px] text-slate-400 font-sans">+ Select</span>
                            </button>
                          ))}

                          {/* Render custom option if query not blank and query doesn't match predefined exactly */}
                          {complaintSearchQuery.trim() !== "" && 
                           !PREDEFINED_COMPLAINTS.some(item => item.toLowerCase() === complaintSearchQuery.trim().toLowerCase()) && 
                           !selectedReasons.some(r => r.toLowerCase() === complaintSearchQuery.trim().toLowerCase()) && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedReasons([...selectedReasons, complaintSearchQuery.trim()]);
                                setComplaintSearchQuery("");
                              }}
                              className="w-full text-left px-4 py-2.5 text-xs font-bold text-violet-700 bg-violet-50/50 hover:bg-violet-50 transition cursor-pointer flex items-center justify-between text-left"
                            >
                              <span>Add custom complaint: "{complaintSearchQuery.trim()}"</span>
                              <span className="text-[10px] bg-violet-100 text-violet-850 font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider">ENTER</span>
                            </button>
                          )}

                          {/* Empty state when no matches */}
                          {PREDEFINED_COMPLAINTS.filter(item => {
                            const query = complaintSearchQuery.trim().toLowerCase();
                            const matches = item.toLowerCase().includes(query);
                            const chosen = selectedReasons.includes(item);
                            return matches && !chosen;
                          }).length === 0 && 
                          (complaintSearchQuery.trim() === "" || PREDEFINED_COMPLAINTS.some(item => item.toLowerCase() === complaintSearchQuery.trim().toLowerCase())) && (
                            <div className="p-3 text-center text-[10px] text-slate-400 font-medium">
                              {selectedReasons.length === PREDEFINED_COMPLAINTS.length ? "All predefined complaints selected!" : "Type a custom complaint and press Enter"}
                            </div>
                          )}
                        </div>
                      )}

                      <p className="text-[9px] text-slate-400 font-semibold pl-1 text-left">Select symptoms or type new/custom ones. Preserves patient complaints inside the dashboard.</p>
                    </div>

                    {/* Known Allergies text input */}
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-black text-slate-600 uppercase tracking-wider font-sans text-left">
                        Known Allergies
                      </label>
                      <input
                        type="text"
                        value={knownAllergies}
                        onChange={(e) => setKnownAllergies(e.target.value)}
                        placeholder="e.g. Penicillin, Peanuts (NKDA - No Known Drug Allergies)"
                        className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-violet-500/10 focus:border-violet-500 transition-all font-sans text-xs font-bold text-slate-800 text-left"
                      />
                      <p className="text-[9px] text-slate-400 font-semibold pl-1 text-left">Defaults to 'NKDA - No Known Drug Allergies'. Please update if specific reactions are stated.</p>
                    </div>

                  </div>

                </div>

                {/* Action button bar */}
                <div className="p-6 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setSelectedVisit(null)}
                    className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-all font-sans cursor-pointer"
                  >
                    Cancel Assessment
                  </button>

                  <div className="flex items-center gap-2">
                    {/* Secondary print button triggers printer template popup */}
                    <button
                      type="button"
                      onClick={() => setShowPrintModal(true)}
                      className="px-4 py-3 border border-slate-200 hover:bg-slate-100 text-slate-600 font-bold text-xs rounded-xl transition flex items-center gap-1.5 select-none active:scale-95 cursor-pointer font-sans"
                    >
                      <Printer size={14} />
                      <span>Print Slip</span>
                    </button>

                    {/* Primary button block */}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs py-3.5 px-6 rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer flex items-center gap-1.5 select-none font-sans"
                    >
                      {submitting ? (
                        <>
                          <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          <span>Saving & Forwarding...</span>
                        </>
                      ) : (
                        <>
                          <span>🟢 Save Vitals & Forward to Doctor</span>
                          <ChevronRight size={14} />
                        </>
                      )}
                    </button>
                  </div>
                </div>

              </form>
            )}
          </div>
        </section>

      </main>

      {/* Footer copyright */}
      <footer className="no-print bg-white border-t border-slate-200 py-3.5 px-6 text-center text-[10px] font-bold text-slate-400 uppercase select-none">
        <span>{facilityName} • {triageRoom} Triaging Terminal • Secured with SSL/WSS Real-time Hooks</span>
      </footer>
    </div>
    </div>
    </div>
  );
}
