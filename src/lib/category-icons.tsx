import {
  Baby, Briefcase, Car, CirclePlus, Dumbbell, Film, Fuel, Gift, GraduationCap, HeartPulse,
  House, Landmark, Laptop, PawPrint, Plane, Receipt, ShoppingBag, Smartphone, Tag,
  TrendingUp, Utensils, Zap, type LucideIcon,
} from "lucide-react";

// Stored in the DB as a plain string key → rendered as a Lucide icon
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  tag: Tag,
  briefcase: Briefcase,
  laptop: Laptop,
  "plus-circle": CirclePlus,
  "trending-up": TrendingUp,
  landmark: Landmark,
  gift: Gift,
  utensils: Utensils,
  home: House,
  car: Car,
  fuel: Fuel,
  "shopping-bag": ShoppingBag,
  receipt: Receipt,
  zap: Zap,
  smartphone: Smartphone,
  "heart-pulse": HeartPulse,
  dumbbell: Dumbbell,
  film: Film,
  plane: Plane,
  "graduation-cap": GraduationCap,
  baby: Baby,
  "paw-print": PawPrint,
};

export const ICON_NAMES = Object.keys(CATEGORY_ICONS);

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = CATEGORY_ICONS[name] ?? Tag; // unknown name → fallback
  return <Icon className={className} />;
}
