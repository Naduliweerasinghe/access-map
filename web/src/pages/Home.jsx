import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import {
  MapPin,
  Star,
  Users,
  ArrowRight,
  Search,
  CheckCircle,
  Mail,
  Globe,
  Accessibility,
  Navigation,
  MessageSquare,
  TrendingUp,
  ChevronRight,
  HeartIcon,
} from "lucide-react"
import Navbar from "@/components/Navbar"

const features = [
  {
    title: "Find Accessible Places",
    description:
      "Search nearby locations with detailed accessibility ratings and community-verified insights.",
    link: "/places",
    buttonText: "Browse map",
    icon: MapPin,
    image:
      "https://images.unsplash.com/photo-1569336415962-a4bd9f69cd83?w=600&auto=format&fit=crop&q=80",
    accent: "bg-white/80 text-primary",
  },
  {
    title: "Add Accessibility Reviews",
    description:
      "Share your experience and upload verified reports to support others in safe, barrier-free navigation.",
    link: "/review",
    buttonText: "Write a review",
    icon: Star,
    image:
      "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=600&auto=format&fit=crop&q=80",
    accent: "bg-white/80 text-primary",
  },
  {
    title: "Join Community",
    description:
      "Connect with local advocates and stay updated on accessibility improvements and events.",
    link: "/community",
    buttonText: "Get involved",
    icon: Users,
    image:
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=600&auto=format&fit=crop&q=80",
    accent: "bg-white/80 text-primary",
  },
]

const stats = [
  { value: "12,000+", label: "Places indexed", icon: MapPin },
  { value: "5,500+", label: "Verified reviews", icon: CheckCircle },
  { value: "95%", label: "Community satisfaction", icon: TrendingUp },
]

const steps = [
  {
    number: "01",
    title: "Discover",
    description:
      "Find places with real-time accessibility details from local users and official sources.",
    icon: Search,
    color: "text-primary",
    bg: "bg-primary/10",
  },
  {
    number: "02",
    title: "Rate",
    description:
      "Rate entries on ramps, parking, entrances, restrooms, and transit connections.",
    icon: Star,
    color: "text-amber-600",
    bg: "bg-amber-50",
  },
  {
    number: "03",
    title: "Share",
    description:
      "Contribute a review to help others and shape better accessible planning in your area.",
    icon: MessageSquare,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
  },
]

