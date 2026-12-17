import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { HERO_MODEL_IMAGE } from '../data/seedCatalog';
import { SafeImage } from './SafeImage';

interface HeroSectionProps {
  onSeeMore: () => void;
  onBuildCombo: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onSeeMore, onBuildCombo }) => {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-12 lg:pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        {/* Editorial Copy Column */}
        <div className="lg:col-span-6 flex flex-col justify-center py-4 lg:py-8">
          <div className="flex items-center gap-2 text-xs font-medium text-[#7A5965]">
            <Sparkles className="w-3.5 h-3.5 text-[#9D2B53]" />
            <span>Boutique de Cuidado Facial</span>
            <span aria-hidden="true">·</span>
            <span>Ecuador</span>
          </div>

          <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#1C191A] leading-[1.08] [text-wrap:balance]">
            Tu piel merece un ritual que brille contigo cada día.
          </h1>

          <p className="mt-5 text-base sm:text-lg text-[#5C5456] leading-relaxed max-w-xl">
            Descubre fórmulas botánicas pensadas para nutrir, iluminar y proteger tu rostro. Arma tu combo ideal desde $6.50 con cremas faciales incluidas y seguimiento en tiempo real hasta tu puerta.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onSeeMore}
              className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-lg bg-[#9D2B53] text-white text-sm font-semibold hover:bg-[#842244] active:scale-[0.99] transition-all min-h-[46px]"
            >
              <span>Ver más</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onBuildCombo}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-[#D8CECC] bg-white text-[#1C191A] text-sm font-medium hover:border-[#9D2B53] hover:text-[#9D2B53] transition-colors min-h-[46px]"
            >
              <span>Armar mi Combo</span>
            </button>
          </div>

          {/* Claim-to-proof quiet studio metrics */}
          <div className="mt-10 pt-8 border-t border-[#E8E1E0] grid grid-cols-2 sm:grid-cols-4 gap-6">
            <div>
              <p className="font-mono text-lg font-semibold text-[#1C191A] tabular-nums">5 Combos</p>
              <p className="mt-0.5 text-xs text-[#6B6264]">Desde $6.50 con regalo</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-[#1C191A] tabular-nums">24–78 h</p>
              <p className="mt-0.5 text-xs text-[#6B6264]">Envío nacional seguro</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-[#1C191A] tabular-nums">GPS Live</p>
              <p className="mt-0.5 text-xs text-[#6B6264]">Ruta real en mapa</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-[#1C191A] tabular-nums">Club VIP</p>
              <p className="mt-0.5 text-xs text-[#6B6264]">Carnet digital & puntos</p>
            </div>
          </div>
        </div>

        {/* Editorial Model Portrait Column */}
        <div className="lg:col-span-6 flex items-center">
          <div className="relative w-full h-[420px] sm:h-[480px] lg:h-[560px] rounded-2xl overflow-hidden border border-[#E8E1E0] bg-[#F3EFEF]">
            <SafeImage
              src={HERO_MODEL_IMAGE}
              alt="Modelo editorial Step Jane con piel luminosa y cuidado facial natural"
              className="w-full h-full object-cover object-top"
              fallbackTitle="Step Jane Editorial"
            />
            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 pr-28 sm:pr-44 lg:pr-8 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white">
              <p className="font-display italic text-xl sm:text-2xl leading-snug">
                “La belleza más hermosa comienza cuando te cuidas con amor y constancia.”
              </p>
              <p className="mt-2 text-xs text-white/80">
                Colección Step Jane · Cuidado facial y rituales diarios
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
