import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Filter, X, ChevronDown } from "lucide-react";
import "../ui/enhanced-slider.css";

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

interface FilterDropdownProps {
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

export default function FilterDropdown({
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
}: FilterDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  
  const activeFiltersCount = selectedCategories.length + excludedAllergens.length + 
    (priceRange[0] > 0 || priceRange[1] < maxPrice ? 1 : 0);

  const hasActiveFilters = activeFiltersCount > 0;

  const handleClearAll = () => {
    onClearAll();
    setIsOpen(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button 
          variant="outline" 
          className="relative flex items-center justify-center w-10 h-10 p-0"
        >
          <Filter className="w-4 h-4" />
          {activeFiltersCount > 0 && (
            <Badge variant="destructive" className="absolute -top-2 -right-2 h-5 w-5 p-0 text-xs flex items-center justify-center">
              {activeFiltersCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="p-4 space-y-4 max-h-96 overflow-y-auto">
          {/* Filter Header */}
          <div className="flex items-center justify-between pb-2 border-b">
            <h3 className="font-semibold text-sm">Filter Options</h3>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={handleClearAll}>
                <X className="w-4 h-4 mr-1" />
                Clear All
              </Button>
            )}
          </div>

          {/* Price Range Filter */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Price Range</span>
              <span className="text-sm text-muted-foreground">
                ₹{priceRange[0]} - ₹{priceRange[1]}
              </span>
            </div>
            <Slider
              value={priceRange}
              onValueChange={(value) => onPriceRangeChange(value as [number, number])}
              max={Math.min(maxPrice, 1500)}
              min={0}
              step={5}
              className="w-full enhanced-slider"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>₹0</span>
              <span>₹{Math.min(maxPrice, 1500)}</span>
            </div>
          </div>

          {/* Categories Filter */}
          {categories.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Categories</span>
                {selectedCategories.length > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {selectedCategories.length} selected
                  </Badge>
                )}
              </div>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {categories.map((category) => (
                  <div key={category.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`category-${category.id}`}
                      checked={selectedCategories.includes(category.id)}
                      onCheckedChange={() => onCategoryToggle(category.id)}
                    />
                    <label 
                      htmlFor={`category-${category.id}`} 
                      className="flex items-center cursor-pointer text-sm flex-1"
                    >
                      <span className="mr-2" style={{ color: category.color }}>
                        {category.icon}
                      </span>
                      {category.name}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Allergen Filter */}
          {allergens.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Exclude Allergens</span>
                {excludedAllergens.length > 0 && (
                  <Badge variant="destructive" className="text-xs">
                    {excludedAllergens.length} excluded
                  </Badge>
                )}
              </div>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {allergens.map((allergen) => (
                  <div key={allergen.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`allergen-${allergen.id}`}
                      checked={excludedAllergens.includes(allergen.id)}
                      onCheckedChange={() => onAllergenToggle(allergen.id)}
                    />
                    <label 
                      htmlFor={`allergen-${allergen.id}`} 
                      className="flex items-center cursor-pointer text-sm flex-1"
                    >
                      <span className="mr-2" style={{ color: allergen.color }}>
                        {allergen.icon}
                      </span>
                      {allergen.name}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Apply Button */}
          <div className="pt-2 border-t">
            <Button 
              onClick={() => setIsOpen(false)} 
              className="w-full"
              size="sm"
            >
              Apply Filters
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}