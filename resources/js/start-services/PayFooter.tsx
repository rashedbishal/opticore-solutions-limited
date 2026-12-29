/**
 * The sub service page's footer: how to reach us and the policy pages (from the
 * CMS website settings), then the payment channels SSLCommerz asks merchants to
 * show, one picture each for phones, tablets and wider screens. Pressing it
 * opens the full list.
 */
import type { SharedPageProps } from '@/types';
import { usePage } from '@inertiajs/react';
import { Mail, MapPin, Phone, X } from 'lucide-react';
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

    return (
        <footer className="osd-foot">
            <div className="osd-info">
                <section>
                    <h2>Opticore Solutions Ltd.</h2>
                    <p>
                        Design, marketing, video, 3D and web work for companies
                        and individuals.
                    </p>
                </section>

                {(site?.email || phones.length > 0 || addresses.length > 0) && (
                    <section>
                        <h2>Contact</h2>
                        <ul>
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
                            {addresses.map((address) => (
                                <li key={address.label} className="osd-where">
                                    <MapPin aria-hidden="true" />
                                    <span>
                                        <b>{address.label}</b> {address.text}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <nav aria-label="Company">
                    <h2>Company</h2>
                    <ul>
                        {[
                            ['/old-web/about-us', 'About us'],
                            ['/old-web/contact', 'Contact us'],
                            ['/old-web/faq', 'FAQ'],
                            ['/old-web/terms-conditions', 'Terms & conditions'],
                            ['/old-web/privacy-policy', 'Privacy policy'],
                        ].map(([href, label]) => (
                            <li key={href}>
                                <a href={href} target={leaves()}>
                                    {label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>

            {social.length > 0 && (
                <ul className="osd-social" aria-label="Follow us">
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
            <p>© {new Date().getFullYear()} Opticore Solutions Ltd.</p>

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
