import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient.js';
import { Plus, Trash2, CreditCard, Hash, CheckCircle2, AlertCircle, RefreshCw, Eye, Printer, FileText, Activity, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function PaymentMethodsTerminal() {
  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newMethod, setNewMethod] = useState({ name: '', account_number: '' });
  const [msg, setMsg] = useState(null);
  
  // Reporting states
  const [activeView, setActiveView] = useState('config'); // config, reports
  const [transactions, setTransactions] = useState([]);
  const [txLoading, setTxLoading] = useState(false);
  const [selectedTx, setSelectedTx] = useState(null);

  useEffect(() => {
    fetchMethods();
    if (activeView === 'reports') {
      fetchTransactions();
    }
  }, [activeView]);

  const fetchMethods = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('payment_methods')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setMethods(data || []);
    } catch (err) {
      console.error('Error fetching payment methods:', err);
      setMsg({ type: 'error', text: 'Failed to load payment methods.' });
    } finally {
      setLoading(false);
    }
  };

  const fetchTransactions = async () => {
    setTxLoading(true);
    try {
      // 1. Fetch consultations (Reception)
      const { data: reception } = await supabase
        .from("visits")
        .select("id, amount_paid, payment_method, created_at, patient:patients(full_name, mrn), doctor:users(full_name)")
        .gt("amount_paid", 0)
        .order("created_at", { ascending: false });

      // 2. Fetch general billing (Cashier)
      const { data: invoices } = await supabase
        .from("invoices")
        .select("id, total_amount, payment_method, paid_at, transaction_id, visit:visits(patient:patients(full_name, mrn))")
        .order("paid_at", { ascending: false });

      // 3. Fetch pharmacy transactions
      const { data: pharmacy } = await supabase
        .from("pharmacy_transactions")
        .select("id, amount_paid, payment_method, transaction_date, visit:visits(patient:patients(full_name, mrn))")
        .order("transaction_date", { ascending: false });

      const unified = [
        ...(reception || []).map(p => ({
          id: p.id,
          amount: p.amount_paid,
          method: p.payment_method,
          date: p.created_at,
          source: "Reception / Receipt",
          patient: p.patient?.full_name,
          mrn: p.patient?.mrn,
          details: `Doctor Consultation Fee - ${p.doctor?.full_name || 'N/A'}`
        })),
        ...(invoices || []).map(p => ({
          id: p.id,
          amount: p.total_amount,
          method: p.payment_method,
          date: p.paid_at,
          source: "Cashier (Labs/Rad)",
          patient: p.visit?.patient?.full_name,
          mrn: p.visit?.patient?.mrn,
          details: `Billing Invoice #${p.transaction_id || p.id.split('-')[0].toUpperCase()}`
        })),
        ...(pharmacy || []).map(p => ({
          id: p.id,
          amount: p.amount_paid,
          method: p.payment_method,
          date: p.transaction_date,
          source: "Pharmacy",
          patient: p.visit?.patient?.full_name,
          mrn: p.visit?.patient?.mrn,
          details: "Medication Dispensing Receipt"
        }))
      ].sort((a, b) => new Date(b.date) - new Date(a.date));

      setTransactions(unified);
    } catch (err) {
      console.error("Ledger fetch error:", err);
    } finally {
      setTxLoading(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newMethod.name.trim()) return;
    setAdding(true);
    try {
      const { error } = await supabase
        .from('payment_methods')
        .insert([{ 
          name: newMethod.name.trim(), 
          account_number: newMethod.account_number.trim(),
          is_active: true
        }]);
      if (error) throw error;
      setMsg({ type: 'success', text: 'Payment method added successfully.' });
      setNewMethod({ name: '', account_number: '' });
      fetchMethods();
    } catch (err) {
      console.error('Error adding payment method:', err);
      setMsg({ type: 'error', text: err.message });
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to remove this payment method?')) return;
    try {
      const { error } = await supabase
        .from('payment_methods')
        .delete()
        .eq('id', id);
      if (error) throw error;
      setMsg({ type: 'success', text: 'Payment method removed.' });
      fetchMethods();
    } catch (err) {
      console.error('Error deleting payment method:', err);
      setMsg({ type: 'error', text: 'Failed to remove payment method.' });
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    try {
      const { error } = await supabase
        .from('payment_methods')
        .update({ is_active: !currentStatus })
        .eq('id', id);
      if (error) throw error;
      fetchMethods();
    } catch (err) {
      console.error('Error toggling status:', err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
        <div>
          <h3 className="text-xl font-black text-slate-900 tracking-tight">Financial Hub</h3>
          <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] mt-1">Manage payment channels & audit revenue flow</p>
        </div>
        <div className="flex items-center gap-1 bg-slate-50 p-1.5 rounded-2xl border border-slate-200">
          <button 
             onClick={() => setActiveView('config')}
             className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase transition-all ${activeView === 'config' ? 'bg-white text-indigo-600 shadow-md ring-1 ring-slate-200/50' : 'text-slate-400 hover:text-slate-600'}`}
          >
            Configuration
          </button>
          <button 
             onClick={() => setActiveView('reports')}
             className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase transition-all ${activeView === 'reports' ? 'bg-white text-indigo-600 shadow-md ring-1 ring-slate-200/50' : 'text-slate-400 hover:text-slate-600'}`}
          >
            Transaction Reports
          </button>
        </div>
      </div>

      {activeView === 'config' ? (
        <div className="space-y-6 animate-in fade-in duration-300">
          {msg && (
            <div className={`p-4 rounded-xl flex items-center gap-3 border ${msg.type === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-800' : 'bg-rose-50 border-rose-100 text-rose-800'}`}>
              {msg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <p className="text-xs font-bold">{msg.text}</p>
            </div>
          )}

          {/* Add Form */}
          <form onSubmit={handleAdd} className="bg-slate-50 border border-slate-200 rounded-3xl p-8 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
              <Plus size={80} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-1 flex items-center gap-1.5">
                  <CreditCard size={12} className="text-indigo-500" />
                  Payment Method Name
                </label>
                <input 
                  type="text"
                  required
                  placeholder="e.g. M-Pesa, Zaad, Cash"
                  className="w-full bg-white border border-slate-200 rounded-2xl px-5 py-3.5 text-xs font-black outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 shadow-sm transition-all"
                  value={newMethod.name}
                  onChange={e => setNewMethod({...newMethod, name: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-1 flex items-center gap-1.5">
                  <Hash size={12} className="text-indigo-500" />
                  Merchant / Account Number
                </label>
                <input 
                  type="text"
                  placeholder="e.g. 0634123456"
                  className="w-full bg-white border border-slate-200 rounded-2xl px-5 py-3.5 text-xs font-black outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 shadow-sm transition-all"
                  value={newMethod.account_number}
                  onChange={e => setNewMethod({...newMethod, account_number: e.target.value})}
                />
              </div>
            </div>
            <button 
              type="submit"
              disabled={adding || !newMethod.name}
              className="mt-8 w-full md:w-auto px-10 py-4 bg-slate-900 hover:bg-black text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 disabled:bg-slate-300 shadow-xl shadow-slate-200 active:scale-[0.98]"
            >
              {adding ? <RefreshCw size={16} className="animate-spin" /> : <Plus size={16} />}
              Register New Method
            </button>
          </form>

          {/* Grid List */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {loading && methods.length === 0 ? (
              Array(6).fill(0).map((_, i) => (
                <div key={i} className="h-40 bg-slate-100 rounded-3xl animate-pulse" />
              ))
            ) : methods.length === 0 ? (
              <div className="col-span-full py-24 text-center bg-white border border-dashed border-slate-200 rounded-[40px] flex flex-col items-center gap-4">
                <div className="h-20 w-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-200">
                  <CreditCard size={40} />
                </div>
                <p className="text-sm font-black text-slate-300 uppercase tracking-[0.2em]">No Active Payment Methods Recorded</p>
              </div>
            ) : (
              methods.map(method => (
                <div key={method.id} className="bg-white border border-slate-100 shadow-md rounded-[32px] p-6 hover:shadow-xl hover:border-indigo-100 transition-all group relative overflow-hidden">
                  <div className={`absolute top-0 right-0 w-32 h-32 -mr-16 -mt-16 rounded-full blur-3xl opacity-10 transition-opacity ${method.is_active ? 'bg-indigo-500' : 'bg-slate-500'}`}></div>
                  
                  <div className="flex justify-between items-start mb-6">
                    <div className={`p-3.5 rounded-2xl transition-colors ${method.is_active ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-400'}`}>
                      <CreditCard size={24} />
                    </div>
                    <div className="flex items-center gap-3">
                      <button 
                        onClick={() => toggleStatus(method.id, method.is_active)}
                        className={`text-[9px] font-black uppercase px-3 py-1.5 rounded-xl border transition-all active:scale-95 ${method.is_active ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-400 border-slate-100'}`}
                      >
                        {method.is_active ? 'Online' : 'Offline'}
                      </button>
                      <button 
                        onClick={() => handleDelete(method.id)}
                        className="p-2.5 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all opacity-0 group-hover:opacity-100 focus:opacity-100"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                  
                  <h4 className="text-base font-black text-slate-900 uppercase tracking-tight">{method.name}</h4>
                  <p className="text-xs text-slate-400 font-bold font-mono mt-1.5 flex items-center gap-2">
                    <Hash size={12} className="opacity-50" />
                    {method.account_number || 'No Merchant ID Set'}
                  </p>
                  
                  <div className="mt-8 pt-6 border-t border-slate-50 flex items-center justify-between text-[10px] font-black text-slate-300 uppercase tracking-widest font-sans">
                    <span>Activated: {new Date(method.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6 animate-in fade-in duration-300">
           <div className="bg-white border border-slate-200 rounded-[32px] shadow-sm overflow-hidden min-h-[500px]">
              <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <h4 className="text-lg font-black text-slate-900">Hospital Central Ledger</h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Cross-department financial audit trail</p>
                </div>
                <button 
                  onClick={fetchTransactions}
                  className="flex items-center gap-2 px-5 py-3 bg-white border border-slate-200 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 transition shadow-sm"
                >
                   <RefreshCw size={14} className={txLoading ? "animate-spin" : ""} /> Update Ledger
                </button>
              </div>

              <div className="overflow-x-auto">
                 <table className="w-full text-left text-sm whitespace-nowrap">
                   <thead className="bg-slate-100/50 text-slate-500 font-black uppercase text-[10px] tracking-widest border-b border-slate-200">
                     <tr>
                       <th className="px-8 py-5">Value-Date</th>
                       <th className="px-8 py-5 text-center">Collection Point</th>
                       <th className="px-8 py-5">Primary Subject</th>
                       <th className="px-8 py-5">Method</th>
                       <th className="px-8 py-5 text-right">Amount</th>
                       <th className="px-8 py-5 text-center">Actions</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50 bg-white">
                      {txLoading && transactions.length === 0 ? (
                        Array(5).fill(0).map((_, i) => (
                           <tr key={i}>
                             <td colSpan="6" className="px-8 py-4"><div className="h-10 bg-slate-50 rounded-xl animate-pulse" /></td>
                           </tr>
                        ))
                      ) : transactions.map((t, idx) => (
                         <tr key={idx} className="group hover:bg-slate-50/50 transition-colors">
                           <td className="px-8 py-5">
                             <p className="text-[11px] font-black text-slate-900 uppercase">{new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric'})}</p>
                             <p className="text-[10px] font-bold text-slate-400 font-mono mt-0.5">{new Date(t.date).toLocaleTimeString()}</p>
                           </td>
                           <td className="px-8 py-5 text-center">
                              <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-tight border ${
                                t.source === "Reception / Receipt" ? "bg-cyan-50 text-cyan-700 border-cyan-100" :
                                t.source === "Pharmacy" ? "bg-amber-50 text-amber-700 border-amber-100" :
                                "bg-indigo-50 text-indigo-700 border-indigo-100"
                              }`}>
                                {t.source}
                              </span>
                           </td>
                           <td className="px-8 py-5">
                              <p className="text-[11px] font-black text-slate-900 uppercase truncate max-w-[200px]">{t.patient || "System Entry"}</p>
                              <p className="text-[10px] font-bold text-indigo-500 font-mono mt-0.5">ID: {t.mrn || "N/A"}</p>
                           </td>
                           <td className="px-8 py-5">
                              <p className="text-[11px] font-black text-slate-600 uppercase flex items-center gap-1.5">
                                <CreditCard size={12} className="text-slate-300" />
                                {t.method || "Cash"}
                              </p>
                           </td>
                           <td className="px-8 py-5 text-right font-mono font-black text-slate-950 text-base">
                              ${Number(t.amount || 0).toFixed(2)}
                           </td>
                           <td className="px-8 py-5 text-center">
                              <button 
                                onClick={() => setSelectedTx(t)}
                                className="p-2.5 bg-slate-100 text-slate-500 hover:bg-slate-900 hover:text-white rounded-xl transition-all shadow-sm"
                              >
                                <Eye size={16} />
                              </button>
                           </td>
                         </tr>
                      ))}
                      {!txLoading && transactions.length === 0 && (
                        <tr>
                           <td colSpan="6" className="py-24 text-center">
                              <p className="text-xs font-black text-slate-300 uppercase tracking-widest">No Incoming Collections Found</p>
                           </td>
                        </tr>
                      )}
                   </tbody>
                 </table>
              </div>
           </div>
        </div>
      )}

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedTx && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[2000] p-4">
             <motion.div 
               initial={{ scale: 0.9, opacity: 0 }}
               animate={{ scale: 1, opacity: 1 }}
               exit={{ scale: 0.9, opacity: 0 }}
               className="bg-white rounded-[40px] w-full max-w-lg shadow-2xl overflow-hidden border border-slate-100"
             >
                <div className="p-8 border-b border-slate-50 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
                      <FileText size={20} />
                    </div>
                    <h3 className="text-lg font-black text-slate-900 uppercase">Audit Entry Details</h3>
                  </div>
                  <button onClick={() => setSelectedTx(null)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400">
                    <X size={24} />
                  </button>
                </div>

                <div className="p-10 space-y-8">
                   <div className="text-center space-y-2">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Transaction Nominal Value</p>
                      <p className="text-5xl font-black text-slate-950 font-mono tracking-tighter">${Number(selectedTx.amount).toFixed(2)}</p>
                      <div className="pt-4 flex items-center justify-center gap-2">
                        <span className="px-3 py-1.5 bg-emerald-100 text-emerald-700 text-[9px] font-black uppercase rounded-full border border-emerald-200 flex items-center gap-1">
                          <CheckCircle2 size={12} /> Post-Collection Clear
                        </span>
                      </div>
                   </div>

                   <div className="bg-slate-50 rounded-[28px] p-8 space-y-5 border border-slate-100">
                      <div className="flex justify-between items-center text-xs font-black uppercase tracking-tight">
                        <span className="text-slate-400">Point of Sale</span>
                        <span className="text-slate-900">{selectedTx.source}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs font-black uppercase tracking-tight">
                        <span className="text-slate-400">Ledger Subject</span>
                        <span className="text-slate-900">{selectedTx.patient || "Internal System"}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs font-black uppercase tracking-tight">
                        <span className="text-slate-400">Identity ID</span>
                        <span className="text-indigo-600 font-mono">{selectedTx.mrn || "SYSTEM-BYPASS"}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs font-black uppercase tracking-tight">
                        <span className="text-slate-400">Payment Relay</span>
                        <span className="text-slate-900">{selectedTx.method || "Cash Only"}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs font-black uppercase tracking-tight pt-5 border-t border-slate-200/50">
                        <span className="text-slate-400">Internal Reference</span>
                        <span className="text-slate-500 italic lowercase">{selectedTx.details}</span>
                      </div>
                   </div>

                   <button 
                    onClick={() => window.print()}
                    className="w-full py-5 bg-slate-950 hover:bg-black text-white rounded-3xl text-xs font-black uppercase tracking-[0.2em] transition-all shadow-2xl active:scale-95 flex items-center justify-center gap-3"
                   >
                     <Printer size={18} /> Print Voucher
                   </button>
                </div>
             </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
