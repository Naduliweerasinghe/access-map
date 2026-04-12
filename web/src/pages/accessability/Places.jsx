import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { toast } from "react-hot-toast";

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
  MapPin,
  Camera,
  X,
  ChevronLeft,
  ChevronRight,
  Compass,
  Upload,
  MessageSquare,
  Sparkles,
  LocateFixed,
  ChevronDown,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@components/ui/card";
import { Input } from "@components/ui/input";
import { Button } from "@components/ui/button";
import { useAuth } from "@context/authContext";
import { fetchLocations, getNearbyLocations, uploadLocationPhoto, getLocationById } from "@services/locationService";
import { getReviewsByLocation } from "@services/reviewService";
import {
  searchOSM,
  getAccessibilityProfile,
  createAccessibilityProfile,
  verifyAccessibilityProfile,
  getAccessibilityVerificationStatus,
} from "@services/accessibilityService";
import { ReviewList } from "@components/discovery/ReviewList";
import { ReviewForm } from "@components/discovery/ReviewForm";

const defaultCenter = [6.9271, 79.8612];
const NOISE_LEVELS = ["quiet", "moderate", "loud"];

/* ── helpers ──────────────────────────────────────────────────────────── */

function getResultPosition(result) {
  if (!Number.isFinite(result?.latitude) || !Number.isFinite(result?.longitude)) return null;
  return [result.latitude, result.longitude];
}

function getResultMatchScore(result, query) {
  const normalizedQuery = query.trim().toLowerCase();
  const name = (result?.name || "").toLowerCase();
  const category = (result?.category || "").toLowerCase();
  if (!normalizedQuery) return 0;
  if (name === normalizedQuery) return 120;
  if (name.startsWith(normalizedQuery)) return 90;
  if (name.includes(normalizedQuery)) return 65;
  if (category.includes(normalizedQuery)) return 40;
  return 0;
}

function sortSearchResults(results, query) {
  return [...results].sort((a, b) => {
    const aScore = getResultMatchScore(a, query);
    const bScore = getResultMatchScore(b, query);
    if (bScore !== aScore) return bScore - aScore;
    if (Boolean(b.hasAccessibilityProfile) !== Boolean(a.hasAccessibilityProfile)) return b.hasAccessibilityProfile ? 1 : -1;
    return (a.name || "").localeCompare(b.name || "");
  });
}

function getPlacePosition(place) {
  const coords = place?.coordinates?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const [lng, lat] = coords;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
}

function getRating(place) { return place?.ratings?.overall?.average ?? 0; }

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

function buildInitialCreateDraft(result) {
  return {
    locationName: result?.name || "", category: mapToProfileCategory(result),
    coordinates: { latitude: Number.isFinite(result?.latitude) ? result.latitude : defaultCenter[0], longitude: Number.isFinite(result?.longitude) ? result.longitude : defaultCenter[1] },
    osmId: result?.osmId ? String(result.osmId) : "", osmType: result?.osmType || "",
    address: { street: result?.address?.street || "", city: result?.address?.city || "", district: result?.address?.district || "", province: result?.address?.province || "", country: result?.address?.country || "Sri Lanka" },
    contact: { phone: "", email: "", website: "" },
    entrances: [{ name: "Main Entrance", entranceType: "main", hasRamp: false, hasAutomaticDoors: false, hasStairs: false, stairCount: "", doorWidth: "", isLevelEntry: false, notes: "" }],
    parking: { hasAccessibleSpots: false, numberOfSpots: "", location: "" },
    restrooms: [{ floor: "", location: "", isAccessible: false, hasGrabBars: false }],
    interior: { hasWideCorridors: false, corridorWidth: "", flooring: "" },
    services: { hasStaffAssistance: false, hasWheelchairAvailable: false, assistanceDescription: "" },
    sensoryFeatures: { noiseLevel: "moderate", hasQuietSpaces: false, isSensoryFriendly: false, description: "" },
  };
}

