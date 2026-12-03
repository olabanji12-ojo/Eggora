import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Mail,
  MapPin,
  Minus,
  PackageCheck,
  Phone,
  Plus,
  ShoppingBag,
} from './components/Icons';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal, type CheckoutStage } from './components/CheckoutModal';
import { Header } from './components/Header';
import { formatCrateCount, formatPrice } from './data/product';
import { eggoraStore } from './store/eggoraStore';
import { useEggoraPublicState } from './store/useEggoraStore';
import type { CartItem, CheckoutForm, OrderRecord } from './types';

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

export function App() {
  const { product, deliveryConfig } = useEggoraPublicState();
  const [selectedCrates, setSelectedCrates] = useState<number>(1);
  const [cartCrates, setCartCrates] = useState<number>(0);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);
  const [checkoutStage, setCheckoutStage] = useState<CheckoutStage>('form');
  const [addedBannerVisible, setAddedBannerVisible] = useState<boolean>(false);
  const [cartNotice, setCartNotice] = useState<string>('');
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);

  // Sync cart pricing strictly against authoritative store product
  const cartItem: CartItem | null =
    cartCrates > 0
      ? {
          product,
          crates: cartCrates,
        }
      : null;

  const totalCartCount = cartItem ? cartItem.crates : 0;

  const handleAddToCart = () => {
    if (!product.available) return;
    setCartCrates((prev) => {
      const nextCrates = prev + selectedCrates;
      setCartNotice(`Good choice! You now have ${formatCrateCount(nextCrates)} in your cart.`);
      return nextCrates;
    });
    setAddedBannerVisible(true);
  };

  const handleUpdateCartCrates = (nextCrates: number) => {
    if (nextCrates < 1) return;
    setCartCrates(nextCrates);
    setCartNotice(`Updated to ${formatCrateCount(nextCrates)}.`);
  };

  const handleRemoveCartItem = () => {
    setCartCrates(0);
    setCartNotice('');
    setAddedBannerVisible(false);
  };

  const handleOpenCheckout = () => {
    if (!cartItem || !product.available) return;
    setActiveOrder(null);
    setCheckoutStage('form');
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  const handleCreateOrder = (customer: CheckoutForm) => {
    if (!cartItem) return;
    const order = eggoraStore.createOrder({
      fullName: customer.fullName,
      phone: customer.phone,
      address: customer.address,
      crates: cartItem.crates,
      deliveryZoneId: customer.deliveryZoneId,
    });
    setActiveOrder(order);
    setCartCrates(0);
    setAddedBannerVisible(false);
    setCartNotice('');
    setCheckoutStage('payment');
  };

  const handleSimulatePayment = (orderRef: string, outcome: 'PAID' | 'FAILED') => {
    setCheckoutStage('verifying');
    window.setTimeout(() => {
      const result = eggoraStore.verifySimulatedPayment(
        orderRef,
        outcome,
        `proto-evt:${orderRef}:${outcome}:${Date.now()}`,
      );
      setActiveOrder(result.order);
      setCheckoutStage('confirmation');
    }, 350);
  };

  const handleRetryPayment = () => {
    if (!activeOrder) return;
    setCheckoutStage('payment');
  };

  const handleContinueShopping = () => {
    setActiveOrder(null);
    setCheckoutStage('form');
    setIsCheckoutOpen(false);
    setSelectedCrates(1);
    scrollToSection('shop');
  };

  const previewLineTotal = selectedCrates * product.pricePerCrate;

  return (
    <div className="page-shell">
      <Header
        cartCount={totalCartCount}
        onOpenCart={() => {
          setIsCheckoutOpen(false);
          setIsCartOpen(true);
        }}
      />

      <main>
        {/* Section 1 — Hero */}
        <section id="home" className="hero-section">
          <div className="container hero-grid">
            <div className="hero-copy">
              <div className="section-pill">
                <span className="pill-dot" aria-hidden="true" />
                <span>Fresh eggs · Sold by the crate</span>
              </div>

              <h1>Looking for eggs? You&apos;re in the right place.</h1>

              <p className="hero-lead">
                Whether you&apos;re stocking up for home or buying several crates, getting your eggs
                shouldn&apos;t be complicated. Choose what you need, place your order and we&apos;ll
                take it from there.
              </p>

              <div className="hero-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => scrollToSection('shop')}
                >
                  Shop Fresh Eggs
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-lg"
                  onClick={() => scrollToSection('how-it-works')}
                >
                  See How It Works
                </button>
              </div>
            </div>

            <div className="hero-media-card">
              <img
                src={product.heroImage}
                alt="Fresh brown chicken eggs neatly arranged in stacked crates"
                className="hero-photo"
              />
            </div>
          </div>
        </section>

        {/* Section 2 — Single Product Showcase */}
        <section id="shop" className="product-section">
          <div className="container">
            <div className="section-heading-center">
              <h2>So, how many crates do you need?</h2>
              <p>
                We&apos;ve made ordering simple. Our eggs are available by the crate, so just
                choose the quantity that works for you.
              </p>
            </div>

            <article className="product-showcase-card" aria-label={product.name}>
              <div className="product-media-box">
                <span className="unit-pill">{product.unit}</span>
                <img
                  src={product.image}
                  alt="One full crate of fresh brown chicken eggs"
                  className="product-photo"
                />
              </div>

              <div className="product-details">
                <div className="product-title-block">
                  <h3>{product.name}</h3>
                  <div className="price-row">
                    <span className="price-amount">{formatPrice(product.pricePerCrate)}</span>
                    <span className="price-unit">/ {product.unit.toLowerCase()}</span>
                  </div>
                </div>

                <p className="product-desc">{product.description}</p>

                {!product.available && (
                  <div className="delivery-notice-box" role="status">
                    <span>Ordering is temporarily paused. Please check back shortly.</span>
                  </div>
                )}

                <div className="order-controls-box">
                  <div className="qty-header">
                    <label htmlFor="crate-qty-display">Number of crates</label>
                    <span className="live-subtotal">
                      {formatCrateCount(selectedCrates)} ·{' '}
                      <strong>{formatPrice(previewLineTotal)}</strong>
                    </span>
                  </div>

                  <div className="qty-and-cta">
                    <div className="qty-control" id="crate-qty-display">
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => setSelectedCrates((c) => Math.max(1, c - 1))}
                        disabled={!product.available || selectedCrates <= 1}
                        aria-label="Decrease crate quantity"
                      >
                        <Minus size={18} />
                      </button>
                      <span className="qty-value" aria-live="polite">
                        {selectedCrates}
                      </span>
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => setSelectedCrates((c) => c + 1)}
                        disabled={!product.available}
                        aria-label="Increase crate quantity"
                      >
                        <Plus size={18} />
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary btn-lg add-cart-btn"
                      onClick={handleAddToCart}
                      disabled={!product.available}
                    >
                      <ShoppingBag size={19} strokeWidth={2.2} />
                      <span>{product.available ? 'Add to Cart' : 'Unavailable'}</span>
                    </button>
                  </div>
                </div>

                {addedBannerVisible && (
                  <div className="added-confirmation" role="status" aria-live="polite">
                    <div className="added-confirmation-text">
                      <span className="added-check" aria-hidden="true">
                        <Check size={15} strokeWidth={2.8} />
                      </span>
                      <span>Good choice! Your eggs have been added to the cart.</span>
                    </div>
                    <button
                      type="button"
                      className="view-cart-link"
                      onClick={() => setIsCartOpen(true)}
                    >
                      View Cart ({totalCartCount})
                    </button>
                  </div>
                )}
              </div>
            </article>
          </div>
        </section>

        {/* Section 3 — Reassure */}
        <section id="about" className="care-section">
          <div className="container">
            <div className="section-heading-left">
              <h2>A little care goes into every order.</h2>
              <p>Buying eggs should feel simple, clear and dependable from start to finish.</p>
            </div>

            <div className="benefits-grid">
              <div className="benefit-card">
                <div className="icon-chip" aria-hidden="true">
                  <CheckCircle2 size={22} strokeWidth={2.1} />
                </div>
                <h3>Fresh Quality</h3>
                <p>
                  We pick clean, fresh chicken eggs for every crate so what lands in your kitchen is
                  ready for use.
                </p>
              </div>

              <div className="benefit-card">
                <div className="icon-chip" aria-hidden="true">
                  <PackageCheck size={22} strokeWidth={2.1} />
                </div>
                <h3>Carefully Handled</h3>
                <p>
                  Eggs need gentle hands, so each crate is packed neatly and moved with steady care
                  to keep shells safe.
                </p>
              </div>

              <div className="benefit-card">
                <div className="icon-chip" aria-hidden="true">
                  <ClipboardList size={22} strokeWidth={2.1} />
                </div>
                <h3>Straightforward Ordering</h3>
                <p>
                  No long steps or confusing menus. Choose your crate count, drop your delivery
                  details and place your order.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4 — How Ordering Works */}
        <section id="how-it-works" className="steps-section">
          <div className="container">
            <div className="section-heading-center">
              <h2>Here&apos;s how ordering works.</h2>
              <p>Three quick steps from picking your crates to getting your eggs brought over.</p>
            </div>

            <div className="steps-grid">
              <div className="step-card">
                <span className="step-number">01</span>
                <h3>First, choose your crates.</h3>
                <p>Select how many crates you&apos;d like to order.</p>
              </div>

              <div className="step-card">
                <span className="step-number">02</span>
                <h3>Next, tell us where to deliver.</h3>
                <p>Enter your contact information and delivery address during checkout.</p>
              </div>

              <div className="step-card">
                <span className="step-number">03</span>
                <h3>Finally, confirm your order.</h3>
                <p>Review your order and complete the payment process.</p>
              </div>
            </div>

            <div className="steps-cta-wrap">
              <button
                type="button"
                className="btn btn-dark btn-lg"
                onClick={() => scrollToSection('shop')}
              >
                Ready to Order?
              </button>
            </div>
          </div>
        </section>

        {/* Section 5 — Final Call to Action */}
        <section className="closing-cta-section">
          <div className="container">
            <div className="closing-cta-card">
              <h2>Need eggs for your next meal or a few extra crates for the week?</h2>
              <p>
                Whatever quantity you need, getting started is simple. Choose your crates and place
                your order.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => scrollToSection('shop')}
              >
                Order Your Eggs
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="contact" className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <a href="#home" className="brand-mark">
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
            </a>
            <p className="footer-desc">
              Fresh chicken eggs sold cleanly by the crate—simple to pick, easy to order, and
              carefully handled from packing to your door.
            </p>
          </div>

          <div className="footer-col">
            <h4>Contact</h4>
            <ul className="footer-list">
              <li>
                <Phone size={16} />
                <span>+234 800 000 0000 (Placeholder)</span>
              </li>
              <li>
                <Mail size={16} />
                <span>hello@eggora.example</span>
              </li>
              <li>
                <MapPin size={16} />
                <span>Lagos, Nigeria (Address placeholder)</span>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Social</h4>
            <ul className="footer-links">
              <li>
                <a href="#contact" onClick={(e) => e.preventDefault()}>
                  Instagram (Placeholder)
                </a>
              </li>
              <li>
                <a href="#contact" onClick={(e) => e.preventDefault()}>
                  WhatsApp (Placeholder)
                </a>
              </li>
              <li>
                <a href="#contact" onClick={(e) => e.preventDefault()}>
                  X / Twitter (Placeholder)
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="container footer-bottom">
          <p>&copy; {new Date().getFullYear()} Eggora. All rights reserved.</p>
        </div>
      </footer>

      <CartDrawer
        isOpen={isCartOpen}
        cartItem={cartItem}
        deliveryConfig={deliveryConfig}
        cartNotice={cartNotice}
        onClose={() => setIsCartOpen(false)}
        onUpdateCrates={handleUpdateCartCrates}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={handleOpenCheckout}
        onBrowseShop={() => scrollToSection('shop')}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        cartItem={cartItem}
        deliveryConfig={deliveryConfig}
        activeOrder={activeOrder}
        stage={checkoutStage}
        onClose={() => setIsCheckoutOpen(false)}
        onBackToCart={() => {
          setIsCheckoutOpen(false);
          setIsCartOpen(true);
        }}
        onCreateOrder={handleCreateOrder}
        onSimulatePayment={handleSimulatePayment}
        onRetryPayment={handleRetryPayment}
        onContinueShopping={handleContinueShopping}
      />
    </div>
  );
}

export default App;
