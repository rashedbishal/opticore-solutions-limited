/**
 * Where a successful payment ends: what was paid, the invoice number, and the way back to the account or the services.
 */
import { Check } from 'lucide-react';
import { ServicesUserMenu } from './ServicesUserMenu';
import { useContentFade } from './useContentFade';
import { useSmoothScroll } from './useSmoothScroll';
import './start-services.css';
import './detail.css';
import { WaveBackdrop } from './WaveBackdrop';
import './checkout.css';

interface Props {
    payment: {
        invoice_number: string | null;
        amount: string | null;
        currency: string | null;
        tran_id: string | null;
        service: string | null;
    };
}

export default function ServiceThankYou({ payment }: Props) {
    useSmoothScroll();
    useContentFade();
    const rows: [string, string | null][] = [
        ['Service', payment.service],
        ['Invoice', payment.invoice_number],
        [
            'Paid',
            payment.amount
                ? `${payment.currency ?? ''} ${Number(payment.amount).toLocaleString()}`.trim()
                : null,
        ],
        ['Transaction', payment.tran_id],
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
                    <ServicesUserMenu />
                </div>
            </header>

            <main className="osd-main osc-thanks">
                <span className="osc-tick" aria-hidden="true">
                    <Check />
                </span>
                <h1 className="osc-title">
                    Thank you, your payment went through
                </h1>
                <p className="osc-note">
                    We have emailed your invoice, and we will start on your
                    order.
                </p>

                <dl className="osc-details osc-card">
                    {rows
                        .filter(([, value]) => value)
                        .map(([label, value]) => (
                            <div key={label}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                </dl>

                <p className="osc-actions">
                    <a className="osc-paynow" href="/profile">
                        View my account
                    </a>
                    <a className="osc-secondary" href="/services">
                        Back to the services
                    </a>
                </p>
            </main>
        </div>
    );
}
