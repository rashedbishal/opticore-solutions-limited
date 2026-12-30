/**
 * The team as a slider the visitor moves themselves (it never moves on its own):
 * swipe it with a finger or drag it with the mouse (Swiper), press the arrows, or
 * drag along the ruler underneath, which has one mark for each person and lights
 * up the ones in view.
 */
import 'swiper/css';
import type { Swiper as Slider } from 'swiper';
import { ArrowLeft, ArrowRight, UserRound } from 'lucide-react';
import { useState } from 'react';
import { A11y, Keyboard } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';

export interface Member {
    name: string;
    role: string;
    photo?: string | null;
}

export function TeamSlider({ team }: { team: Member[] }) {
    const [slider, setSlider] = useState<Slider | null>(null);
    const [view, setView] = useState({ first: 0, count: 1 });
    const last = team.length - view.count;

    const read = (swiper: Slider) => {
        const perView = Number(swiper.params.slidesPerView) || 1;
        const count = Math.max(1, Math.floor(perView));
        const first = swiper.isEnd
            ? team.length - count
            : Math.min(team.length - count, swiper.activeIndex);

        setView({ first, count });
    };

    // the arrows go round: past the last comes the first, and before the first the last
    const turn = (way: 1 | -1) => {
        const end = way === 1 ? view.first >= last : view.first <= 0;
        const next = way === 1 ? 0 : last;

        slider?.slideTo(end ? next : view.first + way * view.count);
    };

    const inView = (index: number) =>
        index >= view.first && index < view.first + view.count;

    return (
        <section className="osp-team" aria-labelledby="team-title">
            <div className="osp-team-head">
                <h2 id="team-title">Our team</h2>
                <div>
                    <button
                        type="button"
                        aria-label="Previous team members"
                        disabled={last <= 0}
                        onClick={() => turn(-1)}
                    >
                        <ArrowLeft aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        aria-label="Next team members"
                        disabled={last <= 0}
                        onClick={() => turn(1)}
                    >
                        <ArrowRight aria-hidden="true" />
                    </button>
                </div>
            </div>

            <Swiper
                modules={[A11y, Keyboard]}
                keyboard={{ enabled: true, onlyInViewport: true }}
                speed={650}
                grabCursor
                rewind
                spaceBetween={10}
                slidesPerView={3.2}
                breakpoints={{
                    360: { slidesPerView: 3.4 },
                    480: { slidesPerView: 4.3 },
                    640: { slidesPerView: 5.3, spaceBetween: 14 },
                    900: { slidesPerView: 6, spaceBetween: 16 },
                    1200: { slidesPerView: 7, spaceBetween: 16 },
                }}
                wrapperTag="ul"
                onSwiper={(swiper) => {
                    setSlider(swiper);
                    read(swiper);
                }}
                onSlideChange={read}
                onReachEnd={read}
                onBreakpoint={read}
            >
                {team.map((member, index) => (
                    <SwiperSlide tag="li" key={`${index}-${member.name}`}>
                        <div className="osp-face">
                            {member.photo ? (
                                <img
                                    src={member.photo}
                                    alt=""
                                    loading="lazy"
                                    draggable={false}
                                />
                            ) : (
                                <UserRound aria-hidden="true" />
                            )}
                        </div>
                        <h3>{member.name}</h3>
                        <p>{member.role}</p>
                    </SwiperSlide>
                ))}
            </Swiper>

            <div className="osp-ruler">
                <div aria-hidden="true">
                    {team.map((member, index) => (
                        <i
                            key={member.name}
                            data-on={inView(index) || undefined}
                        />
                    ))}
                </div>
                <input
                    type="range"
                    aria-label="Move through the team"
                    aria-valuetext={`${view.first + 1} to ${view.first + view.count} of ${team.length}`}
                    min={0}
                    max={last}
                    value={view.first}
                    onChange={(event) =>
                        slider?.slideTo(Number(event.target.value), 300)
                    }
                />
                <p aria-hidden="true">
                    {view.count > 1
                        ? `${view.first + 1}–${view.first + view.count}`
                        : view.first + 1}{' '}
                    of {team.length}
                </p>
            </div>
        </section>
    );
}
