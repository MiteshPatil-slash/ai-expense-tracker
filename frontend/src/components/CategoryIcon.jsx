import {
  Utensils,
  Car,
  ShoppingBag,
  BookOpen,
  Zap,
  Film,
  ShoppingCart,
  Layers
} from "lucide-react";

const ICON_MAP = {
  utensils: Utensils,
  car: Car,
  "shopping-bag": ShoppingBag,
  "book-open": BookOpen,
  zap: Zap,
  film: Film,
  "shopping-cart": ShoppingCart,
  layers: Layers
};

export default function CategoryIcon({ name, className = "" }) {
  const IconComponent = ICON_MAP[name] || Layers;
  return <IconComponent className={className} aria-hidden="true" />;
}
