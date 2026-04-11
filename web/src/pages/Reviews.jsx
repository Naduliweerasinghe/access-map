import React, { useState, useEffect, useMemo } from 'react';
import { 
  Star, 
  MessageSquare, 
  MapPin, 
  Filter, 
  Sparkles, 
  Loader2, 
  Search,
  TrendingUp,
  Clock,
  Award,
  ChevronRight,
  ThumbsUp,
  ArrowUpDown
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { getAllReviews } from '@/services/reviewService';
import { ReviewList } from '@/components/discovery/ReviewList';
import { useNavigate } from 'react-router-dom';

export default function Reviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest'); // 'newest', 'top-rated', 'most-helpful'
  const [activeFilter, setActiveFilter] = useState('all'); // 'all', 'wheelchair', 'visual'
  
  const navigate = useNavigate();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await getAllReviews();
      setReviews(res.data.data || []);
    } catch (error) {
      console.error('Failed to fetch global reviews', error);
    } finally {
      setLoading(false);
    }
  };

  const processedReviews = useMemo(() => {
    let results = reviews.filter(rev => 
      rev.locationName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rev.review?.text?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rev.review?.title?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // Apply Accessibility Filter
    if (activeFilter !== 'all') {
       results = results.filter(rev => rev.categoryRatings?.[activeFilter] >= 4);
    }

    // Apply Sorting
    return results.sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt) - new Date(a.createdAt);
      if (sortBy === 'top-rated') return (b.overallRating || 0) - (a.overallRating || 0);
      if (sortBy === 'most-helpful') return (b.helpfulCount || 0) - (a.helpfulCount || 0);
      return 0;
    });
  }, [reviews, searchQuery, sortBy, activeFilter]);

  const stats = useMemo(() => {
    if (!reviews.length) return { total: 0, expertReviews: 0, helpfulRatio: '0%' };
    const experts = reviews.filter(r => r.user?.isExpert).length;
    const helpful = reviews.filter(r => (r.helpfulCount || 0) > 0).length;
    return {
       total: reviews.length,
       expertReviews: experts,
       helpfulRatio: `${Math.round((helpful / reviews.length) * 100)}%`
    };
  }, [reviews]);

  return (
    <div className="min-h-screen bg-[#fafbfc] pb-32">
      {/* Dynamic Header */}
      <div className="relative isolate overflow-hidden bg-white/40 backdrop-blur-sm border-b">
        <div className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80">
          <div className="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-primary to-[#9089fc] opacity-10 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]"></div>
        </div>

        <div className="max-w-7xl mx-auto px-6 pt-24 pb-16 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-12">
            <div className="max-w-3xl space-y-6">
              <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest">
                <Sparkles size={14} className="animate-pulse" />
                Community Intel
              </div>
              <h1 className="text-5xl md:text-7xl font-black tracking-tight text-slate-900 leading-[0.9]">
                Campus <span className="text-primary italic">Voices.</span>
              </h1>
              <p className="text-xl text-slate-500 font-medium leading-relaxed max-w-xl">
                 Real stories from real users. Helping everyone navigate SLIIT with confidence through shared experiences.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 lg:w-[450px]">
               {[
                 { label: 'Total Feed', val: stats.total, icon: MessageSquare, color: 'text-primary' },
                 { label: 'Verified', val: stats.expertReviews, icon: Award, color: 'text-amber-500' },
                 { label: 'Helpful', val: stats.helpfulRatio, icon: ThumbsUp, color: 'text-blue-500' }
               ].map((s, i) => (
                 <div key={i} className="bg-white border shadow-sm p-5 rounded-[2rem] text-center space-y-1 hover:scale-105 transition-transform">
                    <s.icon size={20} className={`${s.color} mx-auto mb-2`} />
                    <div className="text-2xl font-black">{s.val}</div>
                    <div className="text-[9px] font-black uppercase tracking-tighter text-muted-foreground">{s.label}</div>
                 </div>
               ))}
            </div>
          </div>

          {/* Search & Action Bar */}
          <div className="flex flex-col md:flex-row items-center gap-4 bg-white/80 p-3 rounded-[2.5rem] shadow-xl border backdrop-blur-xl">
             <div className="relative flex-1 group w-full">
               <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" size={20} />
               <Input 
                 placeholder="Search stories, buildings, or features..." 
                 className="pl-14 h-14 rounded-full border-none bg-transparent text-lg focus-visible:ring-0"
                 value={searchQuery}
                 onChange={(e) => setSearchQuery(e.target.value)}
               />
             </div>
             
             <div className="flex items-center gap-2 px-2 w-full md:w-auto overflow-x-auto no-scrollbar py-2 md:py-0">
                <Badge 
                  className={`cursor-pointer rounded-full h-10 px-6 font-bold uppercase text-[10px] transition-all ${activeFilter === 'all' ? 'bg-primary' : 'bg-muted hover:bg-muted/80 text-muted-foreground'}`}
                  onClick={() => setActiveFilter('all')}
                >
                  All Activity
                </Badge>
                {[
                  { id: 'wheelchair', label: 'Wheelchair' },
                  { id: 'visual', label: 'Visual Aids' },
                  { id: 'hearing', label: 'Hearing' }
                ].map(f => (
                  <Badge 
                    key={f.id}
                    className={`cursor-pointer rounded-full h-10 px-6 font-bold uppercase text-[10px] transition-all border whitespace-nowrap ${activeFilter === f.id ? 'bg-primary border-primary' : 'bg-white border-border text-muted-foreground hover:bg-muted/30'}`}
                    onClick={() => setActiveFilter(f.id)}
                  >
                    {f.label}
                  </Badge>
                ))}
                
                <div className="w-px h-8 bg-border/60 mx-2 hidden md:block" />

                <div className="flex items-center gap-1 bg-muted/30 p-1 rounded-full border">
                   {[
                     { id: 'newest', label: 'New', icon: Clock },
                     { id: 'top-rated', label: 'Top', icon: TrendingUp },
                     { id: 'most-helpful', label: 'Helpful', icon: Award }
                   ].map(s => (
                     <Button
                       key={s.id}
                       variant={sortBy === s.id ? "default" : "ghost"}
                       size="sm"
                       onClick={() => setSortBy(s.id)}
                       className={`rounded-full h-8 px-3 text-[9px] font-black uppercase tracking-tighter gap-1 transition-all ${sortBy === s.id ? 'shadow-md shadow-primary/20' : ''}`}
                     >
                       <s.icon size={12} />
                       {s.label}
                     </Button>
                   ))}
                </div>
             </div>
          </div>
        </div>
      </div>

      {/* Main Content Feed */}
      <div className="max-w-7xl mx-auto px-6 mt-16">
        {loading ? (
           <div className="flex flex-col items-center justify-center py-20 gap-4 opacity-50">
              <Loader2 className="animate-spin text-primary" size={48} strokeWidth={3} />
              <p className="text-sm font-black uppercase tracking-[0.2em] text-primary/60">Gathering Intelligence...</p>
           </div>
        ) : processedReviews.length > 0 ? (
          <div className="columns-1 md:columns-2 lg:columns-3 gap-6 space-y-6">
            {processedReviews.map((review) => (
              <div 
                key={review._id} 
                className="break-inside-avoid animate-in fade-in slide-in-from-bottom-4 duration-500"
              >
                <div className="group relative bg-white border rounded-[2.5rem] p-2 transition-all hover:shadow-2xl hover:shadow-primary/5 hover:-translate-y-1">
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                       <div 
                        onClick={() => navigate(`/places?id=${review.locationId}`)}
                        className="flex items-center gap-2 cursor-pointer hover:bg-primary/5 p-2 rounded-2xl transition-colors"
                       >
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                             <MapPin size={16} />
                          </div>
                          <div>
                            <h4 className="text-sm font-black tracking-tight leading-none">{review.locationName}</h4>
                            <p className="text-[9px] font-bold text-muted-foreground uppercase mt-1">Visit Hub</p>
                          </div>
                       </div>
                       <div className="bg-emerald-500/10 text-emerald-600 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-tighter">
                          Verified Visit
                       </div>
                    </div>
                    
                    <div className="bg-slate-50/50 rounded-[1.8rem] p-1 border border-transparent group-hover:border-slate-100 transition-colors">
                        <ReviewList reviews={[review]} loading={false} onChanged={fetchData} />
                    </div>

                    <div className="px-4 flex items-center justify-between pb-2">
                       <div className="flex items-center gap-4">
                          <div className="flex items-center gap-1.5 text-blue-500 bg-blue-50 px-3 py-1.5 rounded-full">
                             <ThumbsUp size={12} className={review.helpfulCount > 0 ? "fill-current" : ""} />
                             <span className="text-[10px] font-black uppercase">{review.helpfulCount || 0}</span>
                          </div>
                       </div>
                       <Button 
                        variant="ghost" 
                        size="sm" 
                        className="rounded-full text-[9px] font-black uppercase tracking-widest text-primary hover:bg-primary/10"
                        onClick={() => navigate(`/places?id=${review.locationId}`)}
                       >
                         View Context
                         <ChevronRight size={12} className="ml-1" />
                       </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-32 px-12 text-center bg-white rounded-[4rem] border-2 border-dashed border-slate-200">
             <div className="w-24 h-24 rounded-[3rem] bg-slate-50 flex items-center justify-center mb-8 relative">
                <MessageSquare size={40} className="text-slate-200" />
                <Badge className="absolute -top-2 -right-2 bg-primary">0</Badge>
             </div>
             <h3 className="text-3xl font-black tracking-tight mb-4">No Stories Found</h3>
             <p className="text-slate-500 font-medium max-w-md mx-auto mb-8">
                Your search criteria didn't return any community reviews. Try broader keywords or change your filtration.
             </p>
             <Button 
              className="rounded-2xl h-12 px-8 font-black uppercase text-xs tracking-widest shadow-xl shadow-primary/20"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('all');
              }}
             >
               Explore All Activity
             </Button>
          </div>
        )}
      </div>
      
      {/* Decorative Gradient Blob */}
      <div className="fixed bottom-0 left-0 -z-10 h-64 w-full bg-gradient-to-t from-white to-transparent" />
    </div>
  );
}
