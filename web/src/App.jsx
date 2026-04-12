import { Routes, Route, Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@context/authContext";
import { Spinner } from "@components/ui/spinner";

import Home from "@pages/Home"
import Places from "@pages/Places"
import Login from "@pages/auth/Login"
import Register from "@pages/auth/Register"
import ForgotPassword from "@pages/auth/ForgotPassword"
import GithubCallback from "@pages/auth/GithubCallback"
import ResetPassword from "@pages/auth/ResetPassword"
import VerifyEmail from "@pages/auth/VerifyEmail"
import TwoFactorAuth from "@pages/auth/TwoFactorAuth"
import Profile from "@pages/Profile"
import Leaderboard from "@pages/Leaderboard"
import ProtectedLayout from "@components/ProtectedLayout"
import Community from "./pages/community/Community";
import CommunityIntro from "./pages/community/CommunityIntro";
import CommunityProfile from "./pages/community/CommunityProfile";
import Reviews from "@pages/Reviews";
import ExpertDashboard from "@pages/ExpertDashboard";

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
        <Route path="/reviews" element={<Navigate to="/community" replace />} />
        <Route path="/review" element={<Navigate to="/community" replace />} />
        <Route path="/map" element={<Navigate to="/places" replace />} />
        
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/community/intro" element={<CommunityIntro />} />
          <Route path="/community" element={<Community />} />
          <Route path="/community/create" element={<Community />} />
          <Route path="/community/profile" element={<CommunityProfile />} />
          <Route path="/expert-dashboard" element={<ExpertDashboard />} />
        </Route>
      </Route>

      <Route element={<PublicRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/2fa" element={<TwoFactorAuth />} />
        <Route path="/register" element={<Register />} />
        <Route path="/auth/github-callback" element={<GithubCallback />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="*" element={<Navigate to="/" replace />} />
      
    </Routes>
  );
}