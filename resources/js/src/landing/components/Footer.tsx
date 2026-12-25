import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Brand from '../../components/Brand';

export default function Footer() {
  useEffect(() => {
    const yearEl = document.getElementById('year');
    if (yearEl) {
      yearEl.textContent = new Date().getFullYear().toString();
    }
  }, []);

  return (
    <footer className="footer" id="contact" role="contentinfo">
      <div className="container footer__grid">
        <div className="footer__brand">
          <Link to="/" className="brand" aria-label="Daili home">
            <Brand forceTheme="white" className="brand__mark-img" style={{ height: 40 }} />
          </Link>
          <p>Africa's Financial SaaS Company Changing the Life of Common Nigerians and Providing Solution for the Formal and Informal Sectors</p>
          <p className="footer__contact">support@daililife.site<br />08130921685</p>
          <div className="footer__social">
            <a href="https://chat.whatsapp.com/ENbMnULy7sW7q1gzW3ODGU" target="_blank" rel="noopener" aria-label="WhatsApp">Daili Tech Community (WhatsApp)</a>
            <a href="https://t.me/+ZUadcvgWBVhmOTJk" target="_blank" rel="noopener" aria-label="Telegram">Daili Tech Community (Telegram)</a>
            <a href="https://web.facebook.com/dailisoft" target="_blank" rel="noopener" aria-label="Facebook">Facebook</a>
            <a href="https://www.instagram.com/dailisaas?igsh=OHlxMGFqdXNrOTgx" target="_blank" rel="noopener" aria-label="Instagram">Instagram</a>
            <a href="https://linkedin.com/company/daili-technologies-limited" target="_blank" rel="noopener" aria-label="LinkedIn">LinkedIn</a>
          </div>
        </div>
        <div className="footer__col">
          <h4>Product</h4>
          <ul>
            <li><Link to="/#daili-savings">Daili Saving</Link></li>
            <li><Link to="/#daili-regista">Daili Regista</Link></li>
            <li><Link to="/#vtu-data">VTU</Link></li>
            <li><Link to="/app">Daili Assetpady (coming soon)</Link></li>
            <li><Link to="/school">Dailibly School of Digital Engineering</Link></li>
          </ul>
        </div>
        <div className="footer__col">
          <h4>Company</h4>
          <ul>
            <li><Link to="/#about">About</Link></li>
            <li><Link to="/#contact">Career</Link></li>
            <li><Link to="/#contact">Contact</Link></li>
          </ul>
        </div>
        <div className="footer__col">
          <h4>Resources</h4>
          <ul>
            <li><Link to="/blog">Blog</Link></li>
            <li><Link to="/newsletter">Newsletter</Link></li>
            <li><Link to="/product-policy">Product Policy</Link></li>
            <li><Link to="/terms">Terms of Service</Link></li>
            <li><Link to="/data-protection">Privacy & Data Protection</Link></li>
          </ul>
        </div>
      </div>
      <div className="container footer__bottom">
        <p>&copy; <span id="year"></span> Daili. All rights reserved | Registered Name Daili Technologies Limited (RC 9610035)</p>
      </div>
    </footer>
  );
}