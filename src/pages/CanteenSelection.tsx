import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Users, UtensilsCrossed, ArrowRight, LogOut, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import kappiKuteeraImage from "@/assets/kappi-kuteera.jpg";
import foodcourtImage from "@/assets/foodcourt.jpg";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

interface Canteen {
  id: string;
  name: string;
  location: string;
  description: string;
  image_url: string;
}

const CanteenSelection = () => {
  const [canteens, setCanteens] = useState<Canteen[]>([]);
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [feedback, setFeedback] = useState("");
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    // Check authentication
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
        return;
      }
      setUser(session.user);
      fetchUserProfile(session.user.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        navigate("/auth");
      }
    });

    fetchCanteens();

    return () => subscription.unsubscribe();
  }, [navigate]);

  const fetchUserProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error || !data) {
        toast({ title: 'Account not found', description: 'Please sign up to continue.', variant: 'destructive' });
        await supabase.auth.signOut();
        navigate('/auth');
        return;
      }
      setUserProfile(data);
    } catch (error: any) {
      toast({ title: 'Error', description: 'Failed to load profile', variant: 'destructive' });
      await supabase.auth.signOut();
      navigate('/auth');
    }
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
      navigate("/auth");
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const fetchCanteens = async () => {
    try {
      const { data, error } = await supabase
        .from('canteens')
        .select('*')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;

      // Add local images to canteens
      const canteensWithImages = data?.map(canteen => ({
        ...canteen,
        image_url: canteen.name === 'Kappi Kuteera' ? kappiKuteeraImage : foodcourtImage
      })) || [];

      setCanteens(canteensWithImages);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to load canteens",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCanteenSelect = (canteenId: string) => {
    navigate(`/canteen/${canteenId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-muted-foreground">Loading canteens...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 space-y-8">
      <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 auto-rows-fr">
        {canteens.map((canteen) => (
          <Card 
            key={canteen.id} 
            className="overflow-hidden group hover:shadow-xl transition-all duration-300 cursor-pointer h-full flex flex-col"
            onClick={() => handleCanteenSelect(canteen.id)}
          >
            <div className="relative h-40 sm:h-48 overflow-hidden">
              <img 
                src={canteen.image_url} 
                alt={canteen.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <div className="absolute bottom-3 sm:bottom-4 left-3 sm:left-4">
                <h3 className="text-lg sm:text-xl font-bold text-white mb-1">{canteen.name}</h3>
                <div className="flex items-center gap-1 text-white/90">
                  <MapPin className="w-3 h-3 sm:w-4 sm:h-4" />
                  <span className="text-xs sm:text-sm">{canteen.location}</span>
                </div>
              </div>
            </div>
            
            <div className="p-4 sm:p-6 space-y-3 sm:space-y-4 flex-1 flex flex-col">
              <p className="text-muted-foreground leading-relaxed text-sm sm:text-base flex-1">
                {canteen.description}
              </p>
              
              <div className="flex justify-center pt-2">
                <div className="flex items-center gap-2 text-primary text-sm sm:text-base font-medium group-hover:gap-3 transition-all">
                  <span>Select Canteen</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {canteens.length === 0 && (
        <div className="text-center py-12">
          <UtensilsCrossed className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-foreground mb-2">No Canteens Available</h3>
          <p className="text-muted-foreground">Check back later for available dining options.</p>
        </div>
      )}
    </div>
  );

};

export default CanteenSelection;