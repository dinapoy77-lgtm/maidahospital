import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient.js';
import { ROLE_LABELS } from '../types.js';
import { 
  LogOut, 
  Activity, 
  CreditCard, 
  FlaskConical, 
  Pill, 
  Lock, 
  Unlock, 
  CheckCircle, 
  Search, 
  FileText, 
  Check, 
  AlertCircle, 
  Coins, 
  Printer, 
  RefreshCw,
  UserCheck,
  Microscope,
  User,
  UploadCloud,
  AlertTriangle,
  Info,
  Clock,
  X,
  Plus,
  Package,
  Settings
} from 'lucide-react';
import SettingsModal from './SettingsModal.js';

// ---------------- 1. CASHIER REVENUE & BILLING DASHBOARD ----------------
export function CashierDashboard({ user, onLogout, onProfileUpdate }) {
  const [activeTab, setActiveTab] = useState("dashboard"); // dashboard, reports, settings
  const [activeSession, setActiveSession] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [billingQueue, setBillingQueue] = useState([]);
  const [selectedBill, setSelectedBill] = useState(null);
  const [selectedItemIds, setSelectedItemIds] = useState([]);

  useEffect(() => {
    if (!selectedBill) {
      setSelectedItemIds([]);
      return;
    }
    const ids = [];
    if (selectedBill.isCopayUnpaid) ids.push(`copay_${selectedBill.id}`);
    if (selectedBill.unpaidLabs) {
      selectedBill.unpaidLabs.forEach(l => ids.push(`lab_${l.id}`));
    }
    if (selectedBill.unpaidRadiology) {
      selectedBill.unpaidRadiology.forEach(r => ids.push(`radiology_${r.id}`));
    }
    if (selectedBill.unpaidRxes) {
      selectedBill.unpaidRxes.forEach(rx => ids.push(`prescription_${rx.id}`));
    }
    setSelectedItemIds(ids);
  }, [selectedBill]);

  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [msg, setMsg] = useState(null);
  
  // Lookup inputs
  const [mrnQuery, setMrnQuery] = useState("");
  const [lookupError, setLookupError] = useState("");

  // Payment collection inputs
  const [paymentMethod, setPaymentMethod] = useState("");
  const [dbPaymentMethods, setDbPaymentMethods] = useState([]);
  const [transactionId, setTransactionId] = useState("");
  const [receivedAmount, setReceivedAmount] = useState("");

  // Services master pricing reference state
  const [pricingMap, setPricingMap] = useState({});

  // Printer pop-up state
  const [showReceipt, setShowReceipt] = useState(null);

  // Reports state
  const [reportsData, setReportsData] = useState([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [showShiftReport, setShowShiftReport] = useState(null);
  
  // Fetch all master diagnostic prices on mount for cross-referencing
  useEffect(() => {
    fetchActiveSession();
    fetchPricingMaster();
    fetchBillingQueue();
    fetchPaymentMethods();

    const channel = supabase
      .channel("cashier-billing-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "visits" }, () => fetchBillingQueue())
      .on("postgres_changes", { event: "*", schema: "public", table: "lab_orders" }, () => fetchBillingQueue())
      .on("postgres_changes", { event: "*", schema: "public", table: "prescriptions" }, () => fetchBillingQueue())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchActiveSession = async () => {
    setSessionLoading(true);
    try {
      const { data, error } = await supabase
        .from('cashier_sessions')
        .select('*')
        .eq('cashier_id', user.id)
        .eq('status', 'open')
        .maybeSingle();
      if (error) throw error;
      setActiveSession(data);
    } catch (err) {
      console.error("Failed to fetch active session:", err);
    } finally {
      setSessionLoading(false);
    }
  };

  const handleOpenSession = async () => {
    setSessionLoading(true);
    try {
      const { data, error } = await supabase
        .from('cashier_sessions')
        .insert([{ cashier_id: user.id, status: 'open' }])
        .select()
        .single();
      if (error) throw error;
      setActiveSession(data);
      setMsg({ type: "success", text: "New shift session opened successfully." });
    } catch (err) {
      console.error("Failed to open session:", err);
      setMsg({ type: "error", text: "Failed to open session." });
    } finally {
      setSessionLoading(false);
    }
  };

  const handleCloseSession = async () => {
    if (!activeSession) return;
    setSessionLoading(true);
    try {
      // Calculate total_collected from invoices referencing this session
      const { data: invData, error: invErr } = await supabase
        .from('invoices')
        .select('total_amount')
        .eq('session_id', activeSession.id);
      
      let totalCollected = 0;
      if (!invErr && invData) {
        totalCollected = invData.reduce((sum, inv) => sum + parseFloat(inv.total_amount || 0), 0);
      }

      const { data, error } = await supabase
        .from('cashier_sessions')
        .update({ 
          status: 'closed', 
          closed_at: new Date().toISOString(),
          total_collected: totalCollected
        })
        .eq('id', activeSession.id)
        .select()
        .single();
        
      if (error) throw error;
      setActiveSession(null);
      setMsg({ type: "success", text: `Shift session closed. Total Collected: $${totalCollected.toFixed(2)}` });
      
      // Optional: Generate shift summary report here or handle it in UI
    } catch (err) {
      console.error("Failed to close session:", err);
      setMsg({ type: "error", text: "Failed to close session." });
    } finally {
      setSessionLoading(false);
    }
  };

  const fetchPricingMaster = async () => {
    try {
      const { data, error } = await supabase
        .from("services_master_pricing")
        .select("item_name, price");
      if (!error && data) {
        const dict = {};
        data.forEach(item => {
          dict[item.item_name.toLowerCase().trim()] = parseFloat(item.price);
        });
        setPricingMap(dict);
      }
    } catch (err) {
      console.warn("Could not load services pricing details:", err);
    }
  };

  const fetchPaymentMethods = async () => {
    try {
      const { data, error } = await supabase
        .from("payment_methods")
        .select("*")
        .eq("is_active", true)
        .order("name");
      if (!error && data) {
        setDbPaymentMethods(data);
        if (data.length > 0) {
          const evc = data.find(m => m.name.toLowerCase().includes("evc"));
          setPaymentMethod(evc ? evc.name : data[0].name);
        }
      }
    } catch (err) {
      console.warn("Could not load payment methods:", err);
    }
  };

  const fetchBillingQueue = async () => {
    setLoading(true);
    setLookupError("");
    try {
      // 1. Fetch visits
      const { data: visitsData, error: vErr } = await supabase
        .from("visits")
        .select("*, patient:patients(*), doctor:users(*)")
        .order("created_at", { ascending: false });

      if (vErr) throw vErr;

      // 2. Fetch all unpaid lab orders
      const { data: labOrders, error: lErr } = await supabase
        .from("lab_orders")
        .select("*")
        .eq("payment_status", "Pending Payment");

      if (lErr) throw lErr;

      // 3. Fetch all unpaid prescriptions
      const { data: rxes, error: rErr } = await supabase
        .from("prescriptions")
        .select("*")
        .eq("payment_status", "Pending Payment");

      if (rErr) throw rErr;

      // 3b. Fetch all unpaid radiology orders
      const { data: radOrders, error: radErr } = await supabase
        .from("radiology_orders")
        .select("*")
        .eq("payment_status", "Pending Payment");

      if (radErr) throw radErr;

      // Map queue items with active outstanding balances (EXCLUDING Pharmacy items)
      const mappedQueue = (visitsData || []).map((vt) => {
        const matchingUnpaidLabs = labOrders?.filter(o => o.visit_id === vt.id) || [];
        const matchingUnpaidRadiology = radOrders?.filter(o => o.visit_id === vt.id) || [];
        
        let copayFee = parseFloat(vt.fee || 10.00);
        const isCopayUnpaid = vt.payment_status === "Unpaid" || vt.payment_status === "Pending Payment";
        const hasUnpaidBalance = isCopayUnpaid || matchingUnpaidLabs.length > 0 || matchingUnpaidRadiology.length > 0;

        return {
          ...vt,
          unpaidLabs: matchingUnpaidLabs,
          unpaidRadiology: matchingUnpaidRadiology,
          unpaidRxes: [], // Empty as pharmacy handles its own billing
          isCopayUnpaid,
          copayFee,
          hasUnpaidBalance
        };
      }).filter(b => b.hasUnpaidBalance);

      setBillingQueue(mappedQueue);
    } catch (err) {
      console.error("Cashier queue fetch error:", err);
      setMsg({ type: "error", text: "Ma heli karo liiska lacag-ururinta: " + err.message });
    } finally {
      setLoading(false);
    }
  };

  const fetchReports = async () => {
    setReportLoading(true);
    try {
      // Fetch invoices with visit and patient details
      const { data, error } = await supabase
        .from('invoices')
        .select(`
          id,
          total_amount,
          payment_method,
          transaction_id,
          paid_at,
          session_id,
          visits (
            patients (
              full_name,
              mrn
            )
          )
        `)
        .order('paid_at', { ascending: false });

      if (error) throw error;
      setReportsData(data || []);
    } catch (err) {
      console.error("Failed to fetch reports:", err);
      setMsg({ type: "error", text: "Failed to fetch financial reports: " + err.message });
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'reports') {
      fetchReports();
    }
  }, [activeTab]);

  // Dedicated Patient Lookup by MRN
  const handleMRNLookup = async (e) => {
    if (e) e.preventDefault();
    if (!mrnQuery.trim()) return;
    
    setLookupError("");
    setMsg(null);
    setLoading(true);
    setSelectedBill(null);

    try {
      // 1. Find patient by MRN
      const { data: patient, error: pErr } = await supabase
        .from("patients")
        .select("*")
        .eq("mrn", mrnQuery.trim().toUpperCase())
        .maybeSingle();

      if (pErr) throw pErr;
      if (!patient) {
        setLookupError("Wax bukaan ah oo MRN-kaan leh lama helin (No patient found with this MRN).");
        setLoading(false);
        return;
      }

      // 2. Find latest active/recent visit for this patient
      const { data: visits, error: vErr } = await supabase
        .from("visits")
        .select("*, doctor:users(*)")
        .eq("patient_id", patient.id)
        .order("created_at", { ascending: false })
        .limit(1);

      if (vErr) throw vErr;
      if (!visits || visits.length === 0) {
        setLookupError("Bukaankaan looma diiwaangelin wax booqasho ah (No visits found for this patient).");
        setLoading(false);
        return;
      }

      const activeVisit = visits[0];

      // 3. Find pending laboratory tests for that visit
      const { data: unpaidLabs, error: lErr } = await supabase
        .from("lab_orders")
        .select("*")
        .eq("visit_id", activeVisit.id)
        .eq("payment_status", "Pending Payment");

      if (lErr) throw lErr;

      // 3b. Find pending radiology tests for that visit
      const { data: unpaidRadiology, error: radErr } = await supabase
        .from("radiology_orders")
        .select("*")
        .eq("visit_id", activeVisit.id)
        .eq("payment_status", "Pending Payment");

      if (radErr) throw radErr;

      // 4. Find pending prescriptions for that visit
      const { data: unpaidRxes, error: rErr } = await supabase
        .from("prescriptions")
        .select("*")
        .eq("visit_id", activeVisit.id)
        .eq("payment_status", "Pending Payment");

      if (rErr) throw rErr;

      let copayFee = parseFloat(activeVisit.fee || 10.00);
      const isCopayUnpaid = activeVisit.payment_status === "Unpaid" || activeVisit.payment_status === "Pending Payment";
      const hasUnpaidBalance = isCopayUnpaid || 
        (unpaidLabs && unpaidLabs.length > 0) || 
        (unpaidRadiology && unpaidRadiology.length > 0) || 
        (unpaidRxes && unpaidRxes.length > 0);

      const billingFile = {
        ...activeVisit,
        patient,
        unpaidLabs: unpaidLabs || [],
        unpaidRadiology: unpaidRadiology || [],
        unpaidRxes: unpaidRxes || [],
        isCopayUnpaid,
        copayFee,
        hasUnpaidBalance
      };

      if (!hasUnpaidBalance) {
        setMsg({ 
          type: "success", 
          text: `Bukaanka ${patient.full_name} wax hanti ah ama biillo ah oo u dhiman ma jiraan! All accounts are fully cleared.` 
        });
      }

      setSelectedBill(billingFile);
    } catch (err) {
      console.error("MRN lookup failure:", err);
      setLookupError("Hawsha cilmi-baarista MRN ayaa fashilantay: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectBill = (bill) => {
    setSelectedBill(bill);
    setMrnQuery(bill.patient?.mrn || "");
    setMsg(null);
    setLookupError("");
    setReceivedAmount("");
    setTransactionId("");
  };

  // Perform Billing and Cashier Clearance
  const handleClearPayment = async (e, printReceipt = false) => {
    e.preventDefault();
    if (!selectedBill) return;

    if (!activeSession) {
      setMsg({ type: "error", text: "You must Open a Shift Session before processing payments." });
      return;
    }

    setProcessing(true);
    setMsg(null);

    const totalBillPrice = calculateTotal();
    
    // Verify cash received
    if (receivedAmount && parseFloat(receivedAmount) < totalBillPrice) {
      setMsg({ 
        type: "error", 
        text: `Lacagta la dhiibay kuma filna! Amount handled cannot be less than Grand Total ($${totalBillPrice.toFixed(2)})` 
      });
      setProcessing(false);
      return;
    }

    const finalTransactionId = transactionId.trim() || `SYS-TXN-${Math.random().toString(36).substring(2, 10).toUpperCase()}-${Date.now()}`;

    try {
      // 1. Create a secure Invoice record in 'invoices' database
      try {
        const { error: invoiceErr } = await supabase
          .from("invoices")
          .insert([{
            visit_id: selectedBill.id,
            total_amount: totalBillPrice,
            payment_method: paymentMethod,
            transaction_id: finalTransactionId,
            paid_at: new Date().toISOString(),
            cashier_id: user.id,
            session_id: activeSession.id
          }]);

        if (invoiceErr) {
          console.warn("Invoice logging failed, possibly due to pending table creation:", invoiceErr.message);
          // Standardise fallback if the user hasn't copied schema yet
        }
      } catch (invSchemaErr) {
        console.warn("Invoices table write failed physically:", invSchemaErr);
      }

      // 2. Update copay on medical visits table if unpaid and selected
      const isCopaySelected = selectedBill.isCopayUnpaid && selectedItemIds.includes(`copay_${selectedBill.id}`);
      if (isCopaySelected) {
        const { error: uvErr } = await supabase
          .from("visits")
          .update({
            payment_status: "Paid",
            amount_paid: selectedBill.copayFee,
            payment_method: paymentMethod
          })
          .eq("id", selectedBill.id);
        if (uvErr) throw uvErr;
      }

      // 3. Clear selected outstanding lab orders & change status to PAID
      const selectedLabIds = (selectedBill.unpaidLabs || [])
        .filter(l => selectedItemIds.includes(`lab_${l.id}`))
        .map(l => l.id);

      if (selectedLabIds.length > 0) {
        let { error: ulErr } = await supabase
          .from("lab_orders")
          .update({ 
            payment_status: "Paid",
            paid_at: new Date().toISOString()
          })
          .in("id", selectedLabIds);

        // Fallback if paid_at doesn't exist in the schema cache
        if (ulErr && (
          ulErr.message?.includes("paid_at") ||
          ulErr.message?.includes("column") ||
          ulErr.code === "PGRST204" ||
          String(ulErr.message || "").toLowerCase().includes("paid_at") ||
          String(ulErr.message || "").toLowerCase().includes("schema cache")
        )) {
          console.warn("Retrying lab update without paid_at field...");
          const { error: retryErr } = await supabase
            .from("lab_orders")
            .update({ 
              payment_status: "Paid"
            })
            .in("id", selectedLabIds);
          ulErr = retryErr;
        }
        if (ulErr) throw ulErr;
      }

      // 3b. Clear selected outstanding radiology orders & change status to PAID
      const selectedRadIds = (selectedBill.unpaidRadiology || [])
        .filter(r => selectedItemIds.includes(`radiology_${r.id}`))
        .map(r => r.id);

      if (selectedRadIds.length > 0) {
        let { error: uradErr } = await supabase
          .from("radiology_orders")
          .update({ 
            payment_status: "Paid"
          })
          .in("id", selectedRadIds);

        if (uradErr) throw uradErr;
      }

      // Advance physical visit status to 'Pending Lab Test' instantly if lab or rad tests are paid so they appear in diagnostic queues!
      if (selectedLabIds.length > 0 || selectedRadIds.length > 0) {
        const { error: visitUpdateErr } = await supabase
          .from("visits")
          .update({ status: "Pending Lab Test" })
          .eq("id", selectedBill.id);

        if (visitUpdateErr) throw visitUpdateErr;
      }

      // 4. Clear selected outstanding prescriptions if there are any
      const selectedRxIds = (selectedBill.unpaidRxes || [])
        .filter(r => selectedItemIds.includes(`prescription_${r.id}`))
        .map(r => r.id);

      if (selectedRxIds.length > 0) {
        const { error: urErr } = await supabase
          .from("prescriptions")
          .update({ payment_status: "Paid" })
          .in("id", selectedRxIds);
        if (urErr) throw urErr;

        // If all pharmacy orders of the visit are now paid, advance to dispenser release
        const remainingUnpaidRxCount = (selectedBill.unpaidRxes || [])
          .filter(r => !selectedItemIds.includes(`prescription_${r.id}`))
          .length;

        if (remainingUnpaidRxCount === 0 && selectedBill.status === "Pending Pharmacy Payment") {
          await supabase
            .from("visits")
            .update({ status: "Ready for Dispensation" })
            .eq("id", selectedBill.id);
        }
      }

      // Define receipt payload
      const receiptData = {
        invoiceNumber: "INV-" + Math.floor(100000 + Math.random() * 900000),
        patientName: selectedBill.patient?.full_name || "Outpatient Patient",
        mrn: selectedBill.patient?.mrn || "N/A",
        doctor: selectedBill.doctor?.full_name || "Medical Practitioner",
        date: new Date().toLocaleString(),
        paymentMethod: paymentMethod,
        transactionId: finalTransactionId,
        cashierName: user.user_metadata?.full_name || user.email || "Cashier",
        sessionId: activeSession.id,
        items: [
          ...(isCopaySelected ? [{ name: "Physician Consult Fee", price: selectedBill.copayFee }] : []),
          ...(selectedBill.unpaidLabs || [])
            .filter(l => selectedItemIds.includes(`lab_${l.id}`))
            .map(l => ({ name: l.test_name, price: getCrossReferencedPrice(l.test_name, l.price) })),
          ...(selectedBill.unpaidRadiology || [])
            .filter(r => selectedItemIds.includes(`radiology_${r.id}`))
            .map(r => ({ name: r.test_name, price: getCrossReferencedPrice(r.test_name, r.price) })),
          ...(selectedBill.unpaidRxes || [])
            .filter(rx => selectedItemIds.includes(`prescription_${rx.id}`))
            .map(r => ({ name: `${r.medication} (${r.dosage})`, price: 4.00 }))
        ],
        total: totalBillPrice,
        received: receivedAmount ? parseFloat(receivedAmount) : totalBillPrice,
        change: receivedAmount ? (parseFloat(receivedAmount) - totalBillPrice) : 0
      };

      // Set trigger for thermal receipt
      if (printReceipt) {
        setShowReceipt(receiptData);
      }

      setMsg({ 
        type: "success", 
        text: `Payment processes and financial transactions for "${selectedBill.patient?.full_name}" have been logged. Vitals/Laboratory lockouts released!` 
      });

      // Reset workspace states
      setSelectedBill(null);
      setMrnQuery("");
      setTransactionId("");
      setReceivedAmount("");
      fetchBillingQueue();
    } catch (err) {
      console.error("Payment sync failed:", err);
      setMsg({ type: "error", text: "Hawshu ma guulaysan: " + err.message });
    } finally {
      setProcessing(false);
    }
  };

  // Safe Cross Referencing helper
  const getCrossReferencedPrice = (testName, fallbackPrice) => {
    const key = testName.toLowerCase().trim();
    if (pricingMap[key] !== undefined) {
      return pricingMap[key];
    }
    return parseFloat(fallbackPrice || 0);
  };

  const calculateTotal = () => {
    if (!selectedBill) return 0;
    let sum = 0;
    
    // Sum copay fee if selected
    if (selectedBill.isCopayUnpaid && selectedItemIds.includes(`copay_${selectedBill.id}`)) {
      sum += selectedBill.copayFee;
    }
    
    // Sum laboratory orders if selected
    if (selectedBill.unpaidLabs) {
      selectedBill.unpaidLabs.forEach(lab => {
        if (selectedItemIds.includes(`lab_${lab.id}`)) {
          sum += getCrossReferencedPrice(lab.test_name, lab.price);
        }
      });
    }

    // Sum radiology orders if selected
    if (selectedBill.unpaidRadiology) {
      selectedBill.unpaidRadiology.forEach(rad => {
        if (selectedItemIds.includes(`radiology_${rad.id}`)) {
          sum += getCrossReferencedPrice(rad.test_name, rad.price);
        }
      });
    }
    
    // Sum prescriptions if selected
    if (selectedBill.unpaidRxes) {
      selectedBill.unpaidRxes.forEach(rx => {
        if (selectedItemIds.includes(`prescription_${rx.id}`)) {
          sum += 4.00;
        }
      });
    }
    
    return sum;
  };

  return (
    <div className="min-h-screen bg-brand-bg text-brand-navy font-sans flex relative">
      <aside className="w-64 bg-brand-navy text-slate-300 flex flex-col shrink-0 border-none sticky top-0 h-screen z-20">
        <div className="p-8 border-b border-white/5 flex flex-col items-center shrink-0">
          <img src="/logo.jpg" alt="Maida Hospital Logo" className="h-16 w-auto mb-2" referrerPolicy="no-referrer" />
          <p className="text-[10px] font-black text-brand-teal uppercase tracking-[0.2em] mt-2">Finance Desk</p>
          <p className="text-[8px] font-bold text-slate-500 italic mt-1 leading-tight text-center">
            "Caafimaadkaaga, Waa Mudnaanteenna Koowaad."
          </p>
        </div>
        
        <nav className="flex-1 py-6 px-4 space-y-1.5 overflow-y-auto custom-scrollbar">
          <button 
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
              activeTab === 'dashboard' ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' : 'hover:bg-white/5 text-slate-400 hover:text-slate-100'
            }`}
          >
            <Activity size={18} /> Dashboard
          </button>
          <button 
            onClick={() => setActiveTab('reports')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
              activeTab === 'reports' ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' : 'hover:bg-white/5 text-slate-400 hover:text-slate-100'
            }`}
          >
            <FileText size={18} /> Reports
          </button>
          <button 
            onClick={() => setActiveTab('settings')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
              activeTab === 'settings' ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' : 'hover:bg-white/5 text-slate-400 hover:text-slate-100'
            }`}
          >
            <UserCheck size={18} /> Settings
          </button>
        </nav>

        <div className="p-6 border-t border-white/5 shrink-0 bg-brand-navy/50">
          <div className="flex items-center gap-3 mb-4 px-2">
             <div className="h-8 w-8 rounded-full bg-brand-teal/10 border border-brand-teal/20 flex items-center justify-center text-brand-teal font-black text-xs">
                {user?.full_name?.charAt(0) || 'F'}
             </div>
             <div className="min-w-0">
                <p className="text-[10px] font-black text-white truncate leading-none mb-1 uppercase tracking-tighter">
                  {user?.full_name || 'Finance User'}
                </p>
                <p className="text-[8px] text-slate-500 font-bold uppercase tracking-widest leading-none">
                  Accounting Active
                </p>
             </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-white text-xs font-bold transition border border-white/10"
          >
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="shrink-0 z-20 flex items-center justify-between border-b border-slate-100 bg-white px-8 py-5">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-brand-teal/10 p-3 text-brand-teal border border-brand-teal/20 flex items-center justify-center shadow-sm">
              <CreditCard size={24} />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-brand-navy flex items-center gap-3">
                Ma'ida Financial Desk
                <span className="rounded-full bg-slate-50 border border-slate-100 px-3 py-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  {activeTab === 'dashboard' ? 'MANAGEMENT' : activeTab === 'reports' ? 'REPORTING' : 'PREFERENCES'}
                </span>
              </h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{user.user_metadata?.full_name || user.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-1.5 pr-4">
            <button
               onClick={() => setSettingsOpen(true)}
               className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 text-xs font-bold transition active:scale-95 cursor-pointer"
            >
                <Settings size={13} />
                <span>Settings</span>
            </button>
            <div className={`p-2 rounded-xl flex items-center justify-center ${activeSession ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
              {activeSession ? <Unlock size={18} /> : <Lock size={18} />}
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Shift Session</span>
              <span className={`text-xs font-bold leading-none ${activeSession ? 'text-emerald-700' : 'text-amber-600'}`}>
                {activeSession ? 'ACTIVE / OPEN' : 'CLOSED'}
              </span>
            </div>
            <div className="w-px h-6 bg-slate-200 mx-1"></div>
            {sessionLoading ? (
              <RefreshCw size={16} className="animate-spin text-slate-400 mx-4" />
            ) : activeSession ? (
              <button 
                onClick={handleCloseSession}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-2 cursor-pointer"
              >
                End Shift
              </button>
            ) : (
              <button 
                onClick={handleOpenSession}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-2 cursor-pointer"
              >
                Start Shift
              </button>
            )}
          </div>
        </header>

        {/* Lookup & Content Workspace */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50">
          {msg && (
            <div className={`mb-4 p-4 rounded-xl font-bold text-sm flex items-center gap-3 border shadow-xs max-w-7xl mx-auto ${
              msg.type === 'error' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}>
              {msg.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
              <span>{msg.text}</span>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <div className="max-w-7xl w-full mx-auto space-y-6">
              
              {/* TOP BAR: MRN PATIENT SEARCH / LOOKUP FORM */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <form onSubmit={handleMRNLookup} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex-1 relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search size={16} />
              </div>
              <input
                type="text"
                placeholder="Raadi Bukaanka: Geli MRN tusaale (MRN-0001)..."
                value={mrnQuery}
                onChange={(e) => setMrnQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 rounded-xl text-xs font-bold uppercase text-slate-800 outline-none transition duration-150 tracking-wider"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black rounded-xl transition cursor-pointer flex items-center justify-center gap-2 shadow-xs"
            >
              <UserCheck size={14} />
              <span>HELI BUKAANKA / FIND MRN</span>
            </button>
          </form>
          {lookupError && (
            <p className="text-[11px] font-bold text-rose-600 mt-2.5 text-left flex items-center gap-1.5 bg-rose-50 border border-rose-100 p-2.5 rounded-lg">
              <AlertCircle size={14} /> {lookupError}
            </p>
          )}
        </div>

        {/* MAIN SPLIT-VIEW MODULES */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          
          {/* Unpaid bills queue list (Left - 4 columns) */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-3xl p-5 shadow-xs flex flex-col h-[calc(100vh-220px)] min-h-[460px]">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <span className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <Coins className="text-rose-500" size={16} />
                Outstanding Accounts
              </span>
              <span className="bg-rose-50 border border-rose-100 text-rose-700 font-mono font-bold text-xs px-2 py-0.5 rounded-full animate-pulse">
                {billingQueue.length} Active Bills
              </span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {loading && billingQueue.length === 0 ? (
                <div className="py-20 text-center text-slate-400 font-bold text-xs animate-pulse uppercase tracking-wider flex flex-col items-center gap-2">
                  <RefreshCw size={18} className="animate-spin text-rose-500" />
                  <span>Pulling billing queues...</span>
                </div>
              ) : billingQueue.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center p-6 text-center border-2 border-dashed border-slate-150 rounded-2xl bg-slate-50/55">
                  <CheckCircle size={28} className="text-emerald-500 mb-2" />
                  <h4 className="text-xs font-bold text-slate-700">All Accounts Cleared!</h4>
                  <p className="text-[10px] text-slate-400 font-medium max-w-[200px] mt-1">
                    There are currently no outpatients with pending diagnostic or pharmacy invoices.
                  </p>
                </div>
              ) : (
                 billingQueue.map((item) => {
                  const labsTotal = item.unpaidLabs.reduce((a, b) => a + getCrossReferencedPrice(b.test_name, b.price), 0);
                  const radTotal = item.unpaidRadiology ? item.unpaidRadiology.reduce((a, b) => a + getCrossReferencedPrice(b.test_name, b.price), 0) : 0;
                  const rxTotal = item.unpaidRxes.reduce((a, b) => a + 4.00, 0);
                  const copayPrice = item.isCopayUnpaid ? item.copayFee : 0;
                  const totalItemPrice = copayPrice + labsTotal + radTotal + rxTotal;

                  const isSelected = selectedBill?.id === item.id;

                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelectBill(item)}
                      className={`w-full text-left rounded-2xl border p-3.5 transition-all outline-none flex items-start gap-3 cursor-pointer ${
                        isSelected 
                          ? "bg-rose-50/80 border-rose-200 shadow-xs" 
                          : "bg-white border-slate-150 hover:bg-slate-50/80 active:scale-[0.99]"
                      }`}
                    >
                      <div className="flex-1 min-w-0 font-sans">
                        <div className="flex items-center justify-between mb-1 gap-1">
                          <strong className="text-xs font-black text-slate-900 truncate tracking-tight">{item.patient?.full_name}</strong>
                          <span className="font-mono font-bold text-xs text-rose-650 shrink-0">${totalItemPrice.toFixed(2)}</span>
                        </div>
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="font-mono text-[9px] text-rose-850 bg-rose-50 border border-rose-100 rounded px-1.5 py-0.2 font-extrabold">
                            {item.patient?.mrn}
                          </span>
                          <span className="text-[9px] text-slate-450 font-bold truncate max-w-[150px]">
                            {item.isCopayUnpaid && "Copay"} {item.unpaidLabs.length > 0 && `• ${item.unpaidLabs.length} Labs`} {item.unpaidRadiology && item.unpaidRadiology.length > 0 && `• ${item.unpaidRadiology.length} Xrays`} {item.unpaidRxes.length > 0 && `• ${item.unpaidRxes.length} Meds`}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Real-time billing invoice calculation and clearance (Right - 8 columns) */}
          <div className="lg:col-span-8 flex flex-col h-[calc(100vh-220px)] min-h-[460px]">
            {selectedBill ? (
              <form onSubmit={handleClearPayment} className="flex-1 bg-white border border-slate-200 rounded-3xl p-6 shadow-xs flex flex-col justify-between overflow-y-auto">
                
                <div className="space-y-6">
                  {/* Outpatient header */}
                  <div className="border-b border-slate-100 pb-4 text-left flex items-start justify-between">
                    <div>
                      <span className="text-[9px] bg-rose-50 text-rose-700 border border-rose-100 uppercase tracking-widest font-black px-2.5 py-1 rounded-lg">
                        OUTPATIENT STATEMENT & RECEPTIONS LEDGER
                      </span>
                      <h2 className="text-base font-black text-slate-900 mt-2.5">
                        Billing Folder: {selectedBill.patient?.full_name}
                      </h2>
                      <p className="text-[10px] text-slate-405 font-bold uppercase mt-1 tracking-wider font-mono">
                        MRN: {selectedBill.patient?.mrn} • clinician: {selectedBill.doctor?.full_name || "N/A"}
                      </p>
                    </div>
                    {selectedBill.status === "Pending Lab Payment" && (
                      <span className="bg-amber-50 border border-amber-200 text-amber-800 text-[9px] font-black tracking-wider px-2.5 py-1 rounded-lg animate-pulse uppercase">
                        Lab Payment Required
                      </span>
                    )}
                  </div>

                  {/* Patient outstanding ledger items */}
                  <div className="space-y-4 text-left">
                    <h4 className="text-[9px] uppercase font-black text-slate-400 tracking-wider">Itemized Outstanding Particulars (Guji si aad u dooratid ama isaga reebtid)</h4>
                    
                    <div className="border border-slate-150 rounded-2xl overflow-hidden shadow-xs divide-y divide-slate-100 text-xs font-semibold">
                      {/* Copay registration fee */}
                      {selectedBill.isCopayUnpaid && (
                        <div 
                          onClick={() => {
                            const key = `copay_${selectedBill.id}`;
                            setSelectedItemIds(prev => prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]);
                          }}
                          className={`p-3.5 flex items-center justify-between cursor-pointer select-none transition-all ${
                            selectedItemIds.includes(`copay_${selectedBill.id}`) 
                              ? "bg-emerald-50/25 hover:bg-emerald-50/45 text-slate-900" 
                              : "bg-slate-50/10 text-slate-400 hover:bg-slate-50/20"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input 
                              type="checkbox" 
                              checked={selectedItemIds.includes(`copay_${selectedBill.id}`)}
                              onChange={() => {}} // Row click handles state
                              className="w-4 h-4 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500 accent-emerald-600 cursor-pointer shrink-0"
                            />
                            <div className="space-y-0.5">
                              <p className={`font-black ${selectedItemIds.includes(`copay_${selectedBill.id}`) ? "text-slate-800" : "text-slate-400 line-through"}`}>Doctor Consultation Session Copay</p>
                              <p className="text-[10px] font-medium text-slate-400">Basic clinician desk consultation and general entry register</p>
                            </div>
                          </div>
                          <span className={`font-mono font-extrabold ${selectedItemIds.includes(`copay_${selectedBill.id}`) ? "text-slate-800" : "text-slate-450 line-through"}`}>${selectedBill.copayFee.toFixed(2)}</span>
                        </div>
                      )}

                      {/* Lab Diagnostics requested */}
                      {selectedBill.unpaidLabs.map((lab, i) => {
                        const verifiedPrice = getCrossReferencedPrice(lab.test_name, lab.price);
                        const key = `lab_${lab.id}`;
                        const isChecked = selectedItemIds.includes(key);
                        return (
                          <div 
                            key={i} 
                            onClick={() => {
                              setSelectedItemIds(prev => prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]);
                            }}
                            className={`p-3.5 flex items-center justify-between cursor-pointer select-none transition-all ${
                              isChecked 
                                ? "bg-rose-50/15 hover:bg-rose-50/25 text-slate-900" 
                                : "bg-slate-50/10 text-slate-400 hover:bg-slate-50/20"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <input 
                                type="checkbox" 
                                checked={isChecked}
                                onChange={() => {}} // Row click handles state
                                className="w-4 h-4 rounded text-rose-600 border-slate-300 focus:ring-rose-500 accent-rose-600 cursor-pointer shrink-0"
                              />
                              <div className="space-y-0.5">
                                <p className={`font-black ${isChecked ? "text-slate-800" : "text-slate-400 line-through"}`}>{lab.test_name}</p>
                                <p className="text-[10px] text-rose-600 font-semibold uppercase tracking-wider">DIAGNOSTIC PATHOLOGY LABORATORY</p>
                              </div>
                            </div>
                            <span className={`font-mono font-extrabold ${isChecked ? "text-slate-800" : "text-slate-450 line-through"}`}>${verifiedPrice.toFixed(2)}</span>
                          </div>
                        );
                      })}

                      {/* Radiology Diagnostics requested */}
                      {selectedBill.unpaidRadiology && selectedBill.unpaidRadiology.map((rad, i) => {
                        const verifiedPrice = getCrossReferencedPrice(rad.test_name, rad.price);
                        const key = `radiology_${rad.id}`;
                        const isChecked = selectedItemIds.includes(key);
                        return (
                          <div 
                            key={i} 
                            onClick={() => {
                              setSelectedItemIds(prev => prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]);
                            }}
                            className={`p-3.5 flex items-center justify-between cursor-pointer select-none transition-all ${
                              isChecked 
                                ? "bg-violet-50/15 hover:bg-violet-50/25 text-slate-900" 
                                : "bg-slate-50/10 text-slate-400 hover:bg-slate-50/20"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <input 
                                type="checkbox" 
                                checked={isChecked}
                                onChange={() => {}} // Row click handles state
                                className="w-4 h-4 rounded text-violet-600 border-slate-300 focus:ring-violet-500 accent-violet-600 cursor-pointer shrink-0"
                              />
                              <div className="space-y-0.5">
                                <p className={`font-black ${isChecked ? "text-slate-800" : "text-slate-400 line-through"}`}>{rad.test_name}</p>
                                <p className="text-[10px] text-violet-600 font-semibold uppercase tracking-wider">DIAGNOSTIC RADIOLOGY IMAGING & X-RAY</p>
                              </div>
                            </div>
                            <span className={`font-mono font-extrabold ${isChecked ? "text-slate-800" : "text-slate-450 line-through"}`}>${verifiedPrice.toFixed(2)}</span>
                          </div>
                        );
                      })}

                      {/* Prescriptions list */}
                      {selectedBill.unpaidRxes.map((rx, i) => {
                        const key = `prescription_${rx.id}`;
                        const isChecked = selectedItemIds.includes(key);
                        return (
                          <div 
                            key={i} 
                            onClick={() => {
                              setSelectedItemIds(prev => prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]);
                            }}
                            className={`p-3.5 flex items-center justify-between cursor-pointer select-none transition-all ${
                              isChecked 
                                ? "bg-emerald-50/15 hover:bg-emerald-50/25 text-slate-900" 
                                : "bg-slate-50/10 text-slate-400 hover:bg-slate-50/20"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <input 
                                type="checkbox" 
                                checked={isChecked}
                                onChange={() => {}} // Row click handles state
                                className="w-4 h-4 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500 accent-emerald-600 cursor-pointer shrink-0"
                              />
                              <div className="space-y-0.5">
                                <p className={`font-black ${isChecked ? "text-slate-855" : "text-slate-400 line-through"}`}>{rx.medication} ({rx.dosage})</p>
                                <p className="text-[10px] text-emerald-600 font-semibold uppercase tracking-wider">OUTPATIENT PHARMACY SCRIPT (FLAT RATE)</p>
                              </div>
                            </div>
                            <span className={`font-mono font-extrabold ${isChecked ? "text-slate-800" : "text-slate-455"}`}>$4.00</span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="p-4 rounded-2xl bg-rose-50/40 border border-rose-100 flex items-center justify-between font-mono font-black text-rose-950">
                      <span>GRAND BILLING BALANCE DUE (USD):</span>
                      <span className="text-2xl text-rose-700">${calculateTotal().toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Configuration of cash receipt details */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
                    <div className="space-y-1.5">
                      <label className="block text-[9px] font-black text-slate-450 uppercase leading-none">
                        Payment Method
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-205 rounded-xl px-3.5 py-2.5 text-xs font-bold outline-none cursor-pointer"
                      >
                        {dbPaymentMethods.length > 0 ? (
                          dbPaymentMethods.map(m => (
                            <option key={m.id} value={m.name}>{m.name}</option>
                          ))
                        ) : (
                          <>
                            <option value="EVC Plus">EVC Plus (Hormuud)</option>
                            <option value="Zaad">Zaad Wallet (Telesom)</option>
                            <option value="Sahar">Sahar Wallet</option>
                            <option value="Cash">Cash (USD / Somali Shilling)</option>
                            <option value="Credit Card">Card Processing</option>
                          </>
                        )}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[9px] font-black text-slate-450 uppercase leading-none flex items-center gap-1">
                        Transaction / Reference ID
                      </label>
                      <input
                        type="text"
                        value={transactionId}
                        onChange={(e) => setTransactionId(e.target.value)}
                        placeholder="E.g. TXN-94928A (Optional)"
                        className="w-full bg-slate-50 border border-slate-205 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold outline-none focus:bg-white focus:ring-1 focus:ring-rose-505"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[9px] font-black text-slate-450 uppercase leading-none">
                        Cash Handled ($)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={receivedAmount}
                        onChange={(e) => setReceivedAmount(e.target.value)}
                        placeholder={`Min: $${calculateTotal().toFixed(2)}`}
                        className="w-full bg-slate-50 border border-slate-205 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold outline-none focus:bg-white focus:ring-1 focus:ring-rose-505"
                      />
                    </div>
                  </div>
                </div>

                {msg && (
                  <div className={`p-3 rounded-xl flex items-start mt-4 text-left text-xs font-bold gap-2 ${
                    msg.type === "error" ? "bg-red-50 text-red-800 border-red-150 border" : "bg-emerald-50 text-emerald-800 border-emerald-150 border animate-bounce"
                  }`}>
                    <AlertCircle size={15} className="mt-0.5 shrink-0" />
                    <span>{msg.text}</span>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="border-t border-slate-100 pt-5 mt-6 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
                  <div className="text-left">
                    {receivedAmount && parseFloat(receivedAmount) >= calculateTotal() && (
                      <p className="text-[11px] font-black text-emerald-600 font-mono">
                        Bukaan Celis (Change): ${(parseFloat(receivedAmount) - calculateTotal()).toFixed(2)} USD
                      </p>
                    )}
                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
                      RELEASES BIOLOGICAL LAB AND PHARMACY STUDY LOCKS INSTANTLY
                    </p>
                  </div>

                  <div className="flex gap-2.5 shadow-sm shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleClearPayment(e, false)}
                      disabled={processing || !activeSession}
                      className="w-full px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold rounded-xl text-xs transition flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 cursor-pointer shadow-sm"
                    >
                      {processing ? (
                        <RefreshCw size={14} className="animate-spin" />
                      ) : (
                        <Check size={14} className="text-white shrink-0" />
                      )}
                      <span>PAID</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleClearPayment(e, true)}
                      disabled={processing || !activeSession}
                      className="w-full px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white font-extrabold rounded-xl text-xs transition flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 cursor-pointer shadow-sm"
                    >
                      {processing ? (
                        <RefreshCw size={14} className="animate-spin" />
                      ) : (
                        <Check size={14} className="text-emerald-400 shrink-0" />
                      )}
                      <span>PAID & PRINT</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <div className="flex-1 bg-white border border-slate-200 rounded-3xl p-8 flex flex-col items-center justify-center text-center h-full">
                <div className="h-16 w-16 bg-slate-50 border border-slate-150 rounded-full flex items-center justify-center text-slate-450 mb-4 animate-pulse">
                  <CreditCard size={32} />
                </div>
                <h3 className="font-extrabold text-slate-800 text-base">Payment & Billing Register</h3>
                <p className="text-xs text-slate-400 font-bold max-w-xs mt-1 leading-relaxed">
                  Enter an MRN above or choose an outstanding account file from the patient waiting list queue to calculate invoice summaries, register cash, or release laboratory study locks.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {activeTab === 'reports' && (
        <div className="max-w-7xl w-full mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 border border-slate-200 rounded-2xl shadow-sm">
            <div>
              <h2 className="text-lg font-black text-slate-800">Financial Reports & Ledger</h2>
              <p className="text-slate-500 font-medium text-[11px] mt-0.5">View transaction logs and filter across current or past shifts.</p>
            </div>
            <button 
              onClick={fetchReports} 
              disabled={reportLoading}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={reportLoading ? "animate-spin" : ""} /> Refresh
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden min-h-[460px]">
            {reportLoading && reportsData.length === 0 ? (
               <div className="flex flex-col items-center justify-center p-20 text-slate-400">
                 <RefreshCw size={32} className="animate-spin text-slate-300 mb-4" />
                 <p className="text-sm font-bold">Loading transactions...</p>
               </div>
            ) : reportsData.length === 0 ? (
               <div className="flex flex-col items-center justify-center p-20 text-slate-400">
                 <FileText size={48} className="text-slate-200 mb-4" />
                 <p className="text-sm font-bold">No transactions found.</p>
               </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm font-sans whitespace-nowrap">
                  <thead className="bg-slate-50 text-slate-500 font-black text-[10px] uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4">Transaction ID</th>
                      <th className="px-6 py-4">Date / Time</th>
                      <th className="px-6 py-4">Patient</th>
                      <th className="px-6 py-4">Amount</th>
                      <th className="px-6 py-4">Methods</th>
                      <th className="px-6 py-4">Session UUID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportsData.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/50 transition">
                        <td className="px-6 py-3 font-mono text-xs font-bold text-slate-700">{inv.transaction_id}</td>
                        <td className="px-6 py-3 font-mono text-xs text-slate-500">
                          {new Date(inv.paid_at).toLocaleString()}
                        </td>
                        <td className="px-6 py-3">
                          <div className="font-bold text-slate-900">{inv.visits?.patients?.full_name}</div>
                          <div className="text-[10px] text-slate-500 font-mono">{inv.visits?.patients?.mrn}</div>
                        </td>
                        <td className="px-6 py-3 font-mono font-black text-emerald-600">
                          ${parseFloat(inv.total_amount).toFixed(2)}
                        </td>
                        <td className="px-6 py-3">
                          <span className="bg-slate-100 text-slate-600 px-2.5 py-1 rounded-md text-[10px] font-bold">
                            {inv.payment_method}
                          </span>
                        </td>
                        <td className="px-6 py-3 font-mono text-[10px] text-slate-400">
                          {inv.session_id ? inv.session_id.substring(0,8) : 'N/A'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="max-w-3xl w-full mx-auto space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-4 mb-6">
              <div className="h-16 w-16 bg-slate-100 rounded-full flex items-center justify-center text-slate-400">
                <UserCheck size={32} />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900">{user.user_metadata?.full_name || 'Cashier Profile'}</h3>
                <p className="text-xs font-bold text-slate-500">{user.email}</p>
              </div>
            </div>
            
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-black text-slate-500 uppercase">System Role</label>
                <div className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-slate-700">
                  {user.user_metadata?.role || 'Finance / Cashier'}
                </div>
              </div>
              
              <div className="space-y-1.5">
                <label className="block text-[10px] font-black text-slate-500 uppercase">Terminal Access Level</label>
                <div className="w-full bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm font-bold text-emerald-800">
                  Global Billing Queue & Payment Processing
                </div>
              </div>
            </div>
            
            <div className="mt-8 pt-6 border-t border-slate-100">
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Settings updates such as password changes or permission elevations must be handled by the Ma'ida General Hospital IT Administration team. Contact IT support for modifications to this module.
              </p>
            </div>
          </div>
        </div>
      )}
      </main>

      {/* THERMAL BILLING RECEIPT WATERMARKED POPUP */}
      {showReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white border-2 border-slate-800 rounded-xl p-6 max-w-sm w-full shadow-2xl relative overflow-hidden flex flex-col items-center">
            
            {/* watermark PAID badge */}
            <div className="absolute top-[35%] left-[10%] text-emerald-500/15 border-10 border-dashed border-emerald-500/15 text-[5rem] font-black tracking-widest text-center uppercase pointer-events-none rotate-[-25deg] select-none select-all">
              PAID
            </div>

            {/* Receipt Header */}
            <div className="w-full text-center border-b border-dashed border-slate-350 pb-4">
              <h2 className="text-sm font-black tracking-wider text-slate-900">MA'IDA GENERAL HOSPITAL</h2>
              <p className="text-[10px] text-slate-505 font-bold leading-tight">MOGADISHU, SOMALIA</p>
              <p className="text-[9px] text-slate-400 font-semibold mt-1">Cashier Billing Invoice Terminal</p>
            </div>

            {/* Receipt Parameters */}
            <div className="w-full py-3.5 space-y-1.5 border-b border-dashed border-slate-350 text-left">
              <div className="flex justify-between text-[11px] font-bold text-slate-700">
                <span className="text-slate-400">INVOICE NUMBER:</span>
                <span className="font-mono">{showReceipt.invoiceNumber}</span>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-slate-700">
                <span className="text-slate-400">DATE & TIME:</span>
                <span>{showReceipt.date}</span>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-slate-700">
                <span className="text-slate-400">PATIENT NAME:</span>
                <span className="uppercase">{showReceipt.patientName}</span>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-slate-700">
                <span className="text-slate-400">PATIENT MRN:</span>
                <b className="font-mono bg-slate-100 px-1 rounded text-slate-800">{showReceipt.mrn}</b>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-slate-700">
                <span className="text-slate-400">ORDERING CLINICIAN:</span>
                <span>Dr. {showReceipt.doctor}</span>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-slate-700">
                <span className="text-slate-400">PAYMENT TYPE:</span>
                <span>{showReceipt.paymentMethod}</span>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-slate-700">
                <span className="text-slate-400">TRANSACTION REF ID:</span>
                <span className="font-mono text-indigo-700">{showReceipt.transactionId}</span>
              </div>
            </div>

            {/* Itemized Grid */}
            <div className="w-full py-4 space-y-2 border-b border-dashed border-slate-350 text-left">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Receipt Charges Breakdown</p>
              {showReceipt.items.map((item, index) => (
                <div key={index} className="flex justify-between text-[11px] font-bold text-slate-800 leading-tight">
                  <span className="truncate max-w-[200px]">{item.name}</span>
                  <span className="font-mono">${item.price.toFixed(2)}</span>
                </div>
              ))}
            </div>

            {/* Financial Calculations */}
            <div className="w-full py-4 space-y-2 border-b border-dashed border-slate-350 text-right">
              <div className="flex justify-between items-center text-xs font-black text-slate-900">
                <span>GRAND TOTAL DUE:</span>
                <span className="font-mono text-sm">${showReceipt.total.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center text-[11px] font-bold text-slate-600">
                <span>CASH HANDLED:</span>
                <span className="font-mono">${showReceipt.received.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center text-[10px] font-bold text-emerald-600">
                <span>BUKAAN CELIS (CHANGE):</span>
                <span className="font-mono">${showReceipt.change.toFixed(2)}</span>
              </div>
            </div>

            {/* Prompt informing returned to cash */}
            <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-lg w-full text-[10px] font-bold text-slate-600 text-center leading-relaxed mt-4">
              "Fadlan u gudub Qolka Sheybaarka si baaritaanka lagugu sameeyo. Baaritaankaagu waa diyaar."
              <p className="text-slate-400 text-[9px] mt-0.5">Please proceed to the laboratory counter with this PAID invoice receipt.</p>
            </div>

            {/* Receipt Footer */}
            <div className="w-full text-center mt-5 pt-3 border-t border-slate-200 text-[9px] text-slate-500 font-medium">
              <div className="space-y-1">
                <p>Cashier Name: <span className="font-bold">{showReceipt.cashierName}</span></p>
                <p>Session ID: <span className="font-bold">{showReceipt.sessionId?.slice(0, 8)}</span></p>
                <p>Date/Time: <span className="font-bold">{showReceipt.date}</span></p>
              </div>
              <p className="font-black text-indigo-700 tracking-wider mt-3 text-[10px]">CERTIFIED BY MA'IDA FINANCE</p>
            </div>

            {/* Controls */}
            <div className="w-full flex gap-2.5 mt-6 shadow-xs select-none">
              <button
                type="button"
                onClick={() => {
                  window.print();
                }}
                className="flex-1 py-2.5 bg-slate-105 hover:bg-slate-205 border border-slate-250 text-slate-700 text-xs font-black rounded-lg transition text-center cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Printer size={13} />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowReceipt(null);
                }}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-lg transition text-center cursor-pointer shadow-sm"
              >
                Done & Close
              </button>
            </div>

          </div>
        </div>
      )}
      <SettingsModal 
        isOpen={settingsOpen} 
        onClose={() => setSettingsOpen(false)} 
        user={user} 
        onProfileUpdate={onProfileUpdate} 
      />
      </div>
    </div>
  );
}

// ---------------- 2. LAB TECHNICIAN DIAGNOSTICS DASHBOARD (WITH paid LCOKOUTS) ----------------------
export function LabDashboard({ user, onLogout, onProfileUpdate }) {
  const [labOrders, setLabOrders] = useState([]);
  const [selectedVisitGroup, setSelectedVisitGroup] = useState(null);
  const [loading, setLoading] = useState(false);
  const [processModalOpen, setProcessModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [resultsState, setResultsState] = useState({}); // { [order_id]: { results: "", abnormal: false, notes: "" } }
  const [msg, setMsg] = useState(null);
  
  const [stats, setStats] = useState({ totalToday: 0, pending: 0, avgTat: "0 min" });

  useEffect(() => {
    fetchLabQueue();

    const channel = supabase
      .channel("lab-orders-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "lab_orders" }, () => fetchLabQueue())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const calculateStats = (data) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    let totalToday = 0;
    let pending = 0;
    let tatSum = 0;
    let tatCount = 0;

    data.forEach(order => {
      const orderDate = new Date(order.created_at);
      if (orderDate >= today) totalToday++;
      
      if (order.status !== "Completed" && order.status !== "Results Ready" && order.status !== "Rejected") pending++;

      if (order.completed_at && order.paid_at) {
        const completed = new Date(order.completed_at);
        const paid = new Date(order.paid_at);
        if (completed > paid) {
          tatSum += (completed - paid);
          tatCount++;
        }
      }
    });

    const avg = tatCount > 0 ? Math.round(tatSum / tatCount / 60000) : 0;
    
    setStats({
      totalToday,
      pending,
      avgTat: `${avg} mins`
    });
  };

  const fetchLabQueue = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("lab_orders")
        .select("*, visit:visits(*, patient:patients(*), doctor:users(*))")
        .neq('status', 'Results Ready')
        .neq('status', 'Completed')
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      calculateStats(data || []);

      const groups = {};
      (data || []).forEach((order) => {
        const visitId = order.visit_id;
        if (!groups[visitId]) {
          const visitObj = Array.isArray(order.visit) ? order.visit[0] : order.visit;
          groups[visitId] = {
            id: visitId,
            patient: visitObj?.patient || { full_name: "Unknown Patient" },
            doctor: visitObj?.doctor,
            created_at: order.created_at,
            orders: []
          };
        }
        groups[visitId].orders.push(order);
      });

      const groupedArray = Object.values(groups);
      setLabOrders(groupedArray);

      if (selectedVisitGroup) {
        const matchingUpdatedGroup = groupedArray.find(g => g.id === selectedVisitGroup.id);
        if (matchingUpdatedGroup) {
          setSelectedVisitGroup(matchingUpdatedGroup);
        }
      }
    } catch (err) {
      console.error("Lab orders fetch failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectGroup = (group) => {
    setSelectedVisitGroup(group);
    setMsg(null);
  };

  const openProcessModal = () => {
    const initialResults = {};
    selectedVisitGroup.orders.forEach(o => {
      initialResults[o.id] = {
        results: o.results || "",
        abnormal: o.abnormal_flag || false,
        notes: o.technician_notes || ""
      };
    });
    setResultsState(initialResults);
    setProcessModalOpen(true);
  };

  const RESULT_TEMPLATES = {
    'malaria': ["Negative", "Positive (+)", "Positive (++)", "Positive (+++)"],
    'blood sugar': ["Normal", "High", "Low"],
    'typhoid': ["Negative", "Positive"],
    'cbc': ["Normal", "Abnormal"]
  };

  const getTemplates = (testName) => {
    const t = testName.toLowerCase();
    for (const key in RESULT_TEMPLATES) {
        if (t.includes(key)) return RESULT_TEMPLATES[key];
    }
    return [];
  };

  const handleResultChange = (orderId, field, value) => {
    setResultsState(prev => ({
      ...prev,
      [orderId]: {
        ...prev[orderId],
        [field]: value
      }
    }));
  };

  const applyTemplate = (orderId, value) => {
    handleResultChange(orderId, 'results', value);
  };

  const handleSaveResults = async (status) => {
    setSaving(true);
    setMsg(null);

    const now = new Date().toISOString();
    try {
      let updatedCount = 0;
      for (const order of selectedVisitGroup.orders) {
        if (order.status === "Results Ready" || order.status === "Completed") continue;
        if (order.payment_status === "Pending Payment") continue; // SKIP UNPAID/LOCKED TESTS!
        
        const rs = resultsState[order.id];
        
        if (status === 'Rejected' && !rs.notes) {
           throw new Error("Reason for rejection required in Notes to Doctor for test: " + order.test_name);
        }

        const { error } = await supabase
          .from("lab_orders")
          .update({
            results: rs.results || "",
            technician_notes: rs.notes || "",
            abnormal_flag: rs.abnormal || false,
            status: 'Results Ready',
            completed_at: now
          })
          .eq("id", order.id);
        
        if (error) throw error;
        updatedCount++;
      }
      
      // Update Visit status
      if (updatedCount > 0) {
        await supabase
          .from("visits")
          .update({ status: 'Results Ready for Review' })
          .eq("id", selectedVisitGroup.id); // Use the visit ID correctly
      }
      
      setMsg({ type: "success", text: `Lab results marked as ${status}!` });
      setProcessModalOpen(false);
      fetchLabQueue();
    } catch (err) {
      console.error("Result save failed:", err);
      setMsg({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const isCurrentlyLocked = (group) => {
    // Only lock the group entirely if EVERY order in it is unpaid
    return group.orders.every(o => o.payment_status === "Pending Payment");
  };

  const getReferenceRange = (testName) => {
    const t = testName.toLowerCase();
    if (t.includes("cbc") || t.includes("blood count")) return "WBC: 4.0-11.0 10^9/L | Hb: 12.0-16.0 g/dL | Plt: 150-400 10^9/L";
    if (t.includes("hba1c") || t.includes("glucose")) return "Normal: < 5.7% | Pre-diabetes: 5.7-6.4% | Diabetes: >= 6.5%";
    if (t.includes("lipids") || t.includes("cholesterol")) return "Total Chol: < 200 mg/dL | HDL: > 60 mg/dL | LDL: < 100 mg/dL";
    if (t.includes("liver") || t.includes("alt") || t.includes("ast")) return "ALT: 7-56 U/L | AST: 8-48 U/L";
    return "Refer to standard institutional ranges";
  };

  return (
    <div className="min-h-screen bg-brand-bg text-brand-navy font-sans flex antialiased overflow-hidden">
      
      {/* SIDEBAR - Maida Branded Lab Portal */}
      <aside className="w-64 bg-brand-navy text-slate-400 hidden lg:flex flex-col shrink-0 no-print sticky top-0 h-screen z-20 border-r border-white/5">
        <div className="p-8 pb-6 flex flex-col items-center border-b border-white/5">
          <img src="/logo.jpg" alt="Maida Logo" className="h-16 w-auto mb-2" referrerPolicy="no-referrer" />
          <p className="text-[10px] font-black text-brand-teal uppercase tracking-[0.2em]">Lab Sciences</p>
          <p className="text-[8px] font-bold text-slate-500 italic mt-1 leading-tight text-center">
            "Caafimaadkaaga, Waa Mudnaanteenna Koowaad."
          </p>
        </div>
        <nav className="flex-1 py-8 px-4 space-y-1.5 overflow-y-auto custom-scrollbar">
          <button 
            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm bg-brand-teal text-white shadow-lg shadow-brand-teal/20 transition-all font-sans"
          >
            <FlaskConical size={18} />
            LIMS Queue
          </button>
          <button 
            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm text-slate-500 hover:bg-white/5 hover:text-white transition-all font-sans"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={18} />
            Settings
          </button>
        </nav>

        <div className="p-6 border-t border-white/5">
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-white text-[10px] font-black transition border border-white/10 font-sans"
          >
            <LogOut size={14} /> SIGN OUT
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        <header className="shrink-0 z-20 flex items-center justify-between border-b border-slate-100 bg-white px-8 py-5 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-brand-teal/10 p-3 text-brand-teal border border-brand-teal/20 flex items-center justify-center shadow-sm">
              <FlaskConical size={24} />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-brand-navy flex items-center gap-3">
                Laboratory Terminal
                <span className="rounded-full bg-slate-50 border border-slate-100 px-3 py-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  SPECIMEN HUB
                </span>
              </h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Ma'ida Clinical Laboratory Services</p>
            </div>
          </div>

        <div className="flex bg-slate-50 border border-slate-200 rounded-xl divide-x divide-slate-200 mr-4">
            <button
               onClick={() => setSettingsOpen(true)}
               className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 text-xs font-bold transition active:scale-95 cursor-pointer ml-3"
            >
                <Settings size={13} />
                <span>Settings</span>
            </button>
            <div className="px-4 py-2 text-center text-slate-600">
                <div className="text-[9px] font-black uppercase tracking-wider">Total Tests Today</div>
                <div className="text-sm font-black text-slate-900">{stats.totalToday}</div>
            </div>
            <div className="px-4 py-2 text-center text-slate-600">
                <div className="text-[9px] font-black uppercase tracking-wider">Pending Samples</div>
                <div className="text-sm font-black text-amber-600">{stats.pending}</div>
            </div>
            <div className="px-4 py-2 text-center text-slate-600">
                <div className="text-[9px] font-black uppercase tracking-wider">Avg Turnaround Time</div>
                <div className="text-sm font-black text-indigo-600">{stats.avgTat}</div>
            </div>
        </div>

        <button
          onClick={onLogout}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-105 hover:bg-slate-205 text-slate-700 border border-slate-250 px-3.5 py-2 text-xs font-bold transition active:scale-[0.98] cursor-pointer"
        >
          <LogOut size={14} />
          <span>Sign Out</span>
        </button>
      </header>

      <main className="flex-1 flex h-[calc(100vh-80px)] overflow-hidden">
        {/* LEFT COMPONENT: QUEUE */}
        <aside className="w-80 bg-white border-r border-slate-200 flex flex-col h-full overflow-hidden shrink-0 z-10 shadow-sm relative">
          <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between shrink-0">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">Pending Studies</h3>
            <span className="bg-slate-200 text-slate-700 px-2.5 py-0.5 rounded-full text-[10px] font-bold">
              {labOrders.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {loading && labOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-10 text-slate-400">
                <RefreshCw className="animate-spin mb-3" size={24} />
                <p className="text-xs font-bold">Scanning Queue...</p>
              </div>
            ) : labOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-10 text-slate-400">
                <CheckCircle className="mb-3 opacity-50" size={32} />
                <p className="text-xs font-bold">Queue is empty.</p>
              </div>
            ) : (
              labOrders.map((gp) => {
                const locked = isCurrentlyLocked(gp);
                const isSelected = selectedVisitGroup?.id === gp.id;

                return (
                  <button
                    key={gp.id}
                    onClick={() => handleSelectGroup(gp)}
                    className={`w-full text-left rounded-2xl border p-3.5 transition-all outline-none flex items-start gap-3 cursor-pointer ${
                      isSelected 
                        ? "bg-indigo-50 border-indigo-200 shadow-sm ring-1 ring-indigo-200" 
                        : "bg-white border-slate-150 hover:border-slate-300 hover:shadow-xs"
                    } ${locked ? "opacity-70 grayscale-[0.3]" : ""}`}
                  >
                    <div className={`mt-0.5 p-2 rounded-xl flex items-center justify-center shrink-0 ${
                      locked 
                        ? 'bg-slate-100 text-slate-400' 
                        : isSelected 
                          ? 'bg-indigo-600 text-white shadow-sm' 
                          : 'bg-indigo-100 text-indigo-600'
                    }`}>
                      {locked ? <Lock size={16} /> : <Microscope size={16} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`font-black truncate text-sm ${isSelected ? 'text-indigo-950' : 'text-slate-800'}`}>
                          {gp.patient?.full_name}
                        </span>
                      </div>
                      <div className="flex justify-between items-center mt-1.5">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest bg-slate-100 px-2 py-0.5 rounded-md">
                          {gp.orders.length} studies
                        </span>
                        {(() => {
                          const unpaidCount = gp.orders.filter(o => o.payment_status === "Pending Payment").length;
                          const hasUnpaid = unpaidCount > 0;
                          return (
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md uppercase border ${
                              locked 
                                ? "bg-amber-50 text-amber-700 border-amber-200" 
                                : hasUnpaid
                                  ? "bg-indigo-50 text-indigo-750 border-indigo-200"
                                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}>
                              {locked ? "UNPAID" : hasUnpaid ? "PARTIAL" : "PAID"}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT COMPONENT: ACTIVE WORKSPACE */}
        <section className="flex-1 bg-slate-50/50 flex flex-col h-full overflow-hidden relative">
          {selectedVisitGroup ? (
            <div className="h-full flex flex-col p-6 overflow-y-auto">
              
              <div className="max-w-4xl w-full mx-auto bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden flex flex-col min-h-0">
                
                {/* Header Banner */}
                <div className="bg-slate-900 px-6 py-5 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center border border-white/20">
                      <User className="text-white" size={24} />
                    </div>
                    <div>
                      <h2 className="text-xl font-black text-white">{selectedVisitGroup.patient?.full_name}</h2>
                      <div className="flex gap-3 text-xs font-bold text-slate-400 mt-1">
                        <span>MRN: <span className="text-slate-200">{selectedVisitGroup.patient?.mrn || 'N/A'}</span></span>
                        <span>•</span>
                        <span>Req: {new Date(selectedVisitGroup.created_at).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Lock badge if unpaid */}
                  {isCurrentlyLocked(selectedVisitGroup) ? (
                    <div className="bg-amber-500/20 border border-amber-500/30 text-amber-300 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2">
                      <Lock size={14} /> Pending Payment
                    </div>
                  ) : (
                    <button 
                      onClick={openProcessModal}
                      className="bg-indigo-500 hover:bg-indigo-400 text-white shadow-sm px-6 py-2.5 rounded-xl text-sm font-black transition active:scale-95 cursor-pointer flex items-center gap-2"
                    >
                       <UploadCloud size={18} />
                       Process / Upload Results
                    </button>
                  )}
                </div>

                {isCurrentlyLocked(selectedVisitGroup) && (
                  <div className="bg-amber-50 border-b border-amber-100 p-4 shrink-0">
                    <p className="text-xs font-black text-amber-800 flex items-center justify-center gap-2">
                      <AlertTriangle size={16} /> 
                      Awaiting Cashier Clearance
                    </p>
                    <p className="text-[10px] text-amber-700 text-center mt-1">
                      Specimen analysis results cannot be processed until the patient clears the invoice at the cashier.
                    </p>
                  </div>
                )}

                <div className="p-6 flex-1 overflow-y-auto">
                  <div className="space-y-4">
                    <h4 className="text-[10px] uppercase font-black text-slate-400 tracking-wider">Requested Diagnostics</h4>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {selectedVisitGroup.orders.map((order, i) => {
                        const statusColor = order.status === "Results Ready" || order.status === "Completed" ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                          : order.status === "Rejected" ? "bg-rose-50 text-rose-700 border-rose-200" 
                          : "bg-slate-50 text-slate-700 border-slate-200";

                        const locked = order.payment_status === "Pending Payment";
                        
                        return (
                          <div key={order.id} className={`p-4 rounded-2xl border transition-all ${
                            locked 
                              ? "bg-slate-50/70 border-slate-205 text-slate-400" 
                              : "bg-white border-slate-200 shadow-sm"
                          }`}>
                            <div className="flex items-start justify-between mb-3">
                              <span className="font-extrabold text-slate-800 text-sm">{order.test_name}</span>
                              <span className={`px-2 py-0.5 rounded-md text-[9px] uppercase font-bold border ${statusColor}`}>
                                {order.status}
                              </span>
                            </div>
                            
                            <div className="text-xs space-y-2 mt-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Current Results Data</div>
                                {(order.results || order.technician_notes || order.abnormal_flag) ? (
                                    <div className="space-y-1.5">
                                        {order.abnormal_flag && <div className="text-rose-600 font-bold flex items-center justify-start gap-1"><AlertTriangle size={12}/> Abnormal Flag</div>}
                                        {order.results && <div className="text-slate-800 font-mono text-sm leading-relaxed whitespace-pre-wrap">{order.results}</div>}
                                        {order.technician_notes && <div className="text-slate-500 italic flex items-start gap-1 mt-1"><Info size={14} className="shrink-0 mt-0.5"/> <span className="opacity-80">Note: {order.technician_notes}</span></div>}
                                        {order.completed_at && <div className="text-[9px] font-bold text-slate-400 mt-2 uppercase tracking-wider">Processed: {new Date(order.completed_at).toLocaleString()}</div>}
                                        {order.paid_at && <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Paid: {new Date(order.paid_at).toLocaleString()}</div>}
                                        {order.completed_at && order.paid_at && (
                                            <div className="text-[9px] font-bold text-indigo-500 uppercase tracking-wider flex items-center gap-1"><Clock size={10} /> TAT: {Math.round((new Date(order.completed_at) - new Date(order.paid_at)) / 60000)} mins</div>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-slate-400 italic">No results uploaded yet.</p>
                                )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {msg && (
                    <div className={`mt-5 p-4 rounded-2xl flex items-start gap-2.5 text-xs font-semibold text-left border ${
                      msg.type === "error" ? "bg-rose-50 text-rose-700 border-rose-150" : "bg-emerald-50 text-emerald-855 border-emerald-150"
                    }`}>
                      <CheckCircle size={15} className="mt-0.5 shrink-0" />
                      <span>{msg.text}</span>
                    </div>
                  )}
                </div>

              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 h-[calc(100vh-80px)]">
              <div className="h-20 w-20 bg-white border border-slate-200 rounded-full shadow-sm flex items-center justify-center text-slate-300 mb-6">
                <Microscope size={32} />
              </div>
              <h2 className="text-xl font-black text-slate-800 tracking-tight">Select a Specimen Requisition</h2>
              <p className="text-sm font-medium text-slate-500 max-w-sm mt-2 leading-relaxed">
                Choose a paid laboratory order from the queue to process samples, document findings, and commit verified results to the patient's medical ledger.
              </p>
            </div>
          )}
        </section>
      </main>

      {/* RESULT INPUT MODAL */}
      {processModalOpen && selectedVisitGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                    <h2 className="text-lg font-black text-slate-800 flex items-center gap-2">
                        <Microscope className="text-indigo-600" /> Process Results
                    </h2>
                    <button onClick={() => setProcessModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition">
                        <X size={20} />
                    </button>
                </div>
                
                <div className="p-6 overflow-y-auto flex-1 space-y-5 bg-slate-50/50">
                    {selectedVisitGroup.orders.map((order) => {
                       const rs = resultsState[order.id] || {};
                       const isUnpaid = order.payment_status === "Pending Payment";
                       if (isUnpaid) {
                         return (
                           <div key={order.id} className="p-5 border border-amber-200 bg-amber-50/20 rounded-2xl">
                             <h3 className="font-extrabold text-sm text-amber-805 flex items-center justify-between">
                               {order.test_name} 
                               <span className="text-[10px] bg-amber-100 border border-amber-200 px-2 py-0.5 rounded uppercase text-amber-700 tracking-wider font-bold flex items-center gap-1 shrink-0">
                                 <Lock size={10} /> Pending Payment (LOCKED)
                               </span>
                             </h3>
                             <p className="text-[10px] text-amber-600 mt-1">Sida sharciga qabo, baaritaankaan weli lacagtiisa laguma bixin khasnada. Results cannot be entered.</p>
                           </div>
                         );
                       }
                       const isLocked = order.status === "Results Ready" || order.status === "Completed";
                       
                       if (isLocked) {
                         return (
                             <div key={order.id} className="p-5 border border-slate-200 bg-slate-100 rounded-2xl opacity-70">
                                 <h3 className="font-extrabold text-sm text-slate-800 flex items-center justify-between">
                                    {order.test_name} 
                                    <span className="text-[9px] bg-slate-200 px-2 py-0.5 rounded uppercase text-slate-500 tracking-wider">Already Processed</span>
                                 </h3>
                             </div>
                         );
                       }
                       
                       return (
                        <div key={order.id} className={`p-5 border rounded-2xl shadow-sm transition-all ${rs.abnormal ? 'border-rose-300 bg-rose-50/70' : 'border-slate-200 bg-white'}`}>
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h3 className={`font-extrabold text-base tracking-tight ${rs.abnormal ? 'text-rose-800' : 'text-slate-900'}`}>{order.test_name}</h3>
                                    <p className="text-[10px] text-indigo-500 font-mono mt-1 font-bold flex items-center gap-1 bg-indigo-50 px-2 py-0.5 rounded-md inline-flex">
                                        Normal Range: {getReferenceRange(order.test_name)}
                                    </p>
                                </div>
                                <label className={`flex items-center gap-2 cursor-pointer px-3 py-1.5 border rounded-lg shadow-sm transition ${rs.abnormal ? 'bg-rose-100 border-rose-200' : 'bg-white border-slate-200 hover:bg-slate-50'}`}>
                                    <input 
                                        type="checkbox" 
                                        checked={rs.abnormal}
                                        onChange={(e) => handleResultChange(order.id, 'abnormal', e.target.checked)}
                                        className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer"
                                    />
                                    <span className={`text-xs font-bold ${rs.abnormal ? 'text-rose-700' : 'text-slate-700'}`}>Flag as Abnormal</span>
                                </label>
                            </div>
                            
                            {/* Templates Row */}
                            {getTemplates(order.test_name).length > 0 && (
                              <div className="flex flex-wrap gap-2 mt-3 p-2 bg-slate-50 border border-slate-100 rounded-xl">
                                {getTemplates(order.test_name).map((template, idx) => (
                                  <button
                                    key={idx}
                                    onClick={() => applyTemplate(order.id, template)}
                                    className="px-2 py-1 bg-white border border-slate-200 rounded text-[9px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                                  >
                                    {template}
                                  </button>
                                ))}
                              </div>
                            )}

                            <div className="space-y-4 pt-3">
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-wider mb-1.5">Result Values</label>
                                    <textarea 
                                        rows="2"
                                        placeholder="Enter exact quantitative or qualitative results..."
                                        value={rs.results}
                                        onChange={(e) => handleResultChange(order.id, 'results', e.target.value)}
                                        className={`w-full rounded-xl border text-sm font-mono p-3 outline-none transition focus:ring-2 ${
                                            rs.abnormal 
                                                ? 'bg-rose-50 border-rose-300 focus:ring-rose-400 focus:border-rose-500 text-rose-900 placeholder:text-rose-300' 
                                                : 'bg-white border-slate-200 focus:ring-indigo-100 focus:border-indigo-400 text-slate-800 placeholder:text-slate-400'
                                        }`}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-wider mb-1.5 flex justify-between">
                                        Notes to Doctor
                                        <span className="text-slate-400 italic font-medium tracking-normal lowercase">(Optional, unless Rejecting)</span>
                                    </label>
                                    <input 
                                        type="text"
                                        placeholder="E.g., Hemolyzed Sample, Patient Refused Redraw..."
                                        value={rs.notes}
                                        onChange={(e) => handleResultChange(order.id, 'notes', e.target.value)}
                                        className={`w-full rounded-xl border text-sm p-3 outline-none transition focus:ring-2 ${
                                            rs.abnormal 
                                                ? 'bg-rose-50 border-rose-300 focus:ring-rose-400 text-rose-900 placeholder:text-rose-300' 
                                                : 'bg-white border-slate-200 focus:ring-slate-100 focus:border-slate-400 text-slate-800 placeholder:text-slate-400'
                                        }`}
                                    />
                                </div>
                            </div>
                        </div>
                       )}
                    )}
                </div>
                
                <div className="p-5 border-t border-slate-100 bg-white flex items-center justify-between gap-3 shrink-0">
                   <button 
                     onClick={() => handleSaveResults('Rejected')}
                     disabled={saving}
                     className="px-5 py-3 bg-white hover:bg-rose-50 border border-slate-200 text-rose-600 rounded-xl text-xs font-black transition cursor-pointer disabled:opacity-50"
                   >
                     Reject Sample(s)
                   </button>
                   <div className="flex gap-2">
                       <button 
                         onClick={() => setProcessModalOpen(false)}
                         disabled={saving}
                         className="px-5 py-3 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-black transition cursor-pointer disabled:opacity-50"
                       >
                         Cancel
                       </button>
                       <button 
                         onClick={() => handleSaveResults('Results Ready')}
                         disabled={saving}
                         className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 shadow-sm text-white rounded-xl text-xs font-black transition active:scale-95 cursor-pointer flex items-center gap-2 disabled:opacity-50"
                       >
                         {saving && <RefreshCw size={14} className="animate-spin" />}
                         Submit Results
                       </button>
                   </div>
                </div>
            </div>
        </div>
      )}
      </div>
    </div>
  );
}


// ---------------- 3. PHARMACIST SCRIPT DISPENSATION DASHBOARD ----------------
export function PharmacyDashboard({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState("queue"); // queue, inventory
  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedVisitRx, setSelectedVisitRx] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dispensing, setDispensing] = useState(false);
  const [msg, setMsg] = useState(null);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('Cash');

  // Inventory states
  const [inventory, setInventory] = useState([]);
  const [invLoading, setInvLoading] = useState(false);
  const [showAddStock, setShowAddStock] = useState(false);
  const [newStock, setNewStock] = useState({ medication_name: "", stock_quantity: 0, cost_price: 0, unit_price: 0, expiry_date: "", low_stock_threshold: 10 });
  const [currentPermissions, setCurrentPermissions] = useState(user?.permissions || {});
  const hasEditAccess = user?.role === 'admin' || currentPermissions?.delegated_inventory_edit === true;

  useEffect(() => {
    fetchRxQueue();
    fetchInventory();
    fetchPaymentMethods();

    const channel = supabase
      .channel("pharmacy-prescriptions-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "prescriptions" }, () => fetchRxQueue())
      .on("postgres_changes", { event: "*", schema: "public", table: "medications_inventory" }, () => fetchInventory())
      .subscribe();

    const broadcastChannel = supabase
      .channel("pharmacy_dashboard_view")
      .on("broadcast", { event: "prescriptions_updated" }, () => {
        fetchRxQueue();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(broadcastChannel);
    };
  }, []);

  const fetchRxQueue = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("prescriptions")
        .select("*, visit:visits(*, patient:patients(*), doctor:users(*))")
        .not("status", "in", '("Dispensed","Rejected")')
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Group medications by visit
      const groups = {};
      (data || []).forEach((item) => {
        const visitId = item.visit_id;
        if (!groups[visitId]) {
          groups[visitId] = {
            id: visitId,
            patient: item.visit?.patient || { full_name: "Bukaan aan magac lahayn" },
            doctor: item.visit?.doctor,
            created_at: item.created_at,
            rxes: []
          };
        }
        groups[visitId].rxes.push(item);
      });

      const groupedArray = Object.values(groups);
      setPrescriptions(groupedArray);

      if (selectedVisitRx) {
        const matchingGroup = groupedArray.find(g => g.id === selectedVisitRx.id);
        if (matchingGroup) {
          setSelectedVisitRx(matchingGroup);
        }
      }
    } catch (err) {
      console.error("Prescriptions queue loading fail:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchInventory = async () => {
    setInvLoading(true);
    try {
      if (user && user.id) {
        const { data: userData } = await supabase
          .from("users")
          .select("permissions")
          .eq("id", user.id)
          .single();
        if (userData && userData.permissions) {
          setCurrentPermissions(userData.permissions);
        }
      }

      const { data, error } = await supabase
        .from("medications_inventory")
        .select("*")
        .order("medication_name");
      if (error) throw error;
      setInventory(data || []);
    } catch (err) {
      console.error("Inventory fetch fail:", err);
    } finally {
      setInvLoading(false);
    }
  };

  const fetchPaymentMethods = async () => {
    try {
      const { data, error } = await supabase
        .from("payment_methods")
        .select("*")
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      setPaymentMethods(data || []);
      if (data && data.length > 0) {
        // Find if Cash exists, otherwise select first available
        const cashObj = data.find(m => m.name.toLowerCase().includes('cash'));
        if (cashObj) setSelectedPaymentMethod(cashObj.name);
        else setSelectedPaymentMethod(data[0].name);
      }
    } catch (err) {
      console.error("Payment methods fetch fail:", err);
    }
  };

  const handleAddStock = async (e) => {
    e.preventDefault();
    if (!hasEditAccess) {
      setMsg({ type: "error", text: "Operation Denied: You do not have delegated edit permissions for medications inventory." });
      return;
    }
    try {
      const { error } = await supabase
        .from("medications_inventory")
        .insert([newStock]);
      if (error) throw error;

      const desc = `Pharmacist ${user?.full_name || 'Staff'} registered new medication item "${newStock.medication_name}" (Qty: ${newStock.stock_quantity})`;
      await supabase.from('inventory_admin_logs').insert([{
        admin_id: user?.id,
        modified_item_id: null,
        change_description: desc
      }]);

      setMsg({ type: "success", text: "New stock added successfully!" });
      setShowAddStock(false);
      setNewStock({ medication_name: "", stock_quantity: 0, cost_price: 0, unit_price: 0, expiry_date: "", low_stock_threshold: 10 });
      fetchInventory();
    } catch (err) {
      setMsg({ type: "error", text: "Add stock failed: " + err.message });
    }
  };

  const handleUpdateStock = async (id, currentQty, addQty) => {
    if (!hasEditAccess) {
      setMsg({ type: "error", text: "Operation Denied: You do not have delegated edit permissions for medications inventory." });
      return;
    }
    try {
      const newQty = parseInt(currentQty) + parseInt(addQty);
      const itemMatched = inventory.find(i => i.id === id);
      const name = itemMatched ? itemMatched.medication_name : 'Unknown Medication';

      const { error } = await supabase
        .from("medications_inventory")
        .update({ stock_quantity: newQty })
        .eq("id", id);
      if (error) throw error;

      const desc = `Pharmacist ${user?.full_name || 'Staff'} updated stock level for "${name}": Refilled by +${addQty} (Level: ${currentQty} -> ${newQty})`;
      await supabase.from('inventory_admin_logs').insert([{
        admin_id: user?.id,
        modified_item_id: null,
        change_description: desc
      }]);

      setMsg({ type: "success", text: "Stock level updated." });
      fetchInventory();
    } catch (err) {
      setMsg({ type: "error", text: "Update failed: " + err.message });
    }
  };

  // Real-time pharmacist verification states
  const [dispenseItems, setDispenseItems] = useState([]);
  const [showReceipt, setShowReceipt] = useState(null);

  const handleSelectGroup = (group) => {
    setSelectedVisitRx(group);
    setMsg(null);
  };

  useEffect(() => {
    if (!selectedVisitRx) {
      setDispenseItems([]);
      return;
    }

    // Capture prescription items that are not yet Dispensed, Rejected or Cancelled
    const activeRxes = selectedVisitRx.rxes.filter(r => r.status !== 'Dispensed' && r.status !== 'Rejected' && r.status !== 'Cancelled');
    
    const items = activeRxes.map(rx => {
      const med = inventory.find(i => i.id === rx.medication_id) || 
                  inventory.find(i => i.medication_name.toLowerCase() === rx.medication_name.toLowerCase());
      
      // Parse quantity: try to locate counts in dosage e.g. "500mg (10 units)" or "500mg (2 Tablet(s))"
      let qty = 10;
      const rxDosage = rx.dosage || "";
      const parenMatch = rxDosage.match(/\((\d+)\s*(units|Tablet|Injection|Capsule|Syrup|ml).*\)/i);
      if (parenMatch) {
        qty = parseInt(parenMatch[1]) || 10;
      } else {
        // Fallback for old records or custom records
        const fallbackMatch = rxDosage.match(/\((\d+)\)/);
        if (fallbackMatch) qty = parseInt(fallbackMatch[1]) || 1;
      }

      const stock = med ? med.stock_quantity : 0;
      const initialAction = stock > 0 ? 'dispense' : 'unavailable';

      return {
        id: rx.id,
        medication_name: rx.medication_name,
        medication_id: med ? med.id : null,
        prescribed_qty: qty,
        dispensed_qty: stock > 0 ? Math.min(qty, stock) : 0,
        unit_price: med ? parseFloat(med.unit_price || 0) : 10.00,
        unit_cost: med ? parseFloat(med.cost_price || 0) : 5.00,
        stock_quantity: stock,
        action: initialAction, // 'dispense', 'unavailable', 'skip'
        med: med,
        rx: rx
      };
    });

    setDispenseItems(items);
  }, [selectedVisitRx, inventory]);

  const handleDispenseAll = async (e) => {
    if (e) e.preventDefault();
    if (dispenseItems.length === 0) return;

    // Validate quantities for Dispense selections
    for (const item of dispenseItems) {
      if (item.action === 'dispense') {
        if (item.dispensed_qty <= 0) {
          setMsg({ type: "error", text: `Please provide a positive quantity for ${item.medication_name} or select a different action.` });
          return;
        }
        if (item.dispensed_qty > item.stock_quantity) {
          setMsg({ type: "error", text: `Dispensing quantity of ${item.medication_name} (${item.dispensed_qty}) exceeds the available stock level (${item.stock_quantity}).` });
          return;
        }
      }
    }

    setDispensing(true);
    setMsg(null);

    // Resilient helper to update prescriptions falling back if doctor_notes is missing
    const safeUpdatePrescription = async (prescriptionId, updatePayload) => {
      let { error } = await supabase
        .from("prescriptions")
        .update(updatePayload)
        .eq("id", prescriptionId);

      if (error && (
        error.message?.includes("doctor_notes") ||
        error.message?.includes("column") ||
        error.code === "PGRST204" ||
        String(error.message || "").toLowerCase().includes("doctor_notes") ||
        String(error.message || "").toLowerCase().includes("schema cache")
      )) {
        console.warn("doctor_notes column not found in prescriptions, retrying update without it.");
        const { doctor_notes, ...safePayload } = updatePayload;
        const retryResult = await supabase
          .from("prescriptions")
          .update(safePayload)
          .eq("id", prescriptionId);
        return retryResult.error;
      }
      return error;
    };

    try {
      const finalDispensedItems = dispenseItems.filter(item => item.action === 'dispense');
      const billingTotal = finalDispensedItems.reduce((acc, item) => acc + (item.unit_price * item.dispensed_qty), 0);
      const transactionRecords = [];
      const promises = [];

      for (const item of dispenseItems) {
        if (item.action === 'dispense') {
          const itemTotal = item.unit_price * item.dispensed_qty;
          transactionRecords.push({
            name: item.medication_name,
            qty: item.dispensed_qty,
            unit_price: item.unit_price,
            subtotal: itemTotal
          });

          // 1. Record in pharmacy_transactions
          promises.push(
            supabase
              .from("pharmacy_transactions")
              .insert({
                prescription_id: item.id,
                visit_id: selectedVisitRx.id,
                cashier_id: user.id,
                unit_cost: item.unit_cost,
                unit_sale: item.unit_price,
                amount_paid: itemTotal,
                payment_method: selectedPaymentMethod,
                transaction_date: new Date().toISOString()
              })
              .then(({ error }) => { if (error) throw error; })
          );

          // 2. Decrement inventory
          promises.push(
            supabase
              .from("medications_inventory")
              .update({ stock_quantity: item.stock_quantity - item.dispensed_qty })
              .eq("id", item.medication_id)
              .then(({ error }) => { if (error) throw error; })
          );

          // 3. Mark medicine as Dispensed (resilient layout)
          promises.push(
            safeUpdatePrescription(item.id, {
              status: 'Dispensed',
              payment_status: 'Paid',
              doctor_notes: item.rx.doctor_notes 
                ? `${item.rx.doctor_notes} (Dispensed: ${item.dispensed_qty} units)` 
                : `Dispensed: ${item.dispensed_qty} units`
            }).then((error) => { if (error) throw error; })
          );

          // 4. Activity log
          promises.push(
            supabase.from("activity_logs").insert({
              user_id: user.id,
              action: 'PHARMACY_DISPENSE',
              details: `Dispensed ${item.dispensed_qty} units of ${item.medication_name} to patient ${selectedVisitRx.patient?.full_name}`
            }).then(({ error }) => { if (error) throw error; })
          );

        } else if (item.action === 'unavailable') {
          // Out of stock Notification & Rejection (resilient update)
          promises.push(
            safeUpdatePrescription(item.id, {
              status: 'Rejected',
              payment_status: 'Unavailable/Out-of-Stock',
              doctor_notes: item.rx.doctor_notes 
                ? `${item.rx.doctor_notes} (Marked Out-of-Stock by Pharmacist)` 
                : `Marked Out-of-Stock by Pharmacist`
            }).then((error) => { if (error) throw error; })
          );

          // Notification to prescriber
          promises.push(
            supabase.from("system_notifications").insert({
              recipient_id: selectedVisitRx.doctor_id || item.rx.doctor_id,
              sender_id: user.id,
              visit_id: selectedVisitRx.id,
              message: `⚠️ OUT OF STOCK: "${item.medication_name}" prescribed to ${selectedVisitRx.patient?.full_name} is marked as unavailable.`,
              priority: 'high'
            }).then(({ error }) => { if (error) throw error; })
          );

          // Activity log
          promises.push(
            supabase.from("activity_logs").insert({
              user_id: user.id,
              action: 'PHARMACY_UNAVAILABLE',
              details: `Marked ${item.medication_name} as unavailable & notified Provider for patient ${selectedVisitRx.patient?.full_name}`
            }).then(({ error }) => { if (error) throw error; })
          );

        } else if (item.action === 'skip') {
          // Patient Cancel (resilient update)
          promises.push(
            safeUpdatePrescription(item.id, {
              status: 'Cancelled',
              payment_status: 'Cancelled',
              doctor_notes: item.rx.doctor_notes 
                ? `${item.rx.doctor_notes} (Cancelled by Patient)` 
                : `Cancelled by Patient`
            }).then((error) => { if (error) throw error; })
          );

          // Activity log
          promises.push(
            supabase.from("activity_logs").insert({
              user_id: user.id,
              action: 'PHARMACY_CANCEL_ITEM',
              details: `Cancelled prescription item ${item.medication_name} on patient's request.`
            }).then(({ error }) => { if (error) throw error; })
          );
        }
      }

      // Execute all item-level database changes in parallel for high performance!
      await Promise.all(promises);

      // Final settlement: Transition status of visit to 'Medication Collected'
      const { error: visitErr } = await supabase
        .from("visits")
        .update({ status: 'Medication Collected' })
        .eq("id", selectedVisitRx.id);
      
      if (visitErr) throw visitErr;

      // Log the unified transaction settlement
      await supabase.from("activity_logs").insert({
        user_id: user.id,
        action: 'PHARMACY_SETTLEMENT',
        details: `Settled outpatient pharmacy payment of $${billingTotal.toFixed(2)} for ${selectedVisitRx.patient?.full_name}. Visit status set to Medication Collected.`
      });

      // Show printable receipt summary dialog
      const receiptNo = "RX-REC-" + Math.floor(100000 + Math.random() * 900000);
      setShowReceipt({
        receiptNo: receiptNo,
        patientName: selectedVisitRx.patient?.full_name,
        mrn: selectedVisitRx.patient?.mrn || 'N/A',
        doctor: selectedVisitRx.doctor?.full_name || 'N/A',
        date: new Date().toLocaleString(),
        paymentMethod: selectedPaymentMethod,
        dispensed: transactionRecords,
        grandTotal: billingTotal,
        unavailable: dispenseItems.filter(i => i.action === 'unavailable').map(i => i.medication_name),
        skipped: dispenseItems.filter(i => i.action === 'skip').map(i => i.medication_name)
      });

      setMsg({ type: "success", text: "Direct Pharmacy batch settlement finished!" });
      fetchRxQueue();
      fetchInventory();
    } catch (err) {
      console.error("Dispensing batch error:", err);
      setMsg({ type: "error", text: "Settlement processing failed: " + err.message });
    } finally {
      setDispensing(false);
    }
  };

  return (
    <React.Fragment>
      <div className="min-h-screen bg-brand-bg text-brand-navy font-sans flex antialiased print:hidden overflow-hidden">
        {/* SIDEBAR */}
        <aside className="w-64 bg-brand-navy text-slate-400 hidden lg:flex flex-col shrink-0 no-print sticky top-0 h-screen z-20 border-r border-white/5">
          <div className="p-8 pb-6 flex flex-col items-center border-b border-white/5 shrink-0">
            <img src="/logo.jpg" alt="Maida Logo" className="h-16 w-auto mb-2" referrerPolicy="no-referrer" />
            <p className="text-[10px] font-black text-brand-teal uppercase tracking-[0.2em]">Pharmacy Hub</p>
            <p className="text-[8px] font-bold text-slate-500 italic mt-1 leading-tight text-center">
              "Caafimaadkaaga, Waa Mudnaanteenna Koowaad."
            </p>
          </div>
          <nav className="flex-1 py-8 px-4 space-y-1.5 font-sans overflow-y-auto custom-scrollbar">
            <button 
              onClick={() => setActiveTab("queue")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm transition-all ${activeTab === 'queue' ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
            >
              <Pill size={18} />
              Script Queue
            </button>
            <button 
              onClick={() => setActiveTab("inventory")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm transition-all ${activeTab === 'inventory' ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
            >
              <Activity size={18} />
              Drug Inventory
            </button>
          </nav>
          <div className="p-6 border-t border-white/5 shrink-0 bg-brand-navy/50">
            <div className="flex items-center gap-3 mb-4 px-2">
               <div className="h-8 w-8 rounded-full bg-brand-teal/10 border border-brand-teal/20 flex items-center justify-center text-brand-teal font-black text-xs">
                  {user?.full_name?.charAt(0) || 'P'}
               </div>
               <div className="min-w-0">
                  <p className="text-[10px] font-black text-white truncate leading-none mb-1 uppercase tracking-tighter">
                    {user?.full_name || 'Pharmacist'}
                  </p>
                  <p className="text-[8px] text-slate-500 font-bold uppercase tracking-widest leading-none">
                    Rx Fulfillment
                  </p>
               </div>
            </div>
            <button onClick={onLogout} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-white text-[10px] font-black transition border border-white/10 font-sans">
              <LogOut size={14} /> SIGN OUT
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
          <header className="shrink-0 z-20 flex items-center justify-between border-b border-slate-100 bg-white px-8 py-5 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="rounded-2xl bg-brand-teal/10 p-3 text-brand-teal border border-brand-teal/20 flex items-center justify-center shadow-sm">
                <Pill size={24} />
              </div>
              <div>
                <h1 className="text-xl font-black tracking-tight text-brand-navy flex items-center gap-2">Ma'ida Rx Dispensation</h1>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans leading-none mt-1">Prescription Fulfillment & Stock Control</p>
              </div>
            </div>
          </header>

          <main className="max-w-7xl w-full mx-auto p-4 md:p-6 flex-1 overflow-hidden relative">
            {msg && (
              <div className={`mb-4 p-4 rounded-xl font-bold text-sm flex items-center gap-3 border shadow-xs ${msg.type === 'error' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                <CheckCircle size={18} />
                <span>{msg.text}</span>
              </div>
            )}

            {activeTab === "queue" ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch h-full overflow-hidden">
                {/* Left side: Queue of pending prescriptions */}
                <div className="lg:col-span-4 bg-white border border-slate-200 rounded-3xl p-5 shadow-xs flex flex-col h-[calc(100vh-200px)]">
                  <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                       <Pill size={14} className="text-brand-teal" /> Prescription Queue
                    </h3>
                    <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full text-[9px] font-black">{prescriptions.length} pending</span>
                  </div>
                  
                  <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 custom-scrollbar">
                    {loading ? (
                      <div className="py-10 text-center animate-pulse">
                         <RefreshCw className="mx-auto animate-spin text-slate-300 mb-2" size={20} />
                         <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Scanning Cloud Registry...</p>
                      </div>
                    ) : prescriptions.length === 0 ? (
                      <div className="py-10 text-center bg-slate-50 border border-slate-100 rounded-2xl">
                         <p className="text-xs text-slate-400 font-bold">Queue is currently empty</p>
                      </div>
                    ) : (
                      prescriptions.map((ptGroup) => (
                        <button
                          key={ptGroup.id}
                          onClick={() => handleSelectGroup(ptGroup)}
                          className={`w-full group text-left p-4 rounded-2xl border transition-all duration-200 ${
                            selectedVisitRx?.id === ptGroup.id 
                              ? "bg-brand-navy border-brand-navy shadow-lg shadow-brand-navy/10 translate-x-1" 
                              : "bg-white border-slate-150 hover:border-brand-teal hover:bg-slate-50 shadow-sm"
                          }`}
                        >
                          <div className="flex justify-between items-start mb-1.5">
                            <span className={`text-[9px] px-2 py-0.5 rounded-md font-black uppercase tracking-tighter ${
                              selectedVisitRx?.id === ptGroup.id ? 'bg-brand-teal text-white' : 'bg-slate-100 text-slate-500'
                            }`}>
                              Visit #{ptGroup.id.toString().slice(-4)}
                            </span>
                            <span className={`text-[9px] font-bold ${selectedVisitRx?.id === ptGroup.id ? 'text-slate-400' : 'text-slate-400'}`}>
                              {new Date(ptGroup.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <h4 className={`text-sm font-black font-sans leading-tight ${selectedVisitRx?.id === ptGroup.id ? 'text-white' : 'text-slate-900'}`}>
                            {ptGroup.patient?.full_name}
                          </h4>
                          <p className={`text-[10px] mt-1 font-semibold flex items-center gap-1 ${selectedVisitRx?.id === ptGroup.id ? 'text-slate-400' : 'text-slate-500'}`}>
                            Dr. {ptGroup.doctor?.full_name || 'N/A'} • {ptGroup.rxes.length} items
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* Right side: Selected Dispensation Logic */}
                <div className="lg:col-span-8 bg-white border border-slate-200 rounded-3xl shadow-xs flex flex-col h-[calc(100vh-200px)] overflow-hidden relative">
                  {selectedVisitRx ? (
                    <form onSubmit={handleDispenseAll} className="flex flex-col h-full bg-white relative">
                      <div className="px-7 py-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/30">
                        <div className="text-left">
                          <h3 className="text-base font-black text-slate-900 tracking-tight leading-tight">Medications Reconciliation</h3>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Patient: {selectedVisitRx.patient?.full_name} ({selectedVisitRx.patient?.mrn || 'No MRN'})</p>
                        </div>
                        <div className="flex items-center gap-2">
                           <button type="button" onClick={() => setSelectedVisitRx(null)} className="p-2.5 rounded-xl hover:bg-slate-100 text-slate-400 transition border border-slate-100 bg-white">
                              <X size={18} />
                           </button>
                        </div>
                      </div>

                      <div className="flex-1 overflow-y-auto p-7 pt-5 custom-scrollbar">
                         <div className="space-y-4 text-left">
                            <h4 className="text-[10px] uppercase font-black text-slate-450 tracking-wider flex items-center gap-1.5 pb-1 border-b border-slate-100">
                               <span>📋 Prescription Items Reconciliation Panel</span>
                               <span className="bg-slate-100 border border-slate-200 text-slate-705 px-1.5 rounded text-[8px] font-mono font-black lowercase shrink-0">{dispenseItems.length} scripts to verify</span>
                            </h4>
                            
                            <div className="space-y-3.5">
                              {dispenseItems.map((item, index) => {
                                const isOutOfStock = item.stock_quantity <= 0;
                                
                                return (
                                  <div 
                                    key={item.id} 
                                    className={`p-4 rounded-2xl border transition-all duration-250 ${
                                      item.action === 'dispense' 
                                        ? "bg-emerald-50/15 border-slate-200" 
                                        : item.action === 'unavailable' 
                                          ? "bg-rose-50/20 border-rose-150" 
                                          : "bg-slate-50/40 border-slate-150 opacity-80"
                                    }`}
                                  >
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3.5">
                                      <div className="text-left space-y-0.5">
                                        <span className="text-xs font-black text-slate-900 block font-sans">{item.medication_name}</span>
                                        <span className="text-[10px] text-slate-400 font-semibold font-mono tracking-tight block leading-normal">
                                          {item.rx.dosage || "N/A"} • Route: {item.rx.route || "PO"} • Freq: {item.rx.frequency || "QD"} ({item.rx.duration || 5} days)
                                        </span>
                                      </div>
                                      
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tight font-mono border ${
                                          isOutOfStock 
                                            ? 'bg-rose-50 text-rose-700 border-rose-150' 
                                            : item.stock_quantity < 10 
                                              ? 'bg-amber-50 text-amber-700 border-amber-150 animate-pulse' 
                                              : 'bg-emerald-50 text-emerald-700 border-emerald-150'
                                        }`}>
                                          {isOutOfStock ? `OUT OF STOCK: 0` : `STOCK IN-STORE: ${item.stock_quantity}`}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-3.5 border-t border-slate-100/60 font-sans">
                                      <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl border border-slate-205">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const updated = [...dispenseItems];
                                            updated[index].action = 'dispense';
                                            updated[index].dispensed_qty = Math.min(item.prescribed_qty, item.stock_quantity);
                                            setDispenseItems(updated);
                                          }}
                                          disabled={isOutOfStock}
                                          className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition ${
                                            item.action === 'dispense' 
                                              ? 'bg-emerald-600 border border-emerald-705 text-white shadow-2xs' 
                                              : 'text-slate-500 hover:text-slate-805 disabled:opacity-40'
                                          }`}
                                        >
                                          Dispense
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const updated = [...dispenseItems];
                                            updated[index].action = 'unavailable';
                                            updated[index].dispensed_qty = 0;
                                            setDispenseItems(updated);
                                          }}
                                          className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition ${
                                            item.action === 'unavailable' 
                                              ? 'bg-rose-600 border border-rose-705 text-white shadow-2xs' 
                                              : 'text-slate-500 hover:text-slate-805'
                                          }`}
                                        >
                                          OutOfStock
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const updated = [...dispenseItems];
                                            updated[index].action = 'skip';
                                            updated[index].dispensed_qty = 0;
                                            setDispenseItems(updated);
                                          }}
                                          className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition ${
                                            item.action === 'skip' 
                                              ? 'bg-slate-700 border border-slate-800 text-white shadow-2xs' 
                                              : 'text-slate-500 hover:text-slate-805'
                                          }`}
                                        >
                                          Skip
                                        </button>
                                      </div>

                                      <div className="flex items-center gap-3.5 pr-1 shrink-0 font-sans text-right">
                                        {item.action === 'dispense' ? (
                                          <div className="flex items-center gap-3 text-right">
                                            <div className="text-right space-y-0.5">
                                              <span className="block text-[8px] uppercase tracking-wider font-extrabold text-slate-400">Dispense Qty</span>
                                              <div className="flex items-center gap-1.5">
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const updated = [...dispenseItems];
                                                    updated[index].dispensed_qty = Math.max(1, item.dispensed_qty - 1);
                                                    setDispenseItems(updated);
                                                  }}
                                                  className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-205 flex items-center justify-center font-bold text-slate-700 transition active:scale-90"
                                                >
                                                  -
                                                </button>
                                                <input
                                                  type="number"
                                                  min="1"
                                                  max={item.stock_quantity}
                                                  value={item.dispensed_qty}
                                                  onChange={(e) => {
                                                    const entered = parseInt(e.target.value) || 0;
                                                    const updated = [...dispenseItems];
                                                    updated[index].dispensed_qty = Math.min(Math.max(0, entered), item.stock_quantity);
                                                    setDispenseItems(updated);
                                                  }}
                                                  className="w-12 text-center bg-white border border-slate-205 rounded-lg px-1.5 py-0.5 text-xs font-black font-mono focus:ring-1 focus:ring-emerald-500 outline-none"
                                                />
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const updated = [...dispenseItems];
                                                    updated[index].dispensed_qty = Math.min(item.stock_quantity, item.dispensed_qty + 1);
                                                    setDispenseItems(updated);
                                                  }}
                                                  className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-205 flex items-center justify-center font-bold text-slate-700 transition active:scale-90"
                                                >
                                                  +
                                                </button>
                                              </div>
                                            </div>

                                            <div className="text-right space-y-0.5 pl-2 border-l border-slate-200">
                                              <span className="block text-[8px] uppercase tracking-wider font-extrabold text-slate-400">Price/u</span>
                                              <strong className="text-xs font-extrabold text-slate-900 font-mono">${item.unit_price.toFixed(2)}</strong>
                                              <p className="text-[10px] font-black text-emerald-850 font-mono leading-none">${(item.unit_price * item.dispensed_qty).toFixed(2)}</p>
                                            </div>
                                          </div>
                                        ) : item.action === 'unavailable' ? (
                                          <span className="text-[9px] font-black text-rose-600 bg-rose-50 px-2 py-1 rounded-lg border border-rose-105 uppercase tracking-wide">
                                            ⚠️ Notified Doc
                                          </span>
                                        ) : (
                                          <span className="text-[9px] font-extrabold text-slate-455 bg-slate-100 px-2 py-1 rounded-lg border border-slate-200 uppercase tracking-wide">
                                            🚫 Skipped ($0.00)
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                         </div>
                      </div>

                      <div className="border-t border-slate-100 pt-5 mt-5 flex flex-col md:flex-row justify-between items-center gap-5 shrink-0 bg-slate-50/50 -mx-6 -mb-6 p-6 rounded-b-3xl mt-auto">
                        <div className="text-left font-sans flex-1 min-w-[200px]">
                          <p className="text-[8px] uppercase font-black text-slate-400 tracking-wider">Settlement Summary</p>
                          <div className="flex flex-col gap-3 mt-1.5">
                            <div className="flex items-baseline gap-2">
                              <span className="text-xs font-semibold text-slate-500">Grand Total Settle:</span>
                              <strong className="text-xl font-black font-mono text-emerald-750">
                                ${dispenseItems.reduce((acc, item) => item.action === 'dispense' ? acc + (item.unit_price * item.dispensed_qty) : acc, 0).toFixed(2)}
                              </strong>
                            </div>
                            {paymentMethods.length > 0 ? (
                              <div className="flex items-center gap-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">Pay Via:</label>
                                <select 
                                  value={selectedPaymentMethod}
                                  onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                                  className="bg-white border border-slate-200 rounded-lg py-1.5 px-3 text-[11px] font-bold text-slate-700 outline-none focus:ring-1 focus:ring-emerald-500 shadow-sm"
                                >
                                  {paymentMethods.map(m => (
                                    <option key={m.id} value={m.name}>{m.name}</option>
                                  ))}
                                </select>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">Pay Via:</label>
                                <select 
                                  value={selectedPaymentMethod}
                                  onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                                  className="bg-white border border-slate-200 rounded-lg py-1.5 px-3 text-[11px] font-bold text-slate-700 outline-none focus:ring-1 focus:ring-emerald-500 shadow-sm"
                                >
                                  <option value="Cash">Cash (USD)</option>
                                  <option value="EVC Plus">EVC Plus</option>
                                  <option value="Zaad">Zaad</option>
                                </select>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSelectedVisitRx(null)}
                            className="px-4.5 py-2.5 text-xs font-extrabold border border-slate-205 rounded-xl bg-white hover:bg-slate-50 transition cursor-pointer text-slate-700"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={dispensing || dispenseItems.length === 0}
                            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl text-xs transition flex items-center gap-1.5 active:scale-95 disabled:opacity-50 cursor-pointer shadow-md shadow-emerald-50"
                          >
                            {dispensing ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                            <span>Log Dispensation & Close Visit</span>
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <div className="flex-1 bg-white p-12 flex flex-col items-center justify-center text-center h-full">
                      <div className="h-20 w-20 bg-slate-50 border border-slate-150 rounded-full flex items-center justify-center text-slate-400 mb-6 animate-pulse">
                        <Pill size={40} />
                      </div>
                      <h3 className="font-extrabold text-slate-805 text-lg">Ma'ida Rx Dispensing Console</h3>
                      <p className="text-xs text-slate-400 font-bold max-w-sm mt-2 leading-relaxed">
                        Please select a patient from the session queue on the left to review their medications, check store inventory levels, and finalize the dispensation records.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-[32px] p-6 shadow-xs flex flex-col h-[calc(100vh-200px)] overflow-hidden font-sans">
                 <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
                    <div>
                        <h2 className="text-base font-black text-slate-900 leading-none mb-1">Medications Inventory Management</h2>
                        <p className="text-[10px] text-slate-400 font-black tracking-widest uppercase">Stock tracking & pricing ledger</p>
                    </div>
                    <button 
                      disabled={!hasEditAccess}
                      onClick={() => setShowAddStock(true)}
                      className="px-5 py-2.5 bg-brand-navy hover:bg-slate-800 text-white rounded-xl text-xs font-black shadow-sm transition active:scale-95 flex items-center gap-2 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed border"
                    >
                      {hasEditAccess ? <Plus size={14} /> : <Lock size={14} />}
                      <span>Add New Medication</span>
                    </button>
                 </div>

                 {!hasEditAccess && (
                   <div className="mb-4 bg-amber-50/50 border border-amber-200 rounded-2xl p-4.5 flex gap-3 text-left">
                     <div className="bg-amber-100 border border-amber-200/60 rounded-xl p-2 h-fit text-amber-700 shrink-0">
                       <Lock size={16} />
                     </div>
                     <div className="space-y-0.5">
                       <p className="text-xs font-black text-amber-850 uppercase tracking-wider">Read-Only View Enabled</p>
                       <p className="text-[11px] text-amber-700/95 font-bold leading-relaxed">
                         Only administrators or authorized Pharmacists with explicit delegated permissions can modify stock levels or register new pharmaceuticals.
                       </p>
                     </div>
                   </div>
                 )}

                 <div className="flex-1 overflow-y-auto custom-scrollbar">
                   {invLoading ? (
                     <div className="py-20 text-center animate-pulse">
                        <RefreshCw className="mx-auto animate-spin text-slate-300" size={32} />
                     </div>
                   ) : (
                     <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 pb-4 px-1 text-left">
                       {inventory.length === 0 ? (
                         <div className="col-span-full py-20 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[32px] flex flex-col items-center justify-center text-slate-400">
                           <Package size={40} className="mb-2 opacity-20" />
                           <p className="text-sm font-bold">No items found in system inventory</p>
                         </div>
                       ) : (
                         inventory.map((med) => {
                           const isLow = med.stock_quantity < 10;
                           const isOut = med.stock_quantity <= 0;
                           return (
                             <div key={med.id} className="border border-slate-150 rounded-2xl p-4 bg-white hover:bg-slate-50 hover:shadow-md transition-all group flex flex-col justify-between">
                               <div className="text-left">
                                   <div className="flex justify-between items-start mb-2">
                                     <h3 className="font-black text-slate-900 text-sm leading-tight pr-2">{med.medication_name}</h3>
                                     <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter shrink-0 ${isOut ? 'bg-rose-100 text-rose-700' : isLow ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                       {isOut ? 'Empty' : isLow ? 'Low' : 'In Stock'}
                                     </span>
                                   </div>
                                   <div className="grid grid-cols-2 gap-3 mt-4 text-left">
                                     <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                                         <p className="text-[8px] font-black text-slate-455 uppercase tracking-widest mb-1 leading-none">Stock At Hand</p>
                                         <p className={`text-lg font-black font-mono leading-none ${isOut ? 'text-rose-600' : 'text-slate-800'}`}>{med.stock_quantity}</p>
                                     </div>
                                     <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                                         <p className="text-[8px] font-black text-slate-455 uppercase tracking-widest mb-1 leading-none">Selling Rate</p>
                                         <p className="text-lg font-black text-slate-800 font-mono leading-none">${parseFloat(med.unit_price).toFixed(2)}</p>
                                     </div>
                                   </div>
                               </div>

                               <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
                                   <input 
                                     type="number" 
                                     placeholder="+ Qty"
                                     disabled={!hasEditAccess}
                                     className="w-20 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold font-sans outline-none focus:ring-1 focus:ring-brand-teal transition-all disabled:opacity-50"
                                     id={`refill-${med.id}`}
                                   />
                                   <button 
                                     disabled={!hasEditAccess}
                                     onClick={() => {
                                       const input = document.getElementById(`refill-${med.id}`);
                                       if (input && input.value) {
                                         handleUpdateStock(med.id, med.stock_quantity, input.value);
                                         input.value = "";
                                       }
                                     }}
                                     className="flex-1 bg-brand-navy hover:bg-slate-800 text-white rounded-xl py-2 text-[10px] font-black uppercase tracking-wider transition active:scale-[0.98] disabled:opacity-50"
                                   >
                                     Update Level
                                   </button>
                               </div>
                             </div>
                           );
                         })
                       )}
                     </div>
                   )}
                 </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </React.Fragment>
  );
}

// ---------------- 3. RADIOLOGY TECHNICIAN DIAGNOSTICS DASHBOARD ----------------------
export function RadiologyDashboard({ user, onLogout, onProfileUpdate }) {
  const [radOrders, setRadOrders] = useState([]);
  const [selectedVisitGroup, setSelectedVisitGroup] = useState(null);
  const [loading, setLoading] = useState(false);
  const [processModalOpen, setProcessModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reportData, setReportData] = useState({ findings: "", image_url: "", template: "" });
  const [msg, setMsg] = useState(null);
  
  useEffect(() => {
    fetchRadQueue();
    const channel = supabase
      .channel("rad-orders-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "radiology_orders" }, () => fetchRadQueue())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchRadQueue = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("radiology_orders")
        .select("*, visit:visits(*, patient:patients(*), doctor:users(*))")
        .neq('status', 'Results Ready')
        .order("created_at", { ascending: false });

      if (error) throw error;

      const groups = {};
      (data || []).forEach((order) => {
        const visitId = order.visit_id;
        if (!groups[visitId]) {
          const visitObj = Array.isArray(order.visit) ? order.visit[0] : order.visit;
          groups[visitId] = {
            id: visitId,
            patient: visitObj?.patient || { full_name: "Unknown Patient" },
            doctor: visitObj?.doctor,
            created_at: order.created_at,
            orders: []
          };
        }
        groups[visitId].orders.push(order);
      });
      setRadOrders(Object.values(groups));
    } catch (err) {
      console.error("Radiology orders fetch failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const reportTemplates = {
    "Chest": {
      findings: "Normal heart size and mediastinal contours. Lungs are clear without focal consolidation, effusion, or pneumothorax. Bony structures are intact.",
      suggestions: ["Normal", "Infiltrates present", "Cardiomegaly detected", "Pleural effusion"]
    },
    "Pelvic": {
      findings: "Pelvic organs appear normal in size and echogenicity. No free fluid in the Douglas pouch. Bladder is well distended with smooth walls.",
      suggestions: ["Normal", "Cyst detected", "Fibroids observed", "Free fluid present"]
    }
  };

  const handleSubmitReport = async (visitId) => {
    if (!reportData.findings.trim()) {
      setMsg({ type: "error", text: "Please enter clinical findings before submitting." });
      return;
    }

    setSaving(true);
    setMsg(null);
    console.log("Submitting radiology report for Visit ID:", visitId);

    try {
      // 1. Update EVERY radiology order for this visit that isn't already completed and has been paid
      const { data: updateData, error: updateError } = await supabase
        .from("radiology_orders")
        .update({
          status: 'Results Ready',
          findings: reportData.findings,
          image_url: reportData.image_url,
          technician_id: user.id,
          completed_at: new Date().toISOString()
        })
        .eq('visit_id', visitId)
        .eq('payment_status', 'Paid')
        .neq('status', 'Results Ready'); // Capture anything that isn't finished

      if (updateError) {
        console.error("Update Error:", updateError);
        throw updateError;
      }

      // 2. Update parent visit status to 'Results Ready for Review'
      const { error: visitError } = await supabase
        .from("visits")
        .update({ 
          status: 'Results Ready for Review',
          returned_at: new Date().toISOString()
        })
        .eq('id', visitId);

      if (visitError) {
        console.error("Visit Status Update Error:", visitError);
        throw visitError;
      }

      // 3. Log activity for clinical tracing
      await supabase.from("activity_logs").insert([{
        user_id: user.id,
        action: "Radiology Report Submitted",
        details: `Report finalized for visit ${visitId}. Findings truncated: ${reportData.findings.substring(0, 50)}...`
      }]);

      setMsg({ type: "success", text: "Radiology report submitted! Patient has been returned to the doctor." });
      
      // Cleanup
      setReportData({ findings: "", image_url: "", template: "" });
      setProcessModalOpen(false);
      fetchRadQueue();
    } catch (err) {
      console.error("Submission crash:", err);
      setMsg({ type: "error", text: "Submission failed: " + (err.message || "Unknown Error") });
    } finally {
      setSaving(false);
    }
  };

  const handleTemplateChange = (templateKey) => {
    if (reportTemplates[templateKey]) {
      setReportData({
        ...reportData,
        template: templateKey,
        findings: reportTemplates[templateKey].findings
      });
    } else {
      setReportData({ ...reportData, template: "", findings: "" });
    }
  };

  return (
    <div className="min-h-screen bg-brand-bg text-brand-navy font-sans flex antialiased overflow-hidden">
      
      {/* SIDEBAR - Maida Branded Radiology Portal */}
      <aside className="w-64 bg-brand-navy text-slate-400 hidden lg:flex flex-col shrink-0 no-print sticky top-0 h-screen z-20 border-r border-white/5 shadow-2xl">
        <div className="p-8 pb-6 flex flex-col items-center border-b border-white/5 shrink-0">
          <img src="/logo.jpg" alt="Maida Logo" className="h-16 w-auto mb-2" referrerPolicy="no-referrer" />
          <p className="text-[10px] font-black text-brand-teal uppercase tracking-[0.2em]">Radiology Hub</p>
          <p className="text-[8px] font-bold text-slate-500 italic mt-1 leading-tight text-center">
            "Caafimaadkaaga, Waa Mudnaanteenna Koowaad."
          </p>
        </div>
        <nav className="flex-1 py-8 px-4 space-y-1.5 font-sans overflow-y-auto custom-scrollbar">
          <button 
            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm bg-brand-teal text-white shadow-lg shadow-brand-teal/20 transition-all"
          >
            <Activity size={18} />
            Imaging Queue
          </button>
          <button 
            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm text-slate-400 hover:bg-white/5 hover:text-white transition-all font-sans"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={18} />
            Settings
          </button>
        </nav>

        <div className="p-6 border-t border-white/5 shrink-0 bg-brand-navy/50">
          <div className="flex items-center gap-3 mb-4 px-2">
             <div className="h-8 w-8 rounded-full bg-brand-teal/10 border border-brand-teal/20 flex items-center justify-center text-brand-teal font-black text-xs">
                {user?.full_name?.charAt(0) || 'D'}
             </div>
             <div className="min-w-0">
                <p className="text-[10px] font-black text-white truncate leading-none mb-1 uppercase tracking-tighter">
                  {user?.full_name || 'Radiologist'}
                </p>
                <p className="text-[8px] text-slate-500 font-bold uppercase tracking-widest leading-none">
                  Diagnostic PACS
                </p>
             </div>
          </div>
          <button onClick={onLogout} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-white text-[10px] font-black transition border border-white/10 font-sans">
            <LogOut size={14} /> SIGN OUT
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        <header className="shrink-0 z-20 flex items-center justify-between border-b border-slate-100 bg-white px-8 py-5 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-brand-teal/10 p-3 text-brand-teal border border-brand-teal/20 flex items-center justify-center shadow-sm">
              <Activity size={24} />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-brand-navy flex items-center gap-3">
                Radiology & Imaging
                <span className="rounded-full bg-slate-50 border border-slate-100 px-3 py-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  RAAJADADA
                </span>
              </h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans leading-none mt-1">Diagnostic Imaging Services Platform</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={fetchRadQueue} className="text-xs bg-white border border-slate-200 px-4 py-2 rounded-xl font-black text-slate-600 flex items-center gap-2 hover:bg-slate-50 transition active:scale-95">
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh List
            </button>
            <button
               onClick={onLogout}
               className="lg:hidden p-2 rounded-xl bg-slate-50 text-slate-400 hover:text-rose-500 border border-slate-100 transition"
            >
               <LogOut size={20} />
            </button>
          </div>
        </header>
        <main className="p-8 overflow-y-auto">
          <div className="flex items-center justify-between mb-8">
            <div className="space-y-1">
              <h2 className="text-sm font-black text-brand-navy uppercase tracking-widest">Inbound Diagnostic Request Stream</h2>
              <p className="text-xs text-slate-400 font-bold">Total Studies Pending: {radOrders.length}</p>
            </div>
          </div>
          <div className="bg-white border border-slate-100 rounded-[32px] p-2 shadow-sm overflow-hidden">
            {radOrders.length === 0 ? <div className="py-20 flex flex-col items-center justify-center text-slate-300 font-black uppercase text-xs tracking-widest bg-slate-50/50 rounded-[28px]"><Activity size={40} className="mb-4 opacity-10" />No imaging orders in queue</div> : 
            radOrders.map(gp => {
            const locked = (gp.orders || []).every(o => o.payment_status === "Pending Payment");
            return (
              <div key={gp.id} className={`border-b last:border-0 p-4 flex justify-between items-center hover:bg-slate-50 transition ${locked ? "opacity-75" : ""}`}>
                <div className="flex items-start gap-3">
                  <div className={`mt-0.5 p-2 rounded-xl flex items-center justify-center shrink-0 ${
                    locked ? 'bg-slate-100 text-slate-400' : 'bg-violet-100 text-violet-600'
                  }`}>
                    {locked ? <Lock size={16} /> : <FileText size={16} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-900">{gp.patient?.full_name || "N/A"}</p>
                      {(() => {
                        const hasUnpaid = (gp.orders || []).some(o => o.payment_status === "Pending Payment");
                        return (
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md uppercase border ${
                            locked 
                              ? "bg-amber-50 text-amber-700 border-amber-250 animate-pulse" 
                              : hasUnpaid
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-250"
                          }`}>
                            {locked ? "UNPAID (LOCKED)" : hasUnpaid ? "PARTIALLY PAID" : "PAID"}
                          </span>
                        );
                      })()}
                    </div>
                    <div className="flex flex-wrap gap-2 mt-1.5">
                      {(gp.orders || []).map(o => {
                        const unpaid = o.payment_status === "Pending Payment";
                        return (
                          <span key={o.id} className={`text-[10px] px-2.5 py-0.5 rounded-full font-black border uppercase flex items-center gap-1 ${
                            unpaid 
                              ? "bg-amber-50 text-amber-750 border-amber-100" 
                              : "bg-violet-50 text-violet-705 border-violet-100"
                          }`}>
                            {unpaid && <Lock size={10} />}
                            {o.test_name}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
                
                {locked ? (
                  <div className="bg-amber-50 text-amber-850 px-4 py-2 border border-amber-200 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2">
                    <Lock size={13} /> PENDING CASHIER PAYMENT
                  </div>
                ) : (
                  <button 
                    onClick={() => { setSelectedVisitGroup(gp); setProcessModalOpen(true); }}
                    className="bg-violet-600 hover:bg-violet-700 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-sm transition active:scale-95"
                  >
                    Process Study
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </main>

      {processModalOpen && selectedVisitGroup && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-6 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="font-black text-xl text-slate-900 leading-tight">Radiology Reporting</h2>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Patient: {selectedVisitGroup.patient?.full_name}</p>
              </div>
              <button onClick={() => setProcessModalOpen(false)} className="text-slate-400 hover:bg-slate-100 p-1 rounded-full"><X size={20}/></button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Select Reporting Template</label>
                <select 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs font-bold outline-none focus:ring-1 focus:ring-violet-500 transition-all"
                  value={reportData.template}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                >
                  <option value="">Manual Entry (No Template)</option>
                  <option value="Chest">Standard Chest X-Ray</option>
                  <option value="Pelvic">Standard Pelvic Ultrasound</option>
                </select>
              </div>

              {reportData.template && reportTemplates[reportData.template] && (
                <div className="flex flex-wrap gap-2">
                  {reportTemplates[reportData.template].suggestions.map(s => (
                    <button 
                      key={s}
                      onClick={() => setReportData({...reportData, findings: reportData.findings + " " + s + "."})}
                      className="text-[10px] bg-violet-50 text-violet-700 px-2 py-1 rounded-lg border border-violet-100 font-bold hover:bg-violet-100 transition"
                    >
                      + {s}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Clinical Findings & Report</label>
                <textarea 
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs font-bold text-slate-800 outline-none focus:ring-1 focus:ring-violet-500 transition-all h-40 resize-none"
                  placeholder="Record detailed radiological findings here..."
                  value={reportData.findings}
                  onChange={(e) => setReportData({...reportData, findings: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Imaging Link (Optional)</label>
                <div className="relative">
                  <UploadCloud size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input 
                    type="text" 
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-xs font-bold text-slate-800 outline-none focus:ring-1 focus:ring-violet-500 transition-all"
                    placeholder="URL to DICOM/JPG scan image..."
                    value={reportData.image_url}
                    onChange={(e) => setReportData({...reportData, image_url: e.target.value})}
                  />
                </div>
              </div>
            </div>

            <div className="mt-8 space-y-2">
              <button 
                onClick={() => handleSubmitReport(selectedVisitGroup.id)}
                disabled={saving || !reportData.findings.trim()}
                className="w-full bg-violet-600 hover:bg-violet-700 text-white font-black py-4 rounded-2xl shadow-lg shadow-violet-100 transition flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95"
              >
                {saving ? <RefreshCw size={18} className="animate-spin" /> : <CheckCircle size={18} />}
                <span>{saving ? "SAVING REPORT..." : "SUBMIT RADIOLOGY REPORT"}</span>
              </button>
              <button 
                onClick={() => setProcessModalOpen(false)}
                className="w-full py-2.5 text-slate-400 font-bold text-xs hover:text-slate-600 transition"
              >
                CANCEL / RETURN
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
