/**
 * The checkout of one service of a sub category (/services/{category}/{sub category}/{service}/checkout): the order, the customer's
 * details, notes and files, and the two ways to pay: the SSLCommerz button (its embedded script, started the way the older
 * checkout does) and Google Pay. The price is shown here but never sent: the server reads it from the service in the CMS.
 */
import type { SharedPageProps, User } from '@/types';
import { usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    Check,
    Clock,
    Lock,
    Paperclip,
    X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PayFooter } from './PayFooter';
import { ServicesUserMenu } from './ServicesUserMenu';
import { useHeaderGlass } from './useHeaderGlass';
import { useSmoothScroll } from './useSmoothScroll';
import './start-services.css';
import './detail.css';
import { WaveBackdrop } from './WaveBackdrop';
import './checkout.css';

interface Item {
    service_id: string;
    service: string;
    sub_category: string;
    category: string;
    back: string;
    price_usd: number;
    price: string;
    delivery: string;
    features: string[];
}

interface Props {
    item: Item;
    sslEmbedScriptUrl: string;
}

interface GooglePayConfig {
    gateway: string;
    gatewayMerchantId: string;
    merchantId: string;
    merchantName: string;
    allowedAuthMethods: string;
    allowedCardNetworks: string;
    environment: 'TEST' | 'PRODUCTION';
}

interface UploadedFile {
    original_name: string;
    mime_type: string;
    size: number;
}

type Currency = 'USD' | 'BDT';

const REQUIRED_FIELDS: { key: keyof User; label: string }[] = [
    { key: 'name', label: 'Full name' },
    { key: 'email', label: 'Email address' },
    { key: 'phone_number', label: 'Phone number' },
    { key: 'address', label: 'Address' },
    { key: 'country', label: 'Country' },
];

// How long Pay Now stays disabled after the hidden SSLCommerz button is clicked: its script still has a round trip to the
// server and a window to open, and a second click in that time would start a second, separate payment.
const POPUP_OPEN_GRACE_MS = 2500;
const MAX_TOTAL_BYTES = 300 * 1024 * 1024;
const ACCEPT_TYPES =
    'image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime,video/x-msvideo,video/x-matroska,video/webm,video/mpeg,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain,text/csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv';

const formatBytes = (bytes: number) =>
    bytes < 1024
        ? `${bytes} B`
        : bytes < 1024 * 1024
          ? `${(bytes / 1024).toFixed(1)} KB`
          : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const csrf = () =>
    document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
        ?.content ?? '';

