import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

interface Allergen {
  id: string;
  name: string;
  icon: string;
  color: string;
}

interface AddMenuItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canteenId: string;
  onSuccess: () => void;
}

const AddMenuItemDialog = ({ open, onOpenChange, canteenId, onSuccess }: AddMenuItemDialogProps) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    price: "",
    ingredients: "",
    is_veg: true,
    category_id: "",
    category_ids: [] as string[],
    allergen_ids: [] as string[],
    allergen_info: "",
    imageFile: null as File | null
  });
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      loadCategoriesAndAllergens();
    }
  }, [open]);

  const loadCategoriesAndAllergens = async () => {
    try {
      const [categoriesData, allergensData] = await Promise.all([
        supabase.from("food_categories").select("id, name, icon, color").eq("is_active", true).order("name"),
        supabase.from("allergens").select("id, name, icon, color").eq("is_active", true).order("name")
      ]);

      setCategories(categoriesData.data || []);
      setAllergens(allergensData.data || []);
    } catch (error) {
      console.error('Error loading categories and allergens:', error);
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

    setLoading(true);
    try {
      let imageUrl: string | undefined = undefined;
      
      if (formData.imageFile) {
        const file = formData.imageFile;
        const path = `${canteenId}/${crypto.randomUUID()}-${file.name}`;
        const { error: uploadErr } = await supabase.storage
          .from('menu-images')
          .upload(path, file, { upsert: false });
        if (uploadErr) throw uploadErr;
        const { data: pub } = supabase.storage.from('menu-images').getPublicUrl(path);
        imageUrl = pub.publicUrl;
      }

      const ingredientsArr = formData.ingredients
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const { error } = await supabase
        .from('menu_items')
        .insert({
          canteen_id: canteenId,
          name: formData.name.trim(),
          price: parseFloat(formData.price),
          is_available: true,
          is_veg: formData.is_veg,
          ingredients: ingredientsArr,
          image_url: imageUrl,
          category_id: formData.category_id || null,
          category_ids: formData.category_ids,
          allergen_ids: formData.allergen_ids,
          allergen_info: formData.allergen_info.trim() || null
        });

      if (error) throw error;

      toast({ title: "Menu item added successfully" });
      onSuccess();
      onOpenChange(false);
      resetForm();
    } catch (error) {
      console.error('Error adding menu item:', error);
      toast({
        title: "Error",
        description: "Failed to add menu item",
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
      ingredients: "",
      is_veg: true,
      category_id: "",
      category_ids: [],
      allergen_ids: [],
      allergen_info: "",
      imageFile: null
    });
  };

  const handleAllergenToggle = (allergenId: string) => {
    setFormData(prev => ({
      ...prev,
      allergen_ids: prev.allergen_ids.includes(allergenId)
        ? prev.allergen_ids.filter(id => id !== allergenId)
        : [...prev.allergen_ids, allergenId]
    }));
  };

  const handleCategoryToggle = (categoryId: string) => {
    setFormData(prev => ({
      ...prev,
      category_ids: prev.category_ids.includes(categoryId)
        ? prev.category_ids.filter(id => id !== categoryId)
        : [...prev.category_ids, categoryId]
    }));
  };

  const handleDialogClose = () => {
    onOpenChange(false);
    resetForm();
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Menu Item</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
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
          </div>

          <div>
            <Label htmlFor="categories">Categories</Label>
            <div className="grid grid-cols-2 gap-2 mt-2 max-h-40 overflow-y-auto border rounded-md p-2">
              {categories.map((category) => (
                <div key={category.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={`category-${category.id}`}
                    checked={formData.category_ids.includes(category.id)}
                    onCheckedChange={() => handleCategoryToggle(category.id)}
                  />
                  <Label htmlFor={`category-${category.id}`} className="text-sm">
                    <span className="mr-1">{category.icon}</span>
                    {category.name}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="is_veg"
              checked={formData.is_veg}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_veg: checked }))}
            />
            <Label htmlFor="is_veg">Vegetarian</Label>
          </div>

          <div>
            <Label htmlFor="ingredients">Ingredients (comma-separated)</Label>
            <Textarea
              id="ingredients"
              value={formData.ingredients}
              onChange={(e) => setFormData(prev => ({ ...prev, ingredients: e.target.value }))}
              placeholder="e.g., Tomato, Onion, Spices"
            />
          </div>

          {allergens.length > 0 && (
            <div>
              <Label>Allergens</Label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {allergens.map((allergen) => (
                  <div key={allergen.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`allergen-${allergen.id}`}
                      checked={formData.allergen_ids.includes(allergen.id)}
                      onCheckedChange={() => handleAllergenToggle(allergen.id)}
                    />
                    <Label htmlFor={`allergen-${allergen.id}`} className="text-sm">
                      {allergen.icon} {allergen.name}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="allergen_info">Allergen Information</Label>
            <Input
              id="allergen_info"
              value={formData.allergen_info}
              onChange={(e) => setFormData(prev => ({ ...prev, allergen_info: e.target.value }))}
              placeholder="Additional allergen details"
            />
          </div>

          <div>
            <Label htmlFor="image">Image</Label>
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

export default AddMenuItemDialog;