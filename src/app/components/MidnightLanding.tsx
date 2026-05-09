'use client';

import React from 'react';
import Link from 'next/link';
import '../midnight-styles.css';

export default function MidnightLanding() {
  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-[#ebebeb] selection:bg-[#FF6B50] selection:text-white overflow-x-hidden">
      {/* Top Navigation */}
      <nav className="midnight-nav">
        <div className="nav-left">
          <Link href="/" className="nav-logo" style={{ overflow: 'hidden' }}>
            <img src="/revunk.png" alt="Revunk" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </Link>
          
          <div className="nav-menu">
            <a href="#" onClick={(e) => { e.preventDefault(); scrollToSection('hero'); }}>
              Home
            </a>
            <a href="#" onClick={(e) => { e.preventDefault(); scrollToSection('benefits'); }}>
              About
            </a>
            <a href="#" onClick={(e) => { e.preventDefault(); scrollToSection('work'); }}>
              Our Work
            </a>
            <a href="#" onClick={(e) => { e.preventDefault(); scrollToSection('contact'); }}>
              Contact
            </a>
          </div>
        </div>

        <div className="nav-right">
          <a href="#" className="nav-journal">
            Our journal
          </a>
          <Link href="/auth" className="nav-cta">
            Get started
          </Link>
        </div>
      </nav>

      {/* Floating Bottom Navigation */}
      <div className="floating-nav">
        <div className="floating-nav-group">
          <button className="floating-nav-btn" title="Dashboard">
            <span>⊞</span>
          </button>
          <button className="floating-nav-btn" title="Global">
            <span>🌐</span>
          </button>
          <button className="floating-nav-btn" title="Mobile">
            <span>📱</span>
          </button>
          <button className="floating-nav-btn" title="Services">
            <span>📦</span>
          </button>
          <button className="floating-nav-btn" title="Announcements">
            <span>📢</span>
          </button>
        </div>
        <a href="#contact" className="floating-contact-btn">
          Contact
        </a>
      </div>

      {/* Hero Section */}
      <header id="hero" className="hero">
        <div className="hero::before"></div>

        <div className="hero-content">
          <h1 className="hero-title">
            /design
          </h1>
        </div>

        {/* Bottom Left Overlay */}
        <div className="hero-overlay-left group">
          <div className="avatar-stack">
            <img src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150&auto=format&fit=crop" alt="Team member" className="avatar" />
            <img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=150&auto=format&fit=crop" alt="Team member" className="avatar" />
            <img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=150&auto=format&fit=crop" alt="Team member" className="avatar" />
          </div>
          <p className="hero-tagline">
            Designing the<br/>future, today.
          </p>
        </div>

        {/* Bottom Right Overlay */}
        <div className="hero-overlay-right">
          <a href="mailto:hello@revunk.com" className="hero-email">
            hello@revunk.com
          </a>
        </div>
      </header>

      {/* Benefits Section */}
      <section id="benefits" className="benefits">
        <div className="benefits-container">
          <div className="benefits-header">
            <div className="benefits-dot"></div>
            <span className="benefits-label">Why launch slow when you can move fast?</span>
          </div>

          <h2 className="benefits-title">
            Clean, scalable design that helps you <span className="muted">ship faster</span> and grow your revenue.
          </h2>

          <div className="benefits-grid">
            {/* Benefit Card 1 */}
            <div className="benefit-card group">
              <div className="benefit-tag">
                Hyper-Growth
              </div>
              
              <div className="mt-auto">
                <h3 className="benefit-heading">
                  Start faster.
                </h3>
                <h3 className="benefit-subheading">
                  Earn sooner.
                </h3>
              </div>
            </div>

            {/* Benefit Card 2 */}
            <div className="benefit-card group" style={{ background: 'linear-gradient(to bottom right, #4F46E5, #7C3AED)' }}>
              <div className="benefit-card-visual">
                <div className="browser-mockup-header">
                  <div className="browser-dot browser-dot-red"></div>
                  <div className="browser-dot browser-dot-yellow"></div>
                  <div className="browser-dot browser-dot-green"></div>
                  <div className="browser-address-bar"></div>
                </div>
                <div className="browser-content">
                  <img src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=1000&auto=format&fit=crop" alt="Dashboard preview" />
                  <div className="browser-overlay"></div>
                  <div className="browser-label">
                    <div className="browser-label-small">Enterprise Edition</div>
                    <div className="browser-label-title">Analytics v4.0</div>
                  </div>
                </div>
              </div>
              <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            </div>
          </div>
        </div>
      </section>

      {/* Work Gallery */}
      <section id="work" className="gallery">
        <div className="gallery-container">
          <div className="gallery-header">
            <h2 className="gallery-title">Selected Work</h2>
            <span className="gallery-volume">Volume 01 — 2024</span>
          </div>

          <div className="gallery-grid">
            {/* Project 1 */}
            <article className="gallery-item group cursor-pointer">
              <div className="gallery-item-image">
                <img src="https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?q=80&w=1000&auto=format&fit=crop" alt="Nebula Project" />
              </div>
              <div className="gallery-item-info">
                <div>
                  <h3 className="gallery-item-title">NEBULA</h3>
                  <p className="gallery-item-category">Brand Identity / AI</p>
                </div>
                <div className="gallery-item-arrow">
                  <span>↗</span>
                </div>
              </div>
            </article>

            {/* Project 2 */}
            <article className="gallery-item group cursor-pointer md:mt-24">
              <div className="gallery-item-image">
                <img src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1000&auto=format&fit=crop" alt="Quantum Project" />
              </div>
              <div className="gallery-item-info">
                <div>
                  <h3 className="gallery-item-title">QUANTUM</h3>
                  <p className="gallery-item-category">Web Design / Fintech</p>
                </div>
                <div className="gallery-item-arrow">
                  <span>↗</span>
                </div>
              </div>
            </article>

            {/* Project 3 */}
            <article className="gallery-item group cursor-pointer">
              <div className="gallery-item-image">
                <img src="https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=1000&auto=format&fit=crop" alt="Echo Project" />
              </div>
              <div className="gallery-item-info">
                <div>
                  <h3 className="gallery-item-title">ECHO</h3>
                  <p className="gallery-item-category">Art Direction / Media</p>
                </div>
                <div className="gallery-item-arrow">
                  <span>↗</span>
                </div>
              </div>
            </article>

            {/* Project 4 */}
            <article className="gallery-item group cursor-pointer md:mt-24">
              <div className="gallery-item-image">
                <img src="https://images.unsplash.com/photo-1550745165-9bc0b252726f?q=80&w=1000&auto=format&fit=crop" alt="Flux Project" />
              </div>
              <div className="gallery-item-info">
                <div>
                  <h3 className="gallery-item-title">FLUX</h3>
                  <p className="gallery-item-category">Development / SaaS</p>
                </div>
                <div className="gallery-item-arrow">
                  <span>↗</span>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Footer / CTA Section */}
      <footer id="contact" className="footer">
        <div className="footer-container">
          
          <div className="footer-left">
            <h2 className="footer-heading">
              LET'S<br />TALK.
            </h2>
            <div className="footer-contact">
              <a href="mailto:hello@revunk.com" className="footer-email">
                hello@revunk.com
              </a>
              <p className="footer-note">
                <span>📍</span>
                Available for worldwide collaborations.
              </p>
            </div>
          </div>

          <div className="footer-social">
            <a href="#" className="social-link" title="Instagram">
              𝕴
            </a>
            <a href="#" className="social-link" title="Twitter">
              𝕿
            </a>
            <a href="#" className="social-link" title="LinkedIn">
              𝕷
            </a>
            <a href="#" className="social-link" title="Website">
              🌐
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <p>&copy; 2024 Revunk. All rights reserved.</p>
          <div className="footer-bottom-links">
            <a href="#">Privacy Policy</a>
            <a href="#">Terms of Service</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
