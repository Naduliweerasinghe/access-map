import React, { useEffect, useState } from 'react';
import { Star, X, Send, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { toast } from 'react-hot-toast';
import { addReview, uploadReviewPhoto } from '@/services/reviewService';
import { Upload, Camera, Image as ImageIcon } from 'lucide-react';

const ratingCategories = [
  { id: 'wheelchair', label: 'Wheelchair Access' },
  { id: 'visual', label: 'Visual Aids' },
  { id: 'hearing', label: 'Hearing Assist' },
  { id: 'cognitive', label: 'Cognitive Comfort' },
];

export function ReviewForm({ location, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [selectedLocationName, setSelectedLocationName] = useState(location?.locationName || '');
  const [hoverRating, setHoverRating] = useState({ overall: 0, wheelchair: 0, visual: 0, hearing: 0, cognitive: 0 });
  const [formData, setFormData] = useState({
    locationId: location?._id || '',
    overallRating: 0,
    categoryRatings: {
      wheelchair: 0,
      visual: 0,
      hearing: 0,
      cognitive: 0,
    },
    review: {
      title: '',
      text: '',
    }
  });

  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [customFeatureRatings, setCustomFeatureRatings] = useState({});

  const fixedFlags = [
    { key: 'hasRamp', label: 'Entrance Ramp' },
    { key: 'hasElevator', label: 'Elevator' },
    { key: 'hasAccessibleRestroom', label: 'Accessible Restroom' },
    { key: 'hasAccessibleParking', label: 'Accessible Parking' },
    { key: 'hasWideEntrance', label: 'Wide Entrance' },
  ];

  const additionalFlags = Array.isArray(location?.quickAccessibility?.additionalFeatures)
    ? location.quickAccessibility.additionalFeatures.filter(Boolean)
    : [];

  const additionalFlagsKey = additionalFlags.join('|');

  const ratingItems = [
    ...ratingCategories,
    ...additionalFlags.map((feature) => ({ id: `feature:${feature}`, label: feature })),
  ];

  useEffect(() => {
    if (additionalFlags.length === 0) {
      if (Object.keys(customFeatureRatings).length > 0) {
        setCustomFeatureRatings({});
      }
      return;
    }

    setCustomFeatureRatings((prev) => {
      const nextRatings = {};
      let updated = false;

      additionalFlags.forEach((feature) => {
        if (prev[feature] === undefined) {
          updated = true;
        }
        nextRatings[feature] = prev[feature] || 0;
      });

      Object.keys(prev).forEach((feature) => {
        if (!additionalFlags.includes(feature)) {
          updated = true;
        }
      });

      return updated ? nextRatings : prev;
    });
  }, [additionalFlagsKey]);

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Photo size must be less than 5MB");
        return;
      }
      setSelectedPhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => setPhotoPreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const setRating = (cat, val) => {
    if (cat.startsWith('feature:')) {
      const feature = cat.replace('feature:', '');
      setCustomFeatureRatings((prev) => ({ ...prev, [feature]: val }));
      return;
    }

    if (cat === 'overall') {
      setFormData(prev => ({ ...prev, overallRating: val }));
    } else {
      setFormData(prev => ({
        ...prev,
        categoryRatings: { ...prev.categoryRatings, [cat]: val }
      }));
    }
  };

  useEffect(() => {
    setSelectedLocationName(location?.locationName || '');
    setFormData((prev) => ({
      ...prev,
      locationId: location?._id || location?.osmId || location?.osm_id || '',
    }));
  }, [location]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.overallRating === 0) {
      toast.error('Please provide an overall rating');
      return;
    }
    if (!formData.review.text) {
      toast.error('Please share some details about your experience');
      return;
    }

    const locationId = formData.locationId || location?.osmId || location?.osm_id || '';
    if (!locationId) {
      toast.error('Unable to submit review because the location is missing. Please refresh and try again.');
      return;
    }

    setLoading(true);
    try {
      const sanitizedCategoryRatings = Object.entries(formData.categoryRatings)
        .filter(([, value]) => Number(value) > 0)
        .reduce((acc, [key, value]) => ({ ...acc, [key]: value }), {});

      const payload = {
        locationId,
        overallRating: formData.overallRating,
        ...(Object.keys(sanitizedCategoryRatings).length > 0 && { categoryRatings: sanitizedCategoryRatings }),
        customFeatureRatings,
        review: {
          title: formData.review.title,
          text: formData.review.text,
        }
      };

      const res = await addReview(payload);
      
      // 2. If photo is selected, upload it
      if (selectedPhoto) {
        // We find the subdocument ID from the response. 
        // Based on backend implementation, addReview returns the updated location.
        // The new review is usually the first one since we $push and might need to find it by userId & timestamp
        // OR better, we retrieve it from the response if the backend returns it.
        // Since addReview returns the whole location, we'll try to find the review we just added.
        const locationData = res.data.data;
        const newReviewId = locationData.userReviews?.find(r => r.review.text === formData.review.text)?._id;
        
        if (newReviewId) {
          const photoData = new FormData();
          photoData.append('photo', selectedPhoto);
          await uploadReviewPhoto(newReviewId, photoData);
        }
      }

      toast.success('Thank you for your feedback! +50 Points earned.');
      onSuccess();
    } catch (error) {
      console.error("Submission failed", error);
      toast.error(error.response?.data?.message || 'Failed to submit review');
    } finally {
      setLoading(false);
    }
  };

  const StarRating = ({ value, cat, label }) => (
    <div className="flex flex-col gap-1.5 py-1">
      <div className="flex justify-between items-center px-1">
        <span className="text-xs font-semibold text-muted-foreground">{label}</span>
        <span className="text-[10px] font-bold text-primary bg-primary/5 px-1.5 py-0.5 rounded-full">{value}/5</span>
      </div>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onMouseEnter={() => setHoverRating(prev => ({ ...prev, [cat]: star }))}
            onMouseLeave={() => setHoverRating(prev => ({ ...prev, [cat]: 0 }))}
            onClick={() => setRating(cat, star)}
            className="transition-transform active:scale-90"
          >
            <Star 
              size={20} 
              className={`transition-colors duration-200 ${
                star <= (hoverRating[cat] || value) 
                  ? "fill-yellow-400 text-yellow-400" 
                  : "text-muted-foreground/15"
              }`} 
            />
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-background/60 backdrop-blur-md animate-in fade-in duration-300">
      <Card className="w-full max-w-lg shadow-2xl border-primary/20 overflow-hidden">
        <div className="bg-primary/5 p-4 flex items-center justify-between border-b border-primary/10">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Sparkles className="text-primary" size={18} />
              Share Experience
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">Reviewing: <span className="text-foreground font-medium">{location.locationName}</span></p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full h-8 w-8 hover:bg-white">
            <X size={18} />
          </Button>
        </div>

        <form onSubmit={handleSubmit}>
          <CardContent className="p-4 space-y-4 max-h-[75vh] overflow-y-auto no-scrollbar">
            {/* Overall Rating Compact Hero */}
            <div className="bg-primary/5 rounded-2xl p-4 text-center border border-primary/10">
              <span className="text-[10px] font-bold uppercase tracking-widest text-primary/70 mb-2 block">Overall Experience</span>
              <div className="flex justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHoverRating(prev => ({ ...prev, overall: star }))}
                    onMouseLeave={() => setHoverRating(prev => ({ ...prev, overall: 0 }))}
                    onClick={() => setRating('overall', star)}
                    className="transition-all active:scale-90 hover:scale-110"
                  >
                    <Star 
                      size={28} 
                      className={`transition-all duration-300 ${
                        star <= (hoverRating.overall || formData.overallRating) 
                          ? "fill-yellow-400 text-yellow-400 drop-shadow-sm" 
                          : "text-primary/10"
                      }`} 
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
              {[...ratingCategories, ...additionalFlags.map((feature) => ({ id: `feature:${feature}`, label: feature }))].map((item) => (
                <StarRating 
                  key={item.id} 
                  value={item.id.startsWith('feature:') ? (customFeatureRatings[item.label] || 0) : formData.categoryRatings[item.id]} 
                  cat={item.id} 
                  label={item.label} 
                />
              ))}
            </div>

            <Separator className="opacity-40" />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2 space-y-3">
                <div className="space-y-1">
                  <div className="space-y-1">
                    <Label htmlFor="selectedLocation" className="text-xs">Selected Location</Label>
                    <Input
                      id="selectedLocation"
                      value={selectedLocationName}
                      disabled
                      className="rounded-xl border-primary/10 h-9 text-sm bg-muted/40"
                    />
                  </div>

                  <Label htmlFor="reviewTitle" className="text-xs">Summary</Label>
                  <Input 
                    id="reviewTitle" 
                    placeholder="Summarize visit" 
                    value={formData.review.title}
                    onChange={(e) => setFormData({
                      ...formData, 
                      review: { ...formData.review, title: e.target.value }
                    })}
                    className="rounded-xl border-primary/10 h-9 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="reviewText" className="text-xs font-bold">Details *</Label>
                  <Textarea 
                    id="reviewText" 
                    placeholder="Share details about ramps, width of doors, or staff help..." 
                    rows={3}
                    value={formData.review.text}
                    onChange={(e) => setFormData({
                      ...formData, 
                      review: { ...formData.review, text: e.target.value }
                    })}
                    className="rounded-xl border-primary/10 text-sm resize-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                 <Label className="text-xs">Add Photo</Label>
                 <div 
                   onClick={() => document.getElementById('review-photo').click()}
                   className="aspect-square rounded-2xl border-2 border-dashed border-primary/15 bg-primary/5 flex flex-col items-center justify-center p-2 cursor-pointer hover:bg-primary/10 transition-colors group overflow-hidden"
                 >
                   {photoPreview ? (
                     <img src={photoPreview} alt="Preview" className="w-full h-full object-cover rounded-xl" />
                   ) : (
                     <>
                       <Camera className="text-primary/40 group-hover:scale-110 transition-transform" size={24} />
                       <span className="text-[10px] text-primary/60 mt-1 font-bold">UPLOAD</span>
                     </>
                   )}
                   <input 
                     type="file" 
                     id="review-photo" 
                     className="hidden" 
                     accept="image/*" 
                     onChange={handlePhotoChange}
                   />
                 </div>
              </div>
            </div>

            <div className="flex items-start gap-1.5 text-[10px] text-muted-foreground bg-muted/30 p-2 rounded-lg">
              <AlertCircle size={12} className="mt-0.5 flex-shrink-0" />
              <span>Honest reviews with photos help people with disabilities navigate safely.</span>
            </div>
          </CardContent>

          <CardFooter className="p-4 border-t bg-muted/20 flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose} className="flex-1 rounded-xl h-10 text-sm">
              Discard
            </Button>
            <Button type="submit" disabled={loading} className="flex-1 rounded-xl h-10 shadow-lg shadow-primary/20 text-sm font-semibold">
              {loading ? <Loader2 className="animate-spin mr-2" size={16} /> : <Send className="mr-2" size={16} />}
              Post Review
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
