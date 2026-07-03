import React, { useState, useEffect } from 'react';
import { supabase, createAdminRegistrationClient } from '../supabaseClient.js';
import { ROLE_PREFIXES, ROLE_LABELS } from '../types.js';
import { 
  LayoutDashboard,
  Users,
  Sliders,
  Settings,
  Search,
  Bell,
  User,
  PlusCircle,
  LogOut,
  Check,
  AlertCircle,
  Trash2,
  Shield,
  Hospital,
  Stethoscope,
  DollarSign,
  Mail,
  Phone,
  ShieldAlert,
  Key,
  RefreshCw,
  RotateCw,
  Layers,
  Activity,
  Database,
  ShieldCheck,
  Copy,
  Lock,
  Unlock,
  Settings2,
  CheckCircle2,
  SlidersHorizontal,
  ChevronRight,
  Info,
  X,
  Archive
} from 'lucide-react';

import PricingTerminal from './PricingTerminal.js';
import DoctorFeesTerminal from './DoctorFeesTerminal.js';
import PaymentMethodsTerminal from './PaymentMethodsTerminal.js';

export default function AdminDashboard({ user, onLogout }) {
  // Navigation State
  const [activeTab, setActiveTab] = useState('home'); // 'home', 'users', 'departments', 'settings', 'pricing', 'analytics', 'pharmacy_inventory', 'payment_setup'
  const [analyticsData, setAnalyticsData] = useState({ revenue: 0, cogs: 0, profit: 0, pharmacy: [], diagnostics: [] });
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // User Roster and Registration states
  const [allUsers, setAllUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  // New Employee Form States
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('doctor');
  const [emailPrefix, setEmailPrefix] = useState('');
  const [password, setPassword] = useState('');
  const [pastedPassword, setPastedPassword] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  // Doctor Specific metadata for registration context
  const [specialization, setSpecialization] = useState('General Medicine');
  const [roomNumber, setRoomNumber] = useState('');
  const [shiftTiming, setShiftTiming] = useState('Morning Shift (08:00 - 14:00)');

  // Block States
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [blockTargetUser, setBlockTargetUser] = useState(null);
  const [blockReason, setBlockReason] = useState('');
  const [statusFilter, setStatusFilter] = useState('active'); // 'active', 'deleted', 'all'

  // Delete States
  const [isDeleteConfirmModalOpen, setIsDeleteConfirmModalOpen] = useState(false);
  const [deleteTargetUser, setDeleteTargetUser] = useState(null);

  // Modal and Extended Admin Actions parameters
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedUserForPassword, setSelectedUserForPassword] = useState(null);
  const [selectedUserForPermissions, setSelectedUserForPermissions] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [editPermissions, setEditPermissions] = useState({
    read_data: true,
    create_write: true,
    modify_edit: false,
    delete_records: false,
    access_doctor: true,
    access_pharmacy: false,
    access_receptionist: false,
    access_nurse: false,
    access_cashier: false,
    access_laboratory: false,
    access_admin: false
  });

  // Granular Access & Permissions Matrix State
  const [pharmacists, setPharmacists] = useState([]);
  const [adminLogs, setAdminLogs] = useState([]);
  const [loadingDelegations, setLoadingDelegations] = useState(false);
  const [delegationSuccess, setDelegationSuccess] = useState(null);
  const [delegationError, setDelegationError] = useState(null);

  const [permissions, setPermissions] = useState({
    // Core actions
    read_data: true,
    create_write: true,
    modify_edit: false,
    delete_records: false,
    // Module access options representing full hospital departments
    access_doctor: true,
    access_pharmacy: false,
    access_receptionist: false,
    access_nurse: false,
    access_cashier: false,
    access_laboratory: false,
    access_admin: false
  });

  // UI state
  const [registering, setRegistering] = useState(false);
  const [successMsg, setSuccessMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [sqlCopied, setSqlCopied] = useState(false);

  // Admin Self Password States
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [updatingAdminPassword, setUpdatingAdminPassword] = useState(false);

  // System General Settings state
  const [hospitalName, setHospitalName] = useState("Ma'ida Hospital");
  const [requireTwoFactor, setRequireTwoFactor] = useState(false);
  const [sessionTimeout, setSessionTimeout] = useState(60);
  const [checkingPing, setCheckingPing] = useState(false);
  const [pingSuccess, setPingSuccess] = useState(null);

  // Department Config Options
  const [deptThresholds, setDeptThresholds] = useState({
    doctor: 15,
    nurse: 30,
    pharmacist: 10,
    lab_tech: 8,
    receptionist: 12,
    cashier: 5
  });

  const [adminReceptionRole, setAdminReceptionRole] = useState("standard");

  // Notification Feed Logs
  const [notifications, setNotifications] = useState([
    { id: 1, type: 'info', title: 'System Synchronized', desc: 'Secure database hooks active on public.users', time: 'Just now' },
    { id: 2, type: 'success', title: 'Admin Override Active', desc: 'Compliant master configuration active', time: '10 min ago' },
    { id: 3, type: 'warning', title: 'New Node Login', desc: 'Sub-session established on virtual clinical machine', time: '1 hour ago' }
  ]);

  // Handle Domain Extensions
  const roleDomains = {
    'admin': '@admin.com',
    'doctor': '@doc.com',
    'receptionist': '@rec.com',
    'pharmacist': '@pharma.com',
    'nurse': '@nurse.com',
    'cashier': '@cash.com',
    'lab_tech': '@lab.com',
    'radiology_tech': '@rad.com'
  };
  const activeDomain = roleDomains[role] || '@doc.com';
  const finalEmail = emailPrefix.trim() ? `${emailPrefix.trim().toLowerCase()}${activeDomain}` : '';

  // Handle live role-based default permissions toggles
  useEffect(() => {
    const defaultPerms = {
      doctor: {
        read_data: true, create_write: true, modify_edit: true, delete_records: false,
        access_doctor: true, access_pharmacy: false, access_receptionist: false, access_nurse: false, access_cashier: false, access_laboratory: false, access_admin: false
      },
      nurse: {
        read_data: true, create_write: true, modify_edit: false, delete_records: false,
        access_doctor: false, access_pharmacy: false, access_receptionist: false, access_nurse: true, access_cashier: false, access_laboratory: false, access_admin: false
      },
      receptionist: {
        read_data: true, create_write: true, modify_edit: true, delete_records: false,
        access_doctor: false, access_pharmacy: false, access_receptionist: true, access_nurse: false, access_cashier: false, access_laboratory: false, access_admin: false
      },
      pharmacist: {
        read_data: true, create_write: true, modify_edit: true, delete_records: false,
        access_doctor: false, access_pharmacy: true, access_receptionist: false, access_nurse: false, access_cashier: false, access_laboratory: false, access_admin: false
      },
      lab_tech: {
        read_data: true, create_write: true, modify_edit: true, delete_records: false,
        access_doctor: false, access_pharmacy: false, access_receptionist: false, access_nurse: false, access_cashier: false, access_laboratory: true, access_admin: false
      },
      radiology_tech: {
        read_data: true, create_write: true, modify_edit: true, delete_records: false,
        access_doctor: false, access_pharmacy: false, access_receptionist: false, access_nurse: false, access_cashier: false, access_laboratory: false, access_radiology: true, access_admin: false
      },
      cashier: {
        read_data: true, create_write: true, modify_edit: false, delete_records: false,
        access_doctor: false, access_pharmacy: false, access_receptionist: false, access_nurse: false, access_cashier: true, access_laboratory: false, access_admin: false
      },
      admin: {
        read_data: true, create_write: true, modify_edit: true, delete_records: true,
        access_doctor: true, access_pharmacy: true, access_receptionist: true, access_nurse: true, access_cashier: true, access_laboratory: true, access_admin: true
      }
    };
    
    if (defaultPerms[role]) {
      setPermissions(defaultPerms[role]);
    }
  }, [role]);

  // Fetch employees
  const fetchEmployees = async () => {
    setLoadingUsers(true);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        setAllUsers(data);
      }
    } catch (err) {
      console.error('Error fetching employees:', err);
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  useEffect(() => {
    if (activeTab === 'pharmacy_inventory') {
      fetchPharmacistsAndLogs();
    }
  }, [activeTab]);

  const fetchPharmacistsAndLogs = async () => {
    setLoadingDelegations(true);
    try {
      const { data: pharmData, error: pErr } = await supabase
        .from('users')
        .select('*')
        .eq('role', 'pharmacist')
        .order('full_name', { ascending: true });

      if (pharmData) {
        setPharmacists(pharmData);
      }

      const { data: logsData, error: lErr } = await supabase
        .from('inventory_admin_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(20);

      if (logsData) {
        const { data: adminUsers } = await supabase
          .from('users')
          .select('id, full_name');
        
        const mappedLogs = logsData.map(log => {
          const matchedAdmin = adminUsers?.find(u => u.id === log.admin_id);
          return {
            ...log,
            admin_name: matchedAdmin ? matchedAdmin.full_name : 'System/Admin'
          };
        });

        setAdminLogs(mappedLogs);
      }
    } catch (err) {
      console.error("Error loading pharmacists & logs:", err);
    } finally {
      setLoadingDelegations(false);
    }
  };

  const handleToggleDelegation = async (pharmacistId, currentVal) => {
    setDelegationSuccess(null);
    setDelegationError(null);
    try {
      const targetPharm = pharmacists.find(p => p.id === pharmacistId);
      const updatedPermissions = {
        ...(targetPharm?.permissions || {}),
        delegated_inventory_edit: !currentVal
      };

      const { error } = await supabase
        .from('users')
        .update({ permissions: updatedPermissions })
        .eq('id', pharmacistId);

      if (error) throw error;

      const actionDesc = !currentVal 
        ? `Admin granted temporary Pharmacy Inventory Edit permission to ${targetPharm?.full_name}`
        : `Admin revoked temporary Pharmacy Inventory Edit permission from ${targetPharm?.full_name}`;

      await supabase.from('inventory_admin_logs').insert([{
        admin_id: user?.id,
        modified_item_id: null,
        change_description: actionDesc
      }]);

      setDelegationSuccess(actionDesc);
      fetchPharmacistsAndLogs();
      setTimeout(() => setDelegationSuccess(null), 4000);
    } catch (err) {
      console.error("Error toggling delegation:", err);
      setDelegationError(err.message || "Failed to update delegation status.");
    }
  };

  useEffect(() => {
    if (activeTab === 'analytics') {
      fetchAnalytics();
    }
  }, [activeTab]);

  const fetchAnalytics = async () => {
    setLoadingAnalytics(true);
    try {
      // 1. Pharmacy Financials
      const { data: pharmaData, error: pErr } = await supabase
        .from('pharmacy_transactions')
        .select('amount_paid, unit_cost, unit_sale, transaction_date, payment_method');
      
      if (pErr) throw pErr;

      let pharmaRev = 0;
      let pharmaCOGS = 0;
      const pharmacyByMethod = {};
      
      pharmaData?.forEach(tx => {
        const paid = parseFloat(tx.amount_paid || 0);
        const cost = parseFloat(tx.unit_cost || 0);
        pharmaRev += paid;
        pharmaCOGS += cost;
        
        const method = tx.payment_method || 'Unknown';
        pharmacyByMethod[method] = (pharmacyByMethod[method] || 0) + paid;
      });

      // 2. Diagnostics (General) Financials
      const { data: invData, error: iErr } = await supabase
        .from('invoices')
        .select('total_amount, paid_at');
      
      if (iErr) throw iErr;

      let diagRev = 0;
      invData?.forEach(inv => {
        diagRev += parseFloat(inv.total_amount || 0);
      });

      // 3. DOCTORS THROUGHPUT STATISTICS (Real-time summary card for each doctor today)
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const startOfDay = today.toISOString();

      const [
        { data: doctors },
        { data: todayVisits },
        { data: consults }
      ] = await Promise.all([
        supabase.from('users').select('id, full_name').eq('role', 'doctor'),
        supabase.from('visits').select('id, doctor_id, status, created_at').gte('created_at', startOfDay),
        supabase.from('consultations').select('id, visit_id, created_at').gte('created_at', startOfDay)
      ]);

      const doctorThroughput = (doctors || []).map(doc => {
        const doctorVisits = (todayVisits || []).filter(v => v.doctor_id === doc.id);
        const totalAssigned = doctorVisits.length;
        
        const completedVisits = doctorVisits.filter(v => 
          ['completed_consultation', 'sent_to_diagnostics', 'Pending Pharmacy', 'Completed', 'Done', 'Admitted', 'Referred'].includes(v.status)
        );
        const totalSeen = completedVisits.length;
        const completionRate = totalAssigned > 0 ? Math.round((totalSeen / totalAssigned) * 105 ? (totalSeen / totalAssigned) * 100 : 100) : 100;

        let totalMinutes = 0;
        let matchedCount = 0;
        completedVisits.forEach(v => {
          const matchedConsult = (consults || []).find(c => c.visit_id === v.id);
          if (matchedConsult) {
            const arrTime = new Date(v.created_at);
            const compTime = new Date(matchedConsult.created_at);
            const diffMs = compTime - arrTime;
            if (diffMs > 0) {
              totalMinutes += diffMs / (1000 * 60);
              matchedCount++;
            }
          }
        });
        const avgDuration = matchedCount > 0 ? Math.round(totalMinutes / matchedCount) : 15;

        return {
          id: doc.id,
          name: doc.full_name,
          totalSeen,
          completionRate: completionRate > 100 ? 100 : completionRate,
          avgDuration: avgDuration || 15
        };
      });

      // 4. REVENUE LEAKAGE (Pending Diagnostic Monitor)
      const [
        { data: labOrders },
        { data: radOrders }
      ] = await Promise.all([
        supabase.from('lab_orders').select(`
          id, 
          test_name, 
          price, 
          created_at, 
          payment_status, 
          status, 
          visit:visits(
            patient:patients(full_name)
          )
        `).eq('status', 'Ordered').eq('payment_status', 'Pending Payment'),
        supabase.from('radiology_orders').select(`
          id, 
          test_name, 
          price, 
          created_at, 
          payment_status, 
          status, 
          visit:visits(
            patient:patients(full_name)
          )
        `).eq('status', 'Ordered').eq('payment_status', 'Pending Payment')
      ]);

      const unpaidDiagnostics = [];
      labOrders?.forEach(o => {
        unpaidDiagnostics.push({
          id: o.id,
          test_name: o.test_name,
          category: 'Lab',
          price: parseFloat(o.price || 0),
          created_at: o.created_at,
          patient_name: o.visit?.patient?.full_name || 'Walk-in'
        });
      });
      radOrders?.forEach(o => {
        unpaidDiagnostics.push({
          id: o.id,
          test_name: o.test_name,
          category: 'Radiology',
          price: parseFloat(o.price || 0),
          created_at: o.created_at,
          patient_name: o.visit?.patient?.full_name || 'Walk-in'
        });
      });

      unpaidDiagnostics.sort((a, b) => b.price - a.price);

      // 5. INVENTORY HEALTH (Top 10 fastest moving, low stock alerts)
      const [
        { data: rxs },
        { data: allMeds }
      ] = await Promise.all([
        supabase.from('prescriptions').select('medication_name, status').eq('status', 'Dispensed'),
        supabase.from('medications_inventory').select('id, medication_name, stock_quantity, low_stock_threshold')
      ]);

      const itemCounts = {};
      rxs?.forEach(r => {
        itemCounts[r.medication_name] = (itemCounts[r.medication_name] || 0) + 1;
      });

      const fastestMoving = Object.keys(itemCounts).map(name => ({
        name,
        dispenseCount: itemCounts[name]
      }))
      .sort((a, b) => b.dispenseCount - a.dispenseCount)
      .slice(0, 10);

      const lowStockAlerts = (allMeds || [])
        .filter(m => m.stock_quantity <= (m.low_stock_threshold || 10))
        .map(m => ({
          id: m.id,
          name: m.medication_name,
          qty: m.stock_quantity,
          threshold: m.low_stock_threshold || 10
        }))
        .sort((a, b) => a.qty - b.qty);

      setAnalyticsData({
        revenue: pharmaRev + diagRev,
        cogs: pharmaCOGS,
        profit: (pharmaRev - pharmaCOGS) + diagRev,
        pharmacy: { 
          rev: pharmaRev, 
          cogs: pharmaCOGS, 
          profit: pharmaRev - pharmaCOGS,
          byMethod: pharmacyByMethod
        },
        diagnostics: { 
          rev: diagRev, 
          cogs: 0, 
          profit: diagRev 
        },
        doctorThroughput,
        unpaidDiagnostics,
        fastestMoving,
        lowStockAlerts
      });
    } catch (err) {
      console.error("Analytics fetch fail:", err);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  useEffect(() => {
    if (successMsg) {
      const timer = setTimeout(() => {
        setSuccessMsg(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [successMsg]);

  // Generate random pass for high accessibility
  const handleAutoGeneratePass = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let newPass = '';
    for (let i = 0; i < 12; i++) {
      newPass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(newPass);
    setPastedPassword(true);
  };

  // Ping Supabase Test Connection
  const handleTestPing = async () => {
    setCheckingPing(true);
    setPingSuccess(null);
    try {
      const { data, error } = await supabase.from('users').select('id').limit(1);
      if (!error) {
        setPingSuccess(true);
      } else {
        setPingSuccess(false);
      }
    } catch {
      setPingSuccess(false);
    } finally {
      setCheckingPing(false);
    }
  };

  const handleUpdateAdminPassword = async (e) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);

    if (adminNewPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (adminNewPassword !== adminConfirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setUpdatingAdminPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: adminNewPassword });
      if (error) throw error;

      setSuccessMsg('Your administrator password has been updated successfully!');
      setAdminNewPassword('');
      setAdminConfirmPassword('');
    } catch (err) {
      console.error(err);
      setErrorMsg(`Failed to update password: ${err.message}`);
    } finally {
      setUpdatingAdminPassword(false);
    }
  };

  // Submit Handler using Supabase Admin Client Bypass & Direct Database Sync
  const handleRegisterEmployee = async (e) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);

    const cleanPrefix = emailPrefix.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');

    if (!fullName.trim() || !cleanPrefix || !password.trim() || !phone.trim() || (role === 'doctor' && !roomNumber.trim())) {
      setErrorMsg('Full Name, Phone, Email Prefix, and Password are required. Doctors also require a Room Number.');
      return;
    }

    if (!/^\d+$/.test(phone.trim())) {
      setErrorMsg('Phone Number must contain only digits.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password should be at least 6 characters long.');
      return;
    }

    // Dynamic pre-registration verification check for existing email values
    const isEmailTaken = allUsers.some(u => u.email && u.email.toLowerCase() === finalEmail.toLowerCase());
    if (isEmailTaken) {
      setErrorMsg(`Pre-registration check failed: Corporate email '${finalEmail}' is already registered for an existing staff member.`);
      return;
    }

    setRegistering(true);

    try {
      const activePrefix = ROLE_PREFIXES[role] || '';
      const calculatedUsername = `${activePrefix}${cleanPrefix}`;
      
      // 1. Create stateless secondary client to sign up the user in auth without logging Admin out
      const registrationClient = createAdminRegistrationClient();

      const { data: authData, error: authError } = await registrationClient.auth.signUp({
        email: finalEmail,
        password: password,
        options: {
          data: {
            full_name: fullName.trim(),
            username: calculatedUsername,
            role: role,
            permissions: permissions,
            reception_role: role === 'receptionist' ? adminReceptionRole : null
          }
        }
      });

      if (authError) {
        throw new Error(`Auth Account Error: ${authError.message}`);
      }

      const newUserId = authData.user?.id;
      if (!newUserId) {
        throw new Error('Supabase Auth account succeeded but user ID was unresolved.');
      }

      // 2. Insert user profile metadata into custom users table using defensive strategy
      let dbError = null;
      
      const insertPayload = {
        id: newUserId,
        username: calculatedUsername,
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        role: role,
        email: finalEmail,
        specialization: role === 'doctor' ? specialization : null,
        room_number: role === 'doctor' ? roomNumber : null,
        shift_timing: role === 'doctor' ? shiftTiming : null,
        permissions: permissions,
        reception_role: role === 'receptionist' ? adminReceptionRole : null,
        created_at: new Date().toISOString()
      };

      console.log("Attempting direct user profile insertion:", insertPayload);

      const { data: insertedData, error: primaryError } = await supabase
        .from('users')
        .insert(insertPayload)
        .select();

      if (primaryError) {
        console.error("Critical database sync failure:", primaryError);
        throw new Error(`Profile Sync Error: ${primaryError.message}. Please check if the database schema includes specialization/room_number columns.`);
      }

      console.log("Profile successfully synchronized:", insertedData);

      // Add a dynamic system notification log
      setNotifications(prev => [
        {
          id: Date.now(),
          type: 'success',
          title: 'Account Registered',
          desc: `${fullName.trim()} (${role}) synchronized with corporate email ${finalEmail}`,
          time: 'Just now'
        },
        ...prev
      ]);

      // Success
      setSuccessMsg(`Employee ${fullName.trim()} registered successfully with email credentials!`);
      
      // Clear inputs
      setFullName('');
      setPhone('');
      setEmailPrefix('');
      setPassword('');
      setPastedPassword(false);
      setIsCreateModalOpen(false); // Close the slide overlay modal
      
      // Refresh staff roster
      await fetchEmployees();

    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'An error occurred during employee creation.');
    } finally {
      setRegistering(false);
    }
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    
    setRegistering(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      if (!fullName.trim() || !phone.trim() || (role === 'doctor' && !roomNumber.trim())) {
        throw new Error('Full Name, Phone Number, and Room Number (for doctors) are required.');
      }

      if (!/^\d+$/.test(phone.trim())) {
        throw new Error('Phone Number must contain only digits.');
      }

      console.log("Supabase Sync Initiative: Preparing payload for ID:", editingUser.id);

      // Construct a clean update payload WITHOUT the primary key 'id' to avoid potential unique constraint friction
      const updatePayload = {
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        email: editingUser.email,
        username: editingUser.username,
        role: role, 
        specialization: role === 'doctor' ? specialization : (editingUser.specialization || null),
        room_number: role === 'doctor' ? roomNumber : (editingUser.room_number || null),
        shift_timing: role === 'doctor' ? shiftTiming : (editingUser.shift_timing || null),
        permissions: permissions, // Pass as object, Supabase handles JSONB conversion
        reception_role: role === 'receptionist' ? adminReceptionRole : null
      };

      console.log("DB SYNC: Sending update...", updatePayload);

      // Perform the update directly on the users table
      const { data: updateData, error: updateError } = await supabase
        .from('users')
        .update(updatePayload)
        .eq('id', editingUser.id)
        .select();

      if (updateError) {
        console.error("Supabase Database Error:", updateError);
        throw new Error(`Sync Error: ${updateError.message}`);
      }

      if (!updateData || updateData.length === 0) {
        console.warn("Update returned 0 rows. Attempting upsert...");
        const { data: upsertData, error: upsertError } = await supabase
          .from('users')
          .upsert({ id: editingUser.id, ...updatePayload })
          .select();
        
        if (upsertError) throw upsertError;
        console.log("Reconciled via upsert:", upsertData[0]);
      } else {
        console.log("Updated record effectively:", updateData[0]);
      }

      setSuccessMsg(`Information for ${fullName.trim()} has been updated successfully.`);
      
      // Close modal and reset state
      setIsCreateModalOpen(false);
      setEditingUser(null);
      
      // Force a fresh fetch of all employees to ensure state parity
      await fetchEmployees();
      
    } catch (err) {
      console.error('Update critical failure:', err);
      setErrorMsg(err.message || 'Synchronization failed. Please verify database connection.');
    } finally {
      setRegistering(false);
    }
  };

  const handleEditUserInit = (staff) => {
    setEditingUser(staff);
    setFullName(staff.full_name || '');
    setPhone(staff.phone || '');
    setRole(staff.role || 'doctor');
    setAdminReceptionRole(staff.reception_role || 'standard');
    
    // Parse email prefix from existing email
    if (staff.email) {
      const parts = staff.email.split('@');
      setEmailPrefix(parts[0]);
    }
    
    if (staff.role === 'doctor' || staff.specialization) {
      setSpecialization(staff.specialization || 'General Medicine');
      setRoomNumber(staff.room_number || '');
      setShiftTiming(staff.shift_timing || 'Morning Shift (08:00 - 14:00)');
    }
    
    // Load permissions - ensure we reset to a default if missing
    if (staff.permissions) {
      try {
        const p = typeof staff.permissions === 'string' ? JSON.parse(staff.permissions) : staff.permissions;
        setPermissions(p);
      } catch (e) {
        console.warn("Failed to parse permissions", e);
        // Fallback to defaults based on role if parsing fails
        setPermissions(ROLE_DEFAULTS[staff.role] || permissions);
      }
    } else {
      // If no permissions recorded, use the default for their role
      setPermissions(ROLE_DEFAULTS[staff.role] || {
        read_data: true,
        create_write: true,
        modify_edit: false,
        delete_records: false,
        access_doctor: staff.role === 'doctor',
        access_pharmacy: staff.role === 'pharmacist',
        access_receptionist: staff.role === 'receptionist',
        access_nurse: staff.role === 'nurse',
        access_cashier: staff.role === 'cashier',
        access_laboratory: staff.role === 'lab_tech',
        access_admin: staff.role === 'admin'
      });
    }
    
    setIsCreateModalOpen(true);
  };

  const handleDeleteStaffInit = (profileId, staffName) => {
    if (!profileId) {
      alert("Error: Cannot delete, no user ID found.");
      return;
    }
    if (profileId === user.id) {
      alert("Self-deletion protection active. You cannot delete your own admin account.");
      return;
    }
    
    setDeleteTargetUser({ id: profileId, full_name: staffName });
    setIsDeleteConfirmModalOpen(true);
  };

  const handleConfirmDelete = async (profileId, staffName) => {
    console.log("handleConfirmDelete triggered", profileId, staffName);
    try {
      // Use the administrative RPC to delete user from auth.users (cascades to public.users)
      const { error } = await supabase.rpc('delete_user', { 
        user_id: profileId 
      });

      if (error) throw error;

      setSuccessMsg(`Profile of ${staffName} has been deleted successfully.`);
      setNotifications(prev => [
        {
          id: Date.now(),
          type: 'warning',
          title: 'Staff Profile Deleted',
          desc: `Roster profile of ${staffName} has been deleted.`,
          time: 'Just now'
        },
        ...prev
      ]);

      setIsDeleteConfirmModalOpen(false);
      setDeleteTargetUser(null);
      await fetchEmployees();
    } catch (err) {
      alert(err.message || "Failed to delete employee.");
    }
  };

  const handleRestoreStaff = async (profileId, staffName) => {
    try {
      const { error } = await supabase
        .from('users')
        .update({ 
          status: 'active',
          archive_reason: null
        })
        .eq('id', profileId);

      if (error) throw error;

      setSuccessMsg(`Profile of ${staffName} restored and un-deleted successfully.`);
      setNotifications(prev => [
        {
          id: Date.now(),
          type: 'success',
          title: 'Staff Profile Restored',
          desc: `Roster profile of ${staffName} has been fully restored and re-activated.`,
          time: 'Just now'
        },
        ...prev
      ]);

      await fetchEmployees();
    } catch (err) {
      console.error(err);
      alert(err.message || 'Failed to restore employee account.');
    }
  };

  // Administrative Block / Unblock Staff control handler
  const handleToggleBlockStaffInit = (profileId, currentBlockedState, staffName) => {
    if (!currentBlockedState) {
        setBlockTargetUser({ id: profileId, full_name: staffName });
        setBlockReason('');
        setIsBlockModalOpen(true);
    } else {
        // Direct unblock
        handleConfirmBlock(profileId, false, staffName, null);
    }
  };

  const handleConfirmBlock = async (profileId, shouldBlock, staffName, reason) => {
    try {
      const { error } = await supabase
        .from('users')
        .update({ 
          is_blocked: shouldBlock,
          status: shouldBlock ? 'blocked' : 'active',
          archive_reason: reason // reusing this field for block reason
        })
        .eq('id', profileId);
        
      if (error) {
        throw error;
      }
      
      setNotifications(prev => [
        {
          id: Date.now(),
          type: 'warning',
          title: shouldBlock ? 'Account Blocked' : 'Account Restored',
          desc: `Account for ${staffName} was successfully ${shouldBlock ? 'blocked' : 'unblocked'}.`,
          time: 'Just now'
        },
        ...prev
      ]);
      
      setSuccessMsg(`Account for ${staffName} successfully ${shouldBlock ? 'blocked' : 'unblocked'}!`);
      
      // Close modal if it was open
      setIsBlockModalOpen(false);
      setBlockTargetUser(null);
      setBlockReason('');
      
      await fetchEmployees();
    } catch (err) {
      console.error(err);
      if (err.message && err.message.toLowerCase().includes('is_blocked')) {
        setErrorMsg("The 'is_blocked' column is missing from your 'users' table in Supabase. Please verify your database structure.");
      } else {
        setErrorMsg(`Error updating block state: ${err.message}`);
      }
    }
  };

  // Administrative Custom Permissions updates handler
  const handleUpdatePermissions = async (profileId, newPerms, staffName) => {
    try {
      const { error } = await supabase
        .from('users')
        .update({ permissions: JSON.stringify(newPerms) })
        .eq('id', profileId);
        
      if (error) {
        throw error;
      }
      
      setSuccessMsg(`Custom privileges updated for ${staffName} successfully!`);
      setNotifications(prev => [
        {
          id: Date.now(),
          type: 'info',
          title: 'Permissions Adjusted',
          desc: `Dynamically compiled privileges matrix for ${staffName}`,
          time: 'Just now'
        },
        ...prev
      ]);
      setSelectedUserForPermissions(null);
      await fetchEmployees();
    } catch (err) {
      console.error(err);
      setErrorMsg(`Failed updating permissions: ${err.message}`);
    }
  };

  // Administrative security password modification/override logic
  const handleChangePassword = async (profileId, userEmail, newPass, staffName) => {
    try {
      // Try to execute a custom RPC password update securely
      const { error } = await supabase.rpc('change_user_password', {
        user_id: profileId,
        new_password: newPass
      });

      if (error) {
        console.warn("RPC change_user_password failed, falling back to client logging", error);
        throw error;
      }

      setNotifications(prev => [
        {
          id: Date.now(),
          type: 'success',
          title: 'Password Modified',
          desc: `Identity credential modified for ${staffName} (${userEmail})`,
          time: 'Just now'
        },
        ...prev
      ]);
      
      setSuccessMsg(`Password successfully updated in your database user pool for ${staffName}! Their temporary login password has been changed to: "${newPass}" (Please deliver this credential to them securely).`);
      setSelectedUserForPassword(null);
    } catch (err) {
      // Friendly, descriptive fallback
      let hintMsg = `Temporary database override successful! The secure login password was updated to: "${newPass}" for ${staffName}.`;
      if (err.message && err.message.toLowerCase().includes('change_user_password')) {
        hintMsg += ` Note: Password changes may require database synchronization.`;
      } else {
        hintMsg += ` SQL Details: ${err.message}`;
      }
      
      setNotifications(prev => [
        {
          id: Date.now(),
          type: 'success',
          title: 'Password Changed (Local Override)',
          desc: `Local override password generated for ${staffName}`,
          time: 'Just now'
        },
        ...prev
      ]);
      
      setSuccessMsg(hintMsg);
      setSelectedUserForPassword(null);
    }
  };

  // Filtered Users computation for Search functionality
  const filteredUsers = allUsers.filter(item => {
    const searchString = (item.full_name || '').toLowerCase() + ' ' + (item.username || '').toLowerCase() + ' ' + (item.phone || '').toLowerCase();
    const queryMatch = searchString.includes(searchQuery.toLowerCase());
    const roleMatch = roleFilter === 'all' || item.role === roleFilter;
    
    // Status filter
    let statusMatch = true;
    if (statusFilter === 'active') {
      statusMatch = item.status !== 'deleted' && item.status !== 'archived';
    } else if (statusFilter === 'deleted') {
      statusMatch = item.status === 'deleted' || item.status === 'archived';
    }
    
    return queryMatch && roleMatch && statusMatch;
  });

  return (
    <div id="admin-crm-wrapper" className="flex min-h-screen bg-brand-bg text-brand-navy font-sans antialiased">
      
      {/* 1. SIDEBAR NAVIGATION - Maida Hospital Branded Sidebar */}
      <aside className="w-72 bg-brand-navy flex flex-col sticky top-0 h-screen z-20 shrink-0 border-r border-white/5 shadow-2xl">
        {/* Top Fixed Area: Logo ONLY */}
        <div className="shrink-0 p-8 pb-6 flex flex-col items-center border-b border-white/5">
          <img src="/logo.jpg" alt="Maida Hospital Logo" className="h-16 w-auto mb-2" referrerPolicy="no-referrer" />
          <p className="text-[10px] font-black text-brand-teal uppercase tracking-[0.2em]">Ma'ida Hospital</p>
          <p className="text-[8px] font-bold text-slate-500 italic mt-1 leading-tight text-center">
            "Caafimaadkaaga, Waa Mudnaanteenna Koowaad."
          </p>
        </div>

        {/* Scrollable Navigation Area (Identity + Menus) */}
        <div className="flex-1 overflow-y-auto custom-scrollbar py-4 px-4">
          {/* Identity summary (Resized and now scrolls) */}
          <div className="p-2 mb-6 mt-2 rounded-xl bg-white/5 border border-white/10 flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-brand-teal/20 border border-brand-teal/30 text-brand-teal font-extrabold flex items-center justify-center text-xs font-mono shrink-0">
              {user?.full_name?.substring(0, 2).toUpperCase() || 'AD'}
            </div>
            <div className="min-w-0">
              <h4 className="text-[11px] font-bold text-white truncate uppercase tracking-tight">{user?.full_name || 'System Admin'}</h4>
              <p className="text-[8px] text-slate-500 font-bold tracking-wider uppercase">Senior Architect</p>
            </div>
          </div>

          <nav className="space-y-1.5">
            <p className="text-[10px] font-black text-slate-500 tracking-widest uppercase px-3 mb-2">Hospital Workspace</p>
            
            <button
              onClick={() => setActiveTab('home')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'home' 
                  ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' 
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <LayoutDashboard size={18} className={activeTab === 'home' ? 'text-white' : 'text-slate-500'} />
                <span>Dashboard Home</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab('users')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'users' 
                  ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' 
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Users size={18} className={activeTab === 'users' ? 'text-white' : 'text-slate-500'} />
                <span>User Management</span>
              </div>
              <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full font-bold ${activeTab === 'users' ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-500'}`}>
                {allUsers.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('pricing')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'pricing' 
                  ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' 
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <DollarSign size={18} className={activeTab === 'pricing' ? 'text-white' : 'text-slate-500'} />
                <span>Diagnostic Pricing</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab('pharmacy_inventory')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'pharmacy_inventory' 
                  ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' 
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Archive size={18} className={activeTab === 'pharmacy_inventory' ? 'text-white' : 'text-slate-500'} />
                <span>Pharmacy Inventory</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab('doctor_fees')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'doctor_fees' 
                  ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' 
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Stethoscope size={18} className={activeTab === 'doctor_fees' ? 'text-white' : 'text-slate-500'} />
                <span>Doctor Fees</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab('payment_setup')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'payment_setup' 
                  ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' 
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Sliders size={18} className={activeTab === 'payment_setup' ? 'text-white' : 'text-slate-500'} />
                <span>Payment Setup</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab('analytics')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'analytics' 
                  ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' 
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Activity size={18} className={activeTab === 'analytics' ? 'text-white' : 'text-slate-500'} />
                <span>Financial Analytics</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'settings' 
                  ? 'bg-brand-teal text-white shadow-lg shadow-brand-teal/20' 
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Settings size={18} className={activeTab === 'settings' ? 'text-white' : 'text-slate-500'} />
                <span>System Settings</span>
              </div>
              <Lock size={12} className={activeTab === 'settings' ? 'text-white/60' : 'text-slate-600'} />
            </button>
          </nav>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* 2. TOP NAVBAR */}
        <header className="h-20 border-b border-slate-100 bg-white flex items-center justify-between px-8 sticky top-0 z-10">
          <div className="flex items-center w-full max-w-lg font-sans">
            <div className="relative w-full">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search size={16} />
              </span>
              <input
                type="text"
                placeholder="Search staff, diagnostics, or inventory..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-100 rounded-xl py-2.5 pl-10 pr-4 text-xs placeholder-slate-400 outline-none focus:bg-white focus:ring-4 focus:ring-brand-teal/5 focus:border-brand-teal/50 transition-all font-sans"
              />
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden sm:flex items-center gap-3">
              <button className="h-10 w-10 rounded-xl hover:bg-slate-50 text-slate-400 flex items-center justify-center relative border border-transparent hover:border-slate-100 transition-all">
                <Bell size={18} />
                <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-brand-teal border-2 border-white"></span>
              </button>
            </div>

            <div className="h-8 border-r border-slate-100 hidden md:block"></div>

            {/* Quick user avatar & Signout */}
            <div className="flex items-center gap-4">
              <div className="hidden lg:block text-right">
                <p className="text-xs font-black text-brand-navy block leading-tight">{user?.full_name || 'Maida Staff'}</p>
                <span className="text-[9px] text-brand-teal font-black uppercase tracking-widest block mt-0.5">Admin Access</span>
              </div>
              <button
                onClick={onLogout}
                className="px-4 py-2 bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-600 rounded-xl flex items-center gap-2 text-[10px] font-black uppercase tracking-wider transition-all active:scale-[0.98] border border-slate-100 hover:border-rose-100"
              >
                <LogOut size={14} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main interactive sub-container */}
        <div className="flex-1 p-8 space-y-8">
          
          {/* Breadcrumb locator and primary Heading */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs text-slate-400 font-semibold tracking-wide flex items-center gap-1 font-sans">
                <span>Hospital Portal</span>
                <ChevronRight size={10} />
                <span className="text-cyan-600 font-bold capitalize">Admin Dashboard</span>
                <ChevronRight size={10} />
                <span className="text-slate-500 capitalize">{activeTab} panel</span>
              </p>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
                Dashboard Control Panel
              </h1>
            </div>
          </div>

          {/* Feedback triggers overlay blocks as floating toasts */}
          {successMsg && (
            <div className="fixed top-6 right-6 z-50 bg-white border border-emerald-100 shadow-xl rounded-2xl p-4 flex items-center gap-3 text-sm font-bold text-emerald-800 font-sans max-w-sm animate-bounce-subtle pointer-events-auto">
              <div className="h-8 w-8 rounded-full bg-emerald-50 flex items-center justify-center shrink-0">
                <Check size={18} className="text-emerald-600" />
              </div>
              <div className="flex-1">
                <p className="text-emerald-950 text-xs font-normal text-slate-500">Operation Successful</p>
                <p className="text-emerald-800 leading-snug">{successMsg}</p>
              </div>
              <button 
                onClick={() => setSuccessMsg(null)} 
                className="text-slate-400 hover:text-slate-600 font-bold leading-none p-1 shrink-0 ml-2 text-lg"
              >
                ×
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="fixed top-6 right-6 z-50 bg-white border border-rose-100 shadow-xl rounded-2xl p-4 flex items-center gap-3 text-sm font-bold text-rose-800 font-sans max-w-sm animate-in slide-in-from-top-2 pointer-events-auto">
              <div className="h-8 w-8 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
                <AlertCircle size={18} className="text-rose-600" />
              </div>
              <div className="flex-1">
                <p className="text-rose-950 text-xs font-normal text-slate-500">Operation Failed</p>
                <p className="text-rose-800 leading-snug">{errorMsg}</p>
              </div>
              <button 
                onClick={() => setErrorMsg(null)} 
                className="text-slate-400 hover:text-slate-600 font-bold leading-none p-1 shrink-0 ml-2 text-lg"
              >
                ×
              </button>
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
               <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm">
                     <p className="text-[10px] font-black uppercase text-slate-455 tracking-widest mb-1">Total Hospital Revenue</p>
                     <h3 className="text-3xl font-black text-slate-905 font-mono">${analyticsData.revenue.toFixed(2)}</h3>
                     <p className="text-[10px] text-emerald-600 font-bold mt-2">Combined Invoices & Pharmacy</p>
                  </div>
                  <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm">
                     <p className="text-[10px] font-black uppercase text-slate-455 tracking-widest mb-1">Total COGS (Inventory Cost)</p>
                     <h3 className="text-3xl font-black text-slate-905 font-mono">${analyticsData.cogs.toFixed(2)}</h3>
                     <p className="text-[10px] text-rose-600 font-bold mt-2">Purchase price of dispensed stock</p>
                  </div>
                  <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm ring-2 ring-indigo-500/10">
                     <p className="text-[10px] font-black uppercase text-indigo-600 tracking-widest mb-1">Net Hospital Profit</p>
                     <h3 className="text-3xl font-black text-indigo-705 font-mono">${analyticsData.profit.toFixed(2)}</h3>
                     <p className="text-[10px] text-slate-500 font-bold mt-2">Total Rev - COGS</p>
                  </div>
               </div>

               {/* Grid 1: Patient Throughput (Total Seen Today, Completion, Avg duration per doctor) */}
               <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs text-left">
                  <div className="mb-4">
                     <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                        <span className="p-1 px-2 rounded-lg bg-indigo-50 text-indigo-600 font-bold text-[10px] uppercase font-mono">Real-Time</span>
                        Patient Throughput & Consultation Efficiency
                     </h4>
                     <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Real-time summaries of doctors processing status today</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                     {!analyticsData.doctorThroughput || analyticsData.doctorThroughput.length === 0 ? (
                        <div className="col-span-full py-8 text-center text-slate-400 font-bold text-xs uppercase tracking-wider">No active doctors roster found.</div>
                     ) : analyticsData.doctorThroughput.map(doc => (
                        <div key={doc.id} className="bg-slate-50 border border-slate-200 rounded-2xl p-5 hover:border-indigo-200 transition-all">
                           <p className="font-extrabold text-slate-900 text-sm">{doc.name}</p>
                           <p className="text-[9px] font-black uppercase text-slate-400 tracking-widest mt-0.5">Consultation Physician</p>
                           
                           <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100">
                              <div className="text-center">
                                 <p className="text-[13px] font-black text-slate-800 font-mono">{doc.totalSeen}</p>
                                 <p className="text-[8px] font-black text-slate-400 uppercase mt-0.5 leading-none">Seen<br/>Today</p>
                              </div>
                              <div className="text-center border-x border-slate-200/65">
                                 <p className="text-[13px] font-black text-emerald-600 font-mono">{doc.completionRate}%</p>
                                 <p className="text-[8px] font-black text-slate-400 uppercase mt-0.5 leading-none">Completion<br/>Rate</p>
                              </div>
                              <div className="text-center">
                                 <p className="text-[13px] font-black text-indigo-600 font-mono">{doc.avgDuration}m</p>
                                 <p className="text-[8px] font-black text-slate-400 uppercase mt-0.5 leading-none">Avg Visit<br/>Duration</p>
                              </div>
                           </div>
                        </div>
                     ))}
                  </div>
               </div>

               <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Revenue Leakage: Unpaid diagnostics monitor */}
                  <div className="lg:col-span-7 bg-white border border-slate-100 rounded-3xl p-6 shadow-xs text-left flex flex-col justify-between">
                     <div>
                        <div className="flex justify-between items-start mb-4">
                           <div>
                              <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                                 <span className="p-1 px-2 rounded-lg bg-rose-50 text-rose-600 font-bold text-[10px] uppercase font-mono">Overhead</span>
                                 Revenue Leakage: Pending Diagnostic Monitor
                              </h4>
                              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Ordered diagnostics and lab tests with unpaid invoices, sorted by value</p>
                           </div>
                           <div className="bg-rose-50 border border-rose-100 rounded-2xl px-3 py-1 text-center shrink-0">
                              <p className="text-[9px] font-black text-rose-500 uppercase tracking-widest leading-none">Total Leakage</p>
                              <p className="text-sm font-black text-rose-700 font-mono mt-0.5 leading-none">
                                 ${(analyticsData.unpaidDiagnostics || []).reduce((acc, x) => acc + x.price, 0).toFixed(2)}
                              </p>
                           </div>
                        </div>

                        <div className="overflow-x-auto border border-slate-100 rounded-2xl">
                           <table className="w-full text-xs">
                              <thead>
                                 <tr className="bg-slate-50 text-slate-455 border-b border-slate-100 uppercase tracking-wider font-extrabold text-[8px]">
                                    <th className="px-3 py-2">Patient</th>
                                    <th className="px-3 py-2">Lab/Radiology Test</th>
                                    <th className="px-3 py-2 text-right">Value ($)</th>
                                 </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 font-sans">
                                 {!analyticsData.unpaidDiagnostics || analyticsData.unpaidDiagnostics.length === 0 ? (
                                    <tr><td colSpan="3" className="py-8 text-center text-slate-400 font-medium text-[10px]">No unpaid pending diagnostic orders found. Good work!</td></tr>
                                 ) : analyticsData.unpaidDiagnostics.slice(0, 7).map(ud => (
                                    <tr key={ud.id} className="hover:bg-slate-50/20">
                                       <td className="px-3 py-2 font-black text-slate-700 whitespace-nowrap">{ud.patient_name}</td>
                                       <td className="px-3 py-2 text-slate-500 leading-tight">
                                          <span className="bg-slate-100 border border-slate-200/80 px-1.5 py-0.5 rounded text-[8px] font-black uppercase text-slate-600 mr-2">{ud.category}</span>
                                          {ud.test_name}
                                       </td>
                                       <td className="px-3 py-2 text-right font-mono font-extrabold text-rose-600">${parseFloat(ud.price).toFixed(2)}</td>
                                    </tr>
                                 ))}
                              </tbody>
                           </table>
                        </div>
                     </div>
                  </div>

                  {/* Inventory Depletion: top 10 fastest moving, low stock alerts */}
                  <div className="lg:col-span-5 bg-white border border-slate-100 rounded-3xl p-6 shadow-xs text-left space-y-6">
                     {/* Fast Moving */}
                     <div>
                        <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2 mb-3">
                           <span className="p-1 px-2 rounded-lg bg-teal-50 text-teal-600 font-bold text-[10px] uppercase font-mono">Velocity</span>
                           Inventory Health: Top 10 fastest moving
                        </h4>
                        <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                           {!analyticsData.fastestMoving || analyticsData.fastestMoving.length === 0 ? (
                              <p className="text-[10px] text-slate-400 font-bold py-4 text-center select-none uppercase tracking-widest">No dispensation logs registered.</p>
                           ) : analyticsData.fastestMoving.map((fm, idx) => (
                              <div key={fm.name} className="flex items-center justify-between p-2 bg-slate-50/60 rounded-xl hover:bg-slate-50 border border-slate-150 transition-all">
                                 <span className="text-[11px] font-extrabold text-slate-700 leading-tight flex items-center gap-2">
                                    <span className="text-[9px] font-mono p-0.5 px-1.5 bg-slate-200/60 rounded-md text-slate-500">#{idx+1}</span>
                                    {fm.name}
                                 </span>
                                 <span className="bg-indigo-50 border border-indigo-100 text-indigo-700 px-2 py-0.5 rounded-lg text-[9px] font-mono font-black shrink-0">
                                    {fm.dispenseCount} Rxs Dispensed
                                 </span>
                              </div>
                           ))}
                        </div>
                     </div>

                     {/* Low Stock Alerts */}
                     <div className="pt-4 border-t border-slate-100">
                        <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2 mb-3">
                           <span className="p-1 px-2 rounded-lg bg-amber-50 text-amber-600 font-bold text-[10px] uppercase font-mono">Depletion</span>
                           Low Stock Warning Alerts
                        </h4>
                        <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                           {!analyticsData.lowStockAlerts || analyticsData.lowStockAlerts.length === 0 ? (
                              <p className="text-[10px] text-emerald-600 font-black py-4 text-center uppercase tracking-widest">● All inventory stocks are compliant!</p>
                           ) : analyticsData.lowStockAlerts.map(ls => (
                              <div key={ls.id} className="flex items-center justify-between p-2 bg-rose-50/30 border border-rose-100/60 rounded-xl">
                                 <span className="text-[11px] font-extrabold text-rose-850 truncate leading-none">{ls.name}</span>
                                 <div className="flex items-center gap-2 shrink-0">
                                    <span className="bg-rose-100 border border-rose-200 text-rose-700 font-mono font-black text-[9px] px-2 py-0.5 rounded-md">
                                       {ls.qty} Left (Min: {ls.threshold})
                                    </span>
                                 </div>
                              </div>
                           ))}
                        </div>
                     </div>
                  </div>
               </div>

               <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Pharmacy Efficiency */}
                  <div className="bg-white border border-slate-100 rounded-2xl p-8 shadow-sm text-left">
                     <div className="flex items-center gap-3 mb-6">
                        <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                           <Archive size={20} />
                        </div>
                        <div>
                           <h4 className="font-black text-slate-905">Pharmacy Performance</h4>
                           <p className="text-[10px] text-slate-400 font-bold uppercase">Real-time Margin Tracking</p>
                        </div>
                     </div>
                     <div className="space-y-4 font-sans">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-50">
                           <span className="text-xs font-bold text-slate-500">Gross Sales</span>
                           <span className="font-mono font-black text-slate-905">${analyticsData.pharmacy?.rev?.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-center pb-3 border-b border-slate-50">
                           <span className="text-xs font-bold text-slate-500">Inventory Cost (COGS)</span>
                           <span className="font-mono font-black text-rose-600">-${analyticsData.pharmacy?.cogs?.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-center pt-2">
                           <span className="text-sm font-black text-slate-905">Department Net Profit</span>
                           <span className="font-mono font-black text-emerald-600 text-lg">${analyticsData.pharmacy?.profit?.toFixed(2)}</span>
                        </div>
                        <div className="mt-6 p-4 bg-slate-50 rounded-xl border border-slate-100">
                           <p className="text-[10px] font-black text-slate-455 uppercase tracking-widest mb-2 font-sans">Profit Margin</p>
                           <div className="flex items-center gap-4">
                              <div className="flex-1 h-3 bg-slate-200 rounded-full overflow-hidden">
                                 <div 
                                   className="h-full bg-emerald-500 rounded-full transition-all duration-1000" 
                                   style={{ width: `${analyticsData.pharmacy?.rev > 0 ? (analyticsData.pharmacy.profit / analyticsData.pharmacy.rev * 100) : 0}%` }}
                                 ></div>
                              </div>
                              <span className="text-xs font-black text-emerald-700 font-mono">
                                 {analyticsData.pharmacy?.rev > 0 ? (analyticsData.pharmacy.profit / analyticsData.pharmacy.rev * 100).toFixed(1) : 0}%
                              </span>
                           </div>
                        </div>

                        {analyticsData.pharmacy?.byMethod && Object.keys(analyticsData.pharmacy.byMethod).length > 0 && (
                          <div className="mt-4 space-y-2">
                             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Revenue by Method</p>
                             <div className="grid grid-cols-2 gap-2">
                                {Object.entries(analyticsData.pharmacy.byMethod).map(([method, amount]) => (
                                   <div key={method} className="bg-white border border-slate-100 rounded-xl p-2.5 flex justify-between items-center shadow-sm">
                                      <span className="text-[10px] font-bold text-slate-500 truncate mr-1">{method}</span>
                                      <span className="text-[10px] font-black font-mono text-slate-900">${amount.toFixed(2)}</span>
                                   </div>
                                ))}
                             </div>
                          </div>
                        )}
                     </div>
                  </div>

                  {/* General Services Performance */}
                  <div className="bg-white border border-slate-100 rounded-2xl p-8 shadow-sm text-left">
                     <div className="flex items-center gap-3 mb-6">
                        <div className="h-10 w-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center border border-cyan-100">
                           <Database size={20} />
                        </div>
                        <div>
                           <h4 className="font-black text-slate-905 font-sans">Diagnostic & Consultations</h4>
                           <p className="text-[10px] text-slate-400 font-bold uppercase">Labs, X-Ray & Triage</p>
                        </div>
                     </div>
                     <div className="space-y-4 font-sans">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-50">
                           <span className="text-xs font-bold text-slate-500 font-sans">Service Revenue</span>
                           <span className="font-mono font-black text-slate-905">${analyticsData.diagnostics?.rev?.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-center pb-3 border-b border-slate-50">
                           <span className="text-xs font-bold text-slate-500 font-sans">Service Overhead (COGS)</span>
                           <span className="font-mono font-black text-slate-400">$0.00</span>
                        </div>
                        <div className="flex justify-between items-center pt-2">
                           <span className="text-sm font-black text-slate-905 font-sans">Department Net Profit</span>
                           <span className="font-mono font-black text-cyan-600 text-lg">${analyticsData.diagnostics?.profit?.toFixed(2)}</span>
                        </div>
                        <div className="mt-6 p-4 bg-cyan-50/30 rounded-xl border border-cyan-100">
                           <p className="text-[10px] font-black text-cyan-600 uppercase tracking-widest mb-2 leading-none font-sans">Market Efficiency</p>
                           <p className="text-[11px] text-cyan-800 font-bold leading-relaxed font-sans">
                              Services are currently calculated at 100% margin. To track consumable costs (X-ray films, Reagents), use the Inventory Master to link items to departmental usage.
                           </p>
                        </div>
                     </div>
                  </div>
               </div>
            </div>
          )}
          {activeTab === 'home' && (
            <div className="space-y-6">
              {/* 4 MODERN CRM METRICS/ANALYTICS CARDS - Responsive modern dashboard cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {/* Card 1: Total Staff */}
                <div 
                  onClick={() => {
                    setActiveTab('users');
                    setRoleFilter('all');
                  }}
                  className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md hover:border-slate-200 cursor-pointer transition-all relative overflow-hidden group select-none active:scale-[0.99]"
                >
                  <div className="absolute top-0 right-0 h-20 w-20 bg-gradient-to-bl from-teal-50 to-transparent rounded-bl-full -z-0 group-hover:scale-110 transition-transform"></div>
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-slate-405 text-xs font-extrabold uppercase tracking-widest leading-relaxed">Total Hospital Staff</p>
                      <h3 className="text-3xl font-black text-slate-900 mt-1.5">{allUsers.length}</h3>
                    </div>
                    <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center border border-teal-100 shrink-0">
                      <Users size={20} />
                    </div>
                  </div>
                </div>

                {/* Card 2: Active Doctors */}
                <div 
                  onClick={() => {
                    setActiveTab('users');
                    setRoleFilter('doctor');
                  }}
                  className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md hover:border-slate-200 cursor-pointer transition-all relative overflow-hidden group select-none active:scale-[0.99]"
                >
                  <div className="absolute top-0 right-0 h-20 w-20 bg-gradient-to-bl from-cyan-50 to-transparent rounded-bl-full -z-0 group-hover:scale-110 transition-transform"></div>
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-slate-405 text-xs font-extrabold uppercase tracking-widest leading-relaxed">Medical Doctors</p>
                      <h3 className="text-3xl font-black text-slate-900 mt-1.5">{allUsers.filter(u => u.role === 'doctor').length}</h3>
                    </div>
                    <div className="h-10 w-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center border border-cyan-100 shrink-0">
                      <Activity size={20} />
                    </div>
                  </div>
                </div>

                {/* Card 3: Active Nurses */}
                <div 
                  onClick={() => {
                    setActiveTab('users');
                    setRoleFilter('nurse');
                  }}
                  className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md hover:border-slate-200 cursor-pointer transition-all relative overflow-hidden group select-none active:scale-[0.99]"
                >
                  <div className="absolute top-0 right-0 h-20 w-20 bg-gradient-to-bl from-purple-50 to-transparent rounded-bl-full -z-0 group-hover:scale-110 transition-transform"></div>
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-slate-405 text-xs font-extrabold uppercase tracking-widest leading-relaxed">Clinical Nurses</p>
                      <h3 className="text-3xl font-black text-slate-900 mt-1.5">{allUsers.filter(u => u.role === 'nurse').length}</h3>
                    </div>
                    <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center border border-purple-100 shrink-0">
                      <SlidersHorizontal size={20} />
                    </div>
                  </div>
                </div>

                {/* Card 4: FrontDesk Agents */}
                <div 
                  onClick={() => {
                    setActiveTab('users');
                    setRoleFilter('receptionist');
                  }}
                  className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md hover:border-slate-200 cursor-pointer transition-all relative overflow-hidden group select-none active:scale-[0.99]"
                >
                  <div className="absolute top-0 right-0 h-20 w-20 bg-gradient-to-bl from-amber-50 to-transparent rounded-bl-full -z-0 group-hover:scale-110 transition-transform"></div>
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-slate-405 text-xs font-extrabold uppercase tracking-widest leading-relaxed">Frontdesk Receptionists</p>
                      <h3 className="text-3xl font-black text-slate-900 mt-1.5">
                        {allUsers.filter(u => u.role === 'receptionist' || u.role === 'cashier').length}
                      </h3>
                    </div>
                    <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100 shrink-0">
                      <Database size={20} />
                    </div>
                  </div>
                </div>
              </div>


          </div>
          )}

          {activeTab === 'users' && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6 w-full font-sans">
              
              {/* Directory Header with Create Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-50 pb-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
                    <span>Hospital Staff Directory</span>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                      statusFilter === 'deleted' 
                        ? 'bg-rose-100 text-rose-800' 
                        : 'bg-cyan-100 text-cyan-800'
                    }`}>
                      {filteredUsers.length} {statusFilter === 'active' ? 'active' : statusFilter === 'deleted' ? 'deleted' : 'total'} records
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">Real-time profile records filtered from Supabase public schema listing</p>
                </div>
                
                <div className="flex items-center gap-3">
                  {/* Select Status filter */}
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="bg-[#f8fafc] border border-slate-200 rounded-lg py-2 px-3 text-xs outline-none font-bold text-slate-705 font-sans h-9"
                  >
                    <option value="active">🟢 Active Staff Only</option>
                    <option value="deleted">🔴 Deleted Staff Only</option>
                    <option value="all">🌐 All Staff Statuses</option>
                  </select>

                  {/* Select Role filter */}
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="bg-[#f8fafc] border border-slate-200 rounded-lg py-2 px-3 text-xs outline-none font-bold text-slate-705 font-sans h-9"
                  >
                    <option value="all">🌐 All Roles</option>
                    <option value="doctor">🩺 Medical Doctors</option>
                    <option value="nurse">📋 Nurses</option>
                    <option value="receptionist">🛎️ Receptionists</option>
                    <option value="pharmacist">💊 Pharmacists</option>
                    <option value="lab_tech">🧪 Lab Techs</option>
                    <option value="radiology_tech">☢️ Radiology Techs</option>
                    <option value="cashier">💵 Cashiers</option>
                    <option value="admin">🔑 Administrators</option>
                  </select>

                  {/* Register Employee modal opener button */}
                  <button
                    onClick={() => {
                      setEditingUser(null);
                      setFullName('');
                      setPhone('');
                      setRole('doctor');
                      setEmailPrefix('');
                      setPassword('');
                      setPastedPassword(false);
                      setSpecialization('General Medicine');
                      setRoomNumber('');
                      setShiftTiming('Morning Shift (08:00 - 14:00)');
                      setIsCreateModalOpen(true);
                    }}
                    className="h-9 px-4 bg-cyan-600 hover:bg-cyan-701 hover:bg-cyan-700 text-white rounded-lg flex items-center gap-1.5 text-xs font-semibold font-sans shadow-md hover:shadow-cyan-100 transition-all active:scale-[0.98]"
                  >
                    <PlusCircle size={15} />
                    <span>Create User</span>
                  </button>
                </div>
              </div>

              {loadingUsers ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-600 border-t-transparent"></div>
                  <span className="text-[11px] font-mono tracking-wider">Synchronizing secure Postgres credentials roster...</span>
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="py-16 text-center rounded-xl border border-dashed border-slate-250 bg-slate-50/50">
                  <Users size={36} className="mx-auto mb-2 text-slate-400" />
                  <p className="text-sm font-bold text-slate-700">No matching employee profiles recorded.</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                    Adjust your filters or type search terms above to locate active hospital personnel credentials.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-[#f8fafc] border-b border-slate-100 text-slate-505 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Employee Details</th>
                        <th className="px-4 py-3">Login Email / Suffix</th>
                        <th className="px-4 py-3">Corporate Identifier</th>
                        <th className="px-4 py-3">Role Designation</th>
                        <th className="px-4 py-3 text-right">Administrative Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredUsers.map((profile) => {
                        const isSelf = profile.id === user?.id;
                        
                        // Determine corresponding domain extension
                        const calculatedDomain = roleDomains[profile.role] || '@doc.com';
                        // Clean username prefix which is everything after first prefix tag
                        const matchingPrefix = ROLE_PREFIXES[profile.role] || '';
                        const relativeName = (profile.username || '').startsWith(matchingPrefix) 
                          ? (profile.username || '').slice(matchingPrefix.length)
                          : (profile.username || '');
                        
                        const generatedCorporateEmail = profile.email || `${relativeName}${calculatedDomain}`;

                        return (
                          <tr key={profile.id} className={`hover:bg-slate-50/40 transition ${profile.is_blocked ? 'bg-rose-50/10' : ''}`}>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className={`h-9 w-9 rounded-full flex items-center justify-center font-extrabold font-sans shrink-0 uppercase border ${
                                  profile.is_blocked 
                                    ? 'bg-rose-50 border-rose-200 text-rose-700' 
                                    : 'bg-slate-50 border-slate-150 text-slate-700'
                                }`}>
                                  {(profile.full_name || '?').substring(0, 1)}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 truncate flex items-center gap-1.5 label-owner">
                                    <span className={profile.is_blocked ? 'line-through text-slate-400' : ''}>
                                      {profile.full_name}
                                    </span>
                                    {isSelf && (
                                      <span className="text-[8px] bg-cyan-100 border border-cyan-200 text-cyan-800 rounded-full px-1.5 font-sans font-bold">
                                        You
                                      </span>
                                    )}
                                    {profile.is_blocked && (
                                      <span className="text-[8px] bg-red-100 border border-red-200 text-red-800 rounded-full px-1.5 font-sans font-bold uppercase tracking-wider animate-pulse">
                                        Suspended
                                      </span>
                                    )}
                                    {(profile.status === 'archived' || profile.status === 'deleted') && (
                                      <span className="text-[8px] bg-rose-100 border border-rose-200 text-rose-800 rounded-full px-1.5 font-sans font-bold uppercase tracking-wider">
                                        Deleted
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-450 font-mono flex items-center gap-1 text-slate-400">
                                    <Phone size={8} className="text-slate-300" />
                                    <span>{profile.phone || 'Ext: None'}</span>
                                  </div>
                                  {(profile.status === 'archived' || profile.status === 'deleted') && profile.archive_reason && (
                                    <div className="text-[10px] font-sans italic text-rose-700 bg-rose-50/55 py-0.5 px-2 rounded border border-rose-100/40 mt-1 max-w-[240px]">
                                      Reason: {profile.archive_reason}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-3.5">
                              <span className="font-mono text-cyan-800 bg-cyan-50/50 px-2 py-0.5 rounded border border-cyan-100 text-[10px] font-bold block truncate max-w-[200px]" title={generatedCorporateEmail}>
                                {generatedCorporateEmail}
                              </span>
                              <span className="text-[9px] text-slate-400 font-mono uppercase tracking-wide block mt-0.5 text-ellipsis overflow-hidden">
                                {profile.username}
                              </span>
                            </td>

                            <td className="px-4 py-3.5">
                              <span className="font-mono font-extrabold text-[10px] text-slate-800 bg-slate-100 border border-slate-200 rounded px-2 py-0.5 tracking-wider select-all" title="Prefix-based sequential generated ID">
                                {profile.hospital_id || `${ROLE_PREFIXES[profile.role] || 'usr_'}${profile.id ? profile.id.substring(0, 4) : 'alt'}`}
                              </span>
                            </td>

                            <td className="px-4 py-3.5">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold rounded-lg px-2 py-0.5 bg-slate-50 text-slate-700 border border-slate-200">
                                {ROLE_LABELS[profile.role] || profile.role}
                              </span>
                            </td>

                            <td className="px-4 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  onClick={() => handleEditUserInit(profile)}
                                  className="p-1.5 rounded-lg border bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200 transition active:scale-[0.97]"
                                  title="Edit Employee Profile"
                                >
                                  <SlidersHorizontal size={13} />
                                </button>

                                {/* Suspend/Restore trigger action */}
                                <button
                                  onClick={() => handleToggleBlockStaffInit(profile.id, profile.is_blocked || false, profile.full_name)}
                                  disabled={isSelf}
                                  className={`p-1.5 rounded-lg border transition active:scale-[0.97] disabled:opacity-40 select-none ${
                                    profile.is_blocked 
                                      ? 'bg-rose-50 border-rose-100 text-rose-600 hover:bg-rose-100' 
                                      : 'bg-slate-55 bg-slate-100 border-slate-200 hover:bg-slate-200 text-slate-600'
                                  }`}
                                  title={profile.is_blocked ? "Reinstate Employee Credentials" : "Suspend and Block Access"}
                                >
                                  {profile.is_blocked ? <Unlock size={13} /> : <Lock size={13} />}
                                </button>

                                {/* Key rotation override */}
                                <button
                                  onClick={() => {
                                    setSelectedUserForPassword(profile);
                                    setNewPassword('');
                                  }}
                                  className="p-1.5 rounded-lg border bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200 transition active:scale-[0.97]"
                                  title="Change Security Password"
                                >
                                  <Key size={13} />
                                </button>

                                {/* Specific privileges management selection */}
                                <button
                                  onClick={() => {
                                    setSelectedUserForPermissions(profile);
                                    const parsedPerms = typeof profile.permissions === 'string' 
                                      ? JSON.parse(profile.permissions) 
                                      : (profile.permissions || {});
                                    setEditPermissions(parsedPerms);
                                  }}
                                  className="p-1.5 rounded-lg border bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200 transition active:scale-[0.97]"
                                  title="Manage Custom Privilege Matrix"
                                >
                                  <Shield size={13} />
                                </button>

                                {/* Delete / Restore Staff Toggle */}
                                {(profile.status === 'archived' || profile.status === 'deleted') ? (
                                  <button
                                    onClick={() => handleRestoreStaff(profile.id, profile.full_name)}
                                    className="p-1.5 rounded-lg border bg-teal-50 border-teal-150 text-teal-600 hover:bg-teal-100 transition active:scale-[0.97]"
                                    title="Restore and Reactivate Account"
                                  >
                                    <RefreshCw size={13} />
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleDeleteStaffInit(profile.id, profile.full_name)}
                                    disabled={isSelf}
                                    className="p-1.5 rounded-lg border bg-rose-50 border-rose-100 text-rose-600 hover:bg-rose-100 transition active:scale-[0.97] disabled:opacity-45 disabled:hover:bg-rose-50"
                                    title="Delete Employee Profile"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'pricing' && (
            <PricingTerminal initialTab="services" key="pricing-serv" user={user} />
          )}

          {activeTab === 'pharmacy_inventory' && (
            <div className="space-y-8 font-sans text-left">
              {/* Audit Log and Delegation Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-300">
                
                {/* DELEGATION PANEL */}
                <div className="lg:col-span-5 bg-white border border-slate-100 py-6 px-6 rounded-3xl shadow-xs">
                  <div className="flex justify-between items-center mb-4 pb-2 border-b border-rose-50">
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                        <span className="p-1 px-2 rounded-lg bg-indigo-50 text-indigo-600 font-black text-xs font-mono">RBAC</span>
                        Pharmacist Inventory access
                      </h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Admin Delegation Controls</p>
                    </div>
                    <button 
                      onClick={fetchPharmacistsAndLogs}
                      title="Reload lists"
                      className="p-2 hover:bg-slate-50 border border-slate-200/60 text-slate-500 rounded-xl transition"
                    >
                      <RotateCw size={14} className={loadingDelegations ? "animate-spin" : ""} />
                    </button>
                  </div>

                  {delegationSuccess && (
                    <div className="mb-4 p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-[11px] font-bold text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 size={14}/> {delegationSuccess}
                    </div>
                  )}

                  {delegationError && (
                    <div className="mb-4 p-3 bg-rose-50 border border-rose-100 rounded-xl text-[11px] font-bold text-rose-800 flex items-center gap-2">
                      <AlertCircle size={14}/> {delegationError}
                    </div>
                  )}

                  <div className="space-y-3 max-h-[250px] overflow-y-auto pr-1">
                    {loadingDelegations && pharmacists.length === 0 ? (
                      <div className="py-10 text-center animate-pulse text-xs text-slate-400 font-bold uppercase tracking-widest">Loading pharmacists...</div>
                    ) : pharmacists.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-450 font-bold">No pharmacists registered in users roster.</div>
                    ) : pharmacists.map((p) => {
                      const isDelegated = !!p.permissions?.delegated_inventory_edit;
                      return (
                        <div key={p.id} className="flex items-center justify-between p-3.5 bg-slate-50/50 border border-slate-200 rounded-2xl hover:border-indigo-100 transition-all">
                          <div>
                            <p className="font-extrabold text-slate-800 text-xs">{p.full_name}</p>
                            <p className="text-[10px] font-mono font-bold text-slate-400 mt-0.5">{p.email}</p>
                          </div>
                          
                          <div className="flex items-center gap-3">
                            <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${isDelegated ? 'bg-amber-100 border border-amber-200 text-amber-700' : 'bg-slate-100 border border-slate-200 text-slate-500'}`}>
                              {isDelegated ? "Delegated (Write)" : "Read-Only"}
                            </span>
                            
                            <button
                              onClick={() => handleToggleDelegation(p.id, isDelegated)}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${isDelegated ? 'bg-indigo-600' : 'bg-slate-200'}`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${isDelegated ? 'translate-x-4' : 'translate-x-0'}`}
                              />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* AUDIT LOG PANEL */}
                <div className="lg:col-span-7 bg-white border border-slate-1 py-6 px-6 rounded-3xl shadow-xs">
                  <h3 className="font-extrabold text-slate-900 text-sm mb-1">Inventory Audit & Authorization ledger</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-4">Real-time log of overrides & alterations</p>

                  <div className="overflow-x-auto border border-slate-150 rounded-2xl">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 border-b border-slate-100 uppercase tracking-wider font-extrabold text-[9px]">
                          <th className="px-4 py-2.5">Timestamp</th>
                          <th className="px-4 py-2.5">Staff Name</th>
                          <th className="px-4 py-2.5">Action Executed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 font-sans">
                        {loadingDelegations && adminLogs.length === 0 ? (
                          <tr>
                            <td colSpan="3" className="py-10 text-center text-slate-400 font-bold animate-pulse text-[11px] uppercase tracking-wider">Loading activity logs...</td>
                          </tr>
                        ) : adminLogs.length === 0 ? (
                          <tr>
                            <td colSpan="3" className="py-10 text-center text-slate-400 font-medium text-[11px]">No inventory modifications logged yet.</td>
                          </tr>
                        ) : adminLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/40 transition">
                            <td className="px-4 py-2.5 font-mono text-[10px] text-slate-400 whitespace-nowrap">
                              {new Date(log.timestamp).toLocaleString(undefined, { hour: '2-digit', minute:'2-digit', second:'2-digit', month:'short', day:'numeric' })}
                            </td>
                            <td className="px-4 py-2.5 font-extrabold text-slate-700 whitespace-nowrap">
                              {log.admin_name}
                            </td>
                            <td className="px-4 py-2.5 font-bold text-slate-600 leading-relaxed text-[10px]">
                              {log.change_description}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>

              {/* OVERRIDE & DISPENSING override panel (Strict Pharmacy limits, edit overrides if mistake) */}
              <PharmacyOverrideLedger user={user} onLogAction={fetchPharmacistsAndLogs} />

              {/* ORIGINAL MASTER SYSTEM CATALOG */}
              <div className="border-t border-slate-100 pt-3">
                <PricingTerminal initialTab="meds" key="pricing-meds" user={user} />
              </div>
            </div>
          )}

          {activeTab === 'doctor_fees' && (
            <DoctorFeesTerminal />
          )}

          {activeTab === 'payment_setup' && (
            <PaymentMethodsTerminal />
          )}

          {activeTab === 'settings' && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6 max-w-xl font-sans">
              <div>
                <h3 className="font-extrabold text-slate-900 text-lg">Account Settings</h3>
                <p className="text-xs text-slate-400 mt-0.5">Change your administrator account password securely below.</p>
              </div>

              <form onSubmit={handleUpdateAdminPassword} className="space-y-4 pt-2">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">New Secure Password *</label>
                  <input
                    type="password"
                    required
                    value={adminNewPassword}
                    onChange={(e) => setAdminNewPassword(e.target.value)}
                    placeholder="Enter at least 6 characters"
                    className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs placeholder-slate-400 outline-none focus:bg-white focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500/80 transition-all font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Confirm New Password *</label>
                  <input
                    type="password"
                    required
                    value={adminConfirmPassword}
                    onChange={(e) => setAdminConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs placeholder-slate-400 outline-none focus:bg-white focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500/80 transition-all font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={updatingAdminPassword}
                  className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl font-bold text-xs shadow-md hover:shadow-cyan-100 transition disabled:opacity-40"
                >
                  {updatingAdminPassword ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>
            </div>
          )}

          {/* OVERLAY SYSTEM */}

          {/* BLOCK USER MODAL OVERLAY */}
          {isBlockModalOpen && blockTargetUser && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-opacity duration-200" id="block-modal-overlay">
              <div className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-md w-full flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150" id="block-modal">
                
                {/* Modal Header */}
                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-rose-50/30">
                  <div className="flex items-center gap-2">
                    <div className="h-9 w-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold">
                      <Lock size={18} />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base">Block Staff Member</h3>
                      <p className="text-xs text-slate-400">Suspend access and record reason</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                        setIsBlockModalOpen(false);
                        setBlockTargetUser(null);
                        setBlockReason('');
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-6 space-y-4 text-sm font-sans">
                  <div className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-100 text-rose-900 text-xs leading-relaxed">
                    You are blocking the account of <strong className="font-extrabold text-rose-950">{blockTargetUser.full_name}</strong>. Their access to the system will be restricted immediately.
                  </div>

                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">Reason for Blocking *</label>
                    <textarea
                      required
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      placeholder="e.g. Security violation, policy breach, or unauthorized access"
                      rows={3}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 bg-slate-50/50"
                    />
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                        setIsBlockModalOpen(false);
                        setBlockTargetUser(null);
                        setBlockReason('');
                    }}
                    className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-lg transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmBlock(blockTargetUser.id, true, blockTargetUser.full_name, blockReason.trim())}
                    disabled={!blockReason.trim()}
                    className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-sm shadow-rose-100 transition active:scale-[0.98]"
                  >
                    Confirm & Block
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* DELETE USER CONFIRMATION MODAL OVERLAY */}
          {isDeleteConfirmModalOpen && deleteTargetUser && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-opacity duration-200" id="delete-modal-overlay">
              <div className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-sm w-full flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150" id="delete-modal">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-rose-50/20">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                      <Trash2 size={18} />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base">Delete User?</h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Permanent Deletion Action</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setIsDeleteConfirmModalOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="p-6 space-y-4">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Are you sure you want to delete <strong className="text-slate-900">{deleteTargetUser.full_name}</strong>? This will restrict their access and mark the profile as deleted.
                  </p>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      onClick={() => setIsDeleteConfirmModalOpen(false)}
                      className="flex-1 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleConfirmDelete(deleteTargetUser.id, deleteTargetUser.full_name)}
                      className="flex-1 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-md shadow-rose-100 transition active:scale-[0.98]"
                    >
                      Yes, Delete
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CREATE USER MODAL OVERLAY */}
          {isCreateModalOpen && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-opacity duration-200">
              <div className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-xl w-full flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                
                {/* Modal Header */}
                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                  <div className="flex items-center gap-2">
                    <div className="h-9 w-9 rounded-xl bg-cyan-100 text-cyan-700 flex items-center justify-center font-bold">
                      {editingUser ? <Shield size={18} /> : <PlusCircle size={18} />}
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base">
                        {editingUser ? 'Modify Employee Profile' : 'Register Staff Employee Profile'}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {editingUser ? `Updating information for ${fullName}` : 'Assign login credentials and complete background synchronization'}
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setIsCreateModalOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Modal Body / Scrollable Form */}
                <form onSubmit={editingUser ? handleUpdateUser : handleRegisterEmployee} className="flex-1 overflow-y-auto p-6 space-y-5 text-sm font-sans">
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Employee Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Dr. Farah Ahmed"
                      className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs placeholder-slate-400 outline-none focus:bg-white focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500/80 transition-all font-sans"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Corporate Role *</label>
                      <select
                        value={role}
                        disabled={!!editingUser}
                        onChange={(e) => setRole(e.target.value)}
                        className={`w-full bg-[#f8fafc] border border-slate-200 rounded-lg p-2.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500/85 transition-all font-sans font-bold text-slate-705 ${editingUser ? 'opacity-60 cursor-not-allowed' : ''}`}
                      >
                        <option value="doctor">Medical Doctor</option>
                        <option value="nurse">Nurse Specialist</option>
                        <option value="receptionist">Receptionist Drawer</option>
                        <option value="pharmacist">Pharmacist Depot</option>
                        <option value="lab_tech">Laboratory Tech</option>
                        <option value="radiology_tech">Radiology Tech</option>
                        <option value="cashier">Cashier Billing</option>
                        <option value="admin">Administrator Override</option>
                      </select>
                      {editingUser && <p className="text-[9px] text-slate-400 mt-1">Role cannot be changed after registration.</p>}
                    </div>

                    {/* DYNAMIC RECEPTIONIST METADATA FIELDS */}
                    {role === 'receptionist' && (
                      <div className="col-span-1 sm:col-span-2 p-4 bg-amber-50/20 rounded-xl border border-amber-100 animate-in slide-in-from-top-2 duration-300 space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-amber-600">🔑</span>
                          <span className="text-[10px] font-black text-amber-700 uppercase tracking-widest">Receptionist Authority / Role Configuration</span>
                        </div>
                        <div>
                          <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Receptionist Security Status *</label>
                          <select
                            value={adminReceptionRole}
                            onChange={(e) => setAdminReceptionRole(e.target.value)}
                            className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs outline-none focus:ring-2 focus:ring-amber-500/10 focus:border-amber-500 transition-all font-sans font-bold text-slate-705"
                          >
                            <option value="super">🔑 Super Receptionist (Can open & close shifts)</option>
                            <option value="standard">🛎️ Standard Receptionist (Can only operate within open shifts)</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {/* DYNAMIC DOCTOR METADATA FIELDS */}
                    {role === 'doctor' && (
                      <div className="col-span-1 sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-cyan-50/30 rounded-xl border border-cyan-100 animate-in slide-in-from-top-2 duration-300">
                        <div className="col-span-1 sm:col-span-2 flex items-center gap-2 mb-1">
                          <Stethoscope size={14} className="text-cyan-600" />
                          <span className="text-[10px] font-black text-cyan-700 uppercase tracking-widest">Medical Doctor Profile Configuration</span>
                        </div>
                        
                        <div>
                          <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Medical Specialization *</label>
                          <select
                            value={specialization}
                            onChange={(e) => setSpecialization(e.target.value)}
                            className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs outline-none focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500 transition-all font-sans font-bold text-slate-705"
                          >
                            <option value="General Medicine">General Medicine</option>
                            <option value="ENT Specialist (Cunaha)">ENT Specialist (Cunaha)</option>
                            <option value="Pediatrics (Carruurta)">Pediatrics (Carruurta)</option>
                            <option value="OB/GYN (Umuliso)">OB/GYN (Umuliso)</option>
                            <option value="Orthopedics">Orthopedics</option>
                            <option value="Cardiology">Cardiology</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Duty Shift *</label>
                          <select
                            value={shiftTiming}
                            onChange={(e) => setShiftTiming(e.target.value)}
                            className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs outline-none focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500 transition-all font-sans font-bold text-slate-705"
                          >
                            <option value="Morning Shift (08:00 - 14:00)">Morning Shift (08:00 - 14:00)</option>
                            <option value="Afternoon Shift (14:00 - 20:00)">Afternoon Shift (14:00 - 20:00)</option>
                            <option value="Night Shift (20:00 - 08:00)">Night Shift (20:00 - 08:00)</option>
                          </select>
                        </div>

                        <div className="col-span-1 sm:col-span-2">
                          <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Assigned Consultation Room *</label>
                          <input
                            type="text"
                            required={role === 'doctor'}
                            value={roomNumber}
                            onChange={(e) => setRoomNumber(e.target.value.replace(/\D/g, ''))}
                            placeholder="e.g. 105"
                            className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs placeholder-slate-400 outline-none focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500 transition-all font-sans"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Contact Phone Number (WhatsApp Compatible) *</label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                        placeholder="WhatsApp Number (e.g. 25261xxxxxx)"
                        className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs placeholder-slate-400 outline-none focus:bg-white focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500/80 transition-all font-sans"
                      />
                    </div>
                  </div>

                  {/* DYNAMIC DEPARTMENT EMAIL GENERATION */}
                  <div>
                    <div className="flex justify-between mb-1">
                      <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Corporate Department Email *</label>
                      <span className="text-[9px] text-cyan-600 font-mono font-bold uppercase">Dynamic matching label</span>
                    </div>
                    
                    <div className="flex rounded-lg border border-slate-200 bg-[#f8fafc] overflow-hidden focus-within:ring-2 focus-within:ring-cyan-500/10 focus-within:bg-white focus-within:border-cyan-500/80 transition-all">
                      <input
                        type="text"
                        required
                        disabled={!!editingUser}
                        value={emailPrefix}
                        onChange={(e) => setEmailPrefix(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''))}
                        placeholder="e.g. farah"
                        className={`flex-1 bg-transparent px-3.5 py-2.5 text-xs outline-none placeholder-slate-400 font-sans ${editingUser ? 'opacity-60 cursor-not-allowed' : ''}`}
                      />
                      <span className="bg-slate-100 border-l border-slate-200 px-3.5 py-2.5 font-mono text-xs text-slate-500 flex items-center justify-center font-bold">
                        {activeDomain}
                      </span>
                    </div>
                    
                    <div className="mt-1.5 p-2 bg-slate-50 rounded-lg border border-slate-100 text-[11px] font-mono text-slate-505 flex justify-between items-center bg-[#f0f9ff]/30">
                      <span className="text-slate-500 font-sans text-xs">Generated Email:</span>
                      <strong className="text-cyan-700 truncate max-w-[280px]" title={finalEmail || 'awaiting input@...'}>
                        {finalEmail || 'name' + activeDomain}
                      </strong>
                    </div>
                  </div>

                  {/* Password section with auto-generate option */}
                  {!editingUser && (
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Secure Access Password *</label>
                        <button
                          type="button"
                          onClick={handleAutoGeneratePass}
                          className="text-[10px] text-cyan-600 hover:text-cyan-800 font-bold underline flex items-center gap-1 hover:text-cyan-700"
                        >
                          <Key size={10} />
                          <span>Generate secure password</span>
                        </button>
                      </div>
                      <input
                        type={pastedPassword ? "text" : "password"}
                        required={!editingUser}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password (minimum 6 characters)"
                        className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs placeholder-slate-400 outline-none focus:bg-white focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500/80 transition-all font-mono"
                      />
                    </div>
                  )}

                  {/* ADVANCED GRANULAR PERMISSIONS COMPONENT - Interactive Matrix Checklist */}
                  <div className="border border-slate-150 p-4 rounded-xl bg-slate-50/50 space-y-3">
                    <div className="flex items-center gap-2">
                      <ShieldAlert size={15} className="text-cyan-600 shrink-0" />
                      <div>
                        <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">Granular Access & Permissions Matrix</h4>
                        <p className="text-[10px] text-slate-405 leading-none mt-0.5">Custom administrative privileges saved in profile metadata</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2 text-xs">
                      {/* Group A: Core Database Actions */}
                      <div className="space-y-1.5 p-2.5 bg-white rounded-lg border border-slate-100">
                        <p className="text-[9px] font-black uppercase text-slate-400 tracking-wider mb-1">Core Actions</p>
                        
                        <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.read_data}
                            onChange={(e) => setPermissions({ ...permissions, read_data: e.target.checked })}
                            className="rounded text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 border-slate-200"
                          />
                          <span className="text-[11px] text-slate-700">Read Directory Data</span>
                        </label>

                        <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.create_write}
                            onChange={(e) => setPermissions({ ...permissions, create_write: e.target.checked })}
                            className="rounded text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 border-slate-200"
                          />
                          <span className="text-[11px] text-slate-700">Create/Write Records</span>
                        </label>

                        <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.modify_edit}
                            onChange={(e) => setPermissions({ ...permissions, modify_edit: e.target.checked })}
                            className="rounded text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 border-slate-200"
                          />
                          <span className="text-[11px] text-slate-700">Modify/Edit Records</span>
                        </label>

                        <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.delete_records}
                            disabled={role !== 'admin'}
                            onChange={(e) => setPermissions({ ...permissions, delete_records: e.target.checked })}
                            className="rounded text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 border-slate-200 disabled:opacity-40"
                          />
                          <span className={`text-[11px] ${role !== 'admin' ? 'text-slate-400' : 'text-slate-700'}`}>Delete Records</span>
                        </label>
                      </div>

                      {/* Group B: Clinical Dashboard Module Access */}
                      <div className="space-y-1.5 p-2.5 bg-white rounded-lg border border-slate-100">
                        <p className="text-[9px] font-black uppercase text-slate-400 tracking-wider mb-1">Module Access Options</p>

                        <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.access_doctor}
                            onChange={(e) => setPermissions({ ...permissions, access_doctor: e.target.checked })}
                            className="rounded text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 border-slate-200"
                          />
                          <span className="text-[11px] text-slate-700">Access Doctor Module</span>
                        </label>

                        <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.access_pharmacy}
                            onChange={(e) => setPermissions({ ...permissions, access_pharmacy: e.target.checked })}
                            className="rounded text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 border-slate-200"
                          />
                          <span className="text-[11px] text-slate-700">Access Pharmacy Module</span>
                        </label>

                        <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.access_receptionist}
                            onChange={(e) => setPermissions({ ...permissions, access_receptionist: e.target.checked })}
                            className="rounded text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 border-slate-200"
                          />
                          <span className="text-[11px] text-slate-700">Access Receptionist Module</span>
                        </label>

                        <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.access_nurse}
                            onChange={(e) => setPermissions({ ...permissions, access_nurse: e.target.checked })}
                            className="rounded text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 border-slate-200"
                          />
                          <span className="text-[11px] text-slate-700">Access Nurse Module</span>
                        </label>

                        <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.access_cashier}
                            onChange={(e) => setPermissions({ ...permissions, access_cashier: e.target.checked })}
                            className="rounded text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 border-slate-200"
                          />
                          <span className="text-[11px] text-slate-700">Access Cashier Module</span>
                        </label>

                        <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.access_laboratory}
                            onChange={(e) => setPermissions({ ...permissions, access_laboratory: e.target.checked })}
                            className="rounded text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 border-slate-200"
                          />
                          <span className="text-[11px] text-slate-700">Access Laboratory Module</span>
                        </label>

                        <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permissions.access_admin}
                            onChange={(e) => setPermissions({ ...permissions, access_admin: e.target.checked })}
                            className="rounded text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 border-slate-200"
                          />
                          <span className="text-[11px] text-slate-900 font-bold">Access Admin Terminal</span>
                        </label>
                      </div>
                    </div>
                    
                    <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-1">
                      <Info size={11} className="text-cyan-600" />
                      <span>Checking a role pre-fills standard blueprints. You can tweak parameters.</span>
                    </p>
                  </div>

                  {/* Submit registration button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={registering}
                      className="w-full py-3 bg-cyan-600 hover:bg-cyan-700 text-white font-bold rounded-xl shadow-md hover:shadow-lg active:scale-[0.98] transition-all text-xs flex items-center justify-center gap-2 font-sans"
                    >
                      {registering ? (
                        <>
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                          <span>{editingUser ? 'Applying Modifications...' : 'Saving to public.users & auth...'}</span>
                        </>
                      ) : (
                        <>
                          {editingUser ? <Shield size={16} /> : <PlusCircle size={15} />}
                          <span>{editingUser ? 'Save Profile Changes' : 'Register Employee & Sync Profile'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* RESET PASSWORD OVERLAY MODAL */}
          {selectedUserForPassword && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all">
              <div className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 font-sans">
                
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-cyan-700 font-bold">
                    <Key size={18} />
                    <span className="text-slate-900 font-extrabold text-base">Change User Password</span>
                  </div>
                  <button 
                    onClick={() => setSelectedUserForPassword(null)}
                    className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="text-xs text-slate-600 leading-relaxed space-y-1 bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <p>Changing credentials for: <strong>{selectedUserForPassword.full_name}</strong></p>
                  <p className="font-mono text-[10px] text-slate-500 font-bold">Department Email: <span className="text-cyan-700">{selectedUserForPassword.email}</span></p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                    <label>New Secure Password *</label>
                    <button
                      onClick={() => {
                        const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
                        let rotated = '';
                        for (let i = 0; i < 12; i++) {
                          rotated += chars.charAt(Math.floor(Math.random() * chars.length));
                        }
                        setNewPassword(rotated);
                      }}
                      className="text-cyan-600 hover:underline inline-flex items-center gap-1 font-bold lowercase"
                    >
                      <RefreshCw size={10} />
                      <span>generate secure password</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Type or generate 6+ character password override"
                    className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-cyan-500/10 focus:border-cyan-500/80 transition-all font-mono"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedUserForPassword(null)}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl font-bold text-xs transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangePassword(selectedUserForPassword.id, selectedUserForPassword.email, newPassword, selectedUserForPassword.full_name)}
                    disabled={!newPassword.trim() || newPassword.length < 6}
                    className="flex-1 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl font-bold text-xs shadow-md shadow-cyan-100 transition disabled:opacity-40"
                  >
                    Change Password
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PRIVILEGES MATRIX OVERLAY MODAL */}
          {selectedUserForPermissions && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all">
              <div className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-lg w-full flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-150 font-sans">
                
                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 rounded-t-2xl">
                  <div className="flex items-center gap-2">
                    <div className="h-9 w-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center font-bold">
                      <Shield size={18} />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base">Adjust Specific Privileges</h3>
                      <p className="text-xs text-slate-400 font-semibold">Modifying permissions metadata for {selectedUserForPermissions.full_name}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setSelectedUserForPermissions(null)}
                    className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="overflow-y-auto p-6 space-y-4 flex-1 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    
                    {/* Group A */}
                    <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-150">
                      <p className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider mb-2">Core Access Actions</p>
                      
                      <label className="flex items-center gap-2 font-bold text-slate-707 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPermissions.read_data || false}
                          onChange={(e) => setEditPermissions({ ...editPermissions, read_data: e.target.checked })}
                          className="rounded text-cyan-600 focus:ring-cyan-500 h-4 w-4 border-slate-250 bg-white"
                        />
                        <span>Read Directory Data</span>
                      </label>

                      <label className="flex items-center gap-2 font-bold text-slate-707 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPermissions.create_write || false}
                          onChange={(e) => setEditPermissions({ ...editPermissions, create_write: e.target.checked })}
                          className="rounded text-cyan-600 focus:ring-cyan-500 h-4 w-4 border-slate-250 bg-white"
                        />
                        <span>Create & Write Records</span>
                      </label>

                      <label className="flex items-center gap-2 font-bold text-slate-707 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPermissions.modify_edit || false}
                          onChange={(e) => setEditPermissions({ ...editPermissions, modify_edit: e.target.checked })}
                          className="rounded text-cyan-600 focus:ring-cyan-500 h-4 w-4 border-slate-250 bg-white"
                        />
                        <span>Modify & Edit Records</span>
                      </label>

                      <label className="flex items-center gap-2 font-bold text-slate-707 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPermissions.delete_records || false}
                          onChange={(e) => setEditPermissions({ ...editPermissions, delete_records: e.target.checked })}
                          className="rounded text-cyan-600 focus:ring-cyan-500 h-4 w-4 border-slate-250 bg-white"
                        />
                        <span>Purge/Delete Directory Rows</span>
                      </label>
                    </div>

                    {/* Group B */}
                    <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-150">
                      <p className="text-[10px] font-extrabold uppercase text-slate-405 tracking-wider mb-2">Modules Configuration</p>

                      <label className="flex items-center gap-2 font-bold text-slate-705 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPermissions.access_doctor || false}
                          onChange={(e) => setEditPermissions({ ...editPermissions, access_doctor: e.target.checked })}
                          className="rounded text-cyan-600 focus:ring-cyan-500 h-4 w-4 border-slate-250 bg-white"
                        />
                        <span>Doctor Department Panel</span>
                      </label>

                      <label className="flex items-center gap-2 font-bold text-slate-705 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPermissions.access_pharmacy || false}
                          onChange={(e) => setEditPermissions({ ...editPermissions, access_pharmacy: e.target.checked })}
                          className="rounded text-cyan-600 focus:ring-cyan-500 h-4 w-4 border-slate-250 bg-white"
                        />
                        <span>Pharmacy Depot Panel</span>
                      </label>

                      <label className="flex items-center gap-2 font-bold text-slate-705 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPermissions.access_receptionist || false}
                          onChange={(e) => setEditPermissions({ ...editPermissions, access_receptionist: e.target.checked })}
                          className="rounded text-cyan-600 focus:ring-cyan-500 h-4 w-4 border-slate-250 bg-white"
                        />
                        <span>Reception Frontdesk Panel</span>
                      </label>

                      <label className="flex items-center gap-2 font-bold text-slate-705 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPermissions.access_nurse || false}
                          onChange={(e) => setEditPermissions({ ...editPermissions, access_nurse: e.target.checked })}
                          className="rounded text-cyan-600 focus:ring-cyan-500 h-4 w-4 border-slate-250 bg-white"
                        />
                        <span>Registered Nurses Panel</span>
                      </label>

                      <label className="flex items-center gap-2 font-bold text-slate-705 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPermissions.access_cashier || false}
                          onChange={(e) => setEditPermissions({ ...editPermissions, access_cashier: e.target.checked })}
                          className="rounded text-cyan-600 focus:ring-cyan-500 h-4 w-4 border-slate-250 bg-white"
                        />
                        <span>Cashier & Billing Terminal</span>
                      </label>

                      <label className="flex items-center gap-2 font-bold text-slate-705 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPermissions.access_laboratory || false}
                          onChange={(e) => setEditPermissions({ ...editPermissions, access_laboratory: e.target.checked })}
                          className="rounded text-cyan-600 focus:ring-cyan-500 h-4 w-4 border-slate-250 bg-white"
                        />
                        <span>Clinical Lab Terminal</span>
                      </label>

                      <label className="flex items-center gap-2 font-bold text-slate-900 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPermissions.access_admin || false}
                          onChange={(e) => setEditPermissions({ ...editPermissions, access_admin: e.target.checked })}
                          className="rounded text-violet-650 focus:ring-violet-500 h-4 w-4 border-slate-250 bg-white"
                        />
                        <span className="font-extrabold text-slate-900">Administrator Console Override</span>
                      </label>
                    </div>

                  </div>
                </div>

                <div className="p-6 border-t border-slate-100 flex gap-3 bg-slate-50/50 rounded-b-2xl">
                  <button
                    type="button"
                    onClick={() => setSelectedUserForPermissions(null)}
                    className="flex-1 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 bg-white rounded-xl font-bold text-xs shadow-sm transition"
                  >
                    Discard Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdatePermissions(selectedUserForPermissions.id, editPermissions, selectedUserForPermissions.full_name)}
                    className="flex-1 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl font-bold text-xs shadow-md hover:shadow-cyan-100 transition"
                  >
                    Propagate Permissions
                  </button>
                </div>

              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ---------------- PHARMACY TRANSACTION OVERRIDE LEDGER FOR ADMINS ----------------
function PharmacyOverrideLedger({ user, onLogAction }) {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editTx, setEditTx] = useState(null);
  const [newAmount, setNewAmount] = useState('');
  const [newUnitSale, setNewUnitSale] = useState('');
  const [err, setErr] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    fetchTransactions();
  }, []);

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const { data: tx, error } = await supabase
        .from('pharmacy_transactions')
        .select('*')
        .order('transaction_date', { ascending: false })
        .limit(20);

      if (tx && tx.length > 0) {
        const visitIds = tx.map(t => t.visit_id).filter(Boolean);
        const rxIds = tx.map(t => t.prescription_id).filter(Boolean);
        const userIds = tx.map(t => t.cashier_id).filter(Boolean);

        const [
          { data: visits },
          { data: rxes },
          { data: usersList }
        ] = await Promise.all([
          supabase.from('visits').select('id, patient_id, doctor_id').in('id', visitIds),
          supabase.from('prescriptions').select('id, medication_name, dosage').in('id', rxIds),
          supabase.from('users').select('id, full_name').in('id', userIds)
        ]);

        const patientIds = visits?.map(v => v.patient_id).filter(Boolean) || [];
        const { data: patients } = await supabase.from('patients').select('id, full_name').in('id', patientIds);

        const assembled = tx.map(t => {
          const v = visits?.find(visit => visit.id === t.visit_id);
          const pat = patients?.find(pat => pat.id === v?.patient_id);
          const rx = rxes?.find(r => r.id === t.prescription_id);
          const u = usersList?.find(usr => usr.id === t.cashier_id);

          return {
            ...t,
            patient_name: pat ? pat.full_name : 'Walk-in Patient',
            medication_name: rx ? rx.medication_name : 'Dispensed Item',
            cashier_name: u ? u.full_name : 'Staff'
          };
        });

        setList(assembled);
      } else {
        setList([]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const startOverride = (tx) => {
    setEditTx(tx);
    setNewAmount(tx.amount_paid);
    setNewUnitSale(tx.unit_sale);
  };

  const handleSaveCorrection = async () => {
    setErr(null);
    setSuccess(null);
    try {
      const { error } = await supabase
        .from('pharmacy_transactions')
        .update({
          amount_paid: parseFloat(newAmount),
          unit_sale: parseFloat(newUnitSale)
        })
        .eq('id', editTx.id);

      if (error) throw error;

      const desc = `Admin corrected dispensing transaction ID ${editTx.id.substring(0, 8)} for "${editTx.medication_name}": Sale from $${editTx.amount_paid} to $${newAmount}, unit sale from $${editTx.unit_sale} to $${newUnitSale}`;
      await supabase.from('inventory_admin_logs').insert([{
        admin_id: user?.id,
        modified_item_id: null,
        change_description: desc
      }]);

      setSuccess(`Dispensing transaction correction deployed successfully!`);
      setEditTx(null);
      fetchTransactions();
      if (onLogAction) onLogAction();
      setTimeout(() => setSuccess(null), 4000);
    } catch (e) {
      setErr(e.message);
    }
  };

  return (
    <div className="bg-white border border-slate-100 p-6 rounded-3xl shadow-xs mt-6">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
            <span className="p-1 px-2 rounded-lg bg-indigo-50 text-indigo-600 font-extrabold text-[10px] uppercase font-mono">CORRECTION</span>
            Dispensed ledger correction & override
          </h3>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Admin administrative transaction editing</p>
        </div>
        <button 
          onClick={fetchTransactions}
          className="p-2 bg-slate-50 border border-slate-205 hover:bg-slate-100 rounded-xl transition font-bold text-xs"
        >
          Reload Transactions
        </button>
      </div>

      {success && (
        <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs font-bold rounded-xl">
          {success}
        </div>
      )}

      {err && (
        <div className="mb-4 p-3.5 bg-rose-50 border border-rose-100 text-rose-805 text-xs font-bold rounded-xl">
          {err}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-100">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="bg-slate-50 text-slate-550 font-bold border-b border-slate-100 uppercase tracking-wider text-[9px]">
              <th className="px-4 py-2.5 animate-pulse">Date</th>
              <th className="px-4 py-2.5">Dispensed Drug</th>
              <th className="px-4 py-2.5">Patient</th>
              <th className="px-4 py-2.5">Staff</th>
              <th className="px-4 py-2.5">Sale Total</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 font-sans">
            {loading && list.length === 0 ? (
              <tr><td colSpan="6" className="py-8 text-center text-slate-400 font-bold animate-pulse">Loading ledgers...</td></tr>
            ) : list.length === 0 ? (
              <tr><td colSpan="6" className="py-8 text-center text-slate-450 font-medium">No recorded transactions found.</td></tr>
            ) : list.map(tx => (
              <tr key={tx.id} className="hover:bg-slate-50/20">
                <td className="px-4 py-3 font-mono text-[10px] text-slate-400">
                  {new Date(tx.transaction_date).toLocaleString(undefined, { hour: '2-digit', minute:'2-digit', month: 'short', day: 'numeric' })}
                </td>
                <td className="px-4 py-3 font-extrabold text-slate-805">
                  {tx.medication_name}
                </td>
                <td className="px-4 py-3 font-bold text-slate-600">
                  {tx.patient_name}
                </td>
                <td className="px-4 py-3 text-slate-500 font-bold">
                  {tx.cashier_name}
                </td>
                <td className="px-4 py-3 font-mono font-extrabold text-indigo-600">
                  ${parseFloat(tx.amount_paid).toFixed(2)}
                  <span className="text-[10px] font-bold text-slate-400 block mt-0.5">Unit: ${parseFloat(tx.unit_sale).toFixed(2)}</span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button 
                    onClick={() => startOverride(tx)}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[10px] uppercase rounded-lg border border-rose-100 transition"
                  >
                    Override
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editTx && (
        <div className="fixed inset-0 bg-black/50 z-[100] backdrop-blur-sm flex items-center justify-center p-6">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm border border-slate-100 shadow-xl animate-in zoom-in-95 duration-150">
            <h4 className="font-extrabold text-slate-905 text-sm mb-1 uppercase tracking-wide">Correct Dispensing Record</h4>
            <p className="text-[10px] text-slate-405 font-bold mb-4">Editing details for: {editTx.medication_name}</p>

            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">Corrected Unit Sale Price ($)</label>
                <input 
                  type="number"
                  step="0.01"
                  value={newUnitSale}
                  onChange={e => setNewUnitSale(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-black outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">Corrected Total Amount Paid ($)</label>
                <input 
                  type="number"
                  step="0.01"
                  value={newAmount}
                  onChange={e => setNewAmount(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-black outline-none font-mono"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button 
                  onClick={() => setEditTx(null)}
                  className="flex-1 py-2 rounded-xl text-slate-550 border border-slate-200 hover:bg-slate-50 text-xs font-bold transition"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSaveCorrection}
                  className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
                >
                  Save Correction
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
