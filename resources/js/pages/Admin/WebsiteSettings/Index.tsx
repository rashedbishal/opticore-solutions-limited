import type { FormEventHandler, ReactNode } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Mail, MapPin, MessageSquareQuote, Share2 } from 'lucide-react';
import { useState } from 'react';
import { QUIET } from '@/cms-glass/buttons';
import { CmsErrorDialog } from '@/components/Admin/CmsErrorDialog';
import { SaveAction } from '@/components/Admin/RowActions';
import AdminLayout from '@/components/Layout/AdminLayout';
import {
    BehanceIcon,
    FacebookIcon,
    InstagramIcon,
    LinkedInIcon,
    PinterestIcon,
    TikTokIcon,
    XIcon,
    YouTubeIcon,
} from '@/components/UI/SocialIcons';

interface SiteSettingData {
    contact_email: string | null;
    phone_usa: string | null;
    phone_bangladesh: string | null;
    whatsapp_number?: string | null;
    address_usa: string | null;
    address_usa_map_url: string | null;
    address_bangladesh: string | null;
    address_bangladesh_map_url: string | null;
    social_facebook: string | null;
    social_x: string | null;
    social_instagram: string | null;
    social_linkedin: string | null;
    social_youtube: string | null;
    social_behance: string | null;
    social_pinterest: string | null;
    social_tiktok: string | null;
    bin?: string | null;
    legal_name?: string | null;
    challan_address?: string | null;
    responsible_name?: string | null;
    responsible_designation?: string | null;
}

interface Props {
    settings: SiteSettingData;
    canSwitchReviews?: boolean;
    showReviews?: boolean;
    /** When the settings were last saved: a save is refused if someone else changed them since. */
    version?: number;
}

const INPUT =
    'block w-full rounded-lg border border-white/8 bg-white/4 px-4 py-2.5 text-sm text-white placeholder-white/20 transition-all outline-none focus:border-violet-500/50 focus:bg-violet-500/5';
const LABEL =
    'mb-1.5 block font-mono text-[10px] font-medium tracking-[0.18em] text-violet-400/70 uppercase';
const SECTION_TITLE =
    'mb-6 flex items-center gap-2 text-sm font-semibold text-white';
const CARD =
    'relative overflow-hidden rounded-xl border border-violet-500/15 bg-[#060c1a]/80 p-8 backdrop-blur-sm';
const CARD_ACCENT =
    'pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/40 to-transparent';

const SOCIAL_FIELDS = [
    {
        key: 'social_facebook' as const,
        label: 'Facebook',
        icon: FacebookIcon,
        placeholder: 'https://www.facebook.com/yourpage',
    },
    {
        key: 'social_x' as const,
        label: 'X (Twitter)',
        icon: XIcon,
        placeholder: 'https://x.com/yourhandle',
    },
    {
        key: 'social_instagram' as const,
        label: 'Instagram',
        icon: InstagramIcon,
        placeholder: 'https://www.instagram.com/yourhandle',
    },
    {
        key: 'social_linkedin' as const,
        label: 'LinkedIn',
        icon: LinkedInIcon,
        placeholder: 'https://www.linkedin.com/in/yourpage',
    },
    {
        key: 'social_youtube' as const,
        label: 'YouTube',
        icon: YouTubeIcon,
        placeholder: 'https://www.youtube.com/@yourchannel',
    },
    {
        key: 'social_behance' as const,
        label: 'Behance',
        icon: BehanceIcon,
        placeholder: 'https://www.behance.net/yourprofile',
    },
    {
        key: 'social_pinterest' as const,
        label: 'Pinterest',
        icon: PinterestIcon,
        placeholder: 'https://www.pinterest.com/yourprofile',
    },
    {
        key: 'social_tiktok' as const,
        label: 'TikTok',
        icon: TikTokIcon,
        placeholder: 'https://www.tiktok.com/@yourhandle',
    },
];

