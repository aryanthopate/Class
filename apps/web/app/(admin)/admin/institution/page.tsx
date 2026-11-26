"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function AdminInstitutionPage() {
  const { toast } = useToast();
  const [institutionId, setInstitutionId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [address, setAddress] = useState("");
  const [retentionDays, setRetentionDays] = useState("365");
  const [consentNotice, setConsentNotice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    async function load() {
      const { data } = await supabase
        .from("institutions")
        .select("id, name, code, address, retention_days, consent_notice")
        .limit(1)
        .maybeSingle();
      if (data) {
        setInstitutionId(data.id);
        setName(data.name);
        setCode(data.code);
        setAddress(data.address ?? "");
        setRetentionDays(String(data.retention_days ?? 365));
        setConsentNotice(data.consent_notice ?? "");
      }
    }
    void load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!institutionId) return;
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("institutions")
      .update({
        name: name.trim(),
        address: address.trim() || null,
        retention_days: Number(retentionDays) || 365,
        consent_notice: consentNotice.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", institutionId);

    setSaving(false);
    if (error) {
      toast({ title: "Save failed", description: error.message, tone: "error" });
      return;
    }
    toast({ title: "Institution settings saved", tone: "success" });
  };

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Institution Profile & Settings"
        description="Configure institution metadata, recording consent notice, and R2 retention policy."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Institution" }]}
      />

      <form onSubmit={handleSave} className="space-y-4 rounded-lg border border-border bg-card p-6 text-xs">
        <div>
          <label className="mb-1.5 block font-medium">Institution Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-medium">Institution Code</label>
            <input value={code} disabled className="h-9 w-full rounded-md border border-input bg-muted px-3 font-mono text-sm" />
          </div>
          <div>
            <label className="mb-1.5 block font-medium">Recording Retention (days)</label>
            <input type="number" value={retentionDays} onChange={(e) => setRetentionDays(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block font-medium">Address</label>
          <input value={address} onChange={(e) => setAddress(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" />
        </div>
        <div>
          <label className="mb-1.5 block font-medium">Recording Consent Notice</label>
          <textarea rows={3} value={consentNotice} onChange={(e) => setConsentNotice(e.target.value)} className="w-full rounded-md border border-input bg-background p-3 text-sm" />
        </div>
        <Button type="submit" size="sm" disabled={saving || !institutionId}>
          <Save className="size-4" />
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </form>
    </div>
  );
}
