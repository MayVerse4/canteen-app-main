import React from "react";
import { Badge } from "@/components/ui/badge";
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

interface AppliedFiltersProps {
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

export default function AppliedFilters({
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
}: AppliedFiltersProps) {
  const hasActiveFilters = selectedCategories.length > 0 || 
    excludedAllergens.length > 0 || 
    priceRange[0] > 0 || 
    priceRange[1] < maxPrice;

  if (!hasActiveFilters) {
    return null;
  }

  const selectedCategoriesData = categories.filter(cat => 
    selectedCategories.includes(cat.id)
  );

  const excludedAllergensData = allergens.filter(allergen => 
    excludedAllergens.includes(allergen.id)
  );

  const hasPriceFilter = priceRange[0] > 0 || priceRange[1] < maxPrice;

  return (
    <div className="flex items-center justify-end gap-2 py-2">
      <div className="flex items-center gap-2 flex-wrap">
        {/* Price Range Filter */}
        {hasPriceFilter && (
          <Badge 
            variant="secondary"
            className="flex items-center gap-1 py-1 px-2"
          >
            ₹{priceRange[0]} - ₹{priceRange[1]}
            <button
              onClick={() => onPriceRangeChange([0, maxPrice])}
              className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        )}

        {/* Selected Categories */}
        {selectedCategoriesData.length > 0 && (
          <>
            {selectedCategoriesData.length <= 2 ? (
              selectedCategoriesData.map((category) => (
                <Badge 
                  key={category.id}
                  variant="secondary"
                  className="flex items-center gap-1 py-1 px-2"
                >
                  <span style={{ color: category.color }}>
                    {category.icon}
                  </span>
                  {category.name}
                  <button
                    onClick={() => onCategoryToggle(category.id)}
                    className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))
            ) : (
              <Badge 
                variant="secondary"
                className="flex items-center gap-1 py-1 px-2"
              >
                {selectedCategoriesData.length} categories selected
                <button
                  onClick={() => {
                    selectedCategories.forEach(categoryId => {
                      onCategoryToggle(categoryId);
                    });
                  }}
                  className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
          </>
        )}

        {/* Excluded Allergens */}
        {excludedAllergensData.length > 0 && (
          <>
            {excludedAllergensData.length <= 2 ? (
              excludedAllergensData.map((allergen) => (
                <Badge 
                  key={allergen.id}
                  variant="destructive"
                  className="flex items-center gap-1 py-1 px-2"
                >
                  <span style={{ color: allergen.color }}>
                    {allergen.icon}
                  </span>
                  {allergen.name} excluded
                  <button
                    onClick={() => onAllergenToggle(allergen.id)}
                    className="ml-1 hover:bg-destructive-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))
            ) : (
              <Badge 
                variant="destructive"
                className="flex items-center gap-1 py-1 px-2"
              >
                {excludedAllergensData.length} allergens excluded
                <button
                  onClick={() => {
                    excludedAllergens.forEach(allergenId => {
                      onAllergenToggle(allergenId);
                    });
                  }}
                  className="ml-1 hover:bg-destructive-foreground/20 rounded-full p-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
          </>
        )}

        {/* Clear All Button */}
        <Badge 
          variant="outline"
          className="flex items-center gap-1 py-1 px-2 cursor-pointer hover:bg-muted"
          onClick={onClearAll}
        >
          Clear All
          <X className="h-3 w-3" />
        </Badge>
      </div>
    </div>
  );
}