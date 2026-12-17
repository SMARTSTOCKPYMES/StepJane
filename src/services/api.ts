import type {
  CartItem,
  ChatMessage,
  NotificationItem,
  Order,
  OrderInvoice,
  OrderStatus,
  Product,
  UserProfile,
} from '../types/stepjane';

let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }
  const res = await fetch(url, { ...options, headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((json as { error?: string }).error || `Error ${res.status}`);
  }
  return json as T;
}

export async function fetchCatalog() {
  return apiFetch<{
    products: Product[];
    coordinatorsCount: number;
  }>('/api/catalog');
}

export async function fetchCoordinatorStatus() {
  return apiFetch<{
    claimed: boolean;
    coordinatorsCount: number;
  }>('/api/auth/coordinator-status');
}

export async function claimCoordinatorAccess(payload: {
  username: string;
  password: string;
  email?: string;
}) {
  const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/coordinator-claim', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.token);
  return data;
}

export async function loginCoordinator(payload: { username: string; password: string }) {
  const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/coordinator-login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.token);
  return data;
}

export async function syncGoogleSession(payload: { uid: string; email: string; fullName: string }) {
  const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/google-session', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.token);
  return data;
}

export async function registerCustomer(payload: {
  fullName: string;
  cedula: string;
  phone: string;
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
  address: string;
  birthday: string;
  referredBy?: string;
}) {
  const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.token);
  return data;
}

export async function loginCustomer(payload: { identifier: string; password: string }) {
  const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.token);
  return data;
}

export async function fetchCoordinatorsAndUsers() {
  return apiFetch<{ emails: string[]; customers: UserProfile[] }>('/api/coordinators');
}

export async function addCoordinatorEmail(email: string) {
  return apiFetch<{ emails: string[] }>('/api/coordinators', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function removeCoordinatorEmail(email: string) {
  return apiFetch<{ emails: string[] }>(`/api/coordinators/${encodeURIComponent(email)}`, {
    method: 'DELETE',
  });
}

export async function createProductApi(payload: Partial<Product>) {
  return apiFetch<{ product: Product }>('/api/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateProductApi(id: string, payload: Partial<Product>) {
  return apiFetch<{ product: Product }>(`/api/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteProductApi(id: string) {
  return apiFetch<{ deletedId: string }>(`/api/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function uploadProductImageApi(dataUrl: string) {
  return apiFetch<{ imageUrl: string }>('/api/upload', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
}

export async function fetchOrdersApi(guestIds: string[]) {
  const query = guestIds.length > 0 ? `?guestIds=${encodeURIComponent(guestIds.join(','))}` : '';
  return apiFetch<{ orders: Order[] }>(`/api/orders${query}`);
}

export async function createOrderApi(payload: {
  items: CartItem[];
  invoice: OrderInvoice;
  shippingCost: number;
  discountPercent: number;
  deliveryLat: number;
  deliveryLng: number;
}) {
  return apiFetch<{ order: Order }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateOrderStatusApi(id: string, status: OrderStatus) {
  return apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function updateDriverLocationApi(id: string, lat: number, lng: number) {
  return apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}/driver-location`, {
    method: 'PATCH',
    body: JSON.stringify({ lat, lng }),
  });
}

export async function confirmOrderReceivedApi(id: string) {
  return apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}/confirm-received`, {
    method: 'POST',
  });
}

export async function submitOrderReviewApi(id: string, payload: { rating: number; comment: string; tipAmount: number }) {
  return apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchChatMessagesApi(channelId: string) {
  return apiFetch<{ messages: ChatMessage[] }>(`/api/chats/${encodeURIComponent(channelId)}`);
}

export async function sendChatMessageApi(
  channelId: string,
  payload: { text: string; senderName: string; senderRole?: 'customer' | 'driver' | 'coordinator' }
) {
  return apiFetch<{ message: ChatMessage; messages: ChatMessage[] }>(`/api/chats/${encodeURIComponent(channelId)}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchNotificationsApi() {
  return apiFetch<{ notifications: NotificationItem[] }>('/api/notifications');
}

export async function markNotificationsReadApi(ids: string[]) {
  return apiFetch<{ ok: boolean }>('/api/notifications/read', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}

export async function fetchSalesReportApi() {
  return apiFetch<{
    ordersCount: number;
    totalRevenue: number;
    totalIva: number;
    dailySales: { date: string; total: number; count: number }[];
    comboCounts: Record<string, number>;
    lowStockCount: number;
  }>('/api/reports/sales');
}
