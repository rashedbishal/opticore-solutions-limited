import type {
    ChangeEvent,
    ReactElement,
    ReactNode,
    SelectHTMLAttributes,
} from 'react';
import {
    Children,
    Fragment,
    isValidElement,
    useCallback,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useGlassDrop } from './useGlassDrop';

/**
 * Drop-in replacement for <select> in the CMS. The field melts into a bright drop that swells into one
 * frosted glass panel holding every option (long lists scroll inside it); closing draws it back into the field.
 */

type Opt = { value: string; label: string; disabled: boolean };

function readOptions(children: ReactNode): Opt[] {
    const out: Opt[] = [];

    const walk = (nodes: ReactNode, groupDisabled = false) => {
        Children.forEach(nodes, (child) => {
            if (!isValidElement(child)) {
                return;
            }

            const el = child as ReactElement<{
                value?: string | number;
                disabled?: boolean;
                children?: ReactNode;
            }>;

            if (el.type === 'option') {
                const text = Children.toArray(el.props.children)
                    .map((c) =>
                        typeof c === 'string' || typeof c === 'number'
                            ? String(c)
                            : '',
                    )
                    .join('');
                out.push({
                    value: String(el.props.value ?? text),
                    label: text,
                    disabled: Boolean(el.props.disabled) || groupDisabled,
                });
            } else if (el.type === 'optgroup' || el.type === Fragment) {
                walk(
                    el.props.children,
                    groupDisabled || Boolean(el.props.disabled),
                );
            }
        });
    };

    walk(children);

    return out;
}

/** The old native-select styling is dropped; only classes that place the field in its row are kept. */
const LAYOUT =
    /^(?:(?:sm|md|lg|xl|2xl):)*(?:-?m[trblxyse]?-|w-|min-w-|max-w-|flex-|grow|shrink|basis-|col-|row-|self-|justify-self-|order-|hidden$|block$)/;
const layoutOnly = (classes: string) =>
    classes
        .split(/\s+/)
        .filter((c) => LAYOUT.test(c))
        .join(' ');

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'>;

export default function GlassSelect(props: Props) {
    if (props.multiple) {
        // A multi-select cannot be a pill list: keep the browser's own control.
        return <select {...props} />;
    }

    return <Glass {...props} />;
}

function Glass({
    value,
    defaultValue,
    onChange,
    name,
    id,
    disabled,
    className = '',
    children,
    required,
    onBlur,
    'aria-label': ariaLabel,
}: Props) {
    const options = useMemo(() => readOptions(children), [children]);
    const [inner, setInner] = useState<string>(String(defaultValue ?? ''));
    const current = value !== undefined ? String(value) : inner;
    const selected =
        options.find((o) => o.value === current) ??
        options.find((o) => o.value === '') ??
        undefined;
    const placeholder = options.find((o) => o.value === '');
    const shown =
        options.find((o) => o.value === current) ?? placeholder ?? options[0];
    const isEmpty = !options.find((o) => o.value === current) || current === '';

    const field = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const uid = useId().replace(/:/g, '');
    const fold = useRef<(() => void) | null>(null);

    const choose = useCallback(
        (opt: Opt) => {
            if (opt.disabled) {
                return;
            }

            setInner(opt.value);
            const target = { value: opt.value, name: name ?? '', id: id ?? '' };
            onChange?.({
                target,
                currentTarget: target,
            } as unknown as ChangeEvent<HTMLSelectElement>);
            field.current?.focus({ preventScroll: true });
        },
        [id, name, onChange],
    );

    void selected;

    return (
        <div className={`gs-field ${layoutOnly(className)}`}>
            {name && <input type="hidden" name={name} value={current} />}
            <button
                ref={field}
                id={id}
                type="button"
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-required={required}
                aria-label={ariaLabel}
                onBlur={onBlur as never}
                onClick={() => {
                    if (!open) {
                        setOpen(true);
                    } else if (fold.current) {
                        fold.current();
                    } else {
                        setOpen(false);
                    }
                }}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        setOpen(true);
                    }
                }}
                className={`gs-select gs-glossy ${isEmpty ? 'gs-empty' : ''} ${open ? 'gs-open' : ''}`}
                onPointerMove={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.setProperty(
                        '--mx',
                        `${((e.clientX - r.left) / r.width) * 100}%`,
                    );
                    e.currentTarget.style.setProperty(
                        '--my',
                        `${((e.clientY - r.top) / r.height) * 100}%`,
                    );
                }}
            >
                <span className="gs-value">{shown?.label || ' '}</span>
                <svg
                    className="gs-chevron"
                    width="16"
                    height="10"
                    viewBox="0 0 16 10"
                    aria-hidden="true"
                >
                    <path
                        d="M2 2l6 6 6-6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </button>
            {open &&
                createPortal(
                    <Sheet
                        uid={uid}
                        field={field}
                        fold={fold}
                        options={options}
                        current={current}
                        onChoose={choose}
                        onClose={() => setOpen(false)}
                    />,
                    document.body,
                )}
        </div>
    );
}

