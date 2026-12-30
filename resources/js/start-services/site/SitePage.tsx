/**
 * The frame of the company pages (About, Contact, FAQ, Blog, Terms, Privacy):
 * the services pages' header and footer around one column of content.
 */
import type { SharedPageProps } from '@/types';
import type { ReactNode } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import { PayFooter } from '../PayFooter';
import { ServicesUserMenu } from '../ServicesUserMenu';
import { WaveBackdrop } from '../WaveBackdrop';
import '../start-services.css';
import '../detail.css';
import './site.css';

export function SitePage({ children }: { children: ReactNode }) {
    return (
        <div className="osd osp">
            <WaveBackdrop />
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
                <div className="osd-actions">
                    <Link href="/services" className="osd-back">
                        Our services
                        <ArrowUpRight aria-hidden="true" />
                    </Link>
                    <ServicesUserMenu />
                </div>
            </header>
            <main className="osd-main">{children}</main>
            <PayFooter />
        </div>
    );
}

/** A pen stroke under a heading, drawn unevenly on purpose. */
function Stroke() {
    return (
        <svg className="osp-stroke" viewBox="0 0 220 18" aria-hidden="true">
            <path d="M4 11C38 6 82 4 121 6c31 1.500 62 3 93-2M46 15c34-3 71-3.500 112-2" />
        </svg>
    );
}

/** The page's opening: what this page is, its heading and one line under it. */
export function Hero({
    kicker,
    title,
    underline = false,
    children,
}: {
    kicker: string;
    title: string;
    underline?: boolean;
    children?: ReactNode;
}) {
    return (
        <div className="osp-hero">
            <p className="osd-kicker">{kicker}</p>
            <h1>{title}</h1>
            {underline && <Stroke />}
            {children && <p className="osp-lead">{children}</p>}
        </div>
    );
}

/** The closing banner that leads to the contact page. */
export function Ask({ title, line }: { title: string; line: string }) {
    const email = usePage<SharedPageProps>().props.siteSettings?.email;

    return (
        <section className="osp-ask">
            <h2>{title}</h2>
            <Stroke />
            <p>{line}</p>
            <div>
                <Link href="/contact" className="osp-button">
                    Contact us
                    <ArrowUpRight aria-hidden="true" />
                </Link>
                {email && (
                    <span>
                        or write to <a href={`mailto:${email}`}>{email}</a>
                    </span>
                )}
            </div>
        </section>
    );
}
