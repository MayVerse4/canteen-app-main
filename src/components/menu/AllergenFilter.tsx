import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, Shield } from "lucide-react";
import { useState } from "react";

interface Allergen {
  id: string;
  name: string;
  icon: string;
  color: string;
}

interface AllergenFilterProps {
  allergens: Allergen[];
  excludedAllergens: string[];
  onAllergenToggle: (allergenId: string) => void;
  onClearAll: () => void;
}

export default function AllergenFilter({
  allergens,
  excludedAllergens,
  onAllergenToggle,
  onClearAll,
}: AllergenFilterProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="space-y-3">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full justify-between p-0 h-auto">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              <span className="font-medium">Allergen Filters</span>
              {excludedAllergens.length > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {excludedAllergens.length}
                </Badge>
              )}
            </div>
            <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
          </Button>
        </CollapsibleTrigger>
        
        <CollapsibleContent>
          <div className="mt-3 space-y-3">
            {excludedAllergens.length > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Hide items containing:</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClearAll}
                  className="h-6 px-2 text-xs"
                >
                  Clear all
                </Button>
              </div>
            )}
            
            <div className="grid grid-cols-2 gap-2">
              {allergens.map((allergen) => {
                const isExcluded = excludedAllergens.includes(allergen.id);
                return (
                  <div
                    key={allergen.id}
                    className="flex items-center space-x-2 p-2 rounded border hover:bg-accent cursor-pointer"
                    onClick={() => onAllergenToggle(allergen.id)}
                  >
                    <Checkbox
                      checked={isExcluded}
                      onChange={() => onAllergenToggle(allergen.id)}
                    />
                    <span className="text-sm">{allergen.icon}</span>
                    <span className="text-sm flex-1">{allergen.name}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}