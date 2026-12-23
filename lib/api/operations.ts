import { apiRequest } from './client';
import type { EnquiryInput } from '@/types/enquiries';

export type PipelineOperator = {
  user_id: string;
  full_name: string;
  status: string;
};

export type AgentSend = {
  id: string;
  enquiry_id: string;
  user_id: string;
  user_name: string;
  vendor_id?: string | null;
  agent_name: string;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  country?: string | null;
  mode?: string | null;
  sent_at: string;
  quoted_price?: number | null;
  currency?: string | null;
  notes?: string | null;
  rate_screenshot_url?: string | null;
  is_best: boolean;
  vendor_quote_id?: string | null;
};

export type InquiryUpdate = {
  id: string;
  enquiry_id: string;
  user_id: string | null;
  user_name: string;
  body: string;
  created_at: string;
};

export type BoardColumn = 'to_send' | 'waiting' | 'choose_best' | 'best_selected' | 'quote_sent' | 'revised' | 'shipment' | 'closed';

export type InquiryShelf = 'live' | 'all' | 'sent' | 'closed' | 'revised' | 'shipments';

export const SHIPMENT_MILESTONES = [
  { id: 'booking_confirmed', label: 'Booking confirmed' },
  { id: 'cargo_ready', label: 'Cargo ready' },
  { id: 'departed', label: 'Departed' },
  { id: 'in_transit', label: 'In transit' },
  { id: 'arrived', label: 'Arrived' },
  { id: 'customs_clearance', label: 'Customs clearance' },
  { id: 'delivered', label: 'Delivered' },
] as const;

export type ShipmentMilestone = (typeof SHIPMENT_MILESTONES)[number]['id'];

export const SHIPMENT_DOC_TYPES = ['Booking confirmation', 'AWB/BL', 'Commercial invoice', 'Invoice', 'Packing list', 'Other'] as const;

export const PARTY_ROLES = [
  { id: 'client', label: 'Client' },
  { id: 'origin_agent', label: 'Origin agent' },
  { id: 'destination_agent', label: 'Destination agent' },
] as const;

export type PartyRole = (typeof PARTY_ROLES)[number]['id'];

export type ShipmentParty = {
  id: string;
  role: PartyRole;
  send_id: string | null;
  company_name: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  payment_terms: string | null;
};

export type PartyFields = Pick<ShipmentParty, 'company_name' | 'contact_name' | 'email' | 'phone' | 'payment_terms'>;

export function partyRoleLabel(role?: string | null) {
  return PARTY_ROLES.find((item) => item.id === role)?.label || 'Party';
}

export type ShipmentSummary = {
  id: string;
  enquiry_id: string;
  shipment_number: string;
  status: ShipmentMilestone;
  eta: string | null;
};

export type OpsShipment = ShipmentSummary & {
  mode: string | null;
  origin: string | null;
  destination: string | null;
  etd: string | null;
  carrier: string | null;
  flight_or_vessel: string | null;
  awb_bl: string | null;
  chargeable_weight: string | null;
};

export type ShipmentEvent = {
  id: string;
  milestone: ShipmentMilestone;
  event_at: string;
  location: string | null;
  remark: string | null;
  created_by_name: string | null;
};

export type ShipmentDocument = {
  id: string;
  doc_type: string;
  file_name: string;
  file_url: string;
  size: number | null;
  party_id?: string | null;
  direction?: 'to' | 'from' | null;
  uploaded_by_name: string | null;
  created_at: string;
};

export type ShipmentBundle = {
  shipment: OpsShipment;
  events: ShipmentEvent[];
  documents: ShipmentDocument[];
  parties: ShipmentParty[];
};

export function milestoneLabel(id?: string | null) {
  return SHIPMENT_MILESTONES.find((item) => item.id === id)?.label || 'Booking confirmed';
}

export type PipelineInquiry = {
  id: string;
  enquiry_number: string;
  title: string | null;
  requirement: string;
  route: string;
  stage: string;
  created_at: string;
  prospect_name: string | null;
  client_email?: string | null;
  client_currency?: string | null;
  standalone_project_name?: string | null;
  client_price_notes?: string | null;
  outcome?: string | null;
  notes?: string | null;
  column: BoardColumn;
  shipment?: ShipmentSummary | null;
  priority_rank: number | null;
  rates_sent: number;
  rates_received: number;
  operators: PipelineOperator[];
  sends: AgentSend[];
  updates: InquiryUpdate[];
};

export type PipelineActivity = {
  id: string;
  at: string;
  user_id: string | null;
  user_name: string;
  enquiry_id: string;
  enquiry_number: string;
  text: string;
};

export type DirectoryAgent = {
  id: string;
  company_name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  country?: string | null;
  mode?: string | null;
  website?: string | null;
  created_at?: string | null;
  requests: number;
  rates: number;
  chosen: number;
};

export type DirectoryCustomer = {
  id: string;
  company_name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  inquiries: number;
};

export type OperationsPipeline = {
  workload: Array<{ user_id: string; full_name: string; open_count: number; rates_awaited: number }>;
  inquiries: PipelineInquiry[];
  activity: PipelineActivity[];
  agents: DirectoryAgent[];
  customers?: DirectoryCustomer[];
  viewer_is_super_admin: boolean;
};

export async function getOperationsPipeline(includeClosed = false) {
  return apiRequest(`/operations/pipeline${includeClosed ? '?closed=1' : ''}`) as Promise<OperationsPipeline>;
}

