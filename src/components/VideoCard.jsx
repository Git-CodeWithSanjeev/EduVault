'use client';

import React, { useState, useId } from 'react';
import Image from 'next/image';
import { Link } from '../utils/router';
import { useVideoLearning } from '../hooks/useVideoLearning';
import { useAuth } from '../context/AuthContext';
import { triggerAuthPrompt } from '../utils/auth-prompt';

/**
 * VideoCard Component
 * Displays video & playlist cards with direct navigation to the dedicated Video Details Learning Page.
 */
export const VideoCard = React.memo(function VideoCard({ video }) {
  const uid = useId().replace(/:/g, '');
  const qGlowId = `qGlow-${uid}`;
  const chemGlowId = `chemFlaskGlow-${uid}`;
  const { isLoggedIn } = useAuth();
  const { getCourseProgress, isSaved, toggleSave } = useVideoLearning();

  const handleSaveClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoggedIn) {
      triggerAuthPrompt({
        feature: 'Save Video Course',
        title: 'Sign In to Save Courses',
        message: 'Sign in or create an account to save this video course to your library and track your progress.',
        from: window.location.pathname,
      });
      return;
    }
    toggleSave(targetId);
  };

  const [thumbSrc, setThumbSrc] = useState(() => {
    if (typeof video === 'string') return `https://img.youtube.com/vi/${video}/mqdefault.jpg`;
    if (video?.thumbnail) return String(video.thumbnail).replace(/\/(hq|sd|maxres)default\.jpg/, '/mqdefault.jpg');
    const vid = video?.videoId || video?.id;
    return vid ? `https://img.youtube.com/vi/${vid}/mqdefault.jpg` : null;
  });
  const [hasThumbError, setHasThumbError] = useState(false);

  // Normalize initial video prop
  const initialVideoId = typeof video === 'string' ? video : (video.videoId || video.id);
  const playlistId = typeof video === 'object' ? video.playlistId : null;
  const targetId = typeof video === 'object' ? (video.id || initialVideoId) : initialVideoId;

  const initialObj = typeof video === 'string'
    ? {
      id: initialVideoId,
      playlistId: null,
      title: `YouTube Video Course (${initialVideoId})`,
      channel: 'Educational Channel',
      focusArea: 'General',
      whyHighQuality: '',
      duration: 'Video Course',
      thumbnail: `https://img.youtube.com/vi/${initialVideoId}/hqdefault.jpg`,
      lessons: [],
    }
    : {
      id: video.id || initialVideoId,
      playlistId: video.playlistId || null,
      title: video.title || 'Educational Course',
      channel: video.channel || 'Educational Channel',
      focusArea: video.focusArea || video.category || 'Education',
      whyHighQuality: video.whyHighQuality || video.description || '',
      duration: video.duration || (video.playlistId ? 'Full Course' : 'Video'),
      thumbnail: video.thumbnail,
      lessons: video.lessons || [],
    };

  const lessonsCount = Number(video?.videoCount) || initialObj.lessons?.length || 0;
  const progressPercent = getCourseProgress(targetId, lessonsCount);

  const handleImageError = () => {
    if (!hasThumbError && initialVideoId) {
      setHasThumbError(true);
      setThumbSrc(`https://img.youtube.com/vi/${initialVideoId}/default.jpg`);
    } else {
      setThumbSrc(null);
    }
  };

  const displayTitle = initialObj.title;
  const displayChannel = initialObj.channel;
  const videoDetailsUrl = `/video/${targetId}`;

  const saved = isSaved(targetId);

  const levelBadge = (video.tier === 'Undergraduate (UG)' || String(video.level || '').toUpperCase().includes('UG'))
    ? 'UG'
    : (video.classNum ? `Class ${video.classNum}` : (video.level || 'Class 12'));

  const durationText = lessonsCount
    ? `${lessonsCount} ${lessonsCount === 1 ? 'Video' : 'Videos'}`
    : (initialObj.duration || 'Video Course');

  const isRightBadge = video.badgePosition === 'right' || levelBadge === 'UG';
  const badgeStyle = isRightBadge
    ? { position: 'absolute', top: '10px', right: '10px', zIndex: 3 }
    : { position: 'absolute', top: '10px', left: '10px', zIndex: 3 };

  // Custom visual artwork SVG matching the attached design
  const renderArtwork = () => {
    const t = (displayTitle || '').toLowerCase();
    if (video.theme === 'quantum' || t.includes('quantum')) {
      return (
        <svg className="u-618aa59" viewBox="0 0 320 180">
          <rect width="320" height="180" fill="#080f1e" />
          <defs>
            <radialGradient id={qGlowId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="1" />
              <stop offset="35%" stopColor="#ea580c" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#080f1e" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* Orbital Waves & Ellipses */}
          <ellipse cx="160" cy="90" rx="100" ry="36" stroke="#38bdf8" strokeWidth="1.8" transform="rotate(-25 160 90)" opacity="0.85" />
          <ellipse cx="160" cy="90" rx="90" ry="32" stroke="#818cf8" strokeWidth="1.8" strokeDasharray="6 3" transform="rotate(35 160 90)" opacity="0.75" />
          <ellipse cx="160" cy="90" rx="95" ry="30" stroke="#06b6d4" strokeWidth="1.8" transform="rotate(90 160 90)" opacity="0.75" />
          {/* Orbiting particles */}
          <circle cx="85" cy="55" r="4" fill="#38bdf8" filter="drop-shadow(0 0 6px #38bdf8)" />
          <circle cx="235" cy="125" r="4" fill="#38bdf8" filter="drop-shadow(0 0 6px #38bdf8)" />
          <circle cx="110" cy="120" r="3.5" fill="#f472b6" />
          <circle cx="210" cy="60" r="3.5" fill="#f472b6" />
          {/* Glowing Center Core */}
          <circle cx="160" cy="90" r="38" fill={`url(#${qGlowId})`} />
          <circle cx="160" cy="90" r="14" fill="#fef08a" />
          <circle cx="160" cy="90" r="9" fill="#f59e0b" />
        </svg>
      );
    }
    if (video.theme === 'organic-chem' || t.includes('organic chemistry')) {
      return (
        <svg className="u-618aa59" viewBox="0 0 320 180">
          <rect width="320" height="180" fill="#041b24" />
          <defs>
            <radialGradient id={chemGlowId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
              <stop offset="60%" stopColor="#eab308" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#ca8a04" stopOpacity="0.1" />
            </radialGradient>
          </defs>
          {/* Erlenmeyer Flask */}
          <path d="M148 55 L158 55 L158 75 L130 130 C125 140 132 148 142 148 L178 148 C188 148 195 140 190 130 L162 75 L162 55 L172 55" stroke="#67e8f9" strokeWidth="2.5" fill="none" opacity="0.8" />
          {/* Glowing Liquid in Flask */}
          <path d="M136 122 L142 110 Q160 115 178 110 L184 122 C188 130 184 144 176 144 L144 144 C136 144 132 130 136 122 Z" fill={`url(#${chemGlowId})`} />
          {/* Bubbles */}
          <circle cx="155" cy="120" r="3" fill="#ffffff" opacity="0.8" />
          <circle cx="165" cy="128" r="2.5" fill="#ffffff" opacity="0.7" />
          <circle cx="160" cy="95" r="2" fill="#fef08a" opacity="0.9" />
          {/* Molecular Bond Model on the right */}
          <g transform="translate(45, 10)">
            <line x1="175" y1="80" x2="205" y2="105" stroke="#fdba74" strokeWidth="3" opacity="0.7" />
            <line x1="205" y1="105" x2="235" y2="85" stroke="#fdba74" strokeWidth="3" opacity="0.7" />
            <line x1="205" y1="105" x2="205" y2="135" stroke="#fdba74" strokeWidth="3" opacity="0.7" />
            <circle cx="175" cy="80" r="8" fill="#f97316" />
            <circle cx="205" cy="105" r="10" fill="#facc15" />
            <circle cx="235" cy="85" r="8" fill="#f97316" />
            <circle cx="205" cy="135" r="7" fill="#fb923c" />
          </g>
        </svg>
      );
    }
    if (video.theme === 'cs-tech' || t.includes('computer science')) {
      return (
        <svg className="u-618aa59" viewBox="0 0 320 180">
          <rect width="320" height="180" fill="#091322" />
          {/* Monitor Screen Frame */}
          <rect x="105" y="45" width="110" height="75" rx="6" stroke="#38bdf8" strokeWidth="2" fill="#0a192f" />
          <line x1="160" y1="120" x2="160" y2="138" stroke="#38bdf8" strokeWidth="2.5" />
          <line x1="145" y1="138" x2="175" y2="138" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
          {/* Code lines in monitor */}
          <line x1="115" y1="58" x2="155" y2="58" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
          <line x1="115" y1="68" x2="185" y2="68" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" />
          <line x1="125" y1="78" x2="170" y2="78" stroke="#fb923c" strokeWidth="2" strokeLinecap="round" />
          <line x1="125" y1="88" x2="195" y2="88" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
          <line x1="115" y1="98" x2="145" y2="98" stroke="#f472b6" strokeWidth="2" strokeLinecap="round" />
          <line x1="115" y1="108" x2="165" y2="108" stroke="#a78bfa" strokeWidth="2" strokeLinecap="round" />
          {/* Beaker with cyan glow on the left */}
          <path d="M68 95 L68 135 C68 140 73 144 78 144 L92 144 C97 144 102 140 102 135 L102 95 Z" stroke="#38bdf8" strokeWidth="2" fill="none" opacity="0.8" />
          <rect x="70" y="112" width="30" height="30" rx="3" fill="#06b6d4" opacity="0.65" />
          <circle cx="85" cy="124" r="2.5" fill="#ffffff" opacity="0.8" />
          <circle cx="78" cy="132" r="2" fill="#ffffff" opacity="0.7" />
          {/* Flask on the right */}
          <path d="M225 110 L232 95 L238 95 L245 110 L255 136 C258 142 254 145 248 145 L222 145 C216 145 212 142 215 136 Z" stroke="#38bdf8" strokeWidth="2" fill="none" opacity="0.7" />
          <path d="M219 130 L226 116 L244 116 L251 130 C253 138 250 142 245 142 L225 142 C220 142 217 138 219 130 Z" fill="#38bdf8" opacity="0.5" />
        </svg>
      );
    }
    return null;
  };

  const customArtwork = renderArtwork();

  return (
    <div className="video-card-container">
      {/* 16:9 Aspect Ratio Media Frame */}
      <div className="video-media-frame">
        <Link className="u-507cd3f"
          to={videoDetailsUrl}
          aria-label={`Open video course: ${displayTitle}`}
        >
          {customArtwork || (thumbSrc && (
            <Image className="u-808de9a"
              src={thumbSrc}
              alt=""
              fill
              sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 320px"
              onError={handleImageError}
            />
          ))}

          {/* Single Level Badge (UG on right, or Class on left) */}
          <span
            className={`video-level-badge ${isRightBadge ? 'ug video-level-badge-right' : 'video-level-badge-left'}`}
          >
            {levelBadge}
          </span>

          {/* Centered Circular Play Button */}
          <div className="u-fd004bb">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <polygon points="8 5 19 12 8 19 8 5" />
            </svg>
          </div>

          {/* Bottom Duration & Video Count Strip */}
          <div className="u-dc8b9dc">
            <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
            <span>{durationText}</span>
          </div>
        </Link>
      </div>

      {/* Card Body */}
      <div className="video-card-body">
        <div>
          {/* Title (2-line clamp) */}
          <h3 className="video-card-title" title={displayTitle}>
            <Link className="u-7bb4174" to={videoDetailsUrl}>
              {displayTitle}
            </Link>
          </h3>

          {/* Clean 2-Line Description */}
          <p className="video-card-desc">
            {initialObj.whyHighQuality || video.description || 'Structured academic masterclass covering core theory, proofs, and real-world problem sets.'}
          </p>

          {/* Progress Bar (if course in progress) */}
          {progressPercent > 0 && (
            <div className="u-df67184">
              <div className="u-ea1ac05">
                <span>Progress</span>
                <span>{progressPercent}%</span>
              </div>
              <div className="u-29b245a">
                <div className="u-8a534e4 u-fill-width" style={{ '--fill': `${progressPercent}%` }} />
              </div>
            </div>
          )}
        </div>

        {/* Creator Footer + Bookmark Action */}
        <div className="video-card-footer">
          <div className="u-7180ab8">
            <div className="video-creator-avatar" aria-hidden="true">
              {(displayChannel || 'C').slice(0, 1).toUpperCase()}
            </div>
            <span className="video-creator-name" title={displayChannel}>
              {displayChannel}
            </span>
          </div>
          <button
            type="button"
            className={`video-save-btn ${saved ? 'saved' : ''}`}
            onClick={handleSaveClick}
            aria-label={saved ? 'Remove course from My Library' : 'Save course to My Library'}
            aria-pressed={saved}
            title={saved ? 'Saved in My Library' : 'Save course'}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6.5 3.5h11A1.5 1.5 0 0 1 19 5v15.2l-7-4.4-7 4.4V5a1.5 1.5 0 0 1 1.5-1.5z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
});

export default VideoCard;
