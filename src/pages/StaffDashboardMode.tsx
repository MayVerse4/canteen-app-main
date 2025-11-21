import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Settings2, ClipboardCheck, ChefHat, Tags, Vote, Users, ShoppingCart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import StaffManagement from "@/components/staff/StaffManagement";
import StaffOperations from "@/components/staff/StaffOperations";

type DashboardMode = 'selection' | 'management' | 'operations';

const StaffDashboardMode = () => {
  const [mode, setMode] = useState<DashboardMode>('selection');
  const [canteenId, setCanteenId] = useState<string>("");
  const [canteenName, setCanteenName] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast({ title: 'Access Denied', description: 'Please log in as staff first', variant: 'destructive' });
        navigate('/auth');
        return;
      }
      
      // Check staff_profiles table for staff authentication
      const { data: staffProfile } = await supabase
        .from('staff_profiles')
        .select('canteen_id')
        .eq('user_id', session.user.id)
        .single();

      if (!staffProfile || !staffProfile.canteen_id) {
        toast({ title: 'Access Denied', description: 'You are not registered as staff', variant: 'destructive' });
        navigate('/auth');
        return;
      }

      setCanteenId(staffProfile.canteen_id);
      const { data: canteen } = await supabase.from('canteens').select('name').eq('id', staffProfile.canteen_id).single();
      setCanteenName(canteen?.name || '');
      setLoading(false);
    };
    init();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30 flex items-center justify-center">
        <div>Loading dashboard...</div>
      </div>
    );
  }

  if (mode === 'management') {
    return <StaffManagement canteenId={canteenId} canteenName={canteenName} onBack={() => setMode('selection')} />;
  }

  if (mode === 'operations') {
    return <StaffOperations canteenId={canteenId} canteenName={canteenName} onBack={() => setMode('selection')} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30 p-4 pb-20 sm:pb-24">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-foreground">Staff Dashboard</h1>
          <p className="text-muted-foreground">{canteenName}</p>
          <p className="text-sm text-muted-foreground">Choose your dashboard mode</p>
        </div>

        {/* Mode Selection Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 max-w-4xl mx-auto px-2 sm:px-0">
          <Card 
            className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:scale-105 border-2 hover:border-primary/50"
            onClick={() => setMode('management')}
          >
            <CardHeader className="text-center pb-3 sm:pb-4 px-4 sm:px-6">
              <div className="mx-auto w-12 h-12 sm:w-16 sm:h-16 bg-primary/10 rounded-full flex items-center justify-center mb-3 sm:mb-4">
                <Settings2 className="w-6 h-6 sm:w-8 sm:h-8 text-primary" />
              </div>
              <CardTitle className="text-lg sm:text-xl">Management</CardTitle>
              <CardDescription className="text-xs sm:text-sm px-2">
                Manage menus, categories, allergens, and voting system
              </CardDescription>
            </CardHeader>
            <CardContent className="px-4 sm:px-6">
              <div className="space-y-2 sm:space-y-3 mb-4 sm:mb-6">
                <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm text-muted-foreground">
                  <ChefHat className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                  <span>Menu Management</span>
                </div>
                <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm text-muted-foreground">
                  <Tags className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                  <span>Categories & Allergens</span>
                </div>
                <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm text-muted-foreground">
                  <Vote className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                  <span>Voting System</span>
                </div>
              </div>
              <Button 
                className="w-full text-sm sm:text-base" 
                onClick={(e) => {
                  e.stopPropagation();
                  setMode('management');
                }}
              >
                Enter Management
              </Button>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:scale-105 border-2 hover:border-primary/50"
            onClick={() => setMode('operations')}
          >
            <CardHeader className="text-center pb-3 sm:pb-4 px-4 sm:px-6">
              <div className="mx-auto w-12 h-12 sm:w-16 sm:h-16 bg-primary/10 rounded-full flex items-center justify-center mb-3 sm:mb-4">
                <ClipboardCheck className="w-6 h-6 sm:w-8 sm:h-8 text-primary" />
              </div>
              <CardTitle className="text-lg sm:text-xl">Operations</CardTitle>
              <CardDescription className="text-xs sm:text-sm px-2">
                Handle voter attendance and manage incoming orders
              </CardDescription>
            </CardHeader>
            <CardContent className="px-4 sm:px-6">
              <div className="space-y-2 sm:space-y-3 mb-4 sm:mb-6">
                <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm text-muted-foreground">
                  <Users className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                  <span>Voter Attendance</span>
                </div>
                <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm text-muted-foreground">
                  <ShoppingCart className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                  <span>Orders Management</span>
                </div>
              </div>
              <Button 
                className="w-full text-sm sm:text-base" 
                onClick={(e) => {
                  e.stopPropagation();
                  setMode('operations');
                }}
              >
                Enter Operations
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default StaffDashboardMode;