import React, { useState, useEffect, useMemo } from 'react';
import { 
  Award, 
  MapPin, 
  Star, 
  TrendingUp, 
  MessageSquare, 
  ChevronRight,
  ShieldCheck,
  Target,
  Zap,
  Clock,
  ThumbsUp,
  AlertCircle,
  Loader2,
  Sparkles
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/context/authContext';
import { getAllReviews } from '@/services/reviewService';
import { useNavigate } from 'react-router-dom';

/**
 * Expert Dashboard Page
 * Displays user's contribution history, points, levels, and badges.
 * Uses real-time gamification data from the backend.
 */
export default function ExpertDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [userActivity, setUserActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  // Sync with backend activity
  useEffect(() => {
    const fetchUserActivity = async () => {
      setLoading(true);
      try {
        const res = await getAllReviews();
        // Filter for current user's reviews from the global feed
        const myActivity = (res.data.data || []).filter(r => 
          (r.user?._id === user?._id) || (r.userId === user?._id)
        );
        setUserActivity(myActivity);
      } catch (error) {
        console.error("Failed to fetch expert activity", error);
      } finally {
        setLoading(false);
      }
    };
    if (user?._id) fetchUserActivity();
  }, [user]);

  // Use backend gamification stats instead of local calculations
  const stats = useMemo(() => {
    return {
      points: user?.stats?.points || 0,
      level: user?.stats?.level || 'Novice',
      nextLevel: user?.stats?.nextLevel || 'Contributor',
      progress: user?.stats?.progress || 0,
      badges: user?.stats?.badges || [],
      totalReviews: userActivity.length,
      totalHelpful: userActivity.reduce((acc, curr) => acc + (curr.helpfulVotes || 0), 0),
    };
  }, [user, userActivity]);

  const fullName = user?.name || `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || "Community Member";
  const initials = fullName.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);

  // Badge configuration based on keys
  const badgeMap = {
    'welcome_badge': { label: 'Explorer', icon: Zap, color: 'text-blue-600', bg: 'bg-blue-50' },
    'Welcome Explorer': { label: 'Explorer', icon: Zap, color: 'text-blue-600', bg: 'bg-blue-50' },
    'profile_creator': { label: 'Cartographer', icon: MapPin, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    'verified_editor': { label: 'Validator', icon: ShieldCheck, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    'community_verifier': { label: 'Community Star', icon: Sparkles, color: 'text-amber-600', bg: 'bg-amber-50' },
    'centurion': { label: 'Centurion', icon: Award, color: 'text-purple-600', bg: 'bg-purple-50' },
    'trailblazer': { label: 'Trailblazer', icon: TrendingUp, color: 'text-orange-600', bg: 'bg-orange-50' },
    'visionary': { label: 'Visionary', icon: Star, color: 'text-yellow-600', bg: 'bg-yellow-50' },
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-24">
      {/* Premium Hero Section */}
      <div className="bg-white border-b relative overflow-hidden isolate shadow-sm">
        <div className="absolute inset-x-0 bottom-0 -z-10 h-24 bg-gradient-to-t from-[#f8fafc] to-transparent" />
        <div className="max-w-6xl mx-auto px-6 pt-20 pb-12">
           <div className="flex flex-col md:flex-row gap-8 items-center md:items-start text-center md:text-left">
              <div className="relative group">
                 <div className="absolute -inset-1 bg-gradient-to-r from-primary to-indigo-600 rounded-full blur opacity-25 group-hover:opacity-40 transition duration-1000 group-hover:duration-200"></div>
                 <Avatar className="w-32 h-32 border-4 border-white shadow-2xl ring-1 ring-black/5">
                    <AvatarImage src={user?.avatar} />
                    <AvatarFallback className="text-3xl font-black bg-slate-950 text-white">{initials}</AvatarFallback>
                 </Avatar>
                 <div className="absolute bottom-1 right-1 bg-primary text-white p-2 rounded-full shadow-lg border-2 border-white ring-2 ring-primary/20 scale-110 active:scale-95 transition-transform">
                    <Award size={20} className="fill-white/20" />
                 </div>
              </div>

              <div className="flex-1 space-y-5">
                 <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-3 justify-center md:justify-start">
                       <h1 className="text-4xl font-black tracking-tight text-slate-900 drop-shadow-sm">{fullName}</h1>
                       <Badge className="bg-primary hover:bg-primary/90 text-white border-none font-black px-4 py-1.5 rounded-full text-[10px] uppercase tracking-widest shadow-lg shadow-primary/20">
                          {stats.level}
                       </Badge>
                    </div>
                    <p className="text-muted-foreground font-bold text-sm flex items-center gap-2 justify-center md:justify-start italic">
                       <ShieldCheck size={14} className="text-indigo-500" />
                       SLIIT Authorized Campus Expert • Contributor since 2024
                    </p>
                 </div>

                 <div className="flex flex-wrap gap-4 justify-center md:justify-start">
                    <div className="bg-white border-2 border-slate-100 px-6 py-3 rounded-3xl shadow-sm hover:border-primary/20 transition-colors group">
                       <div className="text-2xl font-black text-slate-900 group-hover:text-primary transition-colors">{stats.points}</div>
                       <div className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Global Points</div>
                    </div>
                    <div className="bg-white border-2 border-slate-100 px-6 py-3 rounded-3xl shadow-sm hover:border-primary/20 transition-colors group">
                       <div className="text-2xl font-black text-slate-900 group-hover:text-primary transition-colors">{stats.totalReviews}</div>
                       <div className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Reviews</div>
                    </div>
                    <div className="bg-white border-2 border-slate-100 px-6 py-3 rounded-3xl shadow-sm hover:border-primary/20 transition-colors group">
                       <div className="text-2xl font-black text-slate-900 group-hover:text-primary transition-colors">{stats.badges.length}</div>
                       <div className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Badges</div>
                    </div>
                 </div>
              </div>

              <div className="w-full md:w-80 space-y-4 bg-white border border-slate-100 shadow-xl shadow-slate-200/50 p-7 rounded-[3rem]">
                 <div className="flex justify-between items-end">
                    <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Progress to Next Tier</span>
                    <span className="text-xs font-black text-primary bg-primary/5 px-2 py-0.5 rounded-lg">{Math.round(stats.progress)}%</span>
                 </div>
                 <div className="relative h-4 w-full bg-slate-100 rounded-full overflow-hidden border p-0.5">
                    <div 
                      className="h-full bg-gradient-to-r from-primary to-indigo-500 rounded-full transition-all duration-1000 ease-out"
                      style={{ width: `${stats.progress}%` }}
                    />
                 </div>
                 <p className="text-[10px] font-bold text-slate-500 text-center uppercase tracking-widest">
                   Next Peak: <span className="text-primary font-black ml-1">{stats.nextLevel}</span>
                 </p>
              </div>
           </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 mt-12 grid grid-cols-1 lg:grid-cols-3 gap-10">
         {/* Left Column: Contributions */}
         <div className="lg:col-span-2 space-y-8">
            <div className="flex items-center justify-between border-b pb-4 border-slate-200">
               <h2 className="text-2xl font-black flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-2xl">
                    <TrendingUp className="text-primary" size={20} />
                  </div>
                  Contribution Insights
               </h2>
               <div className="bg-slate-900 text-white text-[10px] font-black px-3 py-1.5 rounded-full uppercase tracking-widest">
                 {userActivity.length} Posts
               </div>
            </div>

            {loading ? (
               <div className="flex flex-col items-center justify-center py-24 bg-white rounded-[3.5rem] border-2 border-dashed border-slate-200 gap-5 shadow-inner">
                  <Loader2 className="animate-spin text-primary" size={48} />
                  <p className="text-[11px] font-black uppercase tracking-[.25em] text-slate-400">Synchronizing Vault...</p>
               </div>
            ) : userActivity.length > 0 ? (
               <div className="space-y-6">
                  {userActivity.map((activity) => (
                    <Card key={activity._id} className="rounded-[3rem] border-none shadow-md hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 group overflow-hidden bg-white ring-1 ring-black/5">
                       <CardContent className="p-0">
                          <div className="flex flex-col md:flex-row">
                             <div className="md:w-52 bg-slate-50/50 p-8 flex flex-col justify-between border-r border-slate-100 group-hover:bg-primary/5 transition-colors">
                                <div className="space-y-2">
                                   <div className="flex items-center gap-2 text-primary">
                                      <Star size={18} className="fill-primary" />
                                      <span className="text-2xl font-black">{activity.overallRating}</span>
                                      <span className="text-xs font-bold text-muted-foreground mt-1">/ 5</span>
                                   </div>
                                   <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Your Rating</p>
                                </div>
                                <div className="flex items-center gap-2.5 text-indigo-600 bg-white border border-indigo-100 px-4 py-2 rounded-2xl mt-6 shadow-sm w-fit group-hover:scale-110 transition-transform">
                                   <ThumbsUp size={14} className="fill-indigo-50" />
                                   <span className="text-xs font-black">{activity.helpfulVotes || 0}</span>
                                </div>
                             </div>

                             <div className="flex-1 p-8 space-y-5">
                                <div className="flex justify-between items-start">
                                   <div className="space-y-1">
                                      <h3 className="font-black text-xl text-slate-900 group-hover:text-primary transition-colors">{activity.locationName}</h3>
                                      <div className="flex items-center gap-2 text-muted-foreground">
                                         <MapPin size={14} />
                                         <span className="text-[11px] font-bold uppercase tracking-tight">{activity.address}</span>
                                      </div>
                                   </div>
                                   <Badge variant="outline" className="text-[9px] font-black uppercase px-3 py-1 rounded-full border-primary/20 text-primary bg-primary/5">Story</Badge>
                                </div>

                                <p className="text-[15px] text-slate-600 leading-relaxed font-medium line-clamp-3">
                                  {activity.review?.text || "Shared an accessibility update for this location."}
                                </p>

                                <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                                   <div className="flex items-center gap-2 text-slate-400">
                                      <Clock size={14} />
                                      <span className="text-[10px] font-bold uppercase tracking-widest">{new Date(activity.createdAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                                   </div>
                                   <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="rounded-full text-[10px] font-black uppercase tracking-widest text-primary hover:bg-primary/5 hover:px-6 transition-all"
                                    onClick={() => navigate(`/places?id=${activity.locationId}`)}
                                   >
                                      Visit Registry <ChevronRight size={14} className="ml-1" />
                                   </Button>
                                </div>
                             </div>
                          </div>
                       </CardContent>
                    </Card>
                  ))}
               </div>
            ) : (
               <Card className="rounded-[4rem] border-dashed border-2 border-slate-200 p-24 text-center bg-white shadow-inner">
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Target size={40} className="text-slate-300" />
                  </div>
                  <h3 className="text-2xl font-black text-slate-900">Adventure awaits.</h3>
                  <p className="text-slate-500 mt-3 font-medium text-sm">Contribute to the map to unlock your first expert badges.</p>
                  <Button 
                    className="mt-8 rounded-full px-10 py-6 text-xs font-black uppercase tracking-[.2em] shadow-xl shadow-primary/20"
                    onClick={() => navigate('/places')}
                  >
                    Launch Core Map
                  </Button>
               </Card>
            )}
         </div>

         {/* Right Column: Badges & Rewards */}
         <div className="space-y-10">
            <div className="space-y-6">
              <h2 className="text-2xl font-black flex items-center gap-3">
                 <div className="p-2 bg-amber-100 rounded-2xl">
                   <Award className="text-amber-600" size={20} />
                 </div>
                 Your Awards
              </h2>

              <Card className="rounded-[3rem] border-none shadow-xl overflow-hidden bg-white ring-1 ring-black/5">
                 <div className="bg-gradient-to-r from-amber-500 to-orange-500 py-4 px-8 text-center">
                    <span className="text-[10px] font-black uppercase tracking-[.3em] text-white/90">Verification Proof</span>
                 </div>
                 <CardContent className="p-8">
                    {stats.badges.length > 0 ? (
                      <div className="grid grid-cols-2 gap-5">
                        {stats.badges.map((badgeKey, i) => {
                          const config = badgeMap[badgeKey] || { label: badgeKey, icon: Award, color: 'text-slate-600', bg: 'bg-slate-50' };
                          const Icon = config.icon;
                          
                          return (
                            <div key={i} className={`flex flex-col items-center justify-center p-6 rounded-[2rem] border-2 border-white shadow-sm transition-all hover:scale-105 active:scale-95 cursor-default ${config.bg}`}>
                               <div className={`p-3 rounded-2xl bg-white shadow-sm mb-3 ${config.color}`}>
                                 <Icon size={24} className="fill-current/10" />
                               </div>
                               <span className="text-[10px] font-black uppercase text-center leading-tight tracking-tighter text-slate-900">{config.label}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-10 opacity-30">
                        <Award size={40} className="mx-auto mb-3" />
                        <p className="text-[10px] font-black uppercase">No badges earned</p>
                      </div>
                    )}
                    
                    <div className="mt-8 p-5 bg-slate-50 rounded-2xl border border-slate-100 italic text-[11px] text-slate-500 font-medium text-center">
                      "Badges are social proof of your commitment to campus accessibility."
                    </div>
                 </CardContent>
              </Card>
            </div>

            <Card className="rounded-[3rem] border-none shadow-xl bg-slate-900 text-white relative overflow-hidden group">
               <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-150 transition-transform duration-1000">
                  <Sparkles size={120} />
               </div>
               <CardContent className="p-10 space-y-6 relative z-10">
                  <div className="space-y-2">
                    <p className="text-[10px] font-black text-primary uppercase tracking-[.3em]">Expert Growth</p>
                    <h3 className="text-xl font-black leading-tight">Maximize your contribution score.</h3>
                  </div>
                  
                  <div className="space-y-4">
                     <div className="flex items-start gap-4 p-4 bg-white/5 rounded-2xl border border-white/10">
                        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                          <ImageIcon size={16} className="text-primary" />
                        </div>
                        <p className="text-xs font-medium text-slate-300 leading-relaxed">
                          Adding photos to reviews increases point yield by <span className="text-white font-black">2.5x</span>.
                        </p>
                     </div>
                     <div className="flex items-start gap-4 p-4 bg-white/5 rounded-2xl border border-white/10">
                        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                          <CheckSquare size={16} className="text-primary" />
                        </div>
                        <p className="text-xs font-medium text-slate-300 leading-relaxed">
                          Verifying community tags builds your <span className="text-white font-black">Trust Score</span>.
                        </p>
                     </div>
                  </div>

                  <Button 
                    className="w-full rounded-2xl h-14 font-black uppercase text-xs tracking-[.2em] bg-white text-slate-950 hover:bg-primary hover:text-white transition-all shadow-2xl shadow-black/50"
                    onClick={() => navigate('/places')}
                  >
                     Explore Map
                  </Button>
               </CardContent>
            </Card>
         </div>
      </div>
    </div>
  );
}

// Add missing icon
function CheckSquare(props) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 11 12 14 22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  )
}
