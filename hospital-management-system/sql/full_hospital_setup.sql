
-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. ENUMS & TYPES (Optional depending on Supabase setup, but good for local Postgres)
-- We'll use text for statuses to maintain flexibility with current code logic.

-- 3. USERS & ROLES
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  email TEXT UNIQUE,
  full_name TEXT,
  role TEXT DEFAULT 'staff',
  phone TEXT,
  specialization TEXT,
  room_number TEXT,
  shift_timing TEXT,
  permissions JSONB DEFAULT '{"read_data": true, "create_write": true, "modify_edit": false, "delete_records": false}'::jsonb,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. PATIENTS TABLE
CREATE TABLE IF NOT EXISTS public.patients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mrn TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  gender TEXT,
  date_of_birth DATE,
  phone_number TEXT,
  address TEXT,
  emergency_contact TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. VISITS TABLE (The Central Session)
CREATE TABLE IF NOT EXISTS public.visits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES public.patients(id),
  doctor_id UUID REFERENCES auth.users(id),
  vitals JSONB,
  reason_for_visit TEXT,
  status TEXT DEFAULT 'Pending Vitals', -- Pending Vitals, Pending Consultation, Pending Lab Test, etc.
  fee NUMERIC(10,2) DEFAULT 10.00,
  payment_status TEXT DEFAULT 'Unpaid',
  payment_method TEXT,
  amount_paid NUMERIC(10,2) DEFAULT 0.00,
  internal_routing TEXT, -- Send to Lab/X-Ray, Pharmacy, Discharge
  returned_at TIMESTAMP WITH TIME ZONE, -- When patient returns from labs
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. CONSULTATIONS (Clinical Notes)
CREATE TABLE IF NOT EXISTS public.consultations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES public.visits(id) ON DELETE CASCADE,
  doctor_id UUID REFERENCES auth.users(id),
  chief_complaint TEXT,
  diagnosis TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. MEDICATIONS INVENTORY (Pharmacy stock)
CREATE TABLE IF NOT EXISTS public.medications_inventory (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  medication_name TEXT UNIQUE NOT NULL,
  item_type TEXT DEFAULT 'Drug', -- Tablet, Syrup, Injection, Equipment, etc.
  stock_quantity INTEGER DEFAULT 0,
  cost_price NUMERIC(10,2) DEFAULT 0.00, -- Purchase cost
  unit_price NUMERIC(10,2) DEFAULT 0.00, -- Sale price
  low_stock_threshold INTEGER DEFAULT 10,
  expiry_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 8. PRESCRIPTIONS (Linked to Inventory)
CREATE TABLE IF NOT EXISTS public.prescriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES public.visits(id) ON DELETE CASCADE,
  medication_id UUID REFERENCES public.medications_inventory(id),
  medication_name TEXT,
  dosage TEXT,
  route TEXT,
  frequency TEXT,
  duration INTEGER DEFAULT 5,
  doctor_notes TEXT,
  doctor_id UUID,
  payment_status TEXT DEFAULT 'Pending Payment',
  status TEXT DEFAULT 'Sent to Pharmacy',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 9. LAB ORDERS (Requisitions & Results)
CREATE TABLE IF NOT EXISTS public.lab_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES public.visits(id) ON DELETE CASCADE,
  test_name TEXT NOT NULL,
  category TEXT DEFAULT 'lab',
  price NUMERIC(10,2) DEFAULT 0.00,
  results TEXT,
  technician_notes TEXT,
  abnormal_flag BOOLEAN DEFAULT FALSE,
  status TEXT DEFAULT 'Ordered', -- Ordered, Collected, Results Ready, Completed
  payment_status TEXT DEFAULT 'Pending Payment',
  paid_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 10. RADIOLOGY ORDERS (Imaging & Reports)
CREATE TABLE IF NOT EXISTS public.radiology_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES public.visits(id) ON DELETE CASCADE,
  test_name TEXT NOT NULL,
  category TEXT DEFAULT 'radiology',
  price NUMERIC(10,2) DEFAULT 0.00,
  findings TEXT,
  image_url TEXT,
  technician_id UUID REFERENCES auth.users(id),
  status TEXT DEFAULT 'Ordered',
  payment_status TEXT DEFAULT 'Pending Payment',
  paid_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 11. FINANCE & CASHIER SESSIONS
CREATE TABLE IF NOT EXISTS public.cashier_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cashier_id UUID REFERENCES auth.users(id),
  status TEXT DEFAULT 'open', -- open, closed
  opened_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  closed_at TIMESTAMP WITH TIME ZONE,
  total_collected NUMERIC(10,2) DEFAULT 0.00
);

-- 12. PHARMACY TRANSACTIONS (Specific to pharmacy billing)
CREATE TABLE IF NOT EXISTS public.pharmacy_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  prescription_id UUID REFERENCES public.prescriptions(id),
  visit_id UUID REFERENCES public.visits(id),
  cashier_id UUID REFERENCES auth.users(id),
  unit_cost NUMERIC(10,2) DEFAULT 0.00, -- Snapshot of cost_price at dispense
  unit_sale NUMERIC(10,2) DEFAULT 0.00, -- Snapshot of sale_price at dispense
  amount_paid NUMERIC(10,2) NOT NULL,
  payment_method TEXT DEFAULT 'Cash',
  transaction_date TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 13. SYSTEM NOTIFICATIONS (For Doctor-Pharmacist communication)
