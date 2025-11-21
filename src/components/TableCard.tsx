import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, MapPin, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface TableCardProps {
  id: string;
  name: string;
  capacity: number;
  location: string;
  available: boolean;
  nextAvailable?: string;
  canteenId: string;
  onBook: (tableId: string) => void;
}

export const TableCard = ({ 
  id, 
  name, 
  capacity, 
  location, 
  available, 
  nextAvailable,
  canteenId,
  onBook 
}: TableCardProps) => {
  const [currentBookings, setCurrentBookings] = useState(0);
  const [realtimeChannel, setRealtimeChannel] = useState<any>(null);

  useEffect(() => {
    fetchCurrentBookings();
    setupRealtimeSubscription();

    return () => {
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
      }
    };
  }, [id]);

  const setupRealtimeSubscription = () => {
    // Use broader subscription to catch all booking changes that might affect this table
    const channel = supabase
      .channel(`table-${id}-global-sync`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'bookings'
        // No filter - listen to all changes since USN conflicts are global
      }, (payload) => {
        console.log('Table realtime change:', payload);
        // Refresh current bookings whenever ANY booking changes
        fetchCurrentBookings();
      })
      .subscribe();

    setRealtimeChannel(channel);
  };

  const fetchCurrentBookings = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const { data: bookings } = await supabase
        .from('bookings')
        .select('party_size, time_slot')
        .eq('table_id', id)
        .eq('booking_date', today)
        .eq('status', 'confirmed');

      const totalBooked = bookings?.reduce((sum, booking) => sum + booking.party_size, 0) || 0;
      setCurrentBookings(totalBooked);
    } catch (error) {
      console.error('Error fetching current bookings:', error);
    }
  };

  return (
    <Card className="p-4 space-y-3 shadow-lg border-0 bg-card hover:shadow-xl transition-shadow duration-300">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg text-card-foreground">{name}</h3>
        <Badge 
          variant={available ? "default" : "secondary"}
          className={available ? "bg-booking-confirmed text-white" : ""}
        >
          {available ? "Available" : "Occupied"}
        </Badge>
      </div>
      
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-muted-foreground">
          <MapPin className="w-4 h-4" />
          <span className="text-sm">{location}</span>
        </div>
        
        {!available && nextAvailable && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="w-4 h-4" />
            <span className="text-sm">Next: {nextAvailable}</span>
          </div>
        )}
      </div>
      
      <Button 
        onClick={() => onBook(id)}
        disabled={!available}
        className="w-full bg-primary hover:bg-primary/90 text-primary-foreground transition-colors"
      >
        {available ? "Select Table" : "View Schedule"}
      </Button>
    </Card>
  );
};