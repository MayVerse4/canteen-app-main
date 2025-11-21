import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Users, MapPin, Calendar, Clock, Minus, Plus, X, AlertTriangle } from "lucide-react";
import { TableCard } from "@/components/TableCard";
import { TimeSlotDropdown } from "@/components/TimeSlotDropdown";
import { useToast } from "@/hooks/use-toast";

interface Canteen {
  id: string;
  name: string;
  location: string;
}

interface Table {
  id: string;
  table_number: string;
  capacity: number;
  location_detail: string;
  is_available: boolean;
}

interface AdditionalMember {
  name: string;
  usn: string;
}

type ViewMode = "tables" | "booking" | "confirm";

export const TableBooking = () => {
  const { canteenId } = useParams();
  const [canteen, setCanteen] = useState<Canteen | null>(null);
  const [tables, setTables] = useState<Table[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("tables");
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [user, setUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [partySize, setPartySize] = useState(1);
  const [additionalMembers, setAdditionalMembers] = useState<AdditionalMember[]>([]);
  const [existingBookings, setExistingBookings] = useState<any[]>([]);
  const [excludeSelf, setExcludeSelf] = useState(false);
  const [remainingSeats, setRemainingSeats] = useState<number | null>(null);
  const [realtimeChannel, setRealtimeChannel] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const fetchUserAndData = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session) {
          navigate('/auth');
          return;
        }

        setUser(session.user);

        // Fetch user profile
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', session.user.id)
          .single();

        if (profile) {
          setUserProfile(profile);
        }

        if (canteenId) {
          await Promise.all([
            fetchCanteen(canteenId),
            fetchTables(canteenId),
            fetchExistingBookings(session.user.id, canteenId)
          ]);
          
          // Set up realtime subscription for bookings in this canteen
          setupRealtimeSubscription(canteenId);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
        toast({
          title: "Error",
          description: "Failed to load booking data. Please try again.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserAndData();

    // Cleanup realtime subscription on unmount
    return () => {
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
      }
    };
  }, [canteenId, navigate, toast]);

  // Separate useEffect to handle remaining seats updates
  useEffect(() => {
    if (selectedTable && selectedTime) {
      updateRemainingSeats();
    }
  }, [existingBookings, selectedTable, selectedTime]);

  const setupRealtimeSubscription = (canteenId: string) => {
    // Use GLOBAL subscription since USN conflicts are checked across ALL canteens
    const channel = supabase
      .channel('global-bookings-sync')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'bookings'
        // No filter - listen to ALL booking changes globally
      }, (payload) => {
        console.log('Global realtime booking change:', payload);
        // Always refresh data for current canteen when ANY booking changes
        fetchExistingBookings(user?.id || '', canteenId);
        // Also refresh tables data to update availability
        fetchTables(canteenId);
      })
      .subscribe();

    setRealtimeChannel(channel);
  };

  const fetchCanteen = async (canteenId: string) => {
    try {
      const { data, error } = await supabase
        .from('canteens')
        .select('*')
        .eq('id', canteenId)
        .single();

      if (error) throw error;
      setCanteen(data);
    } catch (error) {
      console.error('Error fetching canteen:', error);
    }
  };

  const fetchTables = async (canteenId: string) => {
    try {
      const { data, error } = await supabase
        .from('canteen_tables')
        .select('*')
        .eq('canteen_id', canteenId)
        .eq('is_available', true)
        .order('table_number');

      if (error) throw error;
      setTables(data || []);
    } catch (error) {
      console.error('Error fetching tables:', error);
    }
  };

  const fetchExistingBookings = async (userId: string, canteenId: string) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const { data: totals, error } = await supabase.rpc('get_canteen_slot_totals', {
        p_canteen_id: canteenId,
        p_booking_date: today,
      });

      if (error) {
        console.error('Error fetching slot totals:', error);
        return;
      }

      const normalized =
        (totals as any[] | null)?.map((row: any) => ({
          table_id: row.table_id,
          time_slot: row.time_slot,
          party_size: row.total_booked ?? 0,
        })) ?? [];

      setExistingBookings(normalized);
      console.log('Slot totals for canteen:', normalized);
    } catch (error) {
      console.error('Error fetching existing bookings:', error);
    }
  };

  const updateRemainingSeats = async () => {
    if (!selectedTable || !selectedTime || !canteenId) return;

    try {
      const today = new Date().toISOString().split('T')[0];
      
      const { data: totals, error } = await supabase.rpc('get_table_slot_totals', {
        p_table_id: selectedTable.id,
        p_booking_date: today,
      });

      if (error) {
        console.error('Error fetching table slot totals:', error);
        return;
      }

      const found = (totals as any[] | null)?.find((r: any) => r.time_slot === selectedTime);
      const bookedSeats = found?.total_booked ?? 0;
      const remaining = selectedTable.capacity - bookedSeats;
      setRemainingSeats(remaining);
    } catch (error) {
      console.error('Error updating remaining seats:', error);
    }
  };

  const handleTableSelect = (tableId: string) => {
    const table = tables.find(t => t.id === tableId);
    if (table) {
      setSelectedTable(table);
      setSelectedTime(null); // Reset time selection
      setPartySize(1);
      setAdditionalMembers([]);
      setRemainingSeats(null);
      setViewMode("booking");
    }
  };

  const handleTimeSelect = (time: string) => {
    setSelectedTime(time);
    // Update remaining seats when time is selected
    if (selectedTable) {
      updateRemainingSeats();
    }
    // Reset party size to 1 when changing time slots to avoid issues
    setPartySize(1);
    setAdditionalMembers([]);
  };

  const handlePartySizeChange = (newSize: number) => {
    const maxAllowed = getMaxPartySize();
    if (newSize < 1 || newSize > maxAllowed) return;
    
    setPartySize(newSize);
    
    // Adjust additional members array based on party size
    // If exclude self is true, all party members are additional
    // If exclude self is false, additional members = party size - 1 (excluding creator)
    const additionalMembersCount = excludeSelf ? newSize : newSize - 1;
    
    if (additionalMembersCount > additionalMembers.length) {
      // Add more members
      const membersToAdd = additionalMembersCount - additionalMembers.length;
      const newMembers = Array(membersToAdd).fill(null).map(() => ({ name: "", usn: "" }));
      setAdditionalMembers([...additionalMembers, ...newMembers]);
    } else if (additionalMembersCount < additionalMembers.length) {
      // Remove excess members
      setAdditionalMembers(additionalMembers.slice(0, additionalMembersCount));
    }
  };

  const getMaxPartySize = () => {
    if (remainingSeats === null) return 6; // Default max if not yet calculated
    return Math.max(1, remainingSeats);
  };

  const updateAdditionalMember = (index: number, field: keyof AdditionalMember, value: string) => {
    const updatedMembers = [...additionalMembers];
    updatedMembers[index] = { ...updatedMembers[index], [field]: value };
    setAdditionalMembers(updatedMembers);
  };

  const validateForm = () => {
    // If exclude self is true and no additional members, we need at least one person
    if (excludeSelf && additionalMembers.length === 0) {
      toast({
        title: "No Guests Added",
        description: "Please add at least one person to book for.",
        variant: "destructive",
      });
      return false;
    }

    // Check for duplicate USNs in the form
    const usns = additionalMembers.map(member => member.usn.trim()).filter(usn => usn);
    const uniqueUSNs = new Set(usns);
    
    if (usns.length !== uniqueUSNs.size) {
      toast({
        title: "Duplicate USN",
        description: "Each person can only be added once to the booking.",
        variant: "destructive",
      });
      return false;
    }

    // Add creator's USN to check for duplicates (if not excluded and has USN)
    if (!excludeSelf && userProfile?.usn && userProfile.usn.trim() !== '') {
      if (usns.includes(userProfile.usn.trim())) {
        toast({
          title: "Duplicate USN",
          description: "Your USN is already included as the booking creator.",
          variant: "destructive",
        });
        return false;
      }
    }

    // Validate USN format (basic check) - only for non-empty USNs
    const usnPattern = /^[A-Z0-9]{10}$/;
    for (const member of additionalMembers) {
      if (member.usn.trim() && !usnPattern.test(member.usn.trim())) {
        toast({
          title: "Invalid USN",
          description: "USN must be 10 characters (letters and numbers only).",
          variant: "destructive",
        });
        return false;
      }
    }

    // Ensure all additional members have names and USNs (only if we have any additional members)
    for (const member of additionalMembers) {
      if (!member.name.trim()) {
        toast({
          title: "Incomplete Information",
          description: "Please provide names for all additional members.",
          variant: "destructive",
        });
        return false;
      }
      
      if (!member.usn.trim()) {
        toast({
          title: "Missing USN",
          description: "Please provide USN for all additional members to prevent double booking.",
          variant: "destructive",
        });
        return false;
      }
    }

    return true;
  };

  const handleBookingConfirm = async () => {
    if (!selectedTable || !selectedTime || !user || !canteenId) {
      toast({
        title: "Missing Information",
        description: "Please select a table and time slot.",
        variant: "destructive",
      });
      return;
    }

    if (!validateForm()) {
      return;
    }

    try {
      const today = new Date().toISOString().split('T')[0];
      
      console.log('Attempting booking with:', {
        user_id: user.id,
        canteen_id: canteenId,
        table_id: selectedTable.id,
        booking_date: today,
        time_slot: selectedTime,
        party_size: partySize,
        additional_members: additionalMembers,
        exclude_self: excludeSelf,
        user_usn: userProfile?.usn
      });
      
      // Use the atomic booking function
      const { data: result, error } = await supabase.rpc('create_booking_atomic', {
        p_user_id: user.id,
        p_canteen_id: canteenId,
        p_table_id: selectedTable.id,
        p_booking_date: today,
        p_time_slot: selectedTime,
        p_party_size: partySize,
        p_additional_members: additionalMembers.length > 0 ? JSON.stringify(additionalMembers) : '[]',
        p_exclude_self: excludeSelf
      });

      console.log('Booking result:', { result, error });

      if (error) {
        console.error('Supabase RPC error:', error);
        toast({
          title: "Booking Failed",
          description: error.message || "Database error occurred. Please try again.",
          variant: "destructive",
        });
        return;
      }

      if (!(result as any).success) {
        toast({
          title: "Booking Failed",
          description: (result as any).error || "Unknown error occurred",
          variant: "destructive",
        });
        
        // Update remaining seats display
        if ((result as any).remaining !== undefined) {
          setRemainingSeats((result as any).remaining);
        }
        return;
      }

      toast({
        title: "Booking Confirmed",
        description: `Your table has been booked for ${selectedTime} at Table ${selectedTable.table_number}.`,
      });

      // Refresh data and go to bookings
      await fetchExistingBookings(user.id, canteenId);
      navigate('/my-bookings');
    } catch (error) {
      console.error('Booking error:', error);
      toast({
        title: "Booking Failed",
        description: error instanceof Error ? error.message : "Unable to complete your booking. Please try again.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-muted-foreground">Loading...</p>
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
            <Button variant="ghost" onClick={() => navigate(`/canteen/${canteenId}`)} className="p-2">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold text-foreground">{canteen?.name}</h1>
              <p className="text-sm text-muted-foreground">{canteen?.location}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        {viewMode === "tables" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-foreground mb-2">Available Tables</h2>
              <p className="text-muted-foreground">Select a table to make your reservation</p>
            </div>
            
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {tables.map((table) => (
                <TableCard
                  key={table.id}
                  id={table.id}
                  name={`Table ${table.table_number}`}
                  capacity={table.capacity}
                  location={table.location_detail}
                  available={table.is_available}
                  canteenId={canteenId || ""}
                  onBook={handleTableSelect}
                />
              ))}
            </div>
          </div>
        )}

        {viewMode === "booking" && selectedTable && (
          <div className="max-w-md mx-auto space-y-6">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Button variant="ghost" onClick={() => setViewMode("tables")} className="p-0 h-auto">
                ← Back to Tables
              </Button>
            </div>
            
            <Card className="p-6 space-y-4">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-card-foreground mb-2">Table {selectedTable.table_number}</h2>
                <div className="flex flex-wrap gap-2 justify-center">
                  <Badge className="bg-secondary text-secondary-foreground">
                    <MapPin className="w-3 h-3 mr-1" />
                    {selectedTable.location_detail}
                  </Badge>
                  <Badge className="bg-secondary text-secondary-foreground">
                    <Users className="w-3 h-3 mr-1" />
                    Seats {selectedTable.capacity}
                  </Badge>
                  <Badge className="bg-secondary text-secondary-foreground">
                    <Calendar className="w-3 h-3 mr-1" />
                    Today
                  </Badge>
                </div>
              </div>
            </Card>
            
            <TimeSlotDropdown
              selectedTime={selectedTime}
              onTimeSelect={handleTimeSelect}
              tableCapacity={selectedTable.capacity}
              existingBookings={existingBookings.filter(
                booking => booking.table_id === selectedTable.id
              )}
            />

            {selectedTime && (
              <Card className="p-6 space-y-4">
                <h3 className="text-lg font-semibold">Booking Details</h3>
                
                <div className="space-y-4">
                  {remainingSeats !== null && (
                    <div className="p-3 bg-accent/50 rounded-lg">
                      <div className="flex items-center gap-2 text-sm">
                        <Users className="h-4 w-4" />
                        <span>
                          {selectedTable.capacity - remainingSeats}/{selectedTable.capacity} booked 
                          - {remainingSeats} available
                        </span>
                        {remainingSeats === 0 && (
                          <Badge variant="secondary" className="ml-2">
                            <AlertTriangle className="h-3 w-3 mr-1" />
                            Full
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="exclude-self">Exclude me from this booking</Label>
                      <Switch
                        id="exclude-self"
                        checked={excludeSelf}
                        onCheckedChange={(checked) => {
                          setExcludeSelf(checked);
                          // Adjust party size and additional members when toggling exclude self
                          const newAdditionalCount = checked ? partySize : partySize - 1;
                          if (newAdditionalCount !== additionalMembers.length) {
                            if (newAdditionalCount > additionalMembers.length) {
                              const membersToAdd = newAdditionalCount - additionalMembers.length;
                              const newMembers = Array(membersToAdd).fill(null).map(() => ({ name: "", usn: "" }));
                              setAdditionalMembers([...additionalMembers, ...newMembers]);
                            } else {
                              setAdditionalMembers(additionalMembers.slice(0, newAdditionalCount));
                            }
                          }
                        }}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {excludeSelf 
                        ? "You won't be included in this booking - book only for others" 
                        : "You'll be included as the primary booker"
                      }
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="party-size">
                      {excludeSelf ? "Total People" : "Party Size (including you)"}
                    </Label>
                    <div className="flex items-center gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => handlePartySizeChange(partySize - 1)}
                        disabled={partySize <= 1}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="text-lg font-medium w-8 text-center">{partySize}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => handlePartySizeChange(partySize + 1)}
                        disabled={partySize >= getMaxPartySize()}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                    {remainingSeats !== null && partySize > remainingSeats && (
                      <p className="text-sm text-destructive">
                        Only {remainingSeats} seats available
                      </p>
                    )}
                  </div>

                  {additionalMembers.length > 0 && (
                    <div className="space-y-3">
                      <Label>{excludeSelf ? "People to Book For" : "Additional Members"}</Label>
                      {additionalMembers.map((member, index) => (
                        <div key={index} className="space-y-2 p-3 border rounded-lg">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium">
                              {excludeSelf ? `Person ${index + 1}` : `Member ${index + 1}`}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 gap-2">
                            <div>
                              <Label htmlFor={`member-${index}-name`}>Name *</Label>
                              <Input
                                id={`member-${index}-name`}
                                type="text"
                                placeholder="Enter full name"
                                value={member.name}
                                onChange={(e) => updateAdditionalMember(index, "name", e.target.value)}
                                required
                              />
                            </div>
                            <div>
                              <Label htmlFor={`member-${index}-usn`}>USN *</Label>
                              <Input
                                id={`member-${index}-usn`}
                                type="text"
                                placeholder="Enter USN (10 characters)"
                                value={member.usn}
                                maxLength={10}
                                onChange={(e) => updateAdditionalMember(index, "usn", e.target.value.toUpperCase())}
                                required
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <Button
                      onClick={() => setViewMode("tables")}
                      variant="outline"
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                    <Button 
                      onClick={handleBookingConfirm}
                      className="flex-1 bg-primary hover:bg-primary/90"
                      disabled={
                        !selectedTime || 
                        remainingSeats === 0 || 
                        (remainingSeats !== null && partySize > remainingSeats)
                      }
                    >
                      {remainingSeats === 0 ? "Table Full" : "Confirm Booking"}
                    </Button>
                  </div>
                </div>
              </Card>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default TableBooking;