import { useEffect, useRef, useState } from 'react';
import { siteCopy } from '../content/siteCopy';
import {
    boxActions,
    flightActions,
    usePortfolioStore,
} from '../store/portfolioStore';

const BASE = '/design-lab/galaxy-assets/';
const FORM_ENDPOINT = '/api/contact'; // P7: the Express contact API; without it the visitor's email app opens instead
const fmt = (n) => n.toLocaleString('en');

function CloseHead({ src }) {
    return (
        <div className="v-head">
            <button
                type="button"
                className="back-link"
                onClick={boxActions.close}
            >
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 14 14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M8.5 3 4.5 7l4 4" />
                </svg>
                Close
            </button>
            <p className="src">{src}</p>
        </div>
    );
}

// the closing call to action (also used under every project)
export function Cta({ className = '' }) {
    const c = siteCopy.cta;
    return (
        <aside className={`p-cta ${className}`.trim()} aria-label={c.button}>
            <div className="p-cta-txt">
                <p className="p-cta-k">{c.kicker}</p>
                <h3 className="p-cta-t">{c.title}</h3>
            </div>
            <div className="p-cta-row">
                {/* "See the studio" stays hidden until a URL exists (D30) */}
                <a
                    className="p-cta-btn"
                    href="?open=contact"
                    onClick={(e) => {
                        e.preventDefault();
                        boxActions.openSide('contact');
                    }}
                >
                    {c.button}
                </a>
            </div>
        </aside>
    );
}

const selectedProjects = (cosmos) =>
    cosmos
        ? cosmos.projects
              .map((p, i) => ({ p, i }))
              .filter(({ p }) => p.selected)
        : [];

export function SelectedView({ cosmos }) {
    const c = siteCopy.selected;
    return (
        <section className="view v-selected" aria-labelledby="selected-title">
            <CloseHead src={c.src} />
            <div className="p-scroll">
                <h2 id="selected-title">{c.title}</h2>
                <p className="body">{c.body}</p>
                <ol className="sel-list">
                    {selectedProjects(cosmos).map(({ p, i }, n) => (
                        <li key={p.id}>
                            <button
                                type="button"
                                className="sel-item"
                                onClick={() => flightActions.flyTo(i)}
                            >
                                <img
                                    src={`${BASE}${p.media[0].src}`}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                />
                                <span>
                                    <span className="t">{p.title}</span>
                                    <span className="k">{p.kind}</span>
                                </span>
                                <span className="n">
                                    {String(n + 1).padStart(2, '0')}
                                </span>
                            </button>
                        </li>
                    ))}
                </ol>
                <p className="sel-foot">
                    {c.footBefore}{' '}
                    <button
                        type="button"
                        className="sel-all"
                        onClick={flightActions.work}
                    >
                        {c.footLink}
                    </button>
                    {cosmos ? c.footAfter(fmt(cosmos.seq.length)) : ''}
                </p>
            </div>
        </section>
    );
}

function SocialLinks() {
    return siteCopy.social.map((s, n) => (
        <span key={s.label}>
            {n ? ', ' : ''}
            <a href={s.href} target="_blank" rel="noopener">
                {s.label}
            </a>
        </span>
    ));
}

export function AboutView({ cosmos }) {
    const c = siteCopy.about;
    const clients = selectedProjects(cosmos);
    return (
        <section className="view v-about" aria-labelledby="about-title">
            <CloseHead src={c.src} />
            <div className="p-scroll">
                <h2 id="about-title">{c.title}</h2>
                {c.body.map((text) => (
                    <p className="body" key={text}>
                        {text}
                    </p>
                ))}
                <div className="facts">
                    <div>
                        <p className="label">{c.labels.clients}</p>
                        <p>
                            {clients.map(({ p, i }, n) => (
                                <span key={p.id}>
                                    {n ? ', ' : ''}
                                    <button
                                        type="button"
                                        className="go-work"
                                        onClick={() => flightActions.flyTo(i)}
                                    >
                                        {p.title}
                                    </button>
                                </span>
                            ))}
                        </p>
                    </div>
                    <div>
                        <p className="label">{c.labels.count}</p>
                        <p>
                            {cosmos
                                ? c.count(
                                      fmt(cosmos.images.length),
                                      fmt(cosmos.projects.length),
                                  )
                                : ''}
                        </p>
                    </div>
                    <div>
                        <p className="label">{c.labels.elsewhere}</p>
                        <p>
                            <SocialLinks />
                        </p>
                    </div>
                    <div>
                        <p className="label">{c.labels.contact}</p>
                        <p>
                            <button
                                type="button"
                                className="go-work"
                                onClick={() => boxActions.openSide('contact')}
                            >
                                {c.contactButton}
                            </button>
                        </p>
                    </div>
                </div>
                <Cta className="about-cta" />
            </div>
        </section>
    );
}

// "Elsewhere", bottom right while About or Contact is open (body.side)
export function Social() {
    const side = usePortfolioStore(
        (s) => s.box?.view === 'about' || s.box?.view === 'contact',
    );
    return (
        <div className="social" inert={!side}>
            <span className="k">{siteCopy.about.labels.elsewhere}:</span>
            <span className="v">
                <SocialLinks />
            </span>
        </div>
    );
}

