import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from '../components/Icons';
import { formatCrateCount, formatOrderDate, formatPrice } from '../data/product';
import { eggoraStore } from '../store/eggoraStore';
import { useEggoraPublicState } from '../store/useEggoraStore';
import type {
  DeliveryMode,
  DeliveryZone,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
} from '../types';

const ALL_ORDER_STATUSES: ReadonlyArray<OrderStatus> = [
  'AWAITING_PAYMENT',
  'CONFIRMED',
  'PROCESSING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];

const ALL_PAYMENT_STATUSES: ReadonlyArray<PaymentStatus> = [
  'PENDING',
  'PAID',
  'FAILED',
  'REFUNDED',
];

export function AdminPage() {
  const { product, deliveryConfig, adminSession, hasAdminAccount } = useEggoraPublicState();

  const envAdminEmail = (import.meta.env.VITE_ADMIN_EMAIL as string | undefined) ?? '';
  const envAdminPasscode = (import.meta.env.VITE_ADMIN_PASSCODE as string | undefined) ?? '';
  const isEnvConfigured = Boolean(envAdminEmail.trim() && envAdminPasscode);

  const [authEmail, setAuthEmail] = useState(envAdminEmail);
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | 'ALL'>('ALL');
  const [orderFilter, setOrderFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [selectedOrderRef, setSelectedOrderRef] = useState<string | null>(null);
  const [pendingStatusDraft, setPendingStatusDraft] = useState<OrderStatus>('AWAITING_PAYMENT');
  const [statusFeedback, setStatusFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const [showSettings, setShowSettings] = useState(false);
  const [priceDraft, setPriceDraft] = useState(String(product.pricePerCrate));
  const [availableDraft, setAvailableDraft] = useState(product.available);
  const [deliveryModeDraft, setDeliveryModeDraft] = useState<DeliveryMode>(deliveryConfig.mode);
  const [flatFeeDraft, setFlatFeeDraft] = useState(
    deliveryConfig.flatFeeNgn !== null ? String(deliveryConfig.flatFeeNgn) : '',
  );
  const [zonesDraft, setZonesDraft] = useState<DeliveryZone[]>(deliveryConfig.zones);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    setPriceDraft(String(product.pricePerCrate));
    setAvailableDraft(product.available);
  }, [product.pricePerCrate, product.available]);

  useEffect(() => {
    setDeliveryModeDraft(deliveryConfig.mode);
    setFlatFeeDraft(deliveryConfig.flatFeeNgn !== null ? String(deliveryConfig.flatFeeNgn) : '');
    setZonesDraft(deliveryConfig.zones);
  }, [deliveryConfig]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (!hasAdminAccount && !isEnvConfigured) {
        await eggoraStore.registerPrototypeAdmin(authEmail, authPassword);
      } else {
        await eggoraStore.loginAdmin(authEmail, authPassword, {
          email: envAdminEmail,
          passcode: envAdminPasscode,
        });
      }
      setAuthPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthLoading(false);
    }
  };

  if (!adminSession) {
    const isInitialSetup = !hasAdminAccount && !isEnvConfigured;

    return (
      <div className="admin-auth-shell">
        <div className="admin-auth-card">
          <div className="admin-auth-brand">
            <span className="brand-icon" aria-hidden="true">
              <svg viewBox="0 0 36 40" fill="none" width="28" height="32">
                <path
                  d="M18 3C10.8 3 4.5 14.2 4.5 23.6C4.5 31.3 10.5 37 18 37C25.5 37 31.5 31.3 31.5 23.6C31.5 14.2 25.2 3 18 3Z"
                  fill="#A6CE39"
                />
                <path
                  d="M13.5 12.2C11.3 15.8 10.2 19.8 10.2 23.4"
                  stroke="#FFFFFF"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <div>
              <span className="admin-pill">Owner Dashboard</span>
              <h1>{isInitialSetup ? 'Set up prototype admin' : 'Eggora Admin Sign In'}</h1>
            </div>
          </div>

          <p className="admin-auth-desc">
            {isInitialSetup
              ? 'No hardcoded admin password is shipped. Create a local owner login saved hashed inside browser temporary storage.'
              : 'Sign in with your Eggora owner credentials to manage orders, pricing, and delivery rules.'}
          </p>

          {authError && (
            <div className="form-error-banner" role="alert">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} noValidate className="checkout-form">
            <div className="form-field">
              <label htmlFor="admin-email">Admin email</label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                placeholder="owner@eggora.example"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="admin-passcode">
                {isInitialSetup ? 'Create passcode (min 6 chars)' : 'Passcode'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                autoComplete={isInitialSetup ? 'new-password' : 'current-password'}
                placeholder="Enter passcode"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full btn-lg"
              disabled={authLoading}
            >
              <Lock size={17} />
              <span>
                {authLoading
                  ? 'Signing in...'
                  : isInitialSetup
                    ? 'Create Local Admin & Enter'
                    : 'Sign In to Dashboard'}
              </span>
            </button>
          </form>

          <div className="admin-auth-footer">
            <a href="/" className="back-link-btn">
              Return to Eggora storefront
            </a>
          </div>
        </div>
      </div>
    );
  }

  const summary = eggoraStore.getDashboardSummary();
  const filteredOrders = eggoraStore.queryOrders({
    search: searchQuery,
    paymentStatus: paymentFilter,
    orderStatus: orderFilter,
  });

  const selectedOrder: OrderRecord | null = selectedOrderRef
    ? filteredOrders.find((o) => o.reference === selectedOrderRef) ??
      eggoraStore.getOrderByReference(selectedOrderRef)
    : null;

  const openOrderDetail = (order: OrderRecord) => {
    setSelectedOrderRef(order.reference);
    setPendingStatusDraft(order.orderStatus);
    setStatusFeedback(null);
  };

  const handleSaveOrderStatus = () => {
    if (!selectedOrder) return;
    setStatusFeedback(null);
    try {
      eggoraStore.updateOrderFulfilmentStatus(selectedOrder.reference, pendingStatusDraft);
      setStatusFeedback({
        type: 'ok',
        text: `Updated order status to ${pendingStatusDraft}.`,
      });
    } catch (err) {
      setStatusFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update order status.',
      });
    }
  };

  const handleSaveProductSettings = (e: FormEvent) => {
    e.preventDefault();
    setSettingsFeedback(null);
    try {
      eggoraStore.updateProductConfig({
        pricePerCrate: Number(priceDraft),
        available: availableDraft,
      });
      setSettingsFeedback({
        type: 'ok',
        text: 'Saved Fresh Chicken Eggs pricing & availability in temporary storage.',
      });
    } catch (err) {
      setSettingsFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save product settings.',
      });
    }
  };

  const handleSaveDeliverySettings = (e: FormEvent) => {
    e.preventDefault();
    setSettingsFeedback(null);
    try {
      eggoraStore.updateDeliveryConfig({
        mode: deliveryModeDraft,
        flatFeeNgn: deliveryModeDraft === 'FLAT' ? Number(flatFeeDraft) : null,
        zones: deliveryModeDraft === 'ZONES' ? zonesDraft : [],
      });
      setSettingsFeedback({
        type: 'ok',
        text: 'Saved delivery configuration. Checkout now uses these rules.',
      });
    } catch (err) {
      setSettingsFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save delivery configuration.',
      });
    }
  };

  const handleAddZoneRow = () => {
    setZonesDraft((prev) => [
      ...prev,
      { id: `zone-${Date.now().toString().slice(-4)}`, name: '', feeNgn: 0 },
    ]);
  };

  const handleRemoveZoneRow = (idx: number) => {
    setZonesDraft((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="admin-shell">
      <header className="site-header admin-header">
        <div className="container header-inner">
          <div className="admin-brand-group">
            <span className="brand-mark">
              <span className="brand-icon" aria-hidden="true">
                <svg viewBox="0 0 36 40" fill="none" width="26" height="30">
                  <path
                    d="M18 3C10.8 3 4.5 14.2 4.5 23.6C4.5 31.3 10.5 37 18 37C25.5 37 31.5 31.3 31.5 23.6C31.5 14.2 25.2 3 18 3Z"
                    fill="#A6CE39"
                  />
                  <path
                    d="M13.5 12.2C11.3 15.8 10.2 19.8 10.2 23.4"
                    stroke="#FFFFFF"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span className="brand-word">Eggora</span>
            </span>
            <span className="admin-pill">
              <ShieldCheck size={14} />
              <span>Admin Prototype</span>
            </span>
          </div>

          <div className="admin-header-actions">
            <span className="admin-user-email">{adminSession.email}</span>
            <a href="/" className="btn btn-secondary btn-sm">
              Storefront
            </a>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => eggoraStore.logoutAdmin()}
            >
              <LogOut size={15} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="admin-main container">
        <div className="admin-top-row">
          <div>
            <h1>Orders &amp; Store Overview</h1>
            <p className="admin-subcopy">
              Live snapshot from Eggora temporary browser storage. Confirmed revenue includes PAID
              orders only.
            </p>
          </div>
          <div className="admin-top-buttons">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowSettings((prev) => !prev)}
            >
              <SlidersHorizontal size={16} />
              <span>{showSettings ? 'Hide Store Settings' : 'Price & Delivery Config'}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => eggoraStore.refresh()}
              aria-label="Refresh orders from storage"
            >
              <RefreshCw size={15} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <section className="kpi-grid" aria-label="Order summary metrics">
          <div className="kpi-card">
            <span className="kpi-label">Total orders</span>
            <strong className="kpi-value">{summary.totalOrders}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Paid orders</span>
            <strong className="kpi-value">{summary.paidOrders}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Pending payments</span>
            <strong className="kpi-value">{summary.pendingPayments}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Awaiting fulfilment</span>
            <strong className="kpi-value">{summary.awaitingFulfilment}</strong>
          </div>
          <div className="kpi-card kpi-card-highlight">
            <span className="kpi-label">Confirmed revenue</span>
            <strong className="kpi-value">{formatPrice(summary.confirmedRevenue)}</strong>
            <span className="kpi-foot">Excludes PENDING &amp; FAILED</span>
          </div>
        </section>

        {showSettings && (
          <section className="admin-settings-grid" aria-label="Store configuration">
            <form className="admin-panel-card" onSubmit={handleSaveProductSettings}>
              <h2>Product Price &amp; Availability</h2>
              <p className="admin-panel-desc">
                Authoritative crate price used across the storefront and order calculation.
              </p>

              <div className="form-field">
                <label htmlFor="admin-crate-price">Price per crate (NGN)</label>
                <input
                  id="admin-crate-price"
                  type="number"
                  min={1}
                  step={1}
                  value={priceDraft}
                  onChange={(e) => setPriceDraft(e.target.value)}
                />
              </div>

              <label className="admin-checkbox-row">
                <input
                  type="checkbox"
                  checked={availableDraft}
                  onChange={(e) => setAvailableDraft(e.target.checked)}
                />
                <span>Available for customer orders</span>
              </label>

              <button type="submit" className="btn btn-primary btn-sm">
                Save Product Settings
              </button>
            </form>

            <form className="admin-panel-card" onSubmit={handleSaveDeliverySettings}>
              <h2>Delivery Fee Configuration</h2>
              <p className="admin-panel-desc">
                Keep as Unconfigured until delivery policies are ready, or configure a flat rate /
                delivery zones.
              </p>

              <div className="form-field">
                <label htmlFor="admin-delivery-mode">Delivery rule mode</label>
                <select
                  id="admin-delivery-mode"
                  value={deliveryModeDraft}
                  onChange={(e) => setDeliveryModeDraft(e.target.value as DeliveryMode)}
                >
                  <option value="UNCONFIGURED">Unconfigured (No invented delivery fee)</option>
                  <option value="FLAT">Flat delivery fee</option>
                  <option value="ZONES">Delivery zones by area</option>
                </select>
              </div>

              {deliveryModeDraft === 'FLAT' && (
                <div className="form-field">
                  <label htmlFor="admin-flat-fee">Flat delivery fee (NGN)</label>
                  <input
                    id="admin-flat-fee"
                    type="number"
                    min={0}
                    step={1}
                    placeholder="e.g. 2000"
                    value={flatFeeDraft}
                    onChange={(e) => setFlatFeeDraft(e.target.value)}
                  />
                </div>
              )}

              {deliveryModeDraft === 'ZONES' && (
                <div className="zones-editor">
                  <div className="zones-editor-head">
                    <span>Configured delivery zones</span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleAddZoneRow}
                    >
                      <Plus size={14} />
                      <span>Add zone</span>
                    </button>
                  </div>
                  {zonesDraft.length === 0 ? (
                    <p className="admin-panel-desc">No zones added yet.</p>
                  ) : (
                    <div className="zones-list">
                      {zonesDraft.map((zone, idx) => (
                        <div className="zone-edit-row" key={`${zone.id}-${idx}`}>
                          <input
                            type="text"
                            placeholder="Area name (e.g. Lekki Phase 1)"
                            value={zone.name}
                            onChange={(e) =>
                              setZonesDraft((prev) =>
                                prev.map((z, i) => (i === idx ? { ...z, name: e.target.value } : z)),
                              )
                            }
                          />
                          <input
                            type="number"
                            min={0}
                            step={1}
                            placeholder="Fee"
                            value={zone.feeNgn}
                            onChange={(e) =>
                              setZonesDraft((prev) =>
                                prev.map((z, i) =>
                                  i === idx ? { ...z, feeNgn: Number(e.target.value) } : z,
                                ),
                              )
                            }
                          />
                          <button
                            type="button"
                            className="remove-item-btn"
                            onClick={() => handleRemoveZoneRow(idx)}
                            aria-label="Remove zone"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-sm">
                Save Delivery Settings
              </button>
            </form>

            {settingsFeedback && (
              <div
                className={
                  settingsFeedback.type === 'ok'
                    ? 'added-confirmation settings-banner'
                    : 'form-error-banner settings-banner'
                }
                role="status"
              >
                {settingsFeedback.text}
              </div>
            )}
          </section>
        )}

        <section className="admin-orders-panel" aria-label="Orders management">
          <div className="orders-toolbar">
            <div className="search-input-wrap">
              <Search size={17} />
              <input
                type="search"
                aria-label="Search orders"
                placeholder="Search by order ref, customer name, phone, or address..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="filter-group">
              <select
                aria-label="Filter by payment status"
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value as PaymentStatus | 'ALL')}
              >
                <option value="ALL">All payments</option>
                {ALL_PAYMENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by order status"
                value={orderFilter}
                onChange={(e) => setOrderFilter(e.target.value as OrderStatus | 'ALL')}
              >
                <option value="ALL">All order statuses</option>
                {ALL_ORDER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="orders-empty-state">
              <AlertCircle size={26} strokeWidth={1.8} />
              <h3>No matching orders</h3>
              <p>
                {summary.totalOrders === 0
                  ? 'Orders placed from the storefront will appear here automatically.'
                  : 'Try clearing your search or status filters to see all recorded orders.'}
              </p>
            </div>
          ) : (
            <>
              <div className="table-scroll-wrap admin-desktop-table">
                <table className="orders-table">
                  <thead>
                    <tr>
                      <th>Order ref</th>
                      <th>Customer</th>
                      <th className="col-hide-tablet">Phone</th>
                      <th>Crates</th>
                      <th>Total</th>
                      <th>Payment</th>
                      <th>Order status</th>
                      <th className="col-hide-tablet">Date placed</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((order) => (
                      <tr key={order.reference}>
                        <td>
                          <strong className="receipt-ref">{order.reference}</strong>
                        </td>
                        <td>{order.customer.fullName}</td>
                        <td className="col-hide-tablet">{order.customer.phone}</td>
                        <td>{formatCrateCount(order.crates)}</td>
                        <td>
                          <strong>{formatPrice(order.totalAmount)}</strong>
                          {!order.deliveryConfigured && (
                            <span className="table-subnote">Eggs only</span>
                          )}
                        </td>
                        <td>
                          <span className={`status-pill status-${order.paymentStatus.toLowerCase()}`}>
                            {order.paymentStatus}
                          </span>
                        </td>
                        <td>
                          <span className="status-pill status-neutral">{order.orderStatus}</span>
                        </td>
                        <td className="date-cell col-hide-tablet">
                          {formatOrderDate(order.createdAt)}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openOrderDetail(order)}
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="orders-mobile-cards">
                {filteredOrders.map((order) => (
                  <article className="mobile-order-card" key={order.reference}>
                    <div className="mobile-order-head">
                      <strong className="receipt-ref">{order.reference}</strong>
                      <span className={`status-pill status-${order.paymentStatus.toLowerCase()}`}>
                        {order.paymentStatus}
                      </span>
                    </div>
                    <div className="mobile-order-meta">
                      <div>
                        <strong>{order.customer.fullName}</strong> · {order.customer.phone}
                      </div>
                      <div className="date-cell">{formatOrderDate(order.createdAt)}</div>
                    </div>
                    <div className="mobile-order-foot">
                      <div>
                        <span>{formatCrateCount(order.crates)} · </span>
                        <strong>{formatPrice(order.totalAmount)}</strong>
                        {!order.deliveryConfigured && (
                          <span className="table-subnote">Eggs only</span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openOrderDetail(order)}
                      >
                        Manage
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      </main>

      {selectedOrder && (
        <div
          className="overlay-backdrop modal-backdrop"
          onClick={() => setSelectedOrderRef(null)}
          role="presentation"
        >
          <div
            className="checkout-modal admin-order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-order-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-top-bar">
              <span className="receipt-ref">{selectedOrder.reference}</span>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setSelectedOrderRef(null)}
                aria-label="Close order details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="checkout-intro">
              <h2 id="admin-order-modal-title">Order Details</h2>
              <p>Placed {formatOrderDate(selectedOrder.createdAt)}</p>
            </div>

            <div className="receipt-card">
              <div className="receipt-row">
                <span>Customer</span>
                <strong>{selectedOrder.customer.fullName}</strong>
              </div>
              <div className="receipt-row">
                <span>Phone</span>
                <span>{selectedOrder.customer.phone}</span>
              </div>
              <div className="receipt-row receipt-row-stack">
                <span>Delivery address</span>
                <span>{selectedOrder.customer.address}</span>
              </div>
              {selectedOrder.deliveryZoneName && (
                <div className="receipt-row">
                  <span>Delivery area</span>
                  <span>{selectedOrder.deliveryZoneName}</span>
                </div>
              )}
              <div className="receipt-divider" />
              <div className="receipt-row">
                <span>
                  {selectedOrder.productName} ({formatCrateCount(selectedOrder.crates)})
                </span>
                <span>{formatPrice(selectedOrder.unitPrice)} / crate</span>
              </div>
              <div className="receipt-row">
                <span>Subtotal</span>
                <span>{formatPrice(selectedOrder.subtotal)}</span>
              </div>
              <div className="receipt-row">
                <span>Delivery fee</span>
                <span>
                  {!selectedOrder.deliveryConfigured || selectedOrder.deliveryFee === null
                    ? 'Unconfigured'
                    : formatPrice(selectedOrder.deliveryFee)}
                </span>
              </div>
              <div className="receipt-row receipt-total">
                <span>{selectedOrder.deliveryConfigured ? 'Total' : 'Eggs subtotal'}</span>
                <strong>{formatPrice(selectedOrder.totalAmount)}</strong>
              </div>
              <div className="receipt-divider" />
              <div className="receipt-row">
                <span>Payment ref</span>
                <span className="receipt-ref">{selectedOrder.paymentReference}</span>
              </div>
              <div className="receipt-row">
                <span>Payment status</span>
                <span className={`status-pill status-${selectedOrder.paymentStatus.toLowerCase()}`}>
                  {selectedOrder.paymentStatus}
                </span>
              </div>
            </div>

            <div className="fulfilment-box">
              <div className="form-field">
                <label htmlFor="admin-order-status-select">Fulfilment status</label>
                <div className="fulfilment-row">
                  <select
                    id="admin-order-status-select"
                    value={pendingStatusDraft}
                    onChange={(e) => setPendingStatusDraft(e.target.value as OrderStatus)}
                  >
                    {ALL_ORDER_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleSaveOrderStatus}
                  >
                    Update
                  </button>
                </div>
              </div>

              {statusFeedback && (
                <div
                  className={
                    statusFeedback.type === 'ok' ? 'added-confirmation' : 'form-error-banner'
                  }
                  role="status"
                >
                  {statusFeedback.type === 'ok' && <CheckCircle2 size={16} />}
                  <span>{statusFeedback.text}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
