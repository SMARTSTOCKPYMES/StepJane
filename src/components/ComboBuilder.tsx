import React, { useMemo, useState } from 'react';
import { Check, Gift, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  COMBO_COLLECTION_IMAGE,
  CREMA_FACIAL_IMAGE,
  CREMA_SOLAR_IMAGE,
  STEP_JANE_COMBOS,
} from '../data/seedCatalog';
import type { ComboCartItem, ComboDefinition, Product } from '../types/stepjane';
import { validateComboSelection } from '../utils/commerce';
import { SafeImage } from './SafeImage';

interface ComboBuilderProps {
  products: Product[];
  onCompleteCombo: (comboItem: ComboCartItem) => void;
}

export const ComboBuilder: React.FC<ComboBuilderProps> = ({ products, onCompleteCombo }) => {
  const [selectedComboId, setSelectedComboId] = useState<ComboDefinition['id']>('princess');
  const [selectedQuantities, setSelectedQuantities] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeCombo = useMemo(
    () => STEP_JANE_COMBOS.find((c) => c.id === selectedComboId) || STEP_JANE_COMBOS[1],
    [selectedComboId]
  );

  const validation = useMemo(
    () => validateComboSelection(activeCombo, selectedQuantities),
    [activeCombo, selectedQuantities]
  );

  const handleSelectCombo = (comboId: ComboDefinition['id']) => {
    setSelectedComboId(comboId);
    setSelectedQuantities({});
    setFeedback(null);
  };

  const adjustProductQty = (product: Product, delta: number) => {
    setFeedback(null);
    setSelectedQuantities((prev) => {
      const currentQty = prev[product.id] || 0;
      const nextQty = Math.max(0, currentQty + delta);
      if (delta > 0) {
        if (validation.totalSelected >= activeCombo.requiredCount) {
          setFeedback(`Tu ${activeCombo.name} ya tiene los ${activeCombo.requiredCount} productos completos.`);
          return prev;
        }
        if (nextQty > product.stock) {
          setFeedback(`Stock máximo disponible para ${product.name}: ${product.stock}.`);
          return prev;
        }
      }
      const copy = { ...prev };
      if (nextQty === 0) {
        delete copy[product.id];
      } else {
        copy[product.id] = nextQty;
      }
      return copy;
    });
  };

  const handleFinishCombo = () => {
    if (!validation.valid) {
      setFeedback(validation.message || 'Completa tu selección.');
      return;
    }

    const selectedProducts = Object.entries(selectedQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([productId, qty]) => {
        const prod = products.find((p) => p.id === productId);
        return {
          productId,
          name: prod?.name || 'Producto Step Jane',
          qty,
        };
      });

    const comboCartItem: ComboCartItem = {
      kind: 'combo',
      cartItemId: `combo-${activeCombo.id}-${Date.now()}`,
      comboId: activeCombo.id,
      comboName: activeCombo.name,
      unitPrice: activeCombo.price,
      selectedProducts,
      bonusItems: activeCombo.bonusItems,
    };

    onCompleteCombo(comboCartItem);
    setSelectedQuantities({});
    setFeedback(`${activeCombo.name} agregado a Pedidos con éxito.`);
  };

  const progressPct = Math.min(
    100,
    Math.round((validation.totalSelected / activeCombo.requiredCount) * 100)
  );

  return (
    <section id="combos-section" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-[#E8E1E0]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Combo Overview & Selector */}
        <div className="lg:col-span-4 space-y-4">
          <div>
            <p className="text-xs font-medium text-[#7A5965]">Arma tu Ritual</p>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#1C191A]">
              Combos Step Jane
            </h2>
            <p className="mt-2 text-sm text-[#5C5456] leading-relaxed">
              Elige el combo que deseas, selecciona exactamente la cantidad de productos incluida y recibe gratis tu adicional facial.
            </p>
          </div>

          <div className="rounded-2xl overflow-hidden border border-[#E8E1E0] bg-white">
            <div className="aspect-[16/10] bg-[#F3EFEF]">
              <SafeImage
                src={COMBO_COLLECTION_IMAGE}
                alt="Colección de combos Step Jane"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-4 divide-y divide-[#F0EAE9]">
              {STEP_JANE_COMBOS.map((combo) => {
                const isSelected = combo.id === activeCombo.id;
                return (
                  <button
                    key={combo.id}
                    type="button"
                    onClick={() => handleSelectCombo(combo.id)}
                    className={`w-full py-3.5 px-3 text-left flex items-center justify-between gap-3 rounded-xl transition-colors ${
                      isSelected ? 'bg-[#9D2B53]/8' : 'hover:bg-[#FAF8F7]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#7A5965]">
                        <span>{combo.highlight}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{combo.requiredCount} productos</span>
                      </div>
                      <p className={`mt-0.5 text-sm font-semibold ${isSelected ? 'text-[#9D2B53]' : 'text-[#1C191A]'}`}>
                        {combo.name}
                      </p>
                      <p className="text-xs text-[#6B6264] mt-0.5">
                        + {combo.bonusItems.join(' + ')}
                      </p>
                    </div>
                    <span className="font-mono text-base font-semibold text-[#1C191A] tabular-nums shrink-0">
                      ${combo.price.toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Active Combo Product Picker */}
        <div className="lg:col-span-8 bg-white border border-[#E8E1E0] rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E8E1E0]">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#6B6264]">
                <span>{activeCombo.highlight}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">${activeCombo.price.toFixed(2)}</span>
              </div>
              <h3 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1C191A]">
                {activeCombo.name}
              </h3>
              <p className="text-sm text-[#5C5456] mt-0.5">
                Selecciona exactamente <strong className="text-[#1C191A]">{activeCombo.requiredCount} productos</strong> de tu preferencia.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="font-mono text-lg font-semibold text-[#9D2B53] tabular-nums" data-testid="combo-progress-count">
                  {validation.totalSelected} / {activeCombo.requiredCount}
                </p>
                <p className="text-xs text-[#6B6264]">elegidos</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedQuantities({});
                  setFeedback(null);
                }}
                aria-label="Reiniciar selección del combo"
                className="p-2.5 rounded-lg border border-[#E8E1E0] text-[#5C5456] hover:text-[#1C191A] hover:bg-[#FAF8F7]"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4 h-2 w-full rounded-full bg-[#F3EFEF] overflow-hidden">
            <div
              className="h-full bg-[#9D2B53] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {feedback && (
            <p className="mt-3 text-xs font-medium text-[#9D2B53]" role="status">
              {feedback}
            </p>
          )}

          {/* Product Picker Grid */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto pr-1">
            {products.filter((p) => p.isPublic && p.stock > 0).map((product) => {
              const qty = selectedQuantities[product.id] || 0;
              return (
                <div
                  key={product.id}
                  className={`p-3 rounded-xl border flex items-center gap-3 transition-colors ${
                    qty > 0 ? 'border-[#9D2B53] bg-[#9D2B53]/[0.03]' : 'border-[#E8E1E0] bg-white'
                  }`}
                >
                  <div className="w-16 h-14 rounded-lg overflow-hidden bg-[#F3EFEF] shrink-0">
                    <SafeImage
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[#6B6264] truncate">{product.category}</p>
                    <p className="text-sm font-medium text-[#1C191A] truncate">{product.name}</p>
                    <p className="text-xs text-[#5C5456] line-clamp-1">{product.benefits}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={qty === 0}
                      onClick={() => adjustProductQty(product, -1)}
                      aria-label={`Quitar ${product.name} del combo`}
                      className="w-9 h-9 rounded-lg border border-[#E8E1E0] flex items-center justify-center text-[#1C191A] hover:bg-[#F3EFEF] disabled:opacity-30"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono text-sm font-semibold tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustProductQty(product, 1)}
                      aria-label={`Agregar ${product.name} al combo`}
                      className="w-9 h-9 rounded-lg bg-[#1C191A] text-white flex items-center justify-center hover:bg-[#9D2B53]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Included Bonus Additions Section (Adicional) */}
          <div className="mt-6 p-4 rounded-xl bg-[#FAF8F7] border border-[#E8E1E0]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#9D2B53]">
              <Gift className="w-4 h-4" />
              <span>Adicional incluido en tu {activeCombo.name}</span>
            </div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center gap-3 bg-white p-2.5 rounded-lg border border-[#E8E1E0]">
                <div className="w-12 h-10 rounded overflow-hidden shrink-0">
                  <SafeImage src={CREMA_FACIAL_IMAGE} alt="Crema Facial adicional" className="w-full h-full object-cover" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#1C191A]">1x Crema Facial Botánica</p>
                  <p className="text-[11px] text-[#6B6264]">Incluida sin costo adicional</p>
                </div>
              </div>

              {activeCombo.bonusItems.includes('Crema Solar') && (
                <div className="flex items-center gap-3 bg-white p-2.5 rounded-lg border border-[#E8E1E0]">
                  <div className="w-12 h-10 rounded overflow-hidden shrink-0">
                    <SafeImage src={CREMA_SOLAR_IMAGE} alt="Crema Solar adicional" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#1C191A]">1x Crema Solar SPF 50+</p>
                    <p className="text-[11px] text-[#6B6264]">Exclusivo Combo Big Girl</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Finish Button */}
          <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-[#5C5456]">
              Total del combo: <strong className="font-mono text-base text-[#1C191A] tabular-nums">${activeCombo.price.toFixed(2)}</strong>
            </div>
            <button
              type="button"
              disabled={!validation.valid}
              onClick={handleFinishCombo}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-[#9D2B53] text-white text-sm font-semibold hover:bg-[#842244] disabled:opacity-40 disabled:cursor-not-allowed transition-colors min-h-[46px]"
            >
              <Check className="w-4 h-4" />
              <span>Terminado · Pasar a Pedidos</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
