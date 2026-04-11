import React, { useState, useEffect, useMemo } from 'react';
import { 
  Award, 
  MapPin, 
  Star, 
  TrendingUp, 
  MessageSquare, 
  Image as ImageIcon,
  ChevronRight,
  ShieldCheck,
  Target,
  Zap,
  Clock,
  ThumbsUp,
  AlertCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/context/authContext';
import { getAllReviews } from '@/services/reviewService';
import { useNavigate } from 'react-router-dom';

export default function ExpertDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [userActivity, setUserActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserActivity = async () => {
      setLoading(true);
      try {
        const res = await getAllReviews();
        // Filter for current user's reviews
        const myActivity = (res.data.data || []).filter(r => r.user?._id === user?._id || r.userId === user?._id);
        setUserActivity(myActivity);
      } catch (error) {
        console.error("Failed to fetch expert activity", error);
      } finally {
        setLoading(false);
      }
    };
    if (user?._id) fetchUserActivity();
  }, [user]);

  const stats = useMemo(() => {
    const totalReviews = userActivity.length;
    const totalHelpful = userActivity.reduce((acc, curr) => acc + (curr.helpfulCount || 0), 0);
    const photosShared = userActivity.reduce((acc, curr) => acc + (curr.review?.photos?.length || 0), 0);
    
    // Points logic: 50 per review, 10 per helpful vote, 20 per photo
    const points = (totalReviews * 50) + (totalHelpful * 10) + (photosShared * 20);
    
    // Tier logic
    let tier = "Explorer";
    let progress = (points / 500) * 100;
    let nextTier = "Guide";
    
    if (points >= 2000) { 
      tier = "Guardian"; 
      progress = 100; 
      nextTier = "Max Tier"; 
    } else if (points >= 1000) { 
      tier = "Expert"; 
      progress = ((points - 1000) / 1000) * 100; 
      nextTier = "Guardian"; 
    } else if (points >= 500) { 
      tier = "Guide"; 
      progress = ((points - 500) / 500) * 100; 
      nextTier = "Expert"; 
    }

    return { totalReviews, totalHelpful, points, tier, nextTier, progress, photosShared };
  }, [userActivity]);

  const fullName = user?.name || `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || "User";
  const initials = fullName.split(' ').map(n => n[0]).join('').toUpperCase();

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-24">
      {/* Premium Hero Section */}
      <div className="bg-white border-b relative overflow-hidden isolate">
        <div className="absolute inset-x-0 bottom-0 -z-10 h-24 bg-gradient-to-t from-[#f8fafc] to-transparent" />
        <div className="max-w-6xl mx-auto px-6 pt-20 pb-12">
           <div className="flex flex-col md:flex-row gap-8 items-center md:items-start text-center md:text-left">
              <div className="relative group">
                 <div className="absolute -inset-1 bg-gradient-to-r from-primary to-blue-600 rounded-full blur opacity-25 group-hover:opacity-40 transition duration-1000 group-hover:duration-200"></div>
                 <Avatar className="w-32 h-32 border-4 border-white shadow-2xl">
                    <AvatarImage src={user?.avatar} />
                    <AvatarFallback className="text-3xl font-black bg-primary/10 text-primary">{initials}</AvatarFallback>
                 </Avatar>
                 <div className="absolute bottom-1 right-1 bg-primary text-white p-2 rounded-full shadow-lg border-2 border-white">
                    <ShieldCheck size={20} />
                 </div>
              </div>

              <div className="flex-1 space-y-4">
                 <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-3 justify-center md:justify-start">
                       <h1 className="text-4xl font-black tracking-tight text-slate-900">{fullName}</h1>
                       <Badge className="bg-primary/10 text-primary border-none font-black px-4 py-1 rounded-full text-xs uppercase tracking-widest">
                          {stats.tier}
                       </Badge>
                    </div>
                    <p className="text-muted-foreground font-medium">SLIIT Accessibility Expert • Member since 2024</p>
                 </div>

                 <div className="flex flex-wrap gap-4 justify-center md:justify-start">
                    <div className="bg-slate-50 border px-6 py-2 rounded-2xl">
                       <div className="text-xl font-black text-slate-900">{stats.points}</div>
                       <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Total Points</div>
                    </div>
                    <div className="bg-slate-50 border px-6 py-2 rounded-2xl">
                       <div className="text-xl font-black text-slate-900">{stats.totalReviews}</div>
                       <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Reviews</div>
                    </div>
                    <div className="bg-slate-50 border px-6 py-2 rounded-2xl">
                       <div className="text-xl font-black text-slate-900">{stats.totalHelpful}</div>
                       <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Helpful Votes</div>
                    </div>
                 </div>
              </div>

              <div className="w-full md:w-72 space-y-3 bg-white border shadow-sm p-6 rounded-[2.5rem]">
                 <div className="flex justify-between items-end">
                    <span className="text-xs font-black uppercase text-muted-foreground">Level Up Progress</span>
                    <span className="text-xs font-black text-primary">{Math.round(stats.progress)}%</span>
                 </div>
                 <Progress value={stats.progress} className="h-3 rounded-full" />
                 <p className="text-[10px] font-bold text-slate-500 text-center uppercase tracking-tighter">
                   Next Level: <span className="text-primary font-black">{stats.nextTier}</span>
                 </p>
              </div>
           </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 mt-12 grid grid-cols-1 lg:grid-cols-3 gap-8">
         {/* Left Column: Contributions */}
         <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center justify-between">
               <h2 className="text-xl font-black flex items-center gap-2">
                  <TrendingUp className="text-primary" />
                  Your Contribution History
               </h2>
               <span className="text-xs font-bold text-muted-foreground">{userActivity.length} Total Activities</span>
            </div>

            {loading ? (
               <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[3rem] border border-dashed gap-4">
                  <Loader2 className="animate-spin text-primary" size={40} />
                  <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Scanning History...</p>
               </div>
            ) : userActivity.length > 0 ? (
               <div className="space-y-4">
                  {userActivity.map((activity) => (
                    <Card key={activity._id} className="rounded-[2.5rem] border-none shadow-sm hover:shadow-xl transition-all group overflow-hidden bg-white">
                       <CardContent className="p-0">
                          <div className="flex flex-col md:flex-row">
                             <div className="md:w-48 bg-slate-50 p-6 flex flex-col justify-between border-r">
                                <div className="space-y-1">
                                   <div className="flex items-center gap-1.5 text-primary">
                                      <Star size={14} className="fill-current" />
                                      <span className="text-lg font-black">{activity.overallRating}/5</span>
                                   </div>
                                   <p className="text-[10px] font-black uppercase text-muted-foreground tracking-tighter">Your Score</p>
                                </div>
                                <div className="flex items-center gap-2 text-blue-500 bg-blue-50 px-3 py-1.5 rounded-full mt-4 w-fit">
                                   <ThumbsUp size={12} className="fill-current" />
                                   <span className="text-[10px] font-black uppercase">{activity.helpfulCount || 0}</span>
                                </div>
                             </div>

                             <div className="flex-1 p-6 space-y-4">
                                <div className="flex justify-between items-start">
                                   <div className="space-y-1">
                                      <h3 className="font-black text-lg text-slate-900">{activity.locationName}</h3>
                                      <div className="flex items-center gap-1.5 text-muted-foreground">
                                         <MapPin size={12} />
                                         <span className="text-[10px] font-bold uppercase">{activity.address}</span>
                                      </div>
                                   </div>
                                   <Badge variant="outline" className="text-[9px] font-black uppercase py-1 border-primary/20 text-primary">Review</Badge>
                                </div>

                                <p className="text-sm text-slate-600 line-clamp-2 italic font-medium">"{activity.review?.text}"</p>

                                <div className="flex items-center justify-between pt-2">
                                   <div className="flex items-center gap-2">
                                      <Clock size={14} className="text-muted-foreground" />
                                      <span className="text-[10px] font-bold text-muted-foreground uppercase">{new Date(activity.createdAt).toLocaleDateString()}</span>
                                   </div>
                                   <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="rounded-full text-[10px] font-black uppercase text-primary hover:bg-primary/5"
                                    onClick={() => navigate(`/places?id=${activity.locationId}`)}
                                   >
                                      Visit Place <ChevronRight size={14} className="ml-1" />
                                   </Button>
                                </div>
                             </div>
                          </div>
                       </CardContent>
                    </Card>
                  ))}
               </div>
            ) : (
               <Card className="rounded-[3rem] border-dashed border-2 p-20 text-center bg-white">
                  <Target size={48} className="mx-auto text-muted-foreground/20 mb-4" />
                  <h3 className="text-xl font-black">No activity yet.</h3>
                  <p className="text-slate-500 mt-2">Start reviewing locations to earn points and badges!</p>
                  <Button 
                    className="mt-6 rounded-full px-8"
                    onClick={() => navigate('/places')}
                  >
                    Go to Map
                  </Button>
               </Card>
            )}
         </div>

         {/* Right Column: Badges & Rewards */}
         <div className="space-y-6">
            <h2 className="text-xl font-black flex items-center gap-2">
               <Zap className="text-amber-500" />
               Expert Perks
            </h2>

            <Card className="rounded-[2.5rem] border-none shadow-sm overflow-hidden bg-white">
               <CardHeader className="bg-amber-500/5 border-b border-amber-500/10">
                  <CardTitle className="text-sm font-black uppercase tracking-widest text-amber-700">Digital Badges</CardTitle>
               </CardHeader>
               <CardContent className="p-6 grid grid-cols-2 gap-4">
                  {[
                    { label: 'Fast Starter', icon: Zap, active: true },
                    { label: 'Photo Pro', icon: ImageIcon, active: stats.photosShared >= 5 },
                    { label: 'Popular', icon: ThumbsUp, active: stats.totalHelpful >= 10 },
                    { label: 'Top Guide', icon: Award, active: stats.tier === 'Expert' || stats.tier === 'Guardian' }
                  ].map((badge, i) => (
                    <div key={i} className={`flex flex-col items-center justify-center p-4 rounded-3xl border transition-all ${badge.active ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-100 opacity-40 grayscale'}`}>
                       <badge.icon className={badge.active ? 'text-amber-600' : 'text-slate-400'} size={24} />
                       <span className="text-[10px] font-black uppercase text-center mt-2 leading-tight">{badge.label}</span>
                    </div>
                  ))}
               </CardContent>
            </Card>

            <Card className="rounded-[2.5rem] border-none shadow-sm bg-primary/5 border border-primary/10">
               <CardContent className="p-8 space-y-4">
                  <div className="flex items-start gap-4">
                     <AlertCircle className="text-primary shrink-0" size={24} />
                     <div className="space-y-1">
                        <p className="text-sm font-black text-primary uppercase">Expert Tip</p>
                        <p className="text-xs font-medium text-slate-600 leading-relaxed">
                           "Adding photos to your reviews increases your helpfulness score by 3x. Users trust visual evidence above all else!"
                        </p>
                     </div>
                  </div>
                  <Button 
                    className="w-full rounded-2xl h-12 font-black uppercase text-xs tracking-widest bg-white text-primary border-primary/20 border hover:bg-primary hover:text-white transition-all shadow-lg shadow-primary/5"
                    onClick={() => navigate('/places')}
                  >
                     Earn More Points
                  </Button>
               </CardContent>
            </Card>
         </div>
      </div>
    </div>
  );
}
