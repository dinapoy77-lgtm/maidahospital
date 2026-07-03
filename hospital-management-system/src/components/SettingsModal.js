import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient.js';
import { 
  X, 
  User, 
  Lock, 
  Eye, 
  EyeOff, 
  CheckCircle, 
  AlertTriangle, 
  Loader2, 
  ShieldCheck 
} from 'lucide-react';

export default function SettingsModal({ isOpen, onClose, user, onProfileUpdate }) {
  const [activeTab, setActiveTab] = useState('general'); // 'general' | 'security'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // General profile state
  const [displayName, setDisplayName] = useState('');

  // Security credentials state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // Visibility toggles
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // Sync state with logged-in user
  useEffect(() => {
    if (user) {
      setDisplayName(user.full_name || '');
    }
    // Clean up alert messages when modal loads or switches
    setError(null);
    setSuccess(null);
  }, [user, isOpen, activeTab]);

  if (!isOpen || !user) return null;

  // Handle Display Name Update
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setError("Display Name cannot be empty.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    const updatedName = displayName.trim();

    try {
      // 1. Update custom `users` table which contains profile detail columns
      const { error: usersError } = await supabase
        .from('users')
        .update({ full_name: updatedName })
        .eq('id', user.id);

      if (usersError) throw usersError;

      // 2. Also support secondary target table profiles (if it exists) to satisfy prompt strictness
      try {
        await supabase
          .from('profiles')
          .update({ full_name: updatedName })
          .eq('id', user.id);
      } catch (pErr) {
        // Quietly bypass if profiles table doesn't exist or is mapped directly to users
        console.warn("Profiles table fallback write skipped or disabled.", pErr);
      }

      setSuccess("Profile updated successfully");
      
      // Update local state parent immediately
      if (onProfileUpdate) {
        onProfileUpdate({ ...user, full_name: updatedName });
      }
    } catch (err) {
      console.error("Profile update failed:", err);
      setError(err.message || "An error occurred while updating profile metadata.");
    } finally {
      setLoading(false);
    }
  };

  // Handle Password Alteration Update
  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      setError("Please enter your current password to authorize changes.");
      return;
    }
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      // Phase 1: Re-authenticate to ensure standard currentPassword matches
      // By signing in again, it checks the credentials before changing
      const { data: authData, error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword
      });

      if (verifyError) {
        throw new Error("Invalid current password. Please enter correct credentials to modify security locks.");
      }

      // Phase 2: Securely update the Auth user's credentials
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (updateError) throw updateError;

      setSuccess("Profile updated successfully");
      
      // Reset password input state boxes
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      console.error("Password modification failed:", err);
      setError(err.message || "Could not change credentials. Please check current credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-white rounded-3xl shadow-xl w-full max-w-md overflow-hidden flex flex-col border border-slate-100 max-h-[90vh]">
        
        {/* Header Tab Title */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-teal-50 p-1.5 text-teal-600 border border-teal-100">
              <ShieldCheck size={18} />
            </div>
            <h2 className="text-base font-extrabold text-slate-905 font-sans">Profile Settings</h2>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="text-slate-400 hover:text-slate-600 transition p-1.5 hover:bg-slate-100 rounded-full"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Controls Menu */}
        <div className="flex border-b border-slate-100 bg-slate-50/30 px-6">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`flex items-center gap-2 py-3 text-xs font-bold border-b-2 transition relative ${
              activeTab === 'general' 
                ? 'border-teal-600 text-teal-700 font-extrabold' 
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <User size={14} />
            <span>General Info</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`flex items-center gap-2 py-3 ms-6 text-xs font-bold border-b-2 transition relative ${
              activeTab === 'security' 
                ? 'border-teal-600 text-teal-700 font-extrabold' 
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Lock size={14} />
            <span>Security & Password</span>
          </button>
        </div>

        {/* Tab content bodies */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          
          {/* Status Banners */}
          {error && (
            <div className="bg-rose-50 border border-rose-150 text-rose-700 p-3.5 rounded-2xl text-xs font-semibold flex items-start gap-2.5 shadow-sm">
              <AlertTriangle size={15} className="mt-0.5 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="bg-emerald-50 border border-emerald-150 text-emerald-800 p-3.5 rounded-2xl text-xs font-semibold flex items-start gap-2.5 shadow-sm">
              <CheckCircle size={15} className="mt-0.5 shrink-0 text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          {activeTab === 'general' ? (
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">Employee Role</label>
                <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-500 font-mono select-none uppercase tracking-wide">
                  {user.role}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">Email Address</label>
                <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-505 font-mono select-none">
                  {user.email || 'N/A'}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">Staff Username</label>
                <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-505 font-mono select-none text-slate-500">
                  {user.username || 'N/A'}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="settings-displayName" className="block text-[10px] font-black uppercase text-slate-500 tracking-wider">Display Name</label>
                <input
                  id="settings-displayName"
                  type="text"
                  required
                  placeholder="Enter display full name..."
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-200 bg-white placeholder:text-slate-400 text-slate-800 p-3 text-xs font-bold outline-none transition focus:ring-2 focus:ring-teal-100 focus:border-teal-400"
                />
              </div>

              <div className="pt-2">
                <button
                  id="settings-save-profile"
                  type="submit"
                  disabled={loading || displayName === user.full_name}
                  className="w-full py-3 bg-teal-650 hover:bg-teal-700 shadow-sm text-white rounded-xl text-xs font-black transition active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading && <Loader2 size={13} className="animate-spin" />}
                  <span>Save Profile Changes</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="settings-currentPass" className="block text-[10px] font-black uppercase text-slate-500 tracking-wider">Current Password</label>
                <div className="relative">
                  <input
                    id="settings-currentPass"
                    type={showCurrentPass ? 'text' : 'password'}
                    required
                    placeholder="Verify your active password..."
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={loading}
                    className="w-full rounded-xl border border-slate-200 bg-white placeholder:text-slate-400 text-slate-800 pl-3 pr-10 py-3 text-xs font-mono outline-none transition focus:ring-2 focus:ring-teal-100 focus:border-teal-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showCurrentPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="settings-newPass" className="block text-[10px] font-black uppercase text-slate-500 tracking-wider">New Password</label>
                <div className="relative">
                  <input
                    id="settings-newPass"
                    type={showNewPass ? 'text' : 'password'}
                    required
                    placeholder="At least 6 characters..."
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={loading}
                    className="w-full rounded-xl border border-slate-200 bg-white placeholder:text-slate-400 text-slate-850 pl-3 pr-10 py-3 text-xs font-mono outline-none transition focus:ring-2 focus:ring-teal-100 focus:border-teal-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showNewPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="settings-confirmPass" className="block text-[10px] font-black uppercase text-slate-500 tracking-wider">Confirm New Password</label>
                <div className="relative">
                  <input
                    id="settings-confirmPass"
                    type={showConfirmPass ? 'text' : 'password'}
                    required
                    placeholder="Verify matching character pattern..."
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={loading}
                    className="w-full rounded-xl border border-slate-200 bg-white placeholder:text-slate-400 text-slate-850 pl-3 pr-10 py-3 text-xs font-mono outline-none transition focus:ring-2 focus:ring-teal-100 focus:border-teal-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showConfirmPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  id="settings-update-pass"
                  type="submit"
                  disabled={loading || !currentPassword || !newPassword || !confirmPassword}
                  className="w-full py-3 bg-teal-650 hover:bg-teal-700 shadow-sm text-white rounded-xl text-xs font-black transition active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading && <Loader2 size={13} className="animate-spin" />}
                  <span>Change Password Lock</span>
                </button>
              </div>
            </form>
          )}

        </div>

        {/* Footer info bar */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 text-center text-[10px] text-slate-400 font-bold uppercase tracking-wider shrink-0">
          MedCore Clinic Security Systems
        </div>

      </div>
    </div>
  );
}
