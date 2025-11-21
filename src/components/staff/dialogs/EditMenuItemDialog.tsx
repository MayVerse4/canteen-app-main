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

interface MenuItem {
  id: string;
  name: string;
  price: number;
  is_available: boolean;
  image_url?: string;
  category_id?: string;
  category_name?: string;
  allergen_ids?: string[];
  allergen_info?: string;
  is_veg: boolean;
  ingredients: string[];
}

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

interface EditMenuItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: MenuItem;
  onSuccess: () => void;
}

const EditMenuItemDialog = ({ open, onOpenChange, item, onSuccess }: EditMenuItemDialogProps) => {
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
    if (open && item) {
      loadCategoriesAndAllergens();
      setFormData({
        name: item.name,
        price: item.price.toString(),
        ingredients: item.ingredients.join(', '),
        is_veg: item.is_veg,
        category_id: item.category_id || "",
        category_ids: (item as any).category_ids || [],
        allergen_ids: item.allergen_ids || [],
        allergen_info: item.allergen_info || "",
        imageFile: null
      });
    }
  }, [open, item]);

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
      let imageUrl = item.image_url;
      
      if (formData.imageFile) {
        const file = formData.imageFile;
        const path = `${crypto.randomUUID()}-${file.name}`;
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
        .update({
          name: formData.name.trim(),
          price: parseFloat(formData.price),
          is_veg: formData.is_veg,
          ingredients: ingredientsArr,
          image_url: imageUrl,
          category_id: formData.category_id || null,
          category_ids: formData.category_ids,
          allergen_ids: formData.allergen_ids,
          allergen_info: formData.allergen_info.trim() || null
        })
        .eq('id', item.id);

      if (error) throw error;

      toast({ title: "Menu item updated successfully" });
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('Error updating menu item:', error);
      toast({
        title: "Error",
        description: "Failed to update menu item",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Menu Item</DialogTitle>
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

export default EditMenuItemDialog;