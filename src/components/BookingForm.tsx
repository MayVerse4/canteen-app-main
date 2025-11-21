import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { User, Phone, MessageSquare, Calendar, Clock, MapPin } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

interface BookingFormProps {
  tableName: string;
  selectedTime: string;
  onCancel: () => void;
  onConfirm: (bookingData: any) => void;
}

export const BookingForm = ({ tableName, selectedTime, onCancel, onConfirm }: BookingFormProps) => {
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    specialRequests: ""
  });
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast({
        title: "Name required",
        description: "Please enter your name to complete the booking.",
        variant: "destructive"
      });
      return;
    }

    onConfirm({
      ...formData,
      table: tableName,
      time: selectedTime,
      date: new Date().toLocaleDateString()
    });

    toast({
      title: "Booking confirmed!",
      description: `Table ${tableName} reserved for ${selectedTime}`,
    });
  };

  return (
    <Card className="p-6 space-y-6">
      <div className="space-y-4">
        <h2 className="text-2xl font-bold text-card-foreground">Confirm Booking</h2>
        
        <div className="flex flex-wrap gap-2">
          <Badge className="bg-secondary text-secondary-foreground">
            <MapPin className="w-3 h-3 mr-1" />
            {tableName}
          </Badge>
          <Badge className="bg-secondary text-secondary-foreground">
            <Clock className="w-3 h-3 mr-1" />
            {selectedTime}
          </Badge>
          <Badge className="bg-secondary text-secondary-foreground">
            <Calendar className="w-3 h-3 mr-1" />
            Today
          </Badge>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name" className="flex items-center gap-2">
            <User className="w-4 h-4" />
            Full Name *
          </Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
            placeholder="Enter your full name"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone" className="flex items-center gap-2">
            <Phone className="w-4 h-4" />
            Phone Number
          </Label>
          <Input
            id="phone"
            type="tel"
            value={formData.phone}
            onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
            placeholder="Your contact number"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="requests" className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4" />
            Special Requests
          </Label>
          <Textarea
            id="requests"
            value={formData.specialRequests}
            onChange={(e) => setFormData(prev => ({ ...prev, specialRequests: e.target.value }))}
            placeholder="Any dietary requirements or special requests..."
            rows={3}
          />
        </div>

        <div className="flex gap-3 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-1 bg-primary hover:bg-primary/90"
          >
            Confirm Booking
          </Button>
        </div>
      </form>
    </Card>
  );
};