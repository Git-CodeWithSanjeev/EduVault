'use client';

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Link } from '../utils/router';
import { VideoCard } from './VideoCard';

// Clean SVG Icon Component matching website UI theme
function ThemeIcon({ name, size = 16, color = 'currentColor' }) {
  const iconMap = {
    all: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
    school: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    ),
    ug: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="20" height="14" x="2" y="3" rx="2" />
        <line x1="8" x2="16" y1="21" y2="21" />
        <line x1="12" x2="12" y1="17" y2="21" />
      </svg>
    ),
    competitive: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
        <path d="M4 22h16" />
        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
        <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
      </svg>
    ),
    math: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="5" y1="12" x2="19" y2="12" />
        <line x1="12" y1="5" x2="12" y2="19" />
      </svg>
    ),
    physics: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="2" />
        <ellipse cx="12" cy="12" rx="9" ry="3" transform="rotate(45 12 12)" />
        <ellipse cx="12" cy="12" rx="9" ry="3" transform="rotate(-45 12 12)" />
      </svg>
    ),
    chemistry: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2" />
        <path d="M8.5 2h7" />
        <path d="M7 16h10" />
      </svg>
    ),
    biology: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 2a2 2 0 0 0-2 2v5H4a2 2 0 0 0-2 2v2c0 1.1.9 2 2 2h5v5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-5h5a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-5V4a2 2 0 0 0-2-2h-2z" />
      </svg>
    ),
    science: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2v6a2 2 0 0 0 .586 1.414l5 5a2 2 0 0 1 0 2.828l-4.172 4.172a2 2 0 0 1-2.828 0l-5-5A2 2 0 0 1 7 15V2" />
        <path d="M9 2h6" />
      </svg>
    ),
    evs: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
    ),
    code: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    ),
    social: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
    ),
    english: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>
    ),
    hindi: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19l7-7 3 3-7 7-3-3z" />
        <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
        <path d="M2 2l7.586 7.586" />
        <circle cx="11" cy="11" r="2" />
      </svg>
    ),
    commerce: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="12" y1="1" x2="12" y2="23" />
        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
    chart: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
    book: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
    external: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        <polyline points="15 3 21 3 21 9" />
        <line x1="10" y1="14" x2="21" y2="3" />
      </svg>
    ),
  };

  return iconMap[name] || iconMap.book;
}

function getSubjectIconName(sub = '') {
  const lower = sub.toLowerCase();
  if (lower.includes('math') || lower.includes('quant')) return 'math';
  if (lower.includes('physic')) return 'physics';
  if (lower.includes('chem')) return 'chemistry';
  if (lower.includes('bio')) return 'biology';
  if (lower.includes('evs') || lower.includes('environment')) return 'evs';
  if (lower.includes('science')) return 'science';
  if (lower.includes('code') || lower.includes('program') || lower.includes('python') || lower.includes('web') || lower.includes('dev') || lower.includes('tech') || lower.includes('cs') || lower.includes('algo') || lower.includes('data')) return 'code';
  if (lower.includes('social') || lower.includes('history') || lower.includes('geography') || lower.includes('polity')) return 'social';
  if (lower.includes('english')) return 'english';
  if (lower.includes('hindi') || lower.includes('sanskrit')) return 'hindi';
  if (lower.includes('account') || lower.includes('business') || lower.includes('finance')) return 'commerce';
  if (lower.includes('econom')) return 'chart';
  if (lower.includes('reason') || lower.includes('aptitude')) return 'math';
  return 'book';
}

const TIER_DESCRIPTIONS = {
  'Class 1–12': 'Comprehensive NCERT & Board Exam full courses for secondary and senior secondary students.',
  'Undergraduate (UG)': 'B.Tech, Computer Science, Full-Stack engineering, Operating Systems, and industry placement bootcamps.',
  'Competitive Exams': 'Aptitude shortcuts, Indian Polity, Modern History, logical reasoning, and English for UPSC, SSC, Banking & career exams.',
  'All': 'Explore our complete curriculum across school, university degrees, and competitive career exams.',
};

/**
 * Helper to retrieve matching textbook resources for a given class or subject
 * Excludes Undergraduate (UG) courses as requested
 */
