import { apiRequest } from '@/lib/api/client';

export type FreightAgent = {
  id: string;
  name: string;
  country?: string | null;
  contact_person?: string | null;
  email?: string | null;
  phone?: string | null;
};

export type OceanFreightRate = {
  id: string;
  agent_id?: string | null;
  agent_name: string;
  route_type?: string;
  mode: 'FCL' | 'LCL';
  unit: 'Container' | 'RT';
  origin_country: string;
  pol: string;
  region?: string | null;
  dest_country: string;
  pod: string;
  container: string;
  rate: number;
  currency: string;
  transit_time?: string | null;
  valid_from: string;
  valid_to: string;
  free_time?: string | null;
  carrier?: string | null;
  etd?: string | null;
  via?: string | null;
  remarks?: string | null;
  received_at?: string | null;
};

export type AirFreightRate = {
  id: string;
  agent_id?: string | null;
  agent_name: string;
  origin_country: string;
  origin_airport: string;
  dest_country: string;
  dest_airport: string;
  airline?: string | null;
  min_charge?: number | null;
  breaks: Record<string, number | null>;
  fsc?: number | null;
  ssc?: number | null;
  currency: string;
  transit_time?: string | null;
  frequency?: string | null;
  via?: string | null;
  valid_from: string;
  valid_to: string;
  remarks?: string | null;
  received_at?: string | null;
};

export type FreightRatesBundle = {
  agents: FreightAgent[];
  ocean: OceanFreightRate[];
  air: AirFreightRate[];
};

export async function getFreightRates(): Promise<FreightRatesBundle> {
  return apiRequest('/freight-rates');
}

export async function createFreightAgent(data: Partial<FreightAgent> & { name: string }) {
  return apiRequest('/freight-rates/agents', { method: 'POST', body: JSON.stringify(data) });
}

export async function updateFreightAgent(id: string, data: Partial<FreightAgent>) {
  return apiRequest(`/freight-rates/agents/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function deleteFreightAgent(id: string) {
  return apiRequest(`/freight-rates/agents/${id}`, { method: 'DELETE' });
}

export async function createOceanRate(data: Omit<OceanFreightRate, 'id'>) {
  return apiRequest('/freight-rates/ocean', { method: 'POST', body: JSON.stringify(data) });
}

export async function updateOceanRate(id: string, data: Partial<OceanFreightRate>) {
  return apiRequest(`/freight-rates/ocean/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function deleteOceanRate(id: string) {
  return apiRequest(`/freight-rates/ocean/${id}`, { method: 'DELETE' });
}

export async function importOceanRates(payload: {
  rates: Omit<OceanFreightRate, 'id'>[];
  agent?: Partial<FreightAgent> & { name: string };
}) {
  return apiRequest('/freight-rates/ocean/import', { method: 'POST', body: JSON.stringify(payload) });
}

export async function createAirRate(data: Omit<AirFreightRate, 'id'>) {
  return apiRequest('/freight-rates/air', { method: 'POST', body: JSON.stringify(data) });
}

export async function updateAirRate(id: string, data: Partial<AirFreightRate>) {
  return apiRequest(`/freight-rates/air/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function deleteAirRate(id: string) {
  return apiRequest(`/freight-rates/air/${id}`, { method: 'DELETE' });
}

export async function importAirRates(payload: {
  rates: Omit<AirFreightRate, 'id'>[];
  agent?: Partial<FreightAgent> & { name: string };
}) {
  return apiRequest('/freight-rates/air/import', { method: 'POST', body: JSON.stringify(payload) });
}
