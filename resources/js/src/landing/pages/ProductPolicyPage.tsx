import React from 'react';
import { Link } from 'react-router-dom';

export default function ProductPolicyPage() {
  return (
    <div className="legal">
      <div className="container">
        <div className="legal__header">
          <span className="legal__eyebrow">Product Policy</span>
          <h1>Product Policy</h1>
          <p className="legal__updated">Last updated: June 2026</p>
        </div>
        <div className="legal__intro">
          This policy outlines the terms specific to each Daili product. General Terms of Service and Privacy Policy also apply.
        </div>
        <div className="legal__layout">
          <nav className="legal__toc" aria-label="Table of contents">
            <h2>Contents</h2>
            <ol>
              <li><a href="#savings">Daili Savings</a></li>
              <li><a href="#regista">Daili Regista</a></li>
              <li><a href="#vtu">VTU & Data</a></li>
              <li><a href="#assetpady">Daili AssetPady (Coming Soon)</a></li>
              <li><a href="#dailibly">Dailibly School</a></li>
              <li><a href="#general">General Product Terms</a></li>
            </ol>
          </nav>
          <div className="legal__body">
            <section className="legal__section" id="savings">
              <h2>1. Daili Savings</h2>
              <h3>What It Is</h3>
              <p>A goal-based savings platform with automated contributions, expense tracking, budgeting, and financial insights.</p>
              <h3>How Your Money Works</h3>
              <ul>
                <li>Funds are held in a virtual account issued by our regulated banking partners (Wema Bank, Providus Bank, etc.).</li>
                <li>The account is in your name with your BVN. Daili does not custody funds.</li>
                <li>Deposits are protected by NDIC insurance up to ₦500,000.</li>
              </ul>
              <h3>Fees</h3>
              <ul>
                <li>Account opening: Free</li>
                <li>Deposits: Free</li>
                <li>Withdrawals: Free (standard), ₦10 for instant to other banks</li>
                <li>Auto-save: Free</li>
              </ul>
              <h3>Limits</h3>
              <ul>
                <li>Daily deposit limit: ₦1,000,000 (Tier 1 KYC), ₦5,000,000 (Tier 2)</li>
                <li>Maximum balance: ₦10,000,000 (Tier 1), ₦50,000,000 (Tier 2)</li>
              </ul>
              <h3>Interest & Returns</h3>
              <p>Savings goals may earn interest based on partner bank rates. Rates vary and are not guaranteed. Current rates displayed in-app.</p>
            </section>
            <section className="legal__section" id="regista">
              <h2>2. Daili Regista</h2>
              <h3>What It Is</h3>
              <p>A business health tracker for market traders and SMEs: sales register, expense tracking, inventory, credit management, levy reports, and AI insights.</p>
              <h3>Data Ownership</h3>
              <p>All business data you enter belongs to you. You can export CSV/PDF anytime. We do not share your business data with third parties.</p>
              <h3>Credit Book</h3>
              <ul>
                <li>Record credit sales with customer name, amount, due date.</li>
                <li>Automated reminders via WhatsApp/SMS (requires customer phone).</li>
                <li>Daili is not a party to credit agreements. Collection is your responsibility.</li>
              </ul>
              <h3>Levy Reports</h3>
              <p>Generate market levy receipts and incident logs. These are for your records; Daili does not remit levies on your behalf.</p>
              <h3>Fees</h3>
              <p>Core features: Free. Premium features (advanced AI insights, multi-device sync, team access) may require subscription.</p>
            </section>
            <section className="legal__section" id="vtu">
              <h2>3. VTU & Data</h2>
              <h3>What It Is</h3>
              <p>Instant airtime and data bundle purchases for all Nigerian networks (MTN, Airtel, Glo, 9mobile).</p>
              <h3>Transaction Terms</h3>
              <ul>
                <li>Transactions are final once confirmed. No refunds for successful deliveries.</li>
                <li>Failed transactions are automatically reversed within 24 hours.</li>
                <li>Daily limit: ₦500,000 (Tier 1), ₦2,000,000 (Tier 2).</li>
              </ul>
              <h3>Pricing</h3>
              <p>We pass through network rates with a small margin (displayed before confirmation). No hidden fees.</p>
            </section>
            <section className="legal__section" id="assetpady">
              <h2>4. Daili AssetPady (Coming Soon)</h2>
              <p>Asset management for SMEs: register, track, depreciate, and maintain business assets. Policy to be published at launch.</p>
            </section>
            <section className="legal__section" id="dailibly">
              <h2>5. Dailibly School of Digital Engineering</h2>
              <h3>What It Is</h3>
              <p>Project-based digital skills training: Software Engineering, Product Design, Data Analysis, DevOps.</p>
              <h3>Enrollment</h3>
              <ul>
                <li>Application-based cohorts with prerequisites.</li>
                <li>Scholarships available for high-potential candidates.</li>
              </ul>
              <h3>Certification</h3>
              <p>Completion certificates issued for graduates. Not accredited by NUC — focused on employable skills.</p>
              <h3>Career Support</h3>
              <p>CV reviews, mock interviews, internship referrals for top performers. Employment not guaranteed.</p>
            </section>
            <section className="legal__section" id="general">
              <h2>6. General Product Terms</h2>
              <h3>Availability</h3>
              <p>We strive for 99.9% uptime. Scheduled maintenance announced 48 hours in advance.</p>
              <h3>Updates</h3>
              <p>We may add, modify, or retire features. Material changes notified 30 days prior.</p>
              <h3>Beta Features</h3>
              <p>Features labeled "Beta" are provided as-is without SLA. Feedback welcome.</p>
              <h3>API Access</h3>
              <p>Public API not currently available. Contact us for partnership inquiries.</p>
              <h3>Support</h3>
              <div className="legal__contact">
                <p>Email: support@daililife.site</p>
                <p>Phone: 08130921685</p>
                <p>WhatsApp: <a href="https://chat.whatsapp.com/ENbMnULy7sW7q1gzW3ODGU">Community</a></p>
                <p>Hours: Mon–Fri 9am–6pm WAT</p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}