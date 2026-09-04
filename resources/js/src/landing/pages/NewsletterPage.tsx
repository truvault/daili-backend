import React, { useState } from 'react';
import { Link } from 'react-router-dom';

export default function NewsletterPage() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    
    setStatus('submitting');
    try {
      // In production, call your API endpoint
      // await fetch('/api/v1/newsletter/subscribe', { method: 'POST', body: JSON.stringify({ email }) });
      await new Promise(r => setTimeout(r, 1000)); // Simulate API call
      setStatus('success');
      setMessage('Thanks for subscribing! Check your inbox for confirmation.');
      setEmail('');
    } catch {
      setStatus('error');
      setMessage('Something went wrong. Please try again.');
    }
  };

  return (
    <>
      <section className="blog-hero" style={{ padding: '80px 0 60px' }}>
        <div className="container">
          <Link to="/" className="legal__back" style={{ color: 'rgba(255,255,255,0.75)', display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '20px', fontWeight: 600, fontSize: '14px' }}>
            ← Back to Daili
          </Link>
          <span className="legal__eyebrow" style={{ color: 'var(--green-400)' }}>Newsletter</span>
          <h1>Get Smarter With Money</h1>
          <p>Weekly insights on saving, business growth, and financial wellness — written for everyday Nigerians. No spam. Unsubscribe anytime.</p>
          
          <form onSubmit={handleSubmit} className="newsletter-card" style={{ marginTop: '32px', maxWidth: '460px' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
                style={{
                  flex: 1,
                  minWidth: '220px',
                  padding: '14px 18px',
                  borderRadius: '12px',
                  border: '1px solid #efeaff',
                  fontSize: '15px',
                  background: '#fff',
                  color: 'var(--ink-900)',
                  outline: 'none',
                }}
                disabled={status === 'submitting' || status === 'success'}
              />
              <button
                type="submit"
                className="btn btn--green"
                disabled={status === 'submitting' || status === 'success'}
                style={{ whiteSpace: 'nowrap' }}
              >
                {status === 'submitting' ? 'Subscribing...' : 'Subscribe'}
              </button>
            </div>
            {status === 'success' && <p style={{ color: 'var(--green-600)', marginTop: '12px', fontSize: '14px' }}>{message}</p>}
            {status === 'error' && <p style={{ color: '#D85A30', marginTop: '12px', fontSize: '14px' }}>{message}</p>}
            <p className="newsletter-note">By subscribing, you agree to our <Link to="/data-protection" style={{ color: 'var(--green-400)', textDecoration: 'underline' }}>Privacy Policy</Link>.</p>
          </form>
        </div>
      </section>

      <section className="blog-list" style={{ padding: '60px 0 100px' }}>
        <div className="container">
          <h2 style={{ textAlign: 'center', color: 'var(--ink-900)', fontSize: 'clamp(24px, 3vw, 32px)' }}>Recent Editions</h2>
          <div className="blog-grid" style={{ marginTop: '32px' }}>
            <article className="blog-card">
              <div style={{ background: 'linear-gradient(135deg, var(--purple-700), var(--purple-900))', aspectRatio: '16/10', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '32px' }}>💰</div>
              <div className="blog-card__body">
                <span className="blog-card__meta">Money Habits</span>
                <h2 className="blog-card__title">Small Money, Big Goals</h2>
                <p className="blog-card__excerpt">A realistic framework for saving consistently, even when money is tight.</p>
                <Link to="/blog/savings-habits" className="blog-card__link">Read →</Link>
              </div>
            </article>
            <article className="blog-card">
              <div style={{ background: 'linear-gradient(135deg, var(--pink-400), #c2453a)', aspectRatio: '16/10', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '32px' }}>📋</div>
              <div className="blog-card__body">
                <span className="blog-card__meta">Business Management</span>
                <h2 className="blog-card__title">5 Signs You Need a Credit Tracker</h2>
                <p className="blog-card__excerpt">How untracked customer credit quietly costs small business owners money.</p>
                <Link to="/blog/credit-tracking" className="blog-card__link">Read →</Link>
              </div>
            </article>
            <article className="blog-card">
              <div style={{ background: 'linear-gradient(135deg, var(--green-500), var(--green-600))', aspectRatio: '16/10', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '32px' }}>🔐</div>
              <div className="blog-card__body">
                <span className="blog-card__meta">How Daili Works</span>
                <h2 className="blog-card__title">Non-Custodial, Explained</h2>
                <p className="blog-card__excerpt">Exactly where your money sits when you save with Daili, and why that matters.</p>
                <Link to="/blog/non-custodial-safety" className="blog-card__link">Read →</Link>
              </div>
            </article>
          </div>
          <div style={{ textAlign: 'center', marginTop: '40px' }}>
            <Link to="/blog" className="btn btn--pill" style={{ background: 'var(--purple-100)', color: 'var(--purple-700)', border: 'none' }}>View All Posts →</Link>
          </div>
        </div>
      </section>
    </>
  );
}