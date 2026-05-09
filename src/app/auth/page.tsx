'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function AuthPage() {
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Validate input
      if (!email.trim() || !password.trim()) {
        setError('Please fill in all fields');
        setLoading(false);
        return;
      }

      if (password.length < 6) {
        setError('Password must be at least 6 characters');
        setLoading(false);
        return;
      }

      // For now, store auth locally (in production, use proper backend)
      const users = JSON.parse(localStorage.getItem('conecticus_users') || '[]');
      
      if (isSignup) {
        // Check if user exists
        if (users.some((u: any) => u.email === email)) {
          setError('Email already registered');
          setLoading(false);
          return;
        }

        // Create new user
        const newUser = {
          id: `user_${Date.now()}`,
          email,
          password: btoa(password), // Simple encoding (not secure for production!)
          createdAt: new Date().toISOString(),
        };

        users.push(newUser);
        localStorage.setItem('conecticus_users', JSON.stringify(users));
        localStorage.setItem('conecticus_current_user', JSON.stringify(newUser));
        localStorage.setItem('conecticus_auth_token', newUser.id);

        // Redirect to onboarding
        router.push('/onboard');
      } else {
        // Login
        const user = users.find((u: any) => u.email === email && u.password === btoa(password));
        
        if (!user) {
          setError('Invalid email or password');
          setLoading(false);
          return;
        }

        localStorage.setItem('conecticus_current_user', JSON.stringify(user));
        localStorage.setItem('conecticus_auth_token', user.id);

        // Check if user has completed onboarding
        const rawProfile = localStorage.getItem(`conecticus_profiles_${user.id}`);
        const parsedProfile = rawProfile ? JSON.parse(rawProfile) : null;
        const hasCompleteOnboarding = Boolean(
          parsedProfile &&
          typeof parsedProfile.companyName === 'string' && parsedProfile.companyName.trim() &&
          typeof parsedProfile.website === 'string' && parsedProfile.website.trim()
        );

        if (hasCompleteOnboarding) {
          router.push('/dashboard');
        } else {
          router.push('/onboard');
        }
      }
    } catch (err) {
      setError('Something went wrong. Please try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: '#050505',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
    }}>
      {/* Background gradient */}
      <div style={{
        position: 'fixed',
        inset: 0,
        background: 'radial-gradient(circle at center, #1a1a1a 0%, #050505 70%)',
        opacity: 0.6,
        zIndex: 0,
      }} />

      <div style={{
        position: 'relative',
        zIndex: 1,
        width: '100%',
        maxWidth: '420px',
      }}>
        {/* Logo */}
        <div style={{
          textAlign: 'center',
          marginBottom: '48px',
        }}>
          <Link href="/" style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '48px',
            height: '48px',
            background: 'white',
            borderRadius: '8px',
            textDecoration: 'none',
            transition: 'transform 150ms ease-out',
            marginBottom: '24px',
            overflow: 'hidden',
          }}>
            <img src="/revunk.png" alt="Revunk" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </Link>
          <h1 style={{
            fontSize: '32px',
            fontWeight: '700',
            color: '#ebebeb',
            marginBottom: '12px',
          }}>
            {isSignup ? 'Create Account' : 'Welcome Back'}
          </h1>
          <p style={{
            color: '#888888',
            fontSize: '14px',
          }}>
            {isSignup 
              ? 'Sign up to start creating amazing content' 
              : 'Sign in to your account'}
          </p>
        </div>

        {/* Auth Form */}
        <form onSubmit={handleSubmit} style={{
          background: 'rgba(17, 17, 17, 0.8)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '16px',
          padding: '32px',
        }}>
          {/* Email Input */}
          <div style={{ marginBottom: '24px' }}>
            <label style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: '600',
              color: '#a1a1aa',
              marginBottom: '8px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}>
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={{
                width: '100%',
                padding: '12px 16px',
                background: '#0a0a0c',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '8px',
                color: '#ebebeb',
                fontSize: '14px',
                fontFamily: 'inherit',
                transition: 'all 150ms ease-out',
                outline: 'none',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255, 107, 80, 0.5)';
                e.currentTarget.style.background = '#111116';
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
                e.currentTarget.style.background = '#0a0a0c';
              }}
            />
          </div>

          {/* Password Input */}
          <div style={{ marginBottom: '24px' }}>
            <label style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: '600',
              color: '#a1a1aa',
              marginBottom: '8px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{
                width: '100%',
                padding: '12px 16px',
                background: '#0a0a0c',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '8px',
                color: '#ebebeb',
                fontSize: '14px',
                fontFamily: 'inherit',
                transition: 'all 150ms ease-out',
                outline: 'none',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255, 107, 80, 0.5)';
                e.currentTarget.style.background = '#111116';
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
                e.currentTarget.style.background = '#0a0a0c';
              }}
            />
          </div>

          {/* Error Message */}
          {error && (
            <div style={{
              marginBottom: '24px',
              padding: '12px 16px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '8px',
              color: '#fca5a5',
              fontSize: '13px',
            }}>
              {error}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '12px 16px',
              background: loading ? '#666666' : '#FF6B50',
              color: 'black',
              border: 'none',
              borderRadius: '8px',
              fontWeight: '600',
              fontSize: '14px',
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 150ms ease-out',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              opacity: loading ? 0.7 : 1,
            }}
            onMouseEnter={(e) => {
              if (!loading) e.currentTarget.style.background = '#E55A40';
            }}
            onMouseLeave={(e) => {
              if (!loading) e.currentTarget.style.background = '#FF6B50';
            }}
          >
            {loading ? 'Processing...' : isSignup ? 'Create Account' : 'Sign In'}
          </button>

          {/* Toggle Auth Mode */}
          <div style={{
            marginTop: '20px',
            textAlign: 'center',
            fontSize: '14px',
            color: '#888888',
          }}>
            {isSignup ? 'Already have an account? ' : "Don't have an account? "}
            <button
              type="button"
              onClick={() => {
                setIsSignup(!isSignup);
                setError('');
              }}
              style={{
                background: 'none',
                border: 'none',
                color: '#FF6B50',
                cursor: 'pointer',
                fontWeight: '600',
                textDecoration: 'none',
                transition: 'color 150ms ease-out',
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = '#E55A40'}
              onMouseLeave={(e) => e.currentTarget.style.color = '#FF6B50'}
            >
              {isSignup ? 'Sign In' : 'Sign Up'}
            </button>
          </div>
        </form>

        {/* Back to Landing */}
        <div style={{
          textAlign: 'center',
          marginTop: '32px',
        }}>
          <Link href="/" style={{
            color: '#888888',
            fontSize: '13px',
            textDecoration: 'none',
            transition: 'color 150ms ease-out',
          }}
          onMouseEnter={(e) => e.currentTarget.style.color = '#ebebeb'}
          onMouseLeave={(e) => e.currentTarget.style.color = '#888888'}
          >
            ← Back to Landing
          </Link>
        </div>
      </div>
    </div>
  );
}
