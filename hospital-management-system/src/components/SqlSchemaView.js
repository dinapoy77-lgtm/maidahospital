import React, { useState } from 'react';
import { Copy, Check, FileCode, CheckCircle2 } from 'lucide-react';

export const SUPABASE_SQL_DDL = `-- Hospital Management System - MedCore Core Foundation SQL Schema
-- Copy this script and click "Run" in your Supabase SQL Editor (https://supabase.com)

-- 1. Force-reload the PostgREST schema cache to ensure columns are recognized
NOTIFY pgrst, 'reload schema';

-- Drop existing policies to recreate cleanly without recursion
DROP POLICY IF EXISTS "Allow authenticated staff to read profiles" ON public.users;
DROP POLICY IF EXISTS "Allow users to update own profile" ON public.users;
DROP POLICY IF EXISTS "Allow insertion of profiles" ON public.users;
DROP POLICY IF EXISTS "Allow administrators to delete profiles" ON public.users;

-- 2. Create/Update core users table with robust columns and CHECK constraints
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  hospital_id TEXT UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  email TEXT UNIQUE,
  role TEXT NOT NULL,
  is_blocked BOOLEAN DEFAULT false,
  status TEXT DEFAULT 'active',
  archive_reason TEXT,
  specialization TEXT,
  room_number TEXT,
  shift_timing TEXT,
  permissions JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  CONSTRAINT chk_role_lowercase CHECK (LOWER(role) IN ('admin', 'doctor', 'receptionist', 'nurse', 'cashier', 'lab_tech', 'pharmacist', 'pharmacy'))
);

-- Safely add missing columns to existing user tables
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS hospital_id TEXT UNIQUE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS email TEXT UNIQUE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN DEFAULT false;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS archive_reason TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS specialization TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS room_number TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS shift_timing TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '[]'::jsonb;

-- 3. Create helper function to identify if a current user is an administrator (without table recursion)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN SECURITY DEFINER AS $$
BEGIN
  RETURN (
    (auth.jwt() ->> 'email') LIKE '%@admin.com' OR
    (auth.jwt() ->> 'email') = 'dinapoy77@gmail.com' OR
    (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
  );
END;
$$ LANGUAGE plpgsql;

-- 4. Create trigger to compute smart sequential prefix-based hospital_id based on role on insert
CREATE OR REPLACE FUNCTION public.generate_hospital_id()
RETURNS TRIGGER AS $$
DECLARE
  role_prefix TEXT;
  next_seq INT;
  lower_role TEXT;
BEGIN
  lower_role := LOWER(NEW.role);
  
  -- Determine proper prefixes as specified in design requirements
  IF lower_role = 'doctor' THEN
    role_prefix := 'doc_';
  ELSIF lower_role = 'receptionist' THEN
    role_prefix := 'rec_';
  ELSIF lower_role = 'pharmacist' OR lower_role = 'pharmacy' THEN
    role_prefix := 'ph_';
  ELSIF lower_role = 'nurse' THEN
    role_prefix := 'nur_';
  ELSIF lower_role = 'cashier' THEN
    role_prefix := 'cash_';
  ELSIF lower_role = 'lab_tech' THEN
    role_prefix := 'lab_';
  ELSIF lower_role = 'admin' THEN
    role_prefix := 'adm_';
  ELSE
    role_prefix := 'usr_';
  END IF;

  -- Multi-record safe sequential next value query
  SELECT COALESCE(
    MAX(CAST(NULLIF(SUBSTRING(hospital_id FROM '[0-9]+'), '') AS INTEGER)), 
    0
  ) + 1
  INTO next_seq
  FROM public.users
  WHERE hospital_id LIKE role_prefix || '%';

  -- Pad sequential counter to 3 digits (e.g. doc_001)
  NEW.hospital_id := role_prefix || LPAD(next_seq::TEXT, 3, '0');
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Safely drop first and attach trigger to users profile inserts
DROP TRIGGER IF EXISTS trg_generate_hospital_id ON public.users;
CREATE TRIGGER trg_generate_hospital_id
BEFORE INSERT ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.generate_hospital_id();

-- 5. Enable Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- 6. Create clean, comprehensive policies
-- POLICY A: Allow staff searching and viewing profiles
CREATE POLICY "Allow authenticated staff to read profiles" 
ON public.users 
FOR SELECT 
TO authenticated 
USING (true);

-- POLICY B: Allow users/admins update rights
CREATE POLICY "Allow users to update own profile" 
ON public.users 
FOR UPDATE 
TO authenticated 
USING (auth.uid() = id OR public.is_admin())
WITH CHECK (auth.uid() = id OR public.is_admin());

-- POLICY C: Allow explicit insert access during registrants auth signups and administration additions
CREATE POLICY "Allow insertion of profiles"
ON public.users
FOR INSERT
TO anon, authenticated
WITH CHECK (auth.uid() = id OR public.is_admin());

-- POLICY D: Allow administrators total profile deletion power
CREATE POLICY "Allow administrators to delete profiles"
ON public.users
FOR DELETE
TO authenticated
USING (public.is_admin());

-- 7. Secure Administrative Database Operations (RPC Helpers for Password Changing & Cascading Deletions)
-- Enable pgcrypto for secure hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Administrative Password Alteration Function (Updates auth.users securely via SQL Editor)
CREATE OR REPLACE FUNCTION public.change_user_password(user_id UUID, new_password TEXT)
RETURNS BOOLEAN SECURITY DEFINER AS $$
BEGIN
  -- Validate that the caller is indeed authorized as an administrator
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Only administrators can modify other users credentials.';
  END IF;

  -- Hash and update password directly in authentications table
  UPDATE auth.users
  SET encrypted_password = crypt(new_password, gen_salt('bf'))
  WHERE id = user_id;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Administrative User Deletion Function (Deletes auth user cleanly, cascading back to public.users)
CREATE OR REPLACE FUNCTION public.delete_user(user_id UUID)
RETURNS BOOLEAN SECURITY DEFINER AS $$
BEGIN
  -- Validate that the caller is indeed authorized as an administrator
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Only administrators can delete core credentials.';
  END IF;

  -- Delete from auth.users (cascades to public.users automatically)
  DELETE FROM auth.users WHERE id = user_id;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- 8. Department Config & Service Pricing Terminal
-- Doctor Consultation Fees Table
CREATE TABLE IF NOT EXISTS public.doctor_fees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  consultation_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Hospital Services Master Pricing Table
CREATE TABLE IF NOT EXISTS public.services_master_pricing (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('lab', 'xray', 'pharmacy')),
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  stock_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- RLS for Pricing tables
ALTER TABLE public.doctor_fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services_master_pricing ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated to read doctor fees" ON public.doctor_fees;
DROP POLICY IF EXISTS "Allow admins to manage doctor fees" ON public.doctor_fees;
CREATE POLICY "Allow authenticated to read doctor fees" ON public.doctor_fees FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow admins to manage doctor fees" ON public.doctor_fees FOR ALL TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow authenticated to read services pricing" ON public.services_master_pricing;
DROP POLICY IF EXISTS "Allow admins to manage services pricing" ON public.services_master_pricing;
CREATE POLICY "Allow authenticated to read services pricing" ON public.services_master_pricing FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow admins to manage services pricing" ON public.services_master_pricing FOR ALL TO authenticated USING (public.is_admin());

-- 9. Patient Registration and Medical Visits (Reception & Triage)
CREATE SEQUENCE IF NOT EXISTS patient_mrn_seq;
CREATE TABLE IF NOT EXISTS public.patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mrn TEXT UNIQUE DEFAULT 'MRN-' || LPAD(nextval('patient_mrn_seq')::text, 4, '0'),
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE,
  gender TEXT,
  age INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  specialty TEXT,
  fee NUMERIC(10, 2) DEFAULT 0,
  status TEXT DEFAULT 'Pending Vitals',
  payment_status TEXT DEFAULT 'Paid',
  triage_level TEXT DEFAULT 'Green (Routine)',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Safely add columns if table already existed
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS fee NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS triage_level TEXT DEFAULT 'Green (Routine)';
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS specialty TEXT;
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS payment_method TEXT;
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS amount_paid NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS returned_at TIMESTAMP WITH TIME ZONE;


ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated to read patients" ON public.patients;
DROP POLICY IF EXISTS "Allow authenticated to manage patients" ON public.patients;
CREATE POLICY "Allow authenticated to read patients" ON public.patients FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow authenticated to manage patients" ON public.patients FOR ALL TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow authenticated to read visits" ON public.visits;
DROP POLICY IF EXISTS "Allow authenticated to write visits" ON public.visits;
DROP POLICY IF EXISTS "Allow authenticated to update visits" ON public.visits;
CREATE POLICY "Allow authenticated to read visits" ON public.visits FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow authenticated to write visits" ON public.visits FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Allow authenticated to update visits" ON public.visits FOR UPDATE TO authenticated USING (true);

-- 10. Receptionist Shift Management and Roles
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS reception_role TEXT DEFAULT 'standard';

CREATE TABLE IF NOT EXISTS public.reception_shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opened_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  closed_at TIMESTAMP WITH TIME ZONE,
  opened_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  closed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  total_patients INTEGER DEFAULT 0,
  total_revenue NUMERIC(10, 2) DEFAULT 0,
  revenue_by_method JSONB DEFAULT '{}'::jsonb,
  actual_cash NUMERIC(10, 2) DEFAULT 0,
  opening_balance NUMERIC(10, 2) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.reception_shifts ADD COLUMN IF NOT EXISTS opening_balance NUMERIC(10, 2) DEFAULT 0;

-- Enable RLS for Shifts
ALTER TABLE public.reception_shifts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow authenticated to read reception_shifts" ON public.reception_shifts;
DROP POLICY IF EXISTS "Allow authenticated to manage reception_shifts" ON public.reception_shifts;
CREATE POLICY "Allow authenticated to read reception_shifts" ON public.reception_shifts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow authenticated to manage reception_shifts" ON public.reception_shifts FOR ALL TO authenticated USING (true);

-- 11. Backfill existing users who do not have a hospital_id assigned
UPDATE public.users 
SET hospital_id = COALESCE(hospital_id, (
  SELECT LOWER(role) || '_' || LPAD((row_number() OVER (PARTITION BY role ORDER BY created_at))::TEXT, 3, '0')
)) 
WHERE hospital_id IS NULL;

-- 12. Patient Vitals (Nurse Triage Table)
CREATE TABLE IF NOT EXISTS public.patient_vitals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL UNIQUE REFERENCES public.visits(id) ON DELETE CASCADE,
  blood_pressure TEXT,
  temperature NUMERIC(4, 1),
  pulse_rate INTEGER,
  weight NUMERIC(5, 2),
  height NUMERIC(5, 2),
  recorded_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Enable RLS for patient_vitals
ALTER TABLE public.patient_vitals ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to manage vitals
DROP POLICY IF EXISTS "Allow authenticated to manage patient_vitals" ON public.patient_vitals;
CREATE POLICY "Allow authenticated to manage patient_vitals" 
ON public.patient_vitals FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 13. Visit Vitals (Enhanced Nurse Intake Table)
CREATE TABLE IF NOT EXISTS public.visit_vitals (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    visit_id UUID REFERENCES public.visits(id) ON DELETE CASCADE UNIQUE NOT NULL,
    recorded_by UUID REFERENCES public.users(id) NOT NULL,
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    
    -- Core Vitals
    systolic_bp INT,
    diastolic_bp INT,
    heart_rate INT,
    temperature NUMERIC(4, 1),
    respiratory_rate INT,
    spo2 INT,
    
    -- Body Metrics
    weight_kg NUMERIC(5, 2),
    height_cm NUMERIC(5, 2),
    calculated_bmi NUMERIC(4, 1),
    
    -- Nurse Observation Notes
    reason_for_visit TEXT,
    known_allergies TEXT DEFAULT 'NKDA'
);

ALTER TABLE public.visit_vitals ADD COLUMN IF NOT EXISTS reason_for_visit TEXT;
ALTER TABLE public.visit_vitals ADD COLUMN IF NOT EXISTS known_allergies TEXT DEFAULT 'NKDA';

-- Enable RLS for visit_vitals
ALTER TABLE public.visit_vitals ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to manage visit_vitals
DROP POLICY IF EXISTS "Allow authenticated to manage visit_vitals" ON public.visit_vitals;
CREATE POLICY "Allow authenticated to manage visit_vitals" 
ON public.visit_vitals FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 14. Clinical Consultations & Lab Orders
CREATE TABLE IF NOT EXISTS public.consultations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  chief_complaint TEXT,
  diagnosis TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.lab_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  test_name TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  category TEXT DEFAULT 'lab',
  payment_status TEXT NOT NULL DEFAULT 'Pending Payment',
  status TEXT NOT NULL DEFAULT 'Ordered',
  results TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'lab';
ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS abnormal_flag BOOLEAN DEFAULT false;
ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS technician_notes TEXT;
ALTER TABLE public.lab_orders ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS internal_routing TEXT DEFAULT 'Discharge Home';
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS visit_type TEXT DEFAULT 'Consultation';
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS appointment_date DATE;

-- 14b. Radiology Orders
CREATE TABLE IF NOT EXISTS public.radiology_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  test_name TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  category TEXT DEFAULT 'radiology',
  payment_status TEXT NOT NULL DEFAULT 'Pending Payment',
  status TEXT NOT NULL DEFAULT 'Ordered',
  results TEXT,
  findings TEXT,
  image_url TEXT,
  technician_id UUID REFERENCES public.users(id),
  paid_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  completed_at TIMESTAMP WITH TIME ZONE
);

ALTER TABLE public.radiology_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.radiology_orders ADD COLUMN IF NOT EXISTS findings TEXT;
ALTER TABLE public.radiology_orders ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE public.radiology_orders ADD COLUMN IF NOT EXISTS technician_id UUID REFERENCES public.users(id);
ALTER TABLE public.radiology_orders ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.radiology_orders ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.radiology_orders ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE public.radiology_orders ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'radiology';
ALTER TABLE public.radiology_orders ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'Pending Payment';
ALTER TABLE public.radiology_orders ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Ordered';
ALTER TABLE public.radiology_orders ADD COLUMN IF NOT EXISTS results TEXT;

DROP POLICY IF EXISTS "Allow authenticated to manage radiology_orders" ON public.radiology_orders;
CREATE POLICY "Allow authenticated to manage radiology_orders" 
ON public.radiology_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 15. Pharmacy Prescriptions Order Table
CREATE TABLE IF NOT EXISTS public.medications_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_name TEXT NOT NULL UNIQUE,
  category TEXT,
  stock_quantity INTEGER NOT NULL DEFAULT 0,
  unit_price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  expiry_date DATE,
  batch_number TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.medications_inventory ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow authenticated to read inventory" ON public.medications_inventory;
CREATE POLICY "Allow authenticated to read inventory" ON public.medications_inventory FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Allow staff to manage inventory" ON public.medications_inventory;
DROP POLICY IF EXISTS "Allow administrators to manage inventory" ON public.medications_inventory;
CREATE POLICY "Allow administrators to manage inventory" ON public.medications_inventory FOR ALL TO authenticated USING (
  public.is_admin() OR
  (EXISTS (
    SELECT 1 FROM public.users 
    WHERE public.users.id = auth.uid() 
    AND (permissions ->> 'delegated_inventory_edit')::boolean = true
  ))
) WITH CHECK (
  public.is_admin() OR
  (EXISTS (
    SELECT 1 FROM public.users 
    WHERE public.users.id = auth.uid() 
    AND (permissions ->> 'delegated_inventory_edit')::boolean = true
  ))
);

CREATE TABLE IF NOT EXISTS public.prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  medication_id UUID REFERENCES public.medications_inventory(id) ON DELETE SET NULL,
  medication_name TEXT NOT NULL,
  dosage TEXT NOT NULL,
  route TEXT NOT NULL,
  frequency TEXT NOT NULL,
  duration INTEGER NOT NULL, -- Number of days
  payment_status TEXT NOT NULL DEFAULT 'Pending Payment',
  status TEXT NOT NULL DEFAULT 'Sent to Pharmacy',
  doctor_notes TEXT,
  doctor_id UUID REFERENCES public.users(id),
  dispensed_at TIMESTAMP WITH TIME ZONE,
  dispensed_by UUID REFERENCES public.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Safely add missing columns back to prescriptions if it already existed
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS medication_id UUID REFERENCES public.medications_inventory(id) ON DELETE SET NULL;
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS doctor_notes TEXT;
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS doctor_id UUID REFERENCES public.users(id);
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS dispensed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS dispensed_by UUID REFERENCES public.users(id);
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Sent to Pharmacy';
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'Pending Payment';
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS route TEXT DEFAULT 'Oral';
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS frequency TEXT DEFAULT '1x1';
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS duration INT DEFAULT 5;

-- Enable RLS for consultations, lab_orders & prescriptions
ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow authenticated to manage consultations" ON public.consultations;
CREATE POLICY "Allow authenticated to manage consultations" 
ON public.consultations FOR ALL TO authenticated USING (true) WITH CHECK (true);

ALTER TABLE public.lab_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow authenticated to manage lab_orders" ON public.lab_orders;
CREATE POLICY "Allow authenticated to manage lab_orders" 
ON public.lab_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);

ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow authenticated to manage prescriptions" ON public.prescriptions;
CREATE POLICY "Allow authenticated to manage prescriptions" 
ON public.prescriptions FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 15b. Pharmacy Visit Prescriptions Order Table (Duplicated for circular compatibility)
CREATE TABLE IF NOT EXISTS public.visit_prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  medication TEXT NOT NULL,
  dosage TEXT NOT NULL,
  route TEXT NOT NULL,
  frequency TEXT NOT NULL,
  duration INTEGER NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'Pending Payment',
  status TEXT NOT NULL DEFAULT 'Ordered',
  pharmacy_billing_status TEXT NOT NULL DEFAULT 'unpaid',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.visit_prescriptions ADD COLUMN IF NOT EXISTS duration INT DEFAULT 5;
ALTER TABLE public.visit_prescriptions ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'Pending Payment';
ALTER TABLE public.visit_prescriptions ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Ordered';
ALTER TABLE public.visit_prescriptions ADD COLUMN IF NOT EXISTS pharmacy_billing_status TEXT DEFAULT 'unpaid';

ALTER TABLE public.visit_prescriptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow authenticated to manage visit_prescriptions" ON public.visit_prescriptions;
CREATE POLICY "Allow authenticated to manage visit_prescriptions" 
ON public.visit_prescriptions FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 15c. Diagnosis visit_orders table (Main Cashier ledger)
CREATE TABLE IF NOT EXISTS public.visit_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  test_name TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  category TEXT DEFAULT 'lab',
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  cashier_desk TEXT NOT NULL DEFAULT 'Main Cashier',
  status TEXT NOT NULL DEFAULT 'Ordered',
  results TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.visit_orders ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE public.visit_orders ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'lab';
ALTER TABLE public.visit_orders ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'unpaid';
ALTER TABLE public.visit_orders ADD COLUMN IF NOT EXISTS cashier_desk TEXT DEFAULT 'Main Cashier';
ALTER TABLE public.visit_orders ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Ordered';
ALTER TABLE public.visit_orders ADD COLUMN IF NOT EXISTS results TEXT;

ALTER TABLE public.visit_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow authenticated to manage visit_orders" ON public.visit_orders;
CREATE POLICY "Allow authenticated to manage visit_orders" 
ON public.visit_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 15d. Patient Appointments Scheduling Table
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  doctor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  appointment_date DATE NOT NULL,
  visit_id UUID REFERENCES public.visits(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow authenticated to manage appointments" ON public.appointments;
CREATE POLICY "Allow authenticated to manage appointments" 
ON public.appointments FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Insert premium diagnostic services and Imaging master prices safely if they don't exist
INSERT INTO public.services_master_pricing (item_name, category, price)
SELECT t.item_name, t.category, t.price
FROM (
  VALUES 
    ('Complete Blood Count (CBC/FBC)', 'lab', 5.00),
    ('Widal Test', 'lab', 4.00),
    ('Urinalysis', 'lab', 3.00),
    ('Stool Test', 'lab', 3.00),
    ('Blood Sugar (RBS)', 'lab', 2.05),
    ('Typhoid Rapid Test', 'lab', 4.00),
    ('Malaria Rapid Test', 'lab', 2.00),
    ('Chest X-Ray', 'xray', 15.00),
    ('Pelvic Ultrasound', 'xray', 20.00)
) t(item_name, category, price)
WHERE NOT EXISTS (
  SELECT 1 FROM public.services_master_pricing smp WHERE smp.item_name = t.item_name
);

-- 15e. Invoices and Billing Transactions Table (100% Pay-First billing system ledger)
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  payment_method TEXT NOT NULL,
  transaction_id TEXT UNIQUE,
  paid_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Ensure transaction_id is nullable (in case it was previously added as NOT NULL)
ALTER TABLE public.invoices ALTER COLUMN transaction_id DROP NOT NULL;

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow authenticated to manage invoices" ON public.invoices;
CREATE POLICY "Allow authenticated to manage invoices" 
ON public.invoices FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 15f. Cashier Shift Sessions
CREATE TABLE IF NOT EXISTS public.cashier_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cashier_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  opened_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  closed_at TIMESTAMP WITH TIME ZONE,
  total_collected NUMERIC(10, 2) DEFAULT 0.00,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed'))
);

ALTER TABLE public.cashier_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow authenticated to manage cashier_sessions" ON public.cashier_sessions;
CREATE POLICY "Allow authenticated to manage cashier_sessions" 
ON public.cashier_sessions FOR ALL TO authenticated USING (true) WITH CHECK (true);

ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS cashier_id UUID REFERENCES auth.users(id);
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES public.cashier_sessions(id);

-- 15h. Inventory Admin Logs (Audit logging backend)
CREATE TABLE IF NOT EXISTS public.inventory_admin_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  modified_item_id UUID,
  change_description TEXT NOT NULL,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.inventory_admin_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow authenticated to view inventory_admin_logs" ON public.inventory_admin_logs;
CREATE POLICY "Allow authenticated to view inventory_admin_logs" ON public.inventory_admin_logs FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Allow admins to manage inventory_admin_logs" ON public.inventory_admin_logs;
CREATE POLICY "Allow admins to manage inventory_admin_logs" ON public.inventory_admin_logs FOR ALL TO authenticated USING (public.is_admin());

-- 15g. Pharmacy Transactions, System Notifications & Activity Logs RLS
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  account_number TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated to read payment methods" ON public.payment_methods;
CREATE POLICY "Allow authenticated to read payment methods" ON public.payment_methods FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow admins to manage payment methods" ON public.payment_methods;
CREATE POLICY "Allow admins to manage payment methods" ON public.payment_methods FOR ALL TO authenticated USING (public.is_admin());

CREATE TABLE IF NOT EXISTS public.pharmacy_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id UUID REFERENCES public.prescriptions(id) ON DELETE SET NULL,
  visit_id UUID REFERENCES public.visits(id) ON DELETE CASCADE,
  cashier_id UUID REFERENCES auth.users(id),
  unit_cost NUMERIC(10,2) DEFAULT 0.00,
  unit_sale NUMERIC(10,2) DEFAULT 0.00,
  amount_paid NUMERIC(10,2) NOT NULL,
  payment_method TEXT DEFAULT 'Cash',
  transaction_date TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.system_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  visit_id UUID REFERENCES public.visits(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  priority TEXT DEFAULT 'normal',
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.pharmacy_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated to manage pharmacy_transactions" ON public.pharmacy_transactions;
CREATE POLICY "Allow authenticated to manage pharmacy_transactions" 
ON public.pharmacy_transactions FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated to manage activity_logs" ON public.activity_logs;
CREATE POLICY "Allow authenticated to manage activity_logs" 
ON public.activity_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated to manage system_notifications" ON public.system_notifications;
CREATE POLICY "Allow authenticated to manage system_notifications" 
ON public.system_notifications FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Force-reload schema cache to make schema updates queryable immediately
NOTIFY pgrst, 'reload schema';
`;

