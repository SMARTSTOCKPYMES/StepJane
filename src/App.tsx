import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Award, Layers, ShoppingBag, Sparkles, User } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { CatalogSection } from './components/CatalogSection';
import { ComboBuilder } from './components/ComboBuilder';
import { CoordinatorDashboard } from './components/CoordinatorDashboard';
import { Header, type ActiveSection } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { LoyaltyAndPromos } from './components/LoyaltyAndPromos';
import { OrdersDrawerPanel } from './components/OrdersDrawerPanel';
import { OrderTrackingAndHistory } from './components/OrderTrackingAndHistory';
import { SupportAndNotifications } from './components/SupportAndNotifications';
import { INITIAL_PRODUCTS } from './data/seedCatalog';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  addCoordinatorEmail,
  claimCoordinatorAccess,
  confirmOrderReceivedApi,
  createOrderApi,
  createProductApi,
  deleteProductApi,
  fetchCatalog,
  fetchChatMessagesApi,
  fetchCoordinatorsAndUsers,
  fetchCoordinatorStatus,
  fetchNotificationsApi,
  fetchOrdersApi,
  fetchSalesReportApi,
  loginCoordinator,
  loginCustomer,
  markNotificationsReadApi,
  registerCustomer,
  removeCoordinatorEmail,
  sendChatMessageApi,
  setAuthToken,
  submitOrderReviewApi,
  syncGoogleSession,
  updateDriverLocationApi,
  updateOrderStatusApi,
  updateProductApi,
  uploadProductImageApi,
} from './services/api';
import type {
  CartItem,
  ChatMessage,
  ComboCartItem,
  NotificationItem,
  Order,
  OrderInvoice,
  OrderStatus,
  Product,
  UserProfile,
} from './types/stepjane';

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('inicio');
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [guestOrderIds, setGuestOrderIds] = useState<string[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [activePromoCode, setActivePromoCode] = useState<string | null>(null);
  const [activePromoDiscount, setActivePromoDiscount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [supportMessages, setSupportMessages] = useState<ChatMessage[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 3200);
  };

  // Maps quota banner listener
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Load initial catalog, support chat, and notifications
  useEffect(() => {
    void fetchCatalog()
      .then((res) => setProducts(res.products))
      .catch(() => {});
    void fetchChatMessagesApi('support-general')
      .then((res) => setSupportMessages(res.messages))
      .catch(() => {});
    void fetchNotificationsApi()
      .then((res) => setNotifications(res.notifications))
      .catch(() => {});
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && fbUser.email) {
        try {
          const synced = await syncGoogleSession({
            uid: fbUser.uid,
            email: fbUser.email,
            fullName: fbUser.displayName || 'Cliente Step Jane',
          });
          setCurrentUser(synced.user);

          // Persist non-PII loyalty profile in Firestore when signed in via Google
          if (fbUser.emailVerified) {
            try {
              await setDoc(
                doc(db, 'users', fbUser.uid, 'public', 'card'),
                {
                  uid: fbUser.uid,
                  displayName: synced.user.fullName,
                  loyaltyPoints: synced.user.loyaltyPoints,
                  referralCode: synced.user.referralCode,
                  cardNumber: synced.user.cardNumber,
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              );
            } catch (err) {
              handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}/public/card`);
            }
          }
        } catch {
          // Fallback silently if offline
        }
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Refresh orders & notifications when user or guestOrderIds change
  useEffect(() => {
    if (!authReady) return;
    void fetchOrdersApi(guestOrderIds)
      .then((res) => {
        setOrders(res.orders);
        if (!selectedOrderId && res.orders.length > 0) {
          setSelectedOrderId(res.orders[0].id);
        }
      })
      .catch(() => {});
    void fetchNotificationsApi()
      .then((res) => setNotifications(res.notifications))
      .catch(() => {});
  }, [authReady, currentUser?.uid, guestOrderIds.length]);

  const navigateToSection = (section: ActiveSection) => {
    setActiveSection(section);
    const idMap: Record<ActiveSection, string> = {
      inicio: 'top',
      catalogo: 'catalogo-section',
      combos: 'combos-section',
      pedidos: 'pedidos-section',
      club: 'club-section',
      coordinador: 'coordinador-section',
    };
    const targetId = idMap[section];
    if (targetId === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAddSingleProduct = (product: Product) => {
    setCartItems((prev) => {
      const existing = prev.find(
        (i) => i.kind === 'product' && i.productId === product.id
      );
      if (existing && existing.kind === 'product') {
        return prev.map((i) =>
          i.kind === 'product' && i.cartItemId === existing.cartItemId ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [
        ...prev,
        {
          kind: 'product',
          cartItemId: `prod-${product.id}-${Date.now()}`,
          productId: product.id,
          name: product.name,
          unitPrice: product.price,
          qty: 1,
          imageUrl: product.imageUrl,
        },
      ];
    });
    showToast(`${product.name} agregado a Pedidos.`);
  };

  const handleCompleteCombo = (comboItem: ComboCartItem) => {
    setCartItems((prev) => [...prev, comboItem]);
    setIsCartOpen(true);
    showToast(`${comboItem.comboName} agregado a Pedidos.`);
  };

  const handleUpdateCartQty = (cartItemId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.cartItemId === cartItemId && item.kind === 'product') {
            return { ...item, qty: item.qty + delta };
          }
          return item;
        })
        .filter((item) => (item.kind === 'product' ? item.qty > 0 : true))
    );
  };

  const handleSubmitOrder = async (payload: {
    items: CartItem[];
    invoice: OrderInvoice;
    shippingCost: number;
    discountPercent: number;
    deliveryLat: number;
    deliveryLng: number;
  }): Promise<Order> => {
    const res = await createOrderApi(payload);
    const created = res.order;
    setGuestOrderIds((prev) => [created.id, ...prev]);
    setOrders((prev) => [created, ...prev]);
    setSelectedOrderId(created.id);
    setCartItems([]);

    // Sync order to Firestore if Google-authenticated and verified
    if (auth.currentUser?.emailVerified) {
      try {
        await setDoc(doc(db, 'orders', created.id), {
          id: created.id,
          orderCode: created.orderCode,
          ownerId: auth.currentUser.uid,
          customerName: created.invoice.fullName,
          customerCedula: created.invoice.cedula,
          customerPhone: created.invoice.phone,
          customerEmail: created.invoice.email || auth.currentUser.email || '',
          paymentMethod: 'transferencia',
          status: 'pendiente_pago',
          subtotal: created.subtotal,
          shippingCost: created.shippingCost,
          iva15: created.iva15,
          total: created.total,
          deliveryLat: created.deliveryLat,
          deliveryLng: created.deliveryLng,
          driverLat: created.driverLat,
          driverLng: created.driverLng,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${created.id}`);
      }
    }

    const cat = await fetchCatalog();
    setProducts(cat.products);
    const notifs = await fetchNotificationsApi();
    setNotifications(notifs.notifications);
    return created;
  };

  const handleGoogleLogin = async () => {
    const result = await signInWithPopup(auth, googleProvider);
    const fbUser = result.user;
    if (fbUser.email) {
      const synced = await syncGoogleSession({
        uid: fbUser.uid,
        email: fbUser.email,
        fullName: fbUser.displayName || 'Cliente Step Jane',
      });
      setCurrentUser(synced.user);
      showToast(`Bienvenida, ${synced.user.fullName}`);
    }
  };

  const handleLogout = async () => {
    setAuthToken(null);
    setCurrentUser(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
    showToast('Sesión cerrada.');
  };

  const totalCartItems = cartItems.reduce(
    (sum, item) => sum + (item.kind === 'combo' ? 1 : item.qty),
    0
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F7] text-[#1C191A] pb-16 lg:pb-0">
      {/* Tier 2 Google Maps Quota Banner (Case A Demo Key) */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Header
        activeSection={activeSection}
        onNavigate={navigateToSection}
        cartCount={totalCartItems}
        onOpenCart={() => setIsCartOpen(true)}
        currentUser={currentUser}
        onOpenAuth={() => setIsAuthOpen(true)}
      />

      {toastMsg && (
        <div
          role="status"
          className="fixed top-[72px] left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#1C191A] text-white text-xs font-medium shadow-md max-w-[90vw] text-center"
        >
          {toastMsg}
        </div>
      )}

      <main className="flex-1">
        <HeroSection
          onSeeMore={() => navigateToSection('catalogo')}
          onBuildCombo={() => navigateToSection('combos')}
        />

        <CatalogSection products={products} onAddProduct={handleAddSingleProduct} />

        <ComboBuilder products={products} onCompleteCombo={handleCompleteCombo} />

        <OrderTrackingAndHistory
          orders={orders}
          selectedOrderId={selectedOrderId}
          onSelectOrder={(id) => setSelectedOrderId(id)}
          onConfirmReceived={async (orderId) => {
            const res = await confirmOrderReceivedApi(orderId);
            setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
            showToast('¡Pedido marcado como recibido!');
          }}
          onSubmitReview={async (orderId, payload) => {
            const res = await submitOrderReviewApi(orderId, payload);
            setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
            showToast('¡Gracias por tu calificación!');
          }}
          onReorder={(ord) => {
            setCartItems((prev) => [
              ...prev,
              ...ord.items.map((item, idx) => ({
                ...item,
                cartItemId: `reord-${Date.now()}-${idx}`,
              })),
            ]);
            setIsCartOpen(true);
            showToast(`Pedido ${ord.orderCode} cargado para reordenar.`);
          }}
          fetchChat={async (channelId) => (await fetchChatMessagesApi(channelId)).messages}
          sendChat={async (channelId, text) =>
            (
              await sendChatMessageApi(channelId, {
                text,
                senderName: currentUser?.fullName || 'Cliente',
              })
            ).messages
          }
          currentUser={currentUser}
        />

        <LoyaltyAndPromos
          currentUser={currentUser}
          activePromoCode={activePromoCode}
          onActivatePromo={(code, pct) => {
            setActivePromoCode(code);
            setActivePromoDiscount(pct);
            showToast(`Promoción ${code} (${pct}% DTO) aplicada a tu próximo pedido.`);
          }}
          onOpenAuth={() => setIsAuthOpen(true)}
        />

        {currentUser?.role === 'coordinator' && (
          <CoordinatorDashboard
            products={products}
            orders={orders}
            onCreateProduct={async (payload) => {
              const res = await createProductApi(payload);
              setProducts((prev) => [res.product, ...prev]);
              showToast('Producto agregado al catálogo.');
            }}
            onUpdateProduct={async (id, payload) => {
              const res = await updateProductApi(id, payload);
              setProducts((prev) => prev.map((p) => (p.id === id ? res.product : p)));
              showToast('Producto actualizado.');
            }}
            onDeleteProduct={async (id) => {
              await deleteProductApi(id);
              setProducts((prev) => prev.filter((p) => p.id !== id));
              showToast('Producto eliminado.');
            }}
            onUploadImage={async (dataUrl) => (await uploadProductImageApi(dataUrl)).imageUrl}
            onUpdateOrderStatus={async (orderId, status: OrderStatus) => {
              const res = await updateOrderStatusApi(orderId, status);
              setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
              showToast('Estado de pedido actualizado.');
            }}
            onUpdateDriverLocation={async (orderId, lat, lng) => {
              const res = await updateDriverLocationApi(orderId, lat, lng);
              setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
              showToast('Ubicación del repartidor actualizada.');
            }}
            fetchCoordinators={fetchCoordinatorsAndUsers}
            onAddCoordinator={async (email) => (await addCoordinatorEmail(email)).emails}
            onRemoveCoordinator={async (email) => (await removeCoordinatorEmail(email)).emails}
            fetchSalesReport={fetchSalesReportApi}
            supportMessages={supportMessages}
            onReplySupport={async (text) => {
              const res = await sendChatMessageApi('support-general', {
                text,
                senderName: 'Coordinación Step Jane',
                senderRole: 'coordinator',
              });
              setSupportMessages(res.messages);
            }}
          />
        )}
      </main>

      <footer className="border-t border-[#E8E1E0] bg-white py-8 px-4 sm:px-6 mt-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B6264]">
          <p className="font-display text-lg font-semibold text-[#1C191A]">Step Jane</p>
          <p>Envíos nacionales 24–78h · Pagos por transferencia bancaria · IVA 15% incluido en factura</p>
          <button
            type="button"
            onClick={() => setIsAuthOpen(true)}
            className="text-[#9D2B53] font-medium hover:underline"
          >
            Acceso Clientes & Coordinadores
          </button>
        </div>
      </footer>

      {/* Mobile iPhone Bottom Tab Bar (56px, <= 15% mobile sticky cap) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E8E1E0] pb-safe"
        aria-label="Menú inferior móvil"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {[
            { id: 'catalogo' as const, label: 'Catálogo', icon: Sparkles },
            { id: 'combos' as const, label: 'Combos', icon: Layers },
            { id: 'pedidos' as const, label: 'Envíos', icon: ShoppingBag },
            { id: 'club' as const, label: 'Club', icon: Award },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateToSection(tab.id)}
                className={`flex flex-col items-center justify-center h-full ${
                  active ? 'text-[#9D2B53]' : 'text-[#5C5456]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-medium mt-0.5">{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setIsAuthOpen(true)}
            className="flex flex-col items-center justify-center h-full text-[#5C5456]"
          >
            <User className="w-4 h-4" />
            <span className="text-[10px] font-medium mt-0.5">Cuenta</span>
          </button>
        </div>
      </nav>

      <OrdersDrawerPanel
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        onRemoveItem={(id) => setCartItems((prev) => prev.filter((i) => i.cartItemId !== id))}
        onUpdateQty={handleUpdateCartQty}
        onClearCart={() => setCartItems([])}
        currentUser={currentUser}
        activePromoDiscount={activePromoDiscount}
        onSubmitOrder={handleSubmitOrder}
        onOrderCreatedNavigateTracking={(orderId) => {
          setSelectedOrderId(orderId);
          setIsCartOpen(false);
          navigateToSection('pedidos');
        }}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        currentUser={currentUser}
        onLogout={handleLogout}
        onCustomerLogin={async (identifier, password) => {
          const res = await loginCustomer({ identifier, password });
          setCurrentUser(res.user);
          showToast(`Bienvenida, ${res.user.fullName}`);
        }}
        onCustomerRegister={async (payload) => {
          const res = await registerCustomer(payload);
          setCurrentUser(res.user);
          showToast(`Cuenta creada y Carnet Digital activado para ${res.user.fullName}`);
        }}
        onGoogleLogin={handleGoogleLogin}
        onCoordinatorStatus={fetchCoordinatorStatus}
        onCoordinatorClaim={async (username, password) => {
          const res = await claimCoordinatorAccess({ username, password });
          setCurrentUser(res.user);
          setTimeout(() => navigateToSection('coordinador'), 150);
          showToast('Acceso de coordinador configurado correctamente.');
        }}
        onCoordinatorLogin={async (username, password) => {
          const res = await loginCoordinator({ username, password });
          setCurrentUser(res.user);
          setTimeout(() => navigateToSection('coordinador'), 150);
          showToast('Bienvenida al panel de coordinación Step Jane.');
        }}
      />

      <SupportAndNotifications
        notifications={notifications}
        onMarkAllRead={(ids) => {
          setNotifications((prev) => prev.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)));
          void markNotificationsReadApi(ids);
        }}
        supportMessages={supportMessages}
        onSendSupportMessage={async (text) => {
          const res = await sendChatMessageApi('support-general', {
            text,
            senderName: currentUser?.fullName || 'Visitante',
          });
          setSupportMessages(res.messages);
        }}
      />
    </div>
  );
}
