/**
 * The details page of one sub service: its gallery, what it is, what is
 * included, how the work goes, and the packages. Words and prices come from the CMS; whatever is
 * empty there is left out. Choosing a package only marks it for now.
 */
import type { Service } from './data';
import type { Work } from './Gallery';
import type { SearchGroup } from './Search';
import type { Currency } from '@/lib/currency';
import { Link } from '@inertiajs/react';
import { Check, Clock, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Fold } from '@/components/UI/Fold';
import { amountOf, formatPrice, useCurrency } from '@/lib/currency';
import { Art } from './art';
import { themeOf } from './data';
import { leaves, reportPath } from './frame';
import { Gallery } from './Gallery';
import { PayFooter } from './PayFooter';
import { Search } from './Search';
import { ServicesUserMenu } from './ServicesUserMenu';
import { useHeaderGlass } from './useHeaderGlass';
import { useSmoothScroll } from './useSmoothScroll';
import './start-services.css';
import './detail.css';
import { WaveBackdrop } from './WaveBackdrop';

/** One of the sub category's services (CMS: Services): Basic, Advanced, Premium, Custom, or any others. */
interface Package {
    slug: string;
    name: string;
    summary: string;
    price: string;
    delivery: string;
    features: string[];
    /** A Custom service has everything the others have, but no price: it is quoted. */
    custom: boolean;
}

// the package we recommend, in every service (by name, for now; the CMS has no setting for it yet)
const RECOMMENDED = /^advanced\b/i;

interface Props {
    category: Service;
    position: number;
    service: {
        slug: string;
        name: string;
        line: string;
        overview: string;
        includes: string[];
        packages: Package[];
        faqs: { question: string; answer: string }[];
    };
    steps: { name: string; line: string }[];
    /** What clients say: empty while the CMS switch (Website settings) is off, or when there are none. */
    reviews?: {
        name: string;
        type: string;
        rating: number;
        comment: string;
        image: string | null;
    }[];
    gallery: Work[];
    search: SearchGroup[];
    /** Taka for one US dollar, for the BDT | USD switch; null when the rate cannot be had (then only taka is shown). */
    usdRate?: number | null;
}

/** The small BDT | USD switch. One choice for the whole page (and the site): every card follows it. */
function CurrencySwitch({
    currency,
    onChange,
}: {
    currency: Currency;
    onChange: (next: Currency) => void;
}) {
    return (
        <div className="osd-currency" role="group" aria-label="Show prices in">
            {(
                [
                    ['BDT', 'Bangladeshi taka'],
                    ['USD', 'US dollars'],
                ] as [Currency, string][]
            ).map(([code, name]) => (
                <button
                    key={code}
                    type="button"
                    aria-pressed={currency === code}
                    aria-label={`${code}: ${name}`}
                    onClick={() => onChange(code)}
                >
                    {code}
                </button>
            ))}
        </div>
    );
}

function Price({
    value,
    custom,
    currency,
    rate,
    onCurrency,
}: {
    value: string;
    custom: boolean;
    currency: Currency;
    rate: number | null;
    onCurrency: (next: Currency) => void;
}) {
    if (custom) {
        return (
            <p className="osd-price" data-none>
                Custom quote
            </p>
        );
    }

    const bdt = amountOf(value);

    // (text that is not a plain amount is shown as written; it is never converted or charged)
    if (bdt === null) {
        return (
            <p className="osd-price" data-none={!value || undefined}>
                {value || 'Price on request'}
            </p>
        );
    }

    return (
        <div className="osd-priceline">
            <p className="osd-price">{formatPrice(bdt, currency, rate)}</p>
            {rate !== null && (
                <CurrencySwitch currency={currency} onChange={onCurrency} />
            )}
        </div>
    );
}

