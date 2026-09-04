import React from 'react';
import { Outlet } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import '../../landing/styles/landing.css';

export default function LandingLayout() {
  return (
    <div className="landing-layout">
      <Header />
      <main id="main-content" role="main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}