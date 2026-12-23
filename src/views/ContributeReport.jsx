'use client';

import React, { useState } from 'react';
import { Link } from '../utils/routerCompat';
import { AuthAlert } from '../components/FormElements';

export function Form({ report = false }) {
  const [email, setEmail] = useState('');
  const [resourceTitle, setResourceTitle] = useState('');
  const [details, setDetails] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !resourceTitle.trim() || !details.trim()) {
      setError('Please complete all required fields before submitting.');
      return;
    }
    if (!report && !confirmed) {
      setError('Please confirm ownership or permission to share this material.');
      return;
    }

    setSubmitted(true);
    setEmail('');
    setResourceTitle('');
    setDetails('');
    setConfirmed(false);
  };

  return (
    <div className="auth-page-container">
      <div className="auth-page-card" style={{ maxWidth: '540px' }}>
        <div style={{ marginBottom: '20px' }}>
          <Link to="/" className="back" style={{ marginBottom: '12px' }}>
            ← Back to Home
          </Link>
          <p className="eyebrow">
            {report ? 'COPYRIGHT & TAKEDOWN' : 'CONTRIBUTE RESPONSIBLY'}
          </p>
          <h1 style={{ fontSize: 'clamp(22px, 3vw, 28px)', margin: '4px 0 8px' }}>
            {report ? 'Report a rights concern' : 'Submit original learning material'}
          </h1>
          <p style={{ fontSize: '14px', lineHeight: 1.6, margin: 0 }}>
            {report
              ? 'We review good-faith reports and promptly remove or disable disputed resources.'
              : 'Submissions require ownership confirmation, a clear open license, and review before publication.'}
          </p>
        </div>

        <AuthAlert type="error" message={error} />
        {submitted && (
          <AuthAlert
            type="success"
            message={
              report
                ? 'Thank you. Your rights concern has been logged for review by our moderation team.'
                : 'Submission recorded. Our review team will verify the license and details before indexing.'
            }
          />
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label htmlFor="contrib-email">Your Email Address</label>
            <input
              id="contrib-email"
              required
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="auth-field">
            <label htmlFor="contrib-title">
              {report ? 'Resource URL or Title' : 'Resource Title'}
            </label>
            <input
              id="contrib-title"
              required
              type="text"
              placeholder={report ? 'Paste link or book/course title' : 'e.g. Introduction to Linear Algebra'}
              value={resourceTitle}
              onChange={(e) => setResourceTitle(e.target.value)}
            />
          </div>

          <div className="auth-field">
            <label htmlFor="contrib-details">
              {report ? 'Reason & Supporting Details' : 'Open License & Description'}
            </label>
            <textarea
              id="contrib-details"
              required
              className="ev-textarea"
              placeholder={
                report
                  ? 'Describe the copyright concern and provide reference details...'
                  : 'Specify the license (e.g. CC BY 4.0) and a short summary...'
              }
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>

          {!report && (
            <label
              htmlFor="contrib-confirm"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                fontSize: '13px',
                color: 'var(--ink2)',
                marginBottom: '20px',
                cursor: 'pointer',
                lineHeight: 1.5,
              }}
            >
              <input
                id="contrib-confirm"
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                style={{ marginTop: '3px', accentColor: 'var(--p)', width: '16px', height: '16px', flexShrink: 0 }}
              />
              <span>
                I own the rights or have explicit permission under an open license to share this material.
              </span>
            </label>
          )}

          <button type="submit" className="auth-submit-btn">
            {report ? 'Submit Rights Report' : 'Submit for Review'}
          </button>
        </form>
      </div>
    </div>
  );
}
