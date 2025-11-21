import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Minus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Addon {
  id: string;
  name: string;
  price: number;
  image_url?: string;
}

interface AddonsSectionProps {
  canteenId: string;
  selectedAddons: Record<string, number>;
  onAddonChange: (addonId: string, quantity: number) => void;
}

export default function AddonsSection({ canteenId, selectedAddons, onAddonChange }: AddonsSectionProps) {
  const [addons, setAddons] = useState<Addon[]>([]);
  const [loading, setLoading] = useState(true);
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
        .eq('is_active', true)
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

  const handleQuantityChange = (addonId: string, delta: number) => {
    const currentQty = selectedAddons[addonId] || 0;
    const newQty = Math.max(0, currentQty + delta);
    onAddonChange(addonId, newQty);
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <h3 className="text-lg font-semibold">Add-ons</h3>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="min-w-[150px] h-20 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (addons.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <h3 className="text-base sm:text-lg font-semibold">Add-ons</h3>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin">
        {addons.map((addon) => {
          const quantity = selectedAddons[addon.id] || 0;
          return (
            <Card key={addon.id} className="min-w-[140px] sm:min-w-[160px] flex-shrink-0">
              <CardContent className="p-3 space-y-2">
                {addon.image_url && (
                  <img 
                    src={addon.image_url} 
                    alt={addon.name}
                    className="w-full h-16 sm:h-20 object-cover rounded-md"
                  />
                )}
                <div className="space-y-1">
                  <h4 className="text-xs sm:text-sm font-medium truncate">{addon.name}</h4>
                  <p className="text-xs sm:text-sm font-semibold text-primary">₹{addon.price}</p>
                </div>
                <div className="flex items-center justify-between">
                  {quantity === 0 ? (
                    <Button
                      onClick={() => handleQuantityChange(addon.id, 1)}
                      size="sm"
                      className="w-full h-7 text-xs"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      Add
                    </Button>
                  ) : (
                    <div className="flex items-center justify-between w-full">
                      <Button
                        onClick={() => handleQuantityChange(addon.id, -1)}
                        variant="outline"
                        size="sm"
                        className="h-7 w-7 p-0"
                      >
                        <Minus className="w-3 h-3" />
                      </Button>
                      <span className="text-sm font-medium px-2">{quantity}</span>
                      <Button
                        onClick={() => handleQuantityChange(addon.id, 1)}
                        variant="outline"
                        size="sm"
                        className="h-7 w-7 p-0"
                      >
                        <Plus className="w-3 h-3" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}