export function ContactView({ open }) {
    const c = siteCopy.contact;
    const formRef = useRef(null);
    const [formKey, setFormKey] = useState(0);
    const [tried, setTried] = useState(false);
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);
    const [done, setDone] = useState(null); // { name, sent }
    const [wasOpen, setWasOpen] = useState(open);

    // reopening after a sent brief starts a fresh form; an unsent draft is kept
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open && done) {
            setDone(null);
            setTried(false);
            setError('');
            setFormKey((k) => k + 1);
        }
    }

    useEffect(() => {
        if (!open || innerWidth <= 860) return undefined;
        const id = setTimeout(
            () =>
                formRef.current?.elements.name?.focus({ preventScroll: true }),
            450,
        );
        return () => clearTimeout(id);
    }, [open]);

    const onInput = () => {
        if (error && formRef.current?.checkValidity()) setError('');
    };

    const onSubmit = async (event) => {
        event.preventDefault();
        const form = formRef.current;
        setTried(true);
        if (!form.checkValidity()) {
            setError(c.error);
            form.querySelector(':invalid')?.focus();
            return;
        }
        setError('');
        const f = new FormData(form);
        const data = {
            name: f.get('name').trim(),
            email: f.get('email').trim(),
            company: (f.get('company') || '').trim(),
            need: f.getAll('need'),
            budget: f.get('budget') || '',
            message: f.get('message').trim(),
            source: location.href,
        };
        const website = f.get('website') || '';
        let sent = false;
        setSending(true);
        try {
            const r = await fetch(
                `${BASE.replace(/\/$/, '')}${FORM_ENDPOINT}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...data, website }),
                },
            );
            sent = r.ok;
        } catch {
            sent = false;
        }
        setSending(false);
        if (!sent) {
            const lines = [`Name: ${data.name}`, `Email: ${data.email}`];
            if (data.company) lines.push(`Company: ${data.company}`);
            if (data.need.length) lines.push(`Needs: ${data.need.join(', ')}`);
            if (data.budget) lines.push(`Budget: ${data.budget}`);
            lines.push('', data.message);
            location.href = `mailto:${siteCopy.contactEmail}?subject=${encodeURIComponent(`New project${data.company ? `: ${data.company}` : ''}`)}&body=${encodeURIComponent(lines.join('\n'))}`;
        }
        setDone({ name: data.name.split(/\s+/)[0], sent });
    };

    return (
        <section className="view v-contact" aria-labelledby="c-title">
            <CloseHead src={c.src} />
            <div className="p-scroll c-scroll">
                <form
                    key={formKey}
                    ref={formRef}
                    className={`cform${tried ? 'tried' : ''}`}
                    noValidate
                    hidden={!!done}
                    onSubmit={onSubmit}
                    onInput={onInput}
                >
                    <h2 id="c-title">{c.title}</h2>
                    <p className="c-sub">{c.sub}</p>
                    <div className="c-row">
                        <label className="field">
                            <span>{c.fields.name}</span>
                            <input name="name" autoComplete="name" required />
                        </label>
                        <label className="field">
                            <span>{c.fields.email}</span>
                            <input
                                name="email"
                                type="email"
                                autoComplete="email"
                                required
                            />
                        </label>
                    </div>
                    <label className="field">
                        <span>{c.fields.company}</span>
                        <input name="company" autoComplete="organization" />
                    </label>
                    <fieldset className="field">
                        <legend>{c.fields.need}</legend>
                        <div className="chips">
                            {c.needs.map((v) => (
                                <label className="chip" key={v}>
                                    <input
                                        type="checkbox"
                                        name="need"
                                        value={v}
                                    />
                                    <span>{v}</span>
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <fieldset className="field">
                        <legend>{c.fields.budget}</legend>
                        <div className="chips">
                            {c.budgets.map((v) => (
                                <label className="chip" key={v}>
                                    <input
                                        type="radio"
                                        name="budget"
                                        value={v}
                                    />
                                    <span>{v}</span>
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <label className="field">
                        <span>{c.fields.message}</span>
                        <textarea
                            name="message"
                            rows="3"
                            required
                            placeholder={c.messagePlaceholder}
                        />
                    </label>
                    {/* anti-spam: invisible to people; bots that fill it are answered "ok" and nothing is sent */}
                    <label className="c-hp" aria-hidden="true">
                        Website
                        <input
                            name="website"
                            tabIndex={-1}
                            autoComplete="off"
                        />
                    </label>
                    <div className="c-foot">
                        <button
                            type="submit"
                            className="p-cta-btn c-send"
                            disabled={sending}
                        >
                            {c.send}
                        </button>
                        <p className="c-note">
                            {c.noteBefore}{' '}
                            <a href={`mailto:${siteCopy.contactEmail}`}>
                                {siteCopy.contactEmail}
                            </a>
                        </p>
                    </div>
                    <p className="c-err" role="alert">
                        {error}
                    </p>
                </form>
                <div className="c-done" hidden={!done}>
                    <h2>
                        {c.doneTitle}
                        {done?.name ? `, ${done.name}` : ''}.
                    </h2>
                    <p className="c-sub">
                        {done?.sent ? c.doneSent : c.doneMailto}
                    </p>
                    <button
                        type="button"
                        className="p-cta-alt"
                        onClick={boxActions.close}
                    >
                        {c.back}
                    </button>
                </div>
            </div>
        </section>
    );
}
