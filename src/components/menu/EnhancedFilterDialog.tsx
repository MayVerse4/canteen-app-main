import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Filter, X, Tag, AlertTriangle, DollarSign } from "lucide-react";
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

interface FilterState {
  selectedCategories: string[];
  excludedAllergens: string[];
  priceRange: [number, number];
}

interface EnhancedFilterDialogProps {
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

export default function EnhancedFilterDialog({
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
}: EnhancedFilterDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("price");
  
  // Temporary state for the dialog
  const [tempState, setTempState] = useState<FilterState>({
    selectedCategories,
    excludedAllergens,
    priceRange,
  });

  // Update temporary state when props change (when dialog is closed and reopened)
  useEffect(() => {
    if (isOpen) {
      setTempState({
        selectedCategories,
        excludedAllergens,
        priceRange,
      });
    }
  }, [isOpen, selectedCategories, excludedAllergens, priceRange]);

  const activeFiltersCount = selectedCategories.length + excludedAllergens.length + 
    (priceRange[0] > 0 || priceRange[1] < maxPrice ? 1 : 0);

  const tempActiveFiltersCount = tempState.selectedCategories.length + tempState.excludedAllergens.length + 
    (tempState.priceRange[0] > 0 || tempState.priceRange[1] < maxPrice ? 1 : 0);

  const handleApplyFilters = () => {
    // Apply all temporary changes to parent state
    tempState.selectedCategories.forEach(categoryId => {
      if (!selectedCategories.includes(categoryId)) {
        onCategoryToggle(categoryId);
      }
    });
    selectedCategories.forEach(categoryId => {
      if (!tempState.selectedCategories.includes(categoryId)) {
        onCategoryToggle(categoryId);
      }
    });

    tempState.excludedAllergens.forEach(allergenId => {
      if (!excludedAllergens.includes(allergenId)) {
        onAllergenToggle(allergenId);
      }
    });
    excludedAllergens.forEach(allergenId => {
      if (!tempState.excludedAllergens.includes(allergenId)) {
        onAllergenToggle(allergenId);
      }
    });

    if (tempState.priceRange[0] !== priceRange[0] || tempState.priceRange[1] !== priceRange[1]) {
      onPriceRangeChange(tempState.priceRange);
    }

    setIsOpen(false);
  };

  const handleClearAll = () => {
    setTempState({
      selectedCategories: [],
      excludedAllergens: [],
      priceRange: [0, maxPrice],
    });
  };

  const handleCategoryToggle = (categoryId: string) => {
    setTempState(prev => ({
      ...prev,
      selectedCategories: prev.selectedCategories.includes(categoryId)
        ? prev.selectedCategories.filter(id => id !== categoryId)
        : [...prev.selectedCategories, categoryId]
    }));
  };

  const handleAllergenToggle = (allergenId: string) => {
    setTempState(prev => ({
      ...prev,
      excludedAllergens: prev.excludedAllergens.includes(allergenId)
        ? prev.excludedAllergens.filter(id => id !== allergenId)
        : [...prev.excludedAllergens, allergenId]
    }));
  };

  const handlePriceRangeChange = (range: [number, number]) => {
    setTempState(prev => ({
      ...prev,
      priceRange: range
    }));
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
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
      </DialogTrigger>
      <DialogContent className="max-w-2xl w-full h-[600px] p-0 gap-0">
        {/* Header */}
        <div className="flex items-center justify-start p-6 pb-4 border-b">
          <h3 className="text-lg font-semibold">Filter Options</h3>
        </div>

        {/* Split Layout */}
        <div className="flex flex-1 min-h-0">
          <Tabs value={activeTab} onValueChange={setActiveTab} orientation="vertical" className="flex flex-1">
            {/* Left Navigation Panel */}
            <TabsList className="flex flex-col h-full w-48 bg-muted/30 rounded-none border-r justify-start p-2 gap-2">
              <TabsTrigger 
                value="price" 
                className="w-full justify-start gap-3 text-left data-[state=active]:bg-background data-[state=active]:shadow-sm"
              >
                <DollarSign className="h-4 w-4" />
                Price Range
              </TabsTrigger>
              <TabsTrigger 
                value="categories" 
                className="w-full justify-start gap-3 text-left data-[state=active]:bg-background data-[state=active]:shadow-sm"
              >
                <Tag className="h-4 w-4" />
                Categories
              </TabsTrigger>
              <TabsTrigger 
                value="allergens" 
                className="w-full justify-start gap-3 text-left data-[state=active]:bg-background data-[state=active]:shadow-sm"
              >
                <AlertTriangle className="h-4 w-4" />
                Exclude Allergens
              </TabsTrigger>
            </TabsList>

            {/* Right Content Panel */}
            <div className="flex-1 p-6">
              <TabsContent value="price" className="mt-0 space-y-6 min-h-[400px]">
                <div>
                  <h4 className="font-medium mb-2">Price Range</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Adjust the price range to filter menu items
                  </p>
                </div>
                
                <div className="space-y-6">
                  <div className="text-center">
                    <div className="text-2xl font-bold">
                      ₹{tempState.priceRange[0]} - ₹{tempState.priceRange[1]}
                    </div>
                  </div>
                  
                  <div className="px-3">
                    <Slider
                      value={tempState.priceRange}
                      onValueChange={(value) => handlePriceRangeChange(value as [number, number])}
                      max={Math.min(maxPrice, 1500)}
                      min={0}
                      step={5}
                      className="w-full enhanced-slider"
                    />
                  </div>
                  
                  <div className="flex justify-between text-sm text-muted-foreground px-3">
                    <span>₹0</span>
                    <span>₹{Math.min(maxPrice, 1500)}</span>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="categories" className="mt-0 space-y-4 min-h-[400px]">
                <div>
                  <h4 className="font-medium mb-2">Categories</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Select categories to filter menu items
                  </p>
                </div>

                {categories.length > 0 ? (
                  <div className="space-y-4 flex flex-col h-full">
                    <div className="grid grid-cols-1 gap-3 max-h-72 overflow-y-auto flex-1">
                      {categories.map((category) => (
                        <div 
                          key={category.id} 
                          className="flex items-center space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer"
                          onClick={() => handleCategoryToggle(category.id)}
                        >
                          <Checkbox
                            id={`temp-category-${category.id}`}
                            checked={tempState.selectedCategories.includes(category.id)}
                            onCheckedChange={() => handleCategoryToggle(category.id)}
                          />
                          <div className="flex items-center flex-1">
                            <span className="mr-2 text-lg" style={{ color: category.color }}>
                              {category.icon}
                            </span>
                            <label 
                              htmlFor={`temp-category-${category.id}`} 
                              className="text-sm font-medium cursor-pointer"
                            >
                              {category.name}
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    {/* Reserved space for selection badge */}
                    <div className="text-center h-8 flex items-center justify-center">
                      {tempState.selectedCategories.length > 0 ? (
                        <Badge variant="secondary">
                          {tempState.selectedCategories.length} categories selected
                        </Badge>
                      ) : (
                        <div className="h-6"></div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No categories available
                  </p>
                )}
              </TabsContent>

              <TabsContent value="allergens" className="mt-0 space-y-4 min-h-[400px]">
                <div>
                  <h4 className="font-medium mb-2">Exclude Allergens</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Select allergens to exclude from menu items
                  </p>
                </div>

                {allergens.length > 0 ? (
                  <div className="space-y-4 flex flex-col h-full">
                    <div className="grid grid-cols-1 gap-3 max-h-72 overflow-y-auto flex-1">
                      {allergens.map((allergen) => (
                        <div 
                          key={allergen.id} 
                          className="flex items-center space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer"
                          onClick={() => handleAllergenToggle(allergen.id)}
                        >
                          <Checkbox
                            id={`temp-allergen-${allergen.id}`}
                            checked={tempState.excludedAllergens.includes(allergen.id)}
                            onCheckedChange={() => handleAllergenToggle(allergen.id)}
                          />
                          <div className="flex items-center flex-1">
                            <span className="mr-2 text-lg" style={{ color: allergen.color }}>
                              {allergen.icon}
                            </span>
                            <label 
                              htmlFor={`temp-allergen-${allergen.id}`} 
                              className="text-sm font-medium cursor-pointer"
                            >
                              {allergen.name}
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    {/* Reserved space for selection badge */}
                    <div className="text-center h-8 flex items-center justify-center">
                      {tempState.excludedAllergens.length > 0 ? (
                        <Badge variant="destructive">
                          {tempState.excludedAllergens.length} allergens excluded
                        </Badge>
                      ) : (
                        <div className="h-6"></div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No allergens available
                  </p>
                )}
              </TabsContent>
            </div>
          </Tabs>
        </div>

        {/* Bottom Action Bar */}
        <div className="flex items-center justify-between p-6 pt-4 border-t bg-muted/20">
          <Button 
            variant="outline" 
            onClick={handleClearAll}
            disabled={tempActiveFiltersCount === 0}
          >
            Clear All
          </Button>
          <Button 
            onClick={handleApplyFilters}
            className="px-8"
          >
            Apply Filters
            {tempActiveFiltersCount > 0 && (
              <Badge variant="secondary" className="ml-2 bg-primary-foreground text-primary">
                {tempActiveFiltersCount}
              </Badge>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}