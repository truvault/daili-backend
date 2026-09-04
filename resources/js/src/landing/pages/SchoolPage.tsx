import React from 'react';
import { Link } from 'react-router-dom';

export default function SchoolPage() {
  return (
    <>
      <section className="school-hero">
        <div className="container">
          <span className="legal__eyebrow" style={{ color: 'var(--green-400)' }}>Dailibly School of Digital Engineering</span>
          <h1>Learn Skills That <span className="text-green">Pay</span></h1>
          <p className="school-hero__tagline">Project-based training. Mentor-guided. Career-focused.</p>
          <p className="school-hero__desc">Dailibly equips you with the practical digital skills employers actually want — software engineering, product design, data analysis, and DevOps. Build real projects. Get expert feedback. Access our hiring network.</p>
          <div style={{ marginTop: '28px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <Link to="/register" className="btn btn--green">Apply Now</Link>
            <Link to="/school-policy" className="btn btn--pill" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)' }}>View Policy</Link>
          </div>
        </div>
      </section>

      <section className="school-section">
        <div className="container">
          <div className="school-section__head">
            <h2>Our Tracks</h2>
            <p>Each track is designed around industry demands, not academic theory. You'll graduate with a portfolio, not just a certificate.</p>
          </div>
          <div className="mentor-grid">
            <div className="mentor-card">
              <div className="mentor-card__icon">💻</div>
              <h3>Software Engineering</h3>
              <p>Full-stack development with React, Node.js, TypeScript, and PostgreSQL. Build and deploy production-ready applications.</p>
            </div>
            <div className="mentor-card">
              <div className="mentor-card__icon">🎨</div>
              <h3>Product Design</h3>
              <p>UI/UX design, design systems, user research, and Figma mastery. Create intuitive, accessible digital experiences.</p>
            </div>
            <div className="mentor-card">
              <div className="mentor-card__icon">📊</div>
              <h3>Data Analysis</h3>
              <p>SQL, Python, Tableau/Power BI, and statistical thinking. Turn raw data into business decisions.</p>
            </div>
            <div className="mentor-card">
              <div className="mentor-card__icon">☁️</div>
              <h3>DevOps & Cloud</h3>
              <p>Docker, Kubernetes, CI/CD, AWS/GCP. Automate infrastructure and deploy with confidence.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="school-section school-section--alt">
        <div className="container">
          <div className="school-section__head">
            <h2>How It Works</h2>
            <p>A structured path from zero to hireable.</p>
          </div>
          <div className="mentor-grid">
            <div className="mentor-card">
              <div className="mentor-card__icon">1️⃣</div>
              <h3>Apply & Get Matched</h3>
              <p>Submit your application. We assess fit and match you to the right track and cohort.</p>
            </div>
            <div className="mentor-card">
              <div className="mentor-card__icon">2️⃣</div>
              <h3>Learn by Building</h3>
              <p>Weekly projects, not lectures. Mentors review your code/designs. Peer feedback loops.</p>
            </div>
            <div className="mentor-card">
              <div className="mentor-card__icon">3️⃣</div>
              <h3>Build Your Portfolio</h3>
              <p>Capstone project simulating a real client brief. Polished, documented, deployment-ready.</p>
            </div>
            <div className="mentor-card">
              <div className="mentor-card__icon">4️⃣</div>
              <h3>Launch Your Career</h3>
              <p>CV workshop, mock interviews, demo day. Referrals to our hiring partner network.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="school-section">
        <div className="container" style={{ textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
          <h2 style={{ fontSize: 'clamp(24px, 3vw, 32px)', marginBottom: '16px' }}>Ready to Start?</h2>
          <p style={{ color: 'var(--ink-500)', fontSize: '16px', lineHeight: 1.7, marginBottom: '24px' }}>Next cohort starts soon. Limited seats. Scholarships available.</p>
          <Link to="/register" className="btn btn--green">Apply for Free</Link>
        </div>
      </section>
    </>
  );
}