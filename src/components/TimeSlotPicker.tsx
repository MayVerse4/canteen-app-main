import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

interface TimeSlot {
  time: string;
  available: boolean;
  bookedCount: number;
  capacity: number;
}

interface TimeSlotPickerProps {
  selectedTime: string | null;
  onTimeSelect: (time: string) => void;
  tableCapacity: number;
  existingBookings: Array<{ time_slot: string; party_size: number }>;
}

export const TimeSlotPicker = ({ 
  selectedTime, 
  onTimeSelect, 
  tableCapacity,
  existingBookings 
}: TimeSlotPickerProps) => {
  // Generate time slots from 8:30 AM to 4:30 PM with 30-minute intervals
  const generateTimeSlots = (): TimeSlot[] => {
    const slots: TimeSlot[] = [];
    const startHour = 8;
    const startMinute = 30;
    const endHour = 16;
    const endMinute = 30;
    
    let currentHour = startHour;
    let currentMinute = startMinute;
    
    while (currentHour < endHour || (currentHour === endHour && currentMinute <= endMinute)) {
      const timeString = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`;
      const displayTime = formatTime(timeString);
      
      // Calculate how many people are already booked for this time
      const bookedCount = existingBookings
        .filter(booking => booking.time_slot === displayTime)
        .reduce((total, booking) => total + booking.party_size, 0);
      
      slots.push({
        time: displayTime,
        available: bookedCount < tableCapacity,
        bookedCount,
        capacity: tableCapacity
      });
      
      // Increment by 30 minutes
      currentMinute += 30;
      if (currentMinute >= 60) {
        currentMinute = 0;
        currentHour++;
      }
    }
    
    return slots;
  };

  const formatTime = (time24: string): string => {
    const [hours, minutes] = time24.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
  };

  const timeSlots = generateTimeSlots();

  return (
    <Card className="p-4 space-y-4">
      <h3 className="font-semibold text-lg text-card-foreground">Select Time</h3>
      
      <div className="grid grid-cols-2 gap-3">
        {timeSlots.map((slot) => (
          <div key={slot.time} className="space-y-1">
            <Badge
              variant={
                selectedTime === slot.time 
                  ? "default" 
                  : slot.available 
                    ? "outline" 
                    : "secondary"
              }
              className={`
                p-3 text-center transition-all duration-300 justify-center w-full
                ${selectedTime === slot.time 
                  ? "bg-primary text-primary-foreground shadow-lg border-primary ring-2 ring-primary/20 cursor-pointer" 
                  : slot.available 
                    ? "hover:bg-primary/10 hover:border-primary/50 border-primary/30 cursor-pointer hover:shadow-sm" 
                    : "opacity-30 cursor-not-allowed bg-destructive/10 text-destructive border-destructive/20 hover:opacity-30"
                }
              `}
              onClick={() => slot.available && onTimeSelect(slot.time)}
            >
              {slot.time}
              {!slot.available && (
                <span className="block text-xs mt-1 font-medium">FULL</span>
              )}
            </Badge>
            <p className="text-xs text-center text-muted-foreground">
              {slot.bookedCount}/{slot.capacity} booked
              {slot.available 
                ? `, ${slot.capacity - slot.bookedCount} left` 
                : " - Fully booked"
              }
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
};