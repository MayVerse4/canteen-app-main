import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import chefLogo from "@/assets/chef-logo.png";

export default function Navbar() {
  const [firstName, setFirstName] = useState<string>("");
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const location = useLocation();

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setIsLoggedIn(true);
        const { data } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('user_id', session.user.id)
          .single();
        if (mounted && data) {
          setFirstName((data.full_name || '').split(' ')[0] || '');
        }
      } else {
        setIsLoggedIn(false);
        setFirstName("");
      }
    })();
    return () => { mounted = false; };
  }, [location.pathname]);

  const handleLogoClick = () => {
    return isLoggedIn ? "/" : "/auth";
  };

  return (
    <header className="bg-background/80 backdrop-blur-sm border-b sticky top-0 z-50">
      <div className="container mx-auto pl-1 pr-2 sm:pl-2 sm:pr-4 h-20 sm:h-24 py-2 flex items-center justify-between">
        
        {/* Left: Logo Only */}
        <Link to={handleLogoClick()} className="flex items-center">
          <img src={chefLogo} alt="Chef logo" className="w-28 h-28 sm:w-32 sm:h-32 hover:opacity-80 transition-opacity" loading="eager" />
        </Link>

        {/* Center: Welcome Message */}
        <div className="flex-1 flex justify-center">
          <div className="text-center">
            <div className="text-base sm:text-lg md:text-xl font-medium">
              {firstName ? `Welcome, ${firstName}!` : 'Welcome!'}
            </div>
            <div className="text-xs sm:text-sm md:text-base text-muted-foreground">
              Book tables, browse menus and vote your favorites
            </div>
          </div>
        </div>

        {/* Right: Profile menu */}
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Avatar className="cursor-pointer">
                <AvatarImage src={""} alt="Profile" />
                <AvatarFallback>
                  {firstName ? firstName[0].toUpperCase() : "U"}
                </AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/profile">Profile</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/my-bookings">My Bookings</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/my-orders">My Orders</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/my-votes">My Votes</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/profile">Payment</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={async () => {
                  await supabase.auth.signOut();
                  window.location.href = "/";
                }}
              >
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

