import { VideoTheater } from '@/views/VideoCourse';
import { findGalleryVideo, getSlimVideos, slimVideo } from '@/lib/catalog-server';
import { getPlaylistLessons } from '@/data/videos';
import { getVideoTextbooks } from '@/lib/ncert-video-map';
import { JsonLd } from '@/components/JsonLd';
import { breadcrumbJsonLd, courseJsonLd, pageMeta } from '@/lib/seo';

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
  if (!course) {
    return pageMeta({
      title: 'Video Course',
      path: `/video/${id}`,
      noIndex: true,
    });
  }
  return pageMeta({
    title: `${course.title} free`,
    description: course.whyHighQuality || course.description || `Watch ${course.title} free on EduVault.`,
    path: `/video/${course.id || id}`,
    image: course.thumbnail,
  });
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

  return (
    <>
      <JsonLd data={courseJsonLd(course, `/video/${course.id || id}`)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Video courses', path: '/videos' },
          { name: course.title, path: `/video/${course.id || id}` },
        ])}
      />
      <VideoTheater course={slim} related={fallbackRelated} lessons={lessons} textbooks={getVideoTextbooks(course)} />
    </>
  );
}