export default function Home() {
  return (
    <>
    <Navbar />
    <main className="min-h-screen bg-background text-foreground font-sans antialiased">

      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-linear-to-br from-background via-primary/5 to-primary/10">
        {/* Decorative blobs */}
        <div className="pointer-events-none absolute -top-32 -right-32 h-130 w-130 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 -left-20 h-72 w-72 rounded-full bg-primary/5 blur-2xl" />

        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 lg:px-8">
          {/* Badge */}
          <div className="flex items-center gap-2 mb-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-primary shadow-sm">
              <Accessibility className="h-3.5 w-3.5" />
              AccessMap Platform
            </span>
          </div>

          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            {/* Left column — copy */}
            <div>
              <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Navigate{" "}
                <span className="relative inline-block text-primary">
                  accessibility
                  <span className="absolute -bottom-1 left-0 h-1 w-full rounded-full bg-primary/30" />
                </span>{" "}
                with confidence.
              </h1>
              <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
                Discover accessible venues, share your reviews, and make your
                community the easiest place to move around. AccessMap brings
                real-world, verified data to people who rely on accessibility
                in daily life.
              </p>

              {/* CTA buttons */}
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/places">
                  <Button variant="default" size="lg" className="px-4">
                    Explore Map
                  </Button>
                </Link>
                <Link to="/review">
                  <Button variant="outline" size="lg" className="px-4">
                    Add a Review
                  </Button>
                </Link>
              </div>

              {/* Stats row */}
              <div className="mt-10 flex flex-wrap gap-3">
                {stats.map(({ value, label, icon: Icon }) => (
                  <div
                    key={label}
                    className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-4 py-2.5 shadow-sm"
                  >
                    <Icon className="h-4 w-4 text-primary" />
                    <div>
                      <p className="text-sm font-bold text-foreground">{value}</p>
                      <p className="text-xs text-muted-foreground">{label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right column — images */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-3">
                <img
                  src="https://images.unsplash.com/photo-1569336415962-a4bd9f69cd83?w=500&auto=format&fit=crop&q=80"
                  alt="Person using wheelchair on accessible route"
                  className="h-48 w-full rounded-2xl object-cover shadow-md ring-1 ring-black/5"
                />
                <img
                  src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=500&auto=format&fit=crop&q=80"
                  alt="Community discussion"
                  className="h-32 w-full rounded-2xl object-cover shadow-md ring-1 ring-black/5"
                />
              </div>
              <div className="flex flex-col gap-3 pt-6">
                <img
                  src="https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=500&auto=format&fit=crop&q=80"
                  alt="Accessible urban environment"
                  className="h-32 w-full rounded-2xl object-cover shadow-md ring-1 ring-black/5"
                />
                <img
                  src="https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=500&auto=format&fit=crop&q=80"
                  alt="Person writing review on laptop"
                  className="h-48 w-full rounded-2xl object-cover shadow-md ring-1 ring-black/5"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────── */}
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <section>
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Features
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              What you can do with AccessMap
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground sm:text-base">
              Empower yourself with a clear accessibility scorecard, route
              planning tools, and a collaborative environment for advocacy and
              support.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon
              return (
                <Card
                  key={feature.title}
                  className="group overflow-hidden border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={feature.image}
                      alt={feature.title}
                      className="h-full w-full transition-transform duration-500 group-hover:scale-105 object-fit"
                    />
                    <div
                      className={`absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow ${feature.accent}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {feature.title}
                    </div>
                  </div>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-bold text-foreground">
                      {feature.title}
                    </CardTitle>
                    <CardDescription className="text-sm text-muted-foreground">
                      {feature.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Link to={feature.link}>
                      <Button
                        variant="ghost"
                        className="w-full justify-between gap-2 border border-border hover:bg-muted"
                      >
                        {feature.buttonText}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </section>

        {/* ── How it works ─────────────────────────────────── */}
        <section className="mt-20">
          <div className="overflow-hidden rounded-3xl border border-border bg-white p-8 shadow-sm sm:p-12">
            <div className="mb-10 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  Getting Started
                </p>
                <h2 className="mt-1 text-2xl font-bold text-foreground sm:text-3xl">
                  How it works
                </h2>
              </div>
              <Link to="/places">
                <Button variant="outline" className="gap-2">
                  Start exploring
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {steps.map((step) => {
                const Icon = step.icon
                return (
                  <article
                    key={step.number}
                    className="group relative rounded-2xl border border-border bg-muted/40 p-6 transition-colors hover:border-primary/30 hover:bg-primary/5 cursor-pointer"
                  >
                    <div className="mb-4 flex items-center justify-between ">
                      <span className="text-4xl font-black text-primary/50 group-hover:text-primary/70 transition-colors select-none">
                        {step.number}
                      </span>
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${step.bg}`}>
                        <Icon className={`h-5 w-5 ${step.color}`} />
                      </div>
                    </div>
                    <h3 className="text-base font-bold text-foreground">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* ── CTA Banner ───────────────────────────────────── */}
        <section className="mt-16">
          <div className="relative overflow-hidden rounded-3xl bg-primary px-8 py-12 text-center shadow-lg sm:px-16">
            <div className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full bg-primary-foreground/10 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-12 -left-12 h-48 w-48 rounded-full bg-primary-foreground/10 blur-2xl" />
            <div className="relative">
              <Accessibility className="mx-auto mb-4 h-10 w-10 text-primary-foreground/70" />
              <h2 className="text-2xl font-extrabold text-primary-foreground sm:text-3xl">
                Ready to make your community more accessible?
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-primary-foreground/80">
                Join thousands of community members building a more inclusive
                world — one review at a time.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link to="/places">
                  <Button
                    size="lg"
                    variant="secondary"
                    className="gap-2 font-semibold shadow-md transition-all"
                  >
                    <MapPin className="h-4 w-4" />
                    Browse Map
                  </Button>
                </Link>
                <Link to="/community">
                  <Button
                    size="lg"
                    variant="outline"
                    className="gap-2 border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 transition-all"
                  >
                    <Users className="h-4 w-4" />
                    Join Community
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ── Footer ───────────────────────────────────────── */}
      <footer className="border-t border-border bg-muted/30 px-4 py-12 text-sm text-muted-foreground sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col gap-10 md:flex-row md:justify-between md:gap-6">
            {/* Brand */}
            <div className="max-w-xs">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
                  <Accessibility className="h-4 w-4 text-primary-foreground" />
                </div>
                <h3 className="text-lg font-bold text-foreground">AccessMap</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed">
                A community-driven platform for accessible places and inclusive
                navigation.
              </p>
            </div>

            {/* Links */}
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
              <div>
                <h4 className="font-semibold text-foreground">Product</h4>
                <ul className="mt-3 space-y-2">
                  {[
                    { label: "Map", to: "/places" },
                    { label: "Review", to: "/review" },
                    { label: "Community", to: "/community" },
                  ].map(({ label, to }) => (
                    <li key={label}>
                      <Link
                        to={to}
                        className="flex items-center gap-1 hover:text-foreground transition-colors"
                      >
                        <ChevronRight className="h-3 w-3" />
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-foreground">Resources</h4>
                <ul className="mt-3 space-y-2">
                  {["Accessibility Guide", "Support", "Privacy"].map((item) => (
                    <li key={item}>
                      <a
                        href="/"
                        className="flex items-center gap-1 hover:text-foreground transition-colors"
                      >
                        <ChevronRight className="h-3 w-3" />
                        {item}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-foreground">Connect</h4>
                <ul className="mt-3 space-y-2">
                  <li className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="truncate">support@accessmap.io</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Globe className="h-3.5 w-3.5 text-primary shrink-0" />
                    Open Source
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border pt-6 text-xs sm:flex-row">
            <p>
              © {new Date().getFullYear()} AccessMap. Built for accessible,
              inclusive communities.
            </p>
            <p className="flex items-center gap-1 text-muted-foreground">
              Made with <span className="text-red-600"><HeartIcon size={14} className="fill-red-600"/></span> for everyone
            </p>
          </div>
        </div>
      </footer>
    </main>
    </>
  )
}