import { Bus, Clapperboard, HeartPulse, Package, Receipt, ShoppingBag, Tag, UtensilsCrossed } from 'lucide-react';

// Fixed colour per category (colourblind-validated categorical order; "Other" is neutral grey).
// Colour follows the category everywhere, so it never changes with rank or filters.
const META = {
  Food: { Icon: UtensilsCrossed, color: '#257de0' },
  Transport: { Icon: Bus, color: '#f47230' },
  Shopping: { Icon: ShoppingBag, color: '#00b894' },
  Bills: { Icon: Receipt, color: '#f2a600' },
  Entertainment: { Icon: Clapperboard, color: '#ee7fac' },
  Health: { Icon: HeartPulse, color: '#008a17' },
  Other: { Icon: Package, color: '#8a8f98' },
};

// Icon and colour for a category (neutral fallback for unknown ones).
export const categoryMeta = (category) => META[category] ?? { Icon: Tag, color: '#8a8f98' };
