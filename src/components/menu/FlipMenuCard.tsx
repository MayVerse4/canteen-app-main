import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Leaf, Plus, Minus, X } from "lucide-react";
import "./FlipMenuCard.css";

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
  image_url?: string;
  is_veg: boolean;
  ingredients: string[];
  category_name?: string;
  category_icon?: string;
  category_color?: string;
  allergen_details?: Allergen[];
  allergen_info?: string;
}

interface FlipMenuCardProps {
  item: MenuItem;
  quantity: number;
  isPopup?: boolean;
  onTogglePopup: (itemId: string) => void;
  onAdd: (itemId: string) => void;
  onUpdateQuantity: (itemId: string, delta: number) => void;
}

export default function FlipMenuCard({ item, quantity, isPopup = false, onTogglePopup, onAdd, onUpdateQuantity }: FlipMenuCardProps) {
  const [isExiting, setIsExiting] = useState(false);

  const handleTogglePopup = () => {
    onTogglePopup(item.id);
  };

  const handleClosePopup = () => {
    setIsExiting(true);
    setTimeout(() => {
      setIsExiting(false);
      onTogglePopup(item.id);
    }, 300);
  };

  // Prevent body scroll when popup is open
  useEffect(() => {
    if (isPopup) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    
    return () => {
      document.body.style.overflow = '';
    };
  }, [isPopup]);

  if (isPopup) {
    return (
      <div 
        className={`popup-modal-overlay ${isExiting ? 'popup-exit' : ''}`}
        onClick={handleClosePopup}
      >
        <div 
          className="popup-modal-card"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="popup-modal-content">
            <div className="flex justify-between items-start mb-4">
              <div className="flex-1">
                <h2 className="text-2xl font-bold text-foreground mb-2">{item.name}</h2>
                <div className="flex items-center gap-2 mb-4">
                  <Badge 
                    className="text-sm flex items-center gap-1"
                    style={{ backgroundColor: item.category_color, color: 'white' }}
                  >
                    <span>{item.category_icon}</span>
                    {item.category_name}
                  </Badge>
                  <div className={`flex items-center justify-center w-5 h-5 border-2 rounded ${
                    item.is_veg ? 'border-green-600' : 'border-red-600'
                  }`}>
                    {item.is_veg ? (
                      <Leaf size={12} className="text-green-600" />
                    ) : (
                      <span className="text-red-600 text-xs">🍗</span>
                    )}
                  </div>
                </div>
              </div>
              <button
                onClick={handleClosePopup}
                className="p-1 hover:bg-muted rounded-full transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Ingredients */}
            <div className="mb-6">
              <h3 className="font-semibold text-lg mb-3">Ingredients</h3>
              <div className="ingredients-scrollable">
                <div className="flex flex-wrap gap-2">
                  {item.ingredients.map((ingredient, index) => (
                    <Badge key={index} variant="outline" className="text-sm">
                      {ingredient}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            {/* Allergen Information */}
            {item.allergen_details && item.allergen_details.length > 0 && (
              <div className="mb-4">
                <h3 className="font-semibold text-lg mb-3">Allergen Information</h3>
                <div className="space-y-3">
                  {item.allergen_details.map((allergen) => (
                    <div key={allergen.id} className="flex items-center gap-3">
                      <div
                        className="w-6 h-6 rounded-full text-sm flex items-center justify-center text-white font-bold"
                        style={{ backgroundColor: allergen.color }}
                      >
                        {allergen.icon}
                      </div>
                      <span className="text-base">{allergen.name}</span>
                    </div>
                  ))}
                  {item.allergen_info && (
                    <p className="text-sm text-muted-foreground mt-3 p-3 bg-muted/50 rounded">
                      {item.allergen_info}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Action Bar */}
          <div className="popup-modal-actions">
            <div className="price-tag">₹{item.price}</div>
            {quantity === 0 ? (
              <Button 
                onClick={() => onAdd(item.id)}
                className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 py-3"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add to Cart
              </Button>
            ) : (
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onUpdateQuantity(item.id, -1)}
                  className="w-10 h-10 p-0"
                >
                  <Minus className="w-4 h-4" />
                </Button>
                <span className="font-bold text-lg text-primary px-3">{quantity}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onUpdateQuantity(item.id, 1)}
                  className="w-10 h-10 p-0"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flip-card-container">
      <Card className="flip-card cursor-pointer" onClick={handleTogglePopup}>
        <div className="flip-card-inner">
          {/* Front Side */}
          <div className="flip-card-front">
            <div className="relative h-56 overflow-hidden rounded-t-lg">
              {item.image_url ? (
                <img 
                  src={item.image_url} 
                  alt={item.name}
                  className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center">
                  <span className="text-4xl">🍽️</span>
                </div>
              )}
              
              {/* Category Badge */}
              {item.category_name && (
                <Badge 
                  className="absolute top-2 left-2 text-xs"
                  style={{ backgroundColor: item.category_color, color: 'white' }}
                >
                  <span className="mr-1">{item.category_icon}</span>
                  {item.category_name}
                </Badge>
              )}

              {/* Veg/Non-veg indicator */}
              <div className="absolute top-2 right-2">
                <div className={`w-6 h-6 border-2 flex items-center justify-center ${
                  item.is_veg 
                    ? 'border-green-600 bg-white' 
                    : 'border-red-600 bg-white'
                }`}>
                  {item.is_veg ? (
                    <Leaf 
                      size={12} 
                      className="text-green-600" 
                    />
                  ) : (
                    <div className="w-3 h-3 bg-red-600 rounded-full"></div>
                  )}
                </div>
              </div>

              {/* Allergen indicators */}
              {item.allergen_details && item.allergen_details.length > 0 && (
                <div className="absolute bottom-2 left-2 flex gap-1">
                  {item.allergen_details.slice(0, 3).map((allergen) => (
                    <div
                      key={allergen.id}
                      className="w-5 h-5 rounded-full text-xs flex items-center justify-center text-white font-bold"
                      style={{ backgroundColor: allergen.color }}
                      title={allergen.name}
                    >
                      {allergen.icon}
                    </div>
                  ))}
                  {item.allergen_details.length > 3 && (
                    <div className="w-5 h-5 rounded-full bg-gray-500 text-xs flex items-center justify-center text-white font-bold">
                      +{item.allergen_details.length - 3}
                    </div>
                  )}
                </div>
              )}
            </div>

            <CardContent className="p-3 pb-16">
              <div className="space-y-2">
                <h3 className="font-semibold text-sm sm:text-base leading-tight line-clamp-2">{item.name}</h3>
              </div>
            </CardContent>
          </div>
        </div>

        {/* Fixed Action Area - Always visible */}
        <div className="flip-card-actions" onClick={(e) => e.stopPropagation()}>
          <div className="price-tag">₹{item.price}</div>
          {quantity === 0 ? (
            <Button 
              onClick={() => onAdd(item.id)}
              size="sm"
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              <Plus className="w-4 h-4 mr-1" />
              Add
            </Button>
          ) : (
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onUpdateQuantity(item.id, -1)}
                className="h-6 w-6 p-0 shrink-0"
              >
                <Minus className="h-3 w-3" />
              </Button>
              <span className="font-semibold text-primary px-1 text-sm min-w-[1.5rem] text-center">{quantity}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onUpdateQuantity(item.id, 1)}
                className="h-6 w-6 p-0 shrink-0"
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}