function toNumber(value) {
  if (value === "" || value === null || value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function normalizeCreatePayload(draft) {
  const trimmedContact = { phone: draft.contact.phone.trim(), email: draft.contact.email.trim(), website: draft.contact.website.trim() };
  const entrances = draft.entrances.map((e) => ({ name: e.name.trim(), entranceType: e.entranceType || undefined, hasRamp: Boolean(e.hasRamp), hasAutomaticDoors: Boolean(e.hasAutomaticDoors), hasStairs: Boolean(e.hasStairs), stairCount: toNumber(e.stairCount), doorWidth: toNumber(e.doorWidth), isLevelEntry: Boolean(e.isLevelEntry), notes: e.notes.trim() || undefined })).filter((e) => e.name);
  const restrooms = draft.restrooms.map((e) => ({ floor: toNumber(e.floor), location: e.location.trim() || undefined, isAccessible: Boolean(e.isAccessible), hasGrabBars: Boolean(e.hasGrabBars) })).filter((e) => e.location || e.floor !== undefined || e.isAccessible || e.hasGrabBars);
  const payload = { locationName: draft.locationName.trim(), category: draft.category, coordinates: { latitude: Number(draft.coordinates.latitude), longitude: Number(draft.coordinates.longitude) }, address: { street: draft.address.street.trim(), city: draft.address.city.trim(), district: draft.address.district.trim(), province: draft.address.province.trim(), country: draft.address.country.trim() || "Sri Lanka" }, osmId: draft.osmId || undefined, osmType: draft.osmType || undefined, contact: {} };
  if (trimmedContact.phone) payload.contact.phone = trimmedContact.phone;
  if (trimmedContact.email) payload.contact.email = trimmedContact.email;
  if (trimmedContact.website) payload.contact.website = trimmedContact.website;
  if (!Object.keys(payload.contact).length) delete payload.contact;
  if (entrances.length) payload.entrances = entrances;
  if (draft.parking.hasAccessibleSpots || draft.parking.numberOfSpots || draft.parking.location.trim()) payload.parking = { hasAccessibleSpots: Boolean(draft.parking.hasAccessibleSpots), numberOfSpots: toNumber(draft.parking.numberOfSpots), location: draft.parking.location.trim() || undefined };
  if (restrooms.length) payload.restrooms = restrooms;
  if (draft.interior.hasWideCorridors || draft.interior.corridorWidth || draft.interior.flooring) payload.interior = { hasWideCorridors: Boolean(draft.interior.hasWideCorridors), corridorWidth: toNumber(draft.interior.corridorWidth), flooring: draft.interior.flooring || undefined };
  if (draft.services.hasStaffAssistance || draft.services.hasWheelchairAvailable || draft.services.assistanceDescription.trim()) payload.services = { hasStaffAssistance: Boolean(draft.services.hasStaffAssistance), hasWheelchairAvailable: Boolean(draft.services.hasWheelchairAvailable), assistanceDescription: draft.services.assistanceDescription.trim() || undefined };
  if (draft.sensoryFeatures.noiseLevel || draft.sensoryFeatures.hasQuietSpaces || draft.sensoryFeatures.isSensoryFriendly || draft.sensoryFeatures.description.trim()) payload.sensoryFeatures = { noiseLevel: draft.sensoryFeatures.noiseLevel || undefined, hasQuietSpaces: Boolean(draft.sensoryFeatures.hasQuietSpaces), isSensoryFriendly: Boolean(draft.sensoryFeatures.isSensoryFriendly), description: draft.sensoryFeatures.description.trim() || undefined };
  return payload;
}

/* ─────────────────────────────────────────────────────────────────────── */
/*  CreateProfileForm                                                      */
/* ─────────────────────────────────────────────────────────────────────── */

function CreateProfileForm({ draft, onChange, onSubmit, onCancel, isSubmitting }) {
  const onRootChange = (key, value) => onChange((prev) => ({ ...prev, [key]: value }));
  const onAddressChange = (key, value) => onChange((prev) => ({ ...prev, address: { ...prev.address, [key]: value } }));
  const onContactChange = (key, value) => onChange((prev) => ({ ...prev, contact: { ...prev.contact, [key]: value } }));
  const onParkingChange = (key, value) => onChange((prev) => ({ ...prev, parking: { ...prev.parking, [key]: value } }));
  const onInteriorChange = (key, value) => onChange((prev) => ({ ...prev, interior: { ...prev.interior, [key]: value } }));
  const onServicesChange = (key, value) => onChange((prev) => ({ ...prev, services: { ...prev.services, [key]: value } }));
  const onSensoryChange = (key, value) => onChange((prev) => ({ ...prev, sensoryFeatures: { ...prev.sensoryFeatures, [key]: value } }));
  const onEntranceChange = (key, value) => onChange((prev) => ({ ...prev, entrances: [{ ...prev.entrances[0], [key]: value }] }));
  const onRestroomChange = (key, value) => onChange((prev) => ({ ...prev, restrooms: [{ ...prev.restrooms[0], [key]: value }] }));

  return (
    <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-5">
      <div>
        <h4 className="text-sm font-semibold text-foreground">Accessibility Profile Details</h4>
        <p className="text-xs text-muted-foreground mt-1">Fill what you know now. You can update more details later.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input value={draft.locationName} onChange={(e) => onRootChange("locationName", e.target.value)} placeholder="Location name" />
        <Input value={formatCategory(draft.category)} disabled className="bg-background/70" />
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contact</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input value={draft.contact.phone} onChange={(e) => onContactChange("phone", e.target.value)} placeholder="Phone" />
          <Input value={draft.contact.email} onChange={(e) => onContactChange("email", e.target.value)} placeholder="Email" />
          <Input value={draft.contact.website} onChange={(e) => onContactChange("website", e.target.value)} placeholder="Website" />
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Address</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input value={draft.address.street} onChange={(e) => onAddressChange("street", e.target.value)} placeholder="Street" />
          <Input value={draft.address.city} onChange={(e) => onAddressChange("city", e.target.value)} placeholder="City" />
          <Input value={draft.address.district} onChange={(e) => onAddressChange("district", e.target.value)} placeholder="District" />
          <Input value={draft.address.province} onChange={(e) => onAddressChange("province", e.target.value)} placeholder="Province" />
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Entrance</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input value={draft.entrances[0].name} onChange={(e) => onEntranceChange("name", e.target.value)} placeholder="Entrance name" />
          <Input value={draft.entrances[0].doorWidth} onChange={(e) => onEntranceChange("doorWidth", e.target.value)} placeholder="Door width (cm)" type="number" min="0" />
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-foreground">
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.entrances[0].hasRamp} onChange={(e) => onEntranceChange("hasRamp", e.target.checked)} /> Has ramp</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.entrances[0].hasAutomaticDoors} onChange={(e) => onEntranceChange("hasAutomaticDoors", e.target.checked)} /> Automatic doors</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.entrances[0].isLevelEntry} onChange={(e) => onEntranceChange("isLevelEntry", e.target.checked)} /> Level entry</label>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Parking</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input value={draft.parking.numberOfSpots} onChange={(e) => onParkingChange("numberOfSpots", e.target.value)} placeholder="Accessible spots" type="number" min="0" />
          <Input value={draft.parking.location} onChange={(e) => onParkingChange("location", e.target.value)} placeholder="Parking location" />
        </div>
        <label className="flex items-center gap-2 text-sm text-foreground"><input type="checkbox" checked={draft.parking.hasAccessibleSpots} onChange={(e) => onParkingChange("hasAccessibleSpots", e.target.checked)} /> Has accessible parking spots</label>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Restroom</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input value={draft.restrooms[0].location} onChange={(e) => onRestroomChange("location", e.target.value)} placeholder="Restroom location" />
          <Input value={draft.restrooms[0].floor} onChange={(e) => onRestroomChange("floor", e.target.value)} placeholder="Floor" type="number" />
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-foreground">
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.restrooms[0].isAccessible} onChange={(e) => onRestroomChange("isAccessible", e.target.checked)} /> Accessible restroom</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.restrooms[0].hasGrabBars} onChange={(e) => onRestroomChange("hasGrabBars", e.target.checked)} /> Has grab bars</label>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Interior & Services</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input value={draft.interior.corridorWidth} onChange={(e) => onInteriorChange("corridorWidth", e.target.value)} placeholder="Corridor width (cm)" type="number" min="0" />
          <Input value={draft.interior.flooring} onChange={(e) => onInteriorChange("flooring", e.target.value)} placeholder="Flooring type" />
        </div>
        <label className="flex items-center gap-2 text-sm text-foreground"><input type="checkbox" checked={draft.interior.hasWideCorridors} onChange={(e) => onInteriorChange("hasWideCorridors", e.target.checked)} /> Wide corridors</label>
        <div className="flex flex-wrap gap-4 text-sm text-foreground">
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.services.hasStaffAssistance} onChange={(e) => onServicesChange("hasStaffAssistance", e.target.checked)} /> Staff assistance available</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.services.hasWheelchairAvailable} onChange={(e) => onServicesChange("hasWheelchairAvailable", e.target.checked)} /> Wheelchair available</label>
        </div>
        <textarea value={draft.services.assistanceDescription} onChange={(e) => onServicesChange("assistanceDescription", e.target.value)} placeholder="Assistance details" className="w-full min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sensory</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <select value={draft.sensoryFeatures.noiseLevel} onChange={(e) => onSensoryChange("noiseLevel", e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
            {NOISE_LEVELS.map((level) => (<option key={level} value={level}>{formatCategory(level)}</option>))}
          </select>
          <textarea value={draft.sensoryFeatures.description} onChange={(e) => onSensoryChange("description", e.target.value)} placeholder="Sensory notes" className="w-full min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm" />
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-foreground">
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.sensoryFeatures.hasQuietSpaces} onChange={(e) => onSensoryChange("hasQuietSpaces", e.target.checked)} /> Quiet spaces available</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.sensoryFeatures.isSensoryFriendly} onChange={(e) => onSensoryChange("isSensoryFriendly", e.target.checked)} /> Sensory-friendly environment</label>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="button" onClick={onSubmit} disabled={isSubmitting} className="bg-primary hover:bg-primary/90">
          {isSubmitting ? (<><Loader2 className="h-4 w-4 mr-2 animate-spin" />Creating Profile...</>) : (<><Plus className="h-4 w-4 mr-2" />Submit Accessibility Profile</>)}
        </Button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────── */
