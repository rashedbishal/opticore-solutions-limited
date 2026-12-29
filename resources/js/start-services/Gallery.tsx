/**
 * The work shown for a sub service: one large frame with a strip of the rest
 * under it. Pictures, uploaded videos and YouTube videos; YouTube is only
 * loaded once its picture is pressed. Any of them opens over the whole window
 * (a dialog, since iPhones cannot put a page element into real full screen).
 */
import type { KeyboardEvent, PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Play, X } from 'lucide-react';
import { useRef, useState } from 'react';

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

export function Gallery({ works }: { works: Work[] }) {
    const [index, setIndex] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [full, setFull] = useState(false);
    const viewer = useRef<HTMLDialogElement>(null);
    const strip = useRef<HTMLUListElement>(null);
    const from = useRef<number | null>(null);
    const work = works[index];

    const show = (next: number) => {
        const to = (next + works.length) % works.length;
        setIndex(to);
        setPlaying(false);
        const thumb = strip.current?.children[to] as HTMLElement | undefined;

        // only the strip moves, never the page
        if (thumb && strip.current) {
            strip.current.scrollTo({
                left:
                    thumb.offsetLeft -
                    strip.current.clientWidth / 2 +
                    thumb.clientWidth / 2,
                behavior: 'smooth',
            });
        }
    };

    const keys = (event: KeyboardEvent) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            show(index + (event.key === 'ArrowLeft' ? -1 : 1));
        }
    };

    const swiped = (event: PointerEvent) => {
        const moved = from.current === null ? 0 : event.clientX - from.current;
        from.current = null;

        if (Math.abs(moved) > 40) {
            show(index + (moved < 0 ? 1 : -1));
        }
    };

    const enlarge = () => {
        setPlaying(false);
        setFull(true);
        viewer.current?.showModal();
    };

    // drawn in one place at a time, so a video never plays twice
    const frame = (
        <>
            <div className="osd-shot" key={work.id}>
                {work.type === 'video' ? (
                    <video
                        src={work.src ?? undefined}
                        aria-label={work.title}
                        controls
                        playsInline
                        preload="metadata"
                    />
                ) : work.type === 'youtube' && playing ? (
                    <iframe
                        src={`https://www.youtube-nocookie.com/embed/${work.youtube}?autoplay=1&rel=0`}
                        title={work.title}
                        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                        allowFullScreen
                    />
                ) : work.type === 'youtube' ? (
                    <button
                        type="button"
                        className="osd-play"
                        aria-label={`Play ${work.title}`}
                        onClick={() => setPlaying(true)}
                    >
                        <img src={still(work)} alt="" />
                        <span>
                            <Play aria-hidden="true" />
                        </span>
                    </button>
                ) : full ? (
                    <img src={work.src ?? ''} alt={work.title} />
                ) : (
                    <button
                        type="button"
                        className="osd-enlarge"
                        aria-label={`View ${work.title} full screen`}
                        onClick={enlarge}
                    >
                        <img src={work.src ?? ''} alt="" />
                    </button>
                )}
            </div>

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
    const swipe = {
        onPointerDown: (event: PointerEvent) => {
            from.current = event.pointerType === 'mouse' ? null : event.clientX;
        },
        onPointerUp: swiped,
    };

    return (
        <div
            className="osd-gallery"
            role="region"
            aria-label="Gallery"
            onKeyDown={keys}
        >
            <div className="osd-stage" {...swipe}>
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
                <ul className="osd-strip" ref={strip}>
                    {works.map((item, i) => (
                        <li key={item.id}>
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
                                    />
                                )}
                                {item.type !== 'image' && (
                                    <Play aria-hidden="true" />
                                )}
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <dialog
                ref={viewer}
                className="osd-full"
                aria-label={`${work.title}, full screen`}
                onClose={() => {
                    setPlaying(false);
                    setFull(false);
                }}
            >
                <div className="osd-stage" {...swipe}>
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
