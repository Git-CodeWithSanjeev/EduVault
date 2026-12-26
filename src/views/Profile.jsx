'use client';

import '../styles/auth.css';
import '../styles/mobile.css';
import React, { useState, useEffect } from 'react';
import { Link } from '../utils/router';
import { useAuth } from '../context/AuthContext';
import { AuthAlert, PasswordInput } from '../components/FormElements';
import { AvatarImage } from '../components/AvatarImage';
import { isStrongPassword } from '../utils/validation';

export function Profile() {
  const { user, logout, updateProfile, updatePassword, deleteAccount } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [avatar, setAvatar] = useState(user?.avatar || '🎓');
  const [grade, setGrade] = useState(user?.grade || 'Class 12 Student');
  const [bio, setBio] = useState(user?.bio || '');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const canChangePassword = Boolean(user && user.provider !== 'google');
  const deleteNeedsPassword = canChangePassword;

  const AVATAR_OPTIONS = [
    // ── 3D Realistic Pixar-Style Avatars ──
    { id: 'pixar-ethan', type: 'img', url: 'https://api.dicebear.com/7.x/big-smile/svg?seed=Ethan&backgroundColor=b6e3f4', label: 'Pixar Boy' },
    { id: 'pixar-sophia', type: 'img', url: 'https://api.dicebear.com/7.x/big-smile/svg?seed=Sophia&backgroundColor=ffd5dc', label: 'Pixar Girl' },
    { id: 'pixar-leo', type: 'img', url: 'https://api.dicebear.com/7.x/big-smile/svg?seed=Leo&backgroundColor=c0aede', label: 'Pixar Genius' },
    { id: 'pixar-maya', type: 'img', url: 'https://api.dicebear.com/7.x/big-smile/svg?seed=Maya&backgroundColor=d1d4f9', label: 'Pixar Scientist' },
    { id: 'pixar-amara', type: 'img', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Amara&backgroundColor=ffdfbf', label: 'Pixar Scholar' },
    { id: 'pixar-jayden', type: 'img', url: 'https://api.dicebear.com/7.x/big-smile/svg?seed=Jayden&backgroundColor=b6e3f4', label: 'Pixar Techie' },
    { id: 'pixar-mia', type: 'img', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Mia&backgroundColor=ffd5dc', label: 'Pixar Artist' },
    { id: 'pixar-noah', type: 'img', url: 'https://api.dicebear.com/7.x/micah/svg?seed=Noah&backgroundColor=ffdfbf', label: 'Pixar Thinker' },
    { id: 'pixar-ava', type: 'img', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Ava&backgroundColor=d1d4f9', label: 'Pixar Graduate' },
    { id: 'pixar-arthur', type: 'img', url: 'https://api.dicebear.com/7.x/micah/svg?seed=Arthur&backgroundColor=c0aede', label: 'Pixar Professor' },
    { id: 'pixar-lucas', type: 'img', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Lucas&backgroundColor=b6e3f4', label: 'Pixar Adventurer' },
    { id: 'pixar-emma', type: 'img', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Emma&backgroundColor=ffd5dc', label: 'Pixar Explorer' },
    { id: 'pixar-zoe', type: 'img', url: 'https://api.dicebear.com/7.x/micah/svg?seed=Zoe&backgroundColor=ffd5dc', label: 'Pixar Champion' },
    { id: 'pixar-kai', type: 'img', url: 'https://api.dicebear.com/7.x/big-smile/svg?seed=Kai&backgroundColor=c0aede', label: 'Pixar Coder' },
    { id: 'pixar-edubot', type: 'img', url: 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=EduVaultBot&backgroundColor=b6e3f4', label: '3D AI Tutor' },
    { id: 'pixar-aura', type: 'img', url: 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=Quantum&backgroundColor=c0aede', label: '3D Cyber Mentor' },

    // ── Classic Student Icons ──
    { id: 'em-grad', type: 'emoji', value: '🎓', label: 'Graduate' },
    { id: 'em-books', type: 'emoji', value: '📚', label: 'Books' },
    { id: 'em-rocket', type: 'emoji', value: '🚀', label: 'Rocket' },
    { id: 'em-laptop', type: 'emoji', value: '💻', label: 'Laptop' },
    { id: 'em-micro', type: 'emoji', value: '🔬', label: 'Science' },
    { id: 'em-art', type: 'emoji', value: '🎨', label: 'Art' },
    { id: 'em-star', type: 'emoji', value: '🌟', label: 'Star' },
    { id: 'em-owl', type: 'emoji', value: '🦉', label: 'Owl' },
    { id: 'em-atom', type: 'emoji', value: '⚛️', label: 'Physics' },
    { id: 'em-trophy', type: 'emoji', value: '🏆', label: 'Trophy' },
  ];

  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [avatarTab, setAvatarTab] = useState('all'); // 'all', '3d', 'icon'

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setAvatar(user.avatar || '🎓');
      setGrade(user.grade || 'Class 12 Student');
      setBio(user.bio || '');
    }
  }, [user]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowAvatarModal(false);
      }
    };
    if (showAvatarModal) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAvatarModal]);

  if (!user) {
    return (
      <div className="profile-container u-6ede5da">
        <h2>Not Authenticated</h2>
        <p>Please log in to view your profile and account settings.</p>
        <Link to="/login" className="auth-submit-btn u-9031cb4">
          Log In Now →
        </Link>
      </div>
    );
  }

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!name.trim()) {
      setError('Name cannot be empty.');
      return;
    }

    setProfileLoading(true);
    try {
      if (typeof updateProfile === 'function') {
        await updateProfile({ name: name.trim(), avatar, bio, grade });
      }
      setSuccess('Profile updated successfully!');
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setProfileLoading(false);
    }
  };

  const filteredAvatars = AVATAR_OPTIONS.filter((opt) => {
    if (avatarTab === '3d') return opt.type === 'img';
    if (avatarTab === 'icon') return opt.type === 'emoji';
    return true;
  });

  return (
    <div className="profile-container u-4b48525">
      <div className="profile-header-card">
        {/* Profile Avatar Circle with Edit Badge & Click Event */}
        <div
          className="profile-avatar-large"
          onClick={() => setShowAvatarModal(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setShowAvatarModal(true);
            }
          }}
          title="Click to edit avatar"
          aria-label="Edit profile avatar"
          role="button"
          tabIndex={0}
        >
          {avatar && typeof avatar === 'string' && avatar.startsWith('http') ? (
            <AvatarImage
              src={avatar}
              alt={user.name}
              size={72}
              className="profile-avatar-img u-61be7c9"
            />
          ) : (
            <span>{avatar || '🎓'}</span>
          )}
          <div className="profile-avatar-hover-overlay" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
            </svg>
          </div>
          <div className="profile-avatar-edit-badge" title="Change Avatar" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
            </svg>
          </div>
        </div>

        <div className="profile-header-info">
          <div className="profile-name-row">
            <h2>{user.name}</h2>
          </div>
          <p className="profile-email">{user.email}</p>
          <small className="profile-joined">Member since {user.joinedDate || 'Recently'}</small>
        </div>
        <button className="profile-logout-btn" onClick={logout}>
          🚪 Sign Out
        </button>
      </div>

      <AuthAlert type="error" message={error} />
      <AuthAlert type="success" message={success} />

      <div className="profile-grid u-6384e36">
        {/* Edit Profile Options */}
        <div className="profile-card">
          <h3 className="u-015a5e7">
            <span>✏️</span> Edit Profile Details
          </h3>
          <form onSubmit={handleProfileSave} className="auth-form" noValidate>
            <div className="auth-field">
              <label htmlFor="edit-name">Display Name</label>
              <input
                id="edit-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                maxLength={60}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="edit-grade">Education Level / Grade</label>
              <select className="u-2989e19"
                id="edit-grade"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
              >
                <option value="Class 9 Student">Class 9 Student</option>
                <option value="Class 10 Student">Class 10 Student</option>
                <option value="Class 11 Student">Class 11 Student</option>
                <option value="Class 12 Student">Class 12 Student</option>
                <option value="Undergraduate / College">Undergraduate / College</option>
                <option value="Postgraduate">Postgraduate</option>
                <option value="Educator / Teacher">Educator / Teacher</option>
                <option value="Lifelong Learner">Lifelong Learner</option>
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="edit-bio">Learning Goal / Bio</label>
              <textarea className="u-85e94fb"
                id="edit-bio"
                rows="3"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share your study goals or subjects of interest..."
                maxLength={300}
              />
            </div>

            <button type="submit" className="auth-submit-btn u-d2c171b" disabled={profileLoading}>
              {profileLoading ? 'Saving Profile…' : '💾 Save Profile Changes'}
            </button>
          </form>
          {canChangePassword && (
            <form
              className="auth-form"
              onSubmit={async (e) => {
                e.preventDefault();
                setError('');
                setSuccess('');
                if (!currentPassword) {
                  setError('Current password is required.');
                  return;
                }
                if (!isStrongPassword(newPassword)) {
                  setError('Password must include both letters and at least one number or special character.');
                  return;
                }
                if (newPassword !== confirmPassword) {
                  setError('Passwords do not match.');
                  return;
                }
                setPasswordLoading(true);
                try {
                  await updatePassword(currentPassword, newPassword);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmPassword('');
                  setSuccess('Password updated successfully.');
                } catch (err) {
                  setError(err.message || 'Could not update password.');
                } finally {
                  setPasswordLoading(false);
                }
              }}
              noValidate
            >
              <h3 className="u-015a5e7">Change Password</h3>
              <div className="auth-field">
                <label htmlFor="current-password">Current Password</label>
                <PasswordInput
                  id="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
              <div className="auth-field">
                <label htmlFor="new-password">New Password</label>
                <PasswordInput
                  id="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
              <div className="auth-field">
                <label htmlFor="confirm-new-password">Confirm New Password</label>
                <PasswordInput
                  id="confirm-new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
              <button type="submit" className="auth-submit-btn" disabled={passwordLoading}>
                {passwordLoading ? 'Updating Password…' : 'Update Password'}
              </button>
            </form>
          )}
          <div className="auth-form">
            <h3 className="u-015a5e7">Delete Account</h3>
            {deleteNeedsPassword ? (
              <div className="auth-field">
                <label htmlFor="delete-account-password">Current Password</label>
                <PasswordInput
                  id="delete-account-password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
            ) : (
              <div className="auth-field">
                <label htmlFor="delete-account-email">Type {user.email} to confirm</label>
                <input
                  id="delete-account-email"
                  type="email"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  placeholder={user.email}
                  autoComplete="off"
                />
              </div>
            )}
            <button
              type="button"
              className="profile-logout-btn"
              disabled={deleteLoading}
              onClick={async () => {
                setError('');
                setSuccess('');
                if (deleteNeedsPassword && !deletePassword) {
                  setError('Current password is required to delete this account.');
                  return;
                }
                if (!deleteNeedsPassword && deleteConfirmation.trim().toLowerCase() !== String(user.email || '').toLowerCase()) {
                  setError('Type your account email to confirm deletion.');
                  return;
                }
                if (!window.confirm('Delete your EduVault account and saved library? This cannot be undone.')) return;
                setDeleteLoading(true);
                try {
                  await deleteAccount({
                    password: deletePassword,
                    confirmation: deleteConfirmation.trim(),
                  });
                } catch (err) {
                  setError(err.message || 'Could not delete the account.');
                } finally {
                  setDeleteLoading(false);
                }
              }}
            >
              {deleteLoading ? 'Deleting Account…' : 'Delete Account'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Avatar Picker Modal ── */}
      {showAvatarModal && (
        <div className="avatar-modal-overlay" onClick={() => setShowAvatarModal(false)}>
          <div className="avatar-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="avatar-modal-header">
              <h3>
                <span className="avatar-header-icon-badge">🎭</span> Choose 3D Avatar or Icon
              </h3>
              <button
                type="button"
                className="avatar-modal-close-btn"
                onClick={() => setShowAvatarModal(false)}
                aria-label="Close"
                title="Close Modal"
              >
                ✕
              </button>
            </div>

            <div className="avatar-modal-tabs">
              <button
                type="button"
                className={`avatar-modal-tab-btn ${avatarTab === 'all' ? 'active' : ''}`}
                onClick={() => setAvatarTab('all')}
              >
                All ({AVATAR_OPTIONS.length})
              </button>
              <button
                type="button"
                className={`avatar-modal-tab-btn ${avatarTab === '3d' ? 'active' : ''}`}
                onClick={() => setAvatarTab('3d')}
              >
                3D Characters ({AVATAR_OPTIONS.filter((a) => a.type === 'img').length})
              </button>
              <button
                type="button"
                className={`avatar-modal-tab-btn ${avatarTab === 'icon' ? 'active' : ''}`}
                onClick={() => setAvatarTab('icon')}
              >
                Icons & Emojis ({AVATAR_OPTIONS.filter((a) => a.type === 'emoji').length})
              </button>
            </div>

            <div className="avatar-modal-body">
              <div className="avatar-modal-grid">
                {filteredAvatars.map((opt) => {
                  const isSelected = opt.type === 'img' ? avatar === opt.url : avatar === opt.value;
                  const targetVal = opt.type === 'img' ? opt.url : opt.value;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={async () => {
                        setAvatar(targetVal);
                        setShowAvatarModal(false);
                        try {
                          if (typeof updateProfile === 'function') {
                            await updateProfile({ name: name.trim() || user.name, avatar: targetVal, bio, grade });
                          }
                        } catch (err) {
                          console.error('[Avatar Update Error]:', err);
                        }
                      }}
                      title={opt.label}
                      className={`avatar-option-btn ${isSelected ? 'selected' : ''} u-9eaa9c4`}
                    >
                      {opt.type === 'img' ? (
                        <AvatarImage className="u-aeca449"
                          src={opt.url}
                          alt={opt.label}
                          size={40}
                        />
                      ) : (
                        <span className="u-7afcb61">{opt.value}</span>
                      )}
                      {isSelected && <span className="avatar-selected-check">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="avatar-modal-footer">
              <button
                type="button"
                className="auth-submit-btn u-ad513a2"
                onClick={() => setShowAvatarModal(false)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Profile;

