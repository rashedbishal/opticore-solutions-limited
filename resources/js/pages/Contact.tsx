import type { ContactFormData, SharedPageProps } from '@/types';
import type { ReactNode } from 'react';
import { Head, useForm as useInertiaForm, usePage } from '@inertiajs/react';
import { ArrowUpRight, CheckCircle2, Mail, Phone, Send } from 'lucide-react';
import React from 'react';
import { Hero, SitePage } from '@/start-services/site/SitePage';

const BANGLADESH_MAP =
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3650.4890191049462!2d90.36899679999999!3d23.801203700000002!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3755c711e66e7703%3A0x6262d3b99b8ae3d4!2sOpticore%20solutions%20Ltd!5e0!3m2!1sen!2sbd!4v1776248482450!5m2!1sen!2sbd';

// The map search takes the address from its first number on: with the company
// name in front, Google pins a differently named business nearby.
const streetOf = (address: string) =>
    address.slice(Math.max(address.search(/\d/), 0));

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
                    <div className="osp-mapbox">
                        <iframe
                            key={office}
                            className="osp-map"
                            title={`Opticore Solutions, ${office} office on the map`}
                            src={
                                office === 'USA' && site?.addressUsa
                                    ? `https://www.google.com/maps?q=${encodeURIComponent(streetOf(site.addressUsa))}&output=embed`
                                    : BANGLADESH_MAP
                            }
                            loading="lazy"
                        />
                        {address && (
                            <div className="osp-place">
                                <b>{office} office</b>
                                <p>{address}</p>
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
