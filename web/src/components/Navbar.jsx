import { useState, useEffect, useRef } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/authContext"
import { getMyBusinesses } from "@services/accessibilityService"
import {
  Accessibility,
  Award,
  MapPin,
  Star,
  Users,
  Menu,
  X,
  LogOut,
  User,
  Settings,
  ChevronDown,
  LogIn,
  UserPlus,
  Bell,
  ShieldCheck,
} from "lucide-react"
import AccessMapLogo from "@assets/access-map-logo.png";
import NotificationPanel from "@components/NotificationPanel";

const navLinks = [
  { label: "Map", to: "/places", icon: MapPin },
  { label: "Leaderboard", to: "/leaderboard", icon: Award },
  { label: "Community", to: "/community", icon: Users },
  { label: "Reviews", to: "/review", icon: Star },
  { label: "Community Intro", to: "/community/intro", icon: Users },
]

export default function Navbar() {
  const { isAuthenticated, user, logout, loading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [mobileOpen, setMobileOpen] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [businessCount, setBusinessCount] = useState(0)

  const dropdownRef = useRef(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    setMobileOpen(false)
    setDropdownOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  useEffect(() => {
    let mounted = true

    const loadBusinesses = async () => {
      if (!isAuthenticated || user?.role === "admin") {
        if (mounted) setBusinessCount(0)
        return
      }

      try {
        const response = await getMyBusinesses()
        const businesses = response.data?.data || []
        if (mounted) setBusinessCount(businesses.length)
      } catch {
        if (mounted) setBusinessCount(0)
      }
    }

    loadBusinesses()

    return () => {
      mounted = false
    }
  }, [isAuthenticated, user?.role])

  const handleLogout = async () => {
    setDropdownOpen(false)
    await logout()
    navigate("/")
  }

  const isActive = (path) =>
    location.pathname === path ||
    (path === "/community/intro" && location.pathname.startsWith("/community"));

  const fullName = user?.name || `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim();
  const initials = fullName
    ? fullName.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "U"

  return (
    <header
      className={`sticky top-0 z-50 w-full border-b border-border bg-background backdrop-blur-sm transition-shadow duration-200 ${
        scrolled ? "shadow-sm" : ""
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between sm:px-6">

        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-2 shrink-0 group"
        >
          <img src={AccessMapLogo} alt="Access Map Logo" className="w-14 h-14 mx-auto" />
        </Link>

        {/* Desktop nav links */}
        <ul className="hidden md:flex items-center gap-1">
          {navLinks.map(({ label, to, icon: Icon }) => (
            <li key={`${label}-${to}`}>
              <Link
                to={to}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive(to)
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Desktop right side */}
        <div className="hidden md:flex items-center gap-2">
          {loading ? (
            <div className="h-8 w-32 animate-pulse rounded-lg bg-muted" />
          ) : isAuthenticated ? (
            <>
              {/* Notifications */}
              <NotificationPanel />

              {/* User dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  {/* Avatar */}
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground select-none">
                    {user?.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.name}
                        className="h-7 w-7 rounded-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                  </span>
                  <span className="">{fullName || "Account"}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                      dropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Dropdown panel */}
                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-lg border border-border bg-background shadow-lg ring-1 ring-black/5 animate-in fade-in slide-in-from-top-2 duration-150">
                    {/* User info header  */}
                    <div className="px-4 py-1.5 border-b">
                      <p className="text-sm font-semibold text-foreground">
                        {fullName}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {user?.email}
                      </p>
                      {user?.stats?.points !== undefined ? (
                        <p className="mt-1 text-xs text-muted-foreground flex justify-center bg-gray-100 rounded">
                          {user.stats.points} pts • {user.stats.level || 'Novice'}
                        </p>
                      ) : null}
                    </div>

                    <div className="p-1">
                      {businessCount > 0 ? (
                        <Link
                          to="/claims"
                          className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                        >
                          <span className="flex items-center gap-2.5">
                            <Settings className="h-4 w-4 text-muted-foreground" />
                            My Business
                          </span>
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                            {businessCount}
                          </span>
                        </Link>
                      ) : null}
                      <Link
                        to="/profile"
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                      >
                        <User className="h-4 w-4 text-muted-foreground" />
                        My Profile
                      </Link>
                      <Link
                        to="/expert-dashboard"
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                      >
                        <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                        Expert Dashboard
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign out
                      </button>

                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="outline" className="px-4">
                  Sign in
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="default" className="px-4">
                  Sign up
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          className="flex md:hidden h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-border bg-background px-4 pb-6 pt-3 animate-in fade-in slide-in-from-top-2 duration-150">

          {/* Nav links */}
          <ul className="space-y-1">
            {navLinks.map(({ label, to, icon: Icon }) => (
              <li key={`${label}-${to}`}>
                <Link
                  to={to}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive(to)
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-4 border-t border-border pt-4">
            {loading ? (
              <div className="h-9 w-full animate-pulse rounded-lg bg-muted" />
            ) : isAuthenticated ? (
              <>
                {/* User info row */}
                <div className="mb-3 flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {user?.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.name}
                        className="h-9 w-9 rounded-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {fullName || "Account"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {user?.email}
                    </p>
                  </div>
                </div>

                <ul className="space-y-1">
                  <li>
                    <Link
                      to="/profile"
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-foreground hover:bg-muted transition-colors"
                    >
                      <User className="h-4 w-4 text-muted-foreground" />
                      My Profile
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/settings"
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-foreground hover:bg-muted transition-colors"
                    >
                      <Settings className="h-4 w-4 text-muted-foreground" />
                      Settings
                    </Link>
                  </li>
                  <li>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </li>
                </ul>
              </>
            ) : (
              <div className="flex flex-col gap-2">
                <Link to="/login">
                  <Button variant="outline" className="w-full gap-2">
                    <LogIn className="h-4 w-4" />
                    Sign in
                  </Button>
                </Link>
                <Link to="/register">
                  <Button className="w-full gap-2">
                    <UserPlus className="h-4 w-4" />
                    Sign up
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  )
}