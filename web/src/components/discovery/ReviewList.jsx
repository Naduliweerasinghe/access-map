import React, { useState } from 'react';
import { Star, ThumbsUp, MessageSquare, User, Sparkles, Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { deleteReview, reportReview, toggleHelpful, updateReview } from '@/services/reviewService';
import { toast } from 'react-hot-toast';
import { useAuth } from '@/context/authContext';

export function ReviewList({ reviews, loading, onImageClick, onChanged, availableFeatures = [] }) {
  const { user, isAuthenticated } = useAuth();
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    overallRating: 0,
    categoryRatings: { wheelchair: 0, visual: 0, hearing: 0, cognitive: 0 },
    review: { title: '', text: '' },
  });

  const currentUserId = user?._id || user?.id || null;

  const getTimeAgo = (date) => {
    if (!date) return 'Some time ago';
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return `${Math.floor(interval)}y ago`;
    interval = seconds / 2592000;
    if (interval > 1) return `${Math.floor(interval)}m ago`;
    interval = seconds / 86400;
    if (interval > 1) return `${Math.floor(interval)}d ago`;
    interval = seconds / 3600;
    if (interval > 1) return `${Math.floor(interval)}h ago`;
    interval = seconds / 60;
    if (interval > 1) return `${Math.floor(interval)}m ago`;
    return 'just now';
  };

  const getOwnerId = (review) => review?.user?._id || review?.userId?._id || review?.userId || null;

  const canManageReview = (review) => {
    const ownerId = getOwnerId(review);
    return Boolean(currentUserId && ownerId && ownerId.toString() === currentUserId.toString());
  };

  const beginEdit = (review) => {
    setEditingReviewId(review._id);
    setEditForm({
      overallRating: review?.overallRating || 0,
      categoryRatings: {
        wheelchair: review?.categoryRatings?.wheelchair || 0,
        visual: review?.categoryRatings?.visual || 0,
        hearing: review?.categoryRatings?.hearing || 0,
        cognitive: review?.categoryRatings?.cognitive || 0,
      },
      review: {
        title: review?.review?.title || '',
        text: review?.review?.text || '',
      },
    });
  };

  const cancelEdit = () => {
    setEditingReviewId(null);
    setSavingEdit(false);
  };

  const submitEdit = async (reviewId) => {
    if (!isAuthenticated) {
      toast.error('Please log in to edit your review');
      return;
    }
    if (!editForm.review.text?.trim()) {
      toast.error('Review details are required');
      return;
    }

    setSavingEdit(true);
    try {
      await updateReview(reviewId, {
        overallRating: Number(editForm.overallRating) || 0,
        categoryRatings: editForm.categoryRatings,
        review: {
          title: editForm.review.title,
          text: editForm.review.text,
        },
      });

      toast.success('Review updated');
      cancelEdit();
      if (typeof onChanged === 'function') {
        await onChanged();
      }
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Could not update review');
      setSavingEdit(false);
    }
  };

  const submitDelete = async (reviewId) => {
    if (!isAuthenticated) {
      toast.error('Please log in to delete your review');
      return;
    }

    if (!window.confirm('Delete this review permanently?')) return;

    try {
      await deleteReview(reviewId);
      toast.success('Review deleted');
      if (typeof onChanged === 'function') {
        await onChanged();
      }
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Could not delete review');
    }
  };

  const handleHelpful = async (id) => {
    try {
      const res = await toggleHelpful(id);
      const { isVoted } = res.data.data;
      toast.success(isVoted ? 'Helpful vote added!' : 'Helpful vote removed.');
      if (typeof onChanged === 'function') {
        await onChanged();
      }
    } catch (e) {
      toast.error('Unable to update vote');
    }
  };

  const handleReport = async (id) => {
    const reason = window.prompt('Why are you reporting this review?', 'Inaccurate mobility information');
    if (!reason) return;

    try {
      await reportReview(id, reason);
      toast.success('Thank you. Moderators will review this report.');
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to submit report');
    }
  };

  const getCustomFeatureRatings = (review) => {
    if (!review?.customFeatureRatings) return {};
    if (review.customFeatureRatings instanceof Map) {
      return Object.fromEntries(review.customFeatureRatings.entries());
    }
    return review.customFeatureRatings;
  };

  const toDisplayLabel = (key) =>
    key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase());

  const getFeaturesToRender = (review) => {
    if (availableFeatures.length > 0) {
      return availableFeatures;
    }

    const customFeatureRatings = getCustomFeatureRatings(review);
    return [
      ...Object.keys(review?.categoryRatings || {}).map((key) => ({
        id: key,
        label: {
          wheelchair: 'Wheelchair',
          visual: 'Visual',
          hearing: 'Hearing',
          cognitive: 'Cognitive',
        }[key] || toDisplayLabel(key),
        type: 'category',
      })),
      ...Object.keys(customFeatureRatings).map((key) => ({
        id: key,
        label: key,
        type: 'custom',
      })),
    ];
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="animate-pulse bg-muted/40 h-40 rounded-3xl" />
        ))}
      </div>
    );
  }

  if (!reviews || !Array.isArray(reviews) || reviews.length === 0) {
    return (
      <div className="text-center py-12 px-6 bg-muted/20 rounded-3xl border border-dashed border-muted">
        <MessageSquare size={40} className="mx-auto text-muted-foreground/30 mb-3" />
        <p className="text-muted-foreground font-medium">No stories shared yet.</p>
        <p className="text-xs text-muted-foreground/60 mt-1">Be the first to share your accessibility experience.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {(reviews || []).map((review) => (
        <div
          key={review._id}
          className="group relative bg-card border border-border/60 hover:border-primary/20 hover:shadow-xl hover:shadow-primary/5 p-6 rounded-[2rem] transition-all duration-300"
        >
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 overflow-hidden shadow-sm">
                {review.user?.avatar ? (
                  <img src={review.user.avatar} alt="User" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-primary font-black text-xs">
                    {review.user?.firstName?.[0] || review.user?.name?.[0] || <User size={16} />}
                  </span>
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-sm text-foreground">
                    {review.user?.firstName || review.userId?.firstName || 'Community'} {review.user?.lastName || review.userId?.lastName || 'Member'}
                  </h4>
                  {(review.user?.isExpert || review.helpfulVotes > 5) && (
                    <div className="flex items-center gap-0.5 bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tighter border border-amber-200">
                      <Sparkles size={10} className="fill-amber-700" />
                      Expert
                    </div>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground flex items-center gap-1 font-medium underline decoration-primary/20 underline-offset-2 italic">
                  {getTimeAgo(review.createdAt)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-0.5 bg-yellow-50 px-2 py-1 rounded-full border border-yellow-100">
              <Star size={12} className="fill-yellow-400 text-yellow-400" />
              <span className="text-xs font-bold text-yellow-700">{review.overallRating}</span>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-base leading-tight tracking-tight group-hover:text-primary transition-colors">
              {review.review?.title || 'Accessibility Experience'}
            </h4>
            <p className="text-sm text-muted-foreground leading-relaxed line-clamp-4 group-hover:line-clamp-none transition-all duration-500">
              {review.review?.text || 'No description provided.'}
            </p>
          </div>

          {editingReviewId === review._id && (
            <div className="mt-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-3">
              <Input
                value={editForm.review.title}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    review: { ...prev.review, title: e.target.value },
                  }))
                }
                placeholder="Review title"
                className="bg-white"
              />
              <Textarea
                value={editForm.review.text}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    review: { ...prev.review, text: e.target.value },
                  }))
                }
                placeholder="Update your experience"
                rows={4}
                className="bg-white"
              />
              <div className="grid grid-cols-2 gap-2 text-xs">
                {['wheelchair', 'visual', 'hearing', 'cognitive'].map((cat) => (
                  <label key={cat} className="flex items-center justify-between rounded-xl border bg-white px-3 py-2 font-semibold capitalize">
                    {cat}
                    <input
                      type="number"
                      min="0"
                      max="5"
                      value={editForm.categoryRatings?.[cat] ?? 0}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          categoryRatings: {
                            ...prev.categoryRatings,
                            [cat]: Number(e.target.value || 0),
                          },
                        }))
                      }
                      className="w-12 rounded border px-1 py-0.5 text-right"
                    />
                  </label>
                ))}
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={cancelEdit} disabled={savingEdit}>Cancel</Button>
                <Button size="sm" onClick={() => submitEdit(review._id)} disabled={savingEdit}>
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-6">
            {getFeaturesToRender(review).map((feature) => {
              const customFeatureRatings = getCustomFeatureRatings(review);
              const value = feature.type === 'custom'
                ? Number(customFeatureRatings[feature.id] || 0)
                : Number(review?.categoryRatings?.[feature.id] || 0);

              return (
              <div key={`${feature.type}-${feature.id}`} className="rounded-3xl border border-border/50 bg-slate-50 p-3 min-h-[86px] shadow-sm">
                <span className="block text-[10px] font-black uppercase tracking-[0.35em] text-muted-foreground/80 mb-2">
                  {feature.label}
                </span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={14}
                      className={s <= value ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground/20'}
                    />
                  ))}
                </div>
              </div>
              );
            })}
          </div>

          <div className="mt-8 pt-4 border-t border-dashed border-border/60 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleHelpful(review._id)}
              className="h-8 px-3 rounded-full text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground hover:text-primary hover:bg-primary/5 transition-colors"
            >
              <ThumbsUp size={14} className="mr-1" />
              Helpful ({review.helpfulVotes || 0})
            </Button>

            <div className="flex flex-wrap gap-2 items-center justify-end">
              {canManageReview(review) && editingReviewId !== review._id && (
                <>
                  <Button size="sm" variant="outline" className="h-8 px-3 rounded-full text-[10px] uppercase" onClick={() => beginEdit(review)}>
                    Edit
                  </Button>
                  <Button size="sm" variant="destructive" className="h-8 px-3 rounded-full text-[10px] uppercase" onClick={() => submitDelete(review._id)}>
                    Delete
                  </Button>
                </>
              )}

              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleReport(review._id)}
                className="h-8 px-3 rounded-full text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors group/report"
              >
                <Flag size={14} className="mr-1 group-hover/report:fill-destructive" />
                Report
              </Button>
            </div>

            {review.review?.photos?.length > 0 && (
              <div className="flex gap-2">
                {review.review.photos.map((p, idx) => {
                  const baseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5002/api/v1').replace(/\/api\/v1$/, '');
                  const photoUrl = p.startsWith('http') ? p : `${baseUrl}${p}`;

                  return (
                    <div
                      key={idx}
                      className="h-12 w-12 rounded-xl border-2 border-white shadow-sm ring-1 ring-primary/5 bg-muted overflow-hidden cursor-pointer hover:scale-110 transition-transform"
                      onClick={() => (onImageClick ? onImageClick(photoUrl) : window.open(photoUrl, '_blank'))}
                    >
                      <img
                        src={photoUrl}
                        alt="Review Insight"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          e.target.src = 'https://via.placeholder.com/100?text=Photo';
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