export default function ServiceCheckout({ item, sslEmbedScriptUrl }: Props) {
    useSmoothScroll();
    useHeaderGlass();
    const { auth } = usePage<SharedPageProps>().props;
    const [currency, setCurrency] = useState<Currency>('USD');
    const [bdtRate, setBdtRate] = useState<number | null>(null);
    const [rateLoading, setRateLoading] = useState(true);
    const [isProcessing, setIsProcessing] = useState(false);
    const [missing, setMissing] = useState<string[]>([]);
    const [payError, setPayError] = useState<string | null>(null);
    const sslButton = useRef<HTMLButtonElement>(null);
    const sslScriptLoaded = useRef(false);

    const [gpayConfig, setGpayConfig] = useState<GooglePayConfig | null>(null);
    const [gpayScriptLoaded, setGpayScriptLoaded] = useState(false);
    const [gpayProcessing, setGpayProcessing] = useState(false);
    const [gpayError, setGpayError] = useState<string | null>(null);
    const gpayContainer = useRef<HTMLDivElement>(null);

    const [notes, setNotes] = useState('');
    const [files, setFiles] = useState<File[]>([]);
    const [fileSizeError, setFileSizeError] = useState<string | null>(null);
    const [uploadToken, setUploadToken] = useState<string | null>(null);
    const [uploaded, setUploaded] = useState<UploadedFile[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const fileInput = useRef<HTMLInputElement>(null);

    const missingFields = useCallback(
        () =>
            REQUIRED_FIELDS.filter(({ key }) => !auth.user?.[key]).map(
                ({ label }) => label,
            ),
        [auth.user],
    );

    useEffect(() => {
        fetch('/checkout/exchange-rate')
            .then((r) => r.json())
            .then((data) => {
                if (data.rate) {
                    setBdtRate(data.rate);
                }
            })
            .catch(() => {})
            .finally(() => setRateLoading(false));
    }, []);

    // ---- files ----
    const checkSize = (list: File[]) => {
        const total = list.reduce((sum, file) => sum + file.size, 0);

        setFileSizeError(
            total > MAX_TOTAL_BYTES
                ? `Total size (${formatBytes(total)}) is over the 300 MB limit.`
                : null,
        );
    };
    const changed = (list: File[]) => {
        setFiles(list);
        setUploadToken(null);
        setUploaded([]);
        setUploadError(null);
        checkSize(list);
    };
    const addFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
        const incoming = Array.from(event.target.files ?? []);

        if (incoming.length) {
            changed([...files, ...incoming]);
        }

        if (fileInput.current) {
            fileInput.current.value = '';
        }
    };
    const upload = async () => {
        if (!files.length || fileSizeError) {
            return;
        }

        setIsUploading(true);
        setUploadError(null);

        const form = new FormData();

        files.forEach((file) => form.append('files[]', file));

        try {
            const res = await fetch('/checkout/upload-attachments', {
                method: 'POST',
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': csrf(),
                },
                body: form,
            });
            const data = await res.json();

            if (!res.ok) {
                setUploadError(
                    data.message ?? 'Upload failed. Please try again.',
                );
            } else {
                setUploadToken(data.upload_token);
                setUploaded(data.files);
            }
        } catch {
            setUploadError(
                'Upload failed. Please check your connection and try again.',
            );
        } finally {
            setIsUploading(false);
        }
    };

    // ---- SSLCommerz ----
    // The widget script is added once the page has loaded (as in the invest-alliance-builders checkout), so it is ready at the
    // click; handlePay loads it itself if the click comes first.
    useEffect(() => {
        const load = () => {
            if (
                sslScriptLoaded.current ||
                document.querySelector('script[data-sslcz]')
            ) {
                return;
            }

            const script = document.createElement('script');

            script.src = `${sslEmbedScriptUrl}?${Math.random().toString(36).substring(7)}`;
            script.dataset.sslcz = '1';
            script.onload = () => {
                sslScriptLoaded.current = true;
            };
            script.onerror = () => script.remove();
            document.body.appendChild(script);
        };

        if (document.readyState === 'complete') {
            load();

            return;
        }

        window.addEventListener('load', load);

        return () => window.removeEventListener('load', load);
    }, [sslEmbedScriptUrl]);

    const handlePay = () => {
        if (isProcessing) {
            return;
        }

        const lacking = missingFields();

        if (lacking.length > 0) {
            setMissing(lacking);

            return;
        }

        setPayError(null);
        setIsProcessing(true);

        // (the embedded script sends this to /services/pay-via-ajax as the cart)
        (sslButton.current as
            | (HTMLButtonElement & { postdata?: object })
            | null)!.postdata = {
            currency,
            service_id: item.service_id,
            ...(notes.trim() ? { notes: notes.trim() } : {}),
            ...(uploadToken ? { upload_token: uploadToken } : {}),
        };

        const clickAndRelease = () => {
            sslButton.current?.click();
            setTimeout(() => setIsProcessing(false), POPUP_OPEN_GRACE_MS);
        };

        if (sslScriptLoaded.current) {
            setTimeout(clickAndRelease, 100);

            return;
        }

        const script = document.createElement('script');

        script.src = `${sslEmbedScriptUrl}?${Math.random().toString(36).substring(7)}`;
        script.dataset.sslcz = '1';
        script.onload = () => {
            sslScriptLoaded.current = true;
            setTimeout(clickAndRelease, 300);
        };
        script.onerror = () => {
            script.remove();
            setIsProcessing(false);
            setPayError(
                'The payment window could not be loaded. Please check your connection and try again in a moment.',
            );
        };
        document.body.appendChild(script);
    };

    // ---- Google Pay (its button settings are capped by SSLCommerz at 3 requests a day: the server caches them) ----
    useEffect(() => {
        fetch('/gpay/config')
            .then((r) => r.json())
            .then((data) => {
                if (data.available && data.config) {
                    setGpayConfig(data.config);
                }
            })
            .catch(() => {});
    }, []);

    useEffect(() => {
        if (!gpayConfig) {
            return;
        }

        const script = document.createElement('script');

        script.src = 'https://pay.google.com/gp/p/js/pay.js';
        script.async = true;
        script.onload = () => setGpayScriptLoaded(true);
        document.body.appendChild(script);

        return () => {
            document.body.removeChild(script);
        };
    }, [gpayConfig]);

    const submitOtpForm = (html: string) => {
        const holder = document.createElement('div');

        holder.style.display = 'none';
        holder.innerHTML = html;
        document.body.appendChild(holder);
        holder.querySelector('form')?.submit();
    };

    const handleGooglePayClick = useCallback(
        (client: any, request: any) => {
            const lacking = missingFields();

            if (lacking.length > 0) {
                setMissing(lacking);

                return;
            }

            setGpayProcessing(true);
            setGpayError(null);

            client
                .loadPaymentData(request)
                .then((paymentData: any) =>
                    fetch('/services/gpay/charge', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest',
                            'X-CSRF-TOKEN': csrf(),
                        },
                        body: JSON.stringify({
                            googlepay_token:
                                paymentData.paymentMethodData.tokenizationData
                                    .token,
                            service_id: item.service_id,
                            ...(notes.trim() ? { notes: notes.trim() } : {}),
                            ...(uploadToken
                                ? { upload_token: uploadToken }
                                : {}),
                        }),
                    }),
                )
                .then((res: Response) => res.json())
                .then((data: any) => {
                    if (data.status === 'success') {
                        if (data.type === 'otp' && data.html) {
                            submitOtpForm(data.html);
                        } else if (data.return_url) {
                            window.location.href = data.return_url;
                        } else {
                            setGpayError(
                                'Payment could not be completed. Please try again.',
                            );
                            setGpayProcessing(false);
                        }
                    } else {
                        setGpayError(
                            data.message ??
                                'Google Pay payment failed. Please try again.',
                        );
                        setGpayProcessing(false);
                    }
                })
                .catch((err: any) => {
                    if (err?.statusCode !== 'CANCELED') {
                        setGpayError(
                            'Something went wrong with Google Pay. Please try again.',
                        );
                    }

                    setGpayProcessing(false);
                });
        },
        [missingFields, item.service_id, notes, uploadToken],
    );

    useEffect(() => {
        if (
            !gpayScriptLoaded ||
            !gpayConfig ||
            bdtRate === null ||
            !gpayContainer.current
        ) {
            return;
        }

        const google = (window as any).google;
        const client = new google.payments.api.PaymentsClient({
            environment: gpayConfig.environment,
        });
        const request = {
            apiVersion: 2,
            apiVersionMinor: 0,
            allowedPaymentMethods: [
                {
                    type: 'CARD',
                    parameters: {
                        allowedAuthMethods:
                            gpayConfig.allowedAuthMethods.split(','),
                        allowedCardNetworks:
                            gpayConfig.allowedCardNetworks.split(','),
                    },
                    tokenizationSpecification: {
                        type: 'PAYMENT_GATEWAY',
                        parameters: {
                            gateway: gpayConfig.gateway,
                            gatewayMerchantId: gpayConfig.gatewayMerchantId,
                        },
                    },
                },
            ],
            merchantInfo: {
                merchantId: gpayConfig.merchantId,
                merchantName: gpayConfig.merchantName,
            },
            transactionInfo: {
                totalPriceStatus: 'FINAL',
                totalPrice: (item.price_usd * bdtRate).toFixed(2),
                currencyCode: 'BDT',
                countryCode: 'BD',
            },
        };
        const button = client.createButton({
            buttonColor: 'black',
            buttonType: 'pay',
            onClick: () => handleGooglePayClick(client, request),
        });

        gpayContainer.current.innerHTML = '';
        gpayContainer.current.appendChild(button);
    }, [
        gpayScriptLoaded,
        gpayConfig,
        bdtRate,
        item.price_usd,
        handleGooglePayClick,
    ]);

    const displayPrice =
        currency === 'BDT' && bdtRate !== null
            ? `৳${(item.price_usd * bdtRate).toLocaleString('en-BD', { maximumFractionDigits: 0 })}`
            : item.price;
    const waitingForUpload = files.length > 0 && !uploadToken && !isUploading;
    const canPay = !fileSizeError && !isUploading && !waitingForUpload;
    const details: [string, string | null | undefined][] = [
        ['Name', auth.user?.name],
        ['Email', auth.user?.email],
        ['Phone', auth.user?.phone_number],
        ['Address', auth.user?.address],
        ['Country', auth.user?.country],
    ];

    return (
        <div className="osd osc">
            <WaveBackdrop />
            <header className="osd-top">
                <a href="/" className="osd-logo">
                    <img
                        src="/images/logo/opticore-logo.webp"
                        alt="Opticore Solutions Ltd. home"
                        width={624}
                        height={168}
                    />
                </a>
                <div className="osd-actions">
                    <a href={item.back} className="osd-back">
                        <ArrowLeft aria-hidden="true" />
                        {item.sub_category}
                    </a>
                    <ServicesUserMenu />
                </div>
            </header>

            <main className="osd-main">
                <h1 className="osc-title">Checkout</h1>

                <div className="osc-grid">
                    <section className="osc-card" aria-labelledby="osc-order">
                        <p className="osd-kicker">
                            {item.category} · {item.sub_category}
                        </p>
                        <h2 id="osc-order">{item.service}</h2>
                        <p className="osc-price">{displayPrice}</p>

                        <div
                            className="osc-currency"
                            role="group"
                            aria-label="Pay in"
                        >
                            {(['USD', 'BDT'] as Currency[]).map((code) => (
                                <button
                                    key={code}
                                    type="button"
                                    aria-pressed={currency === code}
                                    disabled={
                                        code === 'BDT' &&
                                        (rateLoading || bdtRate === null)
                                    }
                                    onClick={() => setCurrency(code)}
                                >
                                    {code}
                                </button>
                            ))}
                        </div>
                        {currency === 'BDT' && bdtRate !== null && (
                            <p className="osc-note">
                                At today&rsquo;s rate: $1 = ৳
                                {bdtRate.toFixed(2)}. Google Pay is always in
                                taka.
                            </p>
                        )}
                        {!rateLoading && bdtRate === null && (
                            <p className="osc-note">
                                The taka rate is not available right now, so you
                                can pay in dollars.
                            </p>
                        )}

                        {item.delivery && (
                            <p className="osd-terms">
                                <span>
                                    <Clock aria-hidden="true" />
                                    {item.delivery}
                                </span>
                            </p>
                        )}
                        {item.features.length > 0 && (
                            <ul className="osc-features">
                                {item.features.map((feature) => (
                                    <li key={feature}>
                                        <Check aria-hidden="true" />
                                        {feature}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <div className="osc-side">
                        <section
                            className="osc-card"
                            aria-labelledby="osc-details"
                        >
                            <h2 id="osc-details">Your details</h2>
                            <dl className="osc-details">
                                {details.map(([label, value]) => (
                                    <div key={label}>
                                        <dt>{label}</dt>
                                        <dd data-empty={!value || undefined}>
                                            {value || 'Missing'}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            <a
                                className="osc-link"
                                href="/profile?tab=settings"
                            >
                                Change them in your account
                            </a>
                        </section>

                        <section
                            className="osc-card"
                            aria-labelledby="osc-notes"
                        >
                            <h2 id="osc-notes">Notes and files</h2>
                            <label
                                className="osc-label"
                                htmlFor="osc-notes-text"
                            >
                                Anything we should know (optional)
                            </label>
                            <textarea
                                id="osc-notes-text"
                                rows={4}
                                maxLength={5000}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                            />

                            <div className="osc-files">
                                <input
                                    ref={fileInput}
                                    id="osc-files-input"
                                    type="file"
                                    multiple
                                    accept={ACCEPT_TYPES}
                                    onChange={addFiles}
                                    className="osc-sr"
                                />
                                <label
                                    htmlFor="osc-files-input"
                                    className="osc-pick"
                                >
                                    <Paperclip aria-hidden="true" />
                                    Attach files (max 300 MB in all)
                                </label>
                                {files.length > 0 && (
                                    <ul>
                                        {files.map((file, index) => (
                                            <li key={`${file.name}-${index}`}>
                                                <span>
                                                    {file.name} ·{' '}
                                                    {formatBytes(file.size)}
                                                </span>
                                                <button
                                                    type="button"
                                                    aria-label={`Remove ${file.name}`}
                                                    onClick={() =>
                                                        changed(
                                                            files.filter(
                                                                (_, i) =>
                                                                    i !== index,
                                                            ),
                                                        )
                                                    }
                                                >
                                                    <X aria-hidden="true" />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                {files.length > 0 && !uploadToken && (
                                    <button
                                        type="button"
                                        className="osc-secondary"
                                        disabled={
                                            isUploading || !!fileSizeError
                                        }
                                        onClick={upload}
                                    >
                                        {isUploading
                                            ? 'Uploading…'
                                            : 'Upload the files'}
                                    </button>
                                )}
                                {uploadToken && (
                                    <p className="osc-ok" role="status">
                                        <Check aria-hidden="true" />
                                        {uploaded.length} file
                                        {uploaded.length === 1 ? '' : 's'}{' '}
                                        uploaded
                                    </p>
                                )}
                                {fileSizeError && (
                                    <p className="osc-error" role="alert">
                                        {fileSizeError}
                                    </p>
                                )}
                                {uploadError && (
                                    <p className="osc-error" role="alert">
                                        {uploadError}
                                    </p>
                                )}
                                {waitingForUpload && (
                                    <p className="osc-note">
                                        Upload the files before paying.
                                    </p>
                                )}
                            </div>
                        </section>

                        <section
                            className="osc-card osc-pay"
                            aria-labelledby="osc-pay"
                        >
                            <h2 id="osc-pay">Pay</h2>
                            <button
                                type="button"
                                className="osc-paynow"
                                disabled={!canPay || isProcessing}
                                onClick={handlePay}
                            >
                                <Lock aria-hidden="true" />
                                {isProcessing
                                    ? 'Opening the payment window…'
                                    : `Pay ${displayPrice}`}
                            </button>
                            {payError && (
                                <p className="osc-error" role="alert">
                                    {payError}
                                </p>
                            )}

                            {/* The hidden button SSLCommerz's script listens to: the same attributes as the invest-alliance-builders checkout
                                (token, postdata, order, and the endpoint as a full address); the postdata is set at the click. */}
                            <button
                                ref={sslButton}
                                id="sslczPayBtn"
                                type="button"
                                style={{ display: 'none' }}
                                aria-hidden="true"
                                tabIndex={-1}
                                {...({
                                    token: '',
                                    postdata: '',
                                    order: ' ',
                                    endpoint: `${window.location.origin}/services/pay-via-ajax`,
                                } as Record<string, string>)}
                            />

                            {gpayConfig && (
                                <div className="osc-gpay">
                                    <p>Or pay with</p>
                                    <div
                                        ref={gpayContainer}
                                        aria-busy={gpayProcessing}
                                        data-busy={gpayProcessing || undefined}
                                    />
                                    {gpayError && (
                                        <p className="osc-error" role="alert">
                                            {gpayError}
                                        </p>
                                    )}
                                </div>
                            )}
                        </section>
                    </div>
                </div>
            </main>

            <PayFooter />

            {missing.length > 0 && (
                <div
                    className="osc-veil"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="osc-missing-title"
                >
                    <div className="osc-dialog">
                        <button
                            type="button"
                            className="osc-close"
                            aria-label="Close"
                            onClick={() => setMissing([])}
                        >
                            <X aria-hidden="true" />
                        </button>
                        <AlertCircle aria-hidden="true" />
                        <h2 id="osc-missing-title">
                            Complete your profile first
                        </h2>
                        <p>
                            The payment needs these details, and they are
                            missing from your account:
                        </p>
                        <ul>
                            {missing.map((field) => (
                                <li key={field}>{field}</li>
                            ))}
                        </ul>
                        <a className="osc-paynow" href="/profile?tab=settings">
                            Go to account settings
                        </a>
                    </div>
                </div>
            )}
        </div>
    );
}
