import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  ExternalLink,
  ImagePlus,
  Package,
  Plus,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import type { ChatMessage, Order, OrderStatus, Product, UserProfile } from '../types/stepjane';
import { buildGoogleMapsUrl, canAddCoordinator } from '../utils/commerce';
import { SafeImage } from './SafeImage';

interface CoordinatorDashboardProps {
  products: Product[];
  orders: Order[];
  onCreateProduct: (payload: Partial<Product>) => Promise<void>;
  onUpdateProduct: (id: string, payload: Partial<Product>) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onUploadImage: (dataUrl: string) => Promise<string>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onUpdateDriverLocation: (orderId: string, lat: number, lng: number) => Promise<void>;
  fetchCoordinators: () => Promise<{ emails: string[]; customers: UserProfile[] }>;
  onAddCoordinator: (email: string) => Promise<string[]>;
  onRemoveCoordinator: (email: string) => Promise<string[]>;
  fetchSalesReport: () => Promise<{
    ordersCount: number;
    totalRevenue: number;
    totalIva: number;
    dailySales: { date: string; total: number; count: number }[];
    comboCounts: Record<string, number>;
    lowStockCount: number;
  }>;
  supportMessages: ChatMessage[];
  onReplySupport: (text: string) => Promise<void>;
}

export const CoordinatorDashboard: React.FC<CoordinatorDashboardProps> = ({
  products,
  orders,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
  onUploadImage,
  onUpdateOrderStatus,
  onUpdateDriverLocation,
  fetchCoordinators,
  onAddCoordinator,
  onRemoveCoordinator,
  fetchSalesReport,
  supportMessages,
  onReplySupport,
}) => {
  const [activeTab, setActiveTab] = useState<'productos' | 'pedidos' | 'reportes' | 'equipo'>('productos');
  const [coordinators, setCoordinators] = useState<string[]>(['stephanyortizcantos68@gmail.com']);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [newCoordEmail, setNewCoordEmail] = useState('');
  const [coordMsg, setCoordMsg] = useState<string | null>(null);
  const [report, setReport] = useState<{
    ordersCount: number;
    totalRevenue: number;
    totalIva: number;
    dailySales: { date: string; total: number; count: number }[];
    comboCounts: Record<string, number>;
    lowStockCount: number;
  } | null>(null);

  // Product Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('Cuidado Facial');
  const [prodPrice, setProdPrice] = useState('3.50');
  const [prodStock, setProdStock] = useState('20');
  const [prodBenefits, setProdBenefits] = useState('');
  const [prodUsage, setProdUsage] = useState('');
  const [prodImageUrl, setProdImageUrl] = useState('/src/assets/images/product_crema_facial_1797468072827.jpg');
  const [uploading, setUploading] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [supportReply, setSupportReply] = useState('');

  useEffect(() => {
    void fetchCoordinators()
      .then((res) => {
        setCoordinators(res.emails);
        setCustomers(res.customers);
      })
      .catch(() => {});
    void fetchSalesReport().then(setReport).catch(() => {});
  }, [orders.length]);

  const startEdit = (product: Product) => {
    setEditingId(product.id);
    setProdName(product.name);
    setProdCategory(product.category);
    setProdPrice(String(product.price));
    setProdStock(String(product.stock));
    setProdBenefits(product.benefits);
    setProdUsage(product.usageGuide);
    setProdImageUrl(product.imageUrl);
    setFormMsg(null);
  };

  const resetProductForm = () => {
    setEditingId(null);
    setProdName('');
    setProdCategory('Cuidado Facial');
    setProdPrice('3.50');
    setProdStock('20');
    setProdBenefits('');
    setProdUsage('');
    setProdImageUrl('/src/assets/images/product_crema_facial_1797468072827.jpg');
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFormMsg(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = String(reader.result || '');
        const uploadedUrl = await onUploadImage(result);
        setProdImageUrl(uploadedUrl);
        setFormMsg('Imagen subida correctamente.');
      } catch (err) {
        setFormMsg(err instanceof Error ? err.message : 'Error subiendo imagen.');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);
    const payload: Partial<Product> = {
      name: prodName,
      category: prodCategory,
      price: Number(prodPrice),
      stock: Number(prodStock),
      benefits: prodBenefits,
      usageGuide: prodUsage,
      imageUrl: prodImageUrl,
    };
    if (editingId) {
      await onUpdateProduct(editingId, payload);
      setFormMsg('Producto actualizado.');
    } else {
      await onCreateProduct(payload);
      setFormMsg('Producto guardado en el catálogo.');
    }
    resetProductForm();
  };

  const handleAddCoord = async (e: React.FormEvent) => {
    e.preventDefault();
    setCoordMsg(null);
    const check = canAddCoordinator(coordinators, newCoordEmail);
    if (!check.allowed) {
      setCoordMsg(check.reason || 'No se pudo agregar.');
      return;
    }
    try {
      const updated = await onAddCoordinator(newCoordEmail);
      setCoordinators(updated);
      setNewCoordEmail('');
      setCoordMsg('Segundo coordinador autorizado.');
    } catch (err) {
      setCoordMsg(err instanceof Error ? err.message : 'Error al agregar coordinador.');
    }
  };

  const maxDailySale = Math.max(1, ...(report?.dailySales.map((d) => d.total) || [1]));

  return (
    <section id="coordinador-section" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-[#E8E1E0]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9D2B53]">Panel de Coordinación Step Jane</p>
          <h2 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#1C191A]">
            Administración de Tienda y Ventas
          </h2>
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-[#F3EFEF] rounded-xl overflow-x-auto">
          {[
            { id: 'productos', label: 'Productos & Stock', icon: Package },
            { id: 'pedidos', label: 'Pedidos & Mapas', icon: Shield },
            { id: 'reportes', label: 'Reportes Ventas', icon: BarChart3 },
            { id: 'equipo', label: 'Coordinadores (2)', icon: Users },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'bg-white text-[#9D2B53] shadow-sm' : 'text-[#5C5456] hover:text-[#1C191A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: Products CRUD + Image Upload */}
      {activeTab === 'productos' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveProduct}
            className="lg:col-span-5 bg-white border border-[#E8E1E0] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#1C191A]">
                {editingId ? 'Editar Producto' : 'Nuevo Producto'}
              </h3>
              {editingId && (
                <button type="button" onClick={resetProductForm} className="text-xs text-[#9D2B53] underline">
                  Crear nuevo
                </button>
              )}
            </div>

            {formMsg && (
              <p className="text-xs font-medium text-[#9D2B53] bg-[#9D2B53]/8 px-3 py-2 rounded-lg">
                {formMsg}
              </p>
            )}

            <div>
              <label htmlFor="admin-pname" className="block text-xs font-medium text-[#5C5456] mb-1">
                Nombre del producto
              </label>
              <input
                id="admin-pname"
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="admin-pcat" className="block text-xs font-medium text-[#5C5456] mb-1">
                  Categoría
                </label>
                <input
                  id="admin-pcat"
                  type="text"
                  required
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="admin-pprice" className="block text-xs font-medium text-[#5C5456] mb-1">
                  Precio ($)
                </label>
                <input
                  id="admin-pprice"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#E8E1E0] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="admin-pstock" className="block text-xs font-medium text-[#5C5456] mb-1">
                  Stock
                </label>
                <input
                  id="admin-pstock"
                  type="number"
                  min="0"
                  required
                  value={prodStock}
                  onChange={(e) => setProdStock(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#E8E1E0] rounded-lg"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-pbenefits" className="block text-xs font-medium text-[#5C5456] mb-1">
                Beneficios
              </label>
              <textarea
                id="admin-pbenefits"
                rows={3}
                required
                value={prodBenefits}
                onChange={(e) => setProdBenefits(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="admin-pusage" className="block text-xs font-medium text-[#5C5456] mb-1">
                Modo de uso (ayuda al cliente)
              </label>
              <input
                id="admin-pusage"
                type="text"
                value={prodUsage}
                onChange={(e) => setProdUsage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E8E1E0] rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="admin-pimage" className="block text-xs font-medium text-[#5C5456] mb-1">
                Subir imagen del producto
              </label>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E8E1E0] text-xs font-medium cursor-pointer hover:border-[#9D2B53]">
                  <ImagePlus className="w-4 h-4 text-[#9D2B53]" />
                  <span>{uploading ? 'Subiendo...' : 'Seleccionar foto'}</span>
                  <input
                    id="admin-pimage"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageFileChange}
                    className="sr-only"
                  />
                </label>
                <div className="w-12 h-10 rounded overflow-hidden border border-[#E8E1E0]">
                  <SafeImage src={prodImageUrl} alt="Vista previa" className="w-full h-full object-cover" />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-lg bg-[#9D2B53] text-white text-sm font-semibold hover:bg-[#842244] inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>{editingId ? 'Guardar cambios' : 'Guardar producto'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="p-4 bg-white border border-[#E8E1E0] rounded-2xl flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#F3EFEF] shrink-0">
                    <SafeImage src={prod.imageUrl} alt={prod.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C191A] truncate">{prod.name}</p>
                    <p className="text-xs text-[#6B6264] tabular-nums">
                      {prod.category} · ${prod.price.toFixed(2)} · Stock: {prod.stock}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(prod)}
                    className="px-3 py-1.5 rounded-lg border border-[#E8E1E0] text-xs font-medium hover:border-[#9D2B53]"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProduct(prod.id)}
                    aria-label={`Eliminar ${prod.name}`}
                    className="p-2 rounded-lg border border-[#E8E1E0] text-[#6B6264] hover:text-red-700 hover:border-red-200"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Orders & Google Maps Location Links */}
      {activeTab === 'pedidos' && (
        <div className="mt-8 space-y-4">
          {orders.length === 0 ? (
            <div className="p-10 bg-white border border-[#E8E1E0] rounded-2xl text-center text-sm text-[#5C5456]">
              Todavía no hay pedidos registrados.
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="p-5 bg-white border border-[#E8E1E0] rounded-2xl space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#6B6264]">
                      <span className="font-mono font-semibold text-[#9D2B53]">{ord.orderCode}</span>
                      <span aria-hidden="true">·</span>
                      <span>C.I. {ord.invoice.cedula}</span>
                      <span aria-hidden="true">·</span>
                      <span>WhatsApp: {ord.invoice.phone}</span>
                    </div>
                    <h4 className="mt-1 text-base font-semibold text-[#1C191A]">
                      {ord.invoice.fullName} — Total ${ord.total.toFixed(2)} (IVA 15%: ${ord.iva15.toFixed(2)})
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildGoogleMapsUrl(ord.deliveryLat, ord.deliveryLng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E8E1E0] text-xs font-medium text-[#1C191A] hover:border-[#9D2B53]"
                    >
                      <span>Abrir en Google Maps</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <select
                      aria-label={`Estado del pedido ${ord.orderCode}`}
                      value={ord.status}
                      onChange={(e) => onUpdateOrderStatus(ord.id, e.target.value as OrderStatus)}
                      className="px-3 py-2 rounded-lg border border-[#E8E1E0] text-xs font-medium bg-[#FAF8F7]"
                    >
                      <option value="pendiente_pago">Pendiente de pago</option>
                      <option value="pago_verificado">Pago verificado</option>
                      <option value="en_preparacion">En preparación</option>
                      <option value="en_camino">En camino</option>
                      <option value="entregado">Entregado</option>
                      <option value="cancelado">Cancelado</option>
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDriverLocation(
                          ord.id,
                          (ord.driverLat + ord.deliveryLat) / 2,
                          (ord.driverLng + ord.deliveryLng) / 2
                        )
                      }
                      className="px-3 py-2 rounded-lg bg-[#1C191A] text-white text-xs font-medium hover:bg-[#9D2B53]"
                    >
                      Avanzar GPS repartidor
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Sales Reports & Interactive SVG Chart */}
      {activeTab === 'reportes' && (
        <div className="mt-8 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-5 bg-white border border-[#E8E1E0] rounded-2xl">
              <p className="text-xs text-[#6B6264]">Pedidos válidos</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {report?.ordersCount ?? 0}
              </p>
            </div>
            <div className="p-5 bg-white border border-[#E8E1E0] rounded-2xl">
              <p className="text-xs text-[#6B6264]">Ingresos totales</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#9D2B53] tabular-nums">
                ${(report?.totalRevenue ?? 0).toFixed(2)}
              </p>
            </div>
            <div className="p-5 bg-white border border-[#E8E1E0] rounded-2xl">
              <p className="text-xs text-[#6B6264]">IVA 15% recaudado</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                ${(report?.totalIva ?? 0).toFixed(2)}
              </p>
            </div>
            <div className="p-5 bg-white border border-[#E8E1E0] rounded-2xl">
              <p className="text-xs text-[#6B6264]">Stock bajo (≤5)</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {report?.lowStockCount ?? 0}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 bg-white border border-[#E8E1E0] rounded-2xl">
              <h3 className="text-sm font-semibold text-[#1C191A]">Ventas diarias ($)</h3>
              {!report || report.dailySales.length === 0 ? (
                <p className="mt-6 text-xs text-[#6B6264]">Registra pedidos para visualizar la gráfica diaria.</p>
              ) : (
                <div className="mt-6 flex items-end gap-4 h-44 pt-4">
                  {report.dailySales.map((d) => {
                    const pct = Math.max(12, Math.round((d.total / maxDailySale) * 100));
                    return (
                      <div key={d.date} className="flex-1 h-full flex flex-col items-center gap-2">
                        <span className="font-mono text-xs tabular-nums shrink-0">${d.total.toFixed(2)}</span>
                        <div className="flex-1 w-full max-w-[48px] flex items-end justify-center bg-[#FAF8F7] rounded-t-lg overflow-hidden">
                          <div
                            className="w-full bg-[#9D2B53] rounded-t-lg transition-all"
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px] text-[#6B6264] shrink-0">{d.date.slice(5)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-6 bg-white border border-[#E8E1E0] rounded-2xl flex flex-col">
              <h3 className="text-sm font-semibold text-[#1C191A]">Responder Chat de Soporte 24/7</h3>
              <div className="mt-3 flex-1 max-h-44 overflow-y-auto space-y-2">
                {supportMessages.map((m) => (
                  <div key={m.id} className="p-2.5 rounded-lg bg-[#FAF8F7] text-xs">
                    <span className="font-semibold text-[#9D2B53]">{m.senderName}: </span>
                    <span>{m.text}</span>
                  </div>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!supportReply.trim()) return;
                  await onReplySupport(supportReply.trim());
                  setSupportReply('');
                }}
                className="mt-3 flex gap-2"
              >
                <input
                  type="text"
                  value={supportReply}
                  onChange={(e) => setSupportReply(e.target.value)}
                  placeholder="Responder al cliente..."
                  className="flex-1 px-3 py-2 text-xs border border-[#E8E1E0] rounded-lg"
                />
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#1C191A] text-white text-xs font-medium">
                  Enviar
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Max 2 Coordinators + Customers */}
      {activeTab === 'equipo' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="p-6 bg-white border border-[#E8E1E0] rounded-2xl space-y-4">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#1C191A]">
                Correos Coordinadores ({coordinators.length} / 2)
              </h3>
              <p className="mt-1 text-xs text-[#5C5456]">
                Solo se permiten máximo dos correos autorizados para editar productos, stock y pedidos.
              </p>
            </div>

            <div className="space-y-2">
              {coordinators.map((email, idx) => (
                <div
                  key={email}
                  className="p-3 rounded-xl bg-[#FAF8F7] border border-[#E8E1E0] flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs text-[#6B6264]">Coordinador 0{idx + 1}</p>
                    <p className="text-sm font-medium text-[#1C191A]">{email}</p>
                  </div>
                  {email !== 'stephanyortizcantos68@gmail.com' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const updated = await onRemoveCoordinator(email);
                        setCoordinators(updated);
                      }}
                      className="text-xs text-red-700 hover:underline"
                    >
                      Quitar
                    </button>
                  )}
                </div>
              ))}
            </div>

            {coordinators.length < 2 ? (
              <form onSubmit={handleAddCoord} className="flex gap-2">
                <input
                  type="email"
                  required
                  value={newCoordEmail}
                  onChange={(e) => setNewCoordEmail(e.target.value)}
                  placeholder="segundo.coordinador@gmail.com"
                  className="flex-1 px-3 py-2.5 text-sm border border-[#E8E1E0] rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg bg-[#9D2B53] text-white text-xs font-semibold hover:bg-[#842244]"
                >
                  Agregar (2/2)
                </button>
              </form>
            ) : (
              <p className="text-xs font-medium text-[#9D2B53]">
                Cupo completo: ya están registrados los 2 correos coordinadores permitidos.
              </p>
            )}
            {coordMsg && <p className="text-xs text-[#5C5456]">{coordMsg}</p>}
          </div>

          <div className="p-6 bg-white border border-[#E8E1E0] rounded-2xl">
            <h3 className="font-display text-2xl font-semibold text-[#1C191A]">
              Clientes Registrados ({customers.length})
            </h3>
            <div className="mt-4 space-y-2 max-h-80 overflow-y-auto">
              {customers.length === 0 ? (
                <p className="text-xs text-[#6B6264]">Aún no hay clientes registrados con cuenta.</p>
              ) : (
                customers.map((c) => (
                  <div key={c.uid} className="p-3 rounded-xl bg-[#FAF8F7] border border-[#E8E1E0] text-xs">
                    <p className="font-semibold text-[#1C191A]">{c.fullName}</p>
                    <p className="text-[#5C5456]">
                      {c.email} · C.I. {c.cedula || 'Pendiente'} · {c.loyaltyPoints} pts
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
