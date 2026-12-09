-- ============================================
-- FREIGHT RATES MODULE (Ocean + Air)
-- Team-shared rate register for the CRM
-- ============================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------
-- freight_agents
-- ----------------------------------------
CREATE TABLE IF NOT EXISTS freight_agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  country TEXT,
  contact_person TEXT,
  email TEXT,
  phone TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS freight_agents_name_unique
  ON freight_agents (lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_freight_agents_country ON freight_agents(country);

-- ----------------------------------------
-- ocean_freight_rates
-- ----------------------------------------
CREATE TABLE IF NOT EXISTS ocean_freight_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID REFERENCES freight_agents(id) ON DELETE SET NULL,
  agent_name TEXT NOT NULL,
  route_type TEXT NOT NULL DEFAULT 'Port to Port',
  mode TEXT NOT NULL DEFAULT 'FCL' CHECK (mode IN ('FCL', 'LCL')),
  unit TEXT NOT NULL DEFAULT 'Container' CHECK (unit IN ('Container', 'RT')),
  origin_country TEXT NOT NULL DEFAULT '',
  pol TEXT NOT NULL DEFAULT '',
  region TEXT,
  dest_country TEXT NOT NULL DEFAULT '',
  pod TEXT NOT NULL DEFAULT '',
  container TEXT NOT NULL DEFAULT '',
  rate NUMERIC(14, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  transit_time TEXT,
  valid_from DATE NOT NULL,
  valid_to DATE NOT NULL,
  free_time TEXT,
  carrier TEXT,
  etd TEXT,
  via TEXT,
  remarks TEXT,
  received_at DATE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ocean_freight_rates_validity CHECK (valid_to >= valid_from)
);

CREATE INDEX IF NOT EXISTS idx_ocean_rates_pol_pod ON ocean_freight_rates(pol, pod);
CREATE INDEX IF NOT EXISTS idx_ocean_rates_agent ON ocean_freight_rates(agent_name);
CREATE INDEX IF NOT EXISTS idx_ocean_rates_mode ON ocean_freight_rates(mode);
CREATE INDEX IF NOT EXISTS idx_ocean_rates_valid_to ON ocean_freight_rates(valid_to);
CREATE INDEX IF NOT EXISTS idx_ocean_rates_agent_id ON ocean_freight_rates(agent_id);

-- ----------------------------------------
-- air_freight_rates
-- ----------------------------------------
CREATE TABLE IF NOT EXISTS air_freight_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID REFERENCES freight_agents(id) ON DELETE SET NULL,
  agent_name TEXT NOT NULL,
  origin_country TEXT NOT NULL DEFAULT '',
  origin_airport TEXT NOT NULL DEFAULT '',
  dest_country TEXT NOT NULL DEFAULT '',
  dest_airport TEXT NOT NULL DEFAULT '',
  airline TEXT,
  min_charge NUMERIC(14, 2),
  breaks JSONB NOT NULL DEFAULT '{}'::jsonb,
  fsc NUMERIC(14, 4),
  ssc NUMERIC(14, 4) DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  transit_time TEXT,
  frequency TEXT,
  via TEXT,
  valid_from DATE NOT NULL,
  valid_to DATE NOT NULL,
  remarks TEXT,
  received_at DATE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT air_freight_rates_validity CHECK (valid_to >= valid_from)
);

CREATE INDEX IF NOT EXISTS idx_air_rates_airports ON air_freight_rates(origin_airport, dest_airport);
CREATE INDEX IF NOT EXISTS idx_air_rates_agent ON air_freight_rates(agent_name);
CREATE INDEX IF NOT EXISTS idx_air_rates_valid_to ON air_freight_rates(valid_to);
CREATE INDEX IF NOT EXISTS idx_air_rates_agent_id ON air_freight_rates(agent_id);

-- ----------------------------------------
-- updated_at triggers
-- ----------------------------------------
CREATE OR REPLACE FUNCTION set_freight_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_freight_agents_updated ON freight_agents;
CREATE TRIGGER trg_freight_agents_updated
  BEFORE UPDATE ON freight_agents
  FOR EACH ROW EXECUTE FUNCTION set_freight_updated_at();

DROP TRIGGER IF EXISTS trg_ocean_freight_rates_updated ON ocean_freight_rates;
CREATE TRIGGER trg_ocean_freight_rates_updated
  BEFORE UPDATE ON ocean_freight_rates
  FOR EACH ROW EXECUTE FUNCTION set_freight_updated_at();

DROP TRIGGER IF EXISTS trg_air_freight_rates_updated ON air_freight_rates;
CREATE TRIGGER trg_air_freight_rates_updated
  BEFORE UPDATE ON air_freight_rates
  FOR EACH ROW EXECUTE FUNCTION set_freight_updated_at();

-- Service-role API writes; enable RLS for defense in depth
ALTER TABLE freight_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE ocean_freight_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE air_freight_rates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS freight_agents_authenticated_all ON freight_agents;
CREATE POLICY freight_agents_authenticated_all ON freight_agents
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS ocean_freight_rates_authenticated_all ON ocean_freight_rates;
CREATE POLICY ocean_freight_rates_authenticated_all ON ocean_freight_rates
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS air_freight_rates_authenticated_all ON air_freight_rates;
CREATE POLICY air_freight_rates_authenticated_all ON air_freight_rates
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
