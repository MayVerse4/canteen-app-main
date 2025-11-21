import { useEffect, useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ShoppingCart, Search, Filter, ArrowLeft } from "lucide-react";
import EnhancedFilterDialog from "@/components/menu/EnhancedFilterDialog";
import AppliedFilters from "@/components/menu/AppliedFilters";
import FlipMenuCard from "@/components/menu/FlipMenuCard";
import VegToggle from "@/components/menu/VegToggle";
import AddonsSection from "@/components/AddonsSection";
import { useCart } from "@/hooks/useCart";

interface Allergen {
  id: string;
  name: string;
  icon: string;
  color: string;
}

interface Category {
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
  category_id?: string;
  category_name?: string;
  category_icon?: string;
  category_color?: string;
  allergen_ids?: string[];
  allergen_info?: string;
  allergen_details?: Allergen[];
}

export default function MenuPage() {
  const { canteenId } = useParams();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [filter, setFilter] = useState<"both" | "veg" | "nonveg">("both");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [excludedAllergens, setExcludedAllergens] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 500]);
  const [popupCard, setPopupCard] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  
  // Use centralized cart management
  const { cart, addons, totalItems, updateCartItem, updateAddon, loading: cartLoading } = useCart(canteenId);

  useEffect(() => {
    document.title = "Menu | Canteen";
    if (!canteenId) return;
    
    (async () => {
      // Load menu items with category and allergen details
      const { data: menuData } = await supabase.rpc("get_menu_items_with_details", {
        p_canteen_id: canteenId,
      });
      
      // Transform the data to match our interface
      const transformedItems: MenuItem[] = (menuData || []).map((item: any) => ({
        ...item,
        allergen_details: Array.isArray(item.allergen_details) 
          ? item.allergen_details as Allergen[] 
          : JSON.parse(item.allergen_details || '[]') as Allergen[]
      }));
      
      setItems(transformedItems);

      // Load categories
      const { data: categoriesData } = await supabase
        .from("food_categories")
        .select("id, name, icon, color")
        .eq("is_active", true)
        .order("name");
      setCategories(categoriesData || []);

      // Load allergens
      const { data: allergensData } = await supabase
        .from("allergens")
        .select("id, name, icon, color")
        .eq("is_active", true)
        .order("name");
      setAllergens(allergensData || []);

      // Set initial price range based on menu items
      if (transformedItems.length > 0) {
        const maxPrice = Math.max(...transformedItems.map(item => item.price));
        setPriceRange([0, maxPrice]);
      }
    })();
  }, [canteenId]);

  // Cart state is now managed by useCart hook

  const maxPrice = useMemo(() => {
    return items.length > 0 ? Math.max(...items.map(item => item.price)) : 500;
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      // Veg/Non-veg filter
      if (filter !== "both" && (filter === "veg" ? !item.is_veg : item.is_veg)) {
        return false;
      }

      // Price range filter
      if (item.price < priceRange[0] || item.price > priceRange[1]) {
        return false;
      }

      // Category filter
      if (selectedCategories.length > 0 && item.category_id) {
        if (!selectedCategories.includes(item.category_id)) {
          return false;
        }
      }

      // Allergen filter (exclude items containing selected allergens)
      if (excludedAllergens.length > 0 && item.allergen_ids) {
        const hasExcludedAllergen = item.allergen_ids.some(allergenId =>
          excludedAllergens.includes(allergenId)
        );
        if (hasExcludedAllergen) {
          return false;
        }
      }

      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return (
          item.name.toLowerCase().includes(query) ||
          item.ingredients.some(ingredient => ingredient.toLowerCase().includes(query)) ||
          item.category_name?.toLowerCase().includes(query)
        );
      }

      return true;
    });
  }, [items, filter, selectedCategories, excludedAllergens, searchQuery, priceRange]);

  const addToCart = (itemId: string) => {
    const currentQty = cart[itemId] || 0;
    updateCartItem(itemId, currentQty + 1);
  };

  const updateQuantity = (itemId: string, delta: number) => {
    const currentQty = cart[itemId] || 0;
    const newQty = Math.max(0, currentQty + delta);
    updateCartItem(itemId, newQty);
  };

  const goToCart = () => {
    navigate(`/canteen/${canteenId}/cart`);
  };

  const handleCategoryToggle = (categoryId: string) => {
    setSelectedCategories(prev =>
      prev.includes(categoryId)
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const handleAllergenToggle = (allergenId: string) => {
    setExcludedAllergens(prev =>
      prev.includes(allergenId)
        ? prev.filter(id => id !== allergenId)
        : [...prev, allergenId]
    );
  };

  const clearAllFilters = () => {
    setSelectedCategories([]);
    setExcludedAllergens([]);
    setSearchQuery("");
    setFilter("both");
    setPriceRange([0, maxPrice]);
  };

  const cycleFilter = () => {
    setFilter((prev) =>
      prev === "veg" ? "both" : prev === "both" ? "nonveg" : "veg"
    );
  };

  const handleCardPopup = (itemId: string) => {
    setPopupCard(popupCard === itemId ? null : itemId);
  };

  const handleAddonChange = (addonId: string, quantity: number) => {
    updateAddon(addonId, quantity);
  };

  return (
    <div className="min-h-screen pb-20 bg-gradient-to-br from-background to-secondary/30">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate(`/canteen/${canteenId}`)} className="p-2">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold text-foreground">Menu</h1>
              <p className="text-sm text-muted-foreground">Browse today's menu</p>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4">
        {/* Search and Filters Section */}
        <div className="mb-6 space-y-4">
          {/* Search Bar, Toggle, and Filter Button */}
          <div className="flex gap-3 items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search menu items..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4"
              />
            </div>
            
            <VegToggle 
              filter={filter}
              onToggle={cycleFilter}
            />
            
            <EnhancedFilterDialog
              categories={categories}
              allergens={allergens}
              selectedCategories={selectedCategories}
              excludedAllergens={excludedAllergens}
              priceRange={priceRange}
              maxPrice={maxPrice}
              onCategoryToggle={handleCategoryToggle}
              onAllergenToggle={handleAllergenToggle}
              onPriceRangeChange={setPriceRange}
              onClearAll={clearAllFilters}
            />
          </div>

          {/* Applied Filters Display */}
          <AppliedFilters
            categories={categories}
            allergens={allergens}
            selectedCategories={selectedCategories}
            excludedAllergens={excludedAllergens}
            priceRange={priceRange}
            maxPrice={maxPrice}
            onCategoryToggle={handleCategoryToggle}
            onAllergenToggle={handleAllergenToggle}
            onPriceRangeChange={setPriceRange}
            onClearAll={clearAllFilters}
          />

          {/* Results Count */}
          {(selectedCategories.length > 0 || excludedAllergens.length > 0 || searchQuery || priceRange[0] > 0 || priceRange[1] < maxPrice) && (
            <div className="text-center">
              <span className="text-sm text-muted-foreground">
                {filtered.length} items found
              </span>
            </div>
          )}
        </div>

        {/* Menu Items Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {filtered.map((item) => (
            <FlipMenuCard
              key={item.id}
              item={item}
              quantity={cart[item.id] || 0}
              isPopup={popupCard === item.id}
              onTogglePopup={handleCardPopup}
              onAdd={addToCart}
              onUpdateQuantity={updateQuantity}
            />
          ))}
        </div>

        {/* Add-ons Section */}
        {canteenId && (
          <div className="mt-6">
            <AddonsSection 
              canteenId={canteenId}
              selectedAddons={addons}
              onAddonChange={handleAddonChange}
            />
          </div>
        )}

        {filtered.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No items match your current filters.</p>
            <Button variant="outline" onClick={clearAllFilters} className="mt-4">
              Clear filters
            </Button>
          </div>
        )}
      </div>

      {/* Bottom Cart Button */}
      {totalItems > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-50">
          <div className="max-w-4xl mx-auto">
            <Button
              onClick={goToCart}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg rounded-full py-4 text-base font-medium animate-slide-in-bottom"
            >
              <ShoppingCart className="w-5 h-5 mr-2" />
              View Cart • {totalItems}{" "}
              {totalItems === 1 ? "item" : "items"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}