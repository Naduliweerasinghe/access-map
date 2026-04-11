import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";

import {
  Search,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Plus,
  LogIn,
  BadgeCheck,
  ShieldCheck,
  Award,
  Star,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@components/ui/card";
import { Input } from "@components/ui/input";
import { Button } from "@components/ui/button";
import { useAuth } from "@context/authContext";
import { fetchLocations } from "@services/locationService";
import { getLocationByOsmId } from "@services/locationService";
import {
  searchOSM,
  getAccessibilityProfile,
  createAccessibilityProfile,
  verifyAccessibilityProfile,
  getAccessibilityVerificationStatus,
} from "@services/accessibilityService";

const defaultCenter = [6.9271, 79.8612];

function getPlacePosition(place) {
  const coords = place?.coordinates?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;

  const [lng, lat] = coords;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  return [lat, lng];
}

function getRating(place) {
  return place?.ratings?.overall?.average ?? 0;
}

function formatCategory(category) {
  if (!category) return "Unknown";
  return category.charAt(0).toUpperCase() + category.slice(1).toLowerCase();
}

function mapToProfileCategory(result) {
  const source = `${result?.category || ""} ${result?.type || ""}`.toLowerCase();

  if (source.includes("hospital") || source.includes("clinic") || source.includes("doctor")) return "hospital";
  if (source.includes("university") || source.includes("college")) return "university";
  if (source.includes("school")) return "school";
  if (source.includes("restaurant") || source.includes("food_court")) return "restaurant";
  if (source.includes("cafe") || source.includes("coffee")) return "cafe";
  if (source.includes("bank") || source.includes("atm")) return "bank";
  if (source.includes("hotel") || source.includes("hostel")) return "hotel";
  if (source.includes("office") || source.includes("company")) return "office";
  if (source.includes("library")) return "library";
  if (source.includes("museum")) return "museum";
  if (source.includes("theatre") || source.includes("theater") || source.includes("cinema")) return "theater";
  if (source.includes("park") || source.includes("garden")) return "park";
  if (source.includes("station") || source.includes("bus") || source.includes("rail")) return "transit_station";
  if (source.includes("mall") || source.includes("supermarket") || source.includes("shop")) return "shopping_mall";
  if (source.includes("government") || source.includes("municipal") || source.includes("ministry")) return "government_office";
  if (source.includes("stadium") || source.includes("sports") || source.includes("gym")) return "sports_facility";

  return "other";
}

function OSMSearchSection({ onSelect }) {
  const [osmSearch, setOsmSearch] = useState("");
  const [osmResults, setOsmResults] = useState([]);
  const [osmLoading, setOsmLoading] = useState(false);
  const [osmError, setOsmError] = useState("");
  const [selectedOsmId, setSelectedOsmId] = useState(null);

  const debouncedSearch = useMemo(() => {
    let timeoutId;
    return (query) => {
      clearTimeout(timeoutId);
      if (query.trim().length < 3) {
        setOsmResults([]);
        setSelectedOsmId(null);
        return;
      }

      setOsmLoading(true);
      setOsmError("");

      timeoutId = setTimeout(async () => {
        try {
          const response = await searchOSM(query);
          setOsmResults(response.data?.data?.results || []);
          if (response.data?.data?.results?.length > 0 && !selectedOsmId) {
            setSelectedOsmId(response.data.data.results[0].osmId);
          }
        } catch (err) {
          setOsmError(err.response?.data?.message || "Failed to search OSM");
          setOsmResults([]);
        } finally {
          setOsmLoading(false);
        }
      }, 300);
    };
  }, [selectedOsmId]);

  const handleSearch = (e) => {
    const value = e.target.value;
    setOsmSearch(value);
    debouncedSearch(value);
  };

  const handleSelectOSM = (result) => {
    setSelectedOsmId(result.osmId);
    onSelect(result);
  };

  return (
    <Card className="border-border/70 bg-card/90 shadow-lg backdrop-blur">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Search className="h-4 w-4 text-primary" />
          Find a place on OpenStreetMap
        </CardTitle>
        <CardDescription>
          Search for locations, then open details and contribute accessibility verification.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative">
          <Input
            value={osmSearch}
            onChange={handleSearch}
            placeholder="Try 'cafe', 'hospital', 'university'..."
            className="h-11 rounded-xl bg-background px-4 text-base pr-10"
          />
          {osmLoading ? (
            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          ) : null}
        </div>

        {osmError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>{osmError}</span>
          </div>
        ) : null}

        {osmResults.length > 0 ? (
          <div className="max-h-48 overflow-auto space-y-2 rounded-lg border border-border/70 bg-background p-3">
            {osmResults.map((result) => (
              <button
                key={`${result.osmType}-${result.osmId}`}
                onClick={() => handleSelectOSM(result)}
                className={`w-full rounded-lg border p-3 text-left transition-all text-sm ${
                  selectedOsmId === result.osmId
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40 hover:bg-muted/40"
                }`}
              >
                <div className="font-semibold text-foreground">{result.name}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {result.address?.city ? `${result.address.city}, ` : ""}
                  {result.category}
                </div>
              </button>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function OSMResultDetail({ result, onClose }) {
  const { isAuthenticated, user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [verificationStatus, setVerificationStatus] = useState(null);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const [verifySuccessMessage, setVerifySuccessMessage] = useState("");
  const [showPointsAnimation, setShowPointsAnimation] = useState(false);
  const [alreadyVerifiedByMe, setAlreadyVerifiedByMe] = useState(false);

  const currentUserId = user?.id || user?._id || null;

  const loadVerificationStatus = async (profileId) => {
    if (!profileId) return;
    setVerificationLoading(true);
    try {
      const statusRes = await getAccessibilityVerificationStatus(profileId);
      setVerificationStatus(statusRes.data?.data || null);
    } catch {
      setVerificationStatus(null);
    } finally {
      setVerificationLoading(false);
    }
  };

  useEffect(() => {
    const fetchDetails = async () => {
      setLoading(true);
      setError("");
      try {
        if (result.accessibilityProfileId) {
          const profileRes = await getAccessibilityProfile(result.accessibilityProfileId);
          const profileData = profileRes.data?.data;
          setProfile(profileData);
          await loadVerificationStatus(profileData?._id);
        }

        if (result.osmId) {
          try {
            const locationRes = await getLocationByOsmId(result.osmId);
            setLocation(locationRes.data?.data);
          } catch {
            setLocation(null);
          }
        }
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load details");
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [result]);

  useEffect(() => {
    if (!profile || !currentUserId) {
      setAlreadyVerifiedByMe(false);
      return;
    }

    const verifiedList = profile?.verification?.verifiedBy || [];
    const hasVerified = verifiedList.some((entry) => {
      const verifierId =
        typeof entry?.userId === "object"
          ? entry?.userId?._id || entry?.userId?.id
          : entry?.userId;
      return verifierId && String(verifierId) === String(currentUserId);
    });

    setAlreadyVerifiedByMe(hasVerified);
  }, [profile, currentUserId]);

  const handleCreate = async () => {
    if (!isAuthenticated) return;

    setIsCreating(true);
    setCreateError("");
    try {
      const payload = {
        locationName: result.name,
        category: mapToProfileCategory(result),
        coordinates: {
          latitude: result.latitude,
          longitude: result.longitude,
        },
        osmId: String(result.osmId),
        osmType: result.osmType,
        address: {
          street: result.address?.street || "",
          city: result.address?.city || "",
          district: result.address?.district || "",
          province: result.address?.province || "",
          country: result.address?.country || "Sri Lanka",
        },
      };

      const response = await createAccessibilityProfile(payload);
      const createdProfile = response.data?.data;
      setProfile(createdProfile);
      await loadVerificationStatus(createdProfile?._id);
    } catch (err) {
      setCreateError(err.response?.data?.message || "Failed to create profile. Please try again.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleVerifyPlace = async () => {
    if (!isAuthenticated || !profile?._id) return;
    setVerifying(true);
    setVerifyError("");
    setVerifySuccessMessage("");

    try {
      const verifyRes = await verifyAccessibilityProfile(profile._id);
      const verifyData = verifyRes.data?.data || {};

      setVerificationStatus((prev) => ({
        ...(prev || {}),
        verificationLevel: verifyData.verificationLevel,
        communityVerificationCount: verifyData.communityVerificationCount,
        remainingForCommunityVerification: Math.max(0, 5 - (verifyData.communityVerificationCount || 0)),
      }));

      setVerifySuccessMessage(verifyRes.data?.message || "Verification recorded.");
      setAlreadyVerifiedByMe(true);
      setShowPointsAnimation(true);
      setTimeout(() => setShowPointsAnimation(false), 1200);
    } catch (verifyErr) {
      setVerifyError(verifyErr.response?.data?.message || "Unable to verify this place right now.");
    } finally {
      setVerifying(false);
    }
  };

  const verificationLevel = verificationStatus?.verificationLevel;
  const isVerified = verificationLevel === "community_verified" || verificationLevel === "official_verified";

  if (loading) {
    return (
      <Card className="border-border/70 bg-card/90 shadow-lg">
        <CardHeader>
          <div className="h-6 w-40 bg-muted animate-pulse rounded" />
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="h-4 w-full bg-muted animate-pulse rounded" />
            <div className="h-4 w-3/4 bg-muted animate-pulse rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/70 bg-card/90 shadow-lg">
      <CardHeader className="pb-3 flex items-start justify-between">
        <div>
          <CardTitle className="text-lg">{result.name}</CardTitle>
          <CardDescription className="mt-1">
            {result.category ? formatCategory(result.category) : "Unknown"} • {result.address?.city || "Unknown location"}
          </CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} className="text-muted-foreground hover:text-foreground">
          ✕
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {profile ? (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-green-900">Accessibility Profile Exists</h3>
                {verificationLoading ? (
                  <p className="text-xs text-green-800 mt-2">Checking verification status...</p>
                ) : isVerified ? (
                  <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                    <BadgeCheck className="h-4 w-4" />
                    Community Verified
                  </div>
                ) : (
                  <div className="mt-2 space-y-2">
                    <p className="text-xs text-green-800">
                      {verificationStatus?.communityVerificationCount || 0}/5 community verifications
                    </p>
                    {isAuthenticated ? (
                      <div className="relative inline-flex">
                        <Button
                          size="sm"
                          onClick={handleVerifyPlace}
                          disabled={verifying || alreadyVerifiedByMe || isVerified}
                          className="h-8 rounded-full bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          {verifying ? (
                            <>
                              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                              Verifying...
                            </>
                          ) : alreadyVerifiedByMe ? (
                            <>
                              <BadgeCheck className="mr-1.5 h-3.5 w-3.5" />
                              Already verified by you
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                              Verify this place
                            </>
                          )}
                        </Button>

                        {showPointsAnimation ? (
                          <span className="pointer-events-none absolute -right-2 -top-6 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-700 animate-bounce">
                            <Award className="h-3.5 w-3.5" />
                            +20 Points
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-full border-emerald-400 px-3 text-xs text-emerald-800 hover:bg-emerald-100"
                        onClick={() => (window.location.href = "/login")}
                      >
                        Log in to verify
                      </Button>
                    )}
                    {verifyError ? <p className="text-xs text-red-600">{verifyError}</p> : null}
                    {verifySuccessMessage ? <p className="text-xs text-emerald-700">{verifySuccessMessage}</p> : null}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {createError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <span>{createError}</span>
              </div>
            ) : null}

            {isAuthenticated ? (
              <Button onClick={handleCreate} disabled={isCreating} className="w-full bg-primary hover:bg-primary/90">
                {isCreating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating Profile...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Accessibility Profile
                  </>
                )}
              </Button>
            ) : (
              <Button
                variant="outline"
                className="w-full border-blue-300 text-blue-700 hover:bg-blue-100"
                onClick={() => (window.location.href = "/login")}
              >
                <LogIn className="h-4 w-4 mr-2" />
                Sign In to Continue
              </Button>
            )}
          </div>
        )}

        {location ? (
          <div className="rounded-lg border border-border/70 bg-muted/40 p-3">
            <h4 className="text-sm font-semibold text-foreground">Location Reviews</h4>
            <p className="text-xs text-muted-foreground mt-1">
              {location.totalReviews || 0} review{(location.totalReviews || 0) !== 1 ? "s" : ""}
            </p>
            {location.ratings?.overall?.average ? (
              <div className="flex items-center gap-1 mt-2">
                <Star className="h-3.5 w-3.5 text-yellow-500 fill-yellow-500" />
                <span className="text-sm font-semibold">{location.ratings.overall.average.toFixed(1)}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export default function Places() {
  const [places, setPlaces] = useState([]);
  const [selectedOsmResult, setSelectedOsmResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadPlaces = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetchLocations({ all: true });
        setPlaces(response.data?.data || []);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load places");
      } finally {
        setLoading(false);
      }
    };

    loadPlaces();
  }, []);

  const mapPlaces = useMemo(() => places.filter((place) => getPlacePosition(place)), [places]);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(0,0,0,0.06),_transparent_36%),linear-gradient(180deg,_rgba(255,255,255,0.96),_rgba(246,247,248,1))] text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <OSMSearchSection onSelect={setSelectedOsmResult} />

        {selectedOsmResult ? (
          <OSMResultDetail result={selectedOsmResult} onClose={() => setSelectedOsmResult(null)} />
        ) : null}

        {loading ? (
          <div className="h-[70vh] w-full animate-pulse rounded-3xl bg-muted" />
        ) : (
          <div className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm">
            <div className="h-[70vh] w-full">
              <MapContainer center={defaultCenter} zoom={11} scrollWheelZoom className="h-full w-full">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {mapPlaces.map((place) => {
                  const position = getPlacePosition(place);
                  const rating = getRating(place);

                  return (
                    <CircleMarker
                      key={place._id}
                      center={position}
                      radius={8}
                      pathOptions={{
                        color: "#2563eb",
                        fillColor: "#3b82f6",
                        fillOpacity: 0.85,
                        weight: 2,
                      }}
                    >
                      <Popup>
                        <div className="min-w-56 space-y-1">
                          <h3 className="font-semibold">{place.locationName}</h3>
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">
                            {formatCategory(place.category)}
                          </p>
                          <p className="text-sm text-muted-foreground">{place.address}</p>
                          <p className="text-xs text-muted-foreground">
                            Rating: {rating ? rating.toFixed(1) : "No rating yet"}
                          </p>
                        </div>
                      </Popup>
                    </CircleMarker>
                  );
                })}
              </MapContainer>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
