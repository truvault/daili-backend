import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div style={{
      minHeight: '60vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      padding: '40px 24px',
      background: 'var(--paper)',
    }}>
      <h1 style={{ fontSize: '96px', fontWeight: 700, color: 'var(--purple-700)', margin: 0, lineHeight: 1 }}>404</h1>
      <h2 style={{ fontSize: '28px', color: 'var(--ink-900)', margin: '16px 0 8px' }}>Page Not Found</h2>
      <p style={{ color: 'var(--ink-500)', fontSize: '16px', maxWidth: '400px', margin: '0 auto 24px' }}>
        The page you're looking for doesn't exist or has been moved.
      </p>
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
        <Link to="/" className="btn btn--green">Back to Home</Link>
        <Link to="/app" className="btn btn--pill" style={{ background: 'var(--purple-100)', color: 'var(--purple-700)', border: 'none' }}>Go to App</Link>
      </div>
    </div>
  );
}