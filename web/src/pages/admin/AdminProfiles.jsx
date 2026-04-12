import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Clock3,
  Filter,
  Loader2,
  MapPinned,
  Search,
  Star,
  Users,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@components/ui/card";
import { Button } from "@components/ui/button";
import { Input } from "@components/ui/input";
import { getAdminProfiles } from "@services/accessibilityService";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

function getReviewCount(profile) {
  return profile?.reviewData?.totalReviews ?? profile?.totalReviews ?? 0;
}

function getCommunityRating(profile) {
  return profile?.communityRatings?.overall?.average ?? profile?.scores?.overallAccessibility ?? 0;
}

function DetailRow({ label, value }) {
  return (
    <div className="rounded-xl border border-border/70 bg-muted/20 p-3 text-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-foreground">{value || "—"}</p>
    </div>
  );
}

function ReviewThread({ profile }) {
  const reviews = profile?.reviewData?.userReviews || [];

  if (!profile?.reviewData) {
    return (
      <Card className="border-border/70 bg-card/90 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Review thread</CardTitle>
          <CardDescription>No review container exists for this profile yet.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="border-border/70 bg-card/90 shadow-sm">
      <CardHeader>
        <CardTitle className="text-base">Review thread</CardTitle>
        <CardDescription>
          {reviews.length} review{reviews.length === 1 ? "" : "s"} linked to this accessibility profile.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {reviews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 p-4 text-sm text-muted-foreground">
            No individual reviews have been submitted yet.
          </div>
        ) : (
          reviews.map((review) => (
            <div key={review._id} className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-foreground">{review.review?.title || "Untitled review"}</p>
                  <p className="text-xs text-muted-foreground">
                    By {review.userId?.firstName || "Unknown"} {review.userId?.lastName || ""} • {formatDate(review.createdAt)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                  <Star className="h-3.5 w-3.5" />
                  {review.overallRating}/5
                </span>
              </div>
              {review.review?.text ? <p className="text-sm text-muted-foreground">{review.review.text}</p> : null}
              <div className="grid gap-2 sm:grid-cols-2">
                <DetailRow label="Wheelchair" value={review.categoryRatings?.wheelchair ? `${review.categoryRatings.wheelchair}/5` : "—"} />
                <DetailRow label="Visual" value={review.categoryRatings?.visual ? `${review.categoryRatings.visual}/5` : "—"} />
                <DetailRow label="Hearing" value={review.categoryRatings?.hearing ? `${review.categoryRatings.hearing}/5` : "—"} />
                <DetailRow label="Cognitive" value={review.categoryRatings?.cognitive ? `${review.categoryRatings.cognitive}/5` : "—"} />
              </div>
              <p className="text-xs text-muted-foreground">Helpful votes: {review.helpfulVotes || 0}</p>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export default function AdminProfiles() {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProfileId, setSelectedProfileId] = useState(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(10);

  const loadProfiles = async (pageNumber = page) => {
    setLoading(true);
    setError("");
    try {
      const response = await getAdminProfiles({ page: pageNumber });
      const payload = response.data || {};
      const profilesData = payload.data || [];

      setProfiles(profilesData);
      setTotal(payload.total || 0);
      setLimit(payload.limit || 10);
      setPage(payload.page || pageNumber);
      if (!selectedProfileId && profilesData.length > 0) {
        setSelectedProfileId(profilesData[0]._id);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load accessibility profiles.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredProfiles = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return profiles;
    return profiles.filter((profile) => {
      const haystack = [
        profile.locationName,
        profile.category,
        profile.address?.street,
        profile.address?.city,
        profile.address?.district,
        profile.addedBy?.firstName,
        profile.addedBy?.lastName,
        profile.addedBy?.email,
        profile.claimedBy?.firstName,
        profile.claimedBy?.lastName,
        profile.claimedBy?.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [profiles, searchTerm]);

  const selectedProfile = filteredProfiles.find((profile) => profile._id === selectedProfileId) || filteredProfiles[0] || null;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(0,0,0,0.06),_transparent_36%),linear-gradient(180deg,_rgba(255,255,255,0.96),_rgba(246,247,248,1))] text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <Card className="border-border/70 bg-card/90 shadow-sm">
          <CardHeader>
            <CardTitle className="text-2xl">Accessibility profiles</CardTitle>
            <CardDescription>
              Review every created profile, its claim state, verification status, and linked community reviews.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="border-border/70 bg-card/90 shadow-sm">
          <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="h-4 w-4 text-primary" />
              {total} total profile{total === 1 ? "" : "s"}
            </div>
            <div className="flex w-full flex-col gap-2 sm:flex-row lg:max-w-2xl">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search location, category, creator, claimant"
                  className="pl-9"
                />
              </div>
              <Button type="button" variant="outline" className="gap-2" onClick={() => loadProfiles(1)}>
                <Filter className="h-4 w-4" />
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

        <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
          <Card className="border-border/70 bg-card/90 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Profile list</CardTitle>
              <CardDescription>Pick a profile to inspect the full details and review trail.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
              {loading ? (
                <div className="h-48 animate-pulse rounded-2xl bg-muted" />
              ) : filteredProfiles.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
                  No profiles match the current filter.
                </div>
              ) : (
                filteredProfiles.map((profile) => {
                  const isSelected = profile._id === selectedProfile?._id;
                  return (
                    <button
                      key={profile._id}
                      type="button"
                      onClick={() => setSelectedProfileId(profile._id)}
                      className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                        isSelected ? "border-primary bg-primary/5" : "border-border/70 bg-muted/10 hover:bg-muted/30"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-foreground">{profile.locationName}</h3>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {profile.category} • {profile.address?.city || profile.address?.district || "Unknown area"}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          <Clock3 className="h-3.5 w-3.5" />
                          {getReviewCount(profile)} reviews
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="rounded-full bg-muted px-2.5 py-1">{profile.isClaimed ? "Claimed" : "Unclaimed"}</span>
                        <span className="rounded-full bg-muted px-2.5 py-1">{profile.verification?.level || "unverified"}</span>
                        <span className="rounded-full bg-muted px-2.5 py-1">Score {getCommunityRating(profile).toFixed(1)}</span>
                      </div>
                    </button>
                  );
                })
              )}

              <div className="flex items-center justify-between gap-2 pt-2">
                <Button type="button" variant="outline" disabled={page <= 1 || loading} onClick={() => loadProfiles(page - 1)}>
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {page} of {totalPages}
                </span>
                <Button type="button" variant="outline" disabled={page >= totalPages || loading} onClick={() => loadProfiles(page + 1)}>
                  Next
                </Button>
              </div>
            </CardContent>
          </Card>

          {selectedProfile ? (
            <div className="space-y-6">
              <Card className="border-border/70 bg-card/90 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg">Profile details</CardTitle>
                  <CardDescription>
                    {selectedProfile.locationName} • Added {formatDate(selectedProfile.createdAt)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <DetailRow label="Category" value={selectedProfile.category} />
                    <DetailRow label="Address" value={selectedProfile.address?.street || selectedProfile.address?.city || selectedProfile.address?.district} />
                    <DetailRow label="Created by" value={`${selectedProfile.addedBy?.firstName || "Unknown"} ${selectedProfile.addedBy?.lastName || ""}`.trim()} />
                    <DetailRow label="Claimed by" value={selectedProfile.claimedBy ? `${selectedProfile.claimedBy?.firstName || "Unknown"} ${selectedProfile.claimedBy?.lastName || ""}`.trim() : "Not claimed"} />
                    <DetailRow label="Verification" value={selectedProfile.verification?.level || "unverified"} />
                    <DetailRow label="Review score" value={`${getCommunityRating(selectedProfile).toFixed(1)} / 10`} />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <DetailRow label="Total reviews" value={String(getReviewCount(selectedProfile))} />
                    <DetailRow label="Last updated" value={formatDate(selectedProfile.lastUpdated || selectedProfile.updatedAt)} />
                    <DetailRow label="Claim state" value={selectedProfile.isClaimed ? "Claimed" : "Open"} />
                  </div>
                  {selectedProfile.contact ? (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <DetailRow label="Phone" value={selectedProfile.contact.phone} />
                      <DetailRow label="Email" value={selectedProfile.contact.email} />
                      <DetailRow label="Website" value={selectedProfile.contact.website} />
                    </div>
                  ) : null}
                  <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 p-4 text-sm text-muted-foreground">
                    <p className="font-semibold text-foreground">Quick accessibility snapshot</p>
                    <p className="mt-1">
                      Entrances: {selectedProfile.entrances?.length || 0} • Elevators: {selectedProfile.elevators?.length || 0} •
                      Restrooms: {selectedProfile.restrooms?.length || 0} • Ramps: {selectedProfile.ramps?.length || 0}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <ReviewThread profile={selectedProfile} />

              <Card className="border-border/70 bg-card/90 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base">Claim & verification history</CardTitle>
                  <CardDescription>Ownership and verification flags shown for admin review.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <DetailRow label="Claimed" value={selectedProfile.isClaimed ? "Yes" : "No"} />
                  <DetailRow label="Claimed by" value={selectedProfile.claimedBy ? `${selectedProfile.claimedBy?.firstName || "Unknown"} ${selectedProfile.claimedBy?.lastName || ""}`.trim() : "—"} />
                  <DetailRow label="Community verifications" value={String(selectedProfile.verification?.communityVerificationCount || 0)} />
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card className="border-border/70 bg-card/90 shadow-sm">
              <CardContent className="p-8 text-sm text-muted-foreground">
                Select a profile to inspect its details and reviews.
              </CardContent>
            </Card>
          )}
        </div>
      </section>
    </main>
  );
}
