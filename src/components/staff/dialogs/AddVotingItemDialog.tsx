import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface AddVotingItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canteenId: string;
  onSuccess: () => void;
}

const AddVotingItemDialog = ({ open, onOpenChange, canteenId, onSuccess }: AddVotingItemDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    price: "",
    imageFile: null as File | null
  });
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast({
        title: "Missing fields",
        description: "Please fill in the item name",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      let imageUrl: string | undefined = undefined;
      
      if (formData.imageFile) {
        const file = formData.imageFile;
        const path = `voting/${canteenId}/${crypto.randomUUID()}-${file.name}`;
        const { error: uploadErr } = await supabase.storage
          .from('menu-images')
          .upload(path, file, { upsert: false });
        if (uploadErr) throw uploadErr;
        const { data: pub } = supabase.storage.from('menu-images').getPublicUrl(path);
        imageUrl = pub.publicUrl;
      }

      const { error } = await supabase
        .from('voting_items')
        .insert({
          canteen_id: canteenId,
          name: formData.name.trim(),
          price: formData.price ? parseFloat(formData.price) : null,
          is_active: true,
          image_url: imageUrl
        });

      if (error) throw error;

      toast({ title: "Voting item added successfully" });
      onSuccess();
      onOpenChange(false);
      resetForm();
    } catch (error) {
      console.error('Error adding voting item:', error);
      toast({
        title: "Error",
        description: "Failed to add voting item",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      price: "",
      imageFile: null
    });
  };

  const handleDialogClose = () => {
    onOpenChange(false);
    resetForm();
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Voting Item</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="name">Item Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="Enter item name"
              required
            />
          </div>

          <div>
            <Label htmlFor="price">Price (₹) - Optional</Label>
            <Input
              id="price"
              type="number"
              step="0.01"
              min="0"
              value={formData.price}
              onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
              placeholder="0.00"
            />
          </div>

          <div>
            <Label htmlFor="image">Image - Optional</Label>
            <Input
              id="image"
              type="file"
              accept="image/*"
              onChange={(e) => setFormData(prev => ({ ...prev, imageFile: e.target.files?.[0] || null }))}
            />
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? 'Adding...' : 'Add Item'}
            </Button>
            <Button type="button" variant="outline" onClick={handleDialogClose}>
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddVotingItemDialog;