/**
 * The details page of one sub service: what it is, what is included, how the
 * work goes, and the packages. Words and prices come from the CMS; whatever is
 * empty there is left out. Choosing a package only marks it for now.
 */
import type { Customer, Service } from './data';
import { Link } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Check, Clock, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Art } from './art';
import { customerFrom, themeOf } from './data';
import './start-services.css';
import './detail.css';

interface Package {
    tier: 'basic' | 'advanced' | 'premium';
    summary: string;
    price: Record<Customer, string>;
    delivery: string;
    revisions: string;
    features: string[];
}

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
    };
    steps: { name: string; line: string }[];
}

const TIERS = {
    basic: { name: 'Basic', line: 'The essentials, done well.' },
    advanced: { name: 'Advanced', line: 'More room to explore and refine.' },
    premium: { name: 'Premium', line: 'The complete treatment.' },
};

export default function ServiceDetail({
    category,
    position,
    service,
    steps,
}: Props) {
    // Chosen on the home page, and only there.
    const customer: Customer =
        customerFrom(window.location.search) ?? 'individual';
    const [chosen, setChosen] = useState<string | null>(null);
    const others = category.items.filter((item) => item.slug !== service.slug);

    return (
        <div className="osd">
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
                <Link
                    href={`/start-services?for=${customer}#${category.slug}`}
                    className="osd-back"
                >
                    <ArrowLeft aria-hidden="true" />
                    {category.name}
                </Link>
            </header>

            <main className="osd-main">
                <section className="osd-hero">
                    <div className="osd-intro">
                        <p className="osd-kicker">{category.name}</p>
                        <h1>{service.name}</h1>
                        <p className="osd-lead">{service.line}</p>
                        {service.overview && (
                            <p className="osd-overview">{service.overview}</p>
                        )}
                        <a href="#packages" className="osd-jump">
                            See packages
                            <ArrowRight aria-hidden="true" />
                        </a>
                    </div>
                    <div
                        className="osd-art"
                        data-theme={themeOf(category, position)}
                        aria-hidden="true"
                    >
                        <Art service={category} />
                    </div>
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

                <section id="packages">
                    <div className="osd-head">
                        <h2>Choose a package</h2>
                        <p className="osd-for">
                            Prices for{' '}
                            {customer === 'company'
                                ? 'companies'
                                : 'individuals'}
                            . <a href="/">Change on the home page</a>
                        </p>
                    </div>

                    <ul className="osd-packs">
                        {service.packages.map((pack) => {
                            const tier = TIERS[pack.tier];
                            const price = pack.price[customer];
                            const on = chosen === pack.tier;

                            return (
                                <li key={pack.tier} data-on={on || undefined}>
                                    <h3>{tier.name}</h3>
                                    <p className="osd-summary">
                                        {pack.summary || tier.line}
                                    </p>
                                    <p
                                        className="osd-price"
                                        data-none={!price || undefined}
                                    >
                                        {price || 'Price on request'}
                                    </p>
                                    {(pack.delivery || pack.revisions) && (
                                        <p className="osd-terms">
                                            {pack.delivery && (
                                                <span>
                                                    <Clock aria-hidden="true" />
                                                    {pack.delivery}
                                                </span>
                                            )}
                                            {pack.revisions && (
                                                <span>
                                                    <RefreshCw aria-hidden="true" />
                                                    {pack.revisions}
                                                </span>
                                            )}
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
                                        aria-pressed={on}
                                        aria-label={`Choose ${tier.name}`}
                                        onClick={() => setChosen(pack.tier)}
                                    >
                                        {on ? 'Selected' : 'Choose'}
                                        {on && <Check aria-hidden="true" />}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>

                    <div
                        className="osd-custom"
                        data-on={chosen === 'custom' || undefined}
                    >
                        <div>
                            <h3>Need something different?</h3>
                            <p>
                                Tell us what you have in mind and we’ll quote
                                it.
                            </p>
                        </div>
                        <button
                            type="button"
                            aria-pressed={chosen === 'custom'}
                            onClick={() => setChosen('custom')}
                        >
                            {chosen === 'custom'
                                ? 'Custom quote selected'
                                : 'Get a custom quote'}
                        </button>
                    </div>
                </section>

                {others.length > 0 && (
                    <nav aria-label={`More in ${category.name}`}>
                        <h2>More in {category.name}</h2>
                        <ul className="osd-more">
                            {others.map((item) => (
                                <li key={item.slug}>
                                    <Link
                                        href={`/start-services/${category.slug}/${item.slug}?for=${customer}`}
                                    >
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                )}
            </main>
        </div>
    );
}
