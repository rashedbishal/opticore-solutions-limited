/**
 * The services pages' footer, on a light ground that the white page ends over
 * with round corners: the logo, a row of links and the social links, a line,
 * then how to reach us and the policy pages (from the CMS website settings),
 * and the payment channels SSLCommerz asks merchants to show, one picture each
 * for phones, tablets and wider screens (pressing it opens the full list).
 */
import type { SharedPageProps } from '@/types';
import { usePage } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useRef } from 'react';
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
    const social = [
        ['Facebook', site?.socialFacebook],
        ['Instagram', site?.socialInstagram],
        ['LinkedIn', site?.socialLinkedin],
        ['YouTube', site?.socialYoutube],
        ['X', site?.socialX],
        ['Behance', site?.socialBehance],
        ['Pinterest', site?.socialPinterest],
        ['TikTok', site?.socialTiktok],
        ['WhatsApp', site?.whatsappLink],
    ].filter((entry): entry is [string, string] => !!entry[1]);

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
                                ['/old-web/about-us', 'About us'],
                                ['/old-web/blogs', 'Blog'],
                                ['/old-web/contact', 'Contact us'],
                                ['/old-web/faq', 'FAQ'],
                            ])}
                        </ul>
                    </nav>
                    {social.length > 0 && (
                        <ul aria-label="Follow us">
                            {social.map(([label, href]) => (
                                <li key={label}>
                                    <a
                                        href={href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        {label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="osd-row osd-second">
                    <ul aria-label="Contact">
                        {site?.email && (
                            <li>
                                <a href={`mailto:${site.email}`}>
                                    {site.email}
                                </a>
                            </li>
                        )}
                        {phones.map((phone) => (
                            <li key={phone}>
                                <a
                                    href={`tel:${phone.replace(/[^0-9+]/g, '')}`}
                                >
                                    {phone}
                                </a>
                            </li>
                        ))}
                    </ul>
                    <ul>
                        <li className="osd-year">
                            © {new Date().getFullYear()} Opticore Solutions Ltd.
                        </li>
                        {links([
                            ['/old-web/terms-conditions', 'Terms & conditions'],
                            ['/old-web/privacy-policy', 'Privacy policy'],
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
                            <source
                                media="(min-width: 640px)"
                                srcSet="/images/payment/pay-with-tablet.webp"
                                width={1600}
                                height={339}
                            />
                            <img
                                src="/images/payment/pay-with-mobile.webp"
                                alt={ALT}
                                width={626}
                                height={1600}
                                loading="lazy"
                                decoding="async"
                            />
                        </picture>
                    </button>
                </div>
            </div>

            <dialog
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
