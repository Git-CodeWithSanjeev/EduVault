'use client';

import '../styles/video-course.css';
import '../styles/mobile.css';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useParams, Link, useNavigate } from '../utils/router';
import { getVideoId } from '../lib/catalog';
import { fetchYouTubePlaylistItems, fetchYouTubePlaylistDetails } from '../services/youtube';
import { useVideoLearning } from '../hooks/useVideoLearning';
import { useAuth } from '../context/AuthContext';
import { triggerAuthPrompt } from '../utils/auth-prompt';
import { VideoCard } from '../components/VideoCard';
import { ToastNotification } from '../components/FormElements';
import { BookCover } from '../components/BookCover';
import { displayBookTitle } from '../lib/catalog';
import { matchLessonToTextbooks } from '../lib/ncert-chapter-match';

export function VideoTheater({ course = null, related = [], lessons: initialLessons = [], textbooks = [] }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const pathname = usePathname() || '/';
  const { isLoggedIn } = useAuth();
  const iframeRef = useRef(null);

  const {
    isLessonCompleted,
    toggleLessonCompleted,
    getCourseProgress,
    isLiked,
    toggleLike,
    isBookmarked,
    toggleBookmark,
    isSaved,
    toggleSave,
    isInLearningList,
    toggleLearningList,
  } = useVideoLearning();

  const vid = useMemo(() => {
    if (course) return course;
    if (!id) return null;

    // Explicit resolution for legacy featured course links
    if (id === 'class-12-quantum-mechanics') {
      return {
        id: 'class-12-quantum-mechanics',
        videoId: 'lZ3bPUKo5zc',
        playlistId: 'PLUl4u3cNGP61-9PEhRognw5vryrSEVLPr',
        title: 'Introduction to Quantum Mechanics',
        channel: 'Samantha Ray',
        category: 'Physics',
        tier: 'Class 12',
        level: 'Class 12',
        duration: '12 Hours · 24 Videos',
        description: 'Introduction to quantum science, wave mechanics, superposition, and quantum states.',
        theme: 'quantum',
      };
    }
    if (id === 'ug-organic-chemistry') {
      return {
        id: 'ug-organic-chemistry',
        videoId: 'ZgccHLOj3W4',
        playlistId: 'PLgqhGKMp0Djaj_Tmch5c0zjqHEEHAGivd',
        title: 'Organic Chemistry Masterclass',
        channel: 'James Miller',
        category: 'Chemistry',
        tier: 'Undergraduate (UG)',
        level: 'UG',
        duration: '12 Hours · 24 Videos',
        description: 'Comprehensive masterclass on organic reaction mechanisms, IUPAC nomenclature, and stereochemistry.',
        theme: 'organic-chem',
      };
    }
    if (id === 'cs-masterclass') {
      return {
        id: 'cs-masterclass',
        videoId: 'F0WoVEr0-44',
        playlistId: 'PLWKjhJtqVAbmGw5fN5BQlwuug-8bDmabi',
        title: 'Computer Science Masterclass',
        channel: 'Soran Jenkins',
        category: 'Computer Science',
        tier: 'Class 12',
        level: 'Class 12',
        duration: '12 Hours · 24 Videos',
        description: 'Learn computational thinking, algorithms, data structures, and foundational programming.',
        theme: 'cs-tech',
      };
    }

    const isPl = id.startsWith('PL');
    const isDirectVid = !isPl && id.length === 11 && /^[a-zA-Z0-9_-]{11}$/.test(id);

    return {
      id: id,
      playlistId: isPl ? id : null,
      videoId: isDirectVid ? id : 'tVzUXW6siu0',
      title: `Educational Course (${id})`,
      channel: 'Verified Educator',
      category: 'Education',
      level: 'Beginner to Advanced',
      language: 'English',
      description: 'Comprehensive open educational video course with interactive lesson timeline.',
      duration: 'Video Playlist',
    };
  }, [id, course]);

  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [dynamicLessons, setDynamicLessons] = useState(null);
  const [apiDetails, setApiDetails] = useState(null);
  const [isLoadingApi, setIsLoadingApi] = useState(false);
  const [hasPlayerError, setHasPlayerError] = useState(false);
  const [startTimestamp, setStartTimestamp] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState('1');
  const [toastMessage, setToastMessage] = useState('');
  const [isAccordionOpen, setIsAccordionOpen] = useState(true);

  // Send commands to YouTube iframe via postMessage
  const sendPlayerCommand = (func, args = []) => {
    try {
      if (iframeRef.current && iframeRef.current.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func, args }),
          '*'
        );
      }
    } catch (_) {}
  };

  // Determine playlistId safely
  const playlistId = useMemo(() => {
    if (!vid) return null;
    if (vid.playlistId && vid.playlistId.startsWith('PL')) return vid.playlistId;
    if (vid.embedUrl && vid.embedUrl.includes('list=')) {
      try {
        const listParam = new URL(vid.embedUrl).searchParams.get('list');
        if (listParam && listParam.startsWith('PL')) return listParam;
      } catch {
        const match = vid.embedUrl.match(/list=(PL[a-zA-Z0-9_-]+)/);
        return match ? match[1] : null;
      }
    }
    return null;
  }, [vid]);

  useEffect(() => {
    if (!vid?.id) return;
    try {
      localStorage.setItem('eduvault-recent-video', JSON.stringify(vid.id));
    } catch (_) {}
  }, [vid?.id]);

  useEffect(() => {
    if (!playlistId) return;
    // Stored lesson lists are enough for the theater; only fetch when the catalog has none.
    if (Array.isArray(initialLessons) && initialLessons.length > 0) return;

    let isMounted = true;
    setIsLoadingApi(true);

    fetchYouTubePlaylistItems(playlistId)
      .then((items) => {
        if (isMounted && items && items.length > 0) {
          setDynamicLessons(items);
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingApi(false);
      });

    fetchYouTubePlaylistDetails(playlistId).then((details) => {
      if (isMounted && details) {
        setApiDetails(details);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [playlistId, initialLessons]);

  // Toast feedback helper
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  if (!vid) {
    return (
      <section className="page empty u-be9877b">
        <h2>Video course not found</h2>
        <p className="u-3ad15af">
          The requested video course could not be located in EduVault repository.
        </p>
        <Link to="/videos" className="action-btn active u-f984c52">
          ← Back to Video Hub
        </Link>
      </section>
    );
  }

  const fallbackLessons = initialLessons;
  const lessons = dynamicLessons || fallbackLessons;
  const activeLesson = lessons[activeLessonIdx] || lessons[0] || {};
  const primaryVidId = getVideoId(vid);
  const targetVidId = activeLesson.videoId || primaryVidId;
  const textbookMatch = textbooks.length > 0
    ? matchLessonToTextbooks(activeLesson.title || vid.title || '', textbooks)
    : null;
  const activeTextbook = textbookMatch?.book || null;
  const activeChapter = textbookMatch?.chapter || null;
  const textbookHref = activeTextbook
    ? `/read/${activeTextbook.id}${activeChapter ? `?chapter=${encodeURIComponent(activeChapter.id)}` : ''}`
    : '';

  // Chapter Timestamps
  const defaultChapters = [
    { title: '00:00 Introduction & Overview', seconds: 0 },
    { title: '02:15 Core Concepts & Fundamentals', seconds: 135 },
    { title: '06:30 Step-by-Step Practical Demonstration', seconds: 390 },
    { title: '11:20 Common Mistakes & Edge Cases', seconds: 680 },
    { title: '15:40 Summary & Best Practices', seconds: 940 },
  ];

  const chapters = vid.chapters || defaultChapters;

  // What you'll learn checklist items
  const defaultOutcomes = [
    `Understand the core ideas in ${vid.subject || vid.category || 'this subject'}`,
    `Follow worked examples and explanations step by step`,
    `Recognise common mistakes and how to avoid them`,
    `Connect each lesson to textbook chapters and exam questions`,
    `Apply the concepts in practice, revision, and assessments`,
  ];

  const outcomes = vid.whatYoullLearn || defaultOutcomes;

  // Embed URL with youtube-nocookie, mobile playsinline, autoplay, playlist, and timestamp support
  const posterBg = (targetVidId && targetVidId.length === 11 && !targetVidId.startsWith('PL'))
    ? `https://i.ytimg.com/vi/${targetVidId}/hqdefault.jpg`
    : (vid.thumbnail || `https://i.ytimg.com/vi/tVzUXW6siu0/hqdefault.jpg`);

  // Course Progress calculation
  const totalLessonsCount = lessons.length;
  const progressPercent = getCourseProgress(vid.id || primaryVidId, totalLessonsCount);
  const isCurrentCompleted = isLessonCompleted(vid.id || primaryVidId, activeLessonIdx);
  const liked = isLiked(vid.id || primaryVidId);
  const bookmarked = isBookmarked(vid.id || primaryVidId);
  const saved = isSaved(vid.id || primaryVidId);
  const learningListActive = isInLearningList(vid.id || primaryVidId);

  // Lesson navigation
  const handlePrevLesson = () => {
    if (activeLessonIdx > 0) {
      setActiveLessonIdx(activeLessonIdx - 1);
      setStartTimestamp(0);
    }
  };

  const handleNextLesson = () => {
    if (activeLessonIdx < lessons.length - 1) {
      setActiveLessonIdx(activeLessonIdx + 1);
      setStartTimestamp(0);
    }
  };

  // Timestamp Seeking with YouTube Player API integration
  const handleSeekChapter = (seconds) => {
    setStartTimestamp(seconds);
    sendPlayerCommand('seekTo', [seconds, true]);
    sendPlayerCommand('playVideo', []);
    showToast(`Jumped to ${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, '0')}`);
  };

  // Playback Speed control with YouTube Player API integration
  const handleSetSpeed = (speed) => {
    setPlaybackSpeed(speed);
    sendPlayerCommand('setPlaybackRate', [parseFloat(speed)]);
    showToast(`Playback speed set to ${speed}x`);
  };

  // Share link
  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      showToast('🔗 Video lesson link copied to clipboard!');
    } else {
      showToast('🔗 Link: ' + window.location.href);
    }
  };

  // Related Videos
  const fallbackRelated = related;

  const channelTitle = apiDetails?.channel || vid.channel || 'Educational Channel';
  const courseTitle = apiDetails?.title || vid.title || 'Video Course';

  return (
    <section className="page video-theater-page">
      {/* Toast Notification Popup */}
      <ToastNotification message={toastMessage} />

      {/* Back Navigation Bar */}
      <div className="theater-top-bar">
        <Link to="/videos" className="action-btn u-80d654f">
          ← Back to Video Hub
        </Link>
        <span className="u-2551a01">
          Part of: <strong className="u-7891572">{courseTitle}</strong>
        </span>
      </div>

      <div className="learning-container">
        {/* Main Learning Area */}
        <div className="learning-main">
          {/* Responsive 16:9 Video Player */}
          <div className="player-wrapper player-wrapper-stage">
            {isLoadingApi ? (
              <div className="skeleton u-9796b5b" />
            ) : hasPlayerError ? (
              <div className="u-83f7e35">
                <p className="u-aa44631">⚠️ Unable to load video embed</p>
                <p className="u-567c759">The video source may be restricted on this network or browser.</p>
                <div className="u-3efc987">
                  <button
                    type="button"
                    className="action-btn active u-9152757"
                    onClick={() => setHasPlayerError(false)}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="23 4 23 10 17 10" />
                      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                    </svg>
                    <span>Retry Loading Video</span>
                  </button>
                  <a
                    href={`https://www.youtube.com/watch?v=${targetVidId}${playlistId ? `&list=${playlistId}` : ''}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="action-btn u-7ba2e82">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                    <span>Watch on YouTube</span>
                  </a>
                </div>
              </div>
            ) : (
              <iframe className="u-4830a12"
                ref={iframeRef}
                key={`${vid.id}-${targetVidId}`}
                src={`https://www.youtube-nocookie.com/embed/${targetVidId}?enablejsapi=1&playsinline=1&rel=0${startTimestamp ? `&start=${startTimestamp}` : ''}`}
                title={activeLesson.title || courseTitle}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                onError={() => setHasPlayerError(true)}
              />
            )}
          </div>

          {/* Interactive Player Quick Controls */}
          <div className="player-speed-bar">
            <div className="player-speed-group">
              <span className="u-3c5f42a">Speed:</span>
              {['0.75', '1', '1.25', '1.5', '2'].map((speed) => (
                <button className={`u-91463b1 ${(playbackSpeed === speed) ? 'u-c75afd6' : 'u-6d6b402'}`}
                  key={speed}
                  type="button"
                  onClick={() => handleSetSpeed(speed)}
                >
                  {speed}x
                </button>
              ))}
            </div>

            <div className="player-nav-group">
              <button
                type="button"
                className={`action-btn action-btn-compact ${(activeLessonIdx === 0) ? 'u-e1549fd' : 'u-c6e7979'}`}
                onClick={handlePrevLesson}
                disabled={activeLessonIdx === 0}
              >
                ← Prev Lesson
              </button>
              <button
                type="button"
                className={`action-btn action-btn-compact ${(activeLessonIdx === lessons.length - 1) ? 'u-e1549fd' : 'u-c6e7979'}`}
                onClick={handleNextLesson}
                disabled={activeLessonIdx === lessons.length - 1}
              >
                Next Lesson →
              </button>
            </div>
          </div>

          {/* Interactive Learning Actions Bar */}
          <div className="learning-actions-bar">
            <button
              type="button"
              className={`action-btn ${isCurrentCompleted ? 'completed' : ''}`}
              onClick={() => {
                if (!isLoggedIn) {
                  navigate('/login');
                  return;
                }
                toggleLessonCompleted(vid.id || primaryVidId, activeLessonIdx);
                showToast(isCurrentCompleted ? 'Marked lesson as pending' : 'Lesson marked as completed!');
              }}
            >
              {isCurrentCompleted ? (
                <>
                  <svg className="u-db2f629" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  <span>Completed</span>
                </>
              ) : (
                <>
                  <svg className="u-db2f629" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                  </svg>
                  <span>Mark Completed</span>
                </>
              )}
            </button>

            <button
              type="button"
              className={`action-btn ${saved ? 'active' : ''}`}
              onClick={() => {
                if (!isLoggedIn) {
                  triggerAuthPrompt({
                    feature: 'Save Video Course',
                    title: 'Sign In to Save Courses',
                    message: 'Please sign in or create an account to save video lessons to your library and track your progress.',
                    from: pathname,
                  });
                  return;
                }
                toggleSave(vid.id || primaryVidId);
                showToast(saved ? 'Removed from saved' : 'Saved to My Library');
              }}
            >
              {saved ? (
                <>
                  <svg className="u-56db750" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  </svg>
                  <span>Saved</span>
                </>
              ) : (
                <>
                  <svg className="u-db2f629" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  </svg>
                  <span>Save</span>
                </>
              )}
            </button>

            <button
              type="button"
              className={`action-btn ${liked ? 'active' : ''}`}
              onClick={() => {
                if (!isLoggedIn) {
                  navigate('/login');
                  return;
                }
                toggleLike(vid.id || primaryVidId);
                showToast(liked ? 'Unliked' : 'Liked video lesson');
              }}
            >
              {liked ? (
                <>
                  <svg className="u-906ce5c" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2h0a3.13 3.13 0 0 1 3 3.88Z" />
                  </svg>
                  <span>Liked</span>
                </>
              ) : (
                <>
                  <svg className="u-db2f629" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2h0a3.13 3.13 0 0 1 3 3.88Z" />
                  </svg>
                  <span>Like</span>
                </>
              )}
            </button>

            <button
              type="button"
              className={`action-btn ${learningListActive ? 'active' : ''}`}
              onClick={() => {
                if (!isLoggedIn) {
                  navigate('/login');
                  return;
                }
                toggleLearningList(vid.id || primaryVidId);
                showToast(learningListActive ? 'Removed from Learning List' : 'Added to Learning List');
              }}
            >
              {learningListActive ? (
                <>
                  <svg className="u-db2f629" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12 5 5L20 7" />
                  </svg>
                  <span>In Learning List</span>
                </>
              ) : (
                <>
                  <svg className="u-db2f629" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  <span>Add to List</span>
                </>
              )}
            </button>

            <button type="button" className="action-btn" onClick={handleShare}>
              <svg className="u-db2f629" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
              <span>Share</span>
            </button>

            <a
              href={`https://www.youtube.com/watch?v=${targetVidId}${playlistId ? `&list=${playlistId}` : ''}`}
              target="_blank"
              rel="noopener noreferrer"
              className="action-btn u-80d654f"
              title="Open video directly on YouTube"
            >
              <svg className="u-f3596eb" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
              </svg>
              <span>YouTube</span>
            </a>
          </div>

          {/* Video Metadata Information */}
          <div className="u-b7df341">
            <div className="u-ff2fc0d">
              <span className="u-a7569d2">
                {vid.category || 'Education'}
              </span>
              <span className="home-bento-track-badge">
                Level: {vid.level || 'Beginner to Advanced'}
              </span>
              <span className="u-2d894fa">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
                <span>{vid.language || 'English'}</span>
              </span>
              {(() => {
                const rawDur = activeLesson.duration || vid.duration;
                if (!rawDur || rawDur === 'Video' || rawDur === 'Lesson' || /^Lesson\s+\d+$/i.test(String(rawDur))) return null;
                return (
                  <span className="u-cd6f9f5">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                    <span>Runtime: {rawDur}</span>
                  </span>
                );
              })()}
            </div>

            <h1 className="u-1f2b0e0">
              {activeLesson.title || courseTitle}
            </h1>

            <div className="u-77bd697">
              <div className="u-015a5e7">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--p-dark)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <strong className="u-8df9839">{channelTitle}</strong>
              </div>
              <span className="u-7157577">•</span>
              <span className="u-2551a01">
                Verified Educator Resource
              </span>
            </div>

            <p className="u-93c5a64">
              {apiDetails?.description || vid.description || 'Open educational video lesson covering key concepts, worked examples, and revision practice for this subject.'}
            </p>
          </div>

          {activeTextbook && (
            <section className="video-ncert-card" aria-label="Matching NCERT textbook">
              <Link to={textbookHref} className="video-ncert-cover">
                <BookCover item={activeTextbook} />
              </Link>
              <div className="video-ncert-copy">
                <span className="video-ncert-kicker">NCERT textbook for this lesson</span>
                <strong>{displayBookTitle(activeTextbook)}</strong>
                <span className="video-ncert-meta">
                  {activeTextbook.level || `Class ${activeTextbook.classLevel}`}
                  {activeTextbook.subject ? ` · ${activeTextbook.subject}` : ''}
                </span>
                <span className="video-ncert-chapter">
                  {activeChapter ? activeChapter.name : 'Open the textbook for this class and subject'}
                </span>
                <div className="video-ncert-actions">
                  <Link to={textbookHref} className="video-ncert-read">
                    {activeChapter ? 'Read this chapter' : 'Read textbook'}
                  </Link>
                  <Link to={`/resource/${activeTextbook.id}`} className="video-ncert-details">
                    Book details
                  </Link>
                </div>
                {textbooks.length > 1 && (
                  <div className="video-ncert-books">
                    {textbooks.map((book) => (
                      <Link
                        key={book.id}
                        to={`/read/${book.id}`}
                        className={`video-ncert-book-chip${book.id === activeTextbook.id ? ' active' : ''}`}
                      >
                        {displayBookTitle(book)}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Dedicated Section: What You'll Learn */}
          <div className="u-b7df341">
            <h3 className="u-c0b0370">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--p)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <circle cx="12" cy="12" r="6" />
                <circle cx="12" cy="12" r="2" />
              </svg>
              <span>What You'll Learn</span>
            </h3>
            <div className="checklist-grid">
              {outcomes.map((item, idx) => (
                <div key={idx} className="checklist-item">
                  <span className="checklist-icon">✓</span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Expandable Section: About This Lesson */}
          <div className="learning-accordion">
            <button
              type="button"
              className="accordion-header"
              onClick={() => setIsAccordionOpen(!isAccordionOpen)}
            >
              <span className="u-48a19c8">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--p-dark)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                </svg>
                <span>About This Lesson & Course Blueprint</span>
              </span>
              <span className="u-88b59bd">
                {isAccordionOpen ? (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="18 15 12 9 6 15" />
                    </svg>
                    <span>Hide</span>
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                    <span>Expand</span>
                  </>
                )}
              </span>
            </button>

            {isAccordionOpen && (
              <div className="accordion-content">
                <h4 className="u-fa617ee">Detailed Lesson Explanation</h4>
                <p>
                  This course module provides an in-depth exploration of fundamental and advanced concepts. It is structured for self-paced learning, providing high-clarity examples and verified educational material.
                </p>

                <h4 className="u-5c9fc0b">Prerequisites</h4>
                <ul className="u-b77495d">
                  <li>Basic understanding of fundamental concepts in {vid.category || 'this subject'}.</li>
                  <li>A modern web browser and curiosity for learning.</li>
                </ul>

                <h4 className="u-5c9fc0b">Key Concepts & Terminology</h4>
                <p className="u-1169661">
                  Includes core definitions, worked examples, common mistakes, and exam-style application of the lesson ideas.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Learning Sidebar: Course Playlist & Chapters */}
        <div className="learning-sidebar">
          {/* Course Progress Box */}
          <div className="u-c214367">
            <div className="u-5c9f90e">
              <span className="u-c037628">Course Progress</span>
              <span className="u-096738f">{progressPercent}%</span>
            </div>
            <div className="u-c23cf00">
              <div className="u-6464427 u-fill-width" style={{ '--fill': `${progressPercent}%` }} />
            </div>
            <small className="u-4b825bf">
              Lesson {activeLessonIdx + 1} of {lessons.length} active
            </small>
          </div>

          {/* Lessons Playlist Drawer */}
          <div className="u-3560ba5">
            <h3 className="u-3b72554">
              <span>COURSE LESSONS ({lessons.length})</span>
              <span className="u-9d6c50b">Active #{activeLessonIdx + 1}</span>
            </h3>

            <div className="u-8884e83">
              {lessons.map((les, idx) => {
                const completed = isLessonCompleted(vid.id || primaryVidId, idx);
                const isActive = activeLessonIdx === idx;
                return (
                  <div className={`u-bc322d9 ${(isActive) ? 'u-8e436c3' : 'u-f506fdd'}`}
                    key={les.id || les.videoId || idx}
                    onClick={() => {
                      setActiveLessonIdx(idx);
                      setStartTimestamp(0);
                    }}
                  >
                    <input className="u-1b5e1d8"
                      type="checkbox"
                      checked={completed}
                      onChange={(e) => {
                        e.stopPropagation();
                        if (!isLoggedIn) {
                          navigate('/login');
                          return;
                        }
                        toggleLessonCompleted(vid.id || primaryVidId, idx);
                      }}
                    />
                    <span className="u-2a39bdb">
                      {isActive ? (
                        <svg className="u-6ee0661" width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <polygon points="6 4 20 12 6 20 6 4" />
                        </svg>
                      ) : `${idx + 1}. `}{les.title.replace(/^\d+\.\s*/, '')}
                    </span>
                    <span className="u-ea7eea0">{les.duration || 'Video'}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Clickable Video Chapters / Timeline */}
          <div className="u-cc8bd5f">
            <h3 className="u-a95495e">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--p-dark)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="17" x2="12" y2="22" />
                <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a1 1 0 0 0 0-2H8a1 1 0 0 0 0 2h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z" />
              </svg>
              <span>Video Chapters</span>
            </h3>
            <p className="u-7265bb9">
              Tap any chapter to seek timestamp:
            </p>

            <div className="chapters-list">
              {chapters.map((ch, idx) => (
                <div
                  key={idx}
                  className="chapter-row"
                  onClick={() => handleSeekChapter(ch.seconds)}
                >
                  <span className="u-47a0a86">{ch.title}</span>
                  <span className="chapter-timestamp">
                    {Math.floor(ch.seconds / 60)}:{(ch.seconds % 60).toString().padStart(2, '0')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {fallbackRelated.length > 0 && (
      <div className="u-70779ed">
        <p className="eyebrow">CONTINUE LEARNING</p>
        <h2 className="u-692d20d">
          Related Video Courses & Next Lessons
        </h2>

        <div className="video-gallery-grid u-ce9aae1">
          {fallbackRelated.map((item, idx) => (
            <VideoCard key={item.id || item.videoId || idx} video={item} />
          ))}
        </div>
      </div>
      )}
    </section>
  );
}

export default VideoTheater;
