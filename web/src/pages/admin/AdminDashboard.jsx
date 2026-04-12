import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowRight, Clock3, Loader2, ShieldCheck, Store, Building2, MapPinned, BadgeCheck } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@components/ui/card";
import { Button } from "@components/ui/button";
import { useAuth } from "@context/authContext";
import { getAdminProfiles, getPendingClaims } from "@services/accessibilityService";

export default function AdminDashboard() {
  const { user } = useAuth();
  const [pendingClaims, setPendingClaims] = useState(0);
  const [totalProfiles, setTotalProfiles] = useState(0);
  const [recentProfiles, setRecentProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadPendingClaims = async () => {
      setLoading(true);
      setError("");
      try {
        const [claimsResponse, profilesResponse] = await Promise.all([
          getPendingClaims(),
          getAdminProfiles({ page: 1 }),
        ]);

        setPendingClaims((claimsResponse.data?.data || []).length);

        const profilePayload = profilesResponse.data || {};
        setTotalProfiles(profilePayload.total || 0);
        setRecentProfiles(profilePayload.data || []);
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load admin metrics.");
      } finally {
        setLoading(false);
      }
    };

    loadPendingClaims();
  }, []);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(0,0,0,0.06),_transparent_36%),linear-gradient(180deg,_rgba(255,255,255,0.96),_rgba(246,247,248,1))] text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <Card className="border-border/70 bg-card/90 shadow-sm">
          <CardHeader>
            <CardTitle className="text-2xl">Admin dashboard</CardTitle>
            <CardDescription>
              Welcome {user?.firstName || "Admin"}. Monitor verification activity and jump into moderation flows.
            </CardDescription>
          </CardHeader>
        </Card>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <Card className="border-border/70 bg-card/90 shadow-sm">
            <CardHeader>
              <CardDescription className="text-xs uppercase tracking-wide">Pending moderation</CardDescription>
              <CardTitle className="text-3xl">
                {loading ? <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" /> : pendingClaims}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">Business ownership claims waiting for review and approval.</p>
              <Link to="/admin/claims">
                <Button className="gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  Open claim queue
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/admin/profiles" className="inline-flex">
                <Button variant="outline" className="gap-2">
                  <Building2 className="h-4 w-4" />
                  Review profiles
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card/90 shadow-sm">
            <CardHeader>
              <CardDescription className="text-xs uppercase tracking-wide">Accessibility profiles</CardDescription>
              <CardTitle className="text-3xl">
                {loading ? <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" /> : totalProfiles}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">All accessibility profiles created by the community and admins.</p>
              <Link to="/admin/profiles">
                <Button className="gap-2">
                  <MapPinned className="h-4 w-4" />
                  Open profile review
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card/90 shadow-sm">
            <CardHeader>
              <CardDescription className="text-xs uppercase tracking-wide">Workflow</CardDescription>
              <CardTitle className="text-xl">Admin tools quick start</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-primary" />
                Review claims from oldest to newest.
              </div>
              <div className="flex items-center gap-2">
                <Store className="h-4 w-4 text-primary" />
                Verify documents before approval decisions.
              </div>
              <Link to="/places" className="inline-flex">
                <Button variant="outline" className="gap-2">
                  Go to user-facing map
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>

        <Card className="border-border/70 bg-card/90 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">Recent accessibility profiles</CardTitle>
            <CardDescription>
              Latest profiles added to the platform, with review and verification context.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-32 animate-pulse rounded-2xl bg-muted" />
            ) : recentProfiles.length === 0 ? (
              <p className="text-sm text-muted-foreground">No accessibility profiles found.</p>
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {recentProfiles.map((profile) => (
                  <Link key={profile._id} to="/admin/profiles" className="rounded-2xl border border-border/70 bg-muted/20 p-4 transition hover:bg-muted/40">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-foreground">{profile.locationName}</p>
                        <p className="text-sm text-muted-foreground">{profile.category} • {profile.address?.city || profile.address?.district || "Unknown area"}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        {profile.isClaimed ? "Claimed" : "Open"}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span className="rounded-full bg-muted px-2.5 py-1">Reviews {profile.totalReviews || 0}</span>
                      <span className="rounded-full bg-muted px-2.5 py-1">{profile.verification?.level || "unverified"}</span>
                      <span className="rounded-full bg-muted px-2.5 py-1">Updated {profile.updatedAt ? new Date(profile.updatedAt).toLocaleDateString() : "—"}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