/*  PhotoGallery                                                           */
/* ─────────────────────────────────────────────────────────────────────── */

function PhotoGallery({ photos, locationIdForUpload, isAuthenticated, onPhotoUploaded }) {
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const baseUrl = (import.meta.env.VITE_API_URL || "http://localhost:5002/api/v1").replace(/\/api\/v1$/, "");

  const getPhotoUrl = (photo) => {
    if (typeof photo === "string") return photo.startsWith("http") ? photo : `${baseUrl}${photo}`;
    if (photo?.url) return photo.url.startsWith("http") ? photo.url : `${baseUrl}${photo.url}`;
    if (photo?.fileId) return `${baseUrl}/api/v1/locations/photos/${photo.fileId}`;
    return null;
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Photo must be less than 5MB"); return; }
    if (!locationIdForUpload) { toast.error("No location linked for photo upload"); return; }
    setUploading(true);
    try {
      await uploadLocationPhoto(locationIdForUpload, file);
      toast.success("Photo uploaded successfully!");
      if (onPhotoUploaded) onPhotoUploaded();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Photo upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const validPhotos = (photos || []).map(getPhotoUrl).filter(Boolean);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Camera className="h-4 w-4 text-primary" />
          Photos ({validPhotos.length})
        </h4>
        {isAuthenticated && locationIdForUpload ? (
          <div>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/gif" className="hidden" onChange={handleUpload} />
            <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="h-8 rounded-full text-xs gap-1.5">
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {uploading ? "Uploading..." : "Add Photo"}
            </Button>
          </div>
        ) : null}
      </div>

      {validPhotos.length > 0 ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {validPhotos.map((url, idx) => (
            <div key={idx} onClick={() => setLightboxIdx(idx)} className="aspect-square rounded-xl border border-border/60 bg-muted overflow-hidden cursor-pointer hover:ring-2 hover:ring-primary/40 transition-all group">
              <img src={url} alt={`Photo ${idx + 1}`} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" onError={(e) => { e.target.src = "https://via.placeholder.com/200?text=Photo"; }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-6 rounded-xl border border-dashed border-border/60 bg-muted/20">
          <Camera className="h-6 w-6 text-muted-foreground/30 mb-1.5" />
          <p className="text-xs text-muted-foreground">No photos yet</p>
          {isAuthenticated && locationIdForUpload && (
            <Button size="sm" variant="ghost" onClick={() => fileInputRef.current?.click()} className="mt-1.5 text-xs text-primary h-7">Be the first to add a photo</Button>
          )}
        </div>
      )}

      {lightboxIdx !== null && validPhotos[lightboxIdx] && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setLightboxIdx(null)}>
          <button onClick={(e) => { e.stopPropagation(); setLightboxIdx(null); }} className="absolute top-4 right-4 text-white/80 hover:text-white z-10"><X className="h-6 w-6" /></button>
          {lightboxIdx > 0 && <button onClick={(e) => { e.stopPropagation(); setLightboxIdx((i) => i - 1); }} className="absolute left-4 text-white/80 hover:text-white z-10"><ChevronLeft className="h-8 w-8" /></button>}
          {lightboxIdx < validPhotos.length - 1 && <button onClick={(e) => { e.stopPropagation(); setLightboxIdx((i) => i + 1); }} className="absolute right-4 text-white/80 hover:text-white z-10"><ChevronRight className="h-8 w-8" /></button>}
          <img src={validPhotos[lightboxIdx]} alt="Full size" className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
          <p className="absolute bottom-4 text-white/60 text-xs">{lightboxIdx + 1} / {validPhotos.length}</p>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────── */
/*  InlineReviewsSection — NO loading flash on re-fetch (fix #3)          */
/* ─────────────────────────────────────────────────────────────────────── */

function InlineReviewsSection({ profile, locationId, isAuthenticated }) {
  const [reviews, setReviews] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const hasFetchedRef = useRef(false);

  const loadReviews = useCallback(async (silent = false) => {
    if (!locationId) return;
    if (!silent) setInitialLoading(true);
    try {
      const res = await getReviewsByLocation(locationId);
      setReviews(res.data?.data?.userReviews || res.data?.data || []);
    } catch {
      setReviews([]);
    } finally {
      setInitialLoading(false);
    }
  }, [locationId]);

  useEffect(() => {
    hasFetchedRef.current = false;
    loadReviews(false);
  }, [loadReviews]);

  // Silent refresh handler for helpful/edit/delete — no loading flash
  const silentRefresh = useCallback(() => loadReviews(true), [loadReviews]);

  const avgRating = useMemo(() => {
    if (!reviews.length) return 0;
    const sum = reviews.reduce((acc, r) => acc + (r.overallRating || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-primary" />
            Reviews ({reviews.length})
          </h4>
          {reviews.length > 0 && (
            <div className="flex items-center gap-1 bg-yellow-50 px-2.5 py-1 rounded-full border border-yellow-100">
              <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
              <span className="text-xs font-bold text-yellow-700">{avgRating}</span>
            </div>
          )}
        </div>
        {isAuthenticated && profile && !showReviewForm && (
          <Button size="sm" onClick={() => setShowReviewForm(true)} className="h-8 rounded-full text-xs gap-1.5 bg-primary hover:bg-primary/90">
            <Sparkles className="h-3.5 w-3.5" />
            Write a Review
          </Button>
        )}
      </div>

      {showReviewForm && profile && (
        <ReviewForm location={profile} onClose={() => setShowReviewForm(false)} onSuccess={() => { setShowReviewForm(false); silentRefresh(); }} />
      )}

      <ReviewList reviews={reviews} loading={initialLoading} onChanged={silentRefresh} />

      {!isAuthenticated && reviews.length === 0 && !initialLoading && (
        <div className="text-center py-4">
          <Button variant="outline" size="sm" className="rounded-full text-xs border-blue-300 text-blue-700 hover:bg-blue-50" onClick={() => (window.location.href = "/login")}>
            <LogIn className="h-3.5 w-3.5 mr-1.5" />
            Sign in to write a review
          </Button>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────── */
/*  NearbySection — compact inline (fix #1)                                */
/* ─────────────────────────────────────────────────────────────────────── */

function NearbySection({ onSelectResult }) {
  const [nearby, setNearby] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [radius, setRadius] = useState(5000);
  const [userCoords, setUserCoords] = useState(null);
  const [expanded, setExpanded] = useState(false);

  const searchNearby = async () => {
    setLoading(true);
    setError("");
    setSearched(true);
    setExpanded(true);

    const doSearch = async (lat, lng) => {
      try {
        const res = await getNearbyLocations(lat, lng, radius);
        setNearby(res.data?.data || []);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to find nearby places");
      } finally {
        setLoading(false);
      }
    };

    if (userCoords) { await doSearch(userCoords.lat, userCoords.lng); return; }
    if (!navigator.geolocation) { await doSearch(defaultCenter[0], defaultCenter[1]); return; }

    navigator.geolocation.getCurrentPosition(
      async (pos) => { const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude }; setUserCoords(coords); await doSearch(coords.lat, coords.lng); },
      async () => { setUserCoords({ lat: defaultCenter[0], lng: defaultCenter[1] }); await doSearch(defaultCenter[0], defaultCenter[1]); },
      { timeout: 8000 }
    );
  };

  const formatDistance = (meters) => {
    if (!meters) return "";
    if (meters < 1000) return `${Math.round(meters)}m`;
    return `${(meters / 1000).toFixed(1)}km`;
  };

  return (
    <div className="rounded-xl border border-border/70 bg-card/90 shadow-sm backdrop-blur overflow-hidden">
      {/* Compact header bar — always visible */}
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">Nearby Places</span>
          {searched && nearby.length > 0 && (
            <span className="text-[10px] bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-full">{nearby.length} found</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <select
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="h-8 rounded-lg border border-input bg-background px-2 text-xs font-medium"
          >
            {[1000, 2000, 3000, 5000, 7000, 10000].map((r) => (
              <option key={r} value={r}>{r >= 1000 ? `${r / 1000}km` : `${r}m`}</option>
            ))}
          </select>
          <Button size="sm" onClick={searchNearby} disabled={loading} className="h-8 rounded-lg text-xs gap-1.5 px-3">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />}
            {loading ? "..." : "Find"}
          </Button>
          {searched && (
            <button onClick={() => setExpanded((p) => !p)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-muted transition-colors">
              <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>
      </div>

      {/* Expandable results */}
      {expanded && (
        <div className="border-t border-border/50 px-4 py-3">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-start gap-2 mb-2">
              <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" /><span>{error}</span>
            </div>
          )}

          {searched && !loading && nearby.length === 0 && !error && (
            <div className="text-center py-4 text-muted-foreground">
              <p className="text-xs">No places found within {radius >= 1000 ? `${radius / 1000}km` : `${radius}m`}. Try increasing the radius.</p>
            </div>
          )}

          {nearby.length > 0 && (
            <div className="max-h-52 overflow-auto space-y-1.5">
              {nearby.map((place) => (
                <button
                  key={place._id}
                  onClick={() => onSelectResult({
                    name: place.locationName, osmId: place.osmId, category: place.category,
                    latitude: getPlacePosition(place)?.[0], longitude: getPlacePosition(place)?.[1],
                    address: place.address, hasAccessibilityProfile: true, accessibilityProfileId: place._id,
                  })}
                  className="w-full rounded-lg border border-border/50 p-2.5 text-left transition-all text-sm hover:border-primary/40 hover:bg-muted/40 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground text-xs truncate">{place.locationName}</div>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <MapPin className="h-3 w-3 flex-shrink-0" />
                      <span className="truncate">{formatCategory(place.category)}{place.distance ? ` • ${formatDistance(place.distance)}` : ""}</span>
                    </div>
                  </div>
                  {getRating(place) > 0 && (
                    <div className="flex items-center gap-0.5 bg-yellow-50 px-1.5 py-0.5 rounded-full flex-shrink-0">
                      <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                      <span className="text-[10px] font-semibold text-yellow-700">{getRating(place).toFixed(1)}</span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────── */
/*  OSMSearchSection                                                       */
/* ─────────────────────────────────────────────────────────────────────── */

function OSMSearchSection({ onSelect }) {
  const [osmSearch, setOsmSearch] = useState("");
  const [osmResults, setOsmResults] = useState([]);
  const [osmLoading, setOsmLoading] = useState(false);
  const [osmError, setOsmError] = useState("");
  const [selectedOsmId, setSelectedOsmId] = useState(null);
  const sortedResults = useMemo(() => sortSearchResults(osmResults, osmSearch), [osmResults, osmSearch]);

  const debouncedSearch = useMemo(() => {
    let timeoutId;
    return (query) => {
      clearTimeout(timeoutId);
      if (query.trim().length < 3) { setOsmResults([]); setSelectedOsmId(null); return; }
      setOsmLoading(true); setOsmError("");
      timeoutId = setTimeout(async () => {
        try {
          const response = await searchOSM(query);
          const rawResults = response.data?.data?.results || [];
          const rankedResults = sortSearchResults(rawResults, query);
          setOsmResults(rankedResults);
          if (rankedResults.length > 0 && !selectedOsmId) setSelectedOsmId(rankedResults[0].osmId);
        } catch (err) { setOsmError(err.response?.data?.message || "Failed to search OSM"); setOsmResults([]); }
        finally { setOsmLoading(false); }
      }, 300);
    };
  }, [selectedOsmId]);

  const handleSearch = (e) => { const value = e.target.value; setOsmSearch(value); debouncedSearch(value); };
  const handleSelectOSM = (result) => { setSelectedOsmId(result.osmId); onSelect(result); };

  return (
    <Card className="border-border/70 bg-card/90 shadow-lg backdrop-blur">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Search className="h-4 w-4 text-primary" />
          Find a place on OpenStreetMap
        </CardTitle>
        <CardDescription>Search for locations, then open details and contribute accessibility verification.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative">
          <Input value={osmSearch} onChange={handleSearch} placeholder="Try 'cafe', 'hospital', 'university'..." className="h-11 rounded-xl bg-background px-4 text-base pr-10" />
          {osmLoading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
        </div>
        {osmError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" /><span>{osmError}</span>
          </div>
        )}
        {sortedResults.length > 0 && (
          <div className="max-h-72 overflow-auto space-y-1.5 rounded-lg border border-border/70 bg-background p-2.5">
            {sortedResults.map((result) => (
              <button key={`${result.osmType}-${result.osmId}`} onClick={() => handleSelectOSM(result)}
                className={`w-full rounded-lg border p-2.5 text-left transition-all text-sm ${selectedOsmId === result.osmId ? "border-primary bg-primary/5 shadow-sm" : "border-border/50 hover:border-primary/40 hover:bg-muted/40"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground text-sm">{result.name}</div>
                    <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 flex-shrink-0" />
                      <span className="truncate">{result.address?.city || result.address?.district || "Unknown city"} • {formatCategory(result.category)}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    {result.hasAccessibilityProfile
                      ? <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">Profile exists</span>
                      : <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">New</span>}
                    {result.verificationStatus?.communityVerificationCount > 0 && (
                      <span className="text-[11px] text-muted-foreground">{result.verificationStatus.communityVerificationCount}/5 verified</span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────────────── */
/*  OSMResultDetail — full detail view with photos + reviews (improved UX) */
/* ─────────────────────────────────────────────────────────────────────── */

function OSMResultDetail({ result, onClose, onClaimBusiness }) {
  const { isAuthenticated, user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [locationData, setLocationData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createDraft, setCreateDraft] = useState(buildInitialCreateDraft(result));
  const [verificationStatus, setVerificationStatus] = useState(null);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const [verifySuccessMessage, setVerifySuccessMessage] = useState("");
  const [showPointsAnimation, setShowPointsAnimation] = useState(false);
  const [alreadyVerifiedByMe, setAlreadyVerifiedByMe] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  const currentUserId = user?.id || user?._id || null;

  const loadVerificationStatus = async (profileId) => {
    if (!profileId) return;
    setVerificationLoading(true);
    try { const statusRes = await getAccessibilityVerificationStatus(profileId); setVerificationStatus(statusRes.data?.data || null); }
    catch { setVerificationStatus(null); }
    finally { setVerificationLoading(false); }
  };

  const loadLocationData = useCallback(async () => {
    const idToLookup = profile?.osmId || result?.osmId || profile?._id;
    if (!idToLookup) return;
    try { const res = await getLocationById(idToLookup); setLocationData(res.data?.data || null); }
    catch { setLocationData(null); }
  }, [profile?.osmId, profile?._id, result?.osmId]);

  useEffect(() => {
    const fetchDetails = async () => {
      setLoading(true); setError("");
      try {
        if (result.accessibilityProfileId) {
          const profileRes = await getAccessibilityProfile(result.accessibilityProfileId);
          const profileData = profileRes.data?.data;
          setProfile(profileData);
          await loadVerificationStatus(profileData?._id);
        }
      } catch (err) { setError(err.response?.data?.message || "Failed to load details"); }
      finally { setLoading(false); }
    };
    fetchDetails();
  }, [result]);

  useEffect(() => { if (profile?.osmId || profile?._id || result?.osmId) loadLocationData(); }, [profile?.osmId, profile?._id, result?.osmId, loadLocationData]);
  useEffect(() => { setCreateDraft(buildInitialCreateDraft(result)); setShowCreateForm(false); setActiveTab("overview"); }, [result]);

  useEffect(() => {
    if (!profile || !currentUserId) { setAlreadyVerifiedByMe(false); return; }
    const verifiedList = profile?.verification?.verifiedBy || [];
    const hasVerified = verifiedList.some((entry) => {
      const verifierId = typeof entry?.userId === "object" ? entry?.userId?._id || entry?.userId?.id : entry?.userId;
      return verifierId && String(verifierId) === String(currentUserId);
    });
    setAlreadyVerifiedByMe(hasVerified);
  }, [profile, currentUserId]);

  const handleCreate = async () => { setShowCreateForm(true); setCreateError(""); };

  const handleCreateSubmit = async () => {
    if (!isAuthenticated) return;
    setIsCreating(true); setCreateError("");
    try {
      const payload = normalizeCreatePayload(createDraft);
      const response = await createAccessibilityProfile(payload);
      const createdProfile = response.data?.data;
      setProfile(createdProfile); setShowCreateForm(false);
      await loadVerificationStatus(createdProfile?._id);
    } catch (err) {
      const existingProfile = err.response?.data?.data?.existingProfile;
      setCreateError(existingProfile ? `A profile already exists (${existingProfile.name}).` : (err.response?.data?.message || "Failed to create profile."));
    } finally { setIsCreating(false); }
  };

  const handleVerifyPlace = async () => {
    if (!isAuthenticated || !profile?._id) return;
    setVerifying(true); setVerifyError(""); setVerifySuccessMessage("");
    try {
      const verifyRes = await verifyAccessibilityProfile(profile._id);
      const verifyData = verifyRes.data?.data || {};
      setVerificationStatus((prev) => ({ ...(prev || {}), verificationLevel: verifyData.verificationLevel, communityVerificationCount: verifyData.communityVerificationCount, remainingForCommunityVerification: Math.max(0, 5 - (verifyData.communityVerificationCount || 0)) }));
      setVerifySuccessMessage(verifyRes.data?.message || "Verification recorded.");
      setAlreadyVerifiedByMe(true); setShowPointsAnimation(true);
      setTimeout(() => setShowPointsAnimation(false), 1200);
    } catch (verifyErr) { setVerifyError(verifyErr.response?.data?.message || "Unable to verify this place right now."); }
    finally { setVerifying(false); }
  };

  const verificationLevel = verificationStatus?.verificationLevel;
  const isVerified = verificationLevel === "community_verified" || verificationLevel === "official_verified";

  // Photos from the LocationReview document
  const photos = useMemo(() => {
    const photoList = [];
    if (locationData?.photos) photoList.push(...locationData.photos);
    if (profile?.photos) photoList.push(...profile.photos);
    return photoList;
  }, [locationData, profile]);

  // The LocationReview._id is what the photo upload endpoint expects, but it can create one if we pass profile._id or osmId
  const locationIdForUpload = locationData?._id || profile?._id || profile?.osmId || result?.osmId || null;
  const locationIdForReviews = locationData?._id || profile?._id || profile?.osmId || result?.osmId;

  if (loading) {
    return (
      <Card className="border-border/70 bg-card/90 shadow-lg">
        <CardContent className="p-6">
          <div className="space-y-3">
            <div className="h-5 w-48 bg-muted animate-pulse rounded" />
            <div className="h-4 w-32 bg-muted animate-pulse rounded" />
            <div className="h-40 w-full bg-muted animate-pulse rounded-xl" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const tabs = [
    { id: "overview", label: "Overview", icon: MapPin },
    ...(profile ? [{ id: "photos", label: `Photos${photos.length ? ` (${photos.length})` : ""}`, icon: Camera }] : []),
    ...(profile ? [{ id: "reviews", label: "Reviews", icon: MessageSquare }] : []),
  ];

  return (
    <Card className="border-border/70 bg-card/90 shadow-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between p-4 pb-0">
        <div>
          <h3 className="text-lg font-bold text-foreground leading-tight">{result.name}</h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            {result.category ? formatCategory(result.category) : "Unknown"} • {result.address?.city || "Unknown location"}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} className="text-muted-foreground hover:text-foreground h-8 w-8 p-0 rounded-full">
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Tabs */}
      {profile && (
        <div className="flex gap-0.5 px-4 pt-3">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-t-lg text-xs font-semibold transition-all border-b-2 ${
                activeTab === tab.id
                  ? "border-primary text-primary bg-primary/5"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <CardContent className={`space-y-4 ${profile ? "pt-4" : "pt-2"}`}>
        {/* Overview Tab */}
        {activeTab === "overview" && (
          <>
            {getResultPosition(result) && (
              <div className="overflow-hidden rounded-xl border border-border/70">
                <div className="h-40 w-full">
                  <MapContainer center={getResultPosition(result)} zoom={16} scrollWheelZoom={false} className="h-full w-full">
                    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                    <CircleMarker center={getResultPosition(result)} radius={8} pathOptions={{ color: "#2563eb", fillColor: "#3b82f6", fillOpacity: 0.85, weight: 2 }} />
                  </MapContainer>
                </div>
              </div>
            )}

            {profile ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <div className="space-y-2 flex-1">
                    <h3 className="font-semibold text-emerald-900 text-sm">Accessibility Profile Available</h3>
                    {verificationLoading ? (
                      <p className="text-xs text-emerald-800">Checking verification...</p>
                    ) : isVerified ? (
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                        <BadgeCheck className="h-3.5 w-3.5" /> Community Verified
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-emerald-200 rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${((verificationStatus?.communityVerificationCount || 0) / 5) * 100}%` }} />
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-700">{verificationStatus?.communityVerificationCount || 0}/5</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {!isVerified && !profile.isClaimed && isAuthenticated && (
                            <Button size="sm" variant="outline" className="h-7 rounded-full border-blue-300 px-2.5 text-[11px] text-blue-700 hover:bg-blue-50" onClick={() => onClaimBusiness(profile._id)}>Claim business</Button>
                          )}
                          {isAuthenticated ? (
                            <div className="relative inline-flex">
                              <Button size="sm" onClick={handleVerifyPlace} disabled={verifying || alreadyVerifiedByMe || isVerified}
                                className="h-7 rounded-full bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700">
                                {verifying ? (<><Loader2 className="mr-1 h-3 w-3 animate-spin" />Verifying...</>)
                                  : alreadyVerifiedByMe ? (<><BadgeCheck className="mr-1 h-3 w-3" />Verified by you</>)
                                  : (<><ShieldCheck className="mr-1 h-3 w-3" />Verify this place</>)}
                              </Button>
                              {showPointsAnimation && <span className="pointer-events-none absolute -right-2 -top-5 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 animate-bounce"><Award className="h-3 w-3" />+20</span>}
                            </div>
                          ) : (
                            <Button size="sm" variant="outline" className="h-7 rounded-full border-emerald-300 px-2.5 text-[11px] text-emerald-700 hover:bg-emerald-50" onClick={() => (window.location.href = "/login")}>Log in to verify</Button>
                          )}
                        </div>
                        {verifyError && <p className="text-xs text-red-600">{verifyError}</p>}
                        {verifySuccessMessage && <p className="text-xs text-emerald-700">{verifySuccessMessage}</p>}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {createError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" /><span>{createError}</span>
                  </div>
                )}
                {isAuthenticated ? (
                  !showCreateForm ? (
                    <Button onClick={handleCreate} className="w-full bg-primary hover:bg-primary/90 h-10 rounded-xl"><Plus className="h-4 w-4 mr-2" />Add Accessibility Details</Button>
                  ) : (
                    <CreateProfileForm draft={createDraft} onChange={setCreateDraft} onSubmit={handleCreateSubmit} onCancel={() => setShowCreateForm(false)} isSubmitting={isCreating} />
                  )
                ) : (
                  <Button variant="outline" className="w-full border-blue-300 text-blue-700 hover:bg-blue-50 h-10 rounded-xl" onClick={() => (window.location.href = "/login")}>
                    <LogIn className="h-4 w-4 mr-2" />Sign In to Contribute
                  </Button>
                )}
              </div>
            )}
          </>
        )}

        {/* Photos Tab */}
        {activeTab === "photos" && profile && (
          <PhotoGallery photos={photos} locationIdForUpload={locationIdForUpload} isAuthenticated={isAuthenticated} onPhotoUploaded={loadLocationData} />
        )}

        {/* Reviews Tab */}
        {activeTab === "reviews" && profile && (
          <InlineReviewsSection profile={profile} locationId={locationIdForReviews} isAuthenticated={isAuthenticated} />
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" /><span>{error}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────────────── */
/*  Places Page — main export                                              */
/* ─────────────────────────────────────────────────────────────────────── */

export default function Places() {
  const [places, setPlaces] = useState([]);
  const [selectedOsmResult, setSelectedOsmResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    const loadPlaces = async () => {
      setLoading(true); setError("");
      try { const response = await fetchLocations({ all: true }); setPlaces(response.data?.data || []); }
      catch (err) { setError(err.response?.data?.message || "Failed to load places"); }
      finally { setLoading(false); }
    };
    loadPlaces();
  }, []);

  const mapPlaces = useMemo(() => places.filter((place) => getPlacePosition(place)), [places]);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(0,0,0,0.06),_transparent_36%),linear-gradient(180deg,_rgba(255,255,255,0.96),_rgba(246,247,248,1))] text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-4">
        {error && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        <OSMSearchSection onSelect={setSelectedOsmResult} />

        {/* Compact nearby bar — sits between search and detail */}
        <NearbySection onSelectResult={setSelectedOsmResult} />

        {selectedOsmResult && (
          <OSMResultDetail
            result={selectedOsmResult}
            onClose={() => setSelectedOsmResult(null)}
            onClaimBusiness={(profileId) => navigate(`/claims/new?profileId=${profileId}`)}
          />
        )}

        {loading ? (
          <div className="h-[70vh] w-full animate-pulse rounded-3xl bg-muted" />
        ) : (
          <div className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm">
            <div className="h-[70vh] w-full">
              <MapContainer center={defaultCenter} zoom={11} scrollWheelZoom className="h-full w-full">
                <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {mapPlaces.map((place) => {
                  const position = getPlacePosition(place);
                  const rating = getRating(place);
                  return (
                    <CircleMarker key={place._id} center={position} radius={8} pathOptions={{ color: "#2563eb", fillColor: "#3b82f6", fillOpacity: 0.85, weight: 2 }}>
                      <Popup>
                        <div className="min-w-56 space-y-1">
                          <h3 className="font-semibold">{place.locationName}</h3>
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">{formatCategory(place.category)}</p>
                          <p className="text-sm text-muted-foreground">{place.address}</p>
                          <p className="text-xs text-muted-foreground">Rating: {rating ? rating.toFixed(1) : "No rating yet"}</p>
                          {place.isClaimed && <p className="text-xs font-semibold text-emerald-700">Claimed</p>}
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
