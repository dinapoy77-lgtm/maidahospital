import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient.js';
import { 
  DollarSign, 
  Stethoscope, 
  RotateCw, 
  CheckCircle,
  AlertCircle,
  Search,
  Edit2,
  Save
} from 'lucide-react';

export default function DoctorFeesTerminal() {
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [consultationFee, setConsultationFee] = useState('');
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [syncingFee, setSyncingFee] = useState(false);

  const [successMsg, setSuccessMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    fetchDoctors();
  }, []);

  const fetchDoctors = async () => {
    setLoadingDoctors(true);
    try {
      // First get active doctors
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('id, full_name, email, specialization, room_number')
        .eq('role', 'doctor')
        .eq('status', 'active');

      if (userError) throw userError;

      // Then get their fees
      const { data: feeData, error: feeError } = await supabase
        .from('doctor_fees')
        .select('doctor_id, consultation_fee');

      if (feeError && feeError.code !== 'PGRST116') throw feeError;

      const feeMap = {};
      if (feeData) {
        feeData.forEach(f => {
          feeMap[f.doctor_id] = f.consultation_fee;
        });
      }

      const merged = (userData || []).map(doc => ({
        ...doc,
        fee: feeMap[doc.id] !== undefined ? feeMap[doc.id] : 0
      }));

      setDoctors(merged);
    } catch (err) {
      console.error('Error fetching doctors:', err);
      setErrorMsg('Failed to fetch the registered doctors list.');
    } finally {
      setLoadingDoctors(false);
    }
  };

  const handleSelectDoctor = (docId) => {
    setSelectedDoctorId(docId);
    if (!docId) {
      setConsultationFee('');
      return;
    }
    const doc = doctors.find(d => d.id === docId);
    if (doc) {
      setConsultationFee(doc.fee);
    }
  };

  const handleSyncDoctorFee = async () => {
    if (!selectedDoctorId || consultationFee === '') {
      alert("Please select a doctor and enter a consultation fee.");
      return;
    }

    setSyncingFee(true);
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from('doctor_fees')
        .upsert({ 
          doctor_id: selectedDoctorId, 
          consultation_fee: parseFloat(consultationFee),
          updated_at: new Date().toISOString()
        }, { onConflict: 'doctor_id' });

      if (error) throw error;
      
      setSuccessMsg(`Consultation fee updated successfully!`);
      setTimeout(() => setSuccessMsg(null), 3000);
      setConsultationFee('');
      setSelectedDoctorId('');
      fetchDoctors(); // Refresh list to show updated fee
    } catch (err) {
      console.error('Sync error:', err);
      setErrorMsg(err.message || 'Failed to sync doctor fee.');
    } finally {
      setSyncingFee(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 font-sans">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
          <Stethoscope className="text-cyan-600" size={22} />
          Doctor Consultation Fees
        </h2>
        <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Medical Staff Economics Dashboard</p>
      </div>

      {successMsg && (
        <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-800 text-sm font-bold animate-bounce-subtle">
          <CheckCircle size={18} className="text-emerald-600" />
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-3 p-4 bg-rose-50 border border-rose-100 rounded-xl text-rose-800 text-sm font-bold">
          <AlertCircle size={18} className="text-rose-600" />
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Sync Form */}
        <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-150 shadow-sm overflow-hidden flex flex-col h-fit">
          <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-cyan-100 text-cyan-700 flex items-center justify-center shadow-sm">
                <DollarSign size={20} />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">Consultation Fee Sync</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Update Pricing</p>
              </div>
            </div>
            <button 
              onClick={fetchDoctors}
              className="p-2 text-slate-400 hover:text-cyan-600 transition-colors"
              title="Refresh Doctors List"
            >
              <RotateCw size={16} className={loadingDoctors ? 'animate-spin' : ''} />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Select Doctor Profile</label>
              <div className="relative">
                <select
                  value={selectedDoctorId}
                  onChange={(e) => handleSelectDoctor(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500 transition-all appearance-none"
                >
                  <option value="">{loadingDoctors ? 'Loading...' : 'Choose a registered doctor...'}</option>
                  {doctors.map(doc => (
                    <option key={doc.id} value={doc.id}>
                       {doc.full_name} ({doc.specialization || 'Gen. Med'})
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                  <Search size={14} />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Consultation Fee (USD $)</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-4 flex items-center text-slate-400 font-bold text-sm">$</span>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={consultationFee}
                  onChange={(e) => setConsultationFee(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-8 pr-4 text-sm font-black text-slate-900 outline-none focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500 transition-all"
                />
              </div>
              <p className="text-[10px] text-slate-400 leading-normal">This fee will be automatically applied to patients during billing when this doctor is selected as the consulting physician.</p>
            </div>

            <button
              onClick={handleSyncDoctorFee}
              disabled={syncingFee || loadingDoctors}
              className="w-full bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl py-4 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-100 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed group"
            >
              <Save size={18} className="group-hover:scale-110 transition-transform" />
              {syncingFee ? 'Processing Sync...' : 'Sync Doctor Fee'}
            </button>
          </div>
        </div>

        {/* List Card */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-150 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shadow-sm">
                <Search size={20} />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">Active Economics Catalog</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Current Fees Setup</p>
              </div>
            </div>
          </div>
          <div className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase font-black tracking-widest border-b border-slate-100">
                <tr>
                  <th className="px-6 py-4">Physician Name</th>
                  <th className="px-6 py-4">Specialization</th>
                  <th className="px-6 py-4 text-right">Consultation Fee</th>
                  <th className="px-6 py-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {doctors.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="px-6 py-8 text-center text-xs text-slate-400 italic">No active doctors found.</td>
                  </tr>
                ) : (
                  doctors.map((doc) => (
                    <tr key={doc.id} className="hover:bg-cyan-50/30 transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-900">{doc.full_name}</td>
                      <td className="px-6 py-4 font-mono text-xs">{doc.specialization || 'General'} (Rm: {doc.room_number || 'N/A'})</td>
                      <td className="px-6 py-4 font-black font-mono text-emerald-600 text-right">${doc.fee.toFixed(2)}</td>
                      <td className="px-6 py-4 text-center">
                        <button 
                          onClick={() => handleSelectDoctor(doc.id)}
                          className="px-3 py-1.5 cursor-pointer bg-slate-100 hover:bg-cyan-100 text-slate-600 hover:text-cyan-700 font-bold text-[10px] uppercase tracking-wider rounded-lg transition-colors border border-slate-200 hover:border-cyan-200 inline-flex items-center gap-1.5"
                        >
                          <Edit2 size={12} />
                          Edit Fee
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
