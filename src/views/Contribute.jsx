'use client';

import '../styles/auth.css';
import '../styles/mobile.css';
import React, { useState } from 'react';
import { Link } from '../utils/router';
import { AuthAlert } from '../components/FormElements';

export function Form({ report = false }) {
  const [email, setEmail] = useState('');
  const [resourceTitle, setResourceTitle] = useState('');
  const [details, setDetails] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitted(false);

    if (!email.trim() || !resourceTitle.trim() || !details.trim()) {
      setError('Please complete all required fields before submitting.');
      return;
    }
    if (!report && !confirmed) {
      setError('Please confirm ownership or permission to share this material.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/contribute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: report ? 'copyright' : 'contribute',
          email: email.trim(),
          title: resourceTitle.trim(),
          details: details.trim(),
          confirmed,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not submit right now.');
      }
      setSubmitted(true);
      setEmail('');
      setResourceTitle('');
      setDetails('');
      setConfirmed(false);
    } catch (err) {
      setError(err.message || 'Could not submit right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-container">
      <div className="auth-page-card u-c1130cd">
        <div className="u-49f14f8">
          <Link to="/" className="back u-da12f28">
            ← Back to Home
          </Link>
          <p className="eyebrow">
            {report ? 'COPYRIGHT & TAKEDOWN' : 'CONTRIBUTE RESPONSIBLY'}
          </p>
          <h1 className="u-5f52d2f">
            {report ? 'Report a rights concern' : 'Submit original learning material'}
          </h1>
          <p className="u-108c4cf">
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
            <label className="u-6f1f579"
              htmlFor="contrib-confirm"
            >
              <input className="u-74c1075"
                id="contrib-confirm"
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              <span>
                I own the rights or have explicit permission under an open license to share this material.
              </span>
            </label>
          )}

          <button type="submit" className="auth-submit-btn" disabled={loading}>
            {loading ? 'Submitting…' : report ? 'Submit Rights Report' : 'Submit for Review'}
          </button>
        </form>
      </div>
    </div>
  );
}