type PanelProps = {
    uid?: string;
    fold?: React.MutableRefObject<(() => void) | null>;
    field: React.RefObject<HTMLButtonElement | null>;
    options: Opt[];
    current: string;
    onChoose: (o: Opt) => void;
    onClose: () => void;
};

/* The dropdown itself; how it comes out of the field and goes back is useGlassDrop's. */
const ITEM = 44;
const PAD = 10;

function Sheet({
    field,
    fold: foldRef,
    options,
    current,
    onChoose,
    onClose,
}: PanelProps) {
    const root = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLDivElement>(null);
    const flash = useRef<HTMLDivElement>(null);
    const [active, setActive] = useState(
        Math.max(
            0,
            options.findIndex((o) => o.value === current),
        ),
    );
    const n = options.length;

    const requestFold = useGlassDrop({
        field,
        root,
        inner: list,
        flash,
        melting: '.gs-value, .gs-chevron',
        size: (w) => ({ w: Math.max(w, 220), h: n * ITEM + PAD * 2 }),
        onClose,
    });

    useEffect(() => {
        if (foldRef) {
            foldRef.current = requestFold;
        }

        return () => {
            if (foldRef) {
                foldRef.current = null;
            }
        };
    }, [foldRef, requestFold]);

    useEffect(() => {
        root.current
            ?.querySelector<HTMLElement>('[data-active="true"]')
            ?.scrollIntoView({ block: 'nearest' });
    }, [active]);

    useEffect(() => {
        root.current?.focus({ preventScroll: true });
    }, []);

    const pick = (o: Opt) => {
        if (o.disabled) {
            return;
        }

        onChoose(o);
        requestFold();
    };

    return (
        <>
            <div
                ref={root}
                className="gs-sheet"
                role="listbox"
                tabIndex={-1}
                style={{ visibility: 'hidden' }}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setActive((a) => Math.min(a + 1, n - 1));
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setActive((a) => Math.max(a - 1, 0));
                    } else if (e.key === 'Home') {
                        setActive(0);
                    } else if (e.key === 'End') {
                        setActive(n - 1);
                    } else if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        pick(options[active]);
                    } else if (e.key.length === 1) {
                        const i = options.findIndex(
                            (o, idx) =>
                                idx > active &&
                                o.label
                                    .toLowerCase()
                                    .startsWith(e.key.toLowerCase()),
                        );
                        const j =
                            i >= 0
                                ? i
                                : options.findIndex((o) =>
                                      o.label
                                          .toLowerCase()
                                          .startsWith(e.key.toLowerCase()),
                                  );

                        if (j >= 0) {
                            setActive(j);
                        }
                    } else if (e.key === 'Tab') {
                        requestFold();
                    }
                }}
            >
                <div ref={list} className="gs-sheet-list">
                    {options.map((o, i) => (
                        <div
                            key={`${o.value}-${i}`}
                            role="option"
                            aria-selected={o.value === current}
                            aria-disabled={o.disabled}
                            data-active={i === active}
                            className={`gs-option ${i === active ? 'gs-active' : ''} ${o.value === current ? 'gs-chosen' : ''}`}
                            onPointerEnter={() => setActive(i)}
                            onClick={() => pick(o)}
                        >
                            <span
                                className="gs-opt-text"
                                data-text={o.label || ' '}
                            >
                                {o.label || ' '}
                            </span>
                        </div>
                    ))}
                </div>
                <div
                    ref={flash}
                    className="gs-sheet-flash"
                    aria-hidden="true"
                />
            </div>
        </>
    );
}
