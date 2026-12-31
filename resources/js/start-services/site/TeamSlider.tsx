/**
 * The team as a row of capsules: a round picture at one end, name and role at the other. Under the pointer, on
 * keyboard focus or at a tap the two change places. The row moves on one step every few seconds; it waits while a
 * capsule is pointed at, focused or turned over by a tap. It can also be swiped, dragged or turned with the arrows.
 */
import 'swiper/css';
import type { Swiper as Slider } from 'swiper';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { A11y, Autoplay, Keyboard } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';

export interface Member {
    name: string;
    role: string;
    photo?: string | null;
}

/** The letters shown for someone without a picture: of the first and the last word of the name. */
const initials = (name: string) => {
    const words = name.trim().split(/\s+/);

    return [words[0], words.length > 1 ? words[words.length - 1] : '']
        .map((word) => (/^\d+$/.test(word) ? word : word.charAt(0)))
        .join('')
        .toUpperCase();
};

export function TeamSlider({ team }: { team: Member[] }) {
    const [slider, setSlider] = useState<Slider | null>(null);
    // the capsule turned by a tap (a finger cannot hover)
    const [open, setOpen] = useState<number | null>(null);

    const hold = () => slider?.autoplay.pause();
    const carryOn = () => slider?.autoplay.resume();

    // a tap turns a capsule over, and the row waits while it is read
    const turnOver = (index: number) => {
        if (open === index) {
            setOpen(null);
            carryOn();
        } else {
            setOpen(index);
            hold();
        }
    };

    return (
        <section className="osp-team" aria-labelledby="team-title">
            <div className="osp-team-head">
                <h2 id="team-title">Our team</h2>
                <div>
                    <button
                        type="button"
                        aria-label="Previous team members"
                        onClick={() => slider?.slidePrev()}
                    >
                        <ArrowLeft aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        aria-label="Next team members"
                        onClick={() => slider?.slideNext()}
                    >
                        <ArrowRight aria-hidden="true" />
                    </button>
                </div>
            </div>

            <div onFocus={hold} onBlur={carryOn}>
                <Swiper
                    modules={[A11y, Autoplay, Keyboard]}
                    keyboard={{ enabled: true, onlyInViewport: true }}
                    autoplay={{
                        delay: 3200,
                        disableOnInteraction: false,
                        pauseOnMouseEnter: true,
                    }}
                    loop
                    speed={750}
                    grabCursor
                    spaceBetween={10}
                    slidesPerView={2.4}
                    breakpoints={{
                        360: { slidesPerView: 2.7 },
                        480: { slidesPerView: 3.4 },
                        640: { slidesPerView: 4.4, spaceBetween: 14 },
                        900: { slidesPerView: 5.4, spaceBetween: 16 },
                        1200: { slidesPerView: 6.4, spaceBetween: 16 },
                    }}
                    onSwiper={setSlider}
                    onSlideChange={() => setOpen(null)}
                >
                    {team.map((member, index) => (
                        <SwiperSlide key={`${index}-${member.name}`}>
                            <button
                                type="button"
                                className="osp-card"
                                data-open={open === index || undefined}
                                aria-pressed={open === index}
                                onClick={() => turnOver(index)}
                            >
                                <span className="osp-face">
                                    {member.photo ? (
                                        <img
                                            src={member.photo}
                                            alt=""
                                            loading="lazy"
                                            draggable={false}
                                        />
                                    ) : (
                                        <span aria-hidden="true">
                                            {initials(member.name)}
                                        </span>
                                    )}
                                </span>
                                <span className="osp-who">
                                    <b>{member.name}</b>
                                    <span>{member.role}</span>
                                </span>
                                {/* the same words for the turned capsule: they fade in at the top */}
                                <span
                                    className="osp-who"
                                    data-turned
                                    aria-hidden="true"
                                >
                                    <b>{member.name}</b>
                                    <span>{member.role}</span>
                                </span>
                            </button>
                        </SwiperSlide>
                    ))}
                </Swiper>
            </div>
        </section>
    );
}
