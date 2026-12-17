import type { ComboDefinition, Order } from '../types/stepjane';

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Validates a 10-digit Ecuadorian National ID (Cédula de Identidad).
 * Checks province code (01-24 or 30), third digit (< 6), and modulo-10 checksum.
 */
export function validateEcuadorianCedula(rawCedula: string): { valid: boolean; message?: string } {
  const cedula = rawCedula.trim();
  if (!/^\d{10}$/.test(cedula)) {
    return { valid: false, message: 'La cédula debe tener exactamente 10 dígitos numéricos.' };
  }

  const province = Number.parseInt(cedula.slice(0, 2), 10);
  if (!((province >= 1 && province <= 24) || province === 30)) {
    return { valid: false, message: 'Código de provincia inválido en los dos primeros dígitos.' };
  }

  const thirdDigit = Number.parseInt(cedula[2], 10);
  if (thirdDigit >= 6) {
    return { valid: false, message: 'El tercer dígito de la cédula personal debe ser menor a 6.' };
  }

  const coefficients = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let prod = Number.parseInt(cedula[i], 10) * coefficients[i];
    if (prod >= 10) prod -= 9;
    sum += prod;
  }

  const nextTen = Math.ceil(sum / 10) * 10;
  const expectedVerifier = (nextTen - sum) % 10;
  const actualVerifier = Number.parseInt(cedula[9], 10);

  if (expectedVerifier !== actualVerifier) {
    return { valid: false, message: 'Dígito verificador de cédula ecuatoriana incorrecto.' };
  }

  return { valid: true };
}

export interface OrderCalculationInput {
  itemsSubtotal: number;
  shippingCost: number;
  discountPercent?: number;
  tipAmount?: number;
}

export interface OrderCalculationResult {
  subtotal: number;
  discountAmount: number;
  taxableBase: number;
  iva15: number;
  shippingCost: number;
  tipAmount: number;
  total: number;
}

/**
 * Calculates subtotal, loyalty/promo discount, 15% IVA, shipping, tip, and final total.
 */
export function calculateOrderTotals(input: OrderCalculationInput): OrderCalculationResult {
  const subtotal = round2(Math.max(0, input.itemsSubtotal));
  const discountRate = Math.min(50, Math.max(0, input.discountPercent ?? 0)) / 100;
  const discountAmount = round2(subtotal * discountRate);
  const taxableBase = round2(Math.max(0, subtotal - discountAmount));
  const iva15 = round2(taxableBase * 0.15);
  const shippingCost = round2(Math.max(0, input.shippingCost));
  const tipAmount = round2(Math.max(0, input.tipAmount ?? 0));
  const total = round2(taxableBase + iva15 + shippingCost + tipAmount);

  return {
    subtotal,
    discountAmount,
    taxableBase,
    iva15,
    shippingCost,
    tipAmount,
    total,
  };
}

export function validateComboSelection(
  combo: ComboDefinition,
  selectedQuantities: Record<string, number>
): { valid: boolean; totalSelected: number; message?: string } {
  const totalSelected = Object.values(selectedQuantities).reduce((acc, qty) => acc + Math.max(0, qty), 0);
  if (totalSelected < combo.requiredCount) {
    return {
      valid: false,
      totalSelected,
      message: `Elige ${combo.requiredCount - totalSelected} producto(s) más para completar tu ${combo.name}.`,
    };
  }
  if (totalSelected > combo.requiredCount) {
    return {
      valid: false,
      totalSelected,
      message: `El ${combo.name} permite exactamente ${combo.requiredCount} productos.`,
    };
  }
  return { valid: true, totalSelected };
}

export function canAddCoordinator(currentEmails: string[], candidateEmail: string): { allowed: boolean; reason?: string } {
  const normalized = candidateEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { allowed: false, reason: 'Ingresa un correo electrónico válido.' };
  }
  if (currentEmails.some((e) => e.toLowerCase() === normalized)) {
    return { allowed: false, reason: 'Este correo ya está registrado como coordinador.' };
  }
  if (currentEmails.length >= 2) {
    return { allowed: false, reason: 'Límite alcanzado: solo se permiten máximo 2 correos coordinadores.' };
  }
  return { allowed: true };
}

export function calculateLoyaltyTier(points: number): {
  tierName: string;
  discountPercent: number;
  nextTierPoints: number | null;
} {
  if (points >= 300) {
    return { tierName: 'Diamante Step Jane', discountPercent: 10, nextTierPoints: null };
  }
  if (points >= 120) {
    return { tierName: 'Rosa VIP', discountPercent: 5, nextTierPoints: 300 };
  }
  return { tierName: 'Brillo Inicial', discountPercent: 0, nextTierPoints: 120 };
}

export function isBirthdayDiscountActive(birthday: string, referenceDate: Date = new Date()): boolean {
  if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return false;
  const [, monthStr] = birthday.split('-');
  const birthMonth = Number.parseInt(monthStr, 10);
  const currentMonth = referenceDate.getMonth() + 1;
  return birthMonth === currentMonth;
}

export function generateOrderCode(randomFn: () => number = Math.random): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + randomFn() * 9000);
  return `SJ-${year}-${suffix}`;
}

export function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function buildWhatsAppOrderMessage(order: Order): string {
  const mapsUrl = buildGoogleMapsUrl(order.deliveryLat, order.deliveryLng);
  return [
    `Hola Step Jane, confirmo mi pedido *${order.orderCode}*`,
    `Cliente: ${order.invoice.fullName} (C.I. ${order.invoice.cedula})`,
    `Total con IVA 15% y envío: $${order.total.toFixed(2)}`,
    `Forma de pago: Transferencia bancaria`,
    `Ubicación real: ${mapsUrl}`,
    `Entrega estimada: ${order.estimatedWindow}`,
  ].join('\n');
}
