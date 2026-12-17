# Step Jane Security Specification

## 1. Data Invariants
1. **PII Isolation**: Customer personal data (`cedula`, `phone`, `email`, `address`, `birthday`) resides strictly in `/users/{userId}/private/{docId}` and `/orders/{orderId}` — readable only by the owning user (`request.auth.uid == userId` / `resource.data.ownerId`) or a verified Coordinator (`isCoordinator()`).
2. **2-Coordinator Cap**: Only verified coordinator emails (`stephanyortizcantos68@gmail.com`, `smartstockpymes@gmail.com`, or the 2nd coordinator stored in `/settings/coordinators` where `emails.size() <= 2`) can edit/delete products, view all orders, or advance order fulfillment states.
3. **Order Ownership & State Locking**: A customer can only create orders with `ownerId == request.auth.uid`, `paymentMethod == 'transferencia'`, and initial `status == 'pendiente_pago'`. Once an order reaches terminal state `entregado` or `cancelado`, only a Coordinator can alter it; customers may only confirm receipt (`en_camino` -> `entregado`).
4. **Master Gate on Subcollections**: `/orders/{orderId}/messages/{messageId}` and `/orders/{orderId}/reviews/{reviewId}` require parent `/orders/{orderId}` existence and ownership (`get()` check).
5. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps in Firestore must equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/products/p1`
2. Non-coordinator customer attempting to update `/products/p1` stock or price
3. Customer attempting to add a 3rd email to `/settings/coordinators` (`emails.size() == 3`)
4. Customer creating an order with `ownerId` spoofed to another user's UID
5. Customer creating an order with `status: 'pago_verificado'` (state shortcutting)
6. Customer creating an order with `paymentMethod: 'efectivo'` (only `transferencia` allowed)
7. Shadow Update on `/orders/o1` injecting ghost field `isAdmin: true`
8. Spoofed email (`stephanyortizcantos68@gmail.com` with `email_verified: false`) attempting admin access
9. Non-owner reading `/users/otherUid/private/info` (PII leak attempt)
10. Unbounded list query on `/orders` without `ownerId == request.auth.uid` by non-coordinator
11. Poisoning document ID `/products/invalid id with spaces and 200 chars...`
12. Modifying immutable `createdAt` or `ownerId` on an existing `/orders/o1`
