import { useState } from 'react';
import { Menu, ShoppingBag, X } from './Icons';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
}

export function Header({ cartCount, onOpenCart }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { label: 'Home', href: '#home' },
    { label: 'About', href: '#about' },
    { label: 'Contact', href: '#contact' },
  ];

  const handleLinkClick = () => {
    setMenuOpen(false);
  };

  return (
    <header className="site-header">
      <div className="container header-inner">
        <a href="#home" className="brand-mark" aria-label="Eggora home">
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
          <span className="brand-word">Eggora</span>
        </a>

        <nav className="desktop-nav" aria-label="Primary navigation">
          {navLinks.map((item) => (
            <a key={item.href} href={item.href} className="nav-link">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="cart-trigger"
            onClick={onOpenCart}
            aria-label={`Open shopping cart with ${cartCount} ${cartCount === 1 ? 'crate' : 'crates'}`}
          >
            <ShoppingBag size={20} strokeWidth={2} />
            <span className="cart-label">Cart</span>
            <span className={`cart-badge ${cartCount > 0 ? 'has-items' : ''}`} aria-live="polite">
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            className="menu-toggle"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="mobile-nav" className="mobile-nav" aria-label="Mobile navigation">
          <div className="container mobile-nav-inner">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="mobile-nav-link"
                onClick={handleLinkClick}
              >
                {item.label}
              </a>
            ))}
            <a href="#shop" className="btn btn-primary mobile-nav-cta" onClick={handleLinkClick}>
              Shop Fresh Eggs
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
