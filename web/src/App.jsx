import { Routes, Route, Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@context/authContext";
import { Spinner } from "@components/ui/spinner";

import Home from "@pages/Home"
import Places from "@pages/Places"
import Login from "@pages/auth/Login"
import Register from "@pages/auth/Register"
import Profile from "@pages/Profile"
import ProtectedLayout from "@components/ProtectedLayout"

const ProtectedRoute = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) return(
    <div className="min-h-screen flex items-center justify-center">
      <Spinner />
    </div>  
  ) ;

  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

const PublicRoute = () => {
  const { isAuthenticated, loading } = useAuth();
    
  if (loading) return(
    <div className="min-h-screen flex items-center justify-center">
      <Spinner />
    </div>  
  ) ;

  return !isAuthenticated ? <Outlet /> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Routes>

      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/places" element={<Places />} />
        <Route path="/map" element={<Navigate to="/places" replace />} />
        
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
        </Route>
      </Route>

      <Route element={<PublicRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
      
    </Routes>
  );
}