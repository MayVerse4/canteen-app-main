import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit } from "lucide-react";

interface MenuItem {
  id: string;
  name: string;
  price: number;
  is_available: boolean;
  image_url?: string;
  category_id?: string;
  category_name?: string;
  category_icon?: string;
  category_color?: string;
  allergen_ids?: string[];
  allergen_info?: string;
  is_veg: boolean;
  ingredients: string[];
  allergen_details?: {
    id: string;
    name: string;
    icon: string;
    color: string;
  }[];
}

interface ViewMenuItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: MenuItem;
  onEdit: (item: MenuItem) => void;
}

const ViewMenuItemDialog = ({ open, onOpenChange, item, onEdit }: ViewMenuItemDialogProps) => {
  const handleEdit = () => {
    onEdit(item);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Menu Item Details</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Image */}
          {item.image_url && (
            <div className="flex justify-center">
              <img 
                src={item.image_url} 
                alt={item.name} 
                className="w-48 h-48 object-cover rounded-lg"
              />
            </div>
          )}

          {/* Basic Info */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <h3 className="font-semibold text-lg mb-2">{item.name}</h3>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Price:</span>
                  <span className="text-lg font-bold">₹{item.price.toFixed(2)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Type:</span>
                  {item.is_veg ? (
                    <Badge variant="secondary" className="bg-green-100 text-green-800">Vegetarian</Badge>
                  ) : (
                    <Badge variant="secondary" className="bg-red-100 text-red-800">Non-Vegetarian</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Status:</span>
                  <Badge variant={item.is_available ? "default" : "secondary"}>
                    {item.is_available ? "Available" : "Unavailable"}
                  </Badge>
                </div>
              </div>
            </div>
            
            {/* Category */}
            {item.category_name && (
              <div>
                <h4 className="font-medium mb-2">Category</h4>
                <div className="flex items-center gap-2">
                  <span className="text-lg">{item.category_icon}</span>
                  <span>{item.category_name}</span>
                </div>
              </div>
            )}
          </div>

          {/* Ingredients */}
          {item.ingredients && item.ingredients.length > 0 && (
            <div>
              <h4 className="font-medium mb-2">Ingredients</h4>
              <div className="flex flex-wrap gap-2">
                {item.ingredients.map((ingredient, index) => (
                  <Badge key={index} variant="outline">
                    {ingredient}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Allergens */}
          {item.allergen_details && item.allergen_details.length > 0 && (
            <div>
              <h4 className="font-medium mb-2">Allergens</h4>
              <div className="flex flex-wrap gap-2">
                {item.allergen_details.map((allergen) => (
                  <Badge 
                    key={allergen.id} 
                    variant="outline"
                    style={{ borderColor: allergen.color, color: allergen.color }}
                  >
                    {allergen.icon} {allergen.name}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Allergen Info */}
          {item.allergen_info && (
            <div>
              <h4 className="font-medium mb-2">Allergen Information</h4>
              <p className="text-sm text-muted-foreground">{item.allergen_info}</p>
            </div>
          )}
        </div>
        
        {/* Edit Button */}
        <div className="flex justify-end pt-4 border-t">
          <Button variant="outline" onClick={handleEdit}>
            <Edit className="w-4 h-4 mr-2" />
            Edit Item
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ViewMenuItemDialog;