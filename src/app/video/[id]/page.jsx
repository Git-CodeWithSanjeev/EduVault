import { VideoTheater } from '@/views/VideoCourse';
import { findGalleryVideo, getSlimVideos, slimVideo } from '@/lib/catalog-server';
import { getPlaylistLessons } from '@/data/videos';
import { getVideoTextbooks } from '@/lib/ncert-video-map';

const LEGACY_IDS = {
  'class-12-quantum-mechanics': 'class-12-physics',
  'ug-organic-chemistry': 'class-11-chemistry',
  'cs-masterclass': 'fcc-computer-science',
};

function resolveCourse(id) {
  const resolvedId = LEGACY_IDS[id] || id;
  return findGalleryVideo(resolvedId);
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const course = resolveCourse(id);
  if (!course) return { title: 'Video Course' };
  return {
    title: course.title,
    description: course.whyHighQuality || course.description || `Watch ${course.title} on EduVault.`,
  };
}

export default async function VideoTheaterRoute({ params }) {
  const { id } = await params;
  const course = resolveCourse(id);
  if (!course) {
    return <VideoTheater course={null} related={[]} lessons={[]} textbooks={[]} />;
  }

  const slim = slimVideo(course);
  const lessons = getPlaylistLessons(course).map((lesson) => ({
    id: lesson.id,
    videoId: lesson.videoId,
    title: lesson.title,
    duration: lesson.duration,
  }));
  const videos = getSlimVideos();
  const related = videos
    .filter((v) => v.id !== slim.id && v.videoId !== slim.videoId && (v.category === slim.category || v.subject === slim.subject))
    .slice(0, 3);
  const fallbackRelated = related.length > 0 ? related : videos.filter((v) => v.id !== slim.id).slice(0, 3);

  return <VideoTheater course={slim} related={fallbackRelated} lessons={lessons} textbooks={getVideoTextbooks(course)} />;
}
