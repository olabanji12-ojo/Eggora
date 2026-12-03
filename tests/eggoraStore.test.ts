import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EggoraStore,
  MemoryStorageBackend,
  StoreError,
} from '../src/store/eggoraStore';

function createTestStore(): EggoraStore {
  return new EggoraStore(new MemoryStorageBackend());
}

test('loads single authoritative product with default crate pricing and unconfigured delivery', () => {
  const store = createTestStore();
  const product = store.getProduct();
  const delivery = store.getDeliveryConfig();

  assert.equal(product.id, 'fresh-chicken-eggs');
  assert.equal(product.name, 'Fresh Chicken Eggs');
  assert.equal(product.unit, 'One crate');
  assert.equal(product.pricePerCrate, 5500);
  assert.equal(product.available, true);

  assert.equal(delivery.mode, 'UNCONFIGURED');
  assert.equal(delivery.configured, false);
  assert.equal(delivery.flatFeeNgn, null);
  assert.deepEqual(delivery.zones, []);
});

test('creates orders in dictionary storage using authoritative price and rejects invalid inputs', () => {
  const store = createTestStore();

  assert.throws(
    () =>
      store.createOrder({
        fullName: 'A',
        phone: '123',
        address: 'Short',
        crates: 0,
      }),
    (err: unknown) => err instanceof StoreError && err.code === 'VALIDATION_ERROR',
  );

  const order = store.createOrder({
    fullName: 'Chinedu Okafor',
    phone: '0803 123 4567',
    address: '14 Admiralty Road, Lekki Phase 1, Lagos',
    crates: 4,
  });

  assert.match(order.reference, /^EGG-\d{6}$/);
  assert.match(order.paymentReference, /^PAY-\d{6}$/);
  assert.equal(order.paymentStatus, 'PENDING');
  assert.equal(order.orderStatus, 'AWAITING_PAYMENT');
  assert.equal(order.unitPrice, 5500);
  assert.equal(order.subtotal, 22000);
  assert.equal(order.deliveryConfigured, false);
  assert.equal(order.deliveryFeeStatus, 'UNCONFIGURED');
  assert.equal(order.deliveryFee, null);
  assert.equal(order.totalAmount, 22000);
  assert.ok(store.getOrderByReference(order.reference));
  assert.ok(store.getOrderByReference(order.paymentReference));
});

test('protects admin actions against unauthenticated access and hashes passcodes', async () => {
  const store = createTestStore();

  assert.throws(
    () => store.getDashboardSummary(),
    (err: unknown) => err instanceof StoreError && err.code === 'UNAUTHORIZED',
  );
  assert.throws(
    () => store.updateProductConfig({ pricePerCrate: 6000 }),
    (err: unknown) => err instanceof StoreError && err.code === 'UNAUTHORIZED',
  );

  const session = await store.registerPrototypeAdmin('owner@eggora.example', 'secret123');
  assert.equal(session.email, 'owner@eggora.example');
  assert.equal(store.hasAdminAccount(), true);

  store.logoutAdmin();
  assert.equal(store.getActiveAdminSession(), null);

  await assert.rejects(
    () => store.loginAdmin('owner@eggora.example', 'wrong-pass'),
    (err: unknown) => err instanceof StoreError && err.code === 'UNAUTHORIZED',
  );

  const loggedIn = await store.loginAdmin('owner@eggora.example', 'secret123');
  assert.equal(loggedIn.email, 'owner@eggora.example');
});

test('handles idempotent payment verification, preserves historical order price, and excludes unpaid revenue', async () => {
  const store = createTestStore();
  await store.registerPrototypeAdmin('owner@eggora.example', 'secret123');

  const paidOrder = store.createOrder({
    fullName: 'Adaeze Nwosu',
    phone: '0809 555 0101',
    address: '22 Allen Avenue, Ikeja, Lagos',
    crates: 2,
  });

  const pendingOrder = store.createOrder({
    fullName: 'Tunde Bakare',
    phone: '0802 444 9988',
    address: '8 Bode Thomas Street, Surulere, Lagos',
    crates: 3,
  });

  const failedOrder = store.createOrder({
    fullName: 'Kemi Adeyemi',
    phone: '0814 222 1199',
    address: '5 Ahmadu Bello Way, Victoria Island, Lagos',
    crates: 5,
  });

  const firstVerify = store.verifySimulatedPayment(
    paidOrder.reference,
    'PAID',
    `evt:${paidOrder.paymentReference}`,
  );
  assert.equal(firstVerify.idempotent, false);
  assert.equal(firstVerify.order.paymentStatus, 'PAID');
  assert.equal(firstVerify.order.orderStatus, 'CONFIRMED');

  const replayVerify = store.verifySimulatedPayment(
    paidOrder.reference,
    'PAID',
    `evt:${paidOrder.paymentReference}`,
  );
  assert.equal(replayVerify.idempotent, true);

  const staleFailed = store.verifySimulatedPayment(paidOrder.reference, 'FAILED');
  assert.equal(staleFailed.order.paymentStatus, 'PAID');
  assert.equal(staleFailed.idempotent, true);

  const failedRes = store.verifySimulatedPayment(failedOrder.reference, 'FAILED');
  assert.equal(failedRes.order.paymentStatus, 'FAILED');
  assert.equal(failedRes.order.orderStatus, 'AWAITING_PAYMENT');

  assert.throws(
    () => store.updateOrderFulfilmentStatus(pendingOrder.reference, 'CONFIRMED'),
    (err: unknown) => err instanceof StoreError && err.code === 'INVALID_TRANSITION',
  );

  const processingOrder = store.updateOrderFulfilmentStatus(paidOrder.reference, 'PROCESSING');
  assert.equal(processingOrder.orderStatus, 'PROCESSING');

  store.updateProductConfig({ pricePerCrate: 6200 });
  store.updateDeliveryConfig({
    mode: 'ZONES',
    zones: [{ id: 'lekki-1', name: 'Lekki Phase 1', feeNgn: 2500 }],
  });

  const updatedPaid = store.getAdminOrder(paidOrder.reference);
  assert.equal(updatedPaid.unitPrice, 5500);
  assert.equal(updatedPaid.totalAmount, 11000);

  const newZoneOrder = store.createOrder({
    fullName: 'Ngozi Eze',
    phone: '0805 111 2233',
    address: '10 Kusenla Road, Lekki',
    crates: 2,
    deliveryZoneId: 'lekki-1',
  });
  assert.equal(newZoneOrder.unitPrice, 6200);
  assert.equal(newZoneOrder.subtotal, 12400);
  assert.equal(newZoneOrder.deliveryFee, 2500);
  assert.equal(newZoneOrder.totalAmount, 14900);

  const summary = store.getDashboardSummary();
  assert.equal(summary.totalOrders, 4);
  assert.equal(summary.paidOrders, 1);
  assert.equal(summary.pendingPayments, 2);
  assert.equal(summary.awaitingFulfilment, 1);
  assert.equal(summary.confirmedRevenue, 11000);

  assert.equal(store.queryOrders({ paymentStatus: 'PAID' }).length, 1);
  assert.equal(store.queryOrders({ orderStatus: 'PROCESSING' }).length, 1);
  assert.equal(store.queryOrders({ search: 'Ngozi' }).length, 1);
});
