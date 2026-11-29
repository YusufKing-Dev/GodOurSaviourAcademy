import { prisma } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import GallerySlideshow from '@/components/GallerySlideshow';

export const metadata = {
  title: 'Gallery',
  description: 'Photos of learning, activities and school life at God Our Saviour Academy.',
  alternates: { canonical: '/gallery' },
};

export default async function Gallery() {
  const s = await getSettings();
  const images = await prisma.galleryImage.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] }).catch(() => []);
  return (
    <>
      <div className="page-head">
        <div className="container">
          <h1>Gallery</h1>
          <p className="lead">Learning, activities and school life.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          {images.length ? (
            <>
              <GallerySlideshow images={images.map((g) => ({ url: g.url, caption: g.caption }))} name={s.schoolName} interval={4500} />
              <div className="thumbs" aria-hidden="true">
                {images.map((g) => (<img key={g.id} src={g.url} alt="" loading="lazy" />))}
              </div>
            </>
          ) : (
            <p className="empty">Photos will be added here soon.</p>
          )}
        </div>
      </section>
    </>
  );
}
