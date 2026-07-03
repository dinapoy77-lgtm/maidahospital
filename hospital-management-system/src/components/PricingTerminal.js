import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient.js';
import { 
  DollarSign, 
  Stethoscope, 
  Package, 
  Save, 
  RotateCw, 
  CheckCircle,
  AlertCircle,
  Database,
  Search,
  Trash2,
  Edit2,
  RefreshCw,
  Plus,
  Lock
} from 'lucide-react';

export default function PricingTerminal({ initialTab = 'services', user: passedUser }) {
  const [activeTab, setActiveTab] = useState(initialTab); // services, meds
  const [services, setServices] = useState([]);
  const [meds, setMeds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userProfile, setUserProfile] = useState(passedUser || null);

  useEffect(() => {
    if (passedUser) {
      setUserProfile(passedUser);
      return;
    }
    const loadProfile = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data } = await supabase
            .from('users')
            .select('*')
            .eq('id', user.id)
            .single();
          if (data) {
            setUserProfile(data);
          }
        }
      } catch (err) {
        console.error("Error loading user profile:", err);
      }
    };
    loadProfile();
  }, []);

  const hasEditAccess = userProfile?.role === 'admin' || (userProfile?.role === 'pharmacist' && userProfile?.permissions?.delegated_inventory_edit) || userProfile?.permissions?.modify_edit || userProfile?.permissions?.create_write;

  // Form states
  const [editItem, setEditItem] = useState(null);
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('lab');
  const [itemPrice, setItemPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [itemStock, setItemStock] = useState(0);
  const [itemType, setItemType] = useState('Tablet');
  const [lowStockThreshold, setLowStockThreshold] = useState(10);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const [successMsg, setSuccessMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'services') {
        const { data, error } = await supabase.from('services_master_pricing').select('*').order('item_name');
        if (error) throw error;
        setServices(data);
      } else {
        const { data, error } = await supabase.from('medications_inventory').select('*').order('medication_name');
        if (error) throw error;
        setMeds(data);
      }
    } catch (err) {
      console.error('Fetch error:', err);
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setEditItem(null);
    setItemName('');
    setItemPrice('');
    setCostPrice('');
    setItemStock(0);
    setItemCategory(activeTab === 'services' ? 'lab' : 'pharmacy');
    setItemType('Tablet');
    setLowStockThreshold(10);
    setIsModalOpen(false);
  };

  const handleEdit = (item) => {
    setEditItem(item);
    setItemName(item.item_name || item.medication_name);
    setItemPrice(item.price || item.unit_price);
    setCostPrice(item.cost_price || 0);
    setItemCategory(item.category || 'pharmacy');
    setItemType(item.item_type || 'Tablet');
    setItemStock(item.stock_quantity || 0);
    setLowStockThreshold(item.low_stock_threshold || 10);
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      if (activeTab === 'services') {
        const payload = {
          item_name: itemName,
          category: itemCategory,
          price: parseFloat(itemPrice)
        };

        if (editItem) {
          // Update
          const { error } = await supabase
            .from('services_master_pricing')
            .update(payload)
            .eq('id', editItem.id);
          if (error) throw error;
          
          // Requirement: "This update must reflect immediately across the entire system (including existing pending invoices)"
          // We need to update existing pending lab/radiology orders matching this name
          await supabase.from('lab_orders')
            .update({ test_name: itemName, price: parseFloat(itemPrice) })
            .eq('test_name', editItem.item_name)
            .eq('payment_status', 'Pending Payment');
            
          await supabase.from('radiology_orders')
            .update({ test_name: itemName, price: parseFloat(itemPrice) })
            .eq('test_name', editItem.item_name)
            .eq('payment_status', 'Pending Payment');

        } else {
          // Create
          const { error } = await supabase.from('services_master_pricing').insert(payload);
          if (error) throw error;
        }
      } else {
        // Medications Validation Guard
        const cPrice = parseFloat(costPrice) || 0;
        const sPrice = parseFloat(itemPrice) || 0;
        
        // Remove window.confirm as it hangs in many iframe environments
        // We will allow the save but log the potential loss for audit
        if (sPrice < cPrice) {
          console.warn("MA'IDA FINANCIAL GUARD: Unit saved at a loss.");
        }

        const payload = {
          medication_name: itemName,
          item_type: itemType,
          cost_price: parseFloat(costPrice) || 0,
          unit_price: parseFloat(itemPrice),
          stock_quantity: parseInt(itemStock),
          low_stock_threshold: parseInt(lowStockThreshold)
        };

        if (editItem) {
          const { error } = await supabase
            .from('medications_inventory')
            .update(payload)
            .eq('id', editItem.id);
          if (error) throw error;

          // AUDIT LOG
          await supabase.from('inventory_admin_logs').insert([{
            admin_id: userProfile?.id || userProfile?.id,
            modified_item_id: editItem.id,
            change_description: `${userProfile?.role === 'admin' ? 'Admin' : 'Delegated Pharmacist'} edited medication "${itemName}": Price set to $${parseFloat(itemPrice).toFixed(2)}, Stock to ${itemStock}, Low Alert Threshold to ${lowStockThreshold}`
          }]);
        } else {
          const { data: insertedData, error } = await supabase
            .from('medications_inventory')
            .insert(payload)
            .select();
          if (error) throw error;

          // AUDIT LOG
          const newId = insertedData?.[0]?.id;
          await supabase.from('inventory_admin_logs').insert([{
            admin_id: userProfile?.id || userProfile?.id,
            modified_item_id: newId || null,
            change_description: `${userProfile?.role === 'admin' ? 'Admin' : 'Delegated Pharmacist'} registered new medication "${itemName}" (Price: $${parseFloat(itemPrice).toFixed(2)}, Initial Stock: ${itemStock})`
          }]);
        }
      }

      setSuccessMsg(`Item ${editItem ? 'updated' : 'created'} successfully!`);
      resetForm();
      fetchData();
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      console.error("Save error:", err);
      setErrorMsg(err.message || "An unexpected error occurred while saving.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure? This may break existing relations if the item is in use.")) return;
    try {
      const table = activeTab === 'services' ? 'services_master_pricing' : 'medications_inventory';
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;

      // AUDIT LOG FOR DELETION
      if (table === 'medications_inventory') {
        const deletedItem = meds.find(m => m.id === id);
        await supabase.from('inventory_admin_logs').insert([{
          admin_id: userProfile?.id,
          modified_item_id: id,
          change_description: `${userProfile?.role === 'admin' ? 'Admin' : 'Delegated Pharmacist'} deleted medication "${deletedItem?.medication_name || id}"`
        }]);
      }

      setSuccessMsg("Item deleted successfully.");
      fetchData();
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const filteredItems = (activeTab === 'services' ? services : meds).filter(i => 
    (i.item_name || i.medication_name).toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6 font-sans text-left">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Database className="text-cyan-600" size={24} />
            Master Catalog & Inventory
          </h2>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">Pricing, Stock Control & Services</p>
        </div>
        
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
           <button 
             onClick={() => setActiveTab('services')}
             className={`px-4 py-1.5 text-[10px] font-black uppercase rounded-lg transition ${activeTab === 'services' ? 'bg-white shadow-sm text-cyan-700' : 'text-slate-500 hover:text-slate-800'}`}
           >
             Diagnostic Services
           </button>
           <button 
             onClick={() => setActiveTab('meds')}
             className={`px-4 py-1.5 text-[10px] font-black uppercase rounded-lg transition ${activeTab === 'meds' ? 'bg-white shadow-sm text-emerald-700' : 'text-slate-500 hover:text-slate-800'}`}
           >
             Pharmacy Inventory
           </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl text-emerald-800 text-sm font-bold flex items-center gap-2">
           <CheckCircle size={18} /> {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-800 text-sm font-bold flex items-center gap-2">
           <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8">
        {/* LIST PANEL */}
        <div className="lg:col-span-12 space-y-4">
           <div className="flex items-center gap-4">
              <div className="relative flex-1">
                 <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                 <input 
                   placeholder="Search master catalog..."
                   className="w-full bg-white border border-slate-200 rounded-2xl py-3 pl-12 pr-4 text-xs font-bold outline-none shadow-sm focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500 transition-all font-sans"
                   value={searchQuery}
                   onChange={e => setSearchQuery(e.target.value)}
                 />
              </div>
              {hasEditAccess && (
                <button 
                  onClick={() => { resetForm(); setIsModalOpen(true); }}
                  className="bg-slate-900 hover:bg-black text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition active:scale-95 shadow-lg shadow-black/10"
                >
                  <Plus size={16} /> Add New Service/Item
                </button>
              )}
           </div>

           <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden min-h-[400px]">
              <table className="w-full text-sm">
                 <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 italic">
                    <th className="px-6 py-3 text-left text-[10px] font-black uppercase text-slate-455 tracking-widest">Item Name</th>
                    <th className="px-6 py-3 text-left text-[10px] font-black uppercase text-slate-455 tracking-widest">Category</th>
                    <th className="px-6 py-3 text-left text-[10px] font-black uppercase text-slate-455 tracking-widest">{activeTab === 'services' ? 'Sales Price' : 'Units'}</th>
                    {hasEditAccess && <th className="px-6 py-3 text-right text-[10px] font-black uppercase text-slate-455 tracking-widest">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {loading && filteredItems.length === 0 ? (
                    <tr><td colSpan={hasEditAccess ? "4" : "3"} className="py-20 text-center animate-pulse"><RefreshCw className="animate-spin inline mr-2" size={16}/> Loading ledger...</td></tr>
                  ) : filteredItems.length === 0 ? (
                    <tr><td colSpan={hasEditAccess ? "4" : "3"} className="py-20 text-center text-slate-400 font-bold">No matching items found.</td></tr>
                  ) : filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition relative">
                       <td className="px-6 py-4">
                          <p className="font-black text-slate-900">{item.item_name || item.medication_name}</p>
                          {activeTab === 'meds' && (
                            <div className="flex items-center gap-2 mt-0.5">
                               <p className="text-[10px] text-slate-455 font-bold uppercase tracking-tighter">Cost: ${item.cost_price || 0}</p>
                               <span className="h-1 w-1 rounded-full bg-slate-300"></span>
                               <p className="text-[10px] text-teal-600 font-black uppercase tracking-tighter">Sale: ${item.unit_price}</p>
                            </div>
                          )}
                       </td>
                       <td className="px-6 py-4">
                          <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-[9px] font-black uppercase text-slate-600">
                             {activeTab === 'services' ? (item.category || 'Service') : (item.item_type || 'Drug')}
                          </span>
                       </td>
                       <td className="px-6 py-4">
                          {activeTab === 'services' ? (
                            <p className="font-mono font-bold text-indigo-600">$ {parseFloat(item.price).toFixed(2)}</p>
                          ) : (
                            <div className="flex flex-col">
                               <p className={`font-mono font-bold ${item.stock_quantity < (item.low_stock_threshold || 10) ? 'text-rose-600 animate-pulse' : 'text-slate-800'}`}>
                                  {item.stock_quantity} Units
                                </p>
                               {item.stock_quantity < (item.low_stock_threshold || 10) && <p className="text-[8px] font-black text-rose-500 uppercase tracking-tighter">Low Stock Alert</p>}
                            </div>
                          )}
                       </td>
                       {hasEditAccess && (
                         <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                               <button 
                                 onClick={() => handleEdit(item)}
                                 className="p-2 text-slate-400 hover:text-cyan-600 hover:bg-cyan-50 rounded-xl transition"
                                 title="Edit Price/Details"
                               >
                                  <Edit2 size={16} />
                               </button>
                               {userProfile?.role === 'admin' && (
                                 <button 
                                   onClick={() => handleDelete(item.id)}
                                   className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition"
                                   title="Remove from Catalog"
                                 >
                                    <Trash2 size={16} />
                                 </button>
                               )}
                            </div>
                         </td>
                       )}
                    </tr>
                  ))}
                </tbody>
              </table>
           </div>
        </div>
      </div>

      {/* CRUD MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
            <div className="p-8 pb-4 flex items-center justify-between border-b border-slate-100">
              <div>
                <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight leading-none">
                  {editItem ? 'Edit item' : 'New Catalog Item'}
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
                  {activeTab === 'services' ? 'Service/Price update' : 'Drug inventory registration'}
                </p>
              </div>
              <button 
                onClick={resetForm}
                className="p-2 bg-slate-50 text-slate-400 hover:text-slate-900 rounded-full transition"
              >
                <Plus className="rotate-45" size={24} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-8 pt-6 space-y-5">
                <div>
                  <label className="block text-[10px] font-black text-slate-455 uppercase tracking-widest mb-1.5 px-1">Item Name</label>
                  <input 
                    required
                    placeholder="e.g. Full Blood Count"
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none focus:ring-4 focus:ring-cyan-500/10 focus:border-cyan-500 transition-all font-sans"
                    value={itemName}
                    onChange={e => setItemName(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-455 uppercase tracking-widest mb-1.5 px-1">Category / Type</label>
                    {activeTab === 'services' ? (
                      <select 
                        value={itemCategory}
                        onChange={e => setItemCategory(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none font-sans cursor-pointer hover:bg-slate-100 transition"
                      >
                         <option value="lab">Lab</option>
                         <option value="radiology">Radiology</option>
                         <option value="triage">Triage</option>
                      </select>
                    ) : (
                      <select 
                        value={itemType}
                        onChange={e => setItemType(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none font-sans cursor-pointer hover:bg-slate-100 transition"
                      >
                         <option value="Tablet">Tablet</option>
                         <option value="Syrup">Syrup</option>
                         <option value="Injection">Injection</option>
                         <option value="Capsule">Capsule</option>
                         <option value="Cream/Ointment">Cream/Ointment</option>
                         <option value="Equipment">Equipment</option>
                         <option value="Surgical">Surgical Supply</option>
                         <option value="Lab Reagent">Lab Reagent</option>
                      </select>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-455 uppercase tracking-widest mb-1.5 px-1 font-mono">Sales Price ($)</label>
                    <input 
                      required
                      type="number"
                      step="0.01"
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-black outline-none focus:ring-4 focus:ring-cyan-500/10 focus:border-cyan-500 transition-all font-mono"
                      value={itemPrice}
                      onChange={e => setItemPrice(e.target.value)}
                    />
                  </div>
                </div>

                {activeTab === 'meds' && (
                  <div className="grid grid-cols-2 gap-4 animate-in slide-in-from-top-2">
                    <div>
                      <label className="block text-[10px] font-black text-slate-455 uppercase tracking-widest mb-1.5 px-1 font-mono">Cost Price ($)</label>
                      <input 
                        required
                        type="number"
                        step="0.01"
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-black outline-none font-mono"
                        value={costPrice}
                        onChange={e => setCostPrice(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-455 uppercase tracking-widest mb-1.5 px-1">Initial Stock</label>
                      <input 
                        required
                        type="number"
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-bold outline-none font-mono"
                        value={itemStock}
                        onChange={e => setItemStock(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="pt-6 flex flex-col gap-3">
                   <button 
                     type="submit"
                     disabled={loading}
                     className={`w-full py-4 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition active:scale-[0.98] shadow-xl ${loading ? 'bg-slate-400' : 'bg-slate-900 hover:bg-black shadow-black/10'}`}
                   >
                     {loading ? <RefreshCw className="animate-spin" size={16}/> : <CheckCircle size={16}/>}
                     {editItem ? 'Save Changes' : 'Confirm Registration'}
                   </button>
                   {(editItem && userProfile?.role === 'admin') && (
                     <button 
                       type="button"
                       onClick={() => {
                          if(window.confirm("Confirm item deletion?")) {
                             handleDelete(editItem.id);
                             resetForm();
                          }
                       }}
                       className="w-full py-4 border border-rose-100 text-rose-500 rounded-2xl text-[11px] font-black hover:bg-rose-50 uppercase tracking-widest transition"
                     >
                        Delete Item
                     </button>
                   )}
                   <button 
                     type="button"
                     onClick={resetForm}
                     className="w-full py-3 text-slate-400 hover:text-slate-600 text-[10px] font-black uppercase tracking-widest transition"
                   >
                     Cancel
                   </button>
                </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
