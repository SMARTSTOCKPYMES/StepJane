import React, { useState } from 'react';
import { Award, Calendar, Check, Copy, Gift, Sparkles } from 'lucide-react';
import { PROMOTION_DAYS } from '../data/seedCatalog';
import type { UserProfile } from '../types/stepjane';
import { calculateLoyaltyTier, isBirthdayDiscountActive } from '../utils/commerce';

interface LoyaltyAndPromosProps {
  currentUser: UserProfile | null;
  activePromoCode: string | null;
  onActivatePromo: (code: string, discountPercent: number) => void;
  onOpenAuth: () => void;
}

export const LoyaltyAndPromos: React.FC<LoyaltyAndPromosProps> = ({
  currentUser,
  activePromoCode,
  onActivatePromo,
  onOpenAuth,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);

  const tier = calculateLoyaltyTier(currentUser?.loyaltyPoints || 0);
  const birthdayBonus = currentUser ? isBirthdayDiscountActive(currentUser.birthday) : false;

  const copyReferral = () => {
    if (!currentUser) return;
    void navigator.clipboard?.writeText(currentUser.referralCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <section id="club-section" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-[#E8E1E0]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Digital Loyalty Card */}
        <div className="lg:col-span-5">
          <p className="text-xs font-medium text-[#7A5965]">Club Step Jane</p>
          <h2 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#1C191A]">
            Tu Carnet Digital VIP
          </h2>
          <p className="mt-2 text-sm text-[#5C5456] leading-relaxed">
            Cada compra acumula puntos, activa descuentos exclusivos de cumpleaños y te recompensa por invitar amigas.
          </p>

          <div className="mt-6 rounded-2xl p-6 bg-[#1C191A] text-white border border-[#2E292B]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-display text-2xl font-semibold">Step Jane</p>
                <p className="text-xs text-white/70 mt-0.5">Carnet Digital Oficial</p>
              </div>
              <Award className="w-6 h-6 text-[#F2B5C8]" />
            </div>

            {currentUser ? (
              <>
                <div className="mt-6">
                  <p className="text-xs text-white/70">Titular</p>
                  <p className="text-lg font-semibold mt-0.5">{currentUser.fullName}</p>
                  <p className="font-mono text-xs text-white/75 mt-1 tabular-nums">
                    {currentUser.cardNumber}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/15 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[11px] text-white/70">Puntos acumulados</p>
                    <p className="font-mono text-xl font-semibold text-[#F2B5C8] tabular-nums">
                      {currentUser.loyaltyPoints} pts
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-white/70">Nivel actual</p>
                    <p className="text-sm font-semibold mt-0.5">
                      {tier.tierName} ({tier.discountPercent}%)
                    </p>
                  </div>
                </div>

                {birthdayBonus && (
                  <div className="mt-4 p-3 rounded-xl bg-[#9D2B53]/40 border border-[#F2B5C8]/30 text-xs flex items-center gap-2">
                    <Gift className="w-4 h-4 text-[#F2B5C8] shrink-0" />
                    <span>¡Mes de cumpleaños activo! Tienes 10% de descuento automático.</span>
                  </div>
                )}

                <div className="mt-4 pt-4 border-t border-white/15 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] text-white/70">Tu código de referidos (+50 pts)</p>
                    <p className="font-mono text-sm font-semibold tracking-wider">
                      {currentUser.referralCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={copyReferral}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/12 hover:bg-white/20 text-xs font-medium"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="mt-6 space-y-4">
                <p className="text-sm text-white/80 leading-relaxed">
                  Crea tu cuenta con tu fecha de nacimiento para obtener tu Carnet Digital, 25 puntos de bienvenida y descuentos especiales.
                </p>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="w-full py-2.5 rounded-lg bg-[#9D2B53] text-white text-sm font-semibold hover:bg-[#842244]"
                >
                  Crear cuenta y activar Carnet
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Promotion Days Calendar */}
        <div className="lg:col-span-7">
          <div className="flex items-center gap-2 text-xs font-medium text-[#7A5965]">
            <Calendar className="w-4 h-4 text-[#9D2B53]" />
            <span>Días de Promociones Step Jane</span>
          </div>
          <h3 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1C191A]">
            Aprovecha nuestras fechas especiales
          </h3>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PROMOTION_DAYS.map((promo) => {
              const isActive = activePromoCode === promo.discountCode;
              return (
                <div
                  key={promo.id}
                  className="p-5 rounded-2xl bg-white border border-[#E8E1E0] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#9D2B53] font-semibold">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{promo.dayName}</span>
                    </div>
                    <h4 className="mt-2 text-base font-semibold text-[#1C191A]">{promo.title}</h4>
                    <p className="mt-1.5 text-sm text-[#5C5456] leading-relaxed">{promo.benefit}</p>
                  </div>

                  <div className="mt-4 pt-4 border-t border-[#F0EAE9] flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#1C191A]">
                      {promo.discountCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => onActivatePromo(promo.discountCode, promo.discountPercent)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                        isActive
                          ? 'bg-emerald-700 text-white'
                          : 'bg-[#F3EFEF] text-[#1C191A] hover:bg-[#9D2B53] hover:text-white'
                      }`}
                    >
                      {isActive ? `Activo (${promo.discountPercent}%)` : 'Aplicar al pedido'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