export default function ServiceDetail({
    category,
    position,
    service,
    steps,
    gallery,
    search,
    reviews = [],
    usdRate = null,
}: Props) {
    useSmoothScroll();
    const [currency, setCurrency] = useCurrency(usdRate);
    useHeaderGlass();
    const base = '/services';
    useEffect(() => reportPath(), []);
    const [opening, setOpening] = useState<string | null>(null);
    // Pressing Back from the login (or checkout) page brings this page back exactly as it was left, "Opening…" and the
    // disabled buttons included, because the browser keeps the page frozen. Starting afresh on every return fixes that.
    useEffect(() => {
        const back = (e: PageTransitionEvent) => {
            if (e.persisted) {
                setOpening(null);
            }
        };

        window.addEventListener('pageshow', back);

        return () => window.removeEventListener('pageshow', back);
    }, []);
    // Choose leads to the checkout of that service, in the whole window (from inside the services frame too): a visitor who
    // is not signed in is sent to log in first and comes back to that checkout. A Custom service has no price: it leads to the
    // contact page.
    const choose = (pack: Package) => {
        setOpening(pack.slug);
        // (if the next page never comes, for example the connection drops, the buttons must not stay stuck)
        window.setTimeout(() => setOpening(null), 10000);
        window.top?.location.assign(
            pack.custom
                ? '/contact'
                : `${base}/${category.slug}/${service.slug}/${pack.slug}/checkout`,
        );
    };
    const others = category.items.filter((item) => item.slug !== service.slug);

    return (
        <div className="osd">
            <WaveBackdrop />
            <header className="osd-top">
                {/* The home page is its own app, so a plain link. */}
                <a href="/" target={leaves()} className="osd-logo">
                    <img
                        src="/images/logo/opticore-logo.webp"
                        alt="Opticore Solutions Ltd. home"
                        width={624}
                        height={168}
                    />
                </a>
                <div className="osd-actions">
                    <Search groups={search} />
                    <ServicesUserMenu />
                </div>
            </header>

            <main className="osd-main">
                {gallery.length > 0 ? (
                    <Gallery works={gallery} />
                ) : (
                    <div
                        className="osd-art"
                        data-theme={themeOf(category, position)}
                        aria-hidden="true"
                    >
                        <Art service={category} />
                    </div>
                )}

                <section className="osd-hero">
                    <div className="osd-intro">
                        <p className="osd-kicker">{category.name}</p>
                        <h1>{service.name}</h1>
                        <p className="osd-lead">{service.line}</p>
                        {service.overview && (
                            <p className="osd-overview">{service.overview}</p>
                        )}
                    </div>
                </section>

                <section id="packages">
                    <div className="osd-head">
                        <h2>Choose a package</h2>
                    </div>

                    <ul className="osd-packs">
                        {service.packages.map((pack) => {
                            const on = opening === pack.slug;
                            const best = RECOMMENDED.test(pack.name.trim());

                            return (
                                <li
                                    key={pack.slug}
                                    data-on={on || undefined}
                                    data-best={best || undefined}
                                >
                                    <h3>{pack.name}</h3>
                                    {best && (
                                        <p className="osd-best">Recommended</p>
                                    )}
                                    {pack.summary && (
                                        <p className="osd-summary">
                                            {pack.summary}
                                        </p>
                                    )}
                                    <Price
                                        value={pack.price}
                                        custom={pack.custom}
                                        currency={currency}
                                        rate={usdRate}
                                        onCurrency={setCurrency}
                                    />
                                    {pack.delivery && (
                                        <p className="osd-terms">
                                            <span>
                                                <Clock aria-hidden="true" />
                                                {pack.delivery}
                                            </span>
                                        </p>
                                    )}
                                    <ul>
                                        {pack.features.map((feature) => (
                                            <li key={feature}>
                                                <Check aria-hidden="true" />
                                                {feature}
                                            </li>
                                        ))}
                                    </ul>
                                    <button
                                        type="button"
                                        aria-label={
                                            pack.custom
                                                ? `Get a custom quote for ${service.name}`
                                                : `Choose ${pack.name}`
                                        }
                                        disabled={opening !== null}
                                        onClick={() => choose(pack)}
                                    >
                                        {on
                                            ? 'Opening…'
                                            : pack.custom
                                              ? 'Get a custom quote'
                                              : 'Choose'}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </section>

                {service.includes.length > 0 && (
                    <section>
                        <h2>What you get</h2>
                        <ul className="osd-includes">
                            {service.includes.map((line) => (
                                <li key={line}>
                                    <Check aria-hidden="true" />
                                    {line}
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                {steps.length > 0 && (
                    <section>
                        <h2>How it works</h2>
                        <ol className="osd-steps">
                            {steps.map((step) => (
                                <li key={step.name}>
                                    <h3>{step.name}</h3>
                                    <p>{step.line}</p>
                                </li>
                            ))}
                        </ol>
                    </section>
                )}

                {service.faqs.length > 0 && (
                    <section id="questions">
                        <div className="osd-head">
                            <h2>Questions</h2>
                        </div>
                        <div className="osd-faq">
                            {service.faqs.map((faq) => (
                                <Fold key={faq.question} summary={faq.question}>
                                    <p>{faq.answer}</p>
                                </Fold>
                            ))}
                        </div>
                    </section>
                )}

                {reviews.length > 0 && (
                    <section id="reviews" aria-labelledby="osd-reviews-title">
                        <div className="osd-head">
                            <h2 id="osd-reviews-title">What clients say</h2>
                        </div>
                        <ul className="osd-reviews">
                            {reviews.map((review, index) => (
                                <li key={`${review.name}-${index}`}>
                                    <p
                                        className="osd-stars"
                                        role="img"
                                        aria-label={`${review.rating} out of 5 stars`}
                                    >
                                        {[1, 2, 3, 4, 5].map((star) => (
                                            <Star
                                                key={star}
                                                aria-hidden="true"
                                                data-on={
                                                    star <= review.rating ||
                                                    undefined
                                                }
                                            />
                                        ))}
                                    </p>
                                    <blockquote>{review.comment}</blockquote>
                                    <footer>
                                        {review.image && (
                                            <img
                                                src={review.image}
                                                alt=""
                                                width={44}
                                                height={44}
                                                loading="lazy"
                                                decoding="async"
                                                onError={(event) => {
                                                    event.currentTarget.hidden = true;
                                                }}
                                            />
                                        )}
                                        <span>
                                            <strong>{review.name}</strong>
                                            {review.type && (
                                                <small>{review.type}</small>
                                            )}
                                        </span>
                                    </footer>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                {others.length > 0 && (
                    <nav aria-label={`More in ${category.name}`}>
                        <h2>More in {category.name}</h2>
                        <ul className="osd-kin">
                            {others.map((item) => (
                                <li key={item.slug}>
                                    <Link
                                        href={`${base}/${category.slug}/${item.slug}`}
                                        prefetch="hover"
                                        cacheFor="1m"
                                    >
                                        {/* the colour and the category's mark show where there is no picture */}
                                        <span
                                            className="osd-kin-face"
                                            data-theme={themeOf(
                                                category,
                                                category.items.indexOf(item),
                                            )}
                                            aria-hidden="true"
                                        >
                                            {category.icon && (
                                                <svg
                                                    viewBox="0 0 24 24"
                                                    dangerouslySetInnerHTML={{
                                                        __html: category.icon,
                                                    }}
                                                />
                                            )}
                                            {item.image && (
                                                <img
                                                    src={item.image}
                                                    alt=""
                                                    loading="lazy"
                                                    decoding="async"
                                                    // a picture that is gone leaves the colour
                                                    onError={(event) => {
                                                        event.currentTarget.hidden = true;
                                                    }}
                                                />
                                            )}
                                        </span>
                                        <h3>{item.name}</h3>
                                        {item.line && <p>{item.line}</p>}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                )}
            </main>

            <PayFooter />
        </div>
    );
}
