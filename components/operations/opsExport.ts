import { exportToCSV } from '@/lib/export-csv';
import { formatUkDate, formatUkIsoDate } from '@/lib/date';
import type { DirectoryAgent, DirectoryCustomer, PipelineInquiry } from '@/lib/api/operations';
import { parseInquiryRoute } from '@/components/operations/opsVisual';

type ExportRow = {
  received: string;
  company: string;
  customer: string;
  email: string;
  phone: string;
  website: string;
  incoterm: string;
  commodity: string;
  mode: string;
  from: string;
  to: string;
  agentContact?: string;
};

const BASE_HEADERS = {
  received: 'Inquiry Received Date',
  company: 'Company Name',
  customer: 'Customer Name',
  email: 'Email ID',
  phone: 'Phone Number',
  website: 'Website',
  incoterm: 'Incoterm',
  commodity: 'Commodity',
  mode: 'Mode',
  from: 'From',
  to: 'To',
} as const;

const lower = (value?: string | null) => String(value || '').trim().toLowerCase();

/** "Contact — Company" as written by the intake form. */
function splitProspect(prospect?: string | null) {
  const [contact, company] = String(prospect || '').split(' — ').map((part) => part.trim());
  return company ? { contact, company } : { contact: '', company: contact || '' };
}

function noteCustomerPhone(notes?: string | null) {
  return String(notes || '').match(/Customer phone:\s*(.+)/i)?.[1]?.trim() || '';
}

/** Same rule the backend uses to count a customer's inquiries. */
export function customerMatchesInquiry(customer: DirectoryCustomer, inquiry: PipelineInquiry) {
  const company = lower(customer.company_name);
  const mail = lower(customer.email);
  const names = [inquiry.standalone_project_name, inquiry.prospect_name].map(lower);
  return (Boolean(company) && names.some((name) => name === company || name.includes(company)))
    || (Boolean(mail) && lower(inquiry.client_email) === mail);
}

function received(inquiry: PipelineInquiry) {
  return inquiry.created_at ? formatUkDate(inquiry.created_at) : '';
}

function clientDetails(inquiry: PipelineInquiry, customer?: DirectoryCustomer) {
  const prospect = splitProspect(inquiry.prospect_name);
  return {
    company: inquiry.standalone_project_name || prospect.company || customer?.company_name || '',
    contact: prospect.contact || customer?.contact_name || '',
    email: inquiry.client_email || customer?.email || '',
    phone: customer?.phone || noteCustomerPhone(inquiry.notes),
    website: customer?.website || '',
  };
}

function byReceived(a: PipelineInquiry, b: PipelineInquiry) {
  return String(b.created_at || '').localeCompare(String(a.created_at || ''));
}

/** One row per inquiry. When the customer list is filtered, only their inquiries are exported. */
export function exportCustomersCsv(inquiries: PipelineInquiry[], allCustomers: DirectoryCustomer[], shown: DirectoryCustomer[]) {
  const filtered = shown.length !== allCustomers.length;
  const rows: ExportRow[] = [];
  for (const inquiry of [...inquiries].sort(byReceived)) {
    const pool = filtered ? shown : allCustomers;
    const customer = pool.find((item) => customerMatchesInquiry(item, inquiry));
    if (filtered && !customer) continue;
    const client = clientDetails(inquiry, customer);
    const route = parseInquiryRoute(inquiry);
    rows.push({
      received: received(inquiry),
      company: client.company,
      customer: client.contact,
      email: client.email,
      phone: client.phone,
      website: client.website,
      ...route,
    });
  }
  if (!rows.length) return 0;
  exportToCSV(rows, `customers-${formatUkIsoDate(new Date())}`, BASE_HEADERS);
  return rows.length;
}

/** One row per agent sent on an inquiry. When the agent list is filtered, only those agents are exported. */
export function exportAgentsCsv(
  inquiries: PipelineInquiry[],
  allAgents: DirectoryAgent[],
  shown: DirectoryAgent[],
  customers: DirectoryCustomer[],
) {
  const filtered = shown.length !== allAgents.length;
  const shownCompanies = new Set(shown.map((agent) => lower(agent.company_name)));
  const rows: ExportRow[] = [];
  for (const inquiry of [...inquiries].sort(byReceived)) {
    const route = parseInquiryRoute(inquiry);
    const client = clientDetails(inquiry, customers.find((item) => customerMatchesInquiry(item, inquiry)));
    for (const send of inquiry.sends) {
      const company = lower(send.agent_name);
      if (filtered && !shownCompanies.has(company)) continue;
      const directory = allAgents.find((agent) => lower(agent.company_name) === company);
      rows.push({
        received: received(inquiry),
        company: send.agent_name,
        customer: client.contact || client.company,
        email: send.contact_email || directory?.email || '',
        phone: send.contact_phone || directory?.phone || '',
        website: directory?.website || '',
        ...route,
        mode: route.mode || send.mode || directory?.mode || '',
        agentContact: send.contact_name || directory?.contact_name || '',
      });
    }
  }
  if (!rows.length) return 0;
  exportToCSV(rows, `agents-${formatUkIsoDate(new Date())}`, { ...BASE_HEADERS, agentContact: 'Agent Contact Person' });
  return rows.length;
}
