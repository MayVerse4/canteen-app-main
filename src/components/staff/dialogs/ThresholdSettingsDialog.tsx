import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface ThresholdSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canteenId: string;
  currentThreshold: number;
  currentMessage: string;
  onSuccess: () => void;
}

const ThresholdSettingsDialog = ({ 
  open, 
  onOpenChange, 
  canteenId, 
  currentThreshold, 
  currentMessage, 
  onSuccess 
}: ThresholdSettingsDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    threshold: "",
    message: ""
  });
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setFormData({
        threshold: currentThreshold.toString(),
        message: currentMessage
      });
    }
  }, [open, currentThreshold, currentMessage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const threshold = parseInt(formData.threshold);
    if (isNaN(threshold) || threshold < 1 || threshold > 200) {
      toast({
        title: "Invalid threshold",
        description: "Threshold must be between 1 and 200",
        variant: "destructive"
      });
      return;
    }

    if (!formData.message.trim()) {
      toast({
        title: "Missing message",
        description: "Please provide a custom message",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      // Update threshold using the RPC function
      const { data: thresholdData, error: thresholdError } = await supabase
        .rpc('update_vote_threshold', {
          p_canteen_id: canteenId,
          p_new_threshold: threshold
        });

      if (thresholdError) throw thresholdError;

      // Update custom message
      const { error: messageError } = await supabase
        .from('canteen_settings')
        .upsert({
          canteen_id: canteenId,
          voting_message: formData.message.trim()
        });

      if (messageError) throw messageError;

      toast({ title: "Settings updated successfully" });
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('Error updating settings:', error);
      toast({
        title: "Error",
        description: "Failed to update settings",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Voting System Settings</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="threshold">Vote Threshold *</Label>
            <Input
              id="threshold"
              type="number"
              min="1"
              max="200"
              value={formData.threshold}
              onChange={(e) => setFormData(prev => ({ ...prev, threshold: e.target.value }))}
              placeholder="Enter vote threshold"
              required
            />
            <p className="text-xs text-muted-foreground mt-1">
              Items need this many votes to be prepared (1-200)
            </p>
          </div>

          <div>
            <Label htmlFor="message">Custom Message *</Label>
            <Textarea
              id="message"
              value={formData.message}
              onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
              placeholder="Enter custom voting message"
              rows={3}
              required
            />
            <p className="text-xs text-muted-foreground mt-1">
              This message will be displayed to users on the voting page
            </p>
          </div>

          <div className="bg-blue-50 p-3 rounded-lg">
            <h4 className="font-medium text-blue-800 mb-1">Preview Message</h4>
            <p className="text-sm text-blue-700">
              {formData.message || "Items with enough votes will be prepared tomorrow"}
            </p>
            <p className="text-xs text-blue-600 mt-1">
              Threshold: {formData.threshold || currentThreshold} votes
            </p>
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? 'Updating...' : 'Update Settings'}
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ThresholdSettingsDialog;