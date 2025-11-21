import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Minus, AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface Allergen {
  id: string;
  name: string;
  icon: string;
  color: string;
}

interface MenuItem {
  id: string;
  name: string;
  price: number;
  image_url?: string | null;
  is_veg: boolean;
  ingredients: string[];
  category_name?: string;
  category_icon?: string;
  category_color?: string;
  allergen_info?: string;
  allergen_details?: Allergen[];
}

interface EnhancedMenuCardProps {
  item: MenuItem;
  quantity: number;
  onAdd: () => void;
  onUpdateQuantity: (delta: number) => void;
}

export default function EnhancedMenuCard({
  item,
  quantity,
  onAdd,
  onUpdateQuantity,
}: EnhancedMenuCardProps) {
  const hasAllergens = item.allergen_details && item.allergen_details.length > 0;

  return (
    <Card className="h-fit">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{item.name}</CardTitle>
          <div className="flex items-center gap-2">
            <Badge
              variant={item.is_veg ? "secondary" : "destructive"}
              className={`${
                item.is_veg
                  ? "bg-green-100 text-green-800"
                  : "bg-red-100 text-red-800"
              } border-0`}
            >
              {item.is_veg ? "Veg" : "Non-Veg"}
            </Badge>
            {hasAllergens && (
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                    <AlertTriangle className="h-4 w-4 text-orange-500" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Allergen Information</DialogTitle>
                    <DialogDescription>
                      This item contains the following allergens:
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {item.allergen_details?.map((allergen) => (
                        <Badge
                          key={allergen.id}
                          variant="outline"
                          style={{
                            borderColor: allergen.color,
                            color: allergen.color,
                          }}
                        >
                          <span className="mr-1">{allergen.icon}</span>
                          {allergen.name}
                        </Badge>
                      ))}
                    </div>
                    {item.allergen_info && (
                      <div className="text-sm text-muted-foreground">
                        <p className="font-medium mb-1">Additional Information:</p>
                        <p>{item.allergen_info}</p>
                      </div>
                    )}
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>
        {item.category_name && (
          <Badge
            variant="outline"
            className="w-fit"
            style={{
              borderColor: item.category_color,
              color: item.category_color,
            }}
          >
            <span className="mr-1">{item.category_icon}</span>
            {item.category_name}
          </Badge>
        )}
      </CardHeader>
      
      <CardContent>
        {item.image_url && (
          <img
            src={item.image_url}
            alt={`${item.name} image`}
            className="w-full h-40 object-cover rounded mb-3"
            loading="lazy"
          />
        )}
        
        <div className="text-sm text-muted-foreground mb-2">
          Ingredients: {item.ingredients?.join(", ") || "-"}
        </div>
        
        {hasAllergens && (
          <div className="flex items-center gap-1 mb-2">
            <AlertTriangle className="h-4 w-4 text-orange-500" />
            <span className="text-xs text-orange-600">Contains allergens</span>
          </div>
        )}
        
        <div className="font-medium text-lg">
          ₹{Number(item.price).toFixed(2)}
        </div>
      </CardContent>
      
      <CardFooter>
        {quantity > 0 ? (
          <div className="flex items-center justify-center gap-3 w-full bg-primary/5 rounded-lg py-2">
            <Button
              size="sm"
              variant="outline"
              className="h-8 w-8 p-0"
              onClick={() => onUpdateQuantity(-1)}
            >
              <Minus className="h-4 w-4" />
            </Button>
            <span className="font-medium text-lg min-w-[2ch] text-center">
              {quantity}
            </span>
            <Button
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => onUpdateQuantity(1)}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <Button className="w-full" onClick={onAdd}>
            Add
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}