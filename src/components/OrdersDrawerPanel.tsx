import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  LocateFixed,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { STANDARD_SHIPPING_COST } from '../data/seedCatalog';
import type { CartItem, Order, UserProfile } from '../types/stepjane';
import {
  buildWhatsAppOrderMessage,
  calculateLoyaltyTier,
  calculateOrderTotals,
  isBirthdayDiscountActive,
  validateEcuadorianCedula,
} from '../utils/commerce';
import { DeliveryMap } from './DeliveryMap';

interface OrdersDrawerPanelProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onRemoveItem: (cartItemId: string) => void;
  onUpdateQty: (cartItemId: string, delta: number) => void;
  onClearCart: () => void;
  currentUser: UserProfile | null;
  activePromoDiscount: number;
  onSubmitOrder: (payload: {
    items: CartItem[];
    invoice: {
      fullName: string;
      cedula: string;
      phone: string;
      email: string;
      address: string;
      paymentMethod: 'transferencia';
    };
    shippingCost: number;
    discountPercent: number;
    deliveryLat: number;
    deliveryLng: number;
  }) => Promise<Order>;
  onOrderCreatedNavigateTracking: (orderId: string) => void;
}

export const OrdersDrawerPanel: React.FC<OrdersDrawerPanelProps> = ({
  isOpen,
  onClose,
  items,
  onRemoveItem,
  onUpdateQty,
  onClearCart,
  currentUser,
  activePromoDiscount,
  onSubmitOrder,
  onOrderCreatedNavigateTracking,
}) => {
  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [cedula, setCedula] = useState(currentUser?.cedula || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [address, setAddress] = useState(currentUser?.address || '');
  const [deliveryLat, setDeliveryLat] = useState(-2.170998);
  const [deliveryLng, setDeliveryLng] = useState(-79.922359);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (currentUser) {
      if (currentUser.fullName && !fullName) setFullName(currentUser.fullName);
      if (currentUser.cedula && !cedula) setCedula(currentUser.cedula);
      if (currentUser.phone && !phone) setPhone(currentUser.phone);
      if (currentUser.email && !email) setEmail(currentUser.email);
      if (currentUser.address && !address) setAddress(currentUser.address);
    }
  }, [currentUser]);

  const itemsSubtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (item.kind === 'combo' ? item.unitPrice : item.unitPrice * item.qty),
        0
      ),
    [items]
  );

  const loyaltyDiscount = currentUser ? calculateLoyaltyTier(currentUser.loyaltyPoints).discountPercent : 0;
  const birthdayDiscount = currentUser && isBirthdayDiscountActive(currentUser.birthday) ? 10 : 0;
  const effectiveDiscount = Math.max(activePromoDiscount, loyaltyDiscount, birthdayDiscount);

  const totals = useMemo(
    () =>
      calculateOrderTotals({
        itemsSubtotal,
        shippingCost: items.length > 0 ? STANDARD_SHIPPING_COST : 0,
        discountPercent: effectiveDiscount,
        tipAmount: 0,
      }),
    [itemsSubtotal, items.length, effectiveDiscount]
  );

  const cedulaValidation = useMemo(() => {
    if (!cedula.trim()) return null;
    return validateEcuadorianCedula(cedula);
  }, [cedula]);

  const captureRealLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Tu navegador no soporta GPS directo; toca el mapa para fijar tu punto.');
      return;
    }
    setGpsStatus('Obteniendo ubicación real...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDeliveryLat(pos.coords.latitude);
        setDeliveryLng(pos.coords.longitude);
        setGpsStatus('Ubicación real capturada con éxito.');
      },
      () => {
        setGpsStatus('No pudimos acceder al GPS; toca el mapa para marcar tu dirección exacta.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError('Agrega al menos un producto o combo a tus pedidos.');
      return;
    }
    if (fullName.trim().length < 2) {
      setError('Ingresa tu nombre completo para la factura.');
      return;
    }
    const checkCedula = validateEcuadorianCedula(cedula);
    if (!checkCedula.valid) {
      setError(checkCedula.message || 'Cédula ecuatoriana inválida.');
      return;
    }
    if (phone.trim().length < 7) {
      setError('Ingresa tu número de WhatsApp para enviarte los requisitos de pago.');
      return;
    }

    setSubmitting(true);
    try {
      const order = await onSubmitOrder({
        items,
        invoice: {
          fullName: fullName.trim(),
          cedula: cedula.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim() || 'Ubicación GPS compartida',
          paymentMethod: 'transferencia',
        },
        shippingCost: STANDARD_SHIPPING_COST,
        discountPercent: effectiveDiscount,
        deliveryLat,
        deliveryLng,
      });
      setConfirmedOrder(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos confirmar tu pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Panel de Pedidos y Facturación"
    >
      <div className="w-full max-w-xl bg-white h-full flex flex-col border-l border-[#E8E1E0] overflow-hidden">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#E8E1E0] flex items-center justify-between bg-[#FAF8F7]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#9D2B53]" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#1C191A]">Pedidos</h2>
              <p className="text-xs text-[#6B6264]">
                Envíos de 24 a 78 horas · Pago únicamente por transferencia
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Cerrar panel de pedidos"
            className="w-10 h-10 rounded-full hover:bg-white flex items-center justify-center text-[#1C191A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {confirmedOrder ? (
            <div className="space-y-5">
              <div className="p-6 rounded-2xl bg-[#FAF8F7] border border-[#E8E1E0]">
                <div className="flex items-center gap-2.5 text-[#9D2B53]">
                  <CheckCircle2 className="w-6 h-6" />
                  <h3 className="font-display text-2xl font-semibold text-[#1C191A]">
                    ¡Gracias por tu pedido!
                  </h3>
                </div>

                <div className="mt-4 p-4 rounded-xl bg-white border border-[#E8E1E0]">
                  <p className="text-xs text-[#6B6264]">Código único de pedido (requerido por WhatsApp)</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#9D2B53] tabular-nums" data-testid="confirmed-order-code">
                    {confirmedOrder.orderCode}
                  </p>
                </div>

                <p className="mt-4 text-sm text-[#5C5456] leading-relaxed">
                  Por favor, ten en cuenta tu número de WhatsApp (<strong className="text-[#1C191A]">{confirmedOrder.invoice.phone}</strong>), ya que te enviaremos quiénes somos, el detalle de tu pedido y los requisitos para pagar mediante <strong className="text-[#1C191A]">transferencia bancaria</strong>.
                </p>
                <p className="mt-2 text-sm text-[#5C5456] leading-relaxed">
                  Nuestro envío tarda de <strong className="text-[#1C191A]">24 a 78 horas</strong> una vez confirmado el pago. Cualquier duda estaremos en contacto contigo.
                </p>

                <div className="mt-4 pt-4 border-t border-[#E8E1E0] space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#5C5456]">Factura a nombre de</span>
                    <span className="font-medium text-[#1C191A]">{confirmedOrder.invoice.fullName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C5456]">Cédula</span>
                    <span className="font-mono tabular-nums text-[#1C191A]">{confirmedOrder.invoice.cedula}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C5456]">IVA 15%</span>
                    <span className="font-mono tabular-nums text-[#1C191A]">${confirmedOrder.iva15.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C5456]">Envío</span>
                    <span className="font-mono tabular-nums text-[#1C191A]">${confirmedOrder.shippingCost.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#F0EAE9] font-semibold">
                    <span className="text-[#1C191A]">Precio Total</span>
                    <span className="font-mono tabular-nums text-[#9D2B53]">${confirmedOrder.total.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(buildWhatsAppOrderMessage(confirmedOrder))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-3 px-4 rounded-lg bg-[#1C191A] text-white text-sm font-medium text-center hover:bg-[#332E30]"
                >
                  Enviar código por WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const id = confirmedOrder.id;
                    setConfirmedOrder(null);
                    onOrderCreatedNavigateTracking(id);
                  }}
                  className="flex-1 py-3 px-4 rounded-lg bg-[#9D2B53] text-white text-sm font-semibold hover:bg-[#842244]"
                >
                  Ver seguimiento en mapa
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center">
              <ShoppingBag className="w-10 h-10 text-[#C4B9BC] mx-auto" />
              <p className="mt-3 text-base font-medium text-[#1C191A]">Tu lista de pedidos está vacía</p>
              <p className="mt-1 text-sm text-[#5C5456]">
                Elige productos del catálogo o arma tu combo y presiona Terminado.
              </p>
            </div>
          ) : (
            <form onSubmit={handleConfirm} className="space-y-6">
              {/* Items List */}
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.cartItemId}
                    className="p-4 rounded-xl border border-[#E8E1E0] bg-[#FAF8F7] flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      {item.kind === 'combo' ? (
                        <>
                          <p className="text-sm font-semibold text-[#1C191A]">{item.comboName}</p>
                          <p className="text-xs text-[#5C5456] mt-1">
                            Productos: {item.selectedProducts.map((p) => `${p.qty}x ${p.name}`).join(', ')}
                          </p>
                          <p className="text-xs font-medium text-[#9D2B53] mt-1">
                            Adicional incluido: {item.bonusItems.join(' + ')}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-semibold text-[#1C191A]">{item.name}</p>
                          <div className="mt-2 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.cartItemId, -1)}
                              aria-label={`Disminuir cantidad de ${item.name}`}
                              className="w-8 h-8 rounded border border-[#E8E1E0] bg-white flex items-center justify-center"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-mono text-xs font-semibold tabular-nums w-5 text-center">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.cartItemId, 1)}
                              aria-label={`Aumentar cantidad de ${item.name}`}
                              className="w-8 h-8 rounded border border-[#E8E1E0] bg-white flex items-center justify-center"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-semibold text-[#1C191A] tabular-nums">
                        ${(item.kind === 'combo' ? item.unitPrice : item.unitPrice * item.qty).toFixed(2)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.cartItemId)}
                        aria-label="Eliminar del pedido"
                        className="mt-2 text-xs text-[#6B6264] hover:text-[#9D2B53] inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Quitar</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Real Location Picker */}
              <div className="space-y-3 pt-2 border-t border-[#E8E1E0]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#1C191A]">Ubicación real de entrega</h3>
                    <p className="text-xs text-[#6B6264]">
                      Comparte tu GPS o toca el mapa para que el repartidor llegue exacto.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={captureRealLocation}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E8E1E0] text-xs font-medium text-[#1C191A] hover:border-[#9D2B53] hover:text-[#9D2B53] shrink-0"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    <span>Usar mi GPS</span>
                  </button>
                </div>

                {gpsStatus && <p className="text-xs text-[#9D2B53]">{gpsStatus}</p>}

                <DeliveryMap
                  customerLat={deliveryLat}
                  customerLng={deliveryLng}
                  interactivePicker
                  onPickLocation={(lat, lng) => {
                    setDeliveryLat(lat);
                    setDeliveryLng(lng);
                    setGpsStatus('Punto exacto actualizado en el mapa.');
                  }}
                  heightClass="h-48"
                />
              </div>

              {/* Invoice Form */}
              <div className="space-y-3 pt-2 border-t border-[#E8E1E0]">
                <h3 className="text-sm font-semibold text-[#1C191A]">Datos para la Factura</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="inv-name" className="block text-xs font-medium text-[#5C5456] mb-1">
                      Nombre completo
                    </label>
                    <input
                      id="inv-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ej. María José Pérez"
                      className="w-full px-3 py-2.5 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                    />
                  </div>

                  <div>
                    <label htmlFor="inv-cedula" className="block text-xs font-medium text-[#5C5456] mb-1">
                      Cédula (validación automática)
                    </label>
                    <input
                      id="inv-cedula"
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      value={cedula}
                      onChange={(e) => setCedula(e.target.value.replace(/\D/g, ''))}
                      placeholder="1710034065"
                      className="w-full px-3 py-2.5 text-sm font-mono border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                    />
                    {cedulaValidation && (
                      <p
                        className={`mt-1 text-[11px] ${
                          cedulaValidation.valid ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {cedulaValidation.valid ? 'Cédula ecuatoriana válida' : cedulaValidation.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="inv-phone" className="block text-xs font-medium text-[#5C5456] mb-1">
                      Número de WhatsApp
                    </label>
                    <input
                      id="inv-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0991234567"
                      className="w-full px-3 py-2.5 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                    />
                  </div>

                  <div>
                    <label htmlFor="inv-email" className="block text-xs font-medium text-[#5C5456] mb-1">
                      Correo electrónico
                    </label>
                    <input
                      id="inv-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tu@correo.com"
                      className="w-full px-3 py-2.5 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="inv-address" className="block text-xs font-medium text-[#5C5456] mb-1">
                    Referencia / Dirección escrita
                  </label>
                  <input
                    id="inv-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Sector, calle principal y referencia"
                    className="w-full px-3 py-2.5 text-sm border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF8F7] border border-[#E8E1E0] flex items-start gap-3">
                  <CreditCard className="w-4 h-4 text-[#9D2B53] mt-0.5 shrink-0" />
                  <div className="text-xs text-[#5C5456]">
                    <p className="font-semibold text-[#1C191A]">
                      Forma de pago: Transferencia bancaria únicamente
                    </p>
                    <p className="mt-0.5">
                      Al aceptar el pedido generamos tu código único y te enviamos los datos bancarios por WhatsApp antes del despacho.
                    </p>
                  </div>
                </div>
              </div>

              {/* Totals Summary (Subtotal, Envío, IVA 15%, Total) */}
              <div className="p-4 rounded-xl bg-[#FAF8F7] border border-[#E8E1E0] space-y-2 text-sm">
                <div className="flex justify-between text-[#5C5456]">
                  <span>Subtotal productos</span>
                  <span className="font-mono tabular-nums">${totals.subtotal.toFixed(2)}</span>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Descuento VIP / Promo ({effectiveDiscount}%)</span>
                    <span className="font-mono tabular-nums">-${totals.discountAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#5C5456]">
                  <span>IVA 15%</span>
                  <span className="font-mono tabular-nums" data-testid="checkout-iva-amount">
                    ${totals.iva15.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5C5456]">
                  <span>Valor de envío</span>
                  <span className="font-mono tabular-nums">${totals.shippingCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-[#E8E1E0] text-base font-semibold text-[#1C191A]">
                  <span>Precio Total</span>
                  <span className="font-mono tabular-nums text-[#9D2B53]" data-testid="checkout-total-amount">
                    ${totals.total.toFixed(2)}
                  </span>
                </div>
              </div>

              {error && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2" role="alert">
                  {error}
                </p>
              )}

              {/* Cancel / Accept Buttons */}
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClearCart}
                  className="px-5 py-3 rounded-lg border border-[#E8E1E0] text-sm font-medium text-[#5C5456] hover:text-[#1C191A] hover:bg-[#FAF8F7]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 rounded-lg bg-[#9D2B53] text-white text-sm font-semibold hover:bg-[#842244] disabled:opacity-50"
                >
                  {submitting ? 'Confirmando pedido...' : 'Aceptar pedido'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
