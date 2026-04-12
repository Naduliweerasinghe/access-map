import { Outlet } from "react-router-dom";
import { useLocation } from "react-router-dom";
import { useAuth } from "@context/authContext";
import AdminNavbar from "@components/AdminNavbar";
import Navbar from "@components/Navbar";

export default function ProtectedLayout() {
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const isAdminArea = location.pathname.startsWith("/admin");
  const showAdminNavbar = isAuthenticated && user?.role === "admin" && isAdminArea;

  return (
    <>
      {showAdminNavbar ? <AdminNavbar /> : <Navbar />}
      <main>
        <Outlet />
      </main>
    </>
  );
}
