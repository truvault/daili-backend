import React from 'react';
import { Link } from 'react-router-dom';

// Vite asset imports
import heroImg from '../../assets/images/hero.jpg';
import whoWeAreImg from '../../assets/images/who-we-are.jpg';
import founderRichmanImg from '../../assets/images/founder-richman.jpg';
import founderAyoImg from '../../assets/images/founder-ayo.jpg';
import bannerImg from '../../assets/images/banner.jpg';
import savingsScreenImg from '../../assets/images/savings-screen.jpg';
import registaScreenImg from '../../assets/images/regista-screen.jpg';
import humanNeedsImg from '../../assets/images/human-needs.jpg';
import appScreensImg from '../../assets/images/app-screens.jpg';

export default function LandingPage() {
  return (
    <>
      {/* ===== HERO ===== */}
      <section className="hero" id="top">
        <div className="hero__blob hero__blob--1" aria-hidden="true"></div>
        <div className="hero__blob hero__blob--2" aria-hidden="true"></div>
        <div className="container hero__inner">
          <div className="hero__copy">
            <h1>Live Smarter Life <span>with Daili</span></h1>
            <p>From financial wellness and business health to asset security and safe credit control, Daili brings everything together in one intelligent platform designed for everyday Africans.</p>
            <div className="hero__cta">
              <Link to="/register" className="btn btn--green">Own a Free Account Today</Link>
            </div>
          </div>
          <div className="hero__art" aria-hidden="true">
            <div className="hero__card hero__card--top">
              <div className="phone-chip">
                <div className="phone-chip__icon">📱</div>
                <div>
                  <strong>Daili</strong>
                  <span>Save. Track. Live Smarter.</span>
                </div>
              </div>
            </div>
            <img className="hero__illustration" src={heroImg} alt="Woman holding a phone with the Daili app open" loading="eager" />
          </div>
        </div>
      </section>

      {/* ===== WHO WE ARE ===== */}
      <section className="who" id="about">
        <div className="container">
          <span className="eyebrow eyebrow--center">Our Story</span>
          <h2 className="section-title section-title--center">Who <span className="text-green">We</span> Are</h2>

          <div className="who__grid">
            <div className="who__media">
              <div className="who__media-frame">
                <img src={whoWeAreImg} alt="Daili Technologies team member at the office" loading="lazy" />
              </div>
            </div>
            <div className="who__copy">
              <h3>Technology That <span className="text-green">Understands</span> Real Life</h3>
              <p>At Daili Technologies Limited, we asked one simple question: "What do everyday Nigerians truly need?" The answer was clear. People need less financial pressure, healthier businesses, and a more secure future. That's why we build simple, AI-powered software that helps individuals and businesses make better financial decisions, improve business performance, and build long-term confidence.</p>
              <p>We don't just create apps — we create solutions and technology that improves everyday living. With a non-custodial operation, and a cross section of regulated infrastructure partners, we ensure secured, safe and fast services to all our customers.</p>
              <Link to="/app" className="btn btn--green">Get Started</Link>
            </div>
          </div>

          <div className="reg-strip">
            <p>Daili Technologies Limited is duly registered with the Corporate Affairs Commission (CAC), Nigeria — RC 9610035, incorporated 13 June 2026 as a Private Company Limited by Shares.</p>
          </div>
        </div>
      </section>

      {/* ===== LEADERSHIP ===== */}
      <section className="leadership">
        <div className="container">
          <span className="eyebrow eyebrow--center">Leadership</span>
          <h2 className="section-title section-title--center">Who's Building <span className="text-green">Daili</span></h2>

          <div className="leadership__grid">
            <div className="leader-card">
              <img src={founderRichmanImg} alt="Richman Emmanuel Mkpang, Founder of Daili Technologies Limited" className="leader-card__img" />
              <div className="leader-card__body">
                <h3>Richman Emmanuel Mkpang</h3>
                <span className="leader-card__role">Founder</span>
                <p>A product designer with over two decades of experience across design, business development, and consumer value development — the vision behind Daili's product ecosystem.</p>
              </div>
            </div>
            <div className="leader-card">
              <img src={founderAyoImg} alt="Ayo George Okafor, Co-Founder of Daili Technologies Limited" className="leader-card__img" />
              <div className="leader-card__body">
                <h3>Ayo George Okafor</h3>
                <span className="leader-card__role">Co-Founder</span>
                <p>A seasoned software engineer with top-industry experience spanning more than a decade, leading the engineering behind Daili's platform.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== SAVE TRACK RECHARGE BANNER ===== */}
      <section className="banner">
        <div className="banner__bg" aria-hidden="true"></div>
        <div className="container banner__inner">
          <div className="banner__copy">
            <h2>Save, Track, Recharge <span className="text-green">& More All-in-One Place</span></h2>
            <p>Reduce financial pressure, manage your business with confidence, and protect what matters most — all from one intelligent platform designed to help you live, work, and grow better.</p>
          </div>
          <div className="banner__art">
            <img src={bannerImg} alt="Market trader who uses Daili to manage her business" loading="lazy" />
          </div>
        </div>
      </section>

      {/* ===== PRODUCT CARDS ===== */}
      <section className="cards">
        <div className="container cards__grid">
          <div className="card" id="daili-savings">
            <div className="card__icon card__icon--green" aria-hidden="true">🐖</div>
            <h3>Daili Savings</h3>
            <p>Save daily, weekly, or monthly for your big day with trackable behaviour to defeat financial pressure.</p>
            <Link to="/app" className="tag tag--green">Start with less</Link>
          </div>
          <div className="card" id="daili-regista">
            <div className="card__icon card__icon--pink" aria-hidden="true">📋</div>
            <h3>Daili Regista</h3>
            <p>Business health tracker for market traders. Log sales, expenses, stock, credit and levy reports.</p>
            <Link to="/app" className="tag tag--pink">Business health</Link>
          </div>
          <div className="card" id="vtu-data">
            <div className="card__icon card__icon--yellow" aria-hidden="true">💳</div>
            <h3>VTU & Data</h3>
            <p>Buy airtime and data bundles for all networks instantly. Recharge yourself or send to others, without ever losing connection.</p>
            <Link to="/app" className="tag tag--yellow">Instant delivery</Link>
          </div>
        </div>
        <div className="container cards__cta">
          <Link to="/register" className="btn btn--green">Own a Free Account Today</Link>
        </div>
      </section>

      {/* ===== PRODUCTS INTRO ===== */}
      <section className="products-intro" id="products">
        <div className="container">
          <span className="eyebrow eyebrow--center eyebrow--light">Seamless Integration</span>
          <h2 className="section-title section-title--center section-title--light">Our <span className="text-green">Products</span></h2>
          <p className="products-intro__sub">Everything works together under one Daili account.</p>
        </div>
      </section>

      {/* ===== SAVINGS FEATURE ===== */}
      <section className="feature">
        <div className="container feature__grid">
          <div className="feature__media">
            <img src={savingsScreenImg} alt="Daili Savings app home screen showing balance and savings goals" loading="lazy" />
            <div className="feature__badge">
              <span className="feature__badge-title">Features</span>
              <ul>
                <li>Savings Goals</li>
                <li>Expense Tracking</li>
                <li>Smart Budgeting</li>
                <li>AI Payments</li>
                <li>Airtime & Data</li>
                <li>Goal Tracking</li>
                <li>AI Money Tips</li>
              </ul>
              <Link to="/app" className="tag tag--green">Start with less</Link>
            </div>
          </div>
          <div className="feature__copy">
            <h3>Financial Wellness <span className="text-green">Made Simple</span></h3>
            <p className="feature__lead">Plan smarter. Save consistently. Spend wisely.</p>
            <p>Daili Savings helps you develop healthier financial habits through intelligent savings goals, budgeting tools, expense tracking, digital payments, and financial insights that reduce everyday money pressure.</p>
            <Link to="/register" className="btn btn--green">Get Started</Link>
          </div>
        </div>
      </section>

      {/* ===== REGISTA FEATURE ===== */}
      <section className="feature feature--alt">
        <div className="container">
          <h3 className="feature__heading-center">The Business Health <span className="text-green">Tracker</span> That Never Leaves You Behind.</h3>
          <div className="feature__grid feature__grid--reverse">
            <div className="feature__copy">
              <h4>Know your business. <span className="text-green">Grow your business.</span></h4>
              <p>Designed specifically for market traders, small businesses, artisans, and entrepreneurs, Daili Regista simplifies daily business management without requiring accounting knowledge. With Daili Regista you no longer waste time or lose track of a customer credit, or have to worry about your business data and help you track your progress in real time.</p>
              <Link to="/register" className="btn btn--green">Get Started Today</Link>
            </div>
            <div className="feature__media">
              <img src={registaScreenImg} alt="Daili Regista app screen showing business overview and recent sales" loading="lazy" />
              <div className="feature__badge">
                <span className="feature__badge-title">Features</span>
                <ul>
                  <li>Daily Sales Register</li>
                  <li>Expense Tracking</li>
                  <li>Stock Management</li>
                  <li>Sales Credit Control</li>
                  <li>Customer Record</li>
                  <li>Expenses Health Score</li>
                  <li>Market Levy Report</li>
                  <li>AI Business Insight, VTU ETC</li>
                </ul>
                <Link to="/app" className="tag tag--pink">Business health</Link>
              </div>
            </div>
          </div>
          <ul className="pillrow">
            <li>✔ Market Traders</li>
            <li>✔ POS Agents</li>
            <li>✔ Restaurant/Buka</li>
            <li>✔ Fashion Designers</li>
            <li>✔ Retail Shops</li>
            <li>✔ Pharmacies</li>
            <li>✔ Beauty Salons</li>
            <li>✔ Artisans</li>
            <li>✔ SMEs</li>
          </ul>
        </div>
      </section>

      {/* ===== BUILT AROUND HUMAN NEEDS ===== */}
      <section className="human">
        <div className="container">
          <h2 className="section-title section-title--center section-title--light">Built Around Real <span className="text-green">Human</span> Needs. Satisfying <span className="text-green">2.2k Users</span> Everyday</h2>
          <div className="human__grid">
            <div className="human__media">
              <img src={humanNeedsImg} alt="Barber showing a customer his Daili app balance in a Port Harcourt barbershop" loading="lazy" />
            </div>
            <div className="human__copy">
              <p>Unlike traditional software, Daili was <span className="text-green">designed specifically for the everyday realities</span> of Nigerians and Africans.</p>
              <p>We help you reduce financial pressure, build healthy money habits, run healthier businesses, protect valuable assets, access AI-powered insights, prepare for the future — everything, works together inside one ecosystem and build an unforgettable experience with your customers and you.</p>
              <Link to="/register" className="btn btn--green">Own a Free Account Today</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===== HOW IT WORKS ===== */}
      <section className="how">
        <div className="container">
          <h2 className="section-title section-title--center">How its <span className="text-green">Works</span></h2>
          <div className="how__grid">
            <div className="how__step">
              <span className="how__num how__num--purple">1</span>
              <p>Create your Daili Account for free.</p>
            </div>
            <div className="how__step">
              <span className="how__num how__num--green">2</span>
              <p>Get verified and choose your product.</p>
            </div>
            <div className="how__step">
              <span className="how__num how__num--purple">3</span>
              <p>Get assigned a free account and start saving or managing your business.</p>
            </div>
            <div className="how__step">
              <span className="how__num how__num--green">4</span>
              <p>Now you're done, go ahead and see your life and business grow.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== DOWNLOAD APP ===== */}
      <section className="download">
        <div className="container download__grid">
          <div className="download__art">
            <img src={appScreensImg} alt="Daili Savings and Daili Regista app screens side by side" loading="lazy" />
          </div>
          <div className="download__copy">
            <h2>Download Daili <span className="text-green">Mobile App</span></h2>
            <p>One Daili App, multiple solutions working across different devices. It's seamless, secure, safe and Satisfying for achieving personal and business dreams or goals.</p>
            <ul className="checklist">
              <li>✔ Superfast and User language friendly</li>
              <li>✔ 100% Humanized, Security Guaranted</li>
              <li>✔ No Unnecessary Charges</li>
            </ul>
            <div className="download__badges">
              <a href="#" className="store-badge">▶ Google Play</a>
              <a href="#" className="store-badge">🍎 App Store</a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}