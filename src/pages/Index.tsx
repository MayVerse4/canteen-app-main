import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableCard } from "@/components/TableCard";
import { TimeSlotPicker } from "@/components/TimeSlotPicker";
import { BookingForm } from "@/components/BookingForm";
import { UtensilsCrossed, Calendar, User, ChevronRight } from "lucide-react";
import canteenHero from "@/assets/canteen-hero.jpg";

type ViewMode = "browse" | "book" | "confirm";

interface Booking {
  id: string;
  table: string;
  time: string;
  date: string;
  name: string;
}

const Index = () => {
  const [viewMode, setViewMode] = useState<ViewMode>("browse");
  const [selectedTable, setSelectedTable] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [bookings, setBookings] = useState<Booking[]>([]);

  const tables = [
    { id: "T1", name: "Window Table 1", capacity: 4, location: "Near Window", available: true },
    { id: "T2", name: "Corner Booth", capacity: 6, location: "Corner Section", available: false, nextAvailable: "2:30 PM" },
    { id: "T3", name: "Center Table 3", capacity: 4, location: "Main Hall", available: true },
    { id: "T4", name: "High Table", capacity: 2, location: "Bar Area", available: true },
    { id: "T5", name: "Family Table", capacity: 8, location: "Family Section", available: false, nextAvailable: "3:00 PM" },
    { id: "T6", name: "Study Nook", capacity: 2, location: "Quiet Zone", available: true },
  ];

  const handleTableSelect = (tableId: string) => {
    const table = tables.find(t => t.id === tableId);
    if (table?.available) {
      setSelectedTable(table.name);
      setViewMode("book");
    }
  };

  const handleTimeSelect = (time: string) => {
    setSelectedTime(time);
  };

  const handleBookingConfirm = (bookingData: any) => {
    const newBooking: Booking = {
      id: `B${Date.now()}`,
      ...bookingData
    };
    setBookings([...bookings, newBooking]);
    
    // Reset to browse mode
    setViewMode("browse");
    setSelectedTable("");
    setSelectedTime("");
  };

  const handleCancel = () => {
    setViewMode("browse");
    setSelectedTable("");
    setSelectedTime("");
  };

  const proceedToBooking = () => {
    if (selectedTime) {
      setViewMode("confirm");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
                <UtensilsCrossed className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">Campus Canteen</h1>
                <p className="text-sm text-muted-foreground">Table Reservations</p>
              </div>
            </div>
            
            {bookings.length > 0 && (
              <Badge className="bg-booking-confirmed text-white">
                {bookings.length} booking{bookings.length !== 1 ? 's' : ''}
              </Badge>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      {viewMode === "browse" && (
        <div className="relative h-64 overflow-hidden">
          <img 
            src={canteenHero} 
            alt="Campus Canteen" 
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-6 left-6 text-white">
            <h2 className="text-3xl font-bold mb-2">Reserve Your Table</h2>
            <p className="text-white/90">Skip the wait, secure your spot</p>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6 space-y-6">
        {viewMode === "browse" && (
          <>
            <div className="flex items-center justify-between">
              <h3 className="text-2xl font-semibold text-foreground">Available Tables</h3>
              <div className="text-sm text-muted-foreground">
                {tables.filter(t => t.available).length} of {tables.length} available
              </div>
            </div>
            
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {tables.map((table) => (
                <TableCard
                  key={table.id}
                  id={table.id}
                  name={table.name}
                  capacity={table.capacity}
                  location={table.location}
                  available={table.available}
                  nextAvailable={table.nextAvailable}
                  canteenId="demo"
                  onBook={handleTableSelect}
                />
              ))}
            </div>
          </>
        )}

        {viewMode === "book" && (
          <div className="max-w-md mx-auto space-y-6">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Button variant="ghost" onClick={handleCancel} className="p-0 h-auto">
                ← Back to Tables
              </Button>
            </div>
            
            <Card className="p-6 space-y-4">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-card-foreground mb-2">{selectedTable}</h2>
                <Badge className="bg-secondary text-secondary-foreground">
                  <Calendar className="w-3 h-3 mr-1" />
                  Today, {new Date().toLocaleDateString()}
                </Badge>
              </div>
            </Card>
            
            <TimeSlotPicker 
              selectedTime={selectedTime}
              onTimeSelect={handleTimeSelect}
              tableCapacity={8}
              existingBookings={[]}
            />
            
            {selectedTime && (
              <Button
                onClick={proceedToBooking}
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                Continue to Booking
                <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </div>
        )}

        {viewMode === "confirm" && (
          <div className="max-w-md mx-auto">
            <div className="flex items-center gap-2 text-muted-foreground mb-6">
              <Button variant="ghost" onClick={() => setViewMode("book")} className="p-0 h-auto">
                ← Back to Time Selection
              </Button>
            </div>
            
            <BookingForm
              tableName={selectedTable}
              selectedTime={selectedTime}
              onCancel={handleCancel}
              onConfirm={handleBookingConfirm}
            />
          </div>
        )}
      </main>
    </div>
  );
};

export default Index;
