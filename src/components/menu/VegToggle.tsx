import React from "react";
import { Leaf, CircleDot } from "lucide-react";

interface VegToggleProps {
  filter: "both" | "veg" | "nonveg";
  onToggle: () => void;
}

export default function VegToggle({ filter, onToggle }: VegToggleProps) {
  const getIcon = () => {
    switch (filter) {
      case "veg":
        return <Leaf size={12} className="text-green-600" />;
      case "nonveg":
        return <span className="text-red-600 text-xs">🍗</span>;
      case "both":
      default:
        return <CircleDot size={12} className="text-blue-600" />;
    }
  };

  const getBackgroundColor = () => {
    switch (filter) {
      case "veg":
        return "#16a34a"; // green-600
      case "nonveg":
        return "#dc2626"; // red-600
      case "both":
      default:
        return "#2563eb"; // blue-600
    }
  };

  const getSliderPosition = () => {
    switch (filter) {
      case "veg":
        return "2px";
      case "both":
        return "calc(50% - 12px)";
      case "nonveg":
        return "calc(100% - 26px)";
      default:
        return "calc(50% - 12px)";
    }
  };

  return (
    <div
      className="relative w-16 h-8 rounded-full cursor-pointer transition-all duration-300 shadow-sm"
      onClick={onToggle}
      style={{ backgroundColor: getBackgroundColor() }}
      title={filter === "veg" ? "Vegetarian" : filter === "nonveg" ? "Non-Vegetarian" : "All Items"}
    >
      {/* Sliding white circle */}
      <div
        className="absolute top-1 w-6 h-6 bg-white rounded-full shadow-md transition-all duration-300 flex items-center justify-center"
        style={{ left: getSliderPosition() }}
      >
        {getIcon()}
      </div>
    </div>
  );
}