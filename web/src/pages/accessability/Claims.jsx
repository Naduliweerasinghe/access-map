import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock3,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  ArrowRight,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@components/ui/card";
import { Button } from "@components/ui/button";
import { Input } from "@components/ui/input";
import {
  claimBusiness,
  getAccessibilityProfile,
  getMyBusinesses,
} from "@services/accessibilityService";

const DOCUMENT_TYPES = [
  { value: "business_license", label: "Business license" },
  { value: "government_id", label: "Government ID" },
  { value: "utility_bill", label: "Utility bill" },
  { value: "tax_document", label: "Tax document" },
];

const ROLE_OPTIONS = [
  { value: "owner", label: "Owner" },
  { value: "manager", label: "Manager" },
  { value: "staff", label: "Staff" },
];

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

function statusTone(status) {
  if (status === "approved") return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (status === "rejected") return "bg-rose-100 text-rose-800 border-rose-200";
  return "bg-amber-100 text-amber-800 border-amber-200";
}

function ClaimStatusBadge({ status }) {
  const label = status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Pending";
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusTone(status)}`}>
      {label}
    </span>
  );
}

function ClaimForm({ profile, profileId, onCreated }) {
  const [role, setRole] = useState("owner");
  const [documents, setDocuments] = useState([{ type: "business_license", url: "" }]);
  const [position, setPosition] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  const addDocument = () => {
    setDocuments((current) => [...current, { type: "government_id", url: "" }]);
  };

  const updateDocument = (index, key, value) => {
    setDocuments((current) =>
      current.map((document, documentIndex) =>
        documentIndex === index ? { ...document, [key]: value } : document
      )
    );
  };

  const removeDocument = (index) => {
    setDocuments((current) => current.filter((_, documentIndex) => documentIndex !== index));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess(null);

    try {
      const payload = {
        role,
        documents: documents
          .filter((document) => document.url.trim())
          .map((document) => ({
            type: document.type,
            url: document.url.trim(),
          })),
        additionalInfo: {
          position: position.trim(),
          phone: phone.trim(),
          email: email.trim(),
        },
      };

      const response = await claimBusiness(profileId, payload);
      const data = response.data || {};
      setSuccess({
        claimId: data.claimId,
        message: data.message || "Claim submitted successfully.",
        estimatedReviewTime: data.estimatedReviewTime || "24 hours",
      });
      onCreated?.();
    } catch (err) {
      const existingClaim = err.response?.data?.data?.existingClaim;
      if (existingClaim) {
        setError(`You already have a pending claim for this location. Submitted on ${formatDate(existingClaim.createdAt)}.`);
      } else {
        setError(err.response?.data?.message || "Unable to submit claim right now.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!profileId) {
    return (
      <Card className="border-border/70 bg-card/90 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Building2 className="h-4 w-4 text-primary" />
            Start a business claim
          </CardTitle>
          <CardDescription>
            Open a place in the map first, then claim it from the place details.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Claim submissions are linked to a place profile. Use the map to open a location and then tap the claim action.
          </p>
          <Link to="/places">
            <Button className="gap-2">
              Browse places
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/70 bg-card/90 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ShieldCheck className="h-4 w-4 text-primary" />
          Claim this business
        </CardTitle>
        <CardDescription>
          Submit supporting details. Clear documents help admins review faster.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {profile ? (
          <div className="rounded-xl border border-border/70 bg-muted/30 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-foreground">{profile.locationName}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {profile.category} • {profile.address?.city || profile.address?.district || "Unknown area"}
                </p>
              </div>
              <ClaimStatusBadge status={profile.isClaimed ? "approved" : "pending"} />
            </div>
            {profile.isClaimed ? (
              <p className="mt-3 text-sm text-rose-700">
                This location is already claimed. You can still view your current claim history below.
              </p>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Your claim will be queued for review once submitted.
              </p>
            )}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {success ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 space-y-1">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4" />
              {success.message}
            </div>
            <p className="text-xs text-emerald-700">
              Claim ID: {success.claimId} • Estimated review: {success.estimatedReviewTime}
            </p>
          </div>
        ) : null}

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Role</label>
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Position</label>
              <Input value={position} onChange={(event) => setPosition(event.target.value)} placeholder="Position in company" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Phone</label>
              <Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Contact phone" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Email</label>
            <Input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Contact email" />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-foreground">Supporting documents</h4>
                <p className="text-xs text-muted-foreground">Add links to documents that prove the relationship to this business.</p>
              </div>
              <Button type="button" variant="outline" size="sm" className="gap-2" onClick={addDocument}>
                <Plus className="h-4 w-4" />
                Add document
              </Button>
            </div>

            {documents.map((document, index) => (
              <div key={`${document.type}-${index}`} className="grid gap-3 rounded-xl border border-border/70 bg-muted/20 p-3 sm:grid-cols-[180px_1fr_auto]">
                <select
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={document.type}
                  onChange={(event) => updateDocument(index, "type", event.target.value)}
                >
                  {DOCUMENT_TYPES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <Input
                  value={document.url}
                  onChange={(event) => updateDocument(index, "url", event.target.value)}
                  placeholder="Document URL"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => removeDocument(index)}
                  disabled={documents.length === 1}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 p-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <Sparkles className="h-4 w-4 text-primary" />
              What happens next
            </div>
            <ul className="mt-2 space-y-1 text-sm">
              <li>• Your claim enters the admin queue.</li>
              <li>• Reviewers check the documents and business details.</li>
              <li>• You can track status from this page after submission.</li>
            </ul>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button type="submit" disabled={submitting || profile?.isClaimed} className="gap-2">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {submitting ? "Submitting..." : "Submit claim"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ClaimHistory({ businesses, loading, error }) {
  return (
    <Card className="border-border/70 bg-card/90 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Clock3 className="h-4 w-4 text-primary" />
          My claims
        </CardTitle>
        <CardDescription>
          Keep track of submitted claims and reviewer feedback.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        ) : businesses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 p-5 text-sm text-muted-foreground">
            No claimed businesses yet.
          </div>
        ) : (
          businesses.map((business) => (
            <div key={business._id} className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-foreground">
                      {business.locationName || "Unknown business"}
                    </h3>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {business.category || "Unknown category"}
                  </p>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  Updated {formatDate(business.updatedAt || business.createdAt)}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-background p-3 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Location</p>
                  <p className="mt-1 text-muted-foreground">{business.address?.city || business.address?.district || "No address"}</p>
                </div>
                <div className="rounded-lg bg-background p-3 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Claim status</p>
                  <p className="mt-1 text-muted-foreground">Open the business dashboard to manage claimed locations.</p>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                <BadgeCheck className="h-4 w-4" />
                Claimed business loaded from your account.
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export default function Claims() {
  const [searchParams] = useSearchParams();
  const profileId = searchParams.get("profileId");

  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(Boolean(profileId));
  const [profileError, setProfileError] = useState("");
  const [businesses, setBusinesses] = useState([]);
  const [businessesLoading, setBusinessesLoading] = useState(true);
  const [businessesError, setBusinessesError] = useState("");

  const loadBusinesses = async () => {
    setBusinessesLoading(true);
    setBusinessesError("");
    try {
      const response = await getMyBusinesses();
      setBusinesses(response.data?.data || []);
    } catch (err) {
      setBusinessesError(err.response?.data?.message || "Unable to load your claimed businesses.");
    } finally {
      setBusinessesLoading(false);
    }
  };

  useEffect(() => {
    loadBusinesses();
  }, []);

  useEffect(() => {
    const loadProfile = async () => {
      if (!profileId) {
        setProfile(null);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);
      setProfileError("");
      try {
        const response = await getAccessibilityProfile(profileId);
        setProfile(response.data?.data || null);
      } catch (err) {
        setProfileError(err.response?.data?.message || "Unable to load business details.");
      } finally {
        setProfileLoading(false);
      }
    };

    loadProfile();
  }, [profileId]);

  const subtitle = useMemo(() => {
    if (!profileId) return "Track your claims and start a new one from a place profile.";
    if (profileLoading) return "Loading place details...";
    if (profile?.isClaimed) return "This location is already claimed, but you can still view your previous claims.";
    return "Fill in the form below to start your business claim.";
  }, [profileId, profileLoading, profile]);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(0,0,0,0.06),_transparent_36%),linear-gradient(180deg,_rgba(255,255,255,0.96),_rgba(246,247,248,1))] text-foreground">
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <Card className="border-border/70 bg-card/90 shadow-sm">
          <CardHeader>
            <CardTitle className="text-2xl">Business claims</CardTitle>
            <CardDescription>{subtitle}</CardDescription>
          </CardHeader>
        </Card>

        {!profileId ? (
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <ClaimHistory businesses={businesses} loading={businessesLoading} error={businessesError} />
            <Card className="border-border/70 bg-card/90 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg">How claims work</CardTitle>
                <CardDescription>
                  Start from the map, then submit your claim with documents and contact details.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-muted-foreground">
                <div className="rounded-xl border border-border/70 bg-muted/20 p-4">
                  <p className="font-semibold text-foreground">1. Find the place</p>
                  <p className="mt-1">Open a location in the map and use the claim button from the place details.</p>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/20 p-4">
                  <p className="font-semibold text-foreground">2. Add proof</p>
                  <p className="mt-1">Provide a clear role, at least one supporting document link, and contact info.
                  </p>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/20 p-4">
                  <p className="font-semibold text-foreground">3. Track status</p>
                  <p className="mt-1">Reviewers can approve, reject, or request clarification. You’ll see updates here.</p>
                </div>
                <Link to="/places">
                  <Button className="gap-2">
                    Browse places
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-6">
              {profileLoading ? (
                <Card className="border-border/70 bg-card/90 shadow-sm">
                  <CardContent className="p-6">
                    <div className="h-36 animate-pulse rounded-xl bg-muted" />
                  </CardContent>
                </Card>
              ) : profileError ? (
                <Card className="border-border/70 bg-card/90 shadow-sm">
                  <CardContent className="p-6">
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                      <span>{profileError}</span>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <ClaimForm
                  profile={profile}
                  profileId={profileId}
                  onCreated={loadBusinesses}
                />
              )}
            </div>
            <ClaimHistory businesses={businesses} loading={businessesLoading} error={businessesError} />
          </div>
        )}
      </section>
    </main>
  );
}