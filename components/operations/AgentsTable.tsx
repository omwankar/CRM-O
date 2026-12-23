'use client';

import { Fragment, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { deleteDirectoryAgent, getOperationsPipeline, saveDirectoryAgent, type DirectoryAgent } from '@/lib/api/operations';
import { AGENT_MODES, agentCountries, matchesAgentFilter, websiteHref } from '@/components/operations/opsVisual';
import { exportAgentsCsv } from '@/components/operations/opsExport';

export function AgentsTable({ agents, onChanged }: { agents: DirectoryAgent[]; onChanged: () => void }) {
  const [company, setCompany] = useState('');
  const [contact, setContact] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [mode, setMode] = useState('');
  const [website, setWebsite] = useState('');
  const [filterCountry, setFilterCountry] = useState('');
  const [filterMode, setFilterMode] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const countries = useMemo(() => agentCountries(agents), [agents]);
  const saveMut = useMutation({
    mutationFn: () => saveDirectoryAgent({
      company_name: company.trim(),
      contact_name: contact.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      country: country.trim() || null,
      mode: mode || null,
      website: website.trim() || null,
    }, editing || undefined),
    onSuccess: () => { setCompany(''); setContact(''); setPhone(''); setEmail(''); setCountry(''); setMode(''); setWebsite(''); setEditing(null); onChanged(); },
    onError: (error: Error) => toast.error(error.message),
  });
  const exportMut = useMutation({
    mutationFn: async () => {
      const full = await getOperationsPipeline(true);
      return exportAgentsCsv(full.inquiries, agents, groups.flat(), full.customers || []);
    },
    onSuccess: (count) => {
      if (count) toast.success(`Exported ${count} agent row${count === 1 ? '' : 's'}`);
      else toast.error('No agent requests to export');
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const deleteMut = useMutation({
    mutationFn: deleteDirectoryAgent,
    onSuccess: () => onChanged(),
    onError: (error: Error) => toast.error(error.message),
  });

  const groups = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const map = new Map<string, DirectoryAgent[]>();
    for (const agent of agents) {
      if (!matchesAgentFilter(agent, filterCountry, filterMode)) continue;
      if (needle) {
        const hay = [
          agent.company_name,
          agent.contact_name,
          agent.email,
          agent.phone,
          agent.country,
          agent.mode,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) continue;
      }
      const key = agent.company_name.trim().toLowerCase();
      const list = map.get(key) || [];
      list.push(agent);
      map.set(key, list);
    }
    return [...map.values()];
  }, [agents, filterCountry, filterMode, search]);

  return (
    <div>
      <div className="vh">
        <div>
          <h2>Agents</h2>
          <p>Shared directory of agent companies, contacts, country and mode (Air, Ocean or Land). Use the same company name to add another contact person.</p>
        </div>
      </div>
      <div className="panel" style={{ padding: 14, marginBottom: 12 }}>
        <form
          className="agform"
          onSubmit={(event) => {
            event.preventDefault();
            if (company.trim().length >= 2) saveMut.mutate();
          }}
        >
          <input className="field" list="ops-dir-companies" value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Agent company" aria-label="Agent company" />
          <datalist id="ops-dir-companies">{[...new Set(agents.map((agent) => agent.company_name))].map((name) => <option key={name} value={name} />)}</datalist>
          <input className="field" value={contact} onChange={(event) => setContact(event.target.value)} placeholder="Contact person" aria-label="Contact person" />
          <input className="field" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" aria-label="Email" />
          <input className="field" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone" aria-label="Phone" />
          <input className="field" value={country} onChange={(event) => setCountry(event.target.value)} placeholder="Country" aria-label="Country" />
          <select className="field" value={mode} onChange={(event) => setMode(event.target.value)} aria-label="Mode">
            <option value="">Mode</option>
            {AGENT_MODES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <input className="field" value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="Website" aria-label="Website" />
          <button type="submit" className="btn pri" disabled={saveMut.isPending || company.trim().length < 2}>
            {editing ? 'Update contact' : 'Save contact'}
          </button>
        </form>
        <p className="hint" style={{ margin: '8px 0 0' }}>Saving again with the same company and a different name adds another person at that agent.</p>
      </div>
      <div className="toolbar" style={{ marginTop: 0, marginBottom: 10 }}>
        <input
          className="search"
          aria-label="Search agents"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search company, contact, email, phone…"
        />
        <label className="chk" htmlFor="agCountry">
          Country{' '}
          <select className="field sel" id="agCountry" value={filterCountry} onChange={(event) => setFilterCountry(event.target.value)}>
            <option value="">Any country</option>
            {countries.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="chk" htmlFor="agMode">
          Mode{' '}
          <select className="field sel" id="agMode" value={filterMode} onChange={(event) => setFilterMode(event.target.value)}>
            <option value="">Any mode</option>
            {AGENT_MODES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        {filterCountry || filterMode || search ? (
          <button
            className="btn sm ghost"
            type="button"
            onClick={() => {
              setFilterCountry('');
              setFilterMode('');
              setSearch('');
            }}
          >
            Clear filters
          </button>
        ) : null}
        <span className="hint">{groups.reduce((count, list) => count + list.length, 0)} of {agents.length}</span>
        <span className="spacer" style={{ flex: 1 }} />
        <button className="btn sm" type="button" disabled={exportMut.isPending || !agents.length} onClick={() => exportMut.mutate()}>
          {exportMut.isPending ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>
      <div className="panel tbl-wrap">
        <table>
          <thead>
            <tr>
              {['Company', 'Contact person', 'Country', 'Mode', 'Email', 'Phone', 'Website', 'Requests', 'Rates', 'Chosen best', ''].map((heading) => (
                <th key={heading || 'actions'}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.length === 0 ? (
              <tr>
                <td colSpan={11} className="hint" style={{ textAlign: 'center', padding: 24 }}>
                  {agents.length && (filterCountry || filterMode || search)
                    ? 'No agents match that search.'
                    : 'No agents yet. Add your first agent above, or add one on an inquiry.'}
                </td>
              </tr>
            ) : null}
            {groups.map((contacts) => contacts.map((agent, index) => (
              <Fragment key={agent.id}>
                <tr>
                  <td>{index === 0 ? <b>{agent.company_name}</b> : <span className="hint">{agent.company_name}</span>}</td>
                  <td>{agent.contact_name || '—'}</td>
                  <td>{agent.country || '—'}</td>
                  <td>{agent.mode || '—'}</td>
                  <td className="mono">{agent.email || '—'}</td>
                  <td className="mono">{agent.phone || '—'}</td>
                  <td>{agent.website ? <a href={websiteHref(agent.website)} target="_blank" rel="noreferrer">{agent.website}</a> : '—'}</td>
                  <td className="num">{index === 0 ? agent.requests : ''}</td>
                  <td className="num">{index === 0 ? agent.rates : ''}</td>
                  <td className="num">{index === 0 ? agent.chosen : ''}</td>
                  <td>
                    <div className="acts">
                      <button
                        type="button"
                        className="btn sm ghost"
                        onClick={() => {
                          setEditing(agent.id);
                          setCompany(agent.company_name);
                          setContact(agent.contact_name || '');
                          setPhone(agent.phone || '');
                          setEmail(agent.email || '');
                          setCountry(agent.country || '');
                          setMode(agent.mode || '');
                          setWebsite(agent.website || '');
                        }}
                      >
                        Edit
                      </button>
                      <button type="button" className="btn sm ghost" onClick={() => deleteMut.mutate(agent.id)}>Remove</button>
                    </div>
                  </td>
                </tr>
              </Fragment>
            )))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
