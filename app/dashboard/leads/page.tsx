'use client';

import { useMemo, useState } from 'react';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Target,
  RotateCcw,
  Archive,
  ChevronLeft,
  FolderOpen,
  ExternalLink,
} from 'lucide-react';
import {
  type Lead,
  type LeadInput,
  type LeadStatus,
  LEAD_CONTACTED_BY,
  convertLead,
  createLead,
  deleteLead,
  getLeadCategories,
  getLeadStats,
  getLeads,
  restoreLead,
  updateLead,
} from '@/lib/api/leads';
import { getUsers } from '@/lib/api/users';
import { ActivityTimeline, DaysSinceBadge } from '@/components/activities/ActivityTimeline';

const STATUS_OPTIONS: { value: LeadStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'converted', label: 'Converted' },
  { value: 'lost', label: 'Lost' },
];

const SOURCE_OPTIONS = ['website', 'referral', 'cold_call', 'event', 'other'];

const STATUS_BADGE: Record<LeadStatus, string> = {
  new: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
  contacted: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  qualified: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
  converted: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  lost: 'bg-red-500/15 text-red-600 dark:text-red-400',
};

const emptyForm: LeadInput = {
  lead_name: '',
  company_name: '',
  contact_person: '',
  email: '',
  phone: '',
  source: 'website',
  status: 'new',
  notes: '',
  assigned_to: null,
  category: '',
  contacted_by: null,
  job_title: '',
  city: '',
  website: '',
  linkedin_company: '',
  linkedin_person: '',
};

