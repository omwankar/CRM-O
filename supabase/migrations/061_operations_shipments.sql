CREATE TABLE IF NOT EXISTS public.ops_shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL UNIQUE REFERENCES public.enquiries(id) ON DELETE CASCADE,
  shipment_number TEXT NOT NULL,
  mode TEXT,
  origin TEXT,
  destination TEXT,
  etd DATE,
  eta DATE,
  carrier TEXT,
  flight_or_vessel TEXT,
  awb_bl TEXT,
  chargeable_weight TEXT,
  status TEXT NOT NULL DEFAULT 'booking_confirmed',
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ops_shipment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES public.ops_shipments(id) ON DELETE CASCADE,
  milestone TEXT NOT NULL,
  event_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  location TEXT,
  remark TEXT,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ops_shipment_events_shipment ON public.ops_shipment_events(shipment_id, event_at DESC);

CREATE TABLE IF NOT EXISTS public.ops_shipment_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES public.ops_shipments(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL DEFAULT 'Other',
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  size INTEGER,
  uploaded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ops_shipment_documents_shipment ON public.ops_shipment_documents(shipment_id);

ALTER TABLE public.ops_shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_shipment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_shipment_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ops_shipments_auth ON public.ops_shipments;
CREATE POLICY ops_shipments_auth ON public.ops_shipments
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS ops_shipment_events_auth ON public.ops_shipment_events;
CREATE POLICY ops_shipment_events_auth ON public.ops_shipment_events
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS ops_shipment_documents_auth ON public.ops_shipment_documents;
CREATE POLICY ops_shipment_documents_auth ON public.ops_shipment_documents
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
