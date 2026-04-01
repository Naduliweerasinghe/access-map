import { Routes, Route, Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@context/authContext";
import { Spinner } from "@components/ui/spinner";

import Home from "@pages/Home"
import Login from "@pages/auth/Login"
import Register from "@pages/auth/Register"
import Profile from "@pages/Profile"
import ProtectedLayout from "@components/ProtectedLayout"

const ProtectedRoute = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) return <Spinner />;

  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

const PublicRoute = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) return <Spinner />;

  return !isAuthenticated ? <Outlet /> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Routes>

      <Route element={<PublicRoute />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<ProtectedLayout />}>
          <Route path="/profile" element={<Profile />} />
          {/* Add other protected routes here */}
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
      
    </Routes>
  );
}