export default function LeadsPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [statusFilter, setStatusFilter] = useState('all');
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [showTrash, setShowTrash] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Lead | null>(null);
  const [form, setForm] = useState<LeadInput>(emptyForm);
  const [sortCold, setSortCold] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['leads', statusFilter, openCategory, debouncedSearch, showTrash],
    queryFn: () =>
      getLeads({
        status: statusFilter,
        category: openCategory && openCategory !== '__none__' ? openCategory : undefined,
        search: debouncedSearch || undefined,
        limit: 200,
        trash: showTrash,
      }),
  });

  const { data: stats } = useQuery({ queryKey: ['lead-stats'], queryFn: getLeadStats });
  const { data: categoryData } = useQuery({ queryKey: ['lead-categories'], queryFn: getLeadCategories });
  const categories = categoryData?.data || [];

  const { data: usersData } = useQuery({
    queryKey: ['users-lead-assign'],
    queryFn: () => getUsers({ limit: 50, is_active: 'true' }),
    enabled: dialogOpen,
  });

  const users = (usersData?.data || usersData || []) as Array<{ id: string; full_name: string | null; email?: string }>;

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['leads'] });
    qc.invalidateQueries({ queryKey: ['lead-stats'] });
    qc.invalidateQueries({ queryKey: ['lead-categories'] });
  };

  const saveMut = useMutation({
    mutationFn: () => {
      const payload: LeadInput = {
        ...form,
        email: form.email || null,
        company_name: form.company_name || null,
        contact_person: form.contact_person || null,
        phone: form.phone || null,
        notes: form.notes || null,
        assigned_to: form.assigned_to || null,
        category: form.category || null,
        contacted_by: form.contacted_by || null,
        job_title: form.job_title || null,
        city: form.city || null,
        website: form.website || null,
        linkedin_company: form.linkedin_company || null,
        linkedin_person: form.linkedin_person || null,
      };
      return editing ? updateLead(editing.id, payload) : createLead(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Lead updated' : 'Lead created');
      setDialogOpen(false);
      setEditing(null);
      setForm(emptyForm);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const convertMut = useMutation({
    mutationFn: (id: string) => convertLead(id),
    onSuccess: (result) => {
      toast.success('Lead converted — buyer and opportunity created');
      invalidate();
      if (result.opportunity?.id) {
        router.push(`/dashboard/opportunities/${result.opportunity.id}`);
      } else {
        router.push(`/dashboard/buyers/${result.buyer.id}`);
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteLead(id),
    onSuccess: () => {
      toast.success('Lead moved to trash');
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const restoreMut = useMutation({
    mutationFn: (id: string) => restoreLead(id),
    onSuccess: () => {
      toast.success('Lead restored');
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const leads = useMemo(() => {
    const rows = data?.data || [];
    const scoped =
      openCategory === '__none__' ? rows.filter((lead) => !String(lead.category || '').trim()) : rows;
    if (!sortCold) return scoped;
    return [...scoped].sort((a, b) => {
      const da = a.days_since_last_activity;
      const db = b.days_since_last_activity;
      const na = da == null ? 9999 : da;
      const nb = db == null ? 9999 : db;
      return nb - na;
    });
  }, [data?.data, sortCold, openCategory]);

  const groups = useMemo(() => {
    const map = new Map<string, number>();
    for (const name of categories) map.set(name, 0);
    for (const lead of data?.data || []) {
      const key = String(lead.category || '').trim();
      map.set(key, (map.get(key) || 0) + 1);
    }
    return [...map.entries()].sort((a, b) => {
      if (!a[0]) return 1;
      if (!b[0]) return -1;
      return a[0].localeCompare(b[0]);
    });
  }, [data?.data, categories]);

  const showFolders = !showTrash && !openCategory && !debouncedSearch;

  const statCards = useMemo(() => {
    const by = stats?.by_status || {};
    return [
      { label: 'Total', value: stats?.total || 0 },
      { label: 'New', value: by.new || 0 },
      { label: 'Qualified', value: by.qualified || 0 },
      { label: 'Converted', value: by.converted || 0 },
    ];
  }, [stats]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setAddingCategory(false);
    setNewCategory('');
    setDialogOpen(true);
  };

  const openEdit = (lead: Lead) => {
    setEditing(lead);
    setForm({
      lead_name: lead.lead_name,
      company_name: lead.company_name || '',
      contact_person: lead.contact_person || '',
      email: lead.email || '',
      phone: lead.phone || '',
      source: lead.source || 'other',
      status: lead.status,
      notes: lead.notes || '',
      assigned_to: lead.assigned_to || null,
      category: lead.category || '',
      contacted_by: lead.contacted_by || null,
      job_title: lead.job_title || '',
      city: lead.city || '',
      website: lead.website || '',
      linkedin_company: lead.linkedin_company || '',
      linkedin_person: lead.linkedin_person || '',
    });
    setAddingCategory(false);
    setNewCategory('');
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Leads</h1>
          <p className="text-muted-foreground">Capture and qualify new business opportunities</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={showTrash ? 'default' : 'outline'}
            onClick={() => {
              setShowTrash((v) => !v);
              setOpenCategory(null);
            }}
          >
            <Archive className="w-4 h-4 mr-2" />
            Trash{stats?.trash_count ? ` (${stats.trash_count})` : ''}
          </Button>
          {!showTrash && (
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4 mr-2" />
              New lead
            </Button>
          )}
        </div>
      </div>

      {!showTrash && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {statCards.map((s) => (
            <Card key={s.label} className="p-4">
              <p className="text-sm text-muted-foreground">{s.label}</p>
              <p className="text-2xl font-bold tabular-nums">{s.value}</p>
            </Card>
          ))}
        </div>
      )}

      {showTrash && (
        <Card className="p-4 border-amber-200 bg-amber-50/60 dark:bg-amber-950/20 dark:border-amber-900">
          <p className="text-sm text-amber-900 dark:text-amber-200">
            Viewing trash — soft-deleted leads. Restore to bring them back to the active list.
          </p>
        </Card>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search leads…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        {!showTrash && (
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUS_OPTIONS.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {openCategory ? (
          <Button variant="outline" size="sm" onClick={() => setOpenCategory(null)}>
            <ChevronLeft className="w-4 h-4 mr-1" />
            All categories
          </Button>
        ) : null}
        {!showTrash && (
          <Button
            variant={sortCold ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSortCold((v) => !v)}
          >
            Coldest first
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="p-5 animate-pulse">
              <div className="h-4 bg-muted rounded w-1/3 mb-2" />
              <div className="h-3 bg-muted rounded w-1/4" />
            </Card>
          ))}
        </div>
      ) : showFolders ? (
        groups.length === 0 ? (
          <Card className="p-10 flex flex-col items-center text-center">
            <Target className="w-10 h-10 text-muted-foreground mb-3" />
            <p className="font-medium">No leads yet</p>
            <p className="text-sm text-muted-foreground">Create your first lead to start tracking opportunities.</p>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {groups.map(([name, count]) => (
              <button
                key={name || '__none__'}
                type="button"
                className="text-left"
                onClick={() => setOpenCategory(name || '__none__')}
              >
                <Card className="p-4 h-full transition-colors hover:border-primary/40 hover:bg-muted/30">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <FolderOpen className="h-5 w-5 text-muted-foreground" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold leading-snug">{name || 'Uncategorised'}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {count} lead{count === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>
                </Card>
              </button>
            ))}
          </div>
        )
      ) : leads.length === 0 ? (
        <Card className="p-10 flex flex-col items-center text-center">
          <Target className="w-10 h-10 text-muted-foreground mb-3" />
          <p className="font-medium">{showTrash ? 'Trash is empty' : 'No leads in this category'}</p>
          <p className="text-sm text-muted-foreground">
            {showTrash ? 'Deleted leads will appear here.' : 'Try another category or add a lead.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {openCategory ? (
            <div>
              <h2 className="text-lg font-semibold">
                {openCategory === '__none__' ? 'Uncategorised' : openCategory}
              </h2>
              <p className="text-sm text-muted-foreground">{leads.length} lead{leads.length === 1 ? '' : 's'}</p>
            </div>
          ) : null}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    {['Company / lead', 'Contact', 'Email', 'Phone', 'Contacted by', 'Status', 'Links', ''].map((heading) => (
                      <th key={heading || 'actions'} className="whitespace-nowrap px-3 py-2 font-medium">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead) => (
                    <tr key={lead.id} className="border-t align-top">
                      <td className="px-3 py-2">
                        <div className="font-medium">{lead.company_name || lead.lead_name}</div>
                        {lead.company_name && lead.lead_name !== lead.company_name ? (
                          <div className="text-xs text-muted-foreground">{lead.lead_name}</div>
                        ) : null}
                        {lead.city ? <div className="text-xs text-muted-foreground">{lead.city}</div> : null}
                      </td>
                      <td className="px-3 py-2">
                        <div>{lead.contact_person || '—'}</div>
                        {lead.job_title ? <div className="text-xs text-muted-foreground">{lead.job_title}</div> : null}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{lead.email || '—'}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{lead.phone || '—'}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{lead.contacted_by || '—'}</td>
                      <td className="px-3 py-2">
                        <Badge className={STATUS_BADGE[lead.status]}>{lead.status}</Badge>
                        <div className="mt-1">
                          <DaysSinceBadge days={lead.days_since_last_activity} lastAt={lead.last_activity_at} />
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col gap-1 text-xs">
                          {lead.website ? (
                            <a className="inline-flex items-center gap-1 text-primary hover:underline" href={lead.website} target="_blank" rel="noreferrer">
                              Website <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : null}
                          {lead.linkedin_company ? (
                            <a className="inline-flex items-center gap-1 text-primary hover:underline" href={lead.linkedin_company} target="_blank" rel="noreferrer">
                              Company LI <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : null}
                          {lead.linkedin_person ? (
                            <a className="inline-flex items-center gap-1 text-primary hover:underline" href={lead.linkedin_person} target="_blank" rel="noreferrer">
                              Person LI <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          {showTrash ? (
                            <Button variant="outline" size="sm" onClick={() => restoreMut.mutate(lead.id)} disabled={restoreMut.isPending}>
                              <RotateCcw className="w-4 h-4 mr-1" />
                              Restore
                            </Button>
                          ) : (
                            <>
                              {lead.status !== 'converted' ? (
                                <Button variant="outline" size="sm" onClick={() => convertMut.mutate(lead.id)} disabled={convertMut.isPending}>
                                  Convert
                                </Button>
                              ) : null}
                              <Button variant="ghost" size="sm" onClick={() => openEdit(lead)}>
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  if (confirm(`Move lead "${lead.lead_name}" to trash?`)) deleteMut.mutate(lead.id);
                                }}
                              >
                                <Trash2 className="w-4 h-4 text-red-500" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit lead' : 'New lead'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label>Lead name *</Label>
              <Input
                value={form.lead_name}
                onChange={(e) => setForm({ ...form, lead_name: e.target.value })}
                placeholder="e.g. Industrial pumps enquiry"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Company</Label>
                <Input
                  value={form.company_name || ''}
                  onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Contact person</Label>
                <Input
                  value={form.contact_person || ''}
                  onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email || ''}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Phone</Label>
                <Input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Category</Label>
              {addingCategory ? (
                <div className="flex gap-2">
                  <Input
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="e.g. Scottish manufacturing event 2026"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const name = newCategory.trim();
                      if (!name) return;
                      setForm({ ...form, category: name });
                      setAddingCategory(false);
                    }}
                  >
                    Use
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setAddingCategory(false)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <Select
                  value={form.category || 'none'}
                  onValueChange={(v) => {
                    if (v === '__new') {
                      setAddingCategory(true);
                      return;
                    }
                    setForm({ ...form, category: v === 'none' ? '' : v });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="No category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No category</SelectItem>
                    {[...new Set([form.category, ...categories].filter(Boolean) as string[])].map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                    <SelectItem value="__new">Add category…</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label>Contacted by</Label>
              <Select
                value={form.contacted_by || 'none'}
                onValueChange={(v) => setForm({ ...form, contacted_by: v === 'none' ? null : v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Not set" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not set</SelectItem>
                  {LEAD_CONTACTED_BY.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Job title</Label>
                <Input
                  value={form.job_title || ''}
                  onChange={(e) => setForm({ ...form, job_title: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>City</Label>
                <Input value={form.city || ''} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Website</Label>
              <Input
                value={form.website || ''}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Company LinkedIn</Label>
                <Input
                  value={form.linkedin_company || ''}
                  onChange={(e) => setForm({ ...form, linkedin_company: e.target.value })}
                  placeholder="https://linkedin.com/company/…"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Contact LinkedIn</Label>
                <Input
                  value={form.linkedin_person || ''}
                  onChange={(e) => setForm({ ...form, linkedin_person: e.target.value })}
                  placeholder="https://linkedin.com/in/…"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Source</Label>
                <Select
                  value={form.source || 'other'}
                  onValueChange={(v) => setForm({ ...form, source: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCE_OPTIONS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.replace('_', ' ')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Status</Label>
                <Select
                  value={form.status || 'new'}
                  onValueChange={(v) => setForm({ ...form, status: v as LeadStatus })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Assign to</Label>
              <Select
                value={form.assigned_to || 'none'}
                onValueChange={(v) => setForm({ ...form, assigned_to: v === 'none' ? null : v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.full_name || u.email || u.id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Reassignment notifies the new assignee and is saved in assignment history.
              </p>
            </div>
            <div className="grid gap-1.5">
              <Label>Notes</Label>
              <Textarea
                rows={3}
                value={form.notes || ''}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            {editing?.id ? (
              <div className="border-t pt-3">
                <ActivityTimeline entityType="lead" entityId={editing.id} compact />
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => saveMut.mutate()} disabled={!form.lead_name.trim() || saveMut.isPending}>
              {editing ? 'Save changes' : 'Create lead'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
