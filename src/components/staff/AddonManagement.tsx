import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Edit, Trash2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Addon {
  id: string;
  name: string;
  price: number;
  image_url?: string;
  is_active: boolean;
}

interface AddonManagementProps {
  canteenId: string;
}

export default function AddonManagement({ canteenId }: AddonManagementProps) {
  const [addons, setAddons] = useState<Addon[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAddon, setEditingAddon] = useState<Addon | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    price: "",
    image_url: "",
    is_active: true
  });
  const { toast } = useToast();

  useEffect(() => {
    fetchAddons();
  }, [canteenId]);

  const fetchAddons = async () => {
    try {
      const { data, error } = await supabase
        .from('addons')
        .select('*')
        .eq('canteen_id', canteenId)
        .order('name');

      if (error) throw error;
      setAddons(data || []);
    } catch (error: any) {
      console.error('Error fetching addons:', error);
      toast({
        title: "Error",
        description: "Failed to load add-ons",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim() || !formData.price) {
      toast({
        title: "Missing fields",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    try {
      const addonData = {
        canteen_id: canteenId,
        name: formData.name.trim(),
        price: parseFloat(formData.price),
        image_url: formData.image_url.trim() || null,
        is_active: formData.is_active
      };

      if (editingAddon) {
        const { error } = await supabase
          .from('addons')
          .update(addonData)
          .eq('id', editingAddon.id);
        
        if (error) throw error;
        toast({ title: "Add-on updated successfully!" });
      } else {
        const { error } = await supabase
          .from('addons')
          .insert(addonData);
        
        if (error) throw error;
        toast({ title: "Add-on created successfully!" });
      }

      setDialogOpen(false);
      setEditingAddon(null);
      resetForm();
      fetchAddons();
    } catch (error: any) {
      console.error('Error saving addon:', error);
      toast({
        title: "Error",
        description: "Failed to save add-on",
        variant: "destructive"
      });
    }
  };

  const handleEdit = (addon: Addon) => {
    setEditingAddon(addon);
    setFormData({
      name: addon.name,
      price: addon.price.toString(),
      image_url: addon.image_url || "",
      is_active: addon.is_active
    });
    setDialogOpen(true);
  };

  const handleDelete = async (addon: Addon) => {
    if (!window.confirm('Are you sure you want to delete this add-on?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('addons')
        .delete()
        .eq('id', addon.id);

      if (error) throw error;
      
      toast({ title: "Add-on deleted successfully!" });
      fetchAddons();
    } catch (error: any) {
      console.error('Error deleting addon:', error);
      toast({
        title: "Error",
        description: "Failed to delete add-on",
        variant: "destructive"
      });
    }
  };

  const toggleStatus = async (addon: Addon) => {
    try {
      const { error } = await supabase
        .from('addons')
        .update({ is_active: !addon.is_active })
        .eq('id', addon.id);

      if (error) throw error;
      
      toast({ 
        title: `Add-on ${!addon.is_active ? 'activated' : 'deactivated'} successfully!` 
      });
      fetchAddons();
    } catch (error: any) {
      console.error('Error toggling addon status:', error);
      toast({
        title: "Error",
        description: "Failed to update add-on status",
        variant: "destructive"
      });
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      price: "",
      image_url: "",
      is_active: true
    });
  };

  const handleDialogClose = () => {
    setDialogOpen(false);
    setEditingAddon(null);
    resetForm();
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Add-ons Management</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">Loading add-ons...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Add-ons Management</CardTitle>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add New Add-on
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingAddon ? 'Edit Add-on' : 'Add New Add-on'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Extra Cheese, Mayo Sauce"
                  required
                />
              </div>
              
              <div>
                <Label htmlFor="price">Price (₹) *</Label>
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.price}
                  onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
                  placeholder="0.00"
                  required
                />
              </div>
              
              <div>
                <Label htmlFor="image_url">Image URL (optional)</Label>
                <Input
                  id="image_url"
                  type="url"
                  value={formData.image_url}
                  onChange={(e) => setFormData(prev => ({ ...prev, image_url: e.target.value }))}
                  placeholder="https://example.com/image.jpg"
                />
              </div>
              
              <div className="flex items-center space-x-2">
                <Switch
                  id="is_active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_active: checked }))}
                />
                <Label htmlFor="is_active">Active</Label>
              </div>
              
              <div className="flex gap-2 pt-4">
                <Button type="submit" className="flex-1">
                  {editingAddon ? 'Update' : 'Create'} Add-on
                </Button>
                <Button type="button" variant="outline" onClick={handleDialogClose}>
                  Cancel
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {addons.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No add-ons created yet. Create your first add-on to get started.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {addons.map((addon) => (
                <TableRow key={addon.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      {addon.image_url && (
                        <img
                          src={addon.image_url}
                          alt={addon.name}
                          className="w-10 h-10 object-cover rounded"
                        />
                      )}
                      <span className="font-medium">{addon.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>₹{addon.price.toFixed(2)}</TableCell>
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleStatus(addon)}
                      className={addon.is_active ? 'text-green-600' : 'text-gray-500'}
                    >
                      {addon.is_active ? 'Active' : 'Inactive'}
                    </Button>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(addon)}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(addon)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}