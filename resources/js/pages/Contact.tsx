import type { ContactFormData, SharedPageProps } from '@/types';
import type { ReactNode } from 'react';
import { Head, useForm as useInertiaForm, usePage } from '@inertiajs/react';
import { ArrowUpRight, CheckCircle2, Mail, Phone, Send } from 'lucide-react';
import React from 'react';
import { Hero, SitePage } from '@/start-services/site/SitePage';

// the office as a point on the map: a place name would bring Google's large info card with it
const BANGLADESH_MAP =
    'https://www.google.com/maps?q=23.8012037,90.3689968&z=16&output=embed';

// The map search takes the address from its first number on: with the company
// name in front, Google pins a differently named business nearby.
const streetOf = (address: string) =>
    address.slice(Math.max(address.search(/\d/), 0));

// The US office as a point too. It holds only while the CMS address is still
// this street; a new address is searched for as written.
const usaMap = (address: string) =>
    `https://www.google.com/maps?q=${
        address.includes('1209 Mountain')
            ? '35.0916495,-106.557989&z=16'
            : encodeURIComponent(streetOf(address))
    }&output=embed`;

const initialValues: ContactFormData = {
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
};

export default function Contact() {
    const { siteSettings: site } = usePage<SharedPageProps>().props;
    const form = useInertiaForm<ContactFormData>(initialValues);
    const [submitted, setSubmitted] = React.useState(false);
    const [office, setOffice] = React.useState<'Bangladesh' | 'USA'>(
        'Bangladesh',
    );
    const phones = [site?.phoneBangladesh, site?.phoneUsa].filter(
        (phone): phone is string => !!phone,
    );
    const addresses = [
        { label: 'Bangladesh', text: site?.addressBangladesh },
        { label: 'USA', text: site?.addressUsa },
    ].filter((address) => address.text);

    // Using the map puts the address card away until the pointer leaves the map.
    // The map is another site's frame: the only sign of a press on it is that
    // this window loses focus to the frame.
    const map = React.useRef<HTMLIFrameElement>(null);
    const [exploring, setExploring] = React.useState(false);

    const leaveMap = () => {
        // give the focus back, so the next press on the map is noticed again
        map.current?.blur();
        setExploring(false);
    };

    React.useEffect(() => {
        const pressed = () => {
            if (document.activeElement === map.current) {
                setExploring(true);
            }
        };
        const elsewhere = () => leaveMap();
        // the page only hears the pointer when it is off the map, so this means it has left
        const away = (event: PointerEvent) => {
            const box = map.current?.parentElement;

            if (
                event.pointerType === 'mouse' &&
                document.activeElement === map.current &&
                !box?.contains(event.target as Node)
            ) {
                leaveMap();
            }
        };
        document.addEventListener('pointermove', away, { passive: true });
        window.addEventListener('blur', pressed);
        // a tap anywhere else brings the card back (touch screens have no pointer to leave)
        document.addEventListener('pointerdown', elsewhere);

        return () => {
            window.removeEventListener('blur', pressed);
            document.removeEventListener('pointerdown', elsewhere);
            document.removeEventListener('pointermove', away);
        };
    }, []);

    const address =
        office === 'USA' ? site?.addressUsa : site?.addressBangladesh;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        form.clearErrors();
        let hasErrors = false;

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!form.data.name || form.data.name.trim().length === 0) {
            form.setError('name', 'Name is required.');
            hasErrors = true;
        }

        if (!form.data.email || !emailRegex.test(form.data.email)) {
            form.setError(
                'email',
                'Please enter a valid email address with a domain.',
            );
            hasErrors = true;
        }

        if (form.data.phone) {
            const digitCount = form.data.phone.replace(/\D/g, '').length;

            if (digitCount < 7 || digitCount > 15) {
                form.setError(
                    'phone',
                    'Phone number must be between 7 and 15 digits.',
                );
                hasErrors = true;
            }
        }

        if (!form.data.subject || form.data.subject.trim().length === 0) {
            form.setError('subject', 'Subject is required.');
            hasErrors = true;
        }

        if (!form.data.message || form.data.message.trim().length === 0) {
            form.setError('message', 'Message is required.');
            hasErrors = true;
        }

        if (hasErrors) {
            return;
        }

        form.post('/api/contact', {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setSubmitted(true);
            },
        });
    };

    return (
        <>
            <Head>
                <title>Contact</title>
                <meta
                    name="description"
                    content="Contact Opticore Solutions Limited to discuss graphic design, video editing, digital marketing, 3D production, and web development projects."
                />
            </Head>

            <SitePage>
                <Hero
                    kicker="Get in touch"
                    title="Always ready to help"
                    underline
                >
                    Tell us what you are working on. Our team typically responds
                    within 24 hours.
                </Hero>

                <div className="osp-contact">
                    <section>
                        <h2>Send a Message</h2>
                        {submitted ? (
                            <div className="osp-sent" role="status">
                                <CheckCircle2 aria-hidden="true" />
                                <h3>Message received</h3>
                                <p>
                                    Thank you for reaching out. A specialist
                                    will review your inquiry and contact you
                                    shortly.
                                </p>
                                <button
                                    type="button"
                                    className="osp-button"
                                    onClick={() => setSubmitted(false)}
                                >
                                    Send another message
                                </button>
                            </div>
                        ) : (
                            <form className="osp-form" onSubmit={submit}>
                                <div className="osp-field">
                                    <label htmlFor="pages-contact-name">
                                        Full Name
                                    </label>
                                    <input
                                        id="pages-contact-name"
                                        type="text"
                                        required
                                        placeholder="Your name"
                                        maxLength={50}
                                        value={form.data.name}
                                        aria-invalid={!!form.errors.name}
                                        onChange={(e) =>
                                            form.setData(
                                                'name',
                                                e.target.value.replace(
                                                    /[^A-Za-z\s-]/g,
                                                    '',
                                                ),
                                            )
                                        }
                                    />
                                    {form.errors.name && (
                                        <p className="osp-error" role="alert">
                                            {form.errors.name}
                                        </p>
                                    )}
                                </div>
                                <div className="osp-field">
                                    <label htmlFor="pages-contact-email">
                                        Email Address
                                    </label>
                                    <input
                                        id="pages-contact-email"
                                        type="email"
                                        required
                                        placeholder="your@email.com"
                                        value={form.data.email}
                                        aria-invalid={!!form.errors.email}
                                        onChange={(e) =>
                                            form.setData(
                                                'email',
                                                e.target.value,
                                            )
                                        }
                                    />
                                    {form.errors.email && (
                                        <p className="osp-error" role="alert">
                                            {form.errors.email}
                                        </p>
                                    )}
                                </div>
                                <div className="osp-field">
                                    <label htmlFor="pages-contact-phone">
                                        Phone (Optional)
                                    </label>
                                    <input
                                        id="pages-contact-phone"
                                        type="tel"
                                        placeholder="+10000000000"
                                        maxLength={16}
                                        value={form.data.phone}
                                        aria-invalid={!!form.errors.phone}
                                        onChange={(e) =>
                                            form.setData(
                                                'phone',
                                                e.target.value
                                                    .replace(/[^\d+]/g, '')
                                                    .replace(/(?!^)\+/g, ''),
                                            )
                                        }
                                    />
                                    {form.errors.phone && (
                                        <p className="osp-error" role="alert">
                                            {form.errors.phone}
                                        </p>
                                    )}
                                </div>
                                <div className="osp-field">
                                    <label htmlFor="pages-contact-subject">
                                        Subject
                                    </label>
                                    <input
                                        id="pages-contact-subject"
                                        type="text"
                                        required
                                        placeholder="How can we help?"
                                        maxLength={100}
                                        value={form.data.subject}
                                        aria-invalid={!!form.errors.subject}
                                        onChange={(e) =>
                                            form.setData(
                                                'subject',
                                                e.target.value,
                                            )
                                        }
                                    />
                                    {form.errors.subject && (
                                        <p className="osp-error" role="alert">
                                            {form.errors.subject}
                                        </p>
                                    )}
                                </div>
                                <div className="osp-field osp-wide">
                                    <label htmlFor="pages-contact-message">
                                        Your Message
                                    </label>
                                    <textarea
                                        id="pages-contact-message"
                                        required
                                        rows={5}
                                        maxLength={1000}
                                        placeholder="Tell us about your project or inquiry..."
                                        value={form.data.message}
                                        aria-invalid={!!form.errors.message}
                                        onChange={(e) =>
                                            form.setData(
                                                'message',
                                                e.target.value,
                                            )
                                        }
                                    />
                                    {form.errors.message && (
                                        <p className="osp-error" role="alert">
                                            {form.errors.message}
                                        </p>
                                    )}
                                </div>
                                <span className="osp-count osp-wide">
                                    {form.data.message.length} / 1000
                                </span>
                                <button
                                    type="submit"
                                    className="osp-button osp-wide"
                                    disabled={form.processing}
                                >
                                    {form.processing
                                        ? 'Sending...'
                                        : 'Send Message'}
                                    <Send aria-hidden="true" />
                                </button>
                            </form>
                        )}
                    </section>

                    <div className="osp-side">
                        <section className="osp-reach">
                            <h2>Contact details</h2>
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
                            </ul>
                            {addresses.map((address) => (
                                <p key={address.label}>
                                    <b>{address.label} office</b>
                                    {address.text}
                                </p>
                            ))}
                        </section>
                    </div>
                </div>

                <section className="osp-visit" aria-labelledby="visit-title">
                    <div className="osp-visit-head">
                        <h2 id="visit-title">Visit us</h2>
                        {site?.addressUsa && (
                            <div
                                className="osp-filter osp-offices"
                                role="group"
                                aria-label="Show on the map"
                            >
                                {(['Bangladesh', 'USA'] as const).map(
                                    (name) => (
                                        <button
                                            key={name}
                                            type="button"
                                            aria-pressed={office === name}
                                            onClick={() => setOffice(name)}
                                        >
                                            {name} office
                                        </button>
                                    ),
                                )}
                            </div>
                        )}
                    </div>
                    <div
                        className="osp-mapbox"
                        data-exploring={exploring || undefined}
                        onMouseLeave={leaveMap}
                    >
                        <iframe
                            key={office}
                            ref={map}
                            className="osp-map"
                            title={`Opticore Solutions, ${office} office on the map`}
                            src={
                                office === 'USA' && site?.addressUsa
                                    ? usaMap(site.addressUsa)
                                    : BANGLADESH_MAP
                            }
                            loading="lazy"
                        />
                        {address && (
                            <div className="osp-place">
                                <div>
                                    <b>{office} office</b>
                                    <p>{address}</p>
                                </div>
                                <a
                                    className="osp-button"
                                    href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(office === 'USA' ? streetOf(address) : address)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Get directions
                                    <ArrowUpRight aria-hidden="true" />
                                </a>
                            </div>
                        )}
                    </div>
                </section>
            </SitePage>
        </>
    );
}

Contact.layout = (page: ReactNode) => page;
