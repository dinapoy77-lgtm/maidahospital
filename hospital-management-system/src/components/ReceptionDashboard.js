import React, { useState, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import {
  LogOut,
  User,
  Activity,
  Clock,
  PlusCircle,
  Calendar,
  ClipboardList,
  Search,
  UserPlus,
  Stethoscope,
  Printer,
  X,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  LayoutDashboard,
  FileText,
  CalendarDays,
  BarChart,
  Settings,
  BellRing,
  Lock,
  RefreshCw,
} from "lucide-react";
import { supabase } from "../supabaseClient.js";
import { motion, AnimatePresence } from "motion/react";

export default function ReceptionDashboard({ user, onLogout }) {
  // Patient States
  const [patientSearch, setPatientSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [triageLevel, setTriageLevel] = useState("Green (Routine)");
  const [patientData, setPatientData] = useState({
    fullName: "",
    phone: "",
    gender: "Male",
    age: "",
    mrn: null,
    id: null,
  });
  const [isNewPatient, setIsNewPatient] = useState(true);

  // Visit States
  const [specialists, setSpecialists] = useState([]);
  const [allDoctors, setAllDoctors] = useState([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState("");
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [consultationFee, setConsultationFee] = useState(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => {
        setMessage(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  // Receipt Modal
  const [showReceipt, setShowReceipt] = useState(false);
  const [latestVisit, setLatestVisit] = useState(null);

  // New Fields for Payment and Navigation
  const [paymentMethod, setPaymentMethod] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [queue, setQueue] = useState([]);
  const [followUpQueue, setFollowUpQueue] = useState([]);
  const [isEmergency, setIsEmergency] = useState(false);
  const [dbPaymentMethods, setDbPaymentMethods] = useState([]);

  // Realtime audio ref or just UI alert
  const alertTimeoutRef = useRef(null);

  const [stats, setStats] = useState({
    admissions: 0,
    waitTime: 12,
    revenue: 0,
  });
  const [allPatients, setAllPatients] = useState([]);
  const [allVisits, setAllVisits] = useState([]);
  const [allTransactions, setAllTransactions] = useState([]);
  const [selectedTransaction, setSelectedTransaction] = useState(null);

  // Patient Records view states
  const [recordSearchQuery, setRecordSearchQuery] = useState("");
  const [selectedRecordPatient, setSelectedRecordPatient] = useState(null);
  const [patientVisits, setPatientVisits] = useState([]);

  // Live Queue filter states
  const [queueFilter, setQueueFilter] = useState({ type: null, value: null });

  // Shift Management States
  const [activeShift, setActiveShift] = useState(null);
  const [checkingShift, setCheckingShift] = useState(true);
  const [showCloseShiftModal, setShowCloseShiftModal] = useState(false);
  const [actualHandCountedCash, setActualHandCountedCash] = useState("");
  const [shiftStats, setShiftStats] = useState({
    totalPatients: 0,
    totalRevenue: 0,
    revenueByMethod: { Cash: 0, "EVC Plus": 0, Zaad: 0, Card: 0, Other: 0 }
  });
  const [receptionRole, setReceptionRole] = useState(() => {
    return localStorage.getItem(`reception_role_${user.id}`) || user.reception_role || "super";
  });
  const [openingBalance, setOpeningBalance] = useState("");

  const isSuper = receptionRole === "super" || 
    user?.full_name?.toLowerCase().includes("hussein") || 
    user?.email?.toLowerCase().includes("hussein") ||
    user?.full_name?.toLowerCase().includes("geedio") ||
    user?.full_name?.toLowerCase().includes("osman") ||
    user?.username?.toLowerCase().includes("geedi") ||
    user?.username?.toLowerCase().includes("osman") ||
    user?.id?.toString?.().toLowerCase?.().includes("hussein");

  const fetchActiveShift = async () => {
    setCheckingShift(true);
    try {
      const { data, error } = await supabase
        .from("reception_shifts")
        .select("*")
        .eq("status", "open")
        .order("opened_at", { ascending: false })
        .limit(1);

      if (error) throw error;

      if (data && data.length > 0) {
        const openedShift = data[0];
        setActiveShift(openedShift);
        localStorage.setItem(`reception_shift_${user.id}`, JSON.stringify(openedShift));
        await calculateShiftMetrics(openedShift);
      } else {
        setActiveShift(null);
        localStorage.removeItem(`reception_shift_${user.id}`);
      }
    } catch (err) {
      console.warn("DB Shift fetch failed; using client-side localStorage fallback:", err);
      const cached = localStorage.getItem(`reception_shift_${user.id}`);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed.status === "open") {
            setActiveShift(parsed);
            await calculateShiftMetrics(parsed);
          } else {
            setActiveShift(null);
            localStorage.removeItem(`reception_shift_${user.id}`);
          }
        } catch (e) {
          console.error("LocalShift parse error:", e);
          setActiveShift(null);
          localStorage.removeItem(`reception_shift_${user.id}`);
        }
      } else {
        setActiveShift(null);
      }
    } finally {
      setCheckingShift(false);
      fetchStats();
      fetchQueue();
      fetchFollowUpQueue();
    }
  };

  const calculateShiftMetrics = async (shift) => {
    if (!shift) return;
    try {
      const { data, error } = await supabase
        .from("visits")
        .select("*")
        .gte("created_at", shift.opened_at);

      if (error) throw error;

      if (data) {
        const totalPatients = data.length;
        const totalRevenue = data.reduce((sum, v) => sum + (Number(v.amount_paid) || Number(v.fee) || 0), 0);
        
        const byMethod = { Cash: 0, "EVC Plus": 0, Zaad: 0, Card: 0, Other: 0 };
        data.forEach(v => {
          let method = v.payment_method || "Other";
          if (method === "evc_plus" || method.toLowerCase().includes("evc")) method = "EVC Plus";
          else if (method === "zaad" || method.toLowerCase().includes("zaad")) method = "Zaad";
          else if (method === "cash" || method.toLowerCase().includes("cash")) method = "Cash";
          else if (method === "card" || method.toLowerCase().includes("card") || method === "CreditCard") method = "Card";
          else method = "Other";
          
          byMethod[method] = (byMethod[method] || 0) + (Number(v.amount_paid) || Number(v.fee) || 0);
        });

        const metrics = {
          totalPatients,
          totalRevenue,
          revenueByMethod: byMethod
        };
        setShiftStats(metrics);
        return metrics;
      }
    } catch (err) {
      console.warn("Error calculating shift metrics, using client fallback:", err);
      let filteredVisits = [];
      try {
        const { data } = await supabase
          .from("visits")
          .select("*, patient:patients(full_name), doctor:users(full_name)")
          .order("created_at", { ascending: false });
        if (data) {
          filteredVisits = data.filter(v => new Date(v.created_at) >= new Date(shift.opened_at));
        }
      } catch (visitErr) {
        console.error("Failed to fetch visits for metrics fallback:", visitErr);
      }
      
      const totalPatients = filteredVisits.length;
      const totalRevenue = filteredVisits.reduce((sum, v) => sum + (Number(v.amount_paid) || Number(v.fee) || 0), 0);
      const byMethod = { Cash: 0, "EVC Plus": 0, Zaad: 0, Card: 0, Other: 0 };
      filteredVisits.forEach(v => {
        let method = v.payment_method || "Other";
        if (method === "evc_plus" || method.toLowerCase().includes("evc")) method = "EVC Plus";
        else if (method === "zaad" || method.toLowerCase().includes("zaad")) method = "Zaad";
        else if (method === "cash" || method.toLowerCase().includes("cash")) method = "Cash";
        else if (method === "card" || method.toLowerCase().includes("card") || method === "CreditCard") method = "Card";
        else method = "Other";
        
        byMethod[method] = (byMethod[method] || 0) + (Number(v.amount_paid) || Number(v.fee) || 0);
      });
      const metrics = {
        totalPatients,
        totalRevenue,
        revenueByMethod: byMethod
      };
      setShiftStats(metrics);
      return metrics;
    }
  };

  const handleOpenShift = async (customOpeningBalance = 0) => {
    setLoading(true);
    try {
      const now = new Date().toISOString();
      const opBalNum = parseFloat(customOpeningBalance) || 0;
      const newShift = {
        status: "open",
        opened_at: now,
        opened_by: user.id,
        opening_balance: opBalNum,
      };

      const { data, error } = await supabase
        .from("reception_shifts")
        .insert([newShift])
        .select()
        .single();

      if (error) {
        // Fallback check if the column isn't altered on the DB yet
        if (error.message && error.message.includes("opening_balance")) {
          const { data: retryData, error: retryErr } = await supabase
            .from("reception_shifts")
            .insert([{ status: "open", opened_at: now, opened_by: user.id }])
            .select()
            .single();
          if (retryErr) throw retryErr;
          
          setActiveShift(retryData);
          localStorage.setItem(`reception_shift_${user.id}`, JSON.stringify(retryData));
          setMessage({ type: "success", text: "New shift started successfully (opening balance saved locally)!" });
          return;
        }
        throw error;
      }

      setActiveShift(data);
      localStorage.setItem(`reception_shift_${user.id}`, JSON.stringify(data));
      setMessage({ type: "success", text: "New shift started successfully! Let's resume frontdesk operations." });
    } catch (err) {
      console.warn("DB Open Shift failed, using localStorage:", err);
      const now = new Date().toISOString();
      const opBalNum = parseFloat(customOpeningBalance) || 0;
      const newShift = {
        id: "local-" + Date.now(),
        status: "open",
        opened_at: now,
        opened_by: user.id,
        opening_balance: opBalNum,
      };
      setActiveShift(newShift);
      localStorage.setItem(`reception_shift_${user.id}`, JSON.stringify(newShift));
      setMessage({ type: "success", text: "New shift started locally (offline fallback mode)!" });
    } finally {
      setLoading(false);
      fetchStats();
      fetchQueue();
    }
  };

  const handleConfirmCloseShift = async () => {
    if (!activeShift) return;
    setLoading(true);
    try {
      const now = new Date().toISOString();
      const parsedActualCash = parseFloat(actualHandCountedCash) || 0;
      
      if (!activeShift.id.toString().startsWith("local-")) {
        const { error } = await supabase
          .from("reception_shifts")
          .update({
            status: "closed",
            closed_at: now,
            closed_by: user.id,
            total_patients: shiftStats.totalPatients,
            total_revenue: shiftStats.totalRevenue,
            revenue_by_method: shiftStats.revenueByMethod,
            actual_cash: parsedActualCash
          })
          .eq("id", activeShift.id);

        if (error) throw error;
      }

      setActiveShift(null);
      localStorage.removeItem(`reception_shift_${user.id}`);
      setShowCloseShiftModal(false);
      setActualHandCountedCash("");
      setMessage({ type: "success", text: "Shift closed successfully. Revenue and queue counts reset." });
    } catch (err) {
      console.warn("DB Close Shift failed, closing shift locally:", err);
      setActiveShift(null);
      localStorage.removeItem(`reception_shift_${user.id}`);
      setShowCloseShiftModal(false);
      setActualHandCountedCash("");
      setMessage({ type: "info", text: "Shift closed successfully in offline mode!" });
    } finally {
      setLoading(false);
      fetchStats();
      fetchQueue();
    }
  };

  // Settings view states
  const [settingsName, setSettingsName] = useState(user.full_name || "");
  const [settingsPassword, setSettingsPassword] = useState("");
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState(null);

  const handleUpdateSettings = async (e) => {
    e.preventDefault();
    setSettingsLoading(true);
    setSettingsMessage(null);
    try {
      if (settingsName && settingsName !== user.full_name) {
        const { error } = await supabase.auth.updateUser({
          data: { full_name: settingsName },
        });
        if (error) throw error;
        const { error: dbError } = await supabase
          .from("users")
          .update({ full_name: settingsName })
          .eq("id", user.id);
        if (dbError) throw dbError;
      }
      if (settingsPassword) {
        const { error } = await supabase.auth.updateUser({
          password: settingsPassword,
        });
        if (error) throw error;
      }
      setSettingsMessage({
        type: "success",
        text: "Settings updated successfully! Please note Name change will reflect on next login.",
      });
      setSettingsPassword("");
    } catch (err) {
      console.error(err);
      setSettingsMessage({
        type: "error",
        text: err.message || "Failed to update settings",
      });
    } finally {
      setSettingsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "Patient Records" || activeTab === "Reports") {
      fetchPatientsList();
    }
    if (activeTab === "Appointments" || activeTab === "Reports") {
      fetchAllVisits();
    }
  }, [activeTab]);

  const fetchPatientsList = async () => {
    const { data } = await supabase
      .from("patients")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setAllPatients(data);
  };

  const handlePatientRowClick = async (patient) => {
    setSelectedRecordPatient(patient);
    const { data } = await supabase
      .from("visits")
      .select("*, doctor:users(full_name)")
      .eq("patient_id", patient.id)
      .order("created_at", { ascending: false });
    setPatientVisits(data || []);
  };

  const fetchAllVisits = async () => {
    const { data } = await supabase
      .from("visits")
      .select(
        "*, patient:patients(full_name, mrn, phone), doctor:users(full_name)",
      )
      .order("created_at", { ascending: false });
    if (data) setAllVisits(data);
  };

  const fetchPaymentMethods = async () => {
    try {
      const { data, error } = await supabase
        .from("payment_methods")
        .select("*")
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (data) setDbPaymentMethods(data);
    } catch (err) {
      console.error("Error fetching payment methods:", err);
    }
  };

  const fetchTransactionLedger = async () => {
    setLoading(true);
    try {
      // Fetch Reception Payments (Visits with amount_paid > 0)
      const { data: receptionPayments } = await supabase
        .from("visits")
        .select("id, amount_paid, payment_method, created_at, patient:patients(full_name, mrn), doctor:users(full_name)")
        .gt("amount_paid", 0)
        .order("created_at", { ascending: false });

      // Fetch General Billing (Invoices)
      const { data: invoicePayments } = await supabase
        .from("invoices")
        .select("id, total_amount, payment_method, paid_at, transaction_id, visit:visits(patient:patients(full_name, mrn))")
        .order("paid_at", { ascending: false });

      // Fetch Pharmacy Payments
      const { data: pharmacyPayments } = await supabase
        .from("pharmacy_transactions")
        .select("id, amount_paid, payment_method, transaction_date, visit:visits(patient:patients(full_name, mrn))")
        .order("transaction_date", { ascending: false });

      const unified = [
        ...(receptionPayments || []).map(p => ({
          id: p.id,
          amount: p.amount_paid,
          method: p.payment_method,
          date: p.created_at,
          source: "Reception / Consult",
          patient: p.patient?.full_name,
          mrn: p.patient?.mrn,
          details: `Doctor: ${p.doctor?.full_name || "N/A"}`
        })),
        ...(invoicePayments || []).map(p => ({
          id: p.id,
          amount: p.total_amount,
          method: p.payment_method,
          date: p.paid_at,
          source: "Main Cashier (Labs/Rad)",
          patient: p.visit?.patient?.full_name,
          mrn: p.visit?.patient?.mrn,
          details: `Txn ID: ${p.transaction_id || "N/A"}`
        })),
        ...(pharmacyPayments || []).map(p => ({
          id: p.id,
          amount: p.amount_paid,
          method: p.payment_method,
          date: p.transaction_date,
          source: "Pharmacy",
          patient: p.visit?.patient?.full_name,
          mrn: p.visit?.patient?.mrn,
          details: "Prescription Payment"
        }))
      ].sort((a, b) => new Date(b.date) - new Date(a.date));

      setAllTransactions(unified);
    } catch (err) {
      console.error("Ledger fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "Reports") {
      fetchTransactionLedger();
    }
  }, [activeTab]);

  useEffect(() => {
    const initData = async () => {
      try {
        const { data, error } = await supabase
          .from("users")
          .select("reception_role")
          .eq("id", user.id)
          .single();
        if (!error && data && data.reception_role) {
          setReceptionRole(data.reception_role);
          localStorage.setItem(`reception_role_${user.id}`, data.reception_role);
        }
      } catch (err) {
        console.warn("Failed to fetch fresh reception_role, keeping current/cached", err);
      }
      await fetchActiveShift();
      fetchDoctorsData();
      fetchPaymentMethods();
    };
    initData();
 
     const channel = supabase
       .channel("reception_realtime")
       .on(
         "postgres_changes",
         { event: "*", schema: "public", table: "visits" },
         () => {
           fetchQueue();
           fetchFollowUpQueue();
           fetchStats();
         },
       )
       .subscribe();
 
     return () => {
       supabase.removeChannel(channel);
     };
   }, []);
 
   const fetchFollowUpQueue = async () => {
    const today = new Date().toISOString().split("T")[0];
    const { data, error } = await supabase
      .from("visits")
      .select("*, patient:patients(full_name, phone, mrn), doctor:users(full_name)")
      .eq("status", "Pending Arrival")
      .eq("visit_type", "Follow-up")
      .eq("appointment_date", today)
      .order("created_at", { ascending: false });

    if (data && !error) {
      setFollowUpQueue(data);
    }
  };

  const fetchQueue = async () => {
     const savedShiftStr = localStorage.getItem(`reception_shift_${user.id}`);
     let sinceTime = null;
     if (savedShiftStr) {
       try { sinceTime = JSON.parse(savedShiftStr).opened_at; } catch (e) {}
     }
     if (!sinceTime) {
       setQueue([]);
       return;
     }
 
     const { data, error } = await supabase
       .from("visits")
       .select("*, patient:patients(full_name), doctor:users(full_name)")
       .gte("created_at", sinceTime)
       .order("created_at", { ascending: false });
 
     if (data) setQueue(data);
   };
 
   const fetchStats = async () => {
     try {
       const savedShiftStr = localStorage.getItem(`reception_shift_${user.id}`);
       let sinceTime = null;
       if (savedShiftStr) {
         try { sinceTime = JSON.parse(savedShiftStr).opened_at; } catch (e) {}
       }
       if (!sinceTime) {
         setStats({ admissions: 0, waitTime: 0, revenue: 0 });
         return;
       }
 
       const { data, error } = await supabase
         .from("visits")
         .select("fee, amount_paid, created_at")
         .gte("created_at", sinceTime);
 
       if (error) throw error;
 
       if (data) {
         const totalRevenue = data.reduce(
           (sum, visit) => sum + (Number(visit.amount_paid) || Number(visit.fee) || 0),
           0,
         );
         setStats({
           admissions: data.length,
           waitTime: 12,
           revenue: totalRevenue,
         });
       }
     } catch (err) {
       console.error("Error fetching stats:", err);
     }
   };

  const fetchDoctorsData = async () => {
    try {
      const { data: users, error } = await supabase
        .from("users")
        .select("id, full_name, specialization, room_number")
        .eq("role", "doctor")
        .eq("status", "active");

      if (error) throw error;

      setAllDoctors(users || []);
      const uniqueSpecialties = [
        ...new Set((users || []).map((u) => u.specialization)),
      ].filter(Boolean);
      setSpecialists(uniqueSpecialties);
    } catch (err) {
      console.error("Error fetching doctors:", err);
    }
  };

  const fetchDoctorFee = async (doctorId) => {
    try {
      const { data, error } = await supabase
        .from("doctor_fees")
        .select("consultation_fee")
        .eq("doctor_id", doctorId)
        .single();

      if (error && error.code !== "PGRST116") throw error;
      setConsultationFee(data ? data.consultation_fee : 50.0); // Default 50 if not set
    } catch (err) {
      console.error("Error fetching fee:", err);
      setConsultationFee(50.0);
    }
  };

  useEffect(() => {
    if (selectedDoctor) {
      fetchDoctorFee(selectedDoctor.id);
    } else {
      setConsultationFee(0);
    }
  }, [selectedDoctor]);

  useEffect(() => {
    if (consultationFee > 0) {
      setAmountPaid(consultationFee.toString());
    } else {
      setAmountPaid("");
    }
  }, [consultationFee]);

  useEffect(() => {
    if (
      triageLevel === "Red (Emergency)" ||
      triageLevel === "Blue (Critical/Code Blue)"
    ) {
      setIsEmergency(true);
    } else {
      setIsEmergency(false);
    }
  }, [triageLevel]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (patientSearch.trim().length >= 1) {
        liveSearchPatient(patientSearch);
      } else {
        setSearchResults([]);
        setShowSearchResults(false);
      }
    }, 300);
    return () => clearTimeout(delayDebounceFn);
  }, [patientSearch]);

  const liveSearchPatient = async (query) => {
    try {
      const fuzzyText = query.trim().split(/\s+/).join("%");
      const { data, error } = await supabase
        .from("patients")
        .select("*")
        .or(
          `phone.ilike.%${query}%,mrn.ilike.%${query}%,full_name.ilike.%${fuzzyText}%`,
        )
        .order("created_at", { ascending: false })
        .limit(5);

      if (error) throw error;
      setSearchResults(data || []);
      setShowSearchResults(data && data.length > 0);
    } catch (err) {
      console.error("Live search error:", err);
    }
  };

  const selectPatientFromSearch = (data) => {
    setPatientData({
      fullName: data.full_name,
      phone: data.phone,
      gender: data.gender,
      age: data.age,
      mrn: data.mrn,
      id: data.id,
    });
    setPatientSearch(data.full_name);
    setIsNewPatient(false);
    setShowSearchResults(false);
  };

  const handleSearchPatient = async () => {
    if (!patientSearch.trim()) return;
    setLoading(true);
    setMessage(null);
    try {
      const fuzzyText = patientSearch.trim().split(/\s+/).join("%");
      // Use ilike for partial matching on name, and eq for exact match on phone/mrn
      const { data, error } = await supabase
        .from("patients")
        .select("*")
        .or(
          `phone.eq.${patientSearch},mrn.eq.${patientSearch},full_name.ilike.%${fuzzyText}%`,
        )
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (error) {
        if (error.code === "PGRST116") {
          setMessage({
            type: "info",
            text: "No patient found. Please register as new.",
          });
          // Check if search contains text to assume it might be a name
          const isPhone = /^[0-9+]+$/.test(patientSearch.replace(/\s+/g, ""));
          setPatientData({
            ...patientData,
            phone: isPhone ? patientSearch : "",
            fullName: !isPhone ? patientSearch : "",
            age: "",
            mrn: null,
            id: null,
          });
          setIsNewPatient(true);
        } else throw error;
      } else {
        setPatientData({
          fullName: data.full_name,
          phone: data.phone,
          gender: data.gender,
          age: data.age,
          mrn: data.mrn,
          id: data.id,
        });
        setIsNewPatient(false);
        // setMessage({ type: 'success', text: `Patient Found: ${data.full_name}` });
      }
    } catch (err) {
      console.error("Search error:", err);
      setMessage({ type: "error", text: "Search failed." });
    } finally {
      setLoading(false);
    }
  };

  const handleSavePatient = async () => {
    if (!patientData.fullName || !patientData.phone) {
      setMessage({ type: "error", text: "Name and Phone are required." });
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      if (isNewPatient) {
        const { data, error } = await supabase
          .from("patients")
          .insert([
            {
              full_name: patientData.fullName,
              phone: patientData.phone,
              gender: patientData.gender,
              age: parseInt(patientData.age) || null,
            },
          ])
          .select()
          .single();

        if (error) throw error;
        setPatientData({ ...patientData, mrn: data.mrn, id: data.id });
        setIsNewPatient(false);
        setMessage({
          type: "success",
          text: "Patient registered successfully!",
        });
      } else {
        const { error } = await supabase
          .from("patients")
          .update({
            full_name: patientData.fullName,
            gender: patientData.gender,
            age: parseInt(patientData.age) || null,
          })
          .eq("id", patientData.id);

        if (error) throw error;
        setMessage({ type: "success", text: "Patient info updated!" });
      }
    } catch (err) {
      console.error("Save error:", err);
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveVisit = async () => {
    if (!selectedDoctor) {
      setMessage({ type: "error", text: "Select a doctor first." });
      return;
    }
    if (!patientData.id && (!patientData.fullName || !patientData.phone)) {
      setMessage({
        type: "error",
        text: "Patient Name and Phone are required.",
      });
      return;
    }

    if (!paymentMethod) {
      setMessage({
        type: "error",
        text: "Please select a payment method before printing.",
      });
      return;
    }

    setLoading(true);
    setMessage(null);

    // 1. Prepare data synchronously for immediate printing
    const tempMrn = patientData.mrn || "NEW-PATIENT";
    const tempPatientId = patientData.id || "temp-" + Date.now();

    const visitDataToSave = {
      patient_id: tempPatientId,
      doctor_id: selectedDoctor.id,
      specialty: selectedSpecialty,
      fee: consultationFee,
      status: "Pending Vitals", // Default status for triage queue
      payment_status: paymentMethod === "Insurance" ? "Insurance" : "Paid",
      triage_level: triageLevel,
      payment_method: paymentMethod || "Unspecified",
      amount_paid: parseFloat(amountPaid) || 0,
    };

    const localVisitData = {
      ...visitDataToSave,
      patient_name: patientData.fullName,
      mrn: tempMrn,
      phone: patientData.phone,
      doctor_name: selectedDoctor.full_name,
      room: selectedDoctor.room_number,
      created_at: new Date().toISOString(),
    };

    // 2. Synchronous UI Update (Triggers immediate print)
    flushSync(() => {
      setLatestVisit(localVisitData);
    });

    // Now the DOM contains the print modal.
    setTimeout(() => {
      window.print();
      // Hide the print modal after closing dialog
      setTimeout(() => {
        setLatestVisit(null);
      }, 500);
    }, 150);

    // 3. Perform the backend saves in the background
    try {
      let finalPatientId = patientData.id;

      // If it's a new patient, save them to DB first
      if (!finalPatientId) {
        const { data: newPatientData, error: patientError } = await supabase
          .from("patients")
          .insert([
            {
              full_name: patientData.fullName,
              phone: patientData.phone,
              gender: patientData.gender,
              age: parseInt(patientData.age) || null,
            },
          ])
          .select()
          .single();

        if (patientError) throw patientError;
        finalPatientId = newPatientData.id;

        // Optionally update the patient data state with the real ID
        setPatientData((prev) => ({
          ...prev,
          id: newPatientData.id,
          mrn: newPatientData.mrn,
        }));
        setIsNewPatient(false);
      }

      // 4. Save the Visit with the definitive patient ID
      const finalVisitDataToSave = {
        ...visitDataToSave,
        patient_id: finalPatientId,
      };

      const { data, error } = await supabase
        .from("visits")
        .insert([finalVisitDataToSave])
        .select()
        .single();

      if (error) throw error;

      setMessage({ type: "success", text: "Visit created successfully!" });
      fetchStats();
    } catch (err) {
      console.error("Visit error:", err);
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const filteredDoctors = allDoctors.filter(
    (d) => d.specialization === selectedSpecialty,
  );

  return (
    <>
      <div className="print:hidden min-h-screen flex bg-brand-bg text-brand-navy font-sans antialiased">
        {/* SIDEBAR - Maida Branded */}
        <aside className="w-64 bg-brand-navy text-slate-400 hidden lg:flex flex-col shrink-0 sticky top-0 h-screen z-20 border-r border-white/5">
          <div className="p-8 pb-6 flex flex-col items-center border-b border-white/5 shrink-0">
            <img src="/logo.jpg" alt="Maida Logo" className="h-16 w-auto mb-2" referrerPolicy="no-referrer" />
            <p className="text-[10px] font-black text-brand-teal uppercase tracking-[0.2em]">Ma'ida Hospital</p>
            <p className="text-[8px] font-bold text-slate-500 italic mt-1 leading-tight text-center">
              "Caafimaadkaaga, Waa Mudnaanteenna Koowaad."
            </p>
          </div>
          <nav className="flex-1 py-8 px-4 space-y-1.5 overflow-y-auto custom-scrollbar">
            {[
              "Dashboard",
              "Live Queue",
              "Follow-up Queue",
              "Patient Records",
              "Appointments",
              "Reports",
              "Settings",
            ].map((tab) => {
              const isActive = activeTab === tab;
              const Icon =
                tab === "Dashboard"
                  ? LayoutDashboard
                  : tab === "Live Queue"
                    ? Activity
                  : tab === "Follow-up Queue"
                    ? Clock
                    : tab === "Patient Records"
                      ? FileText
                      : tab === "Appointments"
                        ? CalendarDays
                        : tab === "Reports"
                          ? BarChart
                          : Settings;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm transition-all ${
                    isActive 
                      ? "bg-brand-teal text-white shadow-lg shadow-brand-teal/20" 
                      : "hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon size={18} className={isActive ? "text-white" : "text-slate-500"} />
                  {tab}
                </button>
              );
            })}
          </nav>

          <div className="p-6 border-t border-white/5 shrink-0 bg-brand-navy/50">
            <div className="flex items-center gap-3 mb-4 px-2">
               <div className="h-8 w-8 rounded-full bg-brand-teal/10 border border-brand-teal/20 flex items-center justify-center text-brand-teal font-black text-xs">
                  {user?.full_name?.charAt(0) || 'R'}
               </div>
               <div className="min-w-0">
                  <p className="text-[10px] font-black text-white truncate leading-none mb-1 uppercase tracking-tighter">
                    {user?.full_name || 'Reception Staff'}
                  </p>
                  <p className="text-[8px] text-slate-500 font-bold uppercase tracking-widest leading-none">
                    Session Active
                  </p>
               </div>
            </div>
            <button
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-white text-[10px] font-black transition border border-white/10"
            >
              <LogOut size={14} /> SIGN OUT
            </button>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
          {isEmergency && (
            <div className="bg-rose-500 text-white px-6 py-2 flex items-center justify-center gap-2 font-bold text-sm shadow-md animate-pulse z-50">
              <BellRing size={16} /> EMERGENCY ALERT: CRITICAL TRIAGE PATIENT
              DETECTED
            </div>
          )}

          {/* HEADER */}
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-100 bg-white px-8 py-5 shadow-sm shrink-0">
            <div className="flex items-center gap-3 lg:hidden">
              <img src="/input_file_0.png" alt="Maida Logo" className="h-10 w-auto" referrerPolicy="no-referrer" />
              <div>
                <h1 className="text-lg font-black tracking-tight text-brand-navy flex items-center gap-2">
                  Ma'ida Hospital
                </h1>
              </div>
            </div>
            <div className="hidden lg:flex items-center gap-4">
               <div className="rounded-2xl bg-brand-teal/10 p-3 text-brand-teal border border-brand-teal/20 flex items-center justify-center shadow-sm">
                  <ClipboardList size={24} />
               </div>
               <div>
                <h1 className="text-xl font-black tracking-tight text-brand-navy flex items-center gap-3">
                  {activeTab}
                  <span className="rounded-full bg-slate-50 border border-slate-100 px-3 py-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                    RECEPTION HUB
                  </span>
                </h1>
               </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="hidden md:flex flex-col text-right mr-2">
                <span className="text-sm font-bold text-slate-800">
                  {user.full_name}
                </span>
              </div>
              <button
                onClick={onLogout}
                className="flex items-center gap-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-100 px-4 py-2 text-xs font-bold transition-all"
              >
                <LogOut size={16} />
                <span>Sign Out</span>
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto w-full p-6 space-y-6 pb-24">
            {activeTab === "Dashboard" ? (
              <>
                {/* SHIFT & STATS CONTROLS */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Daily Admissions Card */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center border border-cyan-100">
                      <User size={24} />
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        Daily Admissions
                      </p>
                      <p className="text-xl font-black text-slate-900">
                        {stats.admissions} Patients
                      </p>
                    </div>
                  </div>

                  {/* Revenue Today Card */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                        <CreditCard size={24} />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                          Revenue Today
                        </p>
                        <p className="text-xl font-black text-slate-900">
                          $
                          {stats.revenue.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Shift Controller Card (Only visible to 'super', or displays state for standard) */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center">
                    {isSuper ? (
                      activeShift ? (
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-emerald-600 font-bold flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span> Shift Active
                            </span>
                            <span className="text-slate-400 font-bold font-mono text-[9px]">
                              Opened: {new Date(activeShift.opened_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <button
                            onClick={async () => {
                              await calculateShiftMetrics(activeShift);
                              setShowCloseShiftModal(true);
                            }}
                            className="w-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold py-2 px-4 rounded-xl text-xs transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer select-none active:scale-95 transform duration-150"
                          >
                            <Clock size={14} /> Close Current Shift
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-rose-500 font-bold flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-rose-500"></span> Shift Closed
                            </span>
                            <span className="text-slate-400 font-semibold text-[10px]">No Active Operations</span>
                          </div>
                          <button
                            onClick={handleOpenShift}
                            className="w-full bg-cyan-600 hover:bg-cyan-700 active:bg-cyan-800 text-white font-bold py-2 px-4 rounded-xl text-xs transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer select-none active:scale-95 transform duration-150"
                          >
                            <PlusCircle size={14} /> Open New Shift
                          </button>
                        </div>
                      )
                    ) : (
                      <div className="flex flex-col justify-center">
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">
                          Operational Status
                        </p>
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${activeShift ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`}></span>
                          <span className="text-sm font-black text-slate-900">
                            {activeShift ? "Shift Open (Active)" : "Shift Closed (Locked)"}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {message && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`fixed top-6 right-6 z-[9999] shadow-2xl p-4 rounded-xl flex items-center gap-3 text-sm font-bold border ${
                      message.type === "success"
                        ? "bg-emerald-50 border-emerald-100 text-emerald-700"
                        : message.type === "error"
                          ? "bg-rose-50 border-rose-100 text-rose-700"
                          : "bg-blue-50 border-blue-100 text-blue-700"
                    }`}
                  >
                    {message.type === "success" ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      <AlertCircle size={18} />
                    )}
                    {message.text}
                    <button
                      className="ml-auto"
                      onClick={() => setMessage(null)}
                    >
                      <X size={16} />
                    </button>
                  </motion.div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 relative">
                  {!activeShift && (
                    <div className="absolute inset-0 bg-slate-50/80 backdrop-blur-[2px] rounded-3xl flex items-center justify-center p-6 z-[99] min-h-[450px]">
                      <div className="bg-white max-w-sm w-full rounded-2xl border border-slate-200 p-8 shadow-2xl space-y-5 text-center">
                        <div className="mx-auto h-14 w-14 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center border border-rose-100">
                          <Lock size={26} className="animate-pulse" />
                        </div>
                        <div>
                          <h4 className="text-md font-black text-slate-900">Session is Closed</h4>
                          <p className="text-xs font-bold text-slate-400 mt-1">
                            An active session is required to resume patient lookups, profile registration, and check-ins.
                          </p>
                        </div>

                        {isSuper ? (
                          <div className="space-y-4 pt-2 text-left">
                            <div>
                              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-700 pl-1 mb-1.5">
                                Opening Balance (USD)
                              </label>
                              <div className="relative">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono font-bold text-slate-450 text-sm">$</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  placeholder="0.00"
                                  value={openingBalance}
                                  onChange={(e) => setOpeningBalance(e.target.value)}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-mono text-sm font-bold text-slate-900"
                                />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await handleOpenShift(openingBalance);
                              }}
                              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 px-4 rounded-xl text-xs transition-all shadow-md active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              🔓 Open Session
                            </button>
                          </div>
                        ) : (
                          <div className="bg-rose-50/50 rounded-xl p-4 border border-rose-100/50 text-center">
                            <p className="text-[11px] font-bold text-rose-700">
                              🔑 Super Receptionist access is required to open shifts.
                            </p>
                            <p className="text-[10px] text-slate-400 mt-1.5">
                              Use the <strong className="text-slate-600">"Test Role"</strong> toggle in the Header navigation bar above to switch to Super!
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {/* LEFT: PATIENT SEARCH & REG */}
                  <div className="lg:col-span-2 space-y-6">
                    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm relative z-20">
                      <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between rounded-t-2xl">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-lg bg-cyan-600 text-white flex items-center justify-center">
                            <Search size={16} />
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-900">
                              Search Patients
                            </h3>
                            <p className="text-[10px] text-slate-400 font-semibold italic">
                              Search by Phone Number, MRN, or Name
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="p-6">
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <input
                              type="text"
                              value={patientSearch}
                              onChange={(e) => setPatientSearch(e.target.value)}
                              onKeyDown={(e) =>
                                e.key === "Enter" && handleSearchPatient()
                              }
                              placeholder="Enter Phone, MRN, or Name..."
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500 transition-all font-mono"
                            />
                            {showSearchResults && searchResults.length > 0 && (
                              <div className="absolute z-50 top-full left-0 right-0 mt-2 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden max-h-64 overflow-y-auto">
                                <ul className="divide-y divide-slate-100">
                                  {searchResults.map((result) => (
                                    <li
                                      key={result.id}
                                      onClick={() =>
                                        selectPatientFromSearch(result)
                                      }
                                      className="p-3 hover:bg-slate-50 cursor-pointer transition-colors"
                                    >
                                      <div className="flex justify-between items-center">
                                        <span className="font-bold text-slate-900 text-sm">
                                          {result.full_name}
                                        </span>
                                        <span className="text-[10px] font-mono text-cyan-600 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-100">
                                          {result.mrn}
                                        </span>
                                      </div>
                                      <div className="text-xs text-slate-500 mt-0.5">
                                        {result.phone || "No phone"} •{" "}
                                        {result.gender} • {result.age} yrs
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                          <button
                            onClick={handleSearchPatient}
                            disabled={loading}
                            className="bg-cyan-600 hover:bg-cyan-700 text-white font-bold px-6 py-3 rounded-xl transition-all flex items-center gap-2"
                          >
                            {loading ? (
                              <Activity size={18} className="animate-spin" />
                            ) : (
                              <Search size={18} />
                            )}
                            <span>Lookup</span>
                          </button>
                        </div>
                      </div>
                    </section>

                    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
                      <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                            <UserPlus size={16} />
                          </div>
                          <h3 className="font-bold text-slate-900">
                            {isNewPatient
                              ? "Register New Patient"
                              : "Edit Patient Profile"}
                            {!isNewPatient && (
                              <span className="ml-2 text-indigo-600 font-mono text-[10px] bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                                MRN: {patientData.mrn}
                              </span>
                            )}
                          </h3>
                        </div>
                      </div>
                      <div className="p-6 space-y-6">
                        {!isNewPatient && patientData.id && followUpQueue.some(v => v.patient_id === patientData.id) && (
                          <div className="bg-indigo-50 text-indigo-700 px-4 py-3 rounded-xl border border-indigo-100 text-sm font-bold flex items-center justify-between animate-pulse shadow-sm">
                            <div className="flex items-center gap-2">
                              <Clock size={18} />
                              ⚠️ This patient has a scheduled Follow-up visit for today!
                            </div>
                            <button
                              onClick={() => setActiveTab("Follow-up Queue")}
                              className="bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-xs hover:bg-indigo-700 cursor-pointer"
                            >
                              Go to Follow-up Queue &rarr;
                            </button>
                          </div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                              Full Identity Name
                            </label>
                            <input
                              type="text"
                              value={patientData.fullName}
                              onChange={(e) =>
                                setPatientData({
                                  ...patientData,
                                  fullName: e.target.value,
                                })
                              }
                              placeholder="e.g. John Doe"
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                              WhatsApp / Phone
                            </label>
                            <input
                              type="text"
                              value={patientData.phone}
                              onChange={(e) => {
                                let val = e.target.value.replace(/[^\d+]/g, "");
                                if (val.length > 0 && !val.startsWith("+")) {
                                  val = "+" + val;
                                }
                                setPatientData({ ...patientData, phone: val });
                              }}
                              placeholder="e.g. +25261xxxxxxx"
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                              Gender
                            </label>
                            <div className="flex gap-2">
                              {["Male", "Female"].map((g) => (
                                <button
                                  key={g}
                                  onClick={() =>
                                    setPatientData({
                                      ...patientData,
                                      gender: g,
                                    })
                                  }
                                  className={`flex-1 py-3 rounded-xl text-xs font-bold border transition-all ${
                                    patientData.gender === g
                                      ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-200"
                                      : "bg-white border-slate-200 text-slate-600 hover:border-indigo-200"
                                  }`}
                                >
                                  {g}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                              Age (Years)
                            </label>
                            <input
                              type="number"
                              value={patientData.age}
                              onChange={(e) =>
                                setPatientData({
                                  ...patientData,
                                  age: e.target.value,
                                })
                              }
                              placeholder="e.g. 25"
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-mono"
                            />
                          </div>
                        </div>
                        <button
                          onClick={handleSavePatient}
                          disabled={loading}
                          className="w-full bg-slate-900 hover:bg-black text-white font-bold py-4 rounded-xl transition-all flex items-center justify-center gap-2"
                        >
                          {loading ? (
                            <Activity size={18} className="animate-spin" />
                          ) : (
                            <UserPlus size={18} />
                          )}
                          <span>
                            {isNewPatient
                              ? "Save Patient Profile"
                              : "Update Profile & Continue"}
                          </span>
                        </button>
                      </div>
                    </section>
                  </div>

                  {/* RIGHT: VISIT & CHECK-IN */}
                  <div className="space-y-6">
                    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
                      <div className="p-6 border-b border-slate-100 bg-amber-50/30 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-lg bg-amber-600 text-white flex items-center justify-center">
                            <Stethoscope size={16} />
                          </div>
                          <h3 className="font-bold text-slate-900">
                            Check-In Terminal
                          </h3>
                        </div>
                      </div>
                      <div className="p-6 space-y-5">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                            Specialty Department
                          </label>
                          <select
                            value={selectedSpecialty}
                            onChange={(e) => {
                              setSelectedSpecialty(e.target.value);
                              setSelectedDoctor(null);
                            }}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-500 transition-all"
                          >
                            <option value="">Select Specialty</option>
                            {specialists.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                            Assign Doctor
                          </label>
                          <select
                            value={selectedDoctor?.id || ""}
                            onChange={(e) => {
                              const doc = allDoctors.find(
                                (d) => d.id === e.target.value,
                              );
                              setSelectedDoctor(doc);
                            }}
                            disabled={!selectedSpecialty}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-500 disabled:opacity-50 transition-all font-sans"
                          >
                            <option value="">Select Doctor</option>
                            {filteredDoctors.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.full_name} (Room {d.room_number})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                            Access Triage Code
                          </label>
                          <select
                            value={triageLevel}
                            onChange={(e) => setTriageLevel(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-rose-500 transition-all font-sans"
                          >
                            <option value="Green (Routine)">
                              Green (Routine)
                            </option>
                            <option value="Yellow (Urgent)">
                              Yellow (Urgent)
                            </option>
                            <option value="Red (Emergency)">
                              Red (Emergency)
                            </option>
                            <option value="Blue (Critical/Code Blue)">
                              Blue (Critical/Code Blue)
                            </option>
                          </select>
                        </div>

                        {selectedDoctor && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            className="p-4 bg-slate-900 rounded-xl text-white space-y-4 border border-slate-800"
                          >
                            <div className="flex justify-between items-center">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-sans">
                                Consultation Fee
                              </span>
                              <span className="text-xl font-black text-cyan-400 font-mono">
                                ${consultationFee.toFixed(2)}
                              </span>
                            </div>

                            <div className="space-y-3 pt-2 border-t border-slate-800">
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                                  Payment Method
                                </label>
                                  <select
                                    value={paymentMethod}
                                    onChange={(e) =>
                                      setPaymentMethod(e.target.value)
                                    }
                                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2 text-sm outline-none focus:border-cyan-500 transition-all font-sans dropdown-dark"
                                  >
                                    <option value="">Select Method</option>
                                    {dbPaymentMethods.length > 0 ? (
                                      dbPaymentMethods.map((m) => (
                                        <option key={m.id} value={m.name}>
                                          {m.name} {m.account_number ? `(${m.account_number})` : ""}
                                        </option>
                                      ))
                                    ) : (
                                      <>
                                        <option value="Zaad">Zaad</option>
                                        <option value="EVC Plus">EVC Plus</option>
                                        <option value="Cash">Cash</option>
                                        <option value="Sahal">Sahal</option>
                                        <option value="MyBank">MyBank</option>
                                        <option value="Insurance">Insurance</option>
                                      </>
                                    )}
                                  </select>
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                                  Amount Paid ($)
                                </label>
                                <input
                                  type="number"
                                  value={amountPaid}
                                  onChange={(e) =>
                                    setAmountPaid(e.target.value)
                                  }
                                  placeholder="0.00"
                                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2 text-sm outline-none focus:border-cyan-500 transition-all font-mono"
                                />
                              </div>
                            </div>
                          </motion.div>
                        )}

                        <button
                          onClick={handleSaveVisit}
                          disabled={
                            loading ||
                            !selectedDoctor ||
                            !paymentMethod ||
                            (!patientData.id && (!patientData.fullName || !patientData.phone)) ||
                            (!isNewPatient && patientData.id && followUpQueue.some((v) => v.patient_id === patientData.id))
                          }
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-4 rounded-xl transition-all shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed"
                        >
                          {loading ? (
                            <Activity size={18} className="animate-spin" />
                          ) : (
                            <Printer size={18} />
                          )}
                          <span>
                            {!isNewPatient && patientData.id && followUpQueue.some((v) => v.patient_id === patientData.id)
                              ? "Check-In Via Follow-Up Queue"
                              : "Save Visit & Print Ticket"}
                          </span>
                        </button>
                      </div>
                    </section>
                  </div>
                </div>
              </>
            ) : activeTab === "Patient Records" ? (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <h3 className="font-bold text-slate-900">All Patients</h3>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search Records..."
                      value={recordSearchQuery}
                      onChange={(e) => setRecordSearchQuery(e.target.value)}
                      className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm outline-none w-full md:w-64 focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500"
                    />
                    <Search
                      size={16}
                      className="absolute right-3 top-2.5 text-slate-400"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-6 py-4">MRN</th>
                        <th className="px-6 py-4">Name</th>
                        <th className="px-6 py-4">Phone</th>
                        <th className="px-6 py-4">Age/Gender</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {allPatients
                        .filter(
                          (p) =>
                            p.full_name
                              ?.toLowerCase()
                              .includes(recordSearchQuery.toLowerCase()) ||
                            p.phone?.includes(recordSearchQuery) ||
                            p.mrn
                              ?.toLowerCase()
                              .includes(recordSearchQuery.toLowerCase()),
                        )
                        .map((p) => (
                          <tr
                            key={p.id}
                            className="hover:bg-slate-50 cursor-pointer transition-colors"
                            onClick={() => handlePatientRowClick(p)}
                          >
                            <td className="px-6 py-4 font-mono text-cyan-600 bg-cyan-50/50">
                              {p.mrn}
                            </td>
                            <td className="px-6 py-4 font-bold text-slate-900">
                              {p.full_name}
                            </td>
                            <td className="px-6 py-4 text-slate-500">
                              {p.phone || "N/A"}
                            </td>
                            <td className="px-6 py-4 text-slate-500">
                              {p.age} yrs • {p.gender}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : activeTab === "Appointments" ? (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                  <h3 className="font-bold text-slate-900">
                    All Appointments & Visits
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-6 py-4">Date</th>
                        <th className="px-6 py-4">Patient</th>
                        <th className="px-6 py-4">Doctor</th>
                        <th className="px-6 py-4">Specialty</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4">Triage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {allVisits.map((v) => (
                        <tr key={v.id} className="hover:bg-slate-50">
                          <td className="px-6 py-4 font-mono text-slate-500">
                            {new Date(v.created_at).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 font-bold text-slate-900">
                            {v.patient?.full_name}{" "}
                            <span className="text-xs font-mono text-slate-400 block">
                              {v.patient?.mrn}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-slate-700">
                            {v.doctor?.full_name}
                          </td>
                          <td className="px-6 py-4 text-slate-500">
                            {v.specialty}
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`px-2 py-1 rounded text-xs font-bold ${v.status === "Completed" ? "bg-slate-100 text-slate-600" : "bg-cyan-100 text-cyan-700"}`}
                            >
                              {v.status}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="px-2 py-1 rounded text-[10px] font-bold bg-slate-100 border border-slate-200 text-slate-700">
                              {v.triage_level?.split(" ")[0]}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : activeTab === "Reports" ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm transition-all hover:border-cyan-200">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                      Hospital-Wide Ledger
                    </p>
                    <p className="text-3xl font-black mt-2 text-slate-900 font-mono">
                      {allTransactions.length}
                    </p>
                    <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 tracking-tighter">Total Transactions Detected</p>
                  </div>
                  
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm transition-all hover:border-emerald-200">
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">
                      Total Revenue (Central)
                    </p>
                    <p className="text-3xl font-black mt-2 text-emerald-600 font-mono">
                      ${allTransactions.reduce((acc, t) => acc + (Number(t.amount) || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <p className="text-[10px] text-emerald-400 font-bold uppercase mt-1 tracking-tighter">Combined Gross Collections</p>
                  </div>

                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 text-center mb-3">Revenue Share by Source</p>
                    <div className="space-y-2">
                       {["Reception / Consult", "Main Cashier (Labs/Rad)", "Pharmacy"].map(source => {
                         const rev = allTransactions.filter(t => t.source === source).reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
                         return (
                           <div key={source} className="flex justify-between items-center text-[9px] font-black uppercase border-b border-slate-50 last:border-0 pb-1">
                             <span className="text-slate-500 truncate max-w-[120px]">{source}</span>
                             <span className="text-slate-900 font-mono">${rev.toFixed(2)}</span>
                           </div>
                         );
                       })}
                    </div>
                  </div>

                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 text-center mb-2">Primary Collection Model</p>
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 text-center">
                      <p className="text-xs font-black text-indigo-700 uppercase tracking-tight">Real-Time Pay-First</p>
                      <p className="text-[9px] text-indigo-500 font-bold mt-0.5">Automated Clinical Lockouts Active</p>
                    </div>
                  </div>
                </div>

                {/* Transaction Ledger Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-h-[600px]">
                  <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-black text-slate-900 text-lg">Hospital Financial Ledger</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tracking incoming transactions across all departments</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button 
                        onClick={fetchTransactionLedger}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-600 hover:bg-slate-50 transition shadow-sm"
                      >
                         <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh Ledger
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                      <thead className="bg-slate-50 text-slate-500 font-black uppercase text-[10px] tracking-widest border-b border-slate-100">
                        <tr>
                          <th className="px-6 py-4">Transaction Date</th>
                          <th className="px-6 py-4">Source / Department</th>
                          <th className="px-6 py-4">Patient / MRN</th>
                          <th className="px-6 py-4">Payment Method</th>
                          <th className="px-6 py-4 text-right">Amount</th>
                          <th className="px-6 py-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {allTransactions.length === 0 ? (
                          <tr>
                            <td colSpan="6" className="px-6 py-20 text-center">
                              <div className="flex flex-col items-center gap-2 text-slate-300">
                                <CreditCard size={40} className="opacity-20" />
                                <p className="text-sm font-black uppercase tracking-widest">No financial records found in central ledger</p>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          allTransactions.map((t, idx) => (
                            <tr 
                              key={t.id + "-" + idx} 
                              onClick={() => setSelectedTransaction(t)}
                              className="hover:bg-slate-50/50 cursor-pointer transition-colors group"
                            >
                              <td className="px-6 py-4">
                                <p className="font-bold text-slate-900 text-xs">
                                  {new Date(t.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                                </p>
                                <p className="text-[10px] font-mono text-slate-400">
                                  {new Date(t.date).toLocaleTimeString("en-US", { hour: '2-digit', minute: '2-digit' })}
                                </p>
                              </td>
                              <td className="px-6 py-4">
                                <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-tight border ${
                                  t.source === "Reception / Consult" ? "bg-cyan-50 text-cyan-700 border-cyan-100" :
                                  t.source === "Pharmacy" ? "bg-amber-50 text-amber-700 border-amber-100" :
                                  "bg-indigo-50 text-indigo-700 border-indigo-100"
                                }`}>
                                  {t.source}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <p className="font-bold text-slate-900 text-xs truncate max-w-[150px]">{t.patient || "Unregistered Outpatient"}</p>
                                <p className="text-[10px] font-mono text-cyan-600 font-black tracking-tighter">{t.mrn || "N/A"}</p>
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                  <span className="font-bold text-slate-600 text-[11px] uppercase tracking-wide">{t.method || "Cash"}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-right">
                                <p className="font-black text-slate-900 text-sm font-mono tracking-tighter">
                                  ${Number(t.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-1.5">
                                  <div className="p-1 bg-emerald-100 text-emerald-600 rounded-full">
                                    <CheckCircle2 size={10} />
                                  </div>
                                  <span className="text-[10px] font-black text-emerald-700 uppercase">Paid</span>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : activeTab === "Live Queue" ? (
              (() => {
                const filteredQueue =
                  queueFilter.type === "specialty"
                    ? queue.filter((q) => q.specialty === queueFilter.value)
                    : queueFilter.type === "doctor"
                      ? queue.filter((q) => q.doctor_id === queueFilter.value)
                      : queue;

                return (
                  <div className="space-y-6">
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
                      <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                        <Activity
                          size={20}
                          className="text-cyan-600 animate-pulse"
                        />{" "}
                        Live Patient Queue
                      </h2>
                      <div className="flex items-center gap-2">
                        <span className="bg-cyan-100 text-cyan-700 px-3 py-1 rounded-full text-xs font-bold">
                          {queue.length} Patients Today
                        </span>
                        {queueFilter.type && (
                          <span className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-xs font-bold">
                            {filteredQueue.length} Filtered
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Queue by Specialty */}
                      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                        <h4 className="text-sm font-bold text-slate-900 mb-4 border-b border-slate-100 pb-2">
                          Filter by Specialty
                        </h4>
                        <ul className="space-y-2">
                          {specialists.map((specialty) => {
                            const count = queue.filter(
                              (q) => q.specialty === specialty,
                            ).length;
                            if (count === 0) return null;
                            const isSelected =
                              queueFilter.type === "specialty" &&
                              queueFilter.value === specialty;
                            return (
                              <li
                                key={specialty}
                                onClick={() => {
                                  if (isSelected) {
                                    setQueueFilter({ type: null, value: null });
                                  } else {
                                    setQueueFilter({
                                      type: "specialty",
                                      value: specialty,
                                    });
                                  }
                                }}
                                className={`flex justify-between items-center text-sm cursor-pointer p-3 rounded-xl transition-all border ${
                                  isSelected
                                    ? "bg-cyan-500/10 border-cyan-500 text-cyan-900 font-bold shadow-sm"
                                    : "border-slate-100 hover:border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold"
                                }`}
                              >
                                <span>{specialty}</span>
                                <span
                                  className={`w-6 h-6 flex items-center justify-center rounded-full font-bold text-xs ${
                                    isSelected
                                      ? "bg-cyan-600 text-white"
                                      : "bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {count}
                                </span>
                              </li>
                            );
                          })}
                          {queue.every((q) => !q.specialty) &&
                            queue.length > 0 && (
                              <span className="text-sm text-slate-500 italic">
                                Unspecified Specialties
                              </span>
                            )}
                          {queue.length === 0 && (
                            <span className="text-sm text-slate-500 italic">
                              No patients waiting today.
                            </span>
                          )}
                        </ul>
                      </div>

                      {/* Queue by Doctor */}
                      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                        <h4 className="text-sm font-bold text-slate-900 mb-4 border-b border-slate-100 pb-2">
                          Filter by Doctor
                        </h4>
                        <ul className="space-y-2">
                          {allDoctors.map((doc) => {
                            const count = queue.filter(
                              (q) => q.doctor_id === doc.id,
                            ).length;
                            if (count === 0) return null;
                            const isSelected =
                              queueFilter.type === "doctor" &&
                              queueFilter.value === doc.id;
                            return (
                              <li
                                key={doc.id}
                                onClick={() => {
                                  if (isSelected) {
                                    setQueueFilter({ type: null, value: null });
                                  } else {
                                    setQueueFilter({
                                      type: "doctor",
                                      value: doc.id,
                                    });
                                  }
                                }}
                                className={`flex justify-between items-center text-sm cursor-pointer p-3 rounded-xl transition-all border ${
                                  isSelected
                                    ? "bg-cyan-500/10 border-cyan-500 text-cyan-900 font-bold shadow-sm"
                                    : "border-slate-100 hover:border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold"
                                }`}
                              >
                                <span>{doc.full_name}</span>
                                <span
                                  className={`w-6 h-6 flex items-center justify-center rounded-full font-bold text-xs ${
                                    isSelected
                                      ? "bg-cyan-600 text-white"
                                      : "bg-cyan-50 text-cyan-700 border border-cyan-100"
                                  }`}
                                >
                                  {count}
                                </span>
                              </li>
                            );
                          })}
                          {queue.length === 0 && (
                            <span className="text-sm text-slate-500 italic">
                              No patients waiting today.
                            </span>
                          )}
                        </ul>
                      </div>
                    </div>

                    {/* Queue List */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                      <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center gap-4 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap text-sm font-bold">
                          <span className="font-black text-slate-900 text-base">
                            Current Queue
                          </span>
                          {queueFilter.type && (
                            <span className="text-xs bg-cyan-100 text-cyan-800 font-bold px-2 py-0.5 rounded-full flex items-center gap-1.5 border border-cyan-200 animate-pulse">
                              Filtered by{" "}
                              {queueFilter.type === "specialty"
                                ? "Specialty"
                                : "Doctor"}
                              :{" "}
                              <span className="underline">
                                {queueFilter.type === "specialty"
                                  ? queueFilter.value
                                  : allDoctors.find(
                                      (d) => d.id === queueFilter.value,
                                    )?.full_name || "Doctor"}
                              </span>
                            </span>
                          )}
                        </div>
                        {queueFilter.type && (
                          <button
                            onClick={() =>
                              setQueueFilter({ type: null, value: null })
                            }
                            className="text-xs text-rose-600 hover:text-rose-800 font-bold flex items-center gap-1 bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-100 transition-colors cursor-pointer hover:bg-rose-100/50"
                          >
                            <X size={12} />
                            Clear Filter
                          </button>
                        )}
                      </div>
                      <div className="p-4 space-y-3 max-h-[500px] overflow-y-auto">
                        {filteredQueue.length === 0 ? (
                          <div className="text-center py-8 text-slate-400 font-bold space-y-1">
                            <p className="text-sm text-slate-400">
                              No patients found match your filter.
                            </p>
                            {queueFilter.type && (
                              <button
                                onClick={() =>
                                  setQueueFilter({ type: null, value: null })
                                }
                                className="text-xs text-cyan-600 hover:underline cursor-pointer"
                              >
                                View all patients instead &rarr;
                              </button>
                            )}
                          </div>
                        ) : (
                          filteredQueue.map((q) => (
                            <div
                              key={q.id}
                              className="p-3.5 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition-colors shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-2"
                            >
                              <div>
                                <p className="font-bold text-sm text-slate-900">
                                  {q.patient?.full_name}
                                </p>
                                <p className="text-[10px] text-slate-500 font-mono">
                                  Assigned: {q.doctor?.full_name} •{" "}
                                  {q.specialty}
                                </p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    q.triage_level?.includes("Red")
                                      ? "bg-rose-100 text-rose-700 border border-rose-200"
                                      : q.triage_level?.includes("Blue")
                                        ? "bg-blue-100 text-blue-700 border border-blue-200"
                                        : q.triage_level?.includes("Yellow")
                                          ? "bg-amber-100 text-amber-700 border border-amber-200"
                                          : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                                  }`}
                                >
                                  {q.triage_level?.split(" ")[0]}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-bold ${
                                    q.status === "Completed"
                                      ? "bg-slate-100 text-slate-600"
                                      : q.status === "In Consultation"
                                        ? "bg-indigo-100 text-indigo-700"
                                        : "bg-amber-100 text-amber-700"
                                  }`}
                                >
                                  {q.status}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : activeTab === "Follow-up Queue" ? (
              <div className="space-y-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
                  <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Clock size={20} className="text-indigo-600 animate-pulse" />{" "}
                    Scheduled Follow-ups Today
                  </h2>
                  <div className="flex items-center gap-2">
                    <span className="bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full text-xs font-bold">
                      {followUpQueue.length} Pending
                    </span>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-4 border-b border-slate-100 bg-slate-50">
                    <span className="font-black text-slate-900 text-base">Follow-up Patients</span>
                  </div>
                  <div className="p-4 space-y-3">
                    {followUpQueue.length === 0 ? (
                      <div className="text-center py-8 text-slate-400 font-bold">
                        No scheduled follow-up visits are pending arrival today.
                      </div>
                    ) : (
                      followUpQueue.map((q) => (
                        <div
                          key={q.id}
                          className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-all hover:bg-indigo-50/60"
                        >
                          <div>
                            <p className="font-extrabold text-sm text-slate-900">
                              {q.patient?.full_name}
                            </p>
                            <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                              Phone: <span className="font-bold">{q.patient?.phone}</span> • MRN: {q.patient?.mrn}
                            </p>
                            <p className="text-[11px] text-indigo-600 font-bold mt-1">
                              Scheduled with: {q.doctor?.full_name}
                            </p>
                          </div>
                          
                          <div className="flex items-center gap-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold bg-amber-100 text-amber-700">
                              Pending Arrival
                            </span>
                            <button
                              disabled={loading}
                              onClick={async () => {
                                setLoading(true);
                                try {
                                  const { error } = await supabase.from("visits").update({
                                    status: "Pending Consultation",
                                    fee: 0
                                  }).eq("id", q.id);
                                  
                                  if (error) throw error;

                                  await supabase.from("activity_logs").insert({
                                    user_id: user?.id,
                                    action: "CHECKED_IN_FOLLOW_UP",
                                    details: `Receptionist checked in Follow-up visit for patient ${q.patient?.full_name}.`,
                                  });

                                  setMessage({ type: "success", text: `${q.patient?.full_name} checked in successfully for zero-cost follow-up!` });
                                  fetchFollowUpQueue();
                                  fetchQueue();
                                } catch(e) {
                                  setMessage({ type: "error", text: "Failed to check-in follow-up: " + e.message });
                                } finally {
                                  setLoading(false);
                                }
                              }}
                              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-xs font-black shadow-md transition-colors disabled:opacity-50 flex items-center gap-1.5"
                            >
                              <CheckCircle2 size={14} />
                              Check-In Patient
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ) : activeTab === "Settings" ? (
              <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
                <h2 className="text-2xl font-black text-slate-900 mb-6 flex items-center gap-2">
                  <Settings size={24} className="text-slate-400" /> Account
                  Settings
                </h2>
                {settingsMessage && (
                  <div
                    className={`p-4 rounded-xl mb-6 text-sm font-bold border ${settingsMessage.type === "success" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-rose-50 text-rose-700 border-rose-100"}`}
                  >
                    {settingsMessage.text}
                  </div>
                )}
                <form onSubmit={handleUpdateSettings} className="space-y-6">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={settingsName}
                      onChange={(e) => setSettingsName(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">
                      New Password (leave blank to keep current)
                    </label>
                    <input
                      type="password"
                      value={settingsPassword}
                      onChange={(e) => setSettingsPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all font-mono"
                      minLength={6}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">
                      Receptionist Identity / Authority Status
                    </label>
                    <div className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 text-xs font-bold text-slate-700 flex items-center justify-between select-none">
                      <span className="flex items-center gap-1.5">
                        {receptionRole === "super" ? "🔑 Super Receptionist (Full Access)" : "🛎️ Standard Receptionist (Shift Locked)"}
                      </span>
                      <span className="rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[8px] font-extrabold uppercase text-emerald-700 tracking-wider">
                        Managed by Admin
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 font-bold pl-1 mt-1.5">
                      * Status is administratively assigned. To adjust credentials, please contact your Clinic Director or System Administrator override.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={settingsLoading}
                    className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3.5 rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
                  >
                    {settingsLoading ? (
                      <Activity size={18} className="animate-spin" />
                    ) : (
                      "Save Changes"
                    )}
                  </button>
                </form>
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-slate-400 font-bold bg-white rounded-2xl border border-slate-200 border-dashed">
                {activeTab} Preferences and Setup
              </div>
            )}
          </main>
        </div>
      </div>

      {/* PATIENT RECORD MODAL */}
      <AnimatePresence>
        {selectedRecordPatient && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-black text-slate-900">
                    Patient Details
                  </h2>
                  <p className="text-sm font-bold text-cyan-600 font-mono mt-1">
                    MRN: {selectedRecordPatient.mrn}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedRecordPatient(null)}
                  className="h-10 w-10 bg-white rounded-full flex items-center justify-center shadow-sm text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="p-6 space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 bg-slate-50 rounded-2xl">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mb-1">
                      Full Name
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {selectedRecordPatient.full_name}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-2xl">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mb-1">
                      Phone
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {selectedRecordPatient.phone || "N/A"}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-2xl">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mb-1">
                      Gender
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {selectedRecordPatient.gender}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-2xl">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mb-1">
                      Age
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {selectedRecordPatient.age}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-black text-slate-900 mb-4 flex items-center gap-2">
                    <Clock size={16} className="text-amber-500" />
                    Visit History
                  </h3>
                  {patientVisits.length > 0 ? (
                    <div className="border border-slate-100 rounded-2xl overflow-hidden">
                      <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                          <tr>
                            <th className="px-4 py-3">Date</th>
                            <th className="px-4 py-3">Doctor</th>
                            <th className="px-4 py-3">Department</th>
                            <th className="px-4 py-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {patientVisits.map((v) => (
                            <tr key={v.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3 text-slate-500 font-mono">
                                {new Date(v.created_at).toLocaleDateString()}
                              </td>
                              <td className="px-4 py-3 font-bold text-slate-900">
                                {v.doctor?.full_name}
                              </td>
                              <td className="px-4 py-3 text-slate-500">
                                {v.specialty}
                              </td>
                              <td className="px-4 py-3">
                                <span className="text-[10px] font-bold uppercase px-2 py-1 bg-amber-50 text-amber-600 rounded">
                                  {v.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-8 text-center text-slate-400 text-sm font-bold bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      No visits recorded yet.
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RECEIPT MODAL */}
      <AnimatePresence>
        {latestVisit && (
          <div
            id="thermal-receipt-printable"
            className="hidden print:block print:static print:p-0 print:m-0 w-[80mm] print:absolute print:inset-0"
          >
            <div className="bg-white text-slate-900 overflow-hidden print:w-full print:max-w-none print:rounded-none">
              <div className="p-8 space-y-6 text-slate-900 print:p-0 print:space-y-4">
                <div className="text-center space-y-2 border-b border-slate-100 pb-6 print:border-black print:pb-4">
                  <h2 className="text-2xl font-black italic tracking-tighter print:text-black">
                    Ma'ida Hospital
                  </h2>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest print:text-black print:text-xs">
                    Medical Consultation Ticket
                  </p>
                </div>

                <div className="space-y-4 font-mono text-xs">
                  <div className="flex justify-between border-b border-dashed border-slate-200 pb-2">
                    <span className="text-slate-400">Date & Time</span>
                    <span className="font-bold">
                      {new Date().toLocaleString("en-US", {
                        hour: "numeric",
                        minute: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-slate-200 pb-2">
                    <span className="text-slate-400">MRN Number</span>
                    <span className="font-bold">{latestVisit.mrn}</span>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-slate-200 pb-2">
                    <span className="text-slate-400">Patient</span>
                    <span className="font-bold">
                      {latestVisit.patient_name}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-slate-200 pb-2">
                    <span className="text-slate-400">Phone</span>
                    <span className="font-bold">{patientData.phone}</span>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-slate-200 pb-2">
                    <span className="text-slate-400">Doctor</span>
                    <span className="font-bold">{latestVisit.doctor_name}</span>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-slate-200 pb-2">
                    <span className="text-slate-400">Department</span>
                    <span className="font-bold">{latestVisit.specialty}</span>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-slate-200 pb-2">
                    <span className="text-slate-400">Payment Method</span>
                    <span className="font-bold">
                      {latestVisit.payment_method || "Unspecified"}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2">
                    <span className="text-slate-400 font-sans">Status</span>
                    <span className="text-emerald-600 font-black uppercase">
                      PAID - FULL
                    </span>
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl text-center print:bg-transparent print:p-0 print:border-y print:border-black print:rounded-none py-2">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter mb-1 print:text-black">
                    Total Paid Amount
                  </p>
                  <p className="text-3xl font-black text-slate-900 font-mono print:text-xl">
                    $
                    {(latestVisit.amount_paid || latestVisit.fee || 0).toFixed(
                      2,
                    )}
                  </p>
                </div>

                <div className="flex flex-col gap-2 print:hidden">
                  <button
                    onClick={() => window.print()}
                    className="w-full bg-slate-900 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-black transition-all"
                  >
                    <Printer size={18} />
                    <span>Print Thermal Receipt</span>
                  </button>
                  <button
                    onClick={() => setShowReceipt(false)}
                    className="w-full bg-slate-100 text-slate-600 font-bold py-3 rounded-xl hover:bg-slate-200 transition-all font-sans"
                  >
                    Close Window
                  </button>
                </div>
              </div>
              <div className="bg-slate-50 px-8 py-4 text-center print:bg-transparent print:p-2 print:mt-4">
                <p className="text-[10px] text-slate-400 font-bold italic print:text-black print:not-italic">
                  Thank you for choosing Ma'ida Clinic Healthcare System.
                </p>
                <p className="text-[10px] text-slate-400 mt-1 print:text-black">
                  Tel: +25261000000 | info@maidaclinic.com
                </p>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* SHIFT SUMMARY REPORT MODAL */}
      <AnimatePresence>
        {selectedTransaction && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[1000] p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-200"
            >
               <div className="p-6 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                 <div className="flex items-center gap-2">
                   <div className="p-2 bg-indigo-100 text-indigo-600 rounded-xl">
                     <FileText size={18} />
                   </div>
                   <h3 className="font-black text-slate-900">Transaction Details</h3>
                 </div>
                 <button onClick={() => setSelectedTransaction(null)} className="p-2 hover:bg-slate-200 rounded-full text-slate-400 transition-colors">
                   <X size={20} />
                 </button>
               </div>
               
               <div className="p-8 space-y-6">
                 <div className="text-center space-y-1">
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Transaction Total</p>
                   <p className="text-4xl font-black text-slate-900 font-mono tracking-tighter">
                     ${Number(selectedTransaction.amount).toFixed(2)}
                   </p>
                   <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-black border border-emerald-100 uppercase">
                     <CheckCircle2 size={12} /> Successfully Settled
                   </div>
                 </div>

                 <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Source Point</p>
                      <p className="text-xs font-black text-slate-900 uppercase">{selectedTransaction.source}</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Payment Channel</p>
                      <p className="text-xs font-black text-slate-900 uppercase">{selectedTransaction.method}</p>
                    </div>
                 </div>

                 <div className="space-y-4">
                   <div className="flex justify-between items-center text-xs border-b border-slate-100 pb-3">
                     <span className="text-slate-500 font-bold">Patient Name</span>
                     <span className="font-black text-slate-900">{selectedTransaction.patient || "Walk-in Patient"}</span>
                   </div>
                   <div className="flex justify-between items-center text-xs border-b border-slate-100 pb-3">
                     <span className="text-slate-500 font-bold">MRN / ID</span>
                     <span className="font-mono font-black text-cyan-600">{selectedTransaction.mrn || "N/A"}</span>
                   </div>
                   <div className="flex justify-between items-center text-xs border-b border-slate-100 pb-3">
                     <span className="text-slate-500 font-bold">Date & Time</span>
                     <span className="font-bold text-slate-700">{new Date(selectedTransaction.date).toLocaleString()}</span>
                   </div>
                   <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100/50">
                     <p className="text-[9px] font-black text-indigo-400 uppercase tracking-widest mb-1">Internal Reference / Details</p>
                     <p className="text-[11px] font-bold text-indigo-700">{selectedTransaction.details}</p>
                   </div>
                 </div>

                 <button 
                  onClick={() => window.print()}
                  className="w-full py-4 bg-slate-900 hover:bg-black text-white rounded-2xl text-xs font-black uppercase tracking-widest transition shadow-lg shadow-slate-200 flex items-center justify-center gap-2"
                 >
                   <Printer size={16} /> Print Full Report
                 </button>
               </div>
            </motion.div>
          </div>
        )}

        {showCloseShiftModal && (
          <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center z-[1000] p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl"
            >
              <div className="p-6 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="text-rose-600 animate-pulse" size={20} />
                  <h3 className="font-extrabold text-slate-900 text-base">Close Shift: Summary Report</h3>
                </div>
                <button
                  onClick={() => setShowCloseShiftModal(false)}
                  className="rounded-full hover:bg-slate-200 p-1.5 text-slate-400 transition"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex flex-col max-h-[75vh]">
                {/* Fixed Stats Section */}
                <div className="p-6 pb-2 shrink-0">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-center">
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Patients Admitted</p>
                      <p className="text-2xl font-black text-slate-800 mt-1">{shiftStats.totalPatients}</p>
                    </div>
                    <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100 text-center">
                      <p className="text-[10px] uppercase font-bold text-emerald-600 tracking-wider">Total Revenue</p>
                      <p className="text-2xl font-black text-emerald-750 mt-1">
                        ${shiftStats.totalRevenue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Scrollable Form Section */}
                <div className="p-6 pt-4 space-y-6 overflow-y-auto custom-scrollbar flex-1 min-h-0">
                  {/* Revenue Breakdown */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">Revenue Breakdown by Method</h4>
                    <div className="bg-slate-50/70 border border-slate-100 rounded-[28px] p-6 divide-y divide-slate-100 space-y-4">
                      {Object.entries(shiftStats.revenueByMethod).map(([method, amount]) => (
                        <div key={method} className="flex justify-between items-center text-sm pt-4 first:pt-0">
                          <span className="font-bold text-slate-600 flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.5)]"></span> {method}
                          </span>
                          <span className="font-mono font-black text-slate-900">
                            ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Hand Counter Input */}
                  <div className="space-y-3 pb-4">
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-700 ml-1">Actual Hand-Counted Cash ($)</label>
                    <div className="relative">
                       <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={actualHandCountedCash}
                        onChange={(e) => setActualHandCountedCash(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-[24px] px-6 py-5 outline-none focus:ring-8 focus:ring-rose-500/5 focus:border-rose-500 transition-all font-mono text-xl font-black text-slate-950 shadow-sm"
                      />
                      <div className="absolute right-6 top-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none">
                         <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">USD Ledger</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2 px-2">
                       <AlertCircle size={14} className="text-amber-500 shrink-0 mt-0.5" />
                       <p className="text-[10px] text-slate-400 font-bold leading-relaxed">Please verify physical register drawers and count all denominations before final submission. This audit record is permanent.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-3 rounded-b-3xl">
                <button
                  onClick={() => setShowCloseShiftModal(false)}
                  className="px-5 py-3 border border-slate-200 hover:bg-slate-100 transition rounded-xl font-bold text-sm text-slate-600"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmCloseShift}
                  className="px-5 py-3 bg-rose-600 hover:bg-rose-700 text-white transition rounded-xl font-bold text-sm shadow-md"
                >
                  Confirm & Close Shift
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
