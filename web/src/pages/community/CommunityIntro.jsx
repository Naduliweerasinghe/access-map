import { Link } from "react-router-dom";
import {
  MessageSquare,
  MessageCircle,
  Heart,
  Users,
  Sparkles,
  ShieldCheck,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { useAuth } from "@/context/authContext";
import communityImage01 from "@/assets/CommunityImage01.jpg";

export default function CommunityIntro() {
  const { user } = useAuth();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="relative overflow-hidden bg-linear-to-br from-background via-primary/5 to-primary/10 pb-20 pt-16">
        <div className="pointer-events-none absolute -top-32 -right-32 h-120 w-120 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-emerald-100/30 blur-3xl" />

        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-[1.3fr_0.9fr] lg:items-start">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-primary shadow-sm">
                <Sparkles className="h-4 w-4" />
                Built for disability voices
              </div>

              <div className="space-y-4">
                <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                  A welcoming space for people with disability to share real journeys through public places.
                </h1>
                <p className="max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">
                  AccessMap Community brings together people who rely on accessibility every day. Share how a ramp felt, which restroom was easiest to use, when transit was seamless, and what public places made access comfortable.
                </p>
              </div>

              <div className="overflow-hidden rounded-[32px] border border-border bg-card shadow-sm">
                <img
                  src={communityImage01}
                  alt="Community members sharing accessibility experiences"
                  className="h-auto w-full object-cover sm:min-h-[260px]"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <Link to="/community">
                  <Button size="lg" className="px-5">
                    Visit live feed
                  </Button>
                </Link>
                <Link to="/community/create">
                  <Button variant="outline" size="lg" className="px-5">
                    Post your story
                  </Button>
                </Link>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Card className="rounded-3xl border border-border bg-card px-5 py-6 shadow-sm">
                  <CardHeader className="p-0">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <Users className="h-5 w-5" />
                    </div>
                    <CardTitle className="mt-4 text-base font-semibold text-foreground">Share first-hand reviews</CardTitle>
                    <CardDescription className="mt-2 text-sm text-muted-foreground">
                      Add honest posts about what worked, what didn’t, and where accessibility needs more attention.
                    </CardDescription>
                  </CardHeader>
                </Card>
                <Card className="rounded-3xl border border-border bg-card px-5 py-6 shadow-sm">
                  <CardHeader className="p-0">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                      <Heart className="h-5 w-5" />
                    </div>
                    <CardTitle className="mt-4 text-base font-semibold text-foreground">Like and support</CardTitle>
                    <CardDescription className="mt-2 text-sm text-muted-foreground">
                      Show appreciation for helpful updates with likes, and help priority voices rise in the community.
                    </CardDescription>
                  </CardHeader>
                </Card>
                <Card className="rounded-3xl border border-border bg-card px-5 py-6 shadow-sm">
                  <CardHeader className="p-0">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
                      <MessageSquare className="h-5 w-5" />
                    </div>
                    <CardTitle className="mt-4 text-base font-semibold text-foreground">Comment and reply</CardTitle>
                    <CardDescription className="mt-2 text-sm text-muted-foreground">
                      Engage with other travelers, ask follow-up questions, and build conversation around shared access needs.
                    </CardDescription>
                  </CardHeader>
                </Card>
              </div>
            </div>

            <div className="space-y-6">
              <Card className="overflow-hidden rounded-[32px] border border-border bg-card shadow-lg">
                <div className="p-8">
                  <div className="flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.3em] text-primary">
                    <ShieldCheck className="h-4 w-4" />
                    Community values
                  </div>
                  <h2 className="mt-5 text-3xl font-bold text-foreground">Designed for real accessibility needs</h2>
                  <p className="mt-4 text-sm leading-7 text-muted-foreground">
                    This space is dedicated to people with disability, caregivers, advocates, and allies who want to make public places more accessible through lived experience.
                  </p>

                  <div className="mt-8 space-y-4">
                    <div className="flex items-start gap-3">
                      <span className="mt-1 inline-flex h-8 w-8 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <BookOpen className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="font-semibold text-foreground">Transparent updates</p>
                        <p className="text-sm text-muted-foreground">Every story is visible, searchable, and tied to real public spaces.</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="mt-1 inline-flex h-8 w-8 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="font-semibold text-foreground">Community trust</p>
                        <p className="text-sm text-muted-foreground">Support posts and replies that help everyone move through cities more safely.</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="mt-1 inline-flex h-8 w-8 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
                        <MessageCircle className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="font-semibold text-foreground">Live engagement</p>
                        <p className="text-sm text-muted-foreground">Replies, likes, and comments keep conversations active and helpful.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="rounded-[32px] border border-border bg-card px-8 py-8 shadow-sm">
                <CardHeader className="p-0">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Heart className="h-5 w-5" />
                  </div>
                  <CardTitle className="mt-5 text-2xl font-bold text-foreground">How it works</CardTitle>
                  <CardDescription className="mt-2 text-sm text-muted-foreground">
                    Add your experience, read what others have posted, and join the conversation with likes, comments, and replies.
                  </CardDescription>
                </CardHeader>
                <CardContent className="mt-6 grid gap-4">
                  <div className="rounded-3xl border border-border bg-background p-5">
                    <p className="text-sm font-semibold text-foreground">1. Share your access journey</p>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">Describe your visit to a public place, including ramps, doors, parking, restrooms, and helpful staff.</p>
                  </div>
                  <div className="rounded-3xl border border-border bg-background p-5">
                    <p className="text-sm font-semibold text-foreground">2. React and respond</p>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">Like meaningful posts and add comments or replies to support other travelers.</p>
                  </div>
                  <div className="rounded-3xl border border-border bg-background p-5">
                    <p className="text-sm font-semibold text-foreground">3. Help shape better spaces</p>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">Your feedback feeds a stronger, more accessible local experience for everyone.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
