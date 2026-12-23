ALTER TABLE public.operations_agents ADD COLUMN IF NOT EXISTS website TEXT;
ALTER TABLE public.operations_customers ADD COLUMN IF NOT EXISTS website TEXT;

CREATE TABLE IF NOT EXISTS public.ops_shipment_parties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES public.ops_shipments(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('client', 'origin_agent', 'destination_agent')),
  send_id UUID REFERENCES public.enquiry_agent_sends(id) ON DELETE SET NULL,
  company_name TEXT,
  contact_name TEXT,
  email TEXT,
  phone TEXT,
  payment_terms TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ops_shipment_parties_shipment ON public.ops_shipment_parties(shipment_id);

ALTER TABLE public.ops_shipment_documents
  ADD COLUMN IF NOT EXISTS party_id UUID REFERENCES public.ops_shipment_parties(id) ON DELETE SET NULL;
ALTER TABLE public.ops_shipment_documents
  ADD COLUMN IF NOT EXISTS direction TEXT CHECK (direction IN ('to', 'from'));

CREATE INDEX IF NOT EXISTS idx_ops_shipment_documents_party ON public.ops_shipment_documents(party_id);

ALTER TABLE public.ops_shipment_parties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ops_shipment_parties_auth ON public.ops_shipment_parties;
CREATE POLICY ops_shipment_parties_auth ON public.ops_shipment_parties
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
