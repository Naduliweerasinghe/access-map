import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/authContext";
import { LayoutDashboard, ShieldCheck, MapPin, LogOut, User, Building2 } from "lucide-react";
import AccessMapLogo from "@assets/access-map-logo.png";
import NotificationPanel from "@components/NotificationPanel";

const adminLinks = [
  { label: "Dashboard", to: "/admin", icon: LayoutDashboard },
  { label: "Profiles", to: "/admin/profiles", icon: Building2 },
  { label: "Claim Reviews", to: "/admin/claims", icon: ShieldCheck },
];

export default function AdminNavbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const fullName = user?.name || `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || "Admin";

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur-sm">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/admin" className="flex items-center gap-2">
          <img src={AccessMapLogo} alt="Access Map Logo" className="h-10 w-10" />
          <div>
            <p className="text-sm font-semibold leading-none">Admin Console</p>
            <p className="text-xs text-muted-foreground">AccessMap</p>
          </div>
        </Link>

        <ul className="hidden items-center gap-2 md:flex">
          {adminLinks.map(({ label, to, icon: Icon }) => {
            const active = location.pathname === to;
            return (
              <li key={to}>
                <Link
                  to={to}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-2">
          <Link to="/places" className="hidden sm:inline-flex">
            <Button variant="outline" size="sm" className="gap-2">
              <MapPin className="h-4 w-4" />
              Open User App
            </Button>
          </Link>

          <NotificationPanel />

          <Link to="/profile" className="hidden sm:inline-flex">
            <Button variant="ghost" size="sm" className="gap-2">
              <User className="h-4 w-4" />
              {fullName}
            </Button>
          </Link>

          <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Sign out">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </nav>
    </header>
  );
}
