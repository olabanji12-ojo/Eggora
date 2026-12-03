import { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Lock, X } from './Icons';
import type {
  CartItem,
  CheckoutForm,
  DeliveryConfig,
  FormErrors,
  OrderRecord,
} from '../types';
import { formatCrateCount, formatPrice } from '../data/product';

export type CheckoutStage = 'form' | 'payment' | 'verifying' | 'confirmation';

interface CheckoutModalProps {
  isOpen: boolean;
  cartItem: CartItem | null;
  deliveryConfig: DeliveryConfig;
  activeOrder: OrderRecord | null;
  stage: CheckoutStage;
  onClose: () => void;
  onBackToCart: () => void;
  onCreateOrder: (form: CheckoutForm) => void;
  onSimulatePayment: (orderRef: string, outcome: 'PAID' | 'FAILED') => void;
  onRetryPayment: () => void;
  onContinueShopping: () => void;
}

const INITIAL_FORM: CheckoutForm = {
  fullName: '',
  phone: '',
  address: '',
  deliveryZoneId: '',
};

export function CheckoutModal({
  isOpen,
  cartItem,
  deliveryConfig,
  activeOrder,
  stage,
  onClose,
  onBackToCart,
  onCreateOrder,
  onSimulatePayment,
  onRetryPayment,
  onContinueShopping,
}: CheckoutModalProps) {
  const [form, setForm] = useState<CheckoutForm>(INITIAL_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stage !== 'verifying') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, stage, onClose]);

  useEffect(() => {
    if (isOpen && stage === 'form') {
      setErrors({});
      setSubmitError('');
    }
  }, [isOpen, stage]);

  if (!isOpen) return null;

  const selectedZone =
    deliveryConfig.configured && deliveryConfig.mode === 'ZONES'
      ? deliveryConfig.zones.find((z) => z.id === form.deliveryZoneId)
      : undefined;

  const previewSubtotal = cartItem ? cartItem.crates * cartItem.product.pricePerCrate : 0;
  const previewDeliveryFee =
    !deliveryConfig.configured
      ? null
      : deliveryConfig.mode === 'FLAT'
        ? deliveryConfig.flatFeeNgn
        : selectedZone
          ? selectedZone.feeNgn
          : null;
  const previewTotal =
    previewDeliveryFee !== null ? previewSubtotal + previewDeliveryFee : previewSubtotal;

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (form.fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter your full name so we know who to ask for.';
    }
    const digitsOnly = form.phone.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      nextErrors.phone = 'Please share a reachable phone number for order updates.';
    }
    if (form.address.trim().length < 6) {
      nextErrors.address = 'Please enter your delivery address with enough street detail.';
    }
    if (deliveryConfig.configured && deliveryConfig.mode === 'ZONES' && !selectedZone) {
      nextErrors.deliveryZoneId = 'Please choose your delivery area so we can calculate delivery.';
    }
    return nextErrors;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;
    try {
      onCreateOrder({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        deliveryZoneId: selectedZone?.id,
      });
      setForm(INITIAL_FORM);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save order right now.');
    }
  };

  const renderOrderCostRows = (
    crates: number,
    productName: string,
    unitPrice: number,
    subtotal: number,
    deliveryConfigured: boolean,
    deliveryFee: number | null,
    totalAmount: number,
    zoneName?: string,
  ) => (
    <>
      <div className="receipt-row">
        <span>
          {productName} ({formatCrateCount(crates)})
        </span>
        <span>{formatPrice(unitPrice)} / crate</span>
      </div>
      <div className="receipt-row">
        <span>Eggs subtotal</span>
        <span>{formatPrice(subtotal)}</span>
      </div>
      <div className="receipt-row">
        <span>Delivery fee{zoneName ? ` (${zoneName})` : ''}</span>
        <span className={!deliveryConfigured ? 'status-unconfigured-inline' : ''}>
          {!deliveryConfigured || deliveryFee === null
            ? 'Unconfigured (not included)'
            : formatPrice(deliveryFee)}
        </span>
      </div>
      <div className="receipt-row receipt-total">
        <span>{deliveryConfigured ? 'Total amount' : 'Eggs subtotal payable now'}</span>
        <strong>{formatPrice(totalAmount)}</strong>
      </div>
    </>
  );

  return (
    <div
      className="overlay-backdrop modal-backdrop"
      onClick={() => {
        if (stage !== 'verifying') onClose();
      }}
      role="presentation"
    >
      <div
        className="checkout-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {stage === 'verifying' && (
          <div className="confirmation-view verifying-view">
            <div className="verifying-spinner" aria-hidden="true" />
            <h2 id="checkout-modal-title">Verifying your payment...</h2>
            <p>
              Checking payment status for{' '}
              <strong>{activeOrder?.reference ?? 'your order'}</strong> in temporary storage.
            </p>
          </div>
        )}

        {stage === 'payment' && activeOrder && (
          <div className="payment-step-view">
            <div className="modal-top-bar">
              <span className="prototype-badge">
                <Lock size={14} />
                <span>Prototype Payment Step</span>
              </span>
              <button
                type="button"
                className="icon-close-btn"
                onClick={onClose}
                aria-label="Close payment window"
              >
                <X size={20} />
              </button>
            </div>

            <div className="checkout-intro">
              <h2 id="checkout-modal-title">Complete prototype payment</h2>
              <p>
                Your order <strong>{activeOrder.reference}</strong> has been saved with{' '}
                <strong>{activeOrder.paymentStatus}</strong> payment status. Simulate a test
                outcome below to verify how Eggora handles payment updates.
              </p>
            </div>

            <div className="receipt-card">
              <div className="receipt-row">
                <span>Order reference</span>
                <strong className="receipt-ref">{activeOrder.reference}</strong>
              </div>
              <div className="receipt-row">
                <span>Payment reference</span>
                <span className="receipt-ref">{activeOrder.paymentReference}</span>
              </div>
              <div className="receipt-row">
                <span>Current status</span>
                <span className={`status-pill status-${activeOrder.paymentStatus.toLowerCase()}`}>
                  {activeOrder.paymentStatus}
                </span>
              </div>
              <div className="receipt-divider" />
              {renderOrderCostRows(
                activeOrder.crates,
                activeOrder.productName,
                activeOrder.unitPrice,
                activeOrder.subtotal,
                activeOrder.deliveryConfigured,
                activeOrder.deliveryFee,
                activeOrder.totalAmount,
                activeOrder.deliveryZoneName,
              )}
            </div>

            {!activeOrder.deliveryConfigured && (
              <div className="delivery-notice-box">
                <AlertCircle size={17} />
                <span>{activeOrder.deliveryNotice}</span>
              </div>
            )}

            <p className="prototype-footnote">{activeOrder.paymentNotice}</p>

            <div className="payment-sim-actions">
              <button
                type="button"
                className="btn btn-primary btn-full btn-lg"
                onClick={() => onSimulatePayment(activeOrder.reference, 'PAID')}
              >
                Simulate Payment Success
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-full"
                onClick={() => onSimulatePayment(activeOrder.reference, 'FAILED')}
              >
                Simulate Failed Payment
              </button>
              <button type="button" className="text-action-btn" onClick={onClose}>
                Keep as Pending &amp; Close
              </button>
            </div>
          </div>
        )}

        {stage === 'confirmation' && activeOrder && (
          <div className="confirmation-view">
            <div className="modal-top-bar">
              <span
                className={`prototype-badge ${activeOrder.paymentStatus === 'FAILED' ? 'prototype-badge-warn' : ''}`}
              >
                {activeOrder.paymentStatus === 'PAID'
                  ? 'Simulated Payment (Prototype)'
                  : `Payment Status: ${activeOrder.paymentStatus}`}
              </span>
              <button
                type="button"
                className="icon-close-btn"
                onClick={onContinueShopping}
                aria-label="Close confirmation"
              >
                <X size={20} />
              </button>
            </div>

            <div className="confirm-hero">
              <span
                className={`confirm-icon ${activeOrder.paymentStatus !== 'PAID' ? 'confirm-icon-warn' : ''}`}
                aria-hidden="true"
              >
                {activeOrder.paymentStatus === 'PAID' ? (
                  <CheckCircle2 size={32} strokeWidth={2.2} />
                ) : (
                  <AlertCircle size={32} strokeWidth={2.2} />
                )}
              </span>
              <h2 id="checkout-modal-title">
                {activeOrder.paymentStatus === 'PAID'
                  ? 'Your order is in!'
                  : 'We could not confirm payment'}
              </h2>
              <p>
                {activeOrder.paymentStatus === 'PAID'
                  ? "Thanks for choosing Eggora. We've recorded your order and included the details below so you can review what you've requested."
                  : 'Your order details remain saved, but this simulated payment did not succeed. No charge was processed.'}
              </p>
            </div>

            <div className="receipt-card">
              <div className="receipt-row">
                <span>Order reference</span>
                <strong className="receipt-ref">{activeOrder.reference}</strong>
              </div>
              <div className="receipt-row">
                <span>Payment reference</span>
                <span className="receipt-ref">{activeOrder.paymentReference}</span>
              </div>
              <div className="receipt-row">
                <span>Payment status</span>
                <span className={`status-pill status-${activeOrder.paymentStatus.toLowerCase()}`}>
                  {activeOrder.paymentStatus}
                </span>
              </div>
              <div className="receipt-row">
                <span>Order status</span>
                <span className="status-pill status-neutral">{activeOrder.orderStatus}</span>
              </div>
              <div className="receipt-divider" />
              <div className="receipt-row">
                <span>Customer</span>
                <strong>{activeOrder.customer.fullName}</strong>
              </div>
              <div className="receipt-row">
                <span>Phone number</span>
                <span>{activeOrder.customer.phone}</span>
              </div>
              <div className="receipt-row receipt-row-stack">
                <span>Delivery address</span>
                <span>{activeOrder.customer.address}</span>
              </div>
              <div className="receipt-divider" />
              {renderOrderCostRows(
                activeOrder.crates,
                activeOrder.productName,
                activeOrder.unitPrice,
                activeOrder.subtotal,
                activeOrder.deliveryConfigured,
                activeOrder.deliveryFee,
                activeOrder.totalAmount,
                activeOrder.deliveryZoneName,
              )}
            </div>

            {!activeOrder.deliveryConfigured && (
              <div className="delivery-notice-box">
                <AlertCircle size={17} />
                <span>{activeOrder.deliveryNotice}</span>
              </div>
            )}

            <p className="prototype-footnote">{activeOrder.paymentNotice}</p>

            {activeOrder.paymentStatus === 'PAID' ? (
              <button
                type="button"
                className="btn btn-primary btn-full btn-lg"
                onClick={onContinueShopping}
              >
                Continue Shopping
              </button>
            ) : (
              <div className="payment-sim-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-full btn-lg"
                  onClick={onRetryPayment}
                >
                  Retry Simulated Payment
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-full"
                  onClick={onContinueShopping}
                >
                  Back to Storefront
                </button>
              </div>
            )}
          </div>
        )}

        {stage === 'form' && (
          <div className="checkout-form-view">
            <div className="modal-top-bar">
              <button type="button" className="back-link-btn" onClick={onBackToCart}>
                <ArrowLeft size={16} />
                <span>Back to Cart</span>
              </button>
              <button
                type="button"
                className="icon-close-btn"
                onClick={onClose}
                aria-label="Close checkout"
              >
                <X size={20} />
              </button>
            </div>

            <div className="checkout-intro">
              <h2 id="checkout-modal-title">Where should we bring your order?</h2>
              <p>Just a few details so we know who to contact and where your eggs should go.</p>
            </div>

            {cartItem && (
              <div className="checkout-summary-box">
                <div className="summary-row">
                  <span>
                    {cartItem.product.name} ({formatCrateCount(cartItem.crates)})
                  </span>
                  <span>{formatPrice(cartItem.product.pricePerCrate)} / crate</span>
                </div>
                <div className="summary-row">
                  <span>Eggs subtotal</span>
                  <span>{formatPrice(previewSubtotal)}</span>
                </div>
                <div className="summary-row">
                  <span>Delivery fee</span>
                  <span>
                    {!deliveryConfig.configured
                      ? 'Unconfigured'
                      : deliveryConfig.mode === 'ZONES' && !selectedZone
                        ? 'Select area below'
                        : previewDeliveryFee !== null
                          ? formatPrice(previewDeliveryFee)
                          : 'Unconfigured'}
                  </span>
                </div>
                <div className="summary-row summary-total">
                  <span>
                    {previewDeliveryFee !== null
                      ? 'Order total'
                      : 'Eggs subtotal (excludes delivery)'}
                  </span>
                  <span>{formatPrice(previewTotal)}</span>
                </div>
              </div>
            )}

            {!deliveryConfig.configured && (
              <div className="delivery-notice-box" role="note">
                <AlertCircle size={17} />
                <span>
                  Delivery fees are not yet configured. Today&apos;s subtotal covers your egg crates
                  only; delivery cost will be confirmed before dispatch.
                </span>
              </div>
            )}

            {submitError && (
              <div className="form-error-banner" role="alert">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="checkout-form">
              <div className="form-field">
                <label htmlFor="customer-name">Full name</label>
                <input
                  id="customer-name"
                  type="text"
                  autoComplete="name"
                  placeholder="e.g. Chinedu Okafor"
                  value={form.fullName}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, fullName: e.target.value }));
                    if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
                  }}
                  aria-invalid={Boolean(errors.fullName)}
                />
                {errors.fullName && <span className="field-error">{errors.fullName}</span>}
              </div>

              <div className="form-field">
                <label htmlFor="customer-phone">Phone number</label>
                <input
                  id="customer-phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="e.g. 0803 123 4567"
                  value={form.phone}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, phone: e.target.value }));
                    if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                  }}
                  aria-invalid={Boolean(errors.phone)}
                />
                {errors.phone && <span className="field-error">{errors.phone}</span>}
              </div>

              {deliveryConfig.configured && deliveryConfig.mode === 'ZONES' && (
                <div className="form-field">
                  <label htmlFor="customer-zone">Delivery area</label>
                  <select
                    id="customer-zone"
                    value={form.deliveryZoneId ?? ''}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, deliveryZoneId: e.target.value }));
                      if (errors.deliveryZoneId) {
                        setErrors((prev) => ({ ...prev, deliveryZoneId: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(errors.deliveryZoneId)}
                  >
                    <option value="">Choose a configured delivery area</option>
                    {deliveryConfig.zones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.name} — {formatPrice(zone.feeNgn)}
                      </option>
                    ))}
                  </select>
                  {errors.deliveryZoneId && (
                    <span className="field-error">{errors.deliveryZoneId}</span>
                  )}
                </div>
              )}

              <div className="form-field">
                <label htmlFor="customer-address">Delivery address</label>
                <textarea
                  id="customer-address"
                  rows={3}
                  autoComplete="street-address"
                  placeholder="House number, street name, area, and a close landmark"
                  value={form.address}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, address: e.target.value }));
                    if (errors.address) setErrors((prev) => ({ ...prev, address: undefined }));
                  }}
                  aria-invalid={Boolean(errors.address)}
                />
                {errors.address && <span className="field-error">{errors.address}</span>}
              </div>

              <p className="prototype-footnote">
                Prototype checkout: orders save to temporary browser storage and payment is
                simulated with no real charge.
              </p>

              <button type="submit" className="btn btn-primary btn-full btn-lg">
                Continue to Payment
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
