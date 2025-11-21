import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Edit, Eye, EyeOff } from "lucide-react";

interface Allergen {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string;
  is_active: boolean;
}

export default function AllergenManagement() {
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingAllergen, setEditingAllergen] = useState<Allergen | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    icon: "",
    color: "#EF4444",
  });
  const { toast } = useToast();

  useEffect(() => {
    loadAllergens();
  }, []);

  const loadAllergens = async () => {
    try {
      const { data, error } = await supabase
        .from("allergens")
        .select("*")
        .order("name");
      
      if (error) throw error;
      setAllergens(data || []);
    } catch (error) {
      console.error("Error loading allergens:", error);
      toast({
        title: "Error",
        description: "Failed to load allergens",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddAllergen = async () => {
    try {
      const { error } = await supabase
        .from("allergens")
        .insert([formData]);
      
      if (error) throw error;
      
      toast({
        title: "Success",
        description: "Allergen added successfully",
      });
      
      setIsAddDialogOpen(false);
      setFormData({ name: "", description: "", icon: "", color: "#EF4444" });
      loadAllergens();
    } catch (error) {
      console.error("Error adding allergen:", error);
      toast({
        title: "Error",
        description: "Failed to add allergen",
        variant: "destructive",
      });
    }
  };

  const toggleAllergenStatus = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from("allergens")
        .update({ is_active: !currentStatus })
        .eq("id", id);
      
      if (error) throw error;
      
      toast({
        title: "Success",
        description: `Allergen ${!currentStatus ? "activated" : "deactivated"}`,
      });
      
      loadAllergens();
    } catch (error) {
      console.error("Error updating allergen:", error);
      toast({
        title: "Error",
        description: "Failed to update allergen",
        variant: "destructive",
      });
    }
  };

  const deleteAllergen = async (id: string) => {
    try {
      const { error } = await supabase
        .from("allergens")
        .delete()
        .eq("id", id);
      
      if (error) throw error;
      
      toast({
        title: "Success",
        description: "Allergen deleted successfully",
      });
      
      loadAllergens();
    } catch (error) {
      console.error("Error deleting allergen:", error);
      toast({
        title: "Error",
        description: "Failed to delete allergen",
        variant: "destructive",
      });
    }
  };

  const editAllergen = (allergen: Allergen) => {
    setEditingAllergen(allergen);
    setFormData({
      name: allergen.name,
      description: allergen.description || "",
      icon: allergen.icon || "",
      color: allergen.color,
    });
    setIsEditDialogOpen(true);
  };

  const handleEditAllergen = async () => {
    if (!editingAllergen) return;
    try {
      const { error } = await supabase
        .from("allergens")
        .update(formData)
        .eq("id", editingAllergen.id);
      
      if (error) throw error;
      
      toast({
        title: "Success",
        description: "Allergen updated successfully",
      });
      
      setIsEditDialogOpen(false);
      setEditingAllergen(null);
      setFormData({ name: "", description: "", icon: "", color: "#EF4444" });
      loadAllergens();
    } catch (error) {
      console.error("Error updating allergen:", error);
      toast({
        title: "Error",
        description: "Failed to update allergen",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return <div>Loading allergens...</div>;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Allergen Management</CardTitle>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Allergen
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Allergen</DialogTitle>
                  <DialogDescription>
                    Create a new allergen for menu item tagging.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="name">Allergen Name</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g., Nuts, Dairy, Gluten"
                    />
                  </div>
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Brief description of the allergen"
                    />
                  </div>
                  <div>
                    <Label htmlFor="icon">Icon (Emoji)</Label>
                    <Input
                      id="icon"
                      value={formData.icon}
                      onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                      placeholder="🥜"
                      maxLength={2}
                    />
                  </div>
                  <div>
                    <Label htmlFor="color">Color</Label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        id="color"
                        value={formData.color}
                        onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                        className="w-12 h-10 border rounded"
                      />
                      <Input
                        value={formData.color}
                        onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                        placeholder="#EF4444"
                      />
                    </div>
                  </div>
                  <Button onClick={handleAddAllergen} className="w-full">
                    Add Allergen
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Allergen</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allergens.map((allergen) => (
                <TableRow key={allergen.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        style={{
                          borderColor: allergen.color,
                          color: allergen.color,
                        }}
                      >
                        <span className="mr-1">{allergen.icon}</span>
                        {allergen.name}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {allergen.description || "-"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={allergen.is_active ? "default" : "secondary"}>
                      {allergen.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => editAllergen(allergen)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleAllergenStatus(allergen.id, allergen.is_active)}
                      >
                        {allergen.is_active ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteAllergen(allergen.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit Allergen Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Allergen</DialogTitle>
            <DialogDescription>
              Update the allergen information.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-name">Allergen Name</Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Nuts, Dairy, Gluten"
              />
            </div>
            <div>
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief description of the allergen"
              />
            </div>
            <div>
              <Label htmlFor="edit-icon">Icon (Emoji)</Label>
              <Input
                id="edit-icon"
                value={formData.icon}
                onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                placeholder="🥜"
                maxLength={2}
              />
            </div>
            <div>
              <Label htmlFor="edit-color">Color</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  id="edit-color"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="w-12 h-10 border rounded"
                />
                <Input
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  placeholder="#EF4444"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleEditAllergen} className="flex-1">
                Update Allergen
              </Button>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}