import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface VotingItem {
  id: string;
  name: string;
  price?: number;
  is_active: boolean;
  image_url?: string;
}

interface EditVotingItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: VotingItem;
  onSuccess: () => void;
}

const EditVotingItemDialog = ({ open, onOpenChange, item, onSuccess }: EditVotingItemDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    price: "",
    imageFile: null as File | null
  });
  const { toast } = useToast();

  useEffect(() => {
    if (open && item) {
      setFormData({
        name: item.name,
        price: item.price ? item.price.toString() : "",
        imageFile: null
      });
    }
  }, [open, item]);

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
      let imageUrl = item.image_url;
      
      if (formData.imageFile) {
        const file = formData.imageFile;
        const path = `voting/${crypto.randomUUID()}-${file.name}`;
        const { error: uploadErr } = await supabase.storage
          .from('menu-images')
          .upload(path, file, { upsert: false });
        if (uploadErr) throw uploadErr;
        const { data: pub } = supabase.storage.from('menu-images').getPublicUrl(path);
        imageUrl = pub.publicUrl;
      }

      const { error } = await supabase
        .from('voting_items')
        .update({
          name: formData.name.trim(),
          price: formData.price ? parseFloat(formData.price) : null,
          image_url: imageUrl
        })
        .eq('id', item.id);

      if (error) throw error;

      toast({ title: "Voting item updated successfully" });
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('Error updating voting item:', error);
      toast({
        title: "Error",
        description: "Failed to update voting item",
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
          <DialogTitle>Edit Voting Item</DialogTitle>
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
            <Label htmlFor="image">Update Image</Label>
            <Input
              id="image"
              type="file"
              accept="image/*"
              onChange={(e) => setFormData(prev => ({ ...prev, imageFile: e.target.files?.[0] || null }))}
            />
            {item.image_url && (
              <div className="mt-2">
                <img src={item.image_url} alt={item.name} className="w-20 h-20 object-cover rounded" />
              </div>
            )}
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? 'Updating...' : 'Update Item'}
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

export default EditVotingItemDialog;