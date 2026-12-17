import React from 'react';
import { ShoppingBag, User } from 'lucide-react';
import type { UserProfile } from '../types/stepjane';

export type ActiveSection = 'inicio' | 'catalogo' | 'combos' | 'pedidos' | 'club' | 'coordinador';

interface HeaderProps {
  activeSection: ActiveSection;
  onNavigate: (section: ActiveSection) => void;
  cartCount: number;
  onOpenCart: () => void;
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  onNavigate,
  cartCount,
  onOpenCart,
  currentUser,
  onOpenAuth,
}) => {
  const navItems: { id: ActiveSection; label: string }[] = [
    { id: 'catalogo', label: 'Catálogo' },
    { id: 'combos', label: 'Combos' },
    { id: 'pedidos', label: 'Mis Pedidos' },
    { id: 'club', label: 'Club & Promos' },
  ];

  if (currentUser?.role === 'coordinator') {
    navItems.push({ id: 'coordinador', label: 'Coordinador' });
  }

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F7]/92 backdrop-blur-md border-b border-[#E8E1E0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('inicio')}
          className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C191A] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9D2B53] rounded"
        >
          Step Jane
        </button>

        {/* Zone 2: 4-5 concise single-line text nav links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#5C5456]" aria-label="Navegación principal">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  isActive
                    ? 'text-[#9D2B53] border-[#9D2B53]'
                    : 'border-transparent hover:text-[#1C191A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary action + Account access */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenAuth}
            aria-label={currentUser ? `Cuenta de ${currentUser.fullName}` : 'Iniciar sesión o crear cuenta'}
            className="hidden sm:inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#1C191A] hover:text-[#9D2B53] transition-colors whitespace-nowrap shrink-0"
          >
            <User className="w-4 h-4" />
            <span className="max-w-[120px] truncate">
              {currentUser ? currentUser.fullName.split(' ')[0] : 'Mi Cuenta'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Ver pedidos (${cartCount})`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9D2B53] text-white text-xs sm:text-sm font-medium hover:bg-[#842244] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Pedidos</span>
            <span className="font-mono tabular-nums">({cartCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
};
