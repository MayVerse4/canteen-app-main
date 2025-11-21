import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronDown, Clock } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface TimeSlot {
  time: string;
  available: boolean;
  bookedCount: number;
  capacity: number;
}

interface TimeSlotDropdownProps {
  selectedTime: string | null;
  onTimeSelect: (time: string) => void;
  tableCapacity: number;
  existingBookings: Array<{ time_slot: string; party_size: number }>;
}

export const TimeSlotDropdown = ({ 
  selectedTime, 
  onTimeSelect, 
  tableCapacity,
  existingBookings 
}: TimeSlotDropdownProps) => {
  const [isOpen, setIsOpen] = useState(false);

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
  const availableSlots = timeSlots.filter(slot => slot.available);
  const selectedSlot = timeSlots.find(slot => slot.time === selectedTime);

  return (
    <Card className="p-6 space-y-4">
      <h3 className="font-semibold text-lg text-card-foreground flex items-center gap-2">
        <Clock className="w-5 h-5" />
        Select Time Slot
      </h3>
      
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <Button 
            variant="outline" 
            className="w-full justify-between h-12 text-left"
          >
            <div className="flex flex-col items-start">
              <span className="font-medium">
                {selectedTime || "Choose a time slot"}
              </span>
              {selectedSlot && (
                <span className="text-xs text-muted-foreground">
                  {selectedSlot.bookedCount}/{selectedSlot.capacity} booked, {selectedSlot.capacity - selectedSlot.bookedCount} left
                </span>
              )}
            </div>
            <ChevronDown className="h-4 w-4 opacity-50" />
          </Button>
        </DropdownMenuTrigger>
        
        <DropdownMenuContent className="w-80 max-h-64 overflow-y-auto">
          {timeSlots.map((slot) => (
            <DropdownMenuItem
              key={slot.time}
              className={`flex justify-between items-center p-3 cursor-pointer ${
                !slot.available 
                  ? 'opacity-50 cursor-not-allowed' 
                  : selectedTime === slot.time 
                    ? 'bg-primary/10 text-primary' 
                    : 'hover:bg-secondary/50'
              }`}
              disabled={!slot.available}
              onSelect={() => {
                if (slot.available) {
                  onTimeSelect(slot.time);
                  setIsOpen(false);
                }
              }}
            >
              <div className="flex flex-col">
                <span className="font-medium">{slot.time}</span>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{slot.bookedCount}/{slot.capacity} booked</span>
                  {slot.available ? (
                    <span className="text-green-600">• {slot.capacity - slot.bookedCount} seats left</span>
                  ) : (
                    <span className="text-red-600">• Fully booked</span>
                  )}
                </div>
              </div>
              
              {!slot.available && (
                <span className="text-xs bg-red-100 text-red-600 px-2 py-1 rounded">
                  FULL
                </span>
              )}
              
              {selectedTime === slot.time && (
                <span className="text-xs bg-primary text-primary-foreground px-2 py-1 rounded">
                  Selected
                </span>
              )}
            </DropdownMenuItem>
          ))}
          
          {availableSlots.length === 0 && (
            <div className="p-4 text-center text-muted-foreground">
              <p className="text-sm">No available time slots</p>
              <p className="text-xs">All slots are fully booked</p>
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      
      {availableSlots.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {availableSlots.length} of {timeSlots.length} time slots available
        </p>
      )}
    </Card>
  );
};