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
    .filter((v) => v.id !== slim.id && v.videoId !== slim.videoId)
    .map((v) => {
      let score = 0;
      if (slim.classNum != null && String(v.classNum) === String(slim.classNum)) score += 4;
      if (slim.subject && v.subject === slim.subject) score += 3;
      if ((slim.tier || slim.category) && (v.tier || v.category) === (slim.tier || slim.category)) score += 1;
      if (slim.level && v.level === slim.level) score += 2;
      return { v, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.v);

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
      <VideoTheater course={slim} related={related} lessons={lessons} textbooks={getVideoTextbooks(course)} />
    </>
  );
}