function getMatchingBooks(subjectName, classNum, tier, allPlatformBooks = []) {
  // Explicitly remove books from Undergraduate (UG) Video Courses section
  if (tier === 'Undergraduate (UG)') {
    return [];
  }

  if (!Array.isArray(allPlatformBooks) || allPlatformBooks.length === 0) return [];
  const sLower = (subjectName || '').toLowerCase();

  const isScience = sLower.includes('scienc');
  const isMath = sLower.includes('math');
  const isEnglish = sLower.includes('english');
  const isHindi = sLower.includes('hindi');

  const matchesSubject = (b) => {
    const bSub = (b.subject || '').toLowerCase();
    const bTitle = (b.title || '').toLowerCase();
    const bCat = (b.category || '').toLowerCase();

    if (isScience) {
      return (
        bSub.includes('science') ||
        bSub.includes('physic') ||
        bSub.includes('chem') ||
        bSub.includes('bio') ||
        bTitle.includes('science') ||
        bTitle.includes('physics') ||
        bTitle.includes('chemistry') ||
        bTitle.includes('biology')
      );
    }
    if (isMath) {
      return bSub.includes('math') || bTitle.includes('math');
    }
    if (isEnglish) {
      return bSub.includes('english') || bTitle.includes('english') || bCat.includes('english');
    }
    if (isHindi) {
      return bSub.includes('hindi') || bTitle.includes('hindi') || bCat.includes('hindi');
    }
    return bSub.includes(sLower) || sLower.includes(bSub) || bTitle.includes(sLower);
  };

  const candidateBooks = allPlatformBooks.filter(matchesSubject);

  if (classNum && classNum !== 'All') {
    const cNum = String(classNum).replace(/\D/g, '');
    const exactMatches = candidateBooks.filter((b) => (b.level || '').replace(/\D/g, '') === cNum);
    if (exactMatches.length > 0) return exactMatches.slice(0, 3);
  }

  // Spanning grade levels: middle (1-8), secondary (9-10), senior secondary (11-12)
  const primary = candidateBooks.find((b) => {
    const num = parseInt((b.level || '').replace(/\D/g, ''), 10);
    return num >= 1 && num <= 8;
  });
  const secondary = candidateBooks.find((b) => {
    const num = parseInt((b.level || '').replace(/\D/g, ''), 10);
    return num === 9 || num === 10;
  });
  const senior = candidateBooks.find((b) => {
    const num = parseInt((b.level || '').replace(/\D/g, ''), 10);
    return num >= 11;
  });

  const res = [primary, secondary, senior].filter(Boolean);
  if (res.length >= 2) return res.slice(0, 3);

  return candidateBooks.slice(0, 3);
}

/**
 * VideoGallery Component
 * Hierarchical Video Navigation: Class 1–12 → Undergraduate (UG) → Competitive Exams
 * Features clean UI theme icons, related book references, live search, and clean structured browsing.
 */
