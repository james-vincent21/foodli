import {
  Beef,
  Bike,
  CakeSlice,
  ChefHat,
  Coffee,
  Cookie,
  CookingPot,
  Croissant,
  Drumstick,
  EggFried,
  Fish,
  Flame,
  House,
  IceCreamCone,
  LayoutDashboard,
  Mail,
  MapPin,
  Megaphone,
  Pizza,
  ReceiptText,
  Salad,
  Sandwich,
  Settings,
  Soup,
  Star,
  Store,
  UserRound,
  Users,
  UtensilsCrossed,
  Wallet,
  Wheat,
  type LucideIcon,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/cn";

/** Icons a cuisine can use. The key is stored on Cuisine.icon. */
export const FOOD_ICONS = {
  utensils: { icon: UtensilsCrossed, label: "Plate" },
  "cooking-pot": { icon: CookingPot, label: "Curry pot" },
  wheat: { icon: Wheat, label: "Rice / grain" },
  cookie: { icon: Cookie, label: "Snacks" },
  salad: { icon: Salad, label: "Salad" },
  soup: { icon: Soup, label: "Noodles / soup" },
  cake: { icon: CakeSlice, label: "Dessert" },
  flame: { icon: Flame, label: "Grill" },
  egg: { icon: EggFried, label: "Breakfast" },
  drumstick: { icon: Drumstick, label: "Chicken" },
  beef: { icon: Beef, label: "Meat" },
  fish: { icon: Fish, label: "Fish" },
  pizza: { icon: Pizza, label: "Pizza" },
  sandwich: { icon: Sandwich, label: "Sandwich" },
  coffee: { icon: Coffee, label: "Drinks" },
  "ice-cream": { icon: IceCreamCone, label: "Ice cream" },
  croissant: { icon: Croissant, label: "Bakery" },
} satisfies Record<string, { icon: LucideIcon; label: string }>;

export type FoodIconName = keyof typeof FOOD_ICONS;

export function FoodIcon({ name, className, strokeWidth = 1.75 }: { name: string | null | undefined; className?: string; strokeWidth?: number }) {
  const Icon = FOOD_ICONS[name as FoodIconName]?.icon ?? UtensilsCrossed;
  return <Icon aria-hidden strokeWidth={strokeWidth} className={cn("size-6", className)} />;
}

/** Sidebar icons for the dashboards, by name (layouts are server components and pass strings). */
export const NAV_ICONS = {
  dashboard: LayoutDashboard,
  home: House,
  orders: ReceiptText,
  menu: CookingPot,
  kitchen: Store,
  chef: ChefHat,
  earnings: Wallet,
  promotions: Megaphone,
  reviews: Star,
  zones: MapPin,
  cuisines: UtensilsCrossed,
  users: Users,
  mail: Mail,
  settings: Settings,
  account: UserRound,
  delivery: Bike,
  admins: ShieldCheck,
} satisfies Record<string, LucideIcon>;

export type NavIconName = keyof typeof NAV_ICONS;
