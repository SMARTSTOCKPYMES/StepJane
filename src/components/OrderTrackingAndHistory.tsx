import React, { useEffect, useState } from 'react';
import { CheckCircle, MessageSquare, PackageCheck, RefreshCw, Send, Star, Truck } from 'lucide-react';
import type { ChatMessage, Order, OrderStatus, UserProfile } from '../types/stepjane';
import { DeliveryMap } from './DeliveryMap';

const STATUS_LABELS: Record<OrderStatus, string> = {
  pendiente_pago: 'Pendiente de transferencia',
  pago_verificado: 'Pago verificado',
  en_preparacion: 'Preparando tu ritual',
  en_camino: 'Repartidor en camino',
  entregado: 'Entregado correctamente',
  cancelado: 'Cancelado',
};

const TIMELINE_STEPS: OrderStatus[] = [
  'pendiente_pago',
  'pago_verificado',
  'en_preparacion',
  'en_camino',
  'entregado',
];

interface OrderTrackingAndHistoryProps {
  orders: Order[];
  selectedOrderId: string | null;
  onSelectOrder: (id: string) => void;
  onConfirmReceived: (orderId: string) => Promise<void>;
  onSubmitReview: (orderId: string, payload: { rating: number; comment: string; tipAmount: number }) => Promise<void>;
  onReorder: (order: Order) => void;
  fetchChat: (channelId: string) => Promise<ChatMessage[]>;
  sendChat: (channelId: string, text: string) => Promise<ChatMessage[]>;
  currentUser: UserProfile | null;
}

