import React, { useState } from 'react';
import { X, MapPin, Building, Check, Loader2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { toast } from 'react-hot-toast';
import { quickAddLocation } from '@/services/locationService';

export function QuickAddModal({ isOpen, onClose, onRefresh, initialCoords, importData }) {
  const [loading, setLoading] = useState(false);
  const [resolvingLocation, setResolvingLocation] = useState(false);
  const [customFeatureInput, setCustomFeatureInput] = useState('');
  const [formData, setFormData] = useState({
    locationName: '',
    category: '',
    address: '',
    latitude: initialCoords?.lat || '',
    longitude: initialCoords?.lng || '',
    hasRamp: false,
    hasElevator: false,
    hasAccessibleRestroom: false,
    hasAccessibleParking: false,
    hasWideEntrance: false,
    additionalFeatures: [],
  });

  const mapCategoryFromOsm = (raw) => {
    if (!raw) return '';
    const normalized = raw.toLowerCase();

    if (normalized.includes('cafe')) return 'cafe';
    if (normalized.includes('restaurant') || normalized.includes('food')) return 'restaurant';
    if (normalized.includes('hospital') || normalized.includes('clinic')) return 'hospital';
    if (normalized.includes('mall') || normalized.includes('shop') || normalized.includes('supermarket')) return 'shopping_mall';
    if (normalized.includes('park') || normalized.includes('garden')) return 'park';
    if (normalized.includes('bank') || normalized.includes('government') || normalized.includes('library') || normalized.includes('college')) return 'office';
    if (normalized.includes('office') || normalized.includes('building') || normalized.includes('university') || normalized.includes('school')) return 'office';

    return 'other';
  };

  const reverseGeocodeFromCoords = async (lat, lng) => {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Reverse geocoding failed');
    }

    return response.json();
  };

  // Reset form only when modal opens for the first time
  React.useEffect(() => {
    if (isOpen) {
      setFormData(prev => ({
        ...prev,
        locationName: importData?.locationName || '',
        category: mapCategoryFromOsm(importData?.category) || '',
        address: importData?.address || '',
        latitude: importData?.coordinates?.coordinates[1]?.toString() || initialCoords?.lat?.toString() || '',
        longitude: importData?.coordinates?.coordinates[0]?.toString() || initialCoords?.lng?.toString() || '',
        additionalFeatures: [],
      }));
      setCustomFeatureInput('');
    }
  }, [isOpen, importData, initialCoords]);

  // Dedicated effect for coordinate updates (essential for clicking around)
  React.useEffect(() => {
    if (isOpen) {
      if (importData) {
        setFormData(prev => ({
          ...prev,
          locationName: importData.locationName || '',
          category: mapCategoryFromOsm(importData.category) || '',
          address: importData.address || '',
          latitude: importData.coordinates?.coordinates[1]?.toString(),
          longitude: importData.coordinates?.coordinates[0]?.toString(),
          additionalFeatures: [],
        }));
        setCustomFeatureInput('');
      } else if (initialCoords) {
        setFormData(prev => ({
          ...prev,
          locationName: '',
          category: '',
          address: '',
          latitude: initialCoords.lat.toString(),
          longitude: initialCoords.lng.toString(),
          additionalFeatures: [],
        }));
        setCustomFeatureInput('');
      }
    }
  }, [initialCoords, importData, isOpen]);

  React.useEffect(() => {
    const enrichFromCoordinates = async () => {
      if (!isOpen || importData || !initialCoords?.lat || !initialCoords?.lng) return;

      setResolvingLocation(true);
      try {
        const geo = await reverseGeocodeFromCoords(initialCoords.lat, initialCoords.lng);
        const derivedName = (geo?.name || geo?.display_name?.split(',')[0] || '').trim();
        const derivedAddress = geo?.display_name || '';
        const derivedCategory = mapCategoryFromOsm(geo?.type || geo?.category);

        setFormData(prev => ({
          ...prev,
          locationName: derivedName || '',
          address: derivedAddress || '',
          category: derivedCategory || '',
        }));
      } catch (error) {
        // Keep silent here so manual entry remains primary fallback.
      } finally {
        setResolvingLocation(false);
      }
    };

    enrichFromCoordinates();
  }, [isOpen, importData, initialCoords]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.locationName || !formData.category || !formData.latitude || !formData.longitude) {
      toast.error('Please fill in all required fields');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        locationName: formData.locationName,
        category: formData.category,
        address: formData.address,
        coordinates: {
          lat: parseFloat(formData.latitude),
          lng: parseFloat(formData.longitude)
        },
        quickAccessibility: {
          hasRamp: formData.hasRamp,
          hasElevator: formData.hasElevator,
          hasAccessibleRestroom: formData.hasAccessibleRestroom,
          hasAccessibleParking: formData.hasAccessibleParking,
          hasWideEntrance: formData.hasWideEntrance,
          additionalFeatures: formData.additionalFeatures,
        }
      };

      await quickAddLocation(payload);
      toast.success('Location added successfully!');
      
      // Reset Form Data
      setFormData({
        locationName: '',
        category: '',
        address: '',
        latitude: '',
        longitude: '',
        hasRamp: false,
        hasElevator: false,
        hasAccessibleRestroom: false,
        hasAccessibleParking: false,
        hasWideEntrance: false,
        additionalFeatures: [],
      });
      setCustomFeatureInput('');

      onRefresh();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add location');
    } finally {
      setLoading(false);
    }
  };

  const toggleFlag = (flag) => {
    setFormData(prev => ({ ...prev, [flag]: !prev[flag] }));
  };

  const addCustomFeature = () => {
    const normalized = customFeatureInput.trim();
    if (!normalized) return;

    setFormData((prev) => {
      const exists = prev.additionalFeatures.some((f) => f.toLowerCase() === normalized.toLowerCase());
      if (exists) return prev;
      return {
        ...prev,
        additionalFeatures: [...prev.additionalFeatures, normalized],
      };
    });
    setCustomFeatureInput('');
  };

  const removeCustomFeature = (feature) => {
    setFormData((prev) => ({
      ...prev,
      additionalFeatures: prev.additionalFeatures.filter((f) => f !== feature),
    }));
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-300">
      <Card className="w-full max-w-lg shadow-2xl border-primary/10">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-xl font-bold flex items-center gap-2">
            <Building className="text-primary" size={20} />
            Quick Add Location
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full">
            <X size={20} />
          </Button>
        </CardHeader>
        
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
            <div className="space-y-2">
              <Label htmlFor="locationName">Name *</Label>
              <Input 
                id="locationName" 
                placeholder="e.g. Blue Bottle Cafe" 
                value={formData.locationName}
                onChange={(e) => setFormData({...formData, locationName: e.target.value})}
                className="rounded-xl"
              />
              {resolvingLocation && (
                <p className="text-[10px] font-semibold text-muted-foreground">Finding place name from map point...</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Category *</Label>
              <select 
                id="category"
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                value={formData.category}
                onChange={(e) => setFormData({...formData, category: e.target.value})}
              >
                <option value="">Select Category</option>
                <option value="restaurant">Restaurant</option>
                <option value="cafe">Cafe</option>
                <option value="hospital">Hospital</option>
                <option value="shopping_mall">Shopping Mall</option>
                <option value="office">Office</option>
                <option value="park">Park</option>
                <option value="other">Other</option>
              </select>
            </div>

            {/* Coordinates Display (Read-only status) */}
            <div className="bg-muted/30 p-4 rounded-2xl border-2 border-dashed border-border/60 flex flex-col items-center justify-center gap-2 group hover:border-primary/40 transition-colors">
               <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                  <MapPin size={20} />
               </div>
               <div className="text-center">
                  <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/80 mb-1">Target Coordinates</p>
                  {formData.latitude && formData.longitude ? (
                    <div className="flex gap-2 font-mono text-xs font-bold text-primary">
                       <span>LAT: {parseFloat(formData.latitude).toFixed(4)}</span>
                       <span>LNG: {parseFloat(formData.longitude).toFixed(4)}</span>
                    </div>
                  ) : (
                    <p className="text-xs font-bold text-destructive animate-pulse lowercase tracking-tight italic">
                       Click anywhere on the map behind this modal to set location
                    </p>
                  )}
               </div>
            </div>

            <div className="space-y-3 pt-2">
              <Label className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Quick Accessibility Flags</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { id: 'hasRamp', label: 'Entrance Ramp' },
                  { id: 'hasElevator', label: 'Elevator' },
                  { id: 'hasAccessibleRestroom', label: 'Accessible Restroom' },
                  { id: 'hasAccessibleParking', label: 'Accessible Parking' },
                  { id: 'hasWideEntrance', label: 'Wide Entrance' },
                ].map((flag) => (
                  <button
                    key={flag.id}
                    type="button"
                    onClick={() => toggleFlag(flag.id)}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border text-sm transition-all ${
                      formData[flag.id] 
                        ? 'bg-primary/5 border-primary text-primary' 
                        : 'bg-muted/50 border-border text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    {flag.label}
                    {formData[flag.id] && <Check size={16} />}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <Label className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Additional Accessibility Features</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. Braille signs, tactile paving"
                  value={customFeatureInput}
                  onChange={(e) => setCustomFeatureInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomFeature();
                    }
                  }}
                  className="rounded-xl"
                />
                <Button type="button" variant="outline" onClick={addCustomFeature} className="rounded-xl">
                  Add
                </Button>
              </div>

              {formData.additionalFeatures.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {formData.additionalFeatures.map((feature) => (
                    <span key={feature} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                      {feature}
                      <button type="button" onClick={() => removeCustomFeature(feature)} className="text-primary/80 hover:text-primary">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex gap-3 pt-6">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1 rounded-xl">
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="flex-1 rounded-xl shadow-lg shadow-primary/25">
              {loading ? <Loader2 className="animate-spin mr-2" size={18} /> : null}
              Add Location
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
