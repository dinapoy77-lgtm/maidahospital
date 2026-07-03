import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient.js';
import LoginView from './components/LoginView.js';
import AdminDashboard from './components/AdminDashboard.js';
import DoctorDashboard from './components/DoctorDashboard.js';
import ReceptionDashboard from './components/ReceptionDashboard.js';
import NurseDashboard from './components/NurseDashboard.js';
import { 
  CashierDashboard, 
  LabDashboard, 
  PharmacyDashboard,
  RadiologyDashboard 
} from './components/OtherDashboards.js';
import { Globe } from 'lucide-react';

export default function App() {
  const [userProfile, setUserProfile] = useState(null);
  const [appRoute, setAppRoute] = useState('/login.html');
  const [checkingSession, setCheckingSession] = useState(true);

  // Synchronize browser address preview with the user state and role
  useEffect(() => {
    if (!userProfile) {
      setAppRoute('/login.html');
    } else {
      switch (userProfile.role) {
        case 'admin':
          setAppRoute('/admin-dashboard.html');
          break;
        case 'doctor':
          setAppRoute('/doctor-dashboard.html');
          break;
        case 'receptionist':
          setAppRoute('/reception-dashboard.html');
          break;
        case 'nurse':
          setAppRoute('/nurse-dashboard.html');
          break;
        case 'cashier':
          setAppRoute('/cashier-dashboard.html');
          break;
        case 'lab_tech':
          setAppRoute('/lab-dashboard.html');
          break;
        case 'radiology_tech':
          setAppRoute('/radiology-dashboard.html');
          break;
        case 'pharmacist':
          setAppRoute('/pharmacy-dashboard.html');
          break;
        default:
          setAppRoute('/unauthorized-dashboard.html');
          break;
      }
    }
  }, [userProfile]);

  // On mount check session state and profile
  useEffect(() => {
    let active = true;

    // Listen to Auth State Events
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!active) return;

        if (event === 'SIGNED_OUT' || !session?.user) {
          setUserProfile(null);
          setCheckingSession(false);
        } else if (session?.user) {
          try {
            const { data, error } = await supabase
              .from('users')
              .select('*')
              .eq('id', session.user.id)
              .single();

            if (data && !error) {
              if (data.status === 'archived' || data.status === 'deleted') {
                console.warn("Signed in user is archived/deleted. Resetting.");
                alert('invalid email and password');
                await supabase.auth.signOut();
                setUserProfile(null);
              } else if (data.is_blocked || data.status === 'blocked') {
                console.warn("Signed in user is blocked. Resetting.");
                alert('This user is blocked, please contact administrator');
                await supabase.auth.signOut();
                setUserProfile(null);
              } else {
                setUserProfile(data);
              }
            } else {
              // No matching database user row, safe fallback configuration or signout
              const email = session.user.email || '';
              const tempRole = email.endsWith('@admin.com') ? 'admin' :
                               email.endsWith('@doc.com') ? 'doctor' :
                               email.endsWith('@rec.com') ? 'receptionist' :
                               email.endsWith('@pharma.com') ? 'pharmacist' :
                               email.endsWith('@nurse.com') ? 'nurse' :
                               email.endsWith('@cash.com') ? 'cashier' :
                               email.endsWith('@lab.com') ? 'lab_tech' : null;
              if (tempRole) {
                setUserProfile({
                  id: session.user.id,
                  username: email.split('@')[0],
                  full_name: session.user.user_metadata?.full_name || email.split('@')[0],
                  role: tempRole
                });
              } else {
                await supabase.auth.signOut();
                setUserProfile(null);
              }
            }
          } catch (err) {
            console.error("Session restoration error:", err);
          } finally {
            setCheckingSession(false);
          }
        }
      }
    );

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUserProfile(null);
  };

  const handleLoginSuccess = async (profile) => {
    if (!profile) {
      setUserProfile(null);
      return;
    }
    // Double check from database to ensure this profile is NOT blocked before setting it!
    if (profile.id && !profile.id.startsWith('unconfirmed-')) {
      try {
        const { data, error } = await supabase
          .from('users')
          .select('is_blocked, status')
          .eq('id', profile.id)
          .single();

        if (data && !error) {
          if (data.status === 'archived' || data.status === 'deleted') {
            alert('invalid email and password');
            await supabase.auth.signOut();
            setUserProfile(null);
            return;
          }
          if (data.is_blocked || data.status === 'blocked') {
            alert('This user is blocked, please contact administrator');
            await supabase.auth.signOut();
            setUserProfile(null);
            return;
          }
        }
      } catch (err) {
        console.warn("Error cross-checking login credentials block status:", err);
      }
    }
    setUserProfile(profile);
  };

  if (checkingSession) {
    return React.createElement('div', { className: 'flex min-h-screen items-center justify-center bg-slate-50 text-slate-650 font-sans' },
      React.createElement('div', { className: 'flex flex-col items-center gap-3' },
        React.createElement('div', { className: 'h-8 w-8 animate-spin rounded-full border-2 border-teal-600 border-t-transparent' }),
        React.createElement('span', { className: 'text-xs font-bold uppercase tracking-wider text-slate-500' }, 'Verifying Clinical Security Tokens...')
      )
    );
  }

  // Determine active dashboard component
  let dashboardView = null;
  if (!userProfile) {
    dashboardView = React.createElement(LoginView, { onLoginSuccess: handleLoginSuccess });
  } else {
    const dashboardProps = { 
      user: userProfile, 
      onLogout: handleLogout,
      onProfileUpdate: (updatedUserProfile) => {
        setUserProfile(updatedUserProfile);
      }
    };
    switch (userProfile.role) {
      case 'admin':
        dashboardView = React.createElement(AdminDashboard, dashboardProps);
        break;
      case 'doctor':
        dashboardView = React.createElement(DoctorDashboard, dashboardProps);
        break;
      case 'receptionist':
        dashboardView = React.createElement(ReceptionDashboard, dashboardProps);
        break;
      case 'nurse':
        dashboardView = React.createElement(NurseDashboard, dashboardProps);
        break;
      case 'cashier':
        dashboardView = React.createElement(CashierDashboard, dashboardProps);
        break;
      case 'lab_tech':
        dashboardView = React.createElement(LabDashboard, dashboardProps);
        break;
      case 'radiology_tech':
        dashboardView = React.createElement(RadiologyDashboard, dashboardProps);
        break;
      case 'pharmacist':
        dashboardView = React.createElement(PharmacyDashboard, dashboardProps);
        break;
      default:
        dashboardView = React.createElement('div', { className: 'p-8 text-center text-slate-600' }, 'Unauthorized role.');
        break;
    }
  }

  return React.createElement('div', { className: 'min-h-screen bg-slate-100 flex flex-col justify-start' },
    React.createElement('div', { className: 'flex-1 flex flex-col' }, dashboardView)
  );
}