export const OrderTrackingAndHistory: React.FC<OrderTrackingAndHistoryProps> = ({
  orders,
  selectedOrderId,
  onSelectOrder,
  onConfirmReceived,
  onSubmitReview,
  onReorder,
  fetchChat,
  sendChat,
}) => {
  const activeOrder = orders.find((o) => o.id === selectedOrderId) || orders[0] || null;
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [tipAmount, setTipAmount] = useState(0);
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    if (!activeOrder) return;
    let alive = true;
    void fetchChat(activeOrder.id).then((msgs) => {
      if (alive) setChatMessages(msgs);
    });
    return () => {
      alive = false;
    };
  }, [activeOrder?.id]);

  const handleSendDriverMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !chatText.trim()) return;
    const msgs = await sendChat(activeOrder.id, chatText.trim());
    setChatMessages(msgs);
    setChatText('');
  };

  const handleMarkReceived = async () => {
    if (!activeOrder) return;
    setActionBusy(true);
    try {
      await onConfirmReceived(activeOrder.id);
    } finally {
      setActionBusy(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    setActionBusy(true);
    try {
      await onSubmitReview(activeOrder.id, { rating, comment, tipAmount });
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <section id="pedidos-section" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-[#E8E1E0]">
      <div>
        <p className="text-xs font-medium text-[#7A5965]">Seguimiento e Historial</p>
        <h2 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#1C191A]">
          Mis Pedidos en Tiempo Real
        </h2>
        <p className="mt-2 text-sm text-[#5C5456] max-w-2xl">
          Sigue la ruta exacta de tu repartidor en el mapa, chatea directamente, confirma cuando recibas tu paquete y reordena tus favoritos en un clic.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="mt-8 p-12 bg-white border border-[#E8E1E0] rounded-2xl text-center">
          <Truck className="w-10 h-10 text-[#C4B9BC] mx-auto" />
          <p className="mt-3 text-base font-medium text-[#1C191A]">Aún no tienes pedidos registrados</p>
          <p className="mt-1 text-sm text-[#5C5456]">
            Cuando confirmes tu primer pedido, aquí verás su código único, factura y seguimiento en mapa.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Order History Selector List */}
          <div className="lg:col-span-4 space-y-3">
            {orders.map((ord) => {
              const selected = activeOrder?.id === ord.id;
              return (
                <div
                  key={ord.id}
                  className={`p-4 rounded-2xl border bg-white transition-colors ${
                    selected ? 'border-[#9D2B53]' : 'border-[#E8E1E0]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectOrder(ord.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-[#9D2B53] tabular-nums">
                        {ord.orderCode}
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#1C191A] tabular-nums">
                        ${ord.total.toFixed(2)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#1C191A]">
                      {STATUS_LABELS[ord.status]}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B6264]">
                      {new Date(ord.createdAt).toLocaleDateString('es-EC')} · {ord.items.length} ítem(s)
                    </p>
                  </button>

                  <div className="mt-3 pt-3 border-t border-[#F0EAE9] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onReorder(ord)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1C191A] hover:text-[#9D2B53]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reordenar</span>
                    </button>
                    <span className="text-[11px] text-[#6B6264] font-mono tabular-nums">
                      IVA ${ord.iva15.toFixed(2)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Order Map, Timeline, Driver Chat & Rating */}
          {activeOrder && (
            <div className="lg:col-span-8 bg-white border border-[#E8E1E0] rounded-2xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E8E1E0]">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#6B6264]">
                    <span>Código {activeOrder.orderCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeOrder.driverName}</span>
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-[#1C191A]">
                    {STATUS_LABELS[activeOrder.status]}
                  </h3>
                </div>

                {activeOrder.status !== 'entregado' && activeOrder.status !== 'cancelado' && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={handleMarkReceived}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#9D2B53] text-white text-xs sm:text-sm font-semibold hover:bg-[#842244] disabled:opacity-50 min-h-[42px]"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>Recibido</span>
                  </button>
                )}
              </div>

              {/* Status Timeline */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {TIMELINE_STEPS.map((step, idx) => {
                  const currentIdx = TIMELINE_STEPS.indexOf(activeOrder.status);
                  const completed = currentIdx >= idx && activeOrder.status !== 'cancelado';
                  return (
                    <div
                      key={step}
                      className={`p-2.5 rounded-lg border text-xs ${
                        completed
                          ? 'border-[#9D2B53] bg-[#9D2B53]/6 text-[#1C191A]'
                          : 'border-[#E8E1E0] text-[#7A7173]'
                      }`}
                    >
                      <p className="font-mono text-[10px] tabular-nums">0{idx + 1}</p>
                      <p className="mt-0.5 font-medium leading-tight">{STATUS_LABELS[step]}</p>
                    </div>
                  );
                })}
              </div>

              {/* Live Delivery Map */}
              <DeliveryMap
                customerLat={activeOrder.deliveryLat}
                customerLng={activeOrder.deliveryLng}
                driverLat={activeOrder.driverLat}
                driverLng={activeOrder.driverLng}
                heightClass="h-64"
              />

              {/* Driver Chat & Invoice Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="border border-[#E8E1E0] rounded-xl p-4 flex flex-col h-72">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#1C191A] pb-2 border-b border-[#F0EAE9]">
                    <MessageSquare className="w-4 h-4 text-[#9D2B53]" />
                    <span>Chat en vivo con el repartidor</span>
                  </div>
                  <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
                    {chatMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-2.5 rounded-lg text-xs max-w-[90%] ${
                          m.senderRole === 'customer'
                            ? 'ml-auto bg-[#9D2B53] text-white'
                            : 'bg-[#F3EFEF] text-[#1C191A]'
                        }`}
                      >
                        <p className="font-semibold text-[10px] opacity-80">{m.senderName}</p>
                        <p className="mt-0.5">{m.text}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleSendDriverMsg} className="pt-2 border-t border-[#F0EAE9] flex gap-2">
                    <input
                      type="text"
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="Escribe al repartidor..."
                      aria-label="Mensaje para el repartidor"
                      className="flex-1 px-3 py-2 text-xs border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                    />
                    <button
                      type="submit"
                      aria-label="Enviar mensaje al repartidor"
                      className="px-3 py-2 rounded-lg bg-[#1C191A] text-white hover:bg-[#9D2B53]"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>

                {/* Invoice Breakdown */}
                <div className="border border-[#E8E1E0] rounded-xl p-4 bg-[#FAF8F7] space-y-2 text-xs">
                  <p className="font-semibold text-sm text-[#1C191A]">Factura Electrónica (Transferencia)</p>
                  <p className="text-[#5C5456]">
                    Cliente: <strong className="text-[#1C191A]">{activeOrder.invoice.fullName}</strong>
                  </p>
                  <p className="text-[#5C5456]">
                    Cédula: <span className="font-mono tabular-nums">{activeOrder.invoice.cedula}</span>
                  </p>
                  <p className="text-[#5C5456]">WhatsApp: {activeOrder.invoice.phone}</p>
                  <div className="pt-2 border-t border-[#E8E1E0] space-y-1">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="font-mono tabular-nums">${activeOrder.subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>IVA 15%</span>
                      <span className="font-mono tabular-nums">${activeOrder.iva15.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Envío</span>
                      <span className="font-mono tabular-nums">${activeOrder.shippingCost.toFixed(2)}</span>
                    </div>
                    {activeOrder.tipAmount > 0 && (
                      <div className="flex justify-between">
                        <span>Propina digital</span>
                        <span className="font-mono tabular-nums">${activeOrder.tipAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-[#E8E1E0] text-sm font-semibold text-[#1C191A]">
                      <span>Total pagado</span>
                      <span className="font-mono tabular-nums text-[#9D2B53]">${activeOrder.total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Rating & Digital Tip after Delivery */}
              {activeOrder.status === 'entregado' && (
                <div className="p-5 rounded-xl border border-[#E8E1E0] bg-[#FAF8F7]">
                  {activeOrder.review ? (
                    <div className="flex items-start gap-3">
                      <CheckCircle className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-[#1C191A]">
                          ¡Gracias por calificar tu entrega! ({activeOrder.review.rating}/5 estrellas)
                        </p>
                        {activeOrder.review.comment && (
                          <p className="mt-1 text-xs text-[#5C5456]">{activeOrder.review.comment}</p>
                        )}
                        {activeOrder.review.tipAmount > 0 && (
                          <p className="mt-1 text-xs font-mono text-[#9D2B53]">
                            Propina digital enviada: ${activeOrder.review.tipAmount.toFixed(2)}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleReviewSubmit} className="space-y-4">
                      <div>
                        <h4 className="text-sm font-semibold text-[#1C191A]">
                          Califica tu experiencia y deja una propina digital opcional
                        </h4>
                        <div className="mt-2 flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setRating(star)}
                              aria-label={`Calificar con ${star} estrellas`}
                              className="p-1"
                            >
                              <Star
                                className={`w-6 h-6 ${
                                  star <= rating ? 'text-[#9D2B53] fill-[#9D2B53]' : 'text-[#C4B9BC]'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-[#5C5456]">Propina digital:</span>
                        {[0, 1, 2, 5].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setTipAmount(amt)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums border ${
                              tipAmount === amt
                                ? 'bg-[#9D2B53] text-white border-[#9D2B53]'
                                : 'bg-white text-[#1C191A] border-[#E8E1E0]'
                            }`}
                          >
                            ${amt}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3">
                        <input
                          type="text"
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder="Cuéntanos qué te pareció tu combo y el envío..."
                          className="flex-1 px-3 py-2.5 text-sm bg-white border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
                        />
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="px-6 py-2.5 rounded-lg bg-[#1C191A] text-white text-sm font-medium hover:bg-[#9D2B53]"
                        >
                          Enviar calificación
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
