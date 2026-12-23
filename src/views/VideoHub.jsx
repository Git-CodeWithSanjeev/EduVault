'use client';

import React from 'react';
import { VideoGallery } from '../components/VideoGallery';
import { educationalGalleryData } from '../data/educationalGalleryData';

export function VideoHub() {
  return (
    <div style={{ maxWidth: '1320px', margin: '0 auto', padding: '16px' }}>
      <VideoGallery
        videos={educationalGalleryData}
        title="All Available Video Courses"
        subtitle="Filter by class, subject, or academic tier to find complete course playlists."
        showFilters={true}
        columns={3}
      />
    </div>
  );
}

export default VideoHub;