export async function createOperationsEnquiry(input: EnquiryInput) {
  return apiRequest('/operations/enquiries', {
    method: 'POST',
    body: JSON.stringify(input),
  }) as Promise<{ id: string; enquiry_number: string }>;
}

export async function joinOperationsEnquiry(id: string) {
  return apiRequest(`/operations/enquiries/${id}/join`, { method: 'POST' });
}

export async function assignOperationsPeople(id: string, user_ids: string[]) {
  return apiRequest(`/operations/enquiries/${id}/assignees`, {
    method: 'PUT',
    body: JSON.stringify({ user_ids }),
  });
}

export async function addOperationsAgent(
  id: string,
  input: { agent_name?: string; contact_name?: string | null; contact_email?: string | null; contact_phone?: string | null; country?: string | null; mode?: string | null; saved_agent_ids?: string[] },
) {
  return apiRequest(`/operations/enquiries/${id}/agents`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function saveOperationsPricing(
  id: string,
  input: {
    profit?: string;
    final?: string;
    sent?: boolean;
    sent_at?: string | null;
    revised?: string;
    revised_profit?: string;
    revised_at?: string | null;
    revised_sent?: boolean;
  },
) {
  return apiRequest(`/operations/enquiries/${id}/pricing`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function saveOperationsRate(
  sendId: string,
  input: { quoted_price?: number | null; notes?: string | null; currency?: string | null; screenshot_url?: string | null },
) {
  return apiRequest(`/operations/agents/${sendId}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function chooseOperationsBest(sendId: string) {
  return apiRequest(`/operations/agents/${sendId}/best`, { method: 'POST' });
}

export async function deleteOperationsAgentSend(sendId: string) {
  return apiRequest(`/operations/agents/${sendId}`, { method: 'DELETE' });
}

export async function saveDirectoryAgent(input: { company_name: string; contact_name?: string | null; email?: string | null; phone?: string | null; country?: string | null; mode?: string | null; website?: string | null }, id?: string) {
  return apiRequest(id ? `/operations/directory/${id}` : '/operations/directory', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteDirectoryAgent(id: string) {
  return apiRequest(`/operations/directory/${id}`, { method: 'DELETE' });
}

export async function postInquiryUpdate(id: string, body: string) {
  return apiRequest(`/operations/enquiries/${id}/updates`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });
}

export async function closeOperationsEnquiry(id: string, input?: { outcome?: string; remark?: string | null }) {
  return apiRequest(`/operations/enquiries/${id}/close`, {
    method: 'POST',
    body: JSON.stringify(input || {}),
  });
}

export async function getInquiryShipment(enquiryId: string) {
  return apiRequest(`/operations/enquiries/${enquiryId}/shipment`) as Promise<ShipmentBundle>;
}

export async function updateShipment(id: string, input: Partial<Omit<OpsShipment, 'id' | 'enquiry_id' | 'status'>>) {
  return apiRequest(`/operations/shipments/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  }) as Promise<ShipmentBundle>;
}

export async function saveShipmentEvent(
  id: string,
  input: { milestone: ShipmentMilestone; event_at: string; location?: string | null; remark?: string | null },
  eventId?: string,
) {
  return apiRequest(eventId ? `/operations/shipments/${id}/events/${eventId}` : `/operations/shipments/${id}/events`, {
    method: eventId ? 'PUT' : 'POST',
    body: JSON.stringify(input),
  }) as Promise<ShipmentBundle>;
}

export async function deleteShipmentEvent(id: string, eventId: string) {
  return apiRequest(`/operations/shipments/${id}/events/${eventId}`, { method: 'DELETE' }) as Promise<ShipmentBundle>;
}

export async function saveShipmentParty(id: string, input: Partial<PartyFields> & { role?: PartyRole }, partyId?: string) {
  return apiRequest(partyId ? `/operations/shipments/${id}/parties/${partyId}` : `/operations/shipments/${id}/parties`, {
    method: partyId ? 'PUT' : 'POST',
    body: JSON.stringify(input),
  }) as Promise<ShipmentBundle>;
}

export async function addShipmentDocument(
  id: string,
  input: { doc_type: string; file_name: string; file_url: string; size?: number | null; party_id?: string | null; direction?: 'to' | 'from' | null },
) {
  return apiRequest(`/operations/shipments/${id}/documents`, {
    method: 'POST',
    body: JSON.stringify(input),
  }) as Promise<ShipmentBundle>;
}

export async function deleteShipmentDocument(id: string, docId: string) {
  return apiRequest(`/operations/shipments/${id}/documents/${docId}`, { method: 'DELETE' }) as Promise<ShipmentBundle>;
}

export async function deleteOperationsEnquiry(id: string) {
  return apiRequest(`/operations/enquiries/${id}`, { method: 'DELETE' });
}

export type CrmPerson = {
  id: string;
  full_name: string;
  email: string | null;
  in_operations: boolean;
};

export async function getOperationsCrmPeople() {
  const result = await apiRequest('/operations/crm-people') as { data: CrmPerson[] };
  return result.data || [];
}

export async function addOperationsTeam(user_ids: string[]) {
  return apiRequest('/operations/team', {
    method: 'POST',
    body: JSON.stringify({ user_ids }),
  }) as Promise<{ data: Array<{ id: string; full_name: string; email: string | null }> }>;
}

export async function saveDirectoryCustomer(input: { company_name: string; contact_name?: string | null; email?: string | null; phone?: string | null; website?: string | null }, id?: string) {
  return apiRequest(id ? `/operations/customers/${id}` : '/operations/customers', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteDirectoryCustomer(id: string) {
  return apiRequest(`/operations/customers/${id}`, { method: 'DELETE' });
}