export default function SqlSchemaView() {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_DDL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const headerDiv = React.createElement('div', { className: 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4' },
    React.createElement('div', { className: 'flex items-center gap-3' },
      React.createElement('div', { className: 'rounded-lg bg-teal-50 p-2 text-teal-600 border border-teal-100' },
        React.createElement(FileCode, { size: 22, id: 'schema-icon' })
      ),
      React.createElement('div', null,
        React.createElement('h3', { id: 'schema-heading', className: 'text-lg font-bold text-slate-900 font-sans' }, 'Supabase SQL Schema (DDL)'),
        React.createElement('p', { className: 'text-xs text-slate-500 font-sans' }, 'Foundation for authentication, profiles, and Row-Level Security')
      )
    ),
    React.createElement('button', {
      id: 'btn-copy-schema',
      onClick: handleCopy,
      className: 'inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-550 active:scale-95 shadow-sm shadow-teal-100'
    },
      copied ? React.createElement(React.Fragment, null,
        React.createElement(Check, { size: 16, id: 'icon-copied' }),
        React.createElement('span', null, 'Copied!')
      ) : React.createElement(React.Fragment, null,
        React.createElement(Copy, { size: 16, id: 'icon-copy' }),
        React.createElement('span', null, 'Copy SQL Script')
      )
    )
  );

  const preDiv = React.createElement('div', { className: 'relative rounded-lg bg-slate-50 border border-slate-200 p-4 font-mono text-xs text-slate-700 overflow-x-auto max-h-96' },
    React.createElement('pre', { id: 'schema-pre', className: 'whitespace-pre' }, SUPABASE_SQL_DDL)
  );

  const footerDiv = React.createElement('div', { className: 'mt-4 flex items-start gap-2 rounded-lg bg-teal-50 border border-teal-150 p-3.5 text-xs text-teal-800' },
    React.createElement(CheckCircle2, { size: 16, className: 'mt-0.5 shrink-0 text-teal-600' }),
    React.createElement('div', { className: 'leading-relaxed font-sans' },
      React.createElement('span', { className: 'font-bold text-teal-900' }, 'Setup Guide: '),
      'Open the ',
      React.createElement('a', {
        href: 'https://supabase.com',
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'underline font-bold text-teal-650 hover:text-teal-800'
      }, 'Supabase Dashboard'),
      ', navigate to the ',
      React.createElement('strong', null, 'SQL Editor'),
      ' tab on your project, paste this script, and click ',
      React.createElement('strong', null, 'Run'),
      '. This will set up your tables, constraints, RLS policies, and permissions automatically!'
    )
  );

  return React.createElement('div', { id: 'sql-schema-container', className: 'rounded-xl border border-teal-150 bg-white p-6 shadow-sm' },
    headerDiv,
    preDiv,
    footerDiv
  );
}
