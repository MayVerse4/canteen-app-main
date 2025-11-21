import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "./Navbar";
import StaffNavbar from "./StaffNavbar";

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isStaff, setIsStaff] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        // Check staff_profiles table first for staff users
        const { data: staffData } = await supabase.from('staff_profiles').select('id').eq('user_id', session.user.id).single();
        if (mounted) {
          setIsStaff(!!staffData);
          setLoading(false);
        }
      } else {
        if (mounted) {
          setIsStaff(false);
          setLoading(false);
        }
      }
    })();
    return () => { mounted = false; };
  }, [location.pathname]);

  useEffect(() => {
    if (loading) return;
    if (isStaff && (location.pathname === '/' || location.pathname === '/auth')) {
      navigate('/staff/dashboard', { replace: true });
    }
  }, [isStaff, loading, location.pathname, navigate]);

  if (loading) {
    return null; // Or a loading spinner
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30">
      {isStaff ? <StaffNavbar /> : <Navbar />}
      <main className="container mx-auto px-4 py-8">
        {/* Page content changes here */}
        <Outlet />
      </main>
    </div>
  );
}
