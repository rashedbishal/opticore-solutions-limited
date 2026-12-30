/**
 * The frame of the company pages (About, Contact, FAQ, Blog, Terms, Privacy):
 * the services pages' header and footer around one column of content.
 */
import type { ReactNode } from 'react';
import { Link } from '@inertiajs/react';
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

/** The page's opening: what this page is, its heading and one line under it. */
export function Hero({
    kicker,
    title,
    children,
}: {
    kicker: string;
    title: string;
    children?: ReactNode;
}) {
    return (
        <div className="osp-hero">
            <p className="osd-kicker">{kicker}</p>
            <h1>{title}</h1>
            {children && <p className="osp-lead">{children}</p>}
        </div>
    );
}

/** The closing navy tile that leads to the contact page. */
export function Ask({ title, line }: { title: string; line: string }) {
    return (
        <section className="osp-tile osp-ask" data-theme="navy">
            <div>
                <h2>{title}</h2>
                <p>{line}</p>
            </div>
            <Link href="/contact" className="osp-button">
                Contact us
                <ArrowUpRight aria-hidden="true" />
            </Link>
        </section>
    );
}
