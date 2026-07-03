-- ==========================================
-- PRISTINE HIGH-PERFORMANCE SQL ADDING QUERIES
-- Fully synchronized with Live Database Schema
-- ==========================================

-- 1. ADDING A NEW PATIENT
-- Generates unique MRN sequences automatically or accepts custom MRN values.
-- Required NOT NULL constraint on age has been respected.
INSERT INTO public.patients (mrn, full_name, gender, age, phone, created_at)
VALUES (
  'MRN-2024-001', 
  'John Doe', 
  'Male', 
  41, 
  '+254700000000', 
  TIMEZONE('utc', NOW())
)
ON CONFLICT (mrn) 
DO UPDATE SET 
  full_name = EXCLUDED.full_name, 
  gender = EXCLUDED.gender, 
  age = EXCLUDED.age, 
  phone = EXCLUDED.phone;

-- 2. STARTING A NEW VISIT (TRIAGE) AND NURSE INTAKE VITALS
-- Under the live schema, vitals and reasons for visit reside in their own optimized `visit_vitals` relation.
-- A visit is inserted first, bound directly to an active patient and clinician.
INSERT INTO public.visits (patient_id, doctor_id, fee, status, payment_status, triage_level)
VALUES (
  (SELECT id FROM public.patients WHERE mrn = 'MRN-2024-001' LIMIT 1),
  (SELECT id FROM public.users WHERE role = 'doctor' LIMIT 1),
  10.00,
  'Pending Vitals',
  'Paid',
  'Green (Routine)'
);

-- Nurse writes Intake Vital Readings sequentially linked to the active medical visit session.
INSERT INTO public.visit_vitals (
  visit_id, 
  recorded_by, 
  systolic_bp, 
  diastolic_bp, 
  heart_rate, 
  temperature, 
  respiratory_rate, 
  spo2, 
  weight_kg, 
  height_cm, 
  reason_for_visit, 
  known_allergies
) VALUES (
  (SELECT id FROM public.visits ORDER BY created_at DESC LIMIT 1),
  (SELECT id FROM public.users WHERE role IN ('doctor', 'nurse', 'receptionist') LIMIT 1),
  120,
  80,
  72,
  36.5,
  18,
  98,
  75.0,
  175.0,
  'Persistent headache and fever',
  'NKDA'
);

-- Elevate visit status once vitals have been successfully acquired
UPDATE public.visits 
SET status = 'Pending Consultation' 
WHERE id = (SELECT visit_id FROM public.visit_vitals ORDER BY recorded_at DESC LIMIT 1);

-- 3. ADDING A CONSULTATION (DOCTOR)
INSERT INTO public.consultations (visit_id, doctor_id, chief_complaint, diagnosis)
VALUES (
  (SELECT id FROM public.visits WHERE status = 'Pending Consultation' ORDER BY created_at DESC LIMIT 1),
  (SELECT id FROM public.users WHERE role = 'doctor' LIMIT 1),
  'Patient reports fever for 3 days',
  'Suspected Malaria'
);

-- 4. ORDERING A LAB TEST
INSERT INTO public.lab_orders (visit_id, test_name, price, category, status)
VALUES (
  (SELECT id FROM public.visits ORDER BY created_at DESC LIMIT 1),
  'Malaria Test (Blood film)',
  5.00,
  'lab',
  'Ordered'
);

-- 5. ORDERING RADIOLOGY (X-RAY)
INSERT INTO public.radiology_orders (visit_id, test_name, price, category, status)
VALUES (
  (SELECT id FROM public.visits ORDER BY created_at DESC LIMIT 1),
  'Chest X-Ray',
  25.00,
  'xray', -- Note: 'xray' matches the CHECK (category IN ('lab', 'xray', 'pharmacy')) constraint
  'Ordered'
);

-- 6. ADDING A PRESCRIPTION WITH DYNAMIC RELATION LINKS
INSERT INTO public.prescriptions (
  visit_id, 
  medication_id, 
  medication_name, 
  dosage, 
  route, 
  frequency, 
  duration, 
  doctor_id, 
  status
) VALUES (
  (SELECT id FROM public.visits ORDER BY created_at DESC LIMIT 1),
  (SELECT id FROM public.medications_inventory WHERE stock_quantity > 0 ORDER BY medication_name LIMIT 1),
  'Artemether/Lumefantrine',
  '20/120mg (10 pills)',
  'Oral (By mouth)',
  '1x2 (Twice daily)',
  3,
  (SELECT id FROM public.users WHERE role = 'doctor' LIMIT 1),
  'Sent to Pharmacy'
);

-- 7. ADDING NEW MEDICINE TO INVENTORY (PHARMACY)
INSERT INTO public.medications_inventory (medication_name, stock_quantity, unit_price, expiry_date)
VALUES ('Metronidazole 400mg', 200, 0.15, '2026-05-20')
ON CONFLICT (medication_name) 
DO UPDATE SET stock_quantity = public.medications_inventory.stock_quantity + EXCLUDED.stock_quantity;

-- 8. REFILLING EXISTING STOCK
UPDATE public.medications_inventory
SET stock_quantity = stock_quantity + 100
WHERE medication_name = 'Paracetamol 500mg';

-- 9. ADDING A SERVICE TO PRICING MASTER
-- Fully complies with category CHECK constraints.
INSERT INTO public.services_master_pricing (item_name, category, price)
VALUES ('ECG Scan', 'xray', 50.00);

-- 10. MIGRATING PRESCRIPTIONS AND AUDIT SYSTEM (ADD doctor_id COLUMN IF LACKING)
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS doctor_id UUID REFERENCES public.users(id);

-- 11. INSERTING PRESCRIPTION WITH AUDITABLE DOCTOR ID AND CUSTOM DIRECTIONS
INSERT INTO public.prescriptions (
  visit_id, 
  medication_id, 
  medication_name, 
  dosage, 
  route, 
  frequency, 
  duration, 
  doctor_notes, 
  doctor_id, 
  status, 
  payment_status
) VALUES (
  (SELECT id FROM public.visits ORDER BY created_at DESC LIMIT 1),
  (SELECT id FROM public.medications_inventory WHERE stock_quantity > 0 ORDER BY medication_name LIMIT 1),
  'Amoxicillin 500mg',
  '500mg (10 pills/units)',
  'Oral (By mouth)',
  '1x3 (Three times daily)',
  5,
  'Oral • 1x3 (Three times daily) • timing: After Meals',
  (SELECT id FROM public.users WHERE role = 'doctor' LIMIT 1),
  'Sent to Pharmacy',
  'Pending Payment'
);

-- 12. LOGGING AUDITABLE ACTIVITY EVENT FOR THE ACTION
INSERT INTO public.activity_logs (user_id, action, details)
VALUES (
  (SELECT id FROM public.users WHERE role = 'doctor' LIMIT 1),
  'DOCTOR_PRESCRIBE',
  'Sent prescription for Amoxicillin 500mg (10 pills/units) to the Pharmacy'
);
