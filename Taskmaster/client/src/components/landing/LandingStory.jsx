import React, { useEffect, useRef, useState } from 'react';
import { landingChapters } from '../../constants/marketingContent';
import ProductClip from './ProductClip';

const files = import.meta.glob('../../assets/landing/*.{mp4,jpg}', { eager: true, query: '?url', import: 'default' });
export const clipUrl = (name, ext) => files[`../../assets/landing/${name}.${ext}`];

const stageClass = 'aspect-[32/27] w-full rounded-2xl bg-[#070809] object-cover';

/** Text scrolls on the left while the matching product scene fades in beside it (stacked on small screens). */
export default function LandingStory({ playing }) {
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const hit = entries.find((entry) => entry.isIntersecting);
      if (hit) setActive(Number(hit.target.dataset.chapter));
    }, { rootMargin: '-50% 0px -50% 0px' });
    listRef.current?.querySelectorAll('[data-chapter]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="mx-auto grid max-w-6xl gap-x-14 px-4 sm:px-6 lg:grid-cols-[5fr_7fr]">
      <ol ref={listRef} className="space-y-16 lg:space-y-0">
        {landingChapters.map((chapter, index) => (
          <li
            key={chapter.clip}
            data-chapter={index}
            className="flex flex-col justify-center lg:min-h-[72vh]"
          >
            <h3 className="text-2xl font-bold leading-tight tracking-tight text-balance sm:text-3xl">
              {chapter.title}
            </h3>
            <p className="mt-3 max-w-md text-base leading-relaxed text-[var(--landing-green-mid)] sm:text-lg">
              {chapter.description}
            </p>
            <ProductClip
              src={clipUrl(chapter.clip, 'mp4')}
              poster={clipUrl(chapter.clip, 'jpg')}
              label={`${chapter.title}: product scene with sample data`}
              playing={playing}
              className={`${stageClass} mt-6 lg:hidden`}
            />
          </li>
        ))}
      </ol>

      <div className="hidden lg:block" aria-hidden="true">
        <div className="sticky top-[calc(50vh-15rem)] grid">
          {landingChapters.map((chapter, index) => (
            <ProductClip
              key={chapter.clip}
              src={clipUrl(chapter.clip, 'mp4')}
              poster={Math.abs(index - active) <= 1 ? clipUrl(chapter.clip, 'jpg') : undefined}
              playing={playing && index === active}
              className={`${stageClass} col-start-1 row-start-1 shadow-2xl shadow-[var(--landing-green-dark)]/25 transition-opacity duration-500 ease-out motion-reduce:transition-none ${
                index === active ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
