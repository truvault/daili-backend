import React from 'react';
import { Link } from 'react-router-dom';

export default function SchoolPolicyPage() {
  return (
    <div className="legal">
      <div className="container">
        <div className="legal__header">
          <span className="legal__eyebrow">School Policy</span>
          <h1>Dailibly School Policy</h1>
          <p className="legal__updated">Last updated: June 2026</p>
        </div>
        <div className="legal__intro">
          This policy governs enrollment, participation, and conduct at Dailibly School of Digital Engineering. By enrolling, you agree to these terms.
        </div>
        <div className="legal__layout">
          <nav className="legal__toc" aria-label="Table of contents">
            <h2>Contents</h2>
            <ol>
              <li><a href="#admission">Admission & Enrollment</a></li>
              <li><a href="#fees">Fees & Scholarships</a></li>
              <li><a href="#curriculum">Curriculum & Assessment</a></li>
              <li><a href="#attendance">Attendance & Participation</a></li>
              <li><a href="#conduct">Code of Conduct</a></li>
              <li><a href="#ip">Intellectual Property</a></li>
              <li><a href="#certification">Certification</a></li>
              <li><a href="#career">Career Support</a></li>
              <li><a href="#withdrawal">Withdrawal & Refunds</a></li>
              <li><a href="#privacy">Data & Privacy</a></li>
              <li><a href="#contact">Contact</a></li>
            </ol>
          </nav>
          <div className="legal__body">
            <section className="legal__section" id="admission">
              <h2>1. Admission & Enrollment</h2>
              <p>Admission is competitive and based on application review. Requirements vary by track but generally include:</p>
              <ul>
                <li>Basic computer literacy.</li>
                <li>Access to a laptop and stable internet.</li>
                <li>Commitment to 15–20 hours/week for the cohort duration.</li>
                <li>English proficiency (course materials in English).</li>
              </ul>
              <p>We reserve the right to deny admission or remove students who do not meet requirements.</p>
            </section>
            <section className="legal__section" id="fees">
              <h2>2. Fees & Scholarships</h2>
              <p>Dailibly operates on a <strong>pay-what-you-can</strong> model with sponsored seats:</p>
              <ul>
                <li><strong>Full Scholarship:</strong> Available for high-potential candidates with financial need. Application required.</li>
                <li><strong>Subsidized:</strong> Reduced fee for students and early-career professionals.</li>
                <li><strong>Full Fee:</strong> Standard rate for those who can afford it.</li>
              </ul>
              <p>Fee amounts published per cohort. No hidden costs. Laptop/internet not provided.</p>
            </section>
            <section className="legal__section" id="curriculum">
              <h2>3. Curriculum & Assessment</h2>
              <ul>
                <li>Project-based: weekly deliverables, not exams.</li>
                <li>Mentor reviews: code/design feedback within 48 hours.</li>
                <li>Peer reviews: structured feedback exercises.</li>
                <li>Capstone: final project simulating real client work.</li>
              </ul>
              <p>Curriculum may be updated between cohorts to reflect industry changes.</p>
            </section>
            <section className="legal__section" id="attendance">
              <h2>4. Attendance & Participation</h2>
              <ul>
                <li>Live sessions: attendance expected; recordings available for 30 days.</li>
                <li>Missed deadlines: 2 grace days per cohort, then project marked late.</li>
                <li>Inactivity {'>'} 14 days without notice may result in removal.</li>
              </ul>
            </section>
            <section className="legal__section" id="conduct">
              <h2>5. Code of Conduct</h2>
              <p>All participants must:</p>
              <ul>
                <li>Be respectful, inclusive, and constructive.</li>
                <li>No harassment, discrimination, or hate speech.</li>
                <li>No plagiarism or submitting others' work as your own.</li>
                <li>No sharing of proprietary cohort materials outside the program.</li>
              </ul>
              <p>Violations may result in warning, temporary suspension, or expulsion without refund.</p>
            </section>
            <section className="legal__section" id="ip">
              <h2>6. Intellectual Property</h2>
              <ul>
                <li><strong>Your work:</strong> You own all projects you create. Daili gets a license to showcase them (with attribution) for marketing.</li>
                <li><strong>Our materials:</strong> Curriculum, slides, mentor feedback are Daili's IP. Not for redistribution.</li>
              </ul>
            </section>
            <section className="legal__section" id="certification">
              <h2>7. Certification</h2>
              <ul>
                <li>Certificate of Completion for graduates who submit all projects and capstone.</li>
                <li>Certificate of Participation for those who complete ≥50% but don't graduate.</li>
                <li>Not accredited by NUC or any government body. Focus is on demonstrable skills.</li>
              </ul>
            </section>
            <section className="legal__section" id="career">
              <h2>8. Career Support</h2>
              <ul>
                <li>CV/portfolio reviews by industry mentors.</li>
                <li>Mock technical/behavioral interviews.</li>
                <li>Demo Day: present capstone to hiring partners.</li>
                <li>Referral network: we introduce top graduates to partner companies.</li>
              </ul>
              <p><strong>Employment is not guaranteed.</strong> Support provided for 6 months post-graduation.</p>
            </section>
            <section className="legal__section" id="withdrawal">
              <h2>9. Withdrawal & Refunds</h2>
              <ul>
                <li>Voluntary withdrawal: notify us in writing. Fees non-refundable after cohort starts.</li>
                <li>Medical/family emergency: pro-rata credit for future cohort (case by case).</li>
                <li>Expulsion for conduct violation: no refund.</li>
              </ul>
            </section>
            <section className="legal__section" id="privacy">
              <h2>10. Data & Privacy</h2>
              <p>Student data handled per our <Link to="/data-protection">Privacy Policy</Link>. Additional protections:</p>
              <ul>
                <li>Application data deleted if not admitted.</li>
                <li>Project work retained for portfolio/alumni showcase (opt-out available).</li>
                <li>Mentor feedback confidential.</li>
              </ul>
            </section>
            <section className="legal__section" id="contact">
              <h2>11. Contact</h2>
              <div className="legal__contact">
                <p>Dailibly School of Digital Engineering</p>
                <p>Daili Technologies Limited (RC 9610035)</p>
                <p>Email: school@daililife.site</p>
                <p>Phone: 08130921685</p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}