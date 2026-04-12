import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BadgeCheck,
  Clock3,
  FileText,
  Loader2,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import { useAuth } from "@context/authContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@components/ui/card";
import { Button } from "@components/ui/button";
import { Input } from "@components/ui/input";
import { getPendingClaims, reviewClaim } from "@services/accessibilityService";

const REJECTION_REASONS = [
  { value: "insufficient_docs", label: "Insufficient documents" },
  { value: "not_representative", label: "Not authorized representative" },
  { value: "fraud_flag", label: "Fraud or mismatch flag" },
  { value: "other", label: "Other" },
];

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

function ReviewBadge({ status }) {
  if (status === "approved") {
    return <span className="rounded-full px-3 py-1 text-xs font-semibold bg-emerald-100 text-emerald-800">Approved</span>;
  }

  if (status === "rejected") {
    return <span className="rounded-full px-3 py-1 text-xs font-semibold bg-rose-100 text-rose-800">Rejected</span>;
  }

  return <span className="rounded-full px-3 py-1 text-xs font-semibold bg-amber-100 text-amber-800">Pending</span>;
}

function ClaimDetailModal({ claim, onClose, onSaved }) {
  const [status, setStatus] = useState("approved");
  const [reason, setReason] = useState("insufficient_docs");
  const [reviewNotes, setReviewNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!claim) return;
    setStatus("approved");
    setReason("insufficient_docs");
    setReviewNotes("");
    setError("");
  }, [claim]);

  if (!claim) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    const notes = status === "rejected"
      ? `${REJECTION_REASONS.find((item) => item.value === reason)?.label || "Rejected"}${reviewNotes ? `: ${reviewNotes}` : ""}`
      : reviewNotes.trim();

    const payload = {
      status,
      ...(notes ? { reviewNotes: notes } : {}),
    };

    try {
      await reviewClaim(claim._id, payload);
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save review decision.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-5xl items-start justify-center min-h-full">
        <div className="w-full max-h-[calc(100vh-2rem)] overflow-hidden rounded-2xl bg-background shadow-xl sm:max-h-[calc(100vh-3rem)]">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h3 className="text-lg font-semibold">Review claim</h3>
            <p className="text-sm text-muted-foreground">
              {claim.profileId?.locationName || "Unknown location"} • {claim.role}
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon-sm" onClick={onClose}>
            <XCircle className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="grid max-h-[calc(100vh-7rem)] gap-5 overflow-y-auto p-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-4">
            <Card className="border-border/70 bg-card/90 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Claim details</CardTitle>
                <CardDescription>
                  Submitted {formatDate(claim.createdAt)} • Claimer: {claim.claimedBy?.firstName || "Unknown"} {claim.claimedBy?.lastName || ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Email</p>
                    <p className="mt-1">{claim.claimedBy?.email || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Role</p>
                    <p className="mt-1">{claim.role}</p>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Additional info</p>
                  <p className="mt-1 text-muted-foreground">
                    {claim.additionalInfo?.position || "No position"} • {claim.additionalInfo?.phone || "No phone"} • {claim.additionalInfo?.email || "No email"}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/70 bg-card/90 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Documents</CardTitle>
                <CardDescription>Check each supporting file or link before deciding.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {(claim.documents || []).length > 0 ? (
                  claim.documents.map((document, index) => (
                    <div key={`${document.type}-${index}`} className="rounded-xl border border-border/70 bg-muted/20 p-3 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-foreground">{document.type}</span>
                        <a className="text-primary hover:underline" href={document.url} target="_blank" rel="noreferrer">
                          Open document
                        </a>
                      </div>
                      <p className="mt-1 break-all text-muted-foreground">{document.url}</p>
                    </div>
                  ))
                ) : (
                  <div className="rounded-xl border border-dashed border-border/70 p-4 text-sm text-muted-foreground">
                    No documents attached.
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/70 bg-card/90 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">AI analysis</CardTitle>
                <CardDescription>Use this as a guide, then make the final review decision.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-lg bg-muted/30 px-3 py-2">
                  <span>Recommendation</span>
                  <span className="font-semibold">{claim.aiAnalysis?.recommendedAction || "review"}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-muted/30 px-3 py-2">
                  <span>Human review</span>
                  <span className="font-semibold">{claim.aiAnalysis?.humanReviewRequired ? "Required" : "Not required"}</span>
                </div>
                {claim.aiAnalysis?.confidence !== undefined ? (
                  <div className="flex items-center justify-between rounded-lg bg-muted/30 px-3 py-2">
                    <span>Confidence</span>
                    <span className="font-semibold">{claim.aiAnalysis.confidence}%</span>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="border-border/70 bg-card/90 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Decision</CardTitle>
                <CardDescription>Approve or reject without leaving the queue context.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {error ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                ) : null}

                <div className="grid gap-2">
                  <button
                    type="button"
                    onClick={() => setStatus("approved")}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left ${status === "approved" ? "border-emerald-300 bg-emerald-50" : "border-border/70 bg-background"}`}
                  >
                    <span className="flex items-center gap-2 font-semibold text-foreground">
                      <BadgeCheck className="h-4 w-4 text-emerald-600" />
                      Approve claim
                    </span>
                    <span className="text-xs text-muted-foreground">Business will be marked claimed</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus("rejected")}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left ${status === "rejected" ? "border-rose-300 bg-rose-50" : "border-border/70 bg-background"}`}
                  >
                    <span className="flex items-center gap-2 font-semibold text-foreground">
                      <AlertCircle className="h-4 w-4 text-rose-600" />
                      Reject claim
                    </span>
                    <span className="text-xs text-muted-foreground">Add clear rejection guidance</span>
                  </button>
                </div>

                {status === "rejected" ? (
                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Rejection reason</label>
                    <select
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                    >
                      {REJECTION_REASONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Review notes</label>
                  <textarea
                    value={reviewNotes}
                    onChange={(event) => setReviewNotes(event.target.value)}
                    placeholder={status === "approved" ? "Optional notes for the claimant" : "Explain what is missing or incorrect"}
                    className="min-h-32 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={onClose}>
                    Cancel
                  </Button>
                  <Button type="submit" className="gap-2" disabled={saving}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                    {saving ? "Saving..." : "Save decision"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}

export default function AdminClaims() {
  const { user } = useAuth();
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClaim, setSelectedClaim] = useState(null);

  const loadClaims = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getPendingClaims();
      setClaims(response.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load pending claims.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClaims();
  }, []);

  const filteredClaims = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return claims;
    return claims.filter((claim) => {
      const haystack = [
        claim.profileId?.locationName,
        claim.profileId?.category,
        claim.claimedBy?.firstName,
        claim.claimedBy?.lastName,
        claim.claimedBy?.email,
        claim.role,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [claims, searchTerm]);

  if (user?.role !== "admin") {
    return (
      <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(0,0,0,0.06),_transparent_36%),linear-gradient(180deg,_rgba(255,255,255,0.96),_rgba(246,247,248,1))] text-foreground">
        <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <Card className="border-border/70 bg-card/90 shadow-sm">
            <CardHeader>
              <CardTitle className="text-2xl">Admin claims</CardTitle>
              <CardDescription>You do not have access to this page.</CardDescription>
            </CardHeader>
          </Card>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(0,0,0,0.06),_transparent_36%),linear-gradient(180deg,_rgba(255,255,255,0.96),_rgba(246,247,248,1))] text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <Card className="border-border/70 bg-card/90 shadow-sm">
          <CardHeader>
            <CardTitle className="text-2xl">Claim review queue</CardTitle>
            <CardDescription>
              Review business ownership claims quickly, with documents and analysis side by side.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="border-border/70 bg-card/90 shadow-sm">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock3 className="h-4 w-4 text-primary" />
              {filteredClaims.length} pending claim{filteredClaims.length === 1 ? "" : "s"}
            </div>
            <div className="flex w-full gap-2 sm:max-w-md">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search business, claimer, role"
                  className="pl-9"
                />
              </div>
              <Button type="button" variant="outline" onClick={loadClaims}>
                Refresh
              </Button>
            </div>
          </CardContent>
        </Card>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {loading ? (
          <div className="h-48 animate-pulse rounded-2xl bg-muted" />
        ) : filteredClaims.length === 0 ? (
          <Card className="border-border/70 bg-card/90 shadow-sm">
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              No pending claims match the current filter.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {filteredClaims.map((claim) => (
              <Card key={claim._id} className="border-border/70 bg-card/90 shadow-sm">
                <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold text-foreground">{claim.profileId?.locationName || "Unknown location"}</h3>
                      <ReviewBadge status={claim.status} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {claim.profileId?.category || "Unknown category"} • {claim.role} • Submitted {formatDate(claim.createdAt)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Claimer: {claim.claimedBy?.firstName || "Unknown"} {claim.claimedBy?.lastName || ""} • {claim.claimedBy?.email || "No email"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(claim.documents || []).map((document, index) => (
                        <span key={`${document.type}-${index}`} className="inline-flex rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground">
                          <FileText className="mr-1 h-3.5 w-3.5" />
                          {document.type}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button type="button" className="gap-2" onClick={() => setSelectedClaim(claim)}>
                      <ShieldCheck className="h-4 w-4" />
                      Review
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {selectedClaim ? (
          <ClaimDetailModal
            claim={selectedClaim}
            onClose={() => setSelectedClaim(null)}
            onSaved={loadClaims}
          />
        ) : null}
      </section>
    </main>
  );
}