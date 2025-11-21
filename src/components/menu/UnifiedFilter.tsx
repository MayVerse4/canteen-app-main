import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { X } from "lucide-react";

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

interface UnifiedFilterProps {
  categories: Category[];
  allergens: Allergen[];
  selectedCategories: string[];
  excludedAllergens: string[];
  priceRange: [number, number];
  maxPrice: number;
  onCategoryToggle: (categoryId: string) => void;
  onAllergenToggle: (allergenId: string) => void;
  onPriceRangeChange: (range: [number, number]) => void;
  onClearAll: () => void;
}

export default function UnifiedFilter({
  categories,
  allergens,
  selectedCategories,
  excludedAllergens,
  priceRange,
  maxPrice,
  onCategoryToggle,
  onAllergenToggle,
  onPriceRangeChange,
  onClearAll,
}: UnifiedFilterProps) {
  const hasActiveFilters = selectedCategories.length > 0 || excludedAllergens.length > 0 || priceRange[0] > 0 || priceRange[1] < maxPrice;

  return (
    <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
      {/* Filter Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-medium text-sm">Filters</h3>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onClearAll}>
            <X className="w-4 h-4 mr-1" />
            Clear All
          </Button>
        )}
      </div>

      {/* Price Range Filter */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Price Range</span>
          <span className="text-sm text-muted-foreground">
            ₹{priceRange[0]} - ₹{priceRange[1]}
          </span>
        </div>
        <Slider
          value={priceRange}
          onValueChange={(value) => onPriceRangeChange(value as [number, number])}
          max={maxPrice}
          min={0}
          step={5}
          className="w-full"
        />
      </div>

      {/* Categories Filter */}
      {categories.length > 0 && (
        <div className="space-y-2">
          <span className="text-sm font-medium">Categories</span>
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <Badge
                key={category.id}
                variant={selectedCategories.includes(category.id) ? "default" : "outline"}
                className="cursor-pointer transition-colors hover:bg-primary/20"
                style={{
                  backgroundColor: selectedCategories.includes(category.id) 
                    ? category.color 
                    : undefined,
                  color: selectedCategories.includes(category.id) ? 'white' : undefined,
                }}
                onClick={() => onCategoryToggle(category.id)}
              >
                <span className="mr-1">{category.icon}</span>
                {category.name}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Allergen Filter */}
      {allergens.length > 0 && (
        <div className="space-y-2">
          <span className="text-sm font-medium">Exclude Allergens</span>
          <div className="flex flex-wrap gap-2">
            {allergens.map((allergen) => (
              <Badge
                key={allergen.id}
                variant={excludedAllergens.includes(allergen.id) ? "destructive" : "outline"}
                className="cursor-pointer transition-colors"
                onClick={() => onAllergenToggle(allergen.id)}
              >
                <span className="mr-1">{allergen.icon}</span>
                {allergen.name}
                {excludedAllergens.includes(allergen.id) && (
                  <X className="w-3 h-3 ml-1" />
                )}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}