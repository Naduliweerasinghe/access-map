import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap, useMapEvents, Marker } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  Search, 
  MapPin, 
  Map as MapIcon, 
  List as ListIcon, 
  Plus, 
  Navigation, 
  Star, 
  Filter, 
  Sparkles,
  Loader2,
  Settings2,
  Compass,
  Plane,
  ArrowUpCircle,
  User,
  X
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { getAllLocations, searchOSM, getNearbyLocations } from '@/services/locationService';
import { CategoryFilter } from '@/components/discovery/CategoryFilter';
import { LocationReviewSheet } from '@/components/discovery/LocationReviewSheet';
import { QuickAddModal } from '@/components/discovery/QuickAddModal';
import { toast } from 'react-hot-toast';
import L from 'leaflet';
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

// Helper component to control map view
function MapController({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

export default function Places() {
  const fixedFeatureDefs = [
    { id: 'hasRamp', label: 'Ramp', icon: Plane },
    { id: 'hasElevator', label: 'Elevator', icon: ArrowUpCircle },
    { id: 'hasAccessibleRestroom', label: 'Restroom', icon: User },
  ];

  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedFeatures, setSelectedFeatures] = useState({
     hasRamp: false,
     hasElevator: false,
     hasAccessibleRestroom: false
  });
  const [viewMode, setViewMode] = useState('map'); // 'map' or 'list'
  const [selectedLocation, setSelectedLocation] = useState(null);
  
  const defaultCenter = [6.9271, 79.8612]; // Colombo
  const [mapCenter, setMapCenter] = useState(defaultCenter);
  const [mapZoom, setMapZoom] = useState(13);

  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [pickedCoords, setPickedCoords] = useState(null);
  const [importData, setImportData] = useState(null);

  const loadPlaces = useCallback(async () => {
    setLoading(true);
    try {
      const params = selectedCategory ? { category: selectedCategory } : {};
      const res = await getAllLocations(params);
      setPlaces(res.data.data || []);
    } catch (error) {
       console.error("Failed to load places", error);
       toast.error("Cloud not load campus locations");
    } finally {
      setLoading(false);
    }
  }, [selectedCategory]);

  useEffect(() => {
    loadPlaces();
  }, [loadPlaces]);

  const dynamicFeatureDefs = useMemo(() => {
    const unique = new Set();
    places.forEach((place) => {
      const extras = place?.quickAccessibility?.additionalFeatures;
      if (Array.isArray(extras)) {
        extras.forEach((feature) => {
          const normalized = String(feature || '').trim();
          if (normalized) unique.add(normalized);
        });
      }
    });

    return Array.from(unique)
      .sort((a, b) => a.localeCompare(b))
      .map((feature) => ({ id: `custom:${feature}`, label: feature, isCustom: true }));
  }, [places]);

  const allFeatureDefs = useMemo(
    () => [...fixedFeatureDefs, ...dynamicFeatureDefs],
    [dynamicFeatureDefs]
  );

  // Handle Search
  const [osmResults, setOsmResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (!searchQuery) {
      setOsmResults([]);
      return;
    }
    
    const delayDebounceFn = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await searchOSM(searchQuery);
        // Deduplicate: Don't show OSM results that we already have in our DB
        const dbKeys = new Set(places.map(p => `${p.locationName.toLowerCase()}-${p.address.toLowerCase().slice(0, 20)}`));
        const filteredOsm = (res.data || []).filter(item => {
           const key = `${item.display_name?.split(',')[0].toLowerCase()}-${item.display_name?.toLowerCase().slice(0, 20)}`;
           return !dbKeys.has(key);
        });

        setOsmResults(filteredOsm.map(item => ({
             ...item,
             _id: item.osm_id?.toString(), // Use OSM ID as ID for non-DB items
             locationName: item.display_name?.split(',')[0],
             address: item.display_name,
             category: item.type || item.class || 'Other',
             coordinates: { coordinates: [item.lon, item.lat] },
             isOsm: true
        })));
      } catch (e) {
        console.error("OSM search failed", e);
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, places]);

  const filteredPlaces = useMemo(() => {
    let results = places;
    
    // Filter by Search Query
    if (searchQuery) {
        results = results.filter(p => 
            p.locationName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.address.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }
    
    // Filter by Category
    if (selectedCategory) {
        results = results.filter(p => p.category === selectedCategory);
    }
    
    // Filter by Accessibility Features
    const activeFeatures = Object.keys(selectedFeatures).filter(f => selectedFeatures[f]);
    if (activeFeatures.length > 0) {
        results = results.filter(p => 
           activeFeatures.every((featureKey) => {
             if (featureKey.startsWith('custom:')) {
               const customLabel = featureKey.replace('custom:', '').toLowerCase();
               const extras = Array.isArray(p.quickAccessibility?.additionalFeatures)
                 ? p.quickAccessibility.additionalFeatures
                 : [];
               return extras.some((item) => String(item || '').trim().toLowerCase() === customLabel);
             }
             return Boolean(p.quickAccessibility?.[featureKey]);
           })
        );
    }
    
    return [...results, ...osmResults];
  }, [places, searchQuery, osmResults, selectedCategory, selectedFeatures]);

  const handleLocationClick = (location) => {
    if (location.isOsm) {
       setImportData(location);
       setPickedCoords({ lat: location.coordinates.coordinates[1], lng: location.coordinates.coordinates[0] });
       setIsQuickAddOpen(true);
       toast.success(`Importing ${location.locationName}...`);
       return;
    }

    setSelectedLocation(location);
    if (location.coordinates?.coordinates) {
       setMapCenter([location.coordinates.coordinates[1], location.coordinates.coordinates[0]]);
       setMapZoom(16);
    }
    if (viewMode === 'list') setViewMode('map');
  };

  const handleNearby = async () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser");
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(async (position) => {
      const { latitude, longitude } = position.coords;
      setMapCenter([latitude, longitude]);
      setMapZoom(15);
      
      try {
        const res = await getNearbyLocations(latitude, longitude);
        setPlaces(res.data.data || []);
        toast.success(`Found ${res.data.data.length} places near you!`);
      } catch (error) {
        toast.error("Failed to find nearby places");
      } finally {
        setLoading(false);
      }
    }, () => {
      toast.error("Permission denied to access location");
      setLoading(false);
    });
  };

  // Internal Map Click Handler
  const MapClickHandler = () => {
    useMapEvents({
      click: (e) => {
        // Only trigger if we didn't click on a marker (which handles its own state)
        // We can check the original event target
        if (e.originalEvent.target.classList.contains('leaflet-container')) {
           setImportData(null); 
           if (!isQuickAddOpen) {
              setPickedCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
              setIsQuickAddOpen(true);
              toast.success("Ready to add this spot!");
            } else {
              setPickedCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
            }
        }
      },
    });
    return null;
  };

  return (
    <div className="flex flex-col md:flex-row h-screen bg-background overflow-hidden">
      {/* Sidebar/List View */}
      <aside className={`w-full md:w-[450px] flex flex-col border-r bg-card transition-all duration-500 z-30 ${viewMode === 'map' ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-6 space-y-6 pt-12">
          <div className="flex items-center justify-between">
             <div className="space-y-1">
                <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
                  <Sparkles className="text-primary" />
                  Explore
                </h1>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{filteredPlaces.length} Locations Found</p>
             </div>
          </div>
          
          <div className="relative group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" size={20} />
            <Input 
              placeholder="Search by name or address..." 
              className="pl-12 h-14 rounded-2xl bg-muted/30 border-none focus-visible:ring-primary/20 text-lg"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <CategoryFilter 
            activeCategory={selectedCategory} 
            onSelect={setSelectedCategory} 
          />

          {/* Quick Feature Filters */}
          <div className="flex flex-wrap gap-2 py-2">
             {allFeatureDefs.map((feature) => (
               <Button
                 key={feature.id}
                 variant={selectedFeatures[feature.id] ? "default" : "outline"}
                 size="sm"
                 onClick={() => setSelectedFeatures(prev => ({ ...prev, [feature.id]: !prev[feature.id] }))}
                 className="rounded-full text-[10px] h-8 font-bold uppercase tracking-wider"
               >
                 {feature.icon ? <feature.icon size={12} className="mr-1" /> : null}
                 {feature.label}
               </Button>
             ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-6 space-y-4 no-scrollbar">
          {loading ? (
             <div className="flex flex-col items-center justify-center py-20 gap-4">
                <Loader2 className="animate-spin text-primary" size={32} />
                <p className="text-muted-foreground font-bold animate-pulse uppercase tracking-widest text-[10px]">Scanning Campus...</p>
             </div>
          ) : filteredPlaces.length > 0 ? (
            filteredPlaces.map((place) => (
              <div 
                key={place._id} 
                className={`p-6 rounded-[2.5rem] border transition-all duration-300 group cursor-pointer ${
                  selectedLocation?._id === place._id 
                    ? 'bg-primary/5 border-primary shadow-xl shadow-primary/5' 
                    : 'bg-muted/10 border-transparent hover:bg-muted/30'
                }`}
                onClick={() => handleLocationClick(place)}
              >
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <Badge variant="outline" className="text-[9px] font-black uppercase tracking-tighter border-muted-foreground/30">{place.category}</Badge>
                    <h3 className="text-xl font-bold leading-tight group-hover:text-primary transition-colors flex items-center gap-2">
                      {place.locationName}
                      {!place.isOsm && (
                         <Badge className="bg-primary/10 text-primary border-none text-[8px] h-4 font-black px-1 uppercase">Community</Badge>
                      )}
                    </h3>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 font-medium italic">
                      <MapPin size={10} className="text-primary" />
                      {place.address || 'Sri Lanka'}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-black text-primary flex items-center gap-1">
                      {place.ratings?.overall?.average?.toFixed(1) || '0.0'}
                      <Star size={14} className="fill-yellow-400 text-yellow-400" />
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-20 px-8">
               <Compass size={48} className="mx-auto text-muted-foreground/20 mb-4" />
               <p className="text-muted-foreground font-bold">No locations found</p>
               <p className="text-xs text-muted-foreground/60 mt-2">Try adjusting your search or filters</p>
            </div>
          )}
        </div>
      </aside>

      {/* Map View Section */}
      <main className={`flex-1 relative transition-all duration-500 ${viewMode === 'list' ? 'hidden md:block' : 'block'}`}>
        <MapContainer 
          center={mapCenter} 
          zoom={mapZoom} 
          style={{ height: "100%", width: "100%" }}
          className="z-10"
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          
          <MapController center={mapCenter} zoom={mapZoom} />
          <MapClickHandler />

          {/* Temporary Picker Marker */}
          {isQuickAddOpen && pickedCoords && (
             <Marker position={[pickedCoords.lat, pickedCoords.lng]} />
          )}

          {filteredPlaces.map((place) => {
            const pos = place.coordinates?.coordinates;
            if (!pos) return null;
            const isSelected = selectedLocation?._id === place._id;

            return (
              <CircleMarker
                key={place._id}
                center={[pos[1], pos[0]]}
                radius={isSelected ? 12 : 8}
                pathOptions={{
                  fillColor: isSelected ? "#2563eb" : "#3b82f6",
                  color: "white",
                  weight: 3,
                  fillOpacity: 0.9,
                }}
                eventHandlers={{
                  click: () => handleLocationClick(place)
                }}
              >
                <Popup className="premium-popup">
                  <div className="p-1 min-w-[150px]">
                    <h4 className="font-bold text-sm">{place.locationName}</h4>
                    <p className="text-[10px] text-muted-foreground mt-0.5 uppercase tracking-wider font-bold">{place.category}</p>
                    <div className="mt-2 flex items-center justify-between border-t pt-2">
                       <div className="flex items-center gap-1 font-bold text-xs">
                          <Star size={10} className="fill-yellow-400 text-yellow-400" />
                          {place.ratings?.overall?.average?.toFixed(1) || '0.0'}
                       </div>
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>

        {/* Floating Map Controls */}
        <div className="absolute top-6 right-6 z-20 flex flex-col gap-3">
          <Button 
            className="rounded-2xl h-12 px-4 bg-background/90 backdrop-blur border text-foreground shadow-2xl hover:bg-background font-bold gap-2"
            variant="ghost" 
            onClick={() => setViewMode(viewMode === 'map' ? 'list' : 'map')}
          >
            {viewMode === 'map' ? <ListIcon size={18} /> : <MapIcon size={18} />}
            <span className="hidden sm:inline lowercase text-[10px] font-black tracking-widest uppercase">{viewMode === 'map' ? 'List' : 'Map'}</span>
          </Button>

          <Button 
            className="rounded-2xl h-12 w-12 bg-primary text-white shadow-2xl shadow-primary/40 hover:scale-105 transition-transform"
            onClick={handleNearby}
          >
            <Compass size={22} className={loading && viewMode === 'map' ? 'animate-spin' : ''} />
          </Button>
        </div>

        {/* Selection Indicator Tip */}
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
           <div className="bg-background/90 backdrop-blur shadow-2xl border px-6 py-3 rounded-full flex items-center gap-3 animate-bounce">
              <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
              <span className="text-[10px] font-bold tracking-tight text-foreground uppercase tracking-widest">Select a pin to see details</span>
           </div>
        </div>
      </main>

      {/* Side Overlay Sheets */}
      {selectedLocation && (
        <LocationReviewSheet 
          location={selectedLocation} 
          onClose={() => setSelectedLocation(null)} 
        />
      )}

      {/* Modals */}
      <QuickAddModal 
        isOpen={isQuickAddOpen} 
        onClose={() => {
           setIsQuickAddOpen(false);
           setPickedCoords(null);
           setImportData(null);
        }} 
        initialCoords={pickedCoords}
        importData={importData}
        onRefresh={loadPlaces}
      />
    </div>
  );
}
