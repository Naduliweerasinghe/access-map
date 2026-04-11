import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { 
  MessageCircle, 
  Heart, 
  Send, 
  ChevronDown, 
  Plus, 
  MessageSquare, 
  Link2, 
  User, 
  Star, 
  MapPin, 
  Sparkles, 
  Loader2,
  Award,
  TrendingUp,
  Clock
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";
import {
  addCommunityComment,
  addCommunityReply,
  getCommunityFeed,
  toggleCommunityLike,
  voteCommunityPoll,
} from "@/services/communityService";
import { getAllReviews } from "@/services/reviewService";
import { useAuth } from "@/context/authContext";
import CreatePost from "./CreatePost";
import { ReviewList } from "@/components/discovery/ReviewList";

const formatAgo = (date) => {
  if (!date) return "";
  const ms = new Date() - new Date(date);
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

export default function Community() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  
  const [posts, setPosts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab ] = useState('all'); // 'all', 'reviews', 'discussions'
  const [likeLoading, setLikeLoading] = useState({});
  const [commentDrafts, setCommentDrafts] = useState({});
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyOpen, setReplyOpen] = useState({});
  const [commentOpen, setCommentOpen] = useState({});
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [feedRes, reviewsRes] = await Promise.all([
        getCommunityFeed(),
        getAllReviews()
      ]);
      setPosts(feedRes.data.data || []);
      setReviews(reviewsRes.data.data || []);
    } catch (error) {
      console.error(error);
      toast.error("Could not sync community activity.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const mergedActivity = useMemo(() => {
    // Label types and merge
    const normalizedPosts = posts.map(p => ({ ...p, activityType: 'discussion' }));
    const normalizedReviews = reviews.map(r => ({ ...r, activityType: 'review' }));
    
    let combined = [...normalizedPosts, ...normalizedReviews];

    // Filter by tab
    if (activeTab === 'reviews') combined = normalizedReviews;
    if (activeTab === 'discussions') combined = normalizedPosts;

    return combined.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [posts, reviews, activeTab]);

  const stats = useMemo(() => {
    return {
       total: mergedActivity.length,
       experts: reviews.filter(r => r.user?.isExpert).length,
       helpful: reviews.reduce((acc, curr) => acc + (curr.helpfulCount || 0), 0)
    };
  }, [mergedActivity, reviews]);

  // Existing Community Logic
  const setComment = (postId, value) => setCommentDrafts((prev) => ({ ...prev, [postId]: value }));
  const setReply = (commentId, value) => setReplyDrafts((prev) => ({ ...prev, [commentId]: value }));
  const toggleComments = (postId) => setCommentOpen((prev) => ({ ...prev, [postId]: !prev[postId] }));

  const submitLike = async (postId) => {
    if (!isAuthenticated) {
      toast.error("Please log in to like posts.");
      return;
    }

    setLikeLoading((prev) => ({ ...prev, [postId]: true }));
    try {
      await toggleCommunityLike(postId);
      const uid = user?._id || user?.id;
      
      // Update local state for immediate feedback
      setPosts((prev) =>
        prev.map((post) => {
          if (post._id !== postId) return post;

          const alreadyLiked = post.likes?.some((like) =>
            (like?._id || like || "").toString() === uid?.toString()
          );

          const nextLikes = alreadyLiked
            ? (post.likes || []).filter(
                (like) => (like?._id || like || "").toString() !== uid?.toString()
              )
            : [...(post.likes || []), uid];

          return { ...post, likes: nextLikes };
        })
      );
      
      // Also potentially update reviews if they share the same like endpoint (though they usually use toggleHelpful)
      // For now, most activities in Community feed that are 'discussions' use this.
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Could not update like status.");
    } finally {
      setLikeLoading((prev) => ({ ...prev, [postId]: false }));
    }
  };

  const submitPollVote = async (postId, optionIndex) => {
    if (!isAuthenticated) return toast.error("Please log in to vote.");
    try {
      await voteCommunityPoll(postId, optionIndex);
      await fetchData();
    } catch (error) { toast.error("Vote failed."); }
  };

  const getPollSelection = (post) => {
    if (!user || !post.poll?.options?.length) return -1;
    const uid = user._id || user.id;
    return post.poll.options.findIndex((option) =>
      option.voters?.some((voter) => voter?.toString() === uid?.toString())
    );
  };

  const submitComment = async (postId) => {
    if (!isAuthenticated) return toast.error("Please log in.");
    const text = (commentDrafts[postId] || "").trim();
    if (!text) return toast.error("Empty comment.");
    try {
      await addCommunityComment(postId, text);
      setCommentDrafts(p => ({ ...p, [postId]: "" }));
      await fetchData();
    } catch (e) { toast.error("Post failed."); }
  };

  const submitReply = async (postId, commentId) => {
    const text = (replyDrafts[commentId] || "").trim();
    if (!text) return;
    try {
      await addCommunityReply(postId, commentId, text);
      setReplyDrafts(p => ({ ...p, [commentId]: "" }));
      setReplyOpen(p => ({ ...p, [commentId]: false }));
      await fetchData();
    } catch (e) { toast.error("Reply failed."); }
  };

  const isLiked = (post) => {
    if (!user || !post.likes) return false;
    const uid = user._id || user.id;
    return post.likes.some((like) => (like?._id || like || "").toString() === uid.toString());
  };

  return (
    <div className="min-h-screen bg-[#fcfdfe]">
      {/* Header / Stats Overlay */}
      <div className="bg-white border-b sticky top-0 z-40 backdrop-blur-md bg-white/80">
        <div className="max-w-5xl mx-auto px-6 py-6 space-y-4">
           <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              <div className="space-y-1">
                 <h1 className="text-3xl font-black tracking-tight flex items-center gap-3 text-slate-900">
                   <Sparkles className="text-primary" />
                   Campus Pulse
                 </h1>
                 <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{stats.total} Active Stories & Discussions</p>
              </div>
              
              <div className="flex gap-2">
                 <div className="bg-muted/50 rounded-2xl px-4 py-2 text-center border">
                    <div className="text-sm font-black text-slate-900">{stats.experts}</div>
                    <div className="text-[8px] font-bold uppercase text-muted-foreground">Experts</div>
                 </div>
                 <div className="bg-primary/5 rounded-2xl px-4 py-2 text-center border border-primary/10">
                    <div className="text-sm font-black text-primary">{stats.helpful}</div>
                    <div className="text-[8px] font-bold uppercase text-primary/60">Helpfuls</div>
                 </div>
              </div>
           </div>

           {/* Tab Navigation */}
           <div className="flex items-center gap-1 bg-muted/30 p-1.5 rounded-full w-fit border">
              {[
                { id: 'all', label: 'All Feed', icon: ActivityIcon },
                { id: 'reviews', label: 'Accessibility', icon: Star },
                { id: 'discussions', label: 'Discussions', icon: MessageSquare }
              ].map(tab => (
                <Button
                  key={tab.id}
                  variant={activeTab === tab.id ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-full h-10 px-6 font-bold uppercase text-[10px] gap-2 transition-all ${activeTab === tab.id ? 'shadow-lg shadow-primary/20' : ''}`}
                >
                  {tab.icon && <tab.icon size={14} />}
                  {tab.label}
                </Button>
              ))}
           </div>
        </div>
      </div>
    <>
      <main className="min-h-screen bg-background text-foreground">
        <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
          {loading ? (
            <div className="flex justify-center py-20">
              <Spinner className="h-12 w-12 text-primary" />
            </div>
          ) : sortedPosts.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-10 text-center text-muted-foreground">
              No community posts yet. Be the first to share your accessibility story.
            </div>
          ) : (
            <div className="space-y-5">
              {sortedPosts.map((post) => (
                <Card key={post._id} className="bg-card">
                  <CardHeader className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div>
                      <CardTitle className="text-lg font-bold text-foreground">{post.title || "Untitled post"}</CardTitle>
                      <CardDescription className="text-sm sm:text-base">
                        {renderUser(post.author)} • {formatAgo(post.createdAt)}
                        {post.place ? ` • ${post.place}` : ""}
                      </CardDescription>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <button
                        type="button"
                        onClick={() => submitLike(post._id)}
                        disabled={Boolean(likeLoading[post._id])}
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition ${isLiked(post) ? "bg-emerald-100 text-emerald-700" : "bg-muted hover:bg-muted/80 text-foreground"} ${likeLoading[post._id] ? "cursor-not-allowed opacity-70" : ""}`}
                      >
                        <Heart className="h-4 w-4" />
                        {isLiked(post) ? "Unlike" : "Like"}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleComments(post._id)}
                        className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground transition hover:bg-muted"
                      >
                        <MessageCircle className="h-4 w-4" />
                        {post.comments?.length || 0} comments
                      </button>
                    </div>
                  </CardHeader>

      <main className="max-w-4xl mx-auto px-6 py-12 space-y-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4 opacity-50">
             <Loader2 className="animate-spin text-primary" size={40} />
             <p className="text-[10px] font-black uppercase tracking-widest animate-pulse">Syncing Campus Pulse...</p>
          </div>
        ) : mergedActivity.length === 0 ? (
          <div className="bg-white border-2 border-dashed rounded-[3rem] p-20 text-center">
             <MessageSquare size={48} className="mx-auto text-muted-foreground/20 mb-4" />
             <h3 className="text-xl font-black">Everything is quiet.</h3>
             <p className="text-sm text-muted-foreground mt-2">Be the first to share an accessibility insight or start a discussion!</p>
          </div>
        ) : (
          <div className="space-y-8">
            {mergedActivity.map((item) => (
              <div key={item._id} className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                {item.activityType === 'review' ? (
                  /* RENDER ACCESSIBILITY REVIEW */
                  <div className="group bg-white border rounded-[3rem] overflow-hidden transition-all hover:shadow-2xl hover:shadow-primary/5 hover:-translate-y-1">
                     <div className="p-8 space-y-6">
                        <div className="flex justify-between items-start">
                           <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-600">
                                 {item.user?.isExpert ? <Award size={24} /> : <User size={24} />}
                              </div>
                              <div>
                                 <h4 className="font-bold text-slate-900 leading-none">
                                    {item.user?.name || "Community Member"}
                                    {item.user?.isExpert && <Badge className="ml-2 bg-amber-100 text-amber-700 hover:bg-amber-100 border-none text-[8px] h-4 font-black px-1 uppercase whitespace-nowrap">Expert Contributor</Badge>}
                                 </h4>
                                 <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-1.5 flex items-center gap-1">
                                    <Clock size={10} /> {formatAgo(item.createdAt)}
                                 </p>
                              </div>
                           </div>
                           <div 
                              onClick={() => navigate(`/places?id=${item.locationId}`)}
                              className="flex items-center gap-2 bg-primary/5 px-4 py-2 rounded-2xl cursor-pointer hover:bg-primary/10 transition-colors border border-primary/5"
                           >
                              <MapPin size={14} className="text-primary" />
                              <span className="text-[10px] font-black uppercase text-primary truncate max-w-[120px]">{item.locationName}</span>
                           </div>
                        </div>

                        <div className="bg-slate-50/50 rounded-[2.5rem] p-2 border border-slate-100/50 transition-colors group-hover:bg-slate-50">
                          <ReviewList reviews={[item]} loading={false} onChanged={fetchData} />
                        </div>

                        <div className="flex items-center justify-start gap-4 px-2">
                           <div className="flex items-center gap-1.5 text-blue-500 bg-blue-50/50 px-4 py-2 rounded-full border border-blue-100/50">
                              <Heart size={14} className={item.helpfulCount > 0 ? "fill-primary text-primary" : ""} />
                              <span className="text-xs font-black">{item.helpfulCount || 0} Helpful</span>
                           </div>
                           <Button 
                              variant="ghost" 
                              onClick={() => navigate(`/places?id=${item.locationId}`)}
                              className="rounded-full text-[10px] font-black uppercase text-muted-foreground hover:text-primary transition-colors"
                           >
                              See Location context
                           </Button>
                        </div>
                     </div>
                  </div>
                ) : (
                  /* RENDER REGULAR DISCUSSION POST (Existing Logic) */
                  <Card className="rounded-[3rem] overflow-hidden border transition-all hover:shadow-2xl hover:shadow-primary/5 group">
                    <CardHeader className="p-8 flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                      <div className="flex items-center gap-4">
                         <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                            <MessageCircle size={24} />
                         </div>
                         <div>
                            <CardTitle className="text-xl font-bold text-slate-900">{item.title || "Campus Bulletin"}</CardTitle>
                            <CardDescription className="text-xs font-bold uppercase tracking-widest text-muted-foreground mt-1">
                              {item.author?.name || "Member"} • {formatAgo(item.createdAt)}
                              {item.place ? ` • @${item.place}` : ""}
                            </CardDescription>
                         </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => submitLike(item._id)}
                          disabled={Boolean(likeLoading[item._id])}
                          className={`inline-flex h-11 items-center gap-2 rounded-2xl px-5 text-xs font-black uppercase transition-all ${isLiked(item) ? "bg-emerald-100 text-emerald-700 font-black border-emerald-200" : "bg-muted/50 hover:bg-muted text-muted-foreground border"} ${likeLoading[item._id] ? "opacity-50 cursor-not-allowed" : ""}`}
                        >
                          {likeLoading[item._id] ? <Loader2 className="animate-spin h-3 w-3" /> : <Heart size={14} className={isLiked(item) ? "fill-current" : ""} />}
                          {item.likes?.length || 0}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleComments(item._id)}
                          className="inline-flex h-11 items-center gap-2 rounded-2xl border bg-white px-5 text-xs font-black uppercase text-muted-foreground transition hover:bg-muted"
                        >
                          <MessageSquare size={14} />
                          {item.comments?.length || 0}
                        </button>
                      </div>
                    </CardHeader>

                    <CardContent className="px-8 pb-8 space-y-6">
                      <div className="text-slate-600 leading-relaxed font-medium">
                        {item.postType === "Link" ? (
                           <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-200/50 space-y-2">
                             <div className="flex items-center gap-2 text-primary">
                                <Link2 size={16} />
                                <span className="text-[10px] font-black uppercase">Shared Link</span>
                             </div>
                             <a href={item.url} target="_blank" className="text-sm font-bold text-primary hover:underline break-all block">{item.url}</a>
                             <p className="text-sm">{item.description}</p>
                           </div>
                        ) : item.postType === "Poll" ? (
                          <div className="space-y-4 bg-primary/5 p-6 rounded-[2rem] border border-primary/10">
                             <p className="font-bold text-primary">{item.poll?.question}</p>
                             <div className="space-y-2">
                               {item.poll?.options?.map((opt, i) => {
                                  const total = item.poll.options.reduce((s, o) => s + (o.votes || 0), 0);
                                  const percent = total > 0 ? Math.round((opt.votes/total)*100) : 0;
                                  const voted = getPollSelection(item) === i;
                                  return (
                                    <button 
                                      key={i} 
                                      onClick={() => submitPollVote(item._id, i)}
                                      className={`w-full p-4 rounded-2xl border text-left flex justify-between items-center transition-all ${voted ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' : 'bg-white border-slate-100 hover:border-primary/40'}`}
                                    >
                                       <span className="text-sm font-bold">{opt.label}</span>
                                       <span className="text-xs opacity-60 font-black">{percent}%</span>
                                    </button>
                                  )
                               })}
                             </div>
                          </div>
                        ) : (
                          <p className="text-lg whitespace-pre-wrap">{item.description}</p>
                        )}
                      </div>

                      {item.images?.length > 0 && (
                        <div className="overflow-hidden rounded-[2.5rem] border shadow-sm">
                           <img
                              src={typeof item.images[0] === 'string' ? item.images[0] : item.images[0].url}
                              alt="Post media"
                              className="w-full h-[400px] object-cover transition-transform hover:scale-105 duration-700"
                           />
                        </div>
                      )}

                      {/* Comments section */}
                      {commentOpen[item._id] && (
                        <div className="pt-6 border-t space-y-4">
                           <div className="space-y-4">
                              {item.comments?.map(comment => (
                                <div key={comment._id} className="bg-slate-50/50 p-4 rounded-[1.8rem] space-y-1">
                                   <div className="flex justify-between items-center">
                                      <span className="text-xs font-black text-slate-900 uppercase">{comment.user?.name}</span>
                                      <span className="text-[10px] text-muted-foreground font-bold">{formatAgo(comment.createdAt)}</span>
                                   </div>
                                   <p className="text-sm text-slate-600">{comment.content}</p>
                                </div>
                              ))}
                           </div>
                           
                           <div className="relative pt-2">
                              <textarea 
                                className="w-full bg-white border rounded-[2rem] p-4 pr-14 text-sm outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-none font-medium"
                                rows={1}
                                placeholder="Add a comment..."
                                value={commentDrafts[item._id] || ""}
                                onChange={(e) => setComment(item._id, e.target.value)}
                              />
                              <Button 
                                size="icon" 
                                className="absolute right-2 bottom-2 rounded-full h-10 w-10 shadow-lg"
                                onClick={() => submitComment(item._id)}
                              >
                                <Send size={18} />
                              </Button>
                           </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Floating Action Buttons */}
      <div className="fixed right-8 bottom-8 z-50 flex flex-col gap-4">
        <Button
          size="icon"
          className="h-16 w-16 rounded-[2rem] bg-white border border-slate-200 text-slate-900 shadow-2xl hover:bg-slate-50 transition-all hover:-translate-y-1 group"
          onClick={() => navigate('/community/profile')}
        >
          <User className="h-6 w-6 group-hover:scale-110 transition-transform" />
        </Button>
        <Button
          size="icon"
          className="h-16 w-16 rounded-[2rem] bg-primary text-white shadow-2xl shadow-primary/40 transition-all hover:scale-110 active:scale-95"
          onClick={() => setIsCreateOpen(true)}
        >
          <Plus className="h-8 w-8" />
        </Button>
      </div>

      <CreatePost
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onPostCreated={() => {
           fetchData();
           setIsCreateOpen(false);
        }}
      />
    </div>
  );
}

const ActivityIcon = ({ size, className }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="3" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
  </svg>
);
