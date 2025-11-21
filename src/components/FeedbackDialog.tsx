import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquare } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface FeedbackDialogProps {
  userId: string;
}

export const FeedbackDialog = ({ userId }: FeedbackDialogProps) => {
  const [feedback, setFeedback] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();

  const handleSubmitFeedback = async () => {
    if (!feedback.trim()) return;
    
    try {
      const { error } = await supabase
        .from('feedbacks')
        .insert([{
          user_id: userId,
          message: feedback.trim()
        }]);

      if (error) throw error;

      toast({ 
        title: 'Thank you!', 
        description: 'Your feedback has been saved successfully.' 
      });
      setFeedback('');
      setIsOpen(false);
    } catch (error: any) {
      toast({ 
        title: 'Error', 
        description: 'Failed to save feedback', 
        variant: 'destructive' 
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4" />
          Feedback
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send Feedback</DialogTitle>
        </DialogHeader>
        <Textarea
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Share your feedback about the canteen booking system..."
          rows={4}
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmitFeedback} disabled={!feedback.trim()}>
            Submit
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};