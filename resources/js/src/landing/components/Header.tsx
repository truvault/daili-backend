import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Brand from '../../components/Brand';

export default function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    product: true,
    resources: true,
    company: true,
    contact: true,
  });
  const dropdownRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
    setOpenDropdown(null);
  }, [location.pathname]);

  const toggleMobileMenu = () => setMobileMenuOpen((open) => !open);
  const closeMobileMenu = () => setMobileMenuOpen(false);

  // Lock body scroll while the mobile drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return
    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = originalOverflow }
  }, [mobileMenuOpen])

  // Close drawer with Escape key
  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeMobileMenu() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileMenuOpen])

  const toggleDropdown = (name: string) => {
    setOpenDropdown(openDropdown === name ? null : name);
  };

  const toggleGroup = (groupName: string) => {
    setExpandedGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }));
  };

  const dropdowns = [
    {
      name: 'product',
      label: 'Product',
      items: [
        { to: '/#daili-savings', label: 'Daili Savings', icon: '🐖' },
        { to: '/#daili-regista', label: 'Daili Regista', icon: '📋' },
        { to: '/#vtu-data', label: 'VTU & Data', icon: '💳' },
        { to: '/app', label: 'Daili AssetPady (coming soon)', icon: '💎' },
        { to: '/school', label: 'Dailibly School of Digital Engineering', icon: '🎓' },
      ],
    },
    {
      name: 'contact',
      label: 'Contact',
      items: [
        { to: 'mailto:support@daililife.site', label: 'Email Us', icon: '✉️', external: true },
        { to: 'tel:+2348130921685', label: 'Call: 08130921685', icon: '📞', external: true },
        { to: 'https://chat.whatsapp.com/ENbMnULy7sW7q1gzW3ODGU', label: 'WhatsApp Community', icon: '💬', external: true },
        { to: 'https://t.me/+ZUadcvgWBVhmOTJk', label: 'Telegram Community', icon: '📱', external: true },
        { to: 'https://web.facebook.com/dailisoft', label: 'Facebook', icon: '📘', external: true },
        { to: 'https://www.instagram.com/dailisaas?igsh=OHlxMGFqdXNrOTgx', label: 'Instagram', icon: '📷', external: true },
        { to: 'https://linkedin.com/company/daili-technologies-limited', label: 'LinkedIn', icon: '💼', external: true },
      ],
      alignRight: true,
    },
  ];

  const mobileMenuSections = [
    {
      id: 'product',
      title: 'Product',
      icon: '📦',
      items: [
        { to: '/#daili-savings', label: 'Daili Savings', icon: '🐖' },
        { to: '/#daili-regista', label: 'Daili Regista', icon: '📋' },
        { to: '/#vtu-data', label: 'VTU & Data', icon: '💳' },
        { to: '/app', label: 'Daili AssetPady (coming soon)', icon: '💎' },
        { to: '/school', label: 'Dailibly School of Digital Engineering', icon: '🎓' },
      ],
    },
    {
      id: 'resources',
      title: 'Resources',
      icon: '📚',
      items: [
        { to: '/blog', label: 'Blog', icon: '📝' },
        { to: '/newsletter', label: 'Newsletter', icon: '📧' },
      ],
    },
    {
      id: 'company',
      title: 'Company',
      icon: '🏢',
      items: [
        { to: '/#about', label: 'About', icon: 'ℹ️' },
      ],
    },
    {
      id: 'contact',
      title: 'Contact',
      icon: '📞',
      items: [
        { to: 'mailto:support@daililife.site', label: 'Email Us', icon: '✉️', external: true },
        { to: 'tel:+2348130921685', label: 'Call: 08130921685', icon: '📞', external: true },
        { to: 'https://chat.whatsapp.com/ENbMnULy7sW7q1gzW3ODGU', label: 'WhatsApp Community', icon: '💬', external: true },
        { to: 'https://t.me/+ZUadcvgWBVhmOTJk', label: 'Telegram Community', icon: '📱', external: true },
        { to: 'https://web.facebook.com/dailisoft', label: 'Facebook', icon: '📘', external: true },
        { to: 'https://www.instagram.com/dailisaas?igsh=OHlxMGFqdXNrOTgx', label: 'Instagram', icon: '📷', external: true },
        { to: 'https://linkedin.com/company/daili-technologies-limited', label: 'LinkedIn', icon: '💼', external: true },
      ],
    },
  ];

  const handleDropdownClick = (e: React.MouseEvent, name: string) => {
    e.preventDefault();
    e.stopPropagation();
    toggleDropdown(name);
  };

  useEffect(() => {
    const handleClickOutside = () => {
      setOpenDropdown(null);
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const renderMobileMenuItem = (item: { to: string; label: string; icon: string; external?: boolean }, closeOnClick = true) => {
    const isExternal = item.external === true;
    const onClick = closeOnClick ? closeMobileMenu : undefined;
    const className = "nav__mobile-item flex items-center gap-3 px-3 py-2.5 rounded-xl text-neutral-700 hover:bg-neutral-100 transition-colors";

    if (isExternal) {
      return (
        <a
          key={item.to}
          href={item.to}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClick}
          className={className}
        >
          <span className="nav__mobile-item-icon">{item.icon}</span>
          <span className="font-medium">{item.label}</span>
        </a>
      );
    }

    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={onClick}
        className={className}
      >
        <span className="nav__mobile-item-icon">{item.icon}</span>
        <span className="font-medium">{item.label}</span>
      </Link>
    );
  };

  return (
    <header className="nav" id="nav" role="banner">
      <div className="container nav__inner">
        <Link to="/" className="brand" aria-label="Daili home">
          <Brand forceTheme="white" className="brand__mark-img" style={{ height: 42 }} />
        </Link>

        <nav className="nav__links" aria-label="Primary navigation">
          {dropdowns.map((dd) => (
            <div
              key={dd.name}
              className={`nav__dropdown ${openDropdown === dd.name ? 'open' : ''}`}
              ref={(el) => { dropdownRefs.current[dd.name] = el; }}
            >
              <button
                className="nav__dropdown-trigger"
                aria-haspopup="true"
                aria-expanded={openDropdown === dd.name}
                onClick={(e) => handleDropdownClick(e, dd.name)}
              >
                {dd.label} <span className="nav__caret">▾</span>
              </button>
              <div
                className={`nav__dropdown-menu ${dd.alignRight ? 'nav__dropdown-menu--right' : ''}`}
                role="menu"
              >
                {dd.items.map((item, idx) =>
                  item.external ? (
                    <a
                      key={idx}
                      href={item.to}
                      className={item.external ? undefined : 'nav__dropdown-item'}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="flex items-center gap-2">
                        <span>{item.icon}</span>
                        <span>{item.label}</span>
                      </span>
                    </a>
                  ) : (
                    <Link
                      key={idx}
                      to={item.to}
                      className="nav__dropdown-item"
                      onClick={closeMobileMenu}
                    >
                      <span className="flex items-center gap-2">
                        <span>{item.icon}</span>
                        <span>{item.label}</span>
                      </span>
                    </Link>
                  )
                )}
              </div>
            </div>
          ))}

          <Link to="/blog" className={location.pathname === '/blog' ? 'active' : ''}>Blog</Link>
          <Link to="/newsletter" className={location.pathname === '/newsletter' ? 'active' : ''}>Newsletter</Link>
          <Link to="/#about">About</Link>
        </nav>

        <Link to="/login" className="btn btn--pill btn--light">
          Sign in
        </Link>

        <button
          className={`nav__burger ${mobileMenuOpen ? 'open' : ''}`}
          id="burger"
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="navMobile"
          onClick={toggleMobileMenu}
        >
          <span></span><span></span><span></span>
        </button>
      </div>

      {/* Backdrop overlay */}
      <div
        className={`nav__mobile-overlay ${mobileMenuOpen ? 'open' : ''}`}
        onClick={closeMobileMenu}
        aria-hidden="true"
      />

      {/* Mobile drawer */}
      <div className={`nav__mobile ${mobileMenuOpen ? 'open' : ''}`} id="navMobile" role="dialog" aria-modal="true" aria-label="Navigation menu">
        <div className="nav__mobile-header">
          <Brand forceTheme="white" className="brand__mark-img" style={{ height: 34 }} />
          <button className="nav__mobile-close" onClick={closeMobileMenu} aria-label="Close menu">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="nav__mobile-body">
          {mobileMenuSections.map((section) => (
            <div key={section.id} className="nav__mobile-group">
              <button
                type="button"
                className="nav__mobile-group-header flex items-center justify-between w-full py-2"
                onClick={() => toggleGroup(section.id)}
                aria-expanded={expandedGroups[section.id]}
              >
                <div className="flex items-center gap-2.5">
                  <span className="nav__mobile-item-icon">{section.icon}</span>
                  <span className="nav__mobile-group-title font-semibold">{section.title}</span>
                </div>
                <span className={`nav__caret transition-transform ${expandedGroups[section.id] ? 'rotate-180' : ''}`}>▾</span>
              </button>
              <div className={`nav__mobile-group-content overflow-hidden transition-all duration-200 ${expandedGroups[section.id] ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}>
                {section.items.map((item) => renderMobileMenuItem(item))}
              </div>
            </div>
          ))}
        </div>

        <div className="nav__mobile-footer">
          <Link to="/login" className="btn btn--pill btn--light w-full" onClick={closeMobileMenu}>Sign in</Link>
        </div>
      </div>
    </header>
  );
}