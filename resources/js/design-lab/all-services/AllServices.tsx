/**
 * Every service and sub service at once. Each service is a panel: scrolling
 * holds the one you are reading and brings the next up over it. Each sub
 * service is a row with its prices for a company, an individual and a custom
 * job, side by side. Display only.
 */
import type { Service } from '@/start-services/data';
import { usePage } from '@inertiajs/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLayoutEffect, useRef } from 'react';
import { Art } from '@/start-services/art';
import { themeOf } from '@/start-services/data';
import '@/start-services/start-services.css';
import '@/start-services/detail.css';
import './all-services.css';

gsap.registerPlugin(ScrollTrigger);

interface Pack {
    tier: 'basic' | 'advanced' | 'premium';
    individual: string;
    company: string;
    delivery: string;
    revisions: string;
}

interface Group extends Omit<Service, 'items'> {
    position: number;
    items: (Service['items'][number] & { packages: Pack[] })[];
}

const TIERS = { basic: 'Basic', advanced: 'Advanced', premium: 'Premium' };

const CUSTOMERS = [
    { id: 'company', label: 'Company' },
    { id: 'individual', label: 'Individual' },
] as const;

/** A panel's own place in the page: while pinned, GSAP's spacer holds it. */
const placeOf = (panel: HTMLElement) =>
    panel.parentElement?.classList.contains('pin-spacer')
        ? panel.parentElement
        : panel;

const goTo = (id: string, behavior: ScrollBehavior) => {
    const panel = document.getElementById(id);

    if (panel) {
        window.scrollTo({
            top: placeOf(panel).getBoundingClientRect().top + window.scrollY,
            behavior,
        });
    }
};

export default function AllServices() {
    const { categories = [] } = usePage<{ categories?: Group[] }>().props;
    const stack = useRef<HTMLElement>(null);

    useLayoutEffect(() => {
        const still = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;

        const context = gsap.context(() => {
            const panels = gsap.utils.toArray<HTMLElement>('.osd-panel');

            panels.forEach((panel, index) => {
                const next = panels[index + 1];

                if (!next) {
                    return;
                }

                // Held where it is (a tall one once its end is reached) while the next slides over it.
                ScrollTrigger.create({
                    trigger: panel,
                    start: () =>
                        panel.offsetHeight > window.innerHeight
                            ? 'bottom bottom'
                            : 'top top',
                    endTrigger: next,
                    end: 'top top',
                    pin: true,
                    pinSpacing: false,
                    onLeave: () => panel.setAttribute('data-covered', ''),
                    onEnterBack: () => panel.removeAttribute('data-covered'),
                });

                if (!still) {
                    gsap.to(panel.firstElementChild, {
                        scale: 0.94,
                        opacity: 0.35,
                        ease: 'none',
                        scrollTrigger: {
                            trigger: next,
                            start: 'top bottom',
                            end: 'top top',
                            scrub: true,
                        },
                    });
                }
            });

            if (!still) {
                gsap.utils
                    .toArray<HTMLElement>('.osd-rows > li')
                    .forEach((row) => {
                        gsap.from(row, {
                            y: 40,
                            opacity: 0,
                            duration: 0.5,
                            ease: 'power2.out',
                            scrollTrigger: {
                                trigger: row,
                                start: 'top 92%',
                                once: true,
                            },
                        });
                    });
            }
        }, stack);

        // The fonts change the panels' heights.
        void document.fonts.ready.then(() => ScrollTrigger.refresh());

        const id = window.location.hash.slice(1);

        if (id) {
            goTo(id, 'instant');
        }

        return () => context.revert();
    }, []);

    return (
        <div className="osd osd-all">
            <main ref={stack} className="osd-stack">
                <div className="osd-panel osd-first">
                    <div className="osd-panel-in">
                        <header className="osd-top">
                            {/* The home page is its own app, so a plain link. */}
                            <a href="/" className="osd-logo">
                                <img
                                    src="/images/logo/opticore-logo.webp"
                                    alt="Opticore Solutions Ltd. home"
                                    width={624}
                                    height={168}
                                />
                            </a>
                        </header>
                        <div className="osd-title">
                            <h1>Services and pricing</h1>
                            <p>Everything we do, and what it costs.</p>
                            <ul className="osd-more osd-jumps">
                                {categories.map((category) => (
                                    <li key={category.slug}>
                                        <a
                                            href={`#${category.slug}`}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                goTo(category.slug, 'smooth');
                                            }}
                                        >
                                            {category.name}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>

                {categories.map((category, index) => (
                    <section
                        key={category.slug}
                        id={category.slug}
                        className="osd-panel"
                        data-alt={index % 2 === 0 || undefined}
                        aria-labelledby={`${category.slug}-title`}
                    >
                        <div className="osd-panel-in">
                            <div className="osd-group-head">
                                <div
                                    className="osd-art"
                                    data-theme={themeOf(
                                        category,
                                        category.position,
                                    )}
                                    aria-hidden="true"
                                >
                                    <Art service={category} />
                                </div>
                                <div>
                                    <h2 id={`${category.slug}-title`}>
                                        {category.name}
                                    </h2>
                                    <p>{category.line}</p>
                                </div>
                            </div>

                            <ul className="osd-rows">
                                {category.items.map((item) => (
                                    <li key={item.slug}>
                                        <h3>{item.name}</h3>
                                        <p>{item.line}</p>
                                        <div className="osd-offers">
                                            {CUSTOMERS.map((who) => (
                                                <div key={who.id}>
                                                    <h4>{who.label}</h4>
                                                    <dl>
                                                        {item.packages.map(
                                                            (pack) => (
                                                                <div
                                                                    key={
                                                                        pack.tier
                                                                    }
                                                                >
                                                                    <dt>
                                                                        {
                                                                            TIERS[
                                                                                pack
                                                                                    .tier
                                                                            ]
                                                                        }
                                                                        <small>
                                                                            {[
                                                                                pack.delivery,
                                                                                pack.revisions,
                                                                            ]
                                                                                .filter(
                                                                                    Boolean,
                                                                                )
                                                                                .join(
                                                                                    ' · ',
                                                                                )}
                                                                        </small>
                                                                    </dt>
                                                                    <dd>
                                                                        {pack[
                                                                            who
                                                                                .id
                                                                        ] ||
                                                                            'On request'}
                                                                    </dd>
                                                                </div>
                                                            ),
                                                        )}
                                                    </dl>
                                                </div>
                                            ))}
                                            <div className="osd-quote">
                                                <h4>Custom</h4>
                                                <p>
                                                    Something different in mind?
                                                    We price it to your brief.
                                                </p>
                                                <strong>Custom quote</strong>
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </section>
                ))}
            </main>
        </div>
    );
}
