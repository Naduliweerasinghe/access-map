import React, { useState, useEffect } from 'react';
import { Star, MapPin, Phone, Globe, Upload, Image as ImageIcon, MessageSquare, ChevronRight, X } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from 'react-hot-toast';
import { getReviewsByLocation } from '@/services/reviewService';
import { uploadLocationPhoto } from '@/services/locationService';
import { ReviewForm } from './ReviewForm';
import { ReviewList } from './ReviewList';
import { useAuth } from '@/context/authContext';

export function LocationReviewSheet({ location, onClose }) {
  const { isAuthenticated } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeLocation, setActiveLocation] = useState(location);
  const [showAddReview, setShowAddReview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  const additionalRatingFeatures = Array.from(
    new Map(
      (Array.isArray(activeLocation?.quickAccessibility?.additionalFeatures)
        ? activeLocation.quickAccessibility.additionalFeatures
        : []
      )
        .filter(Boolean)
        .map((feature) => {
          const normalized = String(feature).trim();
          return [normalized.toLowerCase(), { id: normalized, label: normalized, type: 'custom' }];
        })
    ).values()
  );

  const availableRatingFeatures = [
    { id: 'wheelchair', label: 'Wheelchair', type: 'category' },
    { id: 'visual', label: 'Visual', type: 'category' },
    { id: 'hearing', label: 'Hearing', type: 'category' },
    { id: 'cognitive', label: 'Cognitive', type: 'category' },
    ...additionalRatingFeatures
  ];

  useEffect(() => {
    setActiveLocation(location);
  }, [location]);

  useEffect(() => {
    const id = location?._id || location?.osm_id || location?.osmId;
    if (id) {
      fetchReviews(id);
    }
  }, [location]);

  const fetchReviews = async (id) => {
    setLoading(true);
    try {
      const res = await getReviewsByLocation(id);
      const locationData = res.data.data;
      if (locationData) {
        setReviews(locationData.userReviews || []);
        setActiveLocation(locationData);
      }
    } catch (error) {
      console.error('Failed to fetch reviews', error);
      // If no local record exists yet for an OSM location, that's fine, reviews will just be empty.
      setReviews([]);
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    try {
      await uploadLocationPhoto(location._id, file);
      toast.success('Photo uploaded! It will be reviewed.');
    } catch (error) {
      toast.error('Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  if (!activeLocation) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-[1001] w-full sm:w-[450px] bg-background border-l shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-right duration-500">
      <div className="flex items-center justify-between p-4 border-b">
        <h2 className="text-lg font-bold truncate pr-8">{activeLocation.locationName}</h2>
        <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full">
          <X size={20} />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto pb-20">
        {/* Header / Info Section */}
        <div className="p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary" className="capitalize px-3 py-1 rounded-full">{activeLocation.category}</Badge>
            {activeLocation.quickAccessibility?.hasWheelchairAccess && <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border-none rounded-full">Wheelchair Friendly</Badge>}
          </div>

          <div className="space-y-2 text-sm text-muted-foreground">
            <div className="flex items-start gap-3">
              <MapPin size={16} className="mt-0.5 text-primary" />
              <span>{activeLocation.address}</span>
            </div>
            {activeLocation.contact?.phone && (
              <div className="flex items-center gap-3">
                <Phone size={16} className="text-primary" />
                <span>{activeLocation.contact.phone}</span>
              </div>
            )}
          </div>

          {/* Aggregated Ratings */}
          <div className="bg-primary/5 rounded-3xl p-6 border border-primary/10">
            <div className="flex items-end gap-4 mb-6">
              <div className="text-5xl font-bold text-primary">{activeLocation.ratings?.overall?.average?.toFixed(1) || '0.0'}</div>
              <div className="pb-1">
                <div className="flex gap-0.5 mb-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star 
                      key={s} 
                      size={16} 
                      className={s <= Math.round(activeLocation.ratings?.overall?.average || 0) ? "fill-yellow-400 text-yellow-400" : "text-gray-300"} 
                    />
                  ))}
                </div>
                <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{activeLocation.totalReviews || 0} community reviews</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-3">
              {[
                { label: 'Wheelchair', type: 'wheelchair' },
                { label: 'Visual', type: 'visual' },
                { label: 'Hearing', type: 'hearing' },
                { label: 'Cognitive', type: 'cognitive' },
              ].map((item) => (
                <div key={item.type} className="space-y-1">
                  <div className="flex justify-between items-center text-[10px] font-black uppercase text-muted-foreground/80 tracking-tighter">
                    <span>{item.label}</span>
                    <span className="text-primary">{activeLocation.ratings?.[item.type]?.average?.toFixed(1) || '0.0'}</span>
                  </div>
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star 
                        key={s} 
                        size={12} 
                        className={s <= Math.round(activeLocation.ratings?.[item.type]?.average || 0) ? "fill-primary text-primary" : "text-primary/10"} 
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Flags */}
          <div className="space-y-2 pt-2">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/70">Quick Accessibility Flags</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { key: 'hasRamp', label: 'Entrance Ramp' },
                { key: 'hasElevator', label: 'Elevator' },
                { key: 'hasAccessibleRestroom', label: 'Accessible Restroom' },
                { key: 'hasAccessibleParking', label: 'Accessible Parking' },
                { key: 'hasWideEntrance', label: 'Wide Entrance' },
                ...(Array.isArray(activeLocation.quickAccessibility?.additionalFeatures)
                  ? activeLocation.quickAccessibility.additionalFeatures.map((feature) => ({ key: feature, label: feature, custom: true }))
                  : []),
              ].map((flag) => {
                const isFixedActive = !flag.custom && activeLocation.quickAccessibility?.[flag.key];
                return (
                  <div key={flag.key} className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-bold uppercase ${isFixedActive ? 'border-primary/20 bg-primary/5 text-primary' : 'border-border text-muted-foreground opacity-60'}`}>
                    <div className={`w-2 h-2 rounded-full ${isFixedActive ? 'bg-primary animate-pulse' : 'bg-muted'}`} />
                    {flag.label}
                  </div>
                );
              })}
            </div>
          </div>

          {/* AI Insights Gallery */}
          {activeLocation.photos?.length > 0 && (
            <div className="pt-4 space-y-3">
               <h3 className="text-sm font-bold flex items-center gap-2">
                 <ImageIcon size={16} className="text-primary" />
                 AI-Verified Proof
               </h3>
               <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                  {activeLocation.photos.map((photo, idx) => {
                    const baseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5002/api/v1').replace(/\/api\/v1$/, '');
                    const photoUrl = photo.url.startsWith('http') ? photo.url : `${baseUrl}${photo.url}`;
                    return (
                      <div key={idx} className="relative flex-shrink-0 w-48 h-32 rounded-2xl overflow-hidden group shadow-lg cursor-pointer" onClick={() => setPreviewImage(photoUrl)}>
                         <img 
                           src={photoUrl} 
                           alt="Location insight" 
                           className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" 
                           onError={(e) => { e.target.src = 'https://via.placeholder.com/200x120?text=Accessible+View'; }}
                         />
                         <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                         <div className="absolute bottom-2 left-2 flex flex-wrap gap-1">
                            {photo.aiTags?.map((tag, tIdx) => (
                              <Badge key={tIdx} className="bg-primary/90 text-white text-[8px] uppercase font-bold py-0 h-4 border-none backdrop-blur-sm">
                                AI: {tag.replace('_', ' ')}
                              </Badge>
                            ))}
                         </div>
                      </div>
                    );
                  })}
               </div>
            </div>
          )}
        </div>

        <Separator />

        {/* Action Buttons */}
        <div className="p-6 flex gap-3">
          <Button 
            className="flex-1 rounded-2xl h-12 shadow-md shadow-primary/20"
            onClick={() => {
              if (!isAuthenticated) {
                toast.error('Please login first to share your experience');
                return;
              }
              setShowAddReview(true);
            }}
          >
            <MessageSquare className="mr-2" size={18} />
            Write Review
          </Button>
          <div className="relative">
            <input 
              type="file" 
              className="absolute inset-0 opacity-0 cursor-pointer" 
              accept="image/*"
              onChange={(e) => {
                if (!isAuthenticated) {
                  toast.error('Please login first to upload photos');
                  return;
                }
                handlePhotoUpload(e);
              }}
              disabled={uploading}
            />
            <Button variant="outline" className="rounded-2xl h-12 w-12 p-0 border-primary/20 bg-primary/5 text-primary">
              <Upload size={18} />
            </Button>
          </div>
        </div>

        {/* Reviews List */}
        <div className="px-6 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-lg">Community Stories</h3>
            <Badge variant="outline" className="rounded-full font-medium">
              {loading ? "..." : `${reviews.length} total`}
            </Badge>
          </div>
          
          {loading ? (
            <div className="space-y-4">
              {[1, 2].map(i => (
                <div key={i} className="animate-pulse space-y-3">
                   <div className="flex gap-3 items-center">
                      <div className="w-10 h-10 bg-muted rounded-full" />
                      <div className="h-4 bg-muted rounded w-1/3" />
                   </div>
                   <div className="h-20 bg-muted rounded-3xl w-full" />
                </div>
              ))}
            </div>
          ) : (
            <ReviewList 
              reviews={reviews}
              loading={false}
              availableFeatures={availableRatingFeatures}
              onImageClick={(url) => setPreviewImage(url)}
              onChanged={async () => {
                const id = activeLocation?._id || activeLocation?.osmId || activeLocation?.osm_id;
                if (id) await fetchReviews(id);
              }}
            />
          )}
        </div>
      </div>

      {/* Review Form Modal/Overlay */}
      {showAddReview && (
        <ReviewForm 
          location={activeLocation} 
          onClose={() => setShowAddReview(false)} 
          onSuccess={() => {
            setShowAddReview(false);
            const id = activeLocation?._id || activeLocation?.osmId || activeLocation?.osm_id;
            if (id) {
              fetchReviews(id);
            }
          }}
        />
      )}
      {/* Photo Preview Modal */}
      {previewImage && (
        <div 
          className="fixed inset-0 z-[2000] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 transition-all duration-300 animate-in fade-in zoom-in-95"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-5xl w-full h-full flex flex-col justify-center items-center gap-6">
            <button 
              className="absolute top-4 right-4 text-white bg-white/10 hover:bg-white/20 p-3 rounded-full transition-colors flex items-center gap-2 font-bold text-sm"
              onClick={() => setPreviewImage(null)}
            >
              <X size={20} />
              Close
            </button>
            <img 
              src={previewImage} 
              alt="Preview" 
              className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl object-contain border-4 border-white/10"
              onClick={(e) => e.stopPropagation()} 
            />
            {activeLocation.locationName && (
              <div className="text-white text-center space-y-1">
                 <h2 className="text-2xl font-black">{activeLocation.locationName}</h2>
                 <p className="text-white/60 text-sm font-medium">{activeLocation.address}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
