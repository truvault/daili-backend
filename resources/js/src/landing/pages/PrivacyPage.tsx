import React from 'react';
import { Link } from 'react-router-dom';

export default function PrivacyPage() {
  return (
    <div className="legal">
      <div className="container">
        <div className="legal__header">
          <span className="legal__eyebrow">Privacy & Data Protection</span>
          <h1>Privacy & Data Protection Policy</h1>
          <p className="legal__updated">Last updated: June 2026</p>
        </div>
        <div className="legal__intro">
          Daili Technologies Limited ("Daili," "we," "us," "our") respects your privacy. This policy explains how we collect, use, share, and protect your personal information when you use our Services.
        </div>
        <div className="legal__notice">
          <strong>Key principle:</strong> Your data belongs to you. We don't sell it. We use it only to provide and improve your experience.
        </div>
        <div className="legal__layout">
          <nav className="legal__toc" aria-label="Table of contents">
            <h2>Contents</h2>
            <ol>
              <li><a href="#controller">Data Controller</a></li>
              <li><a href="#collection">What We Collect</a></li>
              <li><a href="#usage">How We Use Your Data</a></li>
              <li><a href="#sharing">Sharing & Disclosure</a></li>
              <li><a href="#security">Data Security</a></li>
              <li><a href="#retention">Retention</a></li>
              <li><a href="#rights">Your Rights</a></li>
              <li><a href="#cookies">Cookies & Tracking</a></li>
              <li><a href="#international">International Transfers</a></li>
              <li><a href="#children">Children's Privacy</a></li>
              <li><a href="#changes">Changes to This Policy</a></li>
              <li><a href="#contact">Contact Us</a></li>
            </ol>
          </nav>
          <div className="legal__body">
            <section className="legal__section" id="controller">
              <h2>1. Data Controller</h2>
              <p>Daili Technologies Limited (RC 9610035) is the data controller. Registered address: Nigeria. Contact: support@daililife.site</p>
            </section>
            <section className="legal__section" id="collection">
              <h2>2. What We Collect</h2>
              <h3>Account & Profile Data</h3>
              <ul>
                <li>Name, email, phone number</li>
                <li>BVN (for KYC, encrypted at rest)</li>
                <li>Preferred language (English, Pidgin, Yoruba, Igbo, Hausa)</li>
                <li>Profile photo (optional)</li>
              </ul>
              <h3>Financial & Transaction Data</h3>
              <ul>
                <li>Savings goals, contributions, withdrawals</li>
                <li>Business records: sales, expenses, inventory, credit entries</li>
                <li>VTU/Data purchase history</li>
                <li>Virtual account details (issued by partners)</li>
              </ul>
              <h3>Technical & Usage Data</h3>
              <ul>
                <li>Device info, OS, app version</li>
                <li>IP address, login timestamps</li>
                <li>Feature usage, error logs, crash reports</li>
                <li>FCM token for push notifications (with consent)</li>
              </ul>
            </section>
            <section className="legal__section" id="usage">
              <h2>3. How We Use Your Data</h2>
              <ul>
                <li><strong>Provide Services:</strong> Process transactions, generate reports, send notifications.</li>
                <li><strong>Improve Experience:</strong> Analytics, A/B testing, feature development.</li>
                <li><strong>Safety & Compliance:</strong> Fraud prevention, KYC/AML, legal obligations.</li>
                <li><strong>Communicate:</strong> Transactional emails, security alerts, product updates (opt-in for marketing).</li>
                <li><strong>Personalization:</strong> Language, currency, relevant insights.</li>
              </ul>
              <p>We do <strong>not</strong> use your data for third-party advertising or sell it to data brokers.</p>
            </section>
            <section className="legal__section" id="sharing">
              <h2>4. Sharing & Disclosure</h2>
              <h3>With Your Consent</h3>
              <p>We share data only when you explicitly authorize it (e.g., sharing a business report via WhatsApp).</p>
              <h3>Service Providers (Processors)</h3>
              <ul>
                <li>Cloud hosting (AWS, Google Cloud) — infrastructure only.</li>
                <li>Regulated payment partners — transaction processing and virtual accounts.</li>
                <li>Banking partners (Wema, Providus, etc.) — virtual account issuance.</li>
                <li>Communication (Twilio, Firebase) — SMS, push, email.</li>
              </ul>
              <p>All processors sign DPAs and are bound by confidentiality.</p>
              <h3>Legal Requirements</h3>
              <p>We may disclose data if required by law, court order, or to protect rights/safety.</p>
            </section>
            <section className="legal__section" id="security">
              <h2>5. Data Security</h2>
              <ul>
                <li>Encryption in transit (TLS 1.3) and at rest (AES-256).</li>
                <li>BVN and sensitive fields encrypted with separate keys.</li>
                <li>Regular penetration testing and security audits.</li>
                <li>Role-based access control for staff.</li>
                <li>Incident response plan with 72-hour breach notification.</li>
              </ul>
            </section>
            <section className="legal__section" id="retention">
              <h2>6. Retention</h2>
              <p>We retain data only as long as necessary:</p>
              <ul>
                <li>Account data: During account life + 6 years after closure (legal/tax).</li>
                <li>Transaction data: 7 years (CBN/financial regulations).</li>
                <li>Usage logs: 13 months.</li>
                <li>Marketing data: Until you unsubscribe.</li>
              </ul>
            </section>
            <section className="legal__section" id="rights">
              <h2>7. Your Rights (Under NDPR & Global Standards)</h2>
              <p>You have the right to:</p>
              <ul>
                <li><strong>Access</strong> — request a copy of your data.</li>
                <li><strong>Rectify</strong> — correct inaccurate data.</li>
                <li><strong>Erase</strong> — request deletion (subject to legal holds).</li>
                <li><strong>Restrict</strong> — limit processing.</li>
                <li><strong>Portability</strong> — receive data in machine-readable format.</li>
                <li><strong>Object</strong> — to direct marketing or legitimate interest processing.</li>
                <li><strong>Withdraw consent</strong> — where processing is consent-based.</li>
              </ul>
              <p>Submit requests to <a href="mailto:privacy@daililife.site">privacy@daililife.site</a>. We respond within 30 days.</p>
            </section>
            <section className="legal__section" id="cookies">
              <h2>8. Cookies & Tracking</h2>
              <p>We use essential cookies for authentication and security. Optional analytics cookies (with consent) help us improve. No third-party advertising cookies.</p>
            </section>
            <section className="legal__section" id="international">
              <h2>9. International Transfers</h2>
              <p>Data may be processed on servers outside Nigeria (e.g., AWS regions). We ensure adequate safeguards: SCCs, processor DPAs, and partner certifications (ISO 27001, SOC 2).</p>
            </section>
            <section className="legal__section" id="children">
              <h2>10. Children's Privacy</h2>
              <p>Our Services are not directed to children under 18. We do not knowingly collect data from minors. If you believe we have, contact us for immediate deletion.</p>
            </section>
            <section className="legal__section" id="changes">
              <h2>11. Changes to This Policy</h2>
              <p>We may update this policy. Material changes notified via email/in-app 30 days prior. Continued use constitutes acceptance.</p>
            </section>
            <section className="legal__section" id="contact">
              <h2>12. Contact Us</h2>
              <div className="legal__contact">
                <p><strong>Data Protection Officer</strong></p>
                <p>Daili Technologies Limited (RC 9610035)</p>
                <p>Email: privacy@daililife.site</p>
                <p>Phone: 08130921685</p>
                <p>NDPR Registration: Pending</p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}