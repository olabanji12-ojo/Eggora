import { useEffect } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from './Icons';
import type { CartItem, DeliveryConfig } from '../types';
import { formatCrateCount, formatPrice } from '../data/product';

interface CartDrawerProps {
  isOpen: boolean;
  cartItem: CartItem | null;
  deliveryConfig: DeliveryConfig;
  cartNotice: string;
  onClose: () => void;
  onUpdateCrates: (nextCrates: number) => void;
  onRemoveItem: () => void;
  onCheckout: () => void;
  onBrowseShop: () => void;
}

export function CartDrawer({
  isOpen,
  cartItem,
  deliveryConfig,
  cartNotice,
  onClose,
  onUpdateCrates,
  onRemoveItem,
  onCheckout,
  onBrowseShop,
}: CartDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const subtotal = cartItem ? cartItem.crates * cartItem.product.pricePerCrate : 0;
  const flatFee =
    deliveryConfig.configured &&
    deliveryConfig.mode === 'FLAT' &&
    deliveryConfig.flatFeeNgn !== null
      ? deliveryConfig.flatFeeNgn
      : null;
  const displayTotal = flatFee !== null ? subtotal + flatFee : subtotal;
  const totalLabel =
    flatFee !== null ? 'Total' : 'Eggs subtotal (excludes delivery)';

  return (
    <div className="overlay-backdrop" onClick={onClose} role="presentation">
      <aside
        className="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div className="drawer-title-group">
            <ShoppingBag size={20} strokeWidth={2.2} />
            <h2 id="cart-drawer-title">Your Cart</h2>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close shopping cart"
          >
            <X size={20} />
          </button>
        </div>

        {!cartItem ? (
          <div className="cart-empty">
            <div className="cart-empty-badge" aria-hidden="true">
              <ShoppingBag size={28} strokeWidth={1.75} />
            </div>
            <h3>Looks like you haven&apos;t picked your eggs yet.</h3>
            <p>Head back to the shop and choose how many crates you&apos;d like.</p>
            <button
              type="button"
              className="btn btn-primary btn-full"
              onClick={() => {
                onClose();
                onBrowseShop();
              }}
            >
              Browse Eggs
            </button>
          </div>
        ) : (
          <>
            <div className="drawer-body">
              {cartNotice && (
                <div className="cart-feedback-pill" role="status" aria-live="polite">
                  {cartNotice}
                </div>
              )}

              <div className="cart-item-card">
                <div className="cart-item-thumb">
                  <img src={cartItem.product.image} alt={cartItem.product.name} />
                </div>
                <div className="cart-item-info">
                  <div className="cart-item-top">
                    <div>
                      <h3>{cartItem.product.name}</h3>
                      <p className="cart-item-unit">
                        {cartItem.product.unit} · {formatPrice(cartItem.product.pricePerCrate)} each
                      </p>
                    </div>
                    <button
                      type="button"
                      className="remove-item-btn"
                      onClick={onRemoveItem}
                      aria-label={`Remove ${cartItem.product.name} from cart`}
                    >
                      <Trash2 size={17} />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div className="cart-item-bottom">
                    <div className="qty-control qty-control-sm" aria-label="Cart crate quantity">
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => onUpdateCrates(cartItem.crates - 1)}
                        disabled={cartItem.crates <= 1}
                        aria-label="Decrease crates"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="qty-value" aria-live="polite">
                        {cartItem.crates}
                      </span>
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => onUpdateCrates(cartItem.crates + 1)}
                        aria-label="Increase crates"
                      >
                        <Plus size={16} />
                      </button>
                    </div>

                    <div className="cart-line-total">{formatPrice(subtotal)}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="drawer-footer">
              <div className="summary-row">
                <span>Crates selected</span>
                <span>{formatCrateCount(cartItem.crates)}</span>
              </div>
              <div className="summary-row">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <div className="summary-row">
                <span>Delivery fee</span>
                <span>
                  {!deliveryConfig.configured
                    ? 'Unconfigured'
                    : deliveryConfig.mode === 'FLAT' && flatFee !== null
                      ? formatPrice(flatFee)
                      : 'Chosen at checkout'}
                </span>
              </div>
              {!deliveryConfig.configured && (
                <p className="delivery-hint-note">
                  Delivery rates are not yet configured, so this subtotal reflects crates only.
                </p>
              )}
              <div className="summary-row summary-total">
                <span>{totalLabel}</span>
                <span>{formatPrice(displayTotal)}</span>
              </div>

              <button type="button" className="btn btn-primary btn-full btn-lg" onClick={onCheckout}>
                Continue to Checkout
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
