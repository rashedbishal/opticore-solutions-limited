/**
 * The work shown for a sub service: one large frame with a strip of the rest
 * under it, both moved by finger or mouse (Swiper). Pictures, uploaded videos and YouTube videos; YouTube is only
 * loaded once its picture is pressed. Any of them opens over the whole window
 * (a dialog, since iPhones cannot put a page element into real full screen).
 */
import 'swiper/css';
import 'swiper/css/free-mode';
import type { KeyboardEvent } from 'react';
import type { Swiper as Slider } from 'swiper';
import { ChevronLeft, ChevronRight, Maximize2, Play, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { A11y, FreeMode } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';

export interface Work {
    id: number;
    title: string;
    type: string;
    src: string | null;
    youtube: string | null;
}

const still = (work: Work) =>
    work.type === 'youtube'
        ? `https://i.ytimg.com/vi/${work.youtube}/hqdefault.jpg`
        : (work.src ?? '');

// where the thumbnails stand beside the frame instead of under it (the same condition as in detail.css)
const BESIDE =
    '(min-width: 640px) and (min-height: 501px) and (orientation: landscape)';

const useBeside = () =>
    useSyncExternalStore(
        (changed) => {
            const query = window.matchMedia?.(BESIDE);
            query?.addEventListener('change', changed);

            return () => query?.removeEventListener('change', changed);
        },
        () => window.matchMedia?.(BESIDE).matches ?? false,
        () => false,
    );

export function Gallery({ works }: { works: Work[] }) {
    const beside = useBeside();
    // where it is, and where the last slide came from
    const [[index, from], setAt] = useState([0, 0]);
    const [playing, setPlaying] = useState(false);
    const [full, setFull] = useState(false);
    const viewer = useRef<HTMLDialogElement>(null);
    const [slider, setSlider] = useState<Slider | null>(null);
    const [strip, setStrip] = useState<Slider | null>(null);
    const work = works[index] ?? works[0];

    // past either end comes round to the other, as before
    const show = (next: number) =>
        slider?.slideTo((next + works.length) % works.length);

    // the thumbnail of what is shown stays in view
    useEffect(() => {
        if (strip && !strip.destroyed) {
            strip.slideTo(Math.max(0, index - 2));
        }
    }, [strip, index]);

    const keys = (event: KeyboardEvent) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            show(index + (event.key === 'ArrowLeft' ? -1 : 1));
        }
    };

    const enlarge = () => {
        setPlaying(false);
        setFull(true);
        viewer.current?.showModal();
    };

    const shot = (item: Work, shown: boolean) =>
        item.type === 'video' ? (
            <video
                src={item.src ?? undefined}
                aria-label={item.title}
                controls
                playsInline
                preload={shown ? 'metadata' : 'none'}
            />
        ) : item.type === 'youtube' && playing && shown ? (
            <iframe
                src={`https://www.youtube-nocookie.com/embed/${item.youtube}?autoplay=1&rel=0`}
                title={item.title}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
            />
        ) : item.type === 'youtube' ? (
            <button
                type="button"
                className="osd-play"
                aria-label={`Play ${item.title}`}
                onClick={() => setPlaying(true)}
            >
                <img src={still(item)} alt="" draggable={false} />
                <span>
                    <Play aria-hidden="true" />
                </span>
            </button>
        ) : full ? (
            <img src={item.src ?? ''} alt={item.title} draggable={false} />
        ) : (
            <button
                type="button"
                className="osd-enlarge"
                aria-label={`View ${item.title} full screen`}
                onClick={enlarge}
            >
                <img
                    src={item.src ?? ''}
                    alt=""
                    // ready before it slides in
                    decoding="async"
                    draggable={false}
                />
            </button>
        );

    // drawn in one place at a time, so a video never plays twice
    const frame = (
        <>
            <Swiper
                className="osd-slides"
                modules={[A11y]}
                initialSlide={index}
                speed={750}
                grabCursor={works.length > 1}
                onSwiper={setSlider}
                onSlideChange={(swiper) => {
                    swiper.el
                        .querySelectorAll('video')
                        .forEach((video) => video.pause());
                    setAt([swiper.activeIndex, swiper.previousIndex ?? 0]);
                    setPlaying(false);
                }}
            >
                {works.map((item, i) => (
                    <SwiperSlide key={item.id}>
                        <div className="osd-shot" inert={i !== index}>
                            {/* the neighbours are drawn ahead, and all that a slide passes over */}
                            {i >= Math.min(index - 1, from) &&
                                i <= Math.max(index + 1, from) &&
                                shot(item, i === index)}
                        </div>
                    </SwiperSlide>
                ))}
            </Swiper>

            {works.length > 1 && (
                <>
                    <button
                        type="button"
                        className="osd-turn"
                        data-side="left"
                        aria-label="Previous"
                        onClick={() => show(index - 1)}
                    >
                        <ChevronLeft aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        className="osd-turn"
                        data-side="right"
                        aria-label="Next"
                        onClick={() => show(index + 1)}
                    >
                        <ChevronRight aria-hidden="true" />
                    </button>
                    <p className="osd-count" aria-live="polite">
                        {index + 1} / {works.length}
                    </p>
                </>
            )}
        </>
    );

    return (
        <div
            className="osd-gallery"
            role="region"
            aria-label="Gallery"
            onKeyDown={keys}
        >
            <div className="osd-stage">
                {!full && frame}
                <button
                    type="button"
                    className="osd-full-button"
                    aria-label="View full screen"
                    onClick={enlarge}
                >
                    <Maximize2 aria-hidden="true" />
                </button>
            </div>

            {works.length > 1 && (
                <Swiper
                    // a strip is built one way or the other
                    key={beside ? 'beside' : 'under'}
                    direction={beside ? 'vertical' : 'horizontal'}
                    className="osd-strip"
                    wrapperTag="ul"
                    modules={[FreeMode, A11y]}
                    slidesPerView="auto"
                    spaceBetween={10}
                    freeMode
                    watchOverflow
                    grabCursor
                    onSwiper={setStrip}
                >
                    {works.map((item, i) => (
                        <SwiperSlide tag="li" key={item.id}>
                            <button
                                type="button"
                                aria-label={`Show ${item.title}`}
                                aria-current={i === index}
                                onClick={() => show(i)}
                            >
                                {item.type === 'video' ? (
                                    <video
                                        src={`${item.src}#t=0.1`}
                                        muted
                                        preload="metadata"
                                        aria-hidden="true"
                                        tabIndex={-1}
                                    />
                                ) : (
                                    <img
                                        src={still(item)}
                                        alt=""
                                        loading="lazy"
                                        draggable={false}
                                    />
                                )}
                                {item.type !== 'image' && (
                                    <Play aria-hidden="true" />
                                )}
                            </button>
                        </SwiperSlide>
                    ))}
                </Swiper>
            )}

            <dialog
                data-lenis-prevent
                ref={viewer}
                className="osd-full"
                aria-label={`${work.title}, full screen`}
                onClose={() => {
                    setPlaying(false);
                    setFull(false);
                }}
            >
                <div className="osd-stage">
                    {full && frame}
                    <button
                        type="button"
                        className="osd-full-button"
                        aria-label="Close full screen"
                        onClick={() => viewer.current?.close()}
                    >
                        <X aria-hidden="true" />
                    </button>
                </div>
            </dialog>
        </div>
    );
}