export function VideoGallery({
  videos = [],
  books: allPlatformBooks = [],
  title = "Video Learning Vault",
  subtitle = "Structured full-length video courses organized by academic level and subject.",
  showFilters = true,
  columns = 3,
}) {
  const [selectedTier, setSelectedTier] = useState('All');
  const [selectedClassNum, setSelectedClassNum] = useState('All');
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtersRestored, setFiltersRestored] = useState(false);
  useEffect(() => {
    try {
      setSelectedTier(sessionStorage.getItem('eduvault_vg_tier') || 'All');
      setSelectedClassNum(sessionStorage.getItem('eduvault_vg_class') || 'All');
      setSelectedSubject(sessionStorage.getItem('eduvault_vg_subject') || 'All');
      setSearchQuery(sessionStorage.getItem('eduvault_vg_q') || '');
    } catch {}
    setFiltersRestored(true);
  }, []);
  const [visibleCount, setVisibleCount] = useState(9);
  const [visibleGroupCount, setVisibleGroupCount] = useState(4);
  const [expandedSubjects, setExpandedSubjects] = useState({});

  const toggleSubjectExpand = (subName) => {
    setExpandedSubjects((prev) => ({
      ...prev,
      [subName]: !prev[subName],
    }));
  };

  const pillsTrackRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkPillScroll = useCallback(() => {
    const el = pillsTrackRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 6);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 6);
  }, []);

  const handlePillScroll = (dir) => {
    const el = pillsTrackRef.current;
    if (!el) return;
    const distance = dir === 'left' ? -280 : 280;
    el.scrollBy({ left: distance, behavior: 'smooth' });
    setTimeout(checkPillScroll, 320);
  };

  // Reset pagination counters whenever filters change
  useEffect(() => {
    setVisibleCount(9);
    setVisibleGroupCount(4);
  }, [selectedTier, selectedClassNum, selectedSubject, searchQuery]);

  useEffect(() => {
    if (!filtersRestored) return;
    try {
      sessionStorage.setItem('eduvault_vg_tier', selectedTier);
      sessionStorage.setItem('eduvault_vg_class', selectedClassNum);
      sessionStorage.setItem('eduvault_vg_subject', selectedSubject);
      sessionStorage.setItem('eduvault_vg_q', searchQuery);
    } catch {}
  }, [filtersRestored, selectedTier, selectedClassNum, selectedSubject, searchQuery]);

  // Tier 1 Categories
  const tiers = [
    { id: 'All', label: 'All Courses', icon: 'all' },
    { id: 'Class 1–12', label: 'Class 1–12', icon: 'school' },
    { id: 'Undergraduate (UG)', label: 'Undergraduate (UG)', icon: 'ug' },
    { id: 'Competitive Exams', label: 'Competitive Exams', icon: 'competitive' },
  ];

  // Normalize list of videos
  const normalizedVideos = useMemo(() => {
    if (!Array.isArray(videos) || videos.length === 0) return [];
    return videos
      .map((v) => {
        if (typeof v === 'string') {
          return {
            id: v,
            tier: 'Undergraduate (UG)',
            classNum: 'UG',
            subject: 'General',
            title: `YouTube Video (${v})`,
            channel: 'YouTube Educator',
            thumbnail: `https://img.youtube.com/vi/${v}/hqdefault.jpg`,
          };
        }
        const vId = v.videoId || v.id;
        const thumb = v.thumbnail || (vId ? `https://img.youtube.com/vi/${vId}/hqdefault.jpg` : null);
        const tier = v.tier || (v.category === 'Class 1 to 12 School Curriculum' || v.focusArea?.includes('Class') || v.classNum ? 'Class 1–12' : (v.focusArea?.includes('Aptitude') || v.focusArea?.includes('Spoken') ? 'Competitive Exams' : 'Undergraduate (UG)'));
        const subject = v.subject || v.focusArea || v.category || 'General';
        const classNum = v.classNum ? String(v.classNum) : (v.gradeLevel ? v.gradeLevel.replace(/\D/g, '') : null);

        return {
          ...v,
          tier,
          subject,
          classNum,
          thumbnail: thumb,
        };
      })
      .filter((v) => v && v.title);
  }, [videos]);

  // Subjects available for currently selected Tier and Class
  const availableSubjects = useMemo(() => {
    let subset = normalizedVideos;
    if (selectedTier !== 'All') {
      subset = subset.filter((v) => v.tier === selectedTier);
    }
    if (selectedTier === 'Class 1–12' && selectedClassNum !== 'All') {
      subset = subset.filter((v) => String(v.classNum) === String(selectedClassNum));
    }

    const subjectSet = new Set(subset.map((v) => v.subject).filter(Boolean));
    return ['All', ...Array.from(subjectSet)];
  }, [normalizedVideos, selectedTier, selectedClassNum]);

  useEffect(() => {
    checkPillScroll();
    const handleResize = () => checkPillScroll();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [availableSubjects, checkPillScroll]);

  // Filtered videos based on Tier, Class, Subject, and Search Query
  const filteredVideos = useMemo(() => {
    return normalizedVideos.filter((v) => {
      const matchesTier = selectedTier === 'All' || v.tier === selectedTier;
      const matchesClass = selectedTier !== 'Class 1–12' || selectedClassNum === 'All' || String(v.classNum) === String(selectedClassNum);
      const matchesSubject = selectedSubject === 'All' || v.subject === selectedSubject;
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        `${v.title} ${v.channel} ${v.subject} ${v.tier} ${v.gradeLevel || ''} ${v.whyHighQuality || ''}`
          .toLowerCase()
          .includes(query);

      return matchesTier && matchesClass && matchesSubject && matchesSearch;
    });
  }, [normalizedVideos, selectedTier, selectedClassNum, selectedSubject, searchQuery]);

  // Group videos by subject if viewing "All Subjects" and no narrow search query
  const groupedBySubject = useMemo(() => {
    if (selectedSubject !== 'All' || searchQuery.trim().length > 0) {
      return null;
    }

    const groups = {};
    filteredVideos.forEach((v) => {
      const sub = v.subject || 'General';
      if (!groups[sub]) {
        groups[sub] = {
          subjectName: sub,
          tier: v.tier,
          classNum: selectedClassNum !== 'All' ? selectedClassNum : null,
          iconName: getSubjectIconName(sub),
          videos: [],
          relatedBooks: getMatchingBooks(sub, selectedClassNum !== 'All' ? selectedClassNum : null, v.tier, allPlatformBooks),
        };
      }
      groups[sub].videos.push(v);
    });

    return Object.values(groups);
  }, [filteredVideos, selectedSubject, selectedClassNum, searchQuery]);

  return (
    <section className="video-gallery-section u-346fc7e">
      {/* Header */}
      <div className="video-gallery-header u-49f14f8">
        <div>
          <div className="u-089c173">
            <ThemeIcon name={selectedTier === 'Class 1–12' ? 'school' : selectedTier === 'Undergraduate (UG)' ? 'ug' : selectedTier === 'Competitive Exams' ? 'competitive' : 'all'} size={18} color="var(--p)" />
            <p className="eyebrow u-9a88180">
              {selectedTier === 'All' ? 'Complete Academic Curriculum' : `${selectedTier} Video Courses`}
            </p>
          </div>
          <h1 className="u-4f37901">
            {title}
          </h1>
          <p className="u-14ccff7">
            {TIER_DESCRIPTIONS[selectedTier] || subtitle}
          </p>
        </div>
      </div>

      {/* Tier 1: Main Academic Level Hierarchy Tabs (Without count bubbles) */}
      <div
        className="tier-navigation-tabs u-f9eeb2d">
        {tiers.map((t) => {
          const isActive = selectedTier === t.id;
          return (
            <button className={`u-077a50f ${(isActive) ? 'u-f50ace8' : 'u-19b14b9'}`}
              key={t.id}
              type="button"
              onClick={() => {
                setSelectedTier(t.id);
                setSelectedClassNum('All');
                setSelectedSubject('All');
              }}
            >
              <ThemeIcon name={t.icon} size={18} color={isActive ? 'var(--accent)' : 'var(--muted)'} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Class 1 to 12 Specific Class Filter Bar */}
      {selectedTier === 'Class 1–12' && (
        <div className="u-dc61cc7">
          <div className="u-1dc2909">
            <span className="u-f9ed1d6">
              <ThemeIcon name="school" size={16} color="var(--accent)" />
              Select Class:
            </span>
            {selectedClassNum !== 'All' && (
              <button className="u-ee9549d"
                type="button"
                onClick={() => {
                  setSelectedClassNum('All');
                  setSelectedSubject('All');
                }}
              >
                View All Classes (1–12) →
              </button>
            )}
          </div>

          <div className="u-8baf0a1">
            <button className={`u-7780a60 ${(selectedClassNum === 'All') ? 'u-0c487d7' : 'u-27b9535'}`}
              type="button"
              onClick={() => {
                setSelectedClassNum('All');
                setSelectedSubject('All');
              }}
            >
              All Classes (1–12)
            </button>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((num) => {
              const isActive = String(selectedClassNum) === String(num);
              return (
                <button className={`u-7780a60 ${(isActive) ? 'u-0c487d7' : 'u-27b9535'}`}
                  key={num}
                  type="button"
                  onClick={() => {
                    setSelectedClassNum(String(num));
                    setSelectedSubject('All');
                  }}
                >
                  Class {num}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Tier 2: Subject-Wise Filter Pills & Live Search Bar */}
      {showFilters && (
        <div className="u-c071b4a">
          {/* Pinned SUBJECTS: label on left + scrollable pill track with dynamic chevrons and edge fades */}
          <div className="u-66888b4">
            {/* Pinned SUBJECTS: Label outside overflow scroll container */}
            <span className="u-a0c88ca">
              Subjects:
            </span>

            {/* Scrollable Container with Chevrons and Gradient Fades */}
            <div className="u-9186ef7">
              {/* Left Chevron Button (appears dynamically when content is scrolled) */}
              {canScrollLeft && (
                <button className="u-316d08c"
                  type="button"
                  onClick={() => handlePillScroll('left')}
                  aria-label="Scroll subjects left"
                  title="Scroll left"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>
              )}

              {/* Pills Scroll Track with dynamic edge fades */}
              <div className="u-ae07019"
                ref={pillsTrackRef}
                onScroll={checkPillScroll}
                data-fade={`${canScrollLeft ? 'l' : ''}${canScrollRight ? 'r' : ''}`}
              >
                {availableSubjects.map((sub) => {
                  const isActive = selectedSubject === sub;
                  const iconName = sub === 'All' ? 'all' : getSubjectIconName(sub);
                  return (
                    <button className={`u-d49caac ${(isActive) ? 'u-d4ea38b' : 'u-56884ed'}`}
                      key={sub}
                      type="button"
                      onClick={() => setSelectedSubject(sub)}
                    >
                      <ThemeIcon name={iconName} size={14} color={isActive ? 'var(--on-primary)' : 'var(--accent)'} />
                      <span>{sub === 'All' ? `All ${selectedTier === 'All' ? 'Courses' : selectedTier} Subjects` : sub}</span>
                    </button>
                  );
                })}
              </div>

              {/* Right Chevron Button (appears dynamically when content overflows) */}
              {canScrollRight && (
                <button className="u-7a82de7"
                  type="button"
                  onClick={() => handlePillScroll('right')}
                  aria-label="Scroll subjects right"
                  title="Scroll right"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Search Input Bar */}
          <div className="u-0e184ba">
            <div className="u-65b9175">
              <input className="u-3a111a3"
                id="videos-search"
                name="videos-search"
                type="search"
                placeholder={`Search ${selectedTier === 'All' ? 'all courses' : selectedTier} by title, educator, or topic...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search video courses"
              />
              {searchQuery && (
                <button className="u-9e4246c"
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}
            </div>

            {(selectedSubject !== 'All' || selectedTier !== 'All' || searchQuery) && (
              <button className="u-9e99c74"
                type="button"
                onClick={() => {
                  setSelectedTier('All');
                  setSelectedClassNum('All');
                  setSelectedSubject('All');
                  setSearchQuery('');
                }}
              >
                Reset All Filters
              </button>
            )}
          </div>
        </div>
      )}

      {/* Video Cards Presentation */}
      {filteredVideos.length === 0 ? (
        <div className="video-gallery-empty u-13d6574">
          <p className="u-b4859d4">
            No courses found matching "{searchQuery}".
          </p>
          <p className="u-16752e5">
            Try searching for another topic or reset the category filters.
          </p>
          <button
            type="button"
            className="action-btn active"
            onClick={() => {
              setSelectedTier('All');
              setSelectedClassNum('All');
              setSelectedSubject('All');
              setSearchQuery('');
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : groupedBySubject ? (
        /* Render Grouped Subject-wise Sections with Pagination */
        <div className="u-67d22e0">
          {groupedBySubject.slice(0, visibleGroupCount).map((group) => {
            const isExpanded = !!expandedSubjects[group.subjectName];
            const displayVideos = isExpanded ? group.videos : group.videos.slice(0, 6);

            return (
              <div
                key={group.subjectName}
                className="subject-section u-204f325">
                {/* Subject Section Header */}
                <div className="u-79eb9be">
                  <div className="u-b87ca32">
                    <div className="u-a562fdb">
                      <ThemeIcon name={group.iconName} size={20} color="var(--accent)" />
                    </div>
                    <div>
                      <h3 className="u-43d43a7">
                        {group.subjectName}
                      </h3>
                      <span className="u-8a700a7">
                        {group.tier}
                      </span>
                    </div>
                  </div>

                  <button className="u-4c27c72"
                    type="button"
                    onClick={() => setSelectedSubject(group.subjectName)}
                  >
                    View Subject Only →
                  </button>
                </div>

                {/* Grid of Video Cards for this Subject (Capped to 6 initially) */}
                <div className={`video-gallery-grid ${group.relatedBooks.length > 0 ? 'u-gap-bottom-16' : 'u-gap-bottom-0'}`} style={{ '--desktop-cols': columns }}>
                  {displayVideos.map((vid, idx) => (
                    <VideoCard key={(vid.id || vid.videoId || 'vid') + '-' + idx} video={vid} />
                  ))}
                </div>

                {/* View all N courses expansion toggle */}
                {group.videos.length > 6 && (
                  <div className="u-cd9c3a7">
                    <button className={`u-8743190 ${(isExpanded) ? 'u-261071a' : 'u-b5b3352'}`}
                      type="button"
                      onClick={() => toggleSubjectExpand(group.subjectName)}
                    >
                      {isExpanded
                        ? `Show fewer ${group.subjectName} courses ↑`
                        : `View all ${group.videos.length} ${group.subjectName} courses →`}
                    </button>
                  </div>
                )}

              {/* Related Books / Textbooks Reference Box */}
              {group.relatedBooks.length > 0 && (
                <div className="u-fad6bfa">
                  <div className="u-7f5b67c">
                    <span className="u-cbcb275">
                      <ThemeIcon name="book" size={14} color="var(--accent)" />
                      Recommended Textbooks & References
                    </span>
                    <Link className="u-dedd16b" to="/library">
                      Browse All Textbooks →
                    </Link>
                  </div>
                  <div className="u-f0a13b7">
                    {group.relatedBooks.map((bk) => (
                      <Link
                        key={bk.id}
                        to={`/read/${bk.id}`}
                        className="book-resource-card u-f385e5d">
                        <div className="u-e4d5481">
                          <ThemeIcon name="book" size={14} color="var(--accent)" />
                        </div>
                        <div className="u-6982440">
                          <div className="u-b024d18">
                            {bk.title}
                          </div>
                          <div className="u-89bea07">
                            {bk.source || 'Open Text'} · {bk.level || bk.subject}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              </div>
            );
          })}

          {visibleGroupCount < groupedBySubject.length && (
            <div className="u-6dd639b">
              <button className="u-3638177"
                type="button"
                onClick={() => setVisibleGroupCount((prev) => prev + 4)}
              >
                Load More Courses ({groupedBySubject.length - visibleGroupCount} more subject categories) ↓
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Direct Grid for Single Subject Filter or Search Results */
        <div>
          {selectedSubject !== 'All' && (
            <div className="u-fb8c3aa">
              <ThemeIcon name={getSubjectIconName(selectedSubject)} size={22} color="var(--p-dark)" />
              <h3 className="u-43d43a7">
                {selectedSubject}
              </h3>
            </div>
          )}

          <div className="video-gallery-grid u-49f14f8" style={{ '--desktop-cols': columns }}>
            {filteredVideos.slice(0, visibleCount).map((vid, idx) => (
              <VideoCard key={(vid.id || vid.videoId || 'vid') + '-' + idx} video={vid} />
            ))}
          </div>

          {visibleCount < filteredVideos.length && (
            <div className="u-fdd7561">
              <button className="u-3638177"
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 9)}
              >
                Load More Courses ({filteredVideos.length - visibleCount} remaining) ↓
              </button>
            </div>
          )}

          {/* Related Books for this selected subject */}
          {getMatchingBooks(selectedSubject, selectedClassNum, selectedTier, allPlatformBooks).length > 0 && (
            <div className="u-9d71cce">
              <div className="u-7f5b67c">
                <span className="u-cbcb275">
                  <ThemeIcon name="book" size={14} color="var(--accent)" />
                  Available Platform Textbooks for {selectedSubject}
                </span>
                <Link className="u-dedd16b" to="/library">
                  Explore Open Library →
                </Link>
              </div>
              <div className="u-f0a13b7">
                {getMatchingBooks(selectedSubject, selectedClassNum, selectedTier, allPlatformBooks).map((bk) => (
                  <Link
                    key={bk.id}
                    to={`/read/${bk.id}`}
                    className="book-resource-card u-87eee48">
                    <div className="u-ca404c4">
                      <ThemeIcon name="book" size={16} color="var(--accent)" />
                    </div>
                    <div className="u-6982440">
                      <div className="u-b024d18">
                        {bk.title}
                      </div>
                      <div className="u-4b825bf">
                        {bk.source || 'Open Text'} · {bk.level || bk.subject}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default VideoGallery;