CREATE TABLE IF NOT EXISTS public.system_notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_id UUID REFERENCES auth.users(id),
  sender_id UUID REFERENCES auth.users(id),
  visit_id UUID REFERENCES public.visits(id),
  message TEXT NOT NULL,
  priority TEXT DEFAULT 'normal',
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 14. INVOICES (General hospital revenue)
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES public.visits(id),
  session_id UUID REFERENCES public.cashier_sessions(id),
  cashier_id UUID REFERENCES auth.users(id),
  total_amount NUMERIC(10,2) NOT NULL,
  payment_method TEXT,
  transaction_id TEXT,
  paid_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 15. MASTER PRICING REFERENCE
-- Drop any legacy category check constraints to prevent insert errors
DO $$
BEGIN
    ALTER TABLE public.services_master_pricing DROP CONSTRAINT IF EXISTS services_master_pricing_category_check;
    
    -- Ensure UNIQUE constraint exists for ON CONFLICT to work
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'services_master_pricing_item_name_key') THEN
        ALTER TABLE public.services_master_pricing ADD CONSTRAINT services_master_pricing_item_name_key UNIQUE (item_name);
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.services_master_pricing (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  item_name TEXT UNIQUE NOT NULL,
  category TEXT, -- triage, lab, radiology, consultation
  price NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 16. PRE-EXISTING SCHEMA FIXES (Ensure columns match app logic)
DO $$
BEGIN
    -- Fix medications_inventory columns
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='medications_inventory' AND column_name='low_stock_threshold') THEN
        ALTER TABLE public.medications_inventory ADD COLUMN low_stock_threshold INTEGER DEFAULT 10;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='medications_inventory' AND column_name='item_type') THEN
        ALTER TABLE public.medications_inventory ADD COLUMN item_type TEXT DEFAULT 'Drug';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='medications_inventory' AND column_name='cost_price') THEN
        ALTER TABLE public.medications_inventory ADD COLUMN cost_price NUMERIC(10,2) DEFAULT 0.00;
    END IF;
    
    -- Re-ensure UNIQUE constraint for Medications
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medications_inventory_medication_name_key') THEN
        ALTER TABLE public.medications_inventory ADD CONSTRAINT medications_inventory_medication_name_key UNIQUE (medication_name);
    END IF;
END $$;

-- 14. ACTIVITY LOGS
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 15. APPOINTMENTS
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES public.patients(id),
  doctor_id UUID REFERENCES auth.users(id),
  visit_id UUID REFERENCES public.visits(id),
  appointment_date DATE NOT NULL,
  status TEXT DEFAULT 'pending',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS POLICIES (Simplified for dev/demo)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public profiles are viewable by everyone." ON public.users FOR SELECT USING (true);
CREATE POLICY "Users can update their own profile." ON public.users FOR UPDATE USING (auth.uid() = id);

-- MASTER DATA ACCESS
ALTER TABLE public.services_master_pricing ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read access for all" ON public.services_master_pricing FOR SELECT TO authenticated USING (true);
CREATE POLICY "Management access for admins" ON public.services_master_pricing FOR ALL TO authenticated 
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

ALTER TABLE public.medications_inventory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read access for all" ON public.medications_inventory FOR SELECT TO authenticated USING (true);
CREATE POLICY "Management access for pharmacy and admin" ON public.medications_inventory FOR ALL TO authenticated 
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND (role = 'admin' OR role = 'pharmacist')));

-- PHARMACY TRANSACTIONS, SYSTEM NOTIFICATIONS & ACTIVITY LOGS RLS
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

-- SEED DATA
INSERT INTO public.services_master_pricing (item_name, category, price) VALUES
('Malaria Test (Blood film)', 'lab', 5.00),
('Blood Sugar (Glucose)', 'lab', 3.00),
('CBC (Full Blood Count)', 'lab', 8.00),
('Urinalysis', 'lab', 4.00),
('Chest X-Ray', 'radiology', 25.00),
('Pelvic Ultrasound', 'radiology', 35.00),
('Abdominal Ultrasound', 'radiology', 40.00),
('Doctor Consultation Fee', 'triage', 10.00)
ON CONFLICT (item_name) DO NOTHING;

INSERT INTO public.medications_inventory (medication_name, stock_quantity, unit_price, expiry_date, item_type) VALUES
('Amoxicillin 500mg', 150, 0.50, '2026-12-31', 'Tablet'),
('Paracetamol 500mg', 500, 0.10, '2027-06-30', 'Tablet'),
('Ciprofloxacin 500mg', 100, 1.20, '2026-08-15', 'Tablet'),
('Ceftriaxone 1g Injection', 50, 5.00, '2025-11-20', 'Injection'),
('Artemether/Lumefantrine', 80, 2.50, '2026-10-10', 'Tablet')
ON CONFLICT (medication_name) DO NOTHING;

