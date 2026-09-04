import React from 'react';
import { Link } from 'react-router-dom';

export default function TermsPage() {
  return (
    <div className="legal">
      <div className="container">
        <div className="legal__header">
          <span className="legal__eyebrow">Terms of Service</span>
          <h1>Terms of Service</h1>
          <p className="legal__updated">Last updated: June 2026</p>
        </div>
        <div className="legal__intro">
          Welcome to Daili. These Terms of Service ("Terms") govern your access to and use of Daili's platforms, including our mobile applications, websites, APIs, and related services (collectively, the "Services"). By creating an account or using our Services, you agree to be bound by these Terms.
        </div>
        <div className="legal__notice">
          <strong>Important:</strong> These Terms include a mandatory arbitration clause and class action waiver that affect your legal rights. Please read carefully.
        </div>
        <div className="legal__layout">
          <nav className="legal__toc" aria-label="Table of contents">
            <h2>Contents</h2>
            <ol>
              <li><a href="#acceptance">Acceptance of Terms</a></li>
              <li><a href="#eligibility">Eligibility</a></li>
              <li><a href="#accounts">Accounts & Security</a></li>
              <li><a href="#services">Our Services</a></li>
              <li><a href="#payments">Payments & Fees</a></li>
              <li><a href="#user-content">User Content</a></li>
              <li><a href="#ip">Intellectual Property</a></li>
              <li><a href="#prohibited">Prohibited Conduct</a></li>
              <li><a href="#disclaimers">Disclaimers</a></li>
              <li><a href="#limitation">Limitation of Liability</a></li>
              <li><a href="#termination">Termination</a></li>
              <li><a href="#governing-law">Governing Law & Disputes</a></li>
              <li><a href="#changes">Changes to Terms</a></li>
              <li><a href="#contact">Contact Us</a></li>
            </ol>
          </nav>
          <div className="legal__body">
            <section className="legal__section" id="acceptance">
              <h2>1. Acceptance of Terms</h2>
              <p>By accessing or using the Services, you acknowledge that you have read, understood, and agree to be bound by these Terms and our Privacy Policy. If you do not agree, you may not use the Services.</p>
              <p>We may update these Terms from time to time. Continued use after changes constitutes acceptance of the new Terms.</p>
            </section>
            <section className="legal__section" id="eligibility">
              <h2>2. Eligibility</h2>
              <p>You must be at least 18 years old (or the age of majority in your jurisdiction) and have the legal capacity to enter into a binding contract. By using the Services, you represent and warrant that you meet these requirements.</p>
            </section>
            <section className="legal__section" id="accounts">
              <h2>3. Accounts & Security</h2>
              <p>To access certain features, you must create an account. You agree to:</p>
              <ul>
                <li>Provide accurate, complete, and current information.</li>
                <li>Keep your login credentials (email, PIN, 2FA codes) confidential.</li>
                <li>Notify us immediately of any unauthorized access.</li>
                <li>Accept responsibility for all activity under your account.</li>
              </ul>
              <p>We may suspend or terminate accounts that violate these Terms.</p>
            </section>
            <section className="legal__section" id="services">
              <h2>4. Our Services</h2>
              <p>Daili provides financial wellness and business management tools, including but not limited to:</p>
              <ul>
                <li><strong>Daili Savings:</strong> Goal-based savings, expense tracking, budgeting, automated savings.</li>
                <li><strong>Daili Regista:</strong> Sales register, expense tracking, inventory, credit management, levy reports.</li>
                <li><strong>VTU & Data:</strong> Airtime and data bundle purchases.</li>
                <li><strong>Dailibly School:</strong> Digital skills education and career support.</li>
              </ul>
              <p>We operate on a <strong>non-custodial basis</strong>. Your funds are held in virtual accounts issued by our regulated banking partners, in your name. Daili does not hold, custody, or commingle user funds.</p>
            </section>
            <section className="legal__section" id="payments">
              <h2>5. Payments & Fees</h2>
              <p>Certain Services may involve fees (e.g., transaction fees, withdrawal fees, subscription fees). Fees are disclosed before you confirm any transaction. We reserve the right to change fees with reasonable notice.</p>
              <p>All payments are processed through our regulated payment partners (Paystack, Flutterwave, Monnify). Daili does not directly process or store card details.</p>
            </section>
            <section className="legal__section" id="user-content">
              <h2>6. User Content</h2>
              <p>You retain ownership of content you submit (business data, inventory records, etc.). By submitting content, you grant us a license to use, store, and process it solely to provide the Services.</p>
              <p>You are responsible for your content's accuracy and legality.</p>
            </section>
            <section className="legal__section" id="ip">
              <h2>7. Intellectual Property</h2>
              <p>The Services, including all software, design, trademarks, and content (excluding your User Content), are owned by Daili Technologies Limited or our licensors. You may not copy, modify, distribute, or reverse-engineer any part of the Services without permission.</p>
            </section>
            <section className="legal__section" id="prohibited">
              <h2>8. Prohibited Conduct</h2>
              <p>You agree not to:</p>
              <ul>
                <li>Use the Services for illegal activities or fraud.</li>
                <li>Attempt to gain unauthorized access to systems or data.</li>
                <li>Interfere with the Services' security or performance.</li>
                <li>Harass, threaten, or harm other users or our team.</li>
                <li>Use automated scripts to scrape or stress-test the Services.</li>
              </ul>
            </section>
            <section className="legal__section" id="disclaimers">
              <h2>9. Disclaimers</h2>
              <p>The Services are provided "as is" and "as available" without warranties of any kind, express or implied. We do not guarantee uninterrupted, error-free, or secure access. We disclaim all implied warranties including merchantability, fitness for a particular purpose, and non-infringement.</p>
            </section>
            <section className="legal__section" id="limitation">
              <h2>10. Limitation of Liability</h2>
              <p>To the maximum extent permitted by law, Daili Technologies Limited shall not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of profits, data, or goodwill, arising from your use of the Services. Our total liability shall not exceed the greater of (a) fees you paid in the 12 months prior to the claim, or (b) ₦10,000.</p>
            </section>
            <section className="legal__section" id="termination">
              <h2>11. Termination</h2>
              <p>You may close your account at any time. We may suspend or terminate your access for material breach of these Terms, with notice where practicable. Sections 7, 9, 10, 11, and 12 survive termination.</p>
            </section>
            <section className="legal__section" id="governing-law">
              <h2>12. Governing Law & Disputes</h2>
              <p>These Terms are governed by the laws of the Federal Republic of Nigeria. Any dispute shall be resolved through binding arbitration in Lagos, Nigeria, under the Arbitration and Mediation Act 2023. Class actions are waived.</p>
            </section>
            <section className="legal__section" id="changes">
              <h2>13. Changes to Terms</h2>
              <p>We may modify these Terms at any time. Material changes will be communicated via email or in-app notification at least 30 days before taking effect. Continued use constitutes acceptance.</p>
            </section>
            <section className="legal__section" id="contact">
              <h2>14. Contact Us</h2>
              <div className="legal__contact">
                <p><strong>Daili Technologies Limited</strong></p>
                <p>RC 9610035</p>
                <p>Email: support@dailiteam.com</p>
                <p>Phone: 08130921685</p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}