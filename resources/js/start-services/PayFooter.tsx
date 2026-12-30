/**
 * The services pages' footer, on a light ground that the white page ends over
 * with round corners: the logo, a row of links and the social links, a line,
 * then how to reach us and the policy pages (from the CMS website settings),
 * and the payment channels SSLCommerz asks merchants to show, a wider picture for large screens
 * than for phones and tablets (pressing it opens the full list).
 */
import type { SharedPageProps } from '@/types';
import { usePage } from '@inertiajs/react';
import { Mail, Phone, X } from 'lucide-react';
import { useRef } from 'react';
import {
    BehanceIcon,
    FacebookIcon,
    InstagramIcon,
    LinkedInIcon,
    PinterestIcon,
    TikTokIcon,
    WhatsAppIcon,
    XIcon,
    YouTubeIcon,
} from '@/components/UI/SocialIcons';
import { leaves } from './frame';

const ALT =
    'Pay with Visa, Mastercard, Amex, bKash, Nagad, Rocket and other payment methods. Verified by SSLCOMMERZ';

export function PayFooter() {
    const dialog = useRef<HTMLDialogElement>(null);
    const { siteSettings: site } = usePage<SharedPageProps>().props;

    const phones = [site?.phoneBangladesh, site?.phoneUsa].filter(
        (phone): phone is string => !!phone,
    );
    const addresses = [
        { label: 'Bangladesh', text: site?.addressBangladesh },
        { label: 'USA', text: site?.addressUsa },
    ].filter((address) => address.text);
    const social = (
        [
            ['Facebook', site?.socialFacebook, FacebookIcon],
            ['Instagram', site?.socialInstagram, InstagramIcon],
            ['LinkedIn', site?.socialLinkedin, LinkedInIcon],
            ['YouTube', site?.socialYoutube, YouTubeIcon],
            ['X', site?.socialX, XIcon],
            ['Behance', site?.socialBehance, BehanceIcon],
            ['Pinterest', site?.socialPinterest, PinterestIcon],
            ['TikTok', site?.socialTiktok, TikTokIcon],
            ['WhatsApp', site?.whatsappLink, WhatsAppIcon],
        ] as const
    ).flatMap(([label, href, Icon]) => (href ? [{ label, href, Icon }] : []));

    const links = (pages: [string, string][]) =>
        pages.map(([href, label]) => (
            <li key={href}>
                <a href={href} target={leaves()}>
                    {label}
                </a>
            </li>
        ));

    return (
        <footer className="osd-foot">
            <div className="osd-in">
                <img
                    className="osd-mark"
                    src="/images/logo/opticore-logo.webp"
                    alt="Opticore Solutions Ltd."
                    width={624}
                    height={168}
                    loading="lazy"
                />

                <div className="osd-row">
                    <nav aria-label="Company">
                        <ul>
                            {links([
                                ['/about-us', 'About us'],
                                ['/blogs', 'Blog'],
                                ['/contact', 'Contact us'],
                                ['/faq', 'FAQ'],
                            ])}
                        </ul>
                    </nav>
                    {social.length > 0 && (
                        <ul className="osd-social" aria-label="Follow us">
                            {social.map(({ label, href, Icon }) => (
                                <li key={label}>
                                    <a
                                        href={href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={label}
                                        title={label}
                                    >
                                        <Icon aria-hidden="true" />
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="osd-row osd-second">
                    <ul className="osd-reach" aria-label="Contact">
                        {site?.email && (
                            <li>
                                <a href={`mailto:${site.email}`}>
                                    <Mail aria-hidden="true" />
                                    {site.email}
                                </a>
                            </li>
                        )}
                        {phones.map((phone) => (
                            <li key={phone}>
                                <a
                                    href={`tel:${phone.replace(/[^0-9+]/g, '')}`}
                                >
                                    <Phone aria-hidden="true" />
                                    {phone}
                                </a>
                            </li>
                        ))}
                    </ul>
                    <ul className="osd-legal">
                        <li className="osd-year">
                            © {new Date().getFullYear()} Opticore Solutions Ltd.
                        </li>
                        {links([
                            ['/terms-conditions', 'Terms & conditions'],
                            ['/privacy-policy', 'Privacy policy'],
                        ])}
                    </ul>
                </div>

                {addresses.map((address) => (
                    <p key={address.label} className="osd-where">
                        {address.label} office: {address.text}
                    </p>
                ))}

                <div className="osd-paybox">
                    <h2>Secure payment by SSLCommerz</h2>
                    <button
                        type="button"
                        className="osd-pay"
                        aria-label="See all payment channels"
                        onClick={() => dialog.current?.showModal()}
                    >
                        <picture>
                            <source
                                media="(min-width: 1024px)"
                                srcSet="/images/payment/pay-with-desktop.webp"
                                width={1600}
                                height={179}
                            />
                            <img
                                src="/images/payment/pay-with-tablet.webp"
                                alt={ALT}
                                width={1600}
                                height={339}
                                loading="lazy"
                                decoding="async"
                            />
                        </picture>
                        <span>Tap to see all payment channels</span>
                    </button>
                </div>
            </div>

            <dialog
                data-lenis-prevent
                ref={dialog}
                className="osd-channels"
                aria-label="Payment channels"
                onClick={(event) => {
                    if (event.target === event.currentTarget) {
                        event.currentTarget.close();
                    }
                }}
            >
                <button
                    type="button"
                    aria-label="Close"
                    onClick={() => dialog.current?.close()}
                >
                    <X aria-hidden="true" />
                </button>
                <img
                    src="/images/payment/payment-channels.webp"
                    alt="Payment channels: accepted cards, mobile banking, internet banking and e-wallets. Verified by SSLCOMMERZ"
                    width={1600}
                    height={776}
                    loading="lazy"
                />
            </dialog>
        </footer>
    );
}