export default function WebsiteSettingsIndex({
    settings,
    canSwitchReviews = false,
    showReviews = false,
    version,
}: Props) {
    const [errorMessages, setErrorMessages] = useState<string[]>([]);
    const { data, setData, put, processing, transform } = useForm({
        contact_email: settings.contact_email ?? '',
        phone_usa: settings.phone_usa ?? '',
        phone_bangladesh: settings.phone_bangladesh ?? '',
        whatsapp_number: settings.whatsapp_number ?? '',
        address_usa: settings.address_usa ?? '',
        address_usa_map_url: settings.address_usa_map_url ?? '',
        address_bangladesh: settings.address_bangladesh ?? '',
        address_bangladesh_map_url: settings.address_bangladesh_map_url ?? '',
        social_facebook: settings.social_facebook ?? '',
        social_x: settings.social_x ?? '',
        social_instagram: settings.social_instagram ?? '',
        social_linkedin: settings.social_linkedin ?? '',
        social_youtube: settings.social_youtube ?? '',
        social_behance: settings.social_behance ?? '',
        social_pinterest: settings.social_pinterest ?? '',
        social_tiktok: settings.social_tiktok ?? '',
        bin: settings.bin ?? '',
        legal_name: settings.legal_name ?? '',
        challan_address: settings.challan_address ?? '',
        responsible_name: settings.responsible_name ?? '',
        responsible_designation: settings.responsible_designation ?? '',
    });

    // the page stays open after a save, so always the latest version (a save by someone else is refused)
    transform((formData) => ({ ...formData, _version: version ?? '' }));

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        put('/admin/website-settings', {
            preserveScroll: true,
            onError: (errs) =>
                setErrorMessages(
                    Object.values(errs).filter(Boolean) as string[],
                ),
        });
    };

    return (
        <>
            <CmsErrorDialog
                messages={errorMessages}
                onClose={() => setErrorMessages([])}
            />
            <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-white">
                        Website settings
                    </h1>
                </div>

                {canSwitchReviews && (
                    <div className={CARD}>
                        <div className={CARD_ACCENT} />
                        <h2 className={SECTION_TITLE}>
                            <MessageSquareQuote className="h-4 w-4 text-violet-400" />{' '}
                            Client reviews on the website
                        </h2>
                        <p className="mb-4 text-sm text-white/60">
                            Shows a &ldquo;What clients say&rdquo; section below
                            Questions on every sub category page, with the
                            reviews of that sub category (set in Review
                            Control). A page with no reviews shows nothing. Only
                            the mother admin can change this.
                        </p>
                        <button
                            type="button"
                            role="switch"
                            data-glass
                            aria-checked={showReviews}
                            onClick={() =>
                                router.put(
                                    '/admin/website-settings/reviews',
                                    { show_reviews: !showReviews },
                                    { preserveScroll: true },
                                )
                            }
                            className={QUIET}
                        >
                            {showReviews
                                ? 'Shown: click to hide the reviews'
                                : 'Hidden: click to show the reviews'}
                        </button>
                    </div>
                )}

                <div className={CARD}>
                    <div className={CARD_ACCENT} />
                    <h2 className={SECTION_TITLE}>
                        <Mail className="h-4 w-4 text-violet-400" /> Contact
                        Details
                    </h2>
                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                            <label
                                htmlFor="website-settings-index-contact-email"
                                className={LABEL}
                            >
                                Contact Email
                            </label>
                            <input
                                id="website-settings-index-contact-email"
                                aria-label="Contact Email"
                                type="email"
                                value={data.contact_email}
                                onChange={(e) =>
                                    setData('contact_email', e.target.value)
                                }
                                placeholder="hello@example.com"
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="website-settings-index-phone"
                                className={LABEL}
                            >
                                Phone (USA)
                            </label>
                            <input
                                id="website-settings-index-phone"
                                aria-label="Phone (USA)"
                                type="text"
                                value={data.phone_usa}
                                onChange={(e) =>
                                    setData('phone_usa', e.target.value)
                                }
                                placeholder="+1 (575) 303-6925"
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="website-settings-index-phone-2"
                                className={LABEL}
                            >
                                Phone (Bangladesh)
                            </label>
                            <input
                                id="website-settings-index-phone-2"
                                aria-label="Phone (Bangladesh)"
                                type="text"
                                value={data.phone_bangladesh}
                                onChange={(e) =>
                                    setData('phone_bangladesh', e.target.value)
                                }
                                placeholder="+88-01XXXXXXXXX"
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="website-settings-index-whatsapp"
                                className={LABEL}
                            >
                                WhatsApp (project room button)
                            </label>
                            <input
                                id="website-settings-index-whatsapp"
                                aria-label="WhatsApp number"
                                type="text"
                                value={data.whatsapp_number}
                                onChange={(e) =>
                                    setData('whatsapp_number', e.target.value)
                                }
                                placeholder="+88-01XXXXXXXXX"
                                className={INPUT}
                            />
                        </div>
                    </div>
                </div>

                <div className={CARD}>
                    <div className={CARD_ACCENT} />
                    <h2 className={SECTION_TITLE}>
                        <MapPin className="h-4 w-4 text-violet-400" /> Addresses
                    </h2>
                    <div className="grid gap-6 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="website-settings-index-usa-address"
                                className={LABEL}
                            >
                                USA Address
                            </label>
                            <textarea
                                id="website-settings-index-usa-address"
                                aria-label="USA Address"
                                value={data.address_usa}
                                onChange={(e) =>
                                    setData('address_usa', e.target.value)
                                }
                                rows={4}
                                placeholder={
                                    'Opticore Solutions LLC\n1209 Mountain Road PL NE STE N\nAlbuquerque, NM 87110'
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="website-settings-index-usa-ndash-view-on-map-url"
                                className={LABEL}
                            >
                                USA &ndash; View on Map URL
                            </label>
                            <input
                                id="website-settings-index-usa-ndash-view-on-map-url"
                                aria-label="USA &ndash; View on Map URL"
                                type="url"
                                value={data.address_usa_map_url}
                                onChange={(e) =>
                                    setData(
                                        'address_usa_map_url',
                                        e.target.value,
                                    )
                                }
                                placeholder="https://maps.app.goo.gl/..."
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="website-settings-index-bangladesh-address"
                                className={LABEL}
                            >
                                Bangladesh Address
                            </label>
                            <textarea
                                id="website-settings-index-bangladesh-address"
                                aria-label="Bangladesh Address"
                                value={data.address_bangladesh}
                                onChange={(e) =>
                                    setData(
                                        'address_bangladesh',
                                        e.target.value,
                                    )
                                }
                                rows={4}
                                placeholder={
                                    'House # 1178, (1st Floor) Apt.- 2E\nEast Monipur, Mirpur, Dhaka-1216'
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="website-settings-index-bangladesh-view-on-map-url"
                                className={LABEL}
                            >
                                Bangladesh &ndash; View on Map URL
                            </label>
                            <input
                                id="website-settings-index-bangladesh-view-on-map-url"
                                aria-label="Bangladesh &ndash; View on Map URL"
                                type="url"
                                value={data.address_bangladesh_map_url}
                                onChange={(e) =>
                                    setData(
                                        'address_bangladesh_map_url',
                                        e.target.value,
                                    )
                                }
                                placeholder="https://maps.app.goo.gl/..."
                                className={INPUT}
                            />
                        </div>
                    </div>
                </div>

                <div className={CARD}>
                    <div className={CARD_ACCENT} />
                    <h2 className={SECTION_TITLE}>
                        <Share2 className="h-4 w-4 text-violet-400" /> Social
                        Media Links
                    </h2>
                    <p className="-mt-4 mb-6 text-xs text-zinc-500">
                        Leave a field empty to hide that platform's icon from
                        the website footer and contact page.
                    </p>
                    <div className="grid gap-6 sm:grid-cols-2">
                        {SOCIAL_FIELDS.map(
                            ({ key, label, icon: Icon, placeholder }) => (
                                <div key={key}>
                                    <label className={LABEL}>
                                        <span className="inline-flex items-center gap-1.5">
                                            <Icon className="h-3.5 w-3.5" />{' '}
                                            {label}
                                        </span>
                                    </label>
                                    <input
                                        aria-label={label}
                                        type="url"
                                        value={data[key]}
                                        onChange={(e) =>
                                            setData(key, e.target.value)
                                        }
                                        placeholder={placeholder}
                                        className={INPUT}
                                    />
                                </div>
                            ),
                        )}
                    </div>
                </div>

                <div className={CARD}>
                    <div className={CARD_ACCENT} />
                    <h2 className={SECTION_TITLE}>Tax invoice (Mushak-6.3)</h2>
                    <p className="-mt-4 mb-6 text-xs text-zinc-500">
                        Printed on the government tax invoice (switch it on
                        under Configuration &gt; Agency, once the company is VAT
                        registered). Leave empty until then.
                    </p>
                    <div className="grid gap-6 sm:grid-cols-2">
                        <div>
                            <label className={LABEL} htmlFor="ws-bin">
                                BIN (13 digits)
                            </label>
                            <input
                                id="ws-bin"
                                aria-label="BIN"
                                inputMode="numeric"
                                maxLength={13}
                                value={data.bin}
                                onChange={(e) =>
                                    setData(
                                        'bin',
                                        e.target.value.replace(/\D/g, ''),
                                    )
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label className={LABEL} htmlFor="ws-legal-name">
                                Registered person's name
                            </label>
                            <input
                                id="ws-legal-name"
                                aria-label="Registered person's name"
                                value={data.legal_name}
                                onChange={(e) =>
                                    setData('legal_name', e.target.value)
                                }
                                placeholder="Opticore Solutions Limited"
                                className={INPUT}
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <label
                                className={LABEL}
                                htmlFor="ws-challan-address"
                            >
                                Challan issue address
                            </label>
                            <textarea
                                id="ws-challan-address"
                                aria-label="Challan issue address"
                                rows={2}
                                value={data.challan_address}
                                onChange={(e) =>
                                    setData('challan_address', e.target.value)
                                }
                                placeholder="Empty: the Bangladesh address above is used"
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label
                                className={LABEL}
                                htmlFor="ws-responsible-name"
                            >
                                Responsible person's name
                            </label>
                            <input
                                id="ws-responsible-name"
                                aria-label="Responsible person's name"
                                value={data.responsible_name}
                                onChange={(e) =>
                                    setData('responsible_name', e.target.value)
                                }
                                className={INPUT}
                            />
                        </div>
                        <div>
                            <label
                                className={LABEL}
                                htmlFor="ws-responsible-designation"
                            >
                                Designation
                            </label>
                            <input
                                id="ws-responsible-designation"
                                aria-label="Designation"
                                value={data.responsible_designation}
                                onChange={(e) =>
                                    setData(
                                        'responsible_designation',
                                        e.target.value,
                                    )
                                }
                                className={INPUT}
                            />
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3">
                    <SaveAction
                        label="Save Configuration"
                        disabled={processing}
                        processing={processing}
                    />
                </div>
            </form>
        </>
    );
}

WebsiteSettingsIndex.layout = (page: ReactNode) => (
    <AdminLayout title="Website settings">{page}</AdminLayout>
);
