'use client';

import React from 'react';
import { VideoGallery } from '../components/VideoGallery';

export function VideoHub({ videos = [], books = [] }) {
  return (
    <div className="u-4268db0">
      <VideoGallery
        videos={videos}
        books={books}
        title="All Available Video Courses"
        subtitle="Filter by class, subject, or academic tier to find complete course playlists."
        showFilters={true}
        columns={3}
      />
    </div>
  );
}

export default VideoHub;

