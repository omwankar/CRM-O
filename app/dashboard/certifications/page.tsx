'use client';

import { useEffect, useState } from 'react';
import { getCertifications, deleteCertification } from '@/lib/api/certifications';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import Link from 'next/link';
import { Plus, Search, Edit2, Trash2, Award, Download } from 'lucide-react';
import { openFilePreview } from '@/components/files/FilePreview';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent
} from '@/components/ui/empty';
import { formatUkDate } from '@/lib/date';

interface Certification {
  id: string;
  certification_name: string;
  issuing_authority: string;
  issue_date: string;
  expiry_date: string;
  status: 'active' | 'expired' | 'pending';
  certificate_file?: string;
  document_url?: string;
  certificate_number?: string;
}

export default function CertificationsPage() {
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [filteredCertifications, setFilteredCertifications] = useState<Certification[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const { canWrite } = useCurrentUser();
  const isAdmin = canWrite;

  useEffect(() => {
    fetchCertifications();
  }, []);

  useEffect(() => {
    const filtered = certifications.filter(
      (cert) =>
        cert.certification_name?.toLowerCase().includes(search.toLowerCase()) ||
        cert.issuing_authority?.toLowerCase().includes(search.toLowerCase())
    );

    setFilteredCertifications(filtered);
  }, [search, certifications]);

  const fetchCertifications = async () => {
    try {
      setLoading(true);
      const result = await getCertifications({ limit: 100 });
      setCertifications(result.data || []);
    } catch (error) {
      console.error('Failed to fetch certifications:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to load certifications');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    if (!confirm('Are you sure you want to delete this certification?')) return;
    try {
      await deleteCertification(id);
      setCertifications((prev) => prev.filter((c) => c.id !== id));
      toast.success('Certification deleted');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete certification');
    }
  };

  const getStatusBadge = (status: string) => {
    const colors = {
      active: 'bg-green-100 text-green-800',
      expired: 'bg-red-100 text-red-800',
      pending: 'bg-yellow-100 text-yellow-800',
    };

    return colors[status as keyof typeof colors] || colors.pending;
  };

  return (
    <div className="page-shell">

      {/* Header */}
      <div className="page-header">
        <div>
          <div className="text-[13px] text-ink-muted">Compliance</div>
          <h1 className="page-title">Certifications</h1>
          <p className="page-subtitle">
            {isAdmin
              ? 'Manage your certifications and licenses'
              : 'View certifications'}
          </p>
        </div>

        {/* ✅ Only Admin */}
        {isAdmin && (
          <Link href="/dashboard/certifications/new">
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              New Certification
            </Button>
          </Link>
        )}
      </div>

      {/* Search */}
      <Card className="surface-card p-4">
        <div className="flex gap-2 items-center">
          <Search className="w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search by name or issuer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-0 bg-transparent"
          />
        </div>
      </Card>

      {/* Loading */}
      {loading ? (
        <div className="grid gap-4">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="surface-card p-6 animate-pulse">
              <div className="h-4 bg-muted rounded w-1/2 mb-4"></div>
              <div className="h-4 bg-muted rounded w-1/3"></div>
            </Card>
          ))}
        </div>

      ) : filteredCertifications.length === 0 ? (

        /* Empty */
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Award />
            </EmptyMedia>

            <EmptyTitle>No certifications yet</EmptyTitle>

            <EmptyDescription>
              {isAdmin
                ? 'Create your first certification to get started'
                : 'No certification data available'}
            </EmptyDescription>
          </EmptyHeader>

          {/* ✅ Only Admin */}
          {isAdmin && (
            <EmptyContent>
              <Link href="/dashboard/certifications/new">
                <Button>Add Certification</Button>
              </Link>
            </EmptyContent>
          )}
        </Empty>

      ) : (

        /* List */
        <div className="grid gap-4">
          {filteredCertifications.map((cert) => (
            <Card key={cert.id} className="surface-card p-6">

              <div className="flex items-start justify-between">

                <div className="flex-1">

                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-semibold text-foreground">
                      {cert.certification_name}
                    </h3>

                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusBadge(cert.status)}`}
                    >
                      {cert.status}
                    </span>
                  </div>

                  <p className="text-sm text-muted-foreground mb-3">
                    Issuer: {cert.issuing_authority}
                  </p>

                  <div className="flex gap-6 text-sm">
                    <span className="text-muted-foreground">
                      Issued: {formatUkDate(cert.issue_date)}
                    </span>

                    <span className="text-muted-foreground">
                      Expires: {formatUkDate(cert.expiry_date)}
                    </span>
                  </div>

                </div>

                {/* Actions */}
                <div className="flex gap-2">

                  {/* ✅ Download (Everyone) */}
                  {(cert.certificate_file || cert.document_url) && (
                    <a
                      href={cert.certificate_file || cert.document_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        e.preventDefault();
                        openFilePreview({ url: cert.certificate_file || cert.document_url || '' });
                      }}
                    >
                      <Button variant="ghost" size="sm">
                        <Download className="w-4 h-4 text-blue-500" />
                      </Button>
                    </a>
                  )}

                  {/* ✅ Admin Only */}
                  {isAdmin && (
                    <>
                      <Link href={`/dashboard/certifications/${cert.id}`}>
                        <Button variant="ghost" size="sm">
                          <Edit2 className="w-4 h-4" />
                        </Button>
                      </Link>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(cert.id)}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </>
                  )}

                </div>

              </div>

            </Card>
          ))}
        </div>
      )}
    </div>
  );
}