import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import chefLogo from "@/assets/chef-logo.png";

export default function StaffNavbar() {
  const [firstName, setFirstName] = useState<string>("");
  const location = useLocation();

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data } = await supabase.from('profiles').select('full_name').eq('user_id', session.user.id).single();
        if (mounted && data) {
          setFirstName((data.full_name || '').split(' ')[0] || '');
        }
      } else {
        setFirstName("");
      }
    })();
    return () => { mounted = false; };
  }, [location.pathname]);

  return (
    <header className="bg-background/80 backdrop-blur-sm border-b sticky top-0 z-50">
      <div className="container mx-auto px-2 sm:px-4 py-2 sm:py-4 md:py-6 flex items-center justify-between">
        {/* Left: Logo Only */}
        <Link to="/staff/dashboard" className="flex items-center">
          <img src={chefLogo} alt="Chef logo" className="w-14 h-14 sm:w-16 sm:h-16 hover:opacity-80 transition-opacity" loading="eager" />
        </Link>

        {/* Center: Welcome message for staff */}
        <div className="flex-1 flex justify-center">
          <div className="text-center">
            <div className="text-base sm:text-lg md:text-xl font-medium">{firstName ? `Welcome, ${firstName}!` : 'Welcome!'}</div>
            <div className="text-xs sm:text-sm md:text-base text-muted-foreground">Staff Dashboard - Manage menus, voting and orders</div>
          </div>
        </div>

        {/* Right: Profile menu */}
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Avatar className="cursor-pointer">
                <AvatarImage src={""} alt="Profile" />
                <AvatarFallback>PR</AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/profile">My Profile</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={async () => {
                  await supabase.auth.signOut();
                  window.location.href = "/auth";
                }}
              >
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}