  return (
    <div className="min-h-screen bg-slate-50 text-slate-850 font-sans flex flex-col relative overflow-hidden">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-indigo-100 bg-white px-6 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 border border-indigo-150 flex items-center justify-center">
            <FlaskConical size={24} />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-tight text-slate-900 flex items-center gap-2">
              Laboratory Terminal
              <span className="rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-[10px] font-black text-indigo-800 uppercase tracking-widest">
                LIMS
              </span>
            </h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Specimen Analysis & Reporting</p>
          </div>
        </div>

        <div className="flex bg-slate-50 border border-slate-200 rounded-xl divide-x divide-slate-200 mr-4">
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
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md uppercase border ${
                          locked 
                            ? "bg-amber-50 text-amber-700 border-amber-200" 
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}>
                          {locked ? "UNPAID" : "PAID"}
                        </span>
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
                            
                            <div className="space-y-4">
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
  );
}
