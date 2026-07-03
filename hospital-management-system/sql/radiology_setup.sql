
-- CREATE PROFILES TABLE IF NOT EXISTS
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users PRIMARY KEY,
  full_name TEXT,
  department TEXT DEFAULT 'general',
  role TEXT DEFAULT 'staff'
);

-- CREATE RADIOLOGY ORDERS TABLE
CREATE TABLE IF NOT EXISTS public.radiology_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES public.visits(id),
  test_name TEXT,
  price NUMERIC,
  category TEXT DEFAULT 'radiology',
  payment_status TEXT DEFAULT 'Pending Payment',
  status TEXT DEFAULT 'Ordered',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ENABLE RLS
ALTER TABLE public.radiology_orders ENABLE ROW LEVEL SECURITY;

-- POLICIES
CREATE POLICY "Allow authenticated to insert radiology" ON public.radiology_orders FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Allow radiology techs to select" ON public.radiology_orders FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND department = 'radiology') OR
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Allow radiology techs to update" ON public.radiology_orders FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND department = 'radiology') OR
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- ADD DEPARTMENT COLUMN TO PROFILES IF NOT EXISTS
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='department') THEN
        ALTER TABLE public.profiles ADD COLUMN department TEXT DEFAULT 'general';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='role') THEN
        ALTER TABLE public.profiles ADD COLUMN role TEXT DEFAULT 'staff';
    END IF;
END $$;
