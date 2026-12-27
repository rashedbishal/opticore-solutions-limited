import { router } from '@inertiajs/react';
import { useState } from 'react';

export interface CompanyInfo {
    name: string;
    phone: string | null;
    address: string | null;
    bin?: string | null;
    has_licence: boolean;
}

const FIELD =
    'w-full rounded-xl border border-theme bg-theme-surface px-4 py-2.5 text-sm text-foreground focus:border-cyan-500/50 focus:outline-none';

/** The company's contact number, address and trade licence (optional). */
export default function CompanyCard({ company }: { company: CompanyInfo }) {
    const [phone, setPhone] = useState(company.phone ?? '');
    const [address, setAddress] = useState(company.address ?? '');
    const [bin, setBin] = useState(company.bin ?? '');
    const [licence, setLicence] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);

    return (
        <form
            className="mt-6 space-y-4 rounded-2xl border border-theme bg-theme-surface p-5"
            onSubmit={(e) => {
                e.preventDefault();
                router.post(
                    '/profile/company',
                    {
                        phone,
                        address,
                        bin,
                        ...(licence ? { trade_licence: licence } : {}),
                    },
                    {
                        forceFormData: true,
                        preserveScroll: true,
                        onStart: () => setBusy(true),
                        onFinish: () => setBusy(false),
                        onSuccess: () => setLicence(null),
                    },
                );
            }}
        >
            <h3 className="text-sm font-bold text-foreground">
                Company: {company.name}
            </h3>
            <div>
                <label
                    htmlFor="company_phone"
                    className="mb-1 block text-xs font-bold text-theme-muted"
                >
                    Company contact number
                </label>
                <input
                    id="company_phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={FIELD}
                />
            </div>
            <div>
                <label
                    htmlFor="company_address"
                    className="mb-1 block text-xs font-bold text-theme-muted"
                >
                    Company address
                </label>
                <input
                    id="company_address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className={FIELD}
                />
            </div>
            <div>
                <label
                    htmlFor="company_bin"
                    className="mb-1 block text-xs font-bold text-theme-muted"
                >
                    BIN (optional, 13 digits, printed on your tax invoices)
                </label>
                <input
                    id="company_bin"
                    inputMode="numeric"
                    maxLength={13}
                    value={bin}
                    onChange={(e) => setBin(e.target.value.replace(/\D/g, ''))}
                    className={FIELD}
                />
            </div>
            <div>
                <label
                    htmlFor="trade_licence"
                    className="mb-1 block text-xs font-bold text-theme-muted"
                >
                    Trade licence (optional, PDF or image)
                </label>
                <input
                    id="trade_licence"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setLicence(e.target.files?.[0] ?? null)}
                    className="text-sm text-foreground"
                />
                {company.has_licence && !licence && (
                    <p className="mt-1 text-xs text-theme-muted">
                        A licence is on file. Choose a new file to replace it.
                    </p>
                )}
            </div>
            <button
                type="submit"
                disabled={busy}
                className="neo-btn-primary rounded-xl px-5 py-2 text-sm disabled:opacity-50"
            >
                Save company details
            </button>
        </form>
    );
}
