import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Calendar, Clock, Users, MapPin, RotateCcw, X, UserCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface AdditionalMember {
  name: string;
  usn: string;
}

interface Booking {
  id: string;
  booking_date: string;
  time_slot: string;
  party_size: number;
  status: string;
  user_id: string;
  canteens: {
    name: string;
    location: string;
  };
  canteen_tables: {
    table_number: string;
    location_detail: string;
  };
  additional_members?: AdditionalMember[];
  is_guest_booking?: boolean; // Flag to indicate if user is a guest in this booking
}

const MyBookings = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [realtimeChannel, setRealtimeChannel] = useState<any>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const fetchUserAndBookings = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session) {
          navigate('/auth');
          return;
        }

        await fetchBookings(session.user.id);
        setupRealtimeSubscription(session.user.id);
      } catch (error) {
        console.error('Error:', error);
        toast({
          title: "Error",
          description: "Failed to load your bookings. Please try again.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserAndBookings();

    // Cleanup realtime subscription on unmount
    return () => {
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
      }
    };
  }, [navigate, toast]);

  const setupRealtimeSubscription = (userId: string) => {
    const channel = supabase
      .channel('user-bookings-global-sync')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'bookings'
      }, (payload) => {
        console.log('MyBookings realtime change:', payload);
        // Refresh bookings when any booking changes (since user might be in additional_members)
        fetchBookings(userId);
      })
      .subscribe();

    setRealtimeChannel(channel);
  };

  const fetchBookings = async (userId: string) => {
    try {
      // Update booking statuses first
      await supabase.rpc('update_booking_statuses');
      
      // Clean up old bookings (older than yesterday)
      await supabase.rpc('cleanup_old_bookings');
      
      // First fetch user profile to get USN
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (profile) {
        setUserProfile(profile);
      }

      // Calculate date range (yesterday, today, tomorrow)
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const yesterdayStr = yesterday.toISOString().split('T')[0];
      const todayStr = today.toISOString().split('T')[0];
      const tomorrowStr = tomorrow.toISOString().split('T')[0];

      // Fetch bookings visible to the user (own + as guest via RLS)
      const { data: rows, error: selError } = await supabase
        .from('bookings')
        .select(`
          *,
          canteens (
            name,
            location
          ),
          canteen_tables (
            table_number,
            location_detail
          )
        `)
        .gte('booking_date', yesterdayStr)
        .lte('booking_date', tomorrowStr)
        .order('booking_date', { ascending: false });

      if (selError) {
        console.error('Error fetching bookings:', selError);
      }

      const processed = (rows || []).map((b: any) => ({
        ...b,
        is_guest_booking: b.user_id !== userId,
      }));

      setBookings(processed);
    } catch (error) {
      console.error('Error fetching bookings:', error);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    try {
      const { error } = await supabase
        .from('bookings')
        .update({ status: 'cancelled' })
        .eq('id', bookingId);

      if (error) throw error;

      toast({
        title: "Booking Cancelled",
        description: "Your booking has been cancelled successfully.",
      });

      // Refresh bookings after successful cancellation
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        fetchBookings(session.user.id);
      }
    } catch (error) {
      console.error('Error cancelling booking:', error);
      toast({
        title: "Error",
        description: "Failed to cancel booking. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleRepeatBooking = async (booking: Booking, targetDate: string) => {
    try {
      // Use atomic booking function for capacity and USN checking
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: result, error } = await supabase.rpc('create_booking_atomic', {
        p_user_id: session.user.id,
        p_canteen_id: booking.canteens ? Object.values(booking.canteens)[0] : '', // Get canteen ID from booking
        p_table_id: booking.canteen_tables ? Object.values(booking.canteen_tables)[0] : '', // Get table ID from booking
        p_booking_date: targetDate,
        p_time_slot: booking.time_slot,
        p_party_size: booking.party_size,
        p_additional_members: booking.additional_members ? JSON.stringify(booking.additional_members) : '[]',
        p_exclude_self: false
      });

      if (error) throw error;

      if (!(result as any).success) {
        toast({
          title: "Booking Failed",
          description: (result as any).error,
          variant: "destructive",
        });
        return;
      }

      const dateLabel = targetDate === new Date().toISOString().split('T')[0] ? 'today' : 'tomorrow';
      toast({
        title: "Booking Created",
        description: `Same booking created for ${dateLabel}`,
      });

      // Refresh bookings
      fetchBookings(session.user.id);
    } catch (error) {
      console.error('Error repeating booking:', error);
      toast({
        title: "Error",
        description: "Failed to repeat booking. Please try again.",
        variant: "destructive",
      });
    }
  };

  const isToday = (date: string) => {
    return date === new Date().toISOString().split('T')[0];
  };

  const isTomorrow = (date: string) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return date === tomorrow.toISOString().split('T')[0];
  };

  const getTodayDate = () => {
    return new Date().toISOString().split('T')[0];
  };

  const getTomorrowDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-muted-foreground">Loading your bookings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate("/")} className="p-2">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold text-foreground">My Bookings</h1>
              <p className="text-sm text-muted-foreground">
                {bookings.length > 0 && (
                  <>
                    {bookings.filter(b => !b.is_guest_booking).length} created, {bookings.filter(b => b.is_guest_booking).length} as guest
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        {bookings.length === 0 ? (
          <Card className="p-8 text-center">
            <h2 className="text-xl font-semibold text-foreground mb-2">No Bookings Found</h2>
            <p className="text-muted-foreground mb-4">You haven't made any table reservations yet.</p>
            <Button onClick={() => navigate("/")}>
              Make Your First Booking
            </Button>
          </Card>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => (
              <Card key={booking.id} className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="space-y-2">
                    <h3 className="text-lg font-semibold text-foreground">
                      {booking.canteens?.name} - Table {booking.canteen_tables?.table_number}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      <Badge className="bg-secondary text-secondary-foreground">
                        <MapPin className="w-3 h-3 mr-1" />
                        {booking.canteen_tables?.location_detail}
                      </Badge>
                      <Badge className="bg-secondary text-secondary-foreground">
                        <Calendar className="w-3 h-3 mr-1" />
                        {new Date(booking.booking_date).toLocaleDateString()}
                      </Badge>
                      <Badge className="bg-secondary text-secondary-foreground">
                        <Clock className="w-3 h-3 mr-1" />
                        {booking.time_slot}
                      </Badge>
                      <Badge className="bg-secondary text-secondary-foreground">
                        <Users className="w-3 h-3 mr-1" />
                        {booking.party_size} people
                      </Badge>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {booking.is_guest_booking && (
                      <Badge variant="outline" className="text-xs">
                        <UserCheck className="h-3 w-3 mr-1" />
                        Guest
                      </Badge>
                    )}
                     <Badge 
                      variant={
                        booking.status === 'confirmed' ? 'default' : 
                        booking.status === 'completed' ? 'secondary' : 
                        'destructive'
                      }
                      className={
                        booking.status === 'confirmed' ? 'bg-booking-confirmed text-white' : 
                        booking.status === 'completed' ? 'bg-secondary text-secondary-foreground' : 
                        'bg-destructive text-destructive-foreground'
                      }
                    >
                      {booking.status === 'confirmed' ? 'Confirmed' : 
                       booking.status === 'completed' ? 'Completed' : 
                       booking.status === 'cancelled' ? 'Cancelled' : booking.status}
                    </Badge>
                  </div>
                </div>

                {/* Show additional members if any */}
                {booking.additional_members && (
                  (() => {
                    try {
                      let members;
                      if (typeof booking.additional_members === 'string') {
                        members = JSON.parse(booking.additional_members);
                      } else {
                        members = booking.additional_members;
                      }
                      
                      if (Array.isArray(members) && members.length > 0) {
                        return (
                          <div className="mb-4">
                            <p className="text-sm font-medium text-muted-foreground mb-2">
                              {booking.is_guest_booking ? "Other members:" : "Additional members:"}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {members.map((member, index) => (
                                <Badge key={index} variant="outline" className="text-xs">
                                  {member.name} ({member.usn})
                                </Badge>
                              ))}
                            </div>
                          </div>
                        );
                      }
                    } catch (error) {
                      console.error('Error parsing additional_members:', error);
                    }
                    return null;
                  })()
                )}

                {!booking.is_guest_booking && (
                  <div className="flex gap-2 pt-2">
                    {isToday(booking.booking_date) && (
                      <Button
                        onClick={() => handleRepeatBooking(booking, getTomorrowDate())}
                        variant="outline"
                        size="sm"
                        className="flex-1"
                      >
                        <RotateCcw className="w-4 h-4 mr-1" />
                        Book Same Tomorrow
                      </Button>
                    )}
                    
                    {isTomorrow(booking.booking_date) && (
                      <Button
                        onClick={() => handleRepeatBooking(booking, getTodayDate())}
                        variant="outline"
                        size="sm"
                        className="flex-1"
                      >
                        <RotateCcw className="w-4 h-4 mr-1" />
                        Book Same Today
                      </Button>
                    )}

                    {booking.status === 'confirmed' && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="destructive" size="sm" className="flex-1">
                            <X className="w-4 h-4 mr-1" />
                            Cancel
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Cancel Booking</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to cancel this booking? This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Keep Booking</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleCancelBooking(booking.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Cancel Booking
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                )}

                {booking.is_guest_booking && (
                  <div className="pt-2">
                    <p className="text-xs text-muted-foreground">
                      You're a guest in this booking. Contact the organizer to make changes.
                    </p>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default MyBookings;