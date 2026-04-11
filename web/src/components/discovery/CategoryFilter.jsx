import React from 'react';
import { 
  Utensils, 
  Coffee, 
  Hospital, 
  ShoppingBag, 
  Briefcase, 
  Library, 
  Trees, 
  Bus, 
  School, 
  Building2 
} from 'lucide-react';

const categories = [
  { id: 'restaurant', label: 'Restaurants', icon: Utensils, color: 'text-orange-500', bg: 'bg-orange-50' },
  { id: 'cafe', label: 'Cafes', icon: Coffee, color: 'text-amber-600', bg: 'bg-amber-50' },
  { id: 'university', label: 'University', icon: School, color: 'text-indigo-500', bg: 'bg-indigo-50' },
  { id: 'hospital', label: 'Health', icon: Hospital, color: 'text-red-500', bg: 'bg-red-50' },
  { id: 'shopping_mall', label: 'Shopping', icon: ShoppingBag, color: 'text-blue-500', bg: 'bg-blue-50' },
  { id: 'office', label: 'Offices', icon: Briefcase, color: 'text-slate-600', bg: 'bg-slate-50' },
  { id: 'government_office', label: 'Government', icon: Building2, color: 'text-violet-500', bg: 'bg-violet-50' },
  { id: 'park', label: 'Parks', icon: Trees, color: 'text-emerald-500', bg: 'bg-emerald-50' },
  { id: 'transit_station', label: 'Transit', icon: Bus, color: 'text-cyan-500', bg: 'bg-cyan-50' },
];

export function CategoryFilter({ selectedCategory, onSelect }) {
  return (
    <div className="flex items-center gap-3 overflow-x-auto pb-4 pt-1 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
      <button
        onClick={() => onSelect(null)}
        className={`flex-shrink-0 px-4 py-2 rounded-2xl border transition-all duration-300 text-sm font-medium ${
          !selectedCategory 
            ? 'bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/20 scale-105' 
            : 'bg-card text-muted-foreground border-border hover:border-primary/40'
        }`}
      >
        All Places
      </button>
      
      {categories.map((cat) => {
        const Icon = cat.icon;
        const isSelected = selectedCategory === cat.id;
        
        return (
          <button
            key={cat.id}
            onClick={() => onSelect(cat.id)}
            className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-2xl border transition-all duration-300 text-sm font-medium ${
              isSelected 
                ? `${cat.bg} ${cat.color} border-current shadow-md scale-105` 
                : 'bg-card text-muted-foreground border-border hover:border-primary/40'
            }`}
          >
            <Icon size={16} />
            {cat.label}
          </button>
        );
      })}
    </div>
  );
}
