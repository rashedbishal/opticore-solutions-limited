import type {
    InputHTMLAttributes,
    KeyboardEvent,
    ReactNode,
    Ref,
    RefObject,
} from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useGlassDrop } from './useGlassDrop';

/**
 * Drop-in replacement for <input type="date | month | time | datetime-local"> in the CMS and the portals. The field is
 * still the browser's own (typing, required, min and max, form values all stay as they were); only its default picker
 * is replaced by one made of the theme's glass.
 */
type Kind = 'date' | 'month' | 'time' | 'datetime-local';
type Props = InputHTMLAttributes<HTMLInputElement> & {
    ref?: Ref<HTMLInputElement>;
};
const KINDS = ['date', 'month', 'time', 'datetime-local'];

const LAYOUT =
    /^(?:(?:sm|md|lg|xl|2xl):)*(?:-?m[trblxyse]?-|w-|min-w-|max-w-|flex-|grow|shrink|basis-|col-|row-|self-|justify-self-|order-|hidden$|block$)/;
const split = (classes: string, layout: boolean) =>
    classes
        .split(/\s+/)
        .filter((c) => LAYOUT.test(c) === layout)
        .join(' ');

const two = (n: number) => String(n).padStart(2, '0');
const isoDay = (d: Date) =>
    `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const readDay = (v: string) => {
    const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(v);

    return m ? new Date(+m[1], +m[2] - 1, +(m[3] ?? 1)) : null;
};
const MONTHS = Array.from({ length: 12 }, (_, i) =>
    new Date(2024, i, 1).toLocaleDateString('en-GB', { month: 'short' }),
);
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/** Sets the value the way typing does, so the page's own change handler hears it. */
function write(input: HTMLInputElement | null, value: string) {
    if (!input) {
        return;
    }

    Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
    )?.set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
}

/** (a form that draws its fields from a list may pass any type: the others are plain fields) */
export default function GlassDate(props: Props) {
    return KINDS.includes(props.type ?? '') ? (
        <DateField {...props} type={props.type as Kind} />
    ) : (
        <input {...props} />
    );
}

function DateField({
    className = '',
    ref: outer,
    onClick,
    onKeyDown,
    ...props
}: Props & { type: Kind }) {
    const field = useRef<HTMLSpanElement>(null);
    const [open, setOpen] = useState(false);
    const fold = useRef<(() => void) | null>(null);
    const shut = Boolean(props.disabled || props.readOnly);
    const time = props.type === 'time';
    const Icon = time ? Clock : CalendarDays;
    const input = () => field.current?.querySelector('input') ?? null;
    const what = time ? 'time' : props.type === 'month' ? 'month' : 'date';
    const toggle = () => {
        if (open) {
            fold.current?.();
        } else if (!shut) {
            setOpen(true);
        }
    };

    return (
        <span ref={field} className={`gd-field ${split(className, true)}`}>
            <input
                {...props}
                ref={outer}
                className={`${split(className, false)} gd-input`}
                onClick={(e) => {
                    // (Firefox would open its own picker)
                    e.preventDefault();
                    onClick?.(e);

                    if (!open) {
                        toggle();
                    }
                }}
                onKeyDown={(e) => {
                    onKeyDown?.(e);

                    if ((e.altKey && e.key === 'ArrowDown') || e.key === 'F4') {
                        e.preventDefault();
                        toggle();
                    }
                }}
            />
            {/* on a touch screen the whole field opens the picker (the phone's own would come up otherwise) */}
            <button
                type="button"
                data-plain
                data-gl-skip
                disabled={shut}
                className="gd-open"
                aria-label={`Choose a ${what}`}
                aria-expanded={open}
                onClick={(e) => {
                    // inside a <label> a press would also press the field
                    e.preventDefault();
                    toggle();
                }}
            >
                <Icon className="gd-icon" aria-hidden="true" />
            </button>
            {open &&
                createPortal(
                    <Picker
                        kind={props.type}
                        field={field}
                        fold={fold}
                        value={() => input()?.value ?? ''}
                        min={String(props.min ?? '')}
                        max={String(props.max ?? '')}
                        clearable={!props.required}
                        onPick={(v) => write(input(), v)}
                        onClose={() => setOpen(false)}
                    />,
                    document.body,
                )}
        </span>
    );
}

type PickerProps = {
    kind: Kind;
    field: RefObject<HTMLSpanElement | null>;
    fold: RefObject<(() => void) | null>;
    value: () => string;
    min: string;
    max: string;
    clearable: boolean;
    onPick: (value: string) => void;
    onClose: () => void;
};

type View = 'days' | 'months' | 'years' | 'time';

function Picker({
    kind,
    field,
    fold: foldRef,
    value,
    min,
    max,
    clearable,
    onPick,
    onClose,
}: PickerProps) {
    const root = useRef<HTMLDivElement>(null);
    const inner = useRef<HTMLDivElement>(null);
    const flash = useRef<HTMLDivElement>(null);
    const [picked, setPicked] = useState(value);
    const [view, setView] = useState<View>(
        kind === 'time' ? 'time' : kind === 'month' ? 'months' : 'days',
    );
    // the day the keyboard stands on; the month shown follows it
    const [at, setAt] = useState<Date>(() => {
        const start = readDay(picked) ?? new Date();
        const low = readDay(min);
        const high = readDay(max);

        return low && start < low ? low : high && start > high ? high : start;
    });
    const day = readDay(picked);
    const clock = /(\d{2}):(\d{2})/.exec(picked)?.slice(1, 3).map(Number);
    const year = at.getFullYear();
    const month = at.getMonth();
    const today = new Date();

    const fold = useGlassDrop({
        field,
        root,
        inner,
        flash,
        melting: '.gd-input, .gd-open',
        size: () => ({
            w: kind === 'time' ? 236 : 316,
            h: kind === 'time' ? 304 : 392,
        }),
        fit: true,
        onClose,
    });

    useEffect(() => {
        foldRef.current = fold;

        return () => {
            foldRef.current = null;
        };
    }, [foldRef, fold]);

    // the keyboard goes to the chosen day (or month, year, hour) when the panel opens or its page is turned
    useEffect(() => {
        const cell =
            root.current?.querySelector<HTMLElement>('[data-at="true"]') ??
            root.current;
        cell?.focus({ preventScroll: true });
        cell?.scrollIntoView({ block: 'nearest' });
    }, [at, view]);

    const choose = (v: string, done: boolean) => {
        setPicked(v);
        onPick(v);

        if (done) {
            fold();
            field.current?.querySelector('input')?.focus({
                preventScroll: true,
            });
        }
    };

    const outside = (from: string, to: string) =>
        Boolean(
            (min && to < min.slice(0, to.length)) ||
            (max && from > max.slice(0, from.length)),
        );
    const chooseDay = (d: Date) => {
        if (outside(isoDay(d), isoDay(d))) {
            return;
        }

        setAt(d);

        if (kind === 'datetime-local') {
            const [h, m] = clock ?? [10, 0];
            choose(`${isoDay(d)}T${two(h)}:${two(m)}`, false);
            setView('time');
        } else {
            choose(isoDay(d), true);
        }
    };
    const chooseTime = (h: number, m: number) =>
        choose(
            kind === 'time'
                ? `${two(h)}:${two(m)}`
                : `${isoDay(day ?? at)}T${two(h)}:${two(m)}`,
            false,
        );
    // moving by months keeps the day, but never spills into the month after
    const shift = (months: number) => {
        const last = new Date(year, month + months + 1, 0).getDate();
        setAt(new Date(year, month + months, Math.min(at.getDate(), last)));
    };
    const turn = (way: 1 | -1) =>
        shift(way * (view === 'days' ? 1 : view === 'months' ? 12 : 144));

    const onKeyDown = (e: KeyboardEvent) => {
        if (view === 'time') {
            return;
        }

        const across = view === 'days' ? 7 : 3;
        const steps: Record<string, number> = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -across,
            ArrowDown: across,
        };
        const step = steps[e.key];

        if (step) {
            e.preventDefault();

            if (view === 'days') {
                setAt(new Date(year, month, at.getDate() + step));
            } else {
                shift(view === 'months' ? step : step * 12);
            }
        } else if (e.key === 'PageUp' || e.key === 'PageDown') {
            e.preventDefault();
            turn(e.key === 'PageUp' ? -1 : 1);
        }
    };

    const first = new Date(year, month, 1);
    const cells = Array.from(
        { length: 42 },
        (_, i) => new Date(year, month, 1 - first.getDay() + i),
    );
    const firstYear = year - (year % 12);
    const heading =
        view === 'days'
            ? first.toLocaleDateString('en-GB', {
                  month: 'long',
                  year: 'numeric',
              })
            : view === 'months'
              ? String(year)
              : `${firstYear} to ${firstYear + 11}`;
    const now = kind === 'time' || view === 'time';

    return (
        <div
            ref={root}
            className="gs-sheet gd-sheet"
            role="group"
            aria-label={kind === 'time' ? 'Choose a time' : 'Choose a date'}
            tabIndex={-1}
            style={{ visibility: 'hidden' }}
            onKeyDown={onKeyDown}
        >
            <div ref={inner} className="gs-sheet-list gd-body">
                {kind === 'datetime-local' && view === 'time' && (
                    <div className="gd-head">
                        <Tool
                            label="Back to the date"
                            onClick={() => setView('days')}
                        >
                            <ChevronLeft className="gd-icon" />
                        </Tool>
                        <span className="gd-title">
                            {(day ?? at).toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric',
                            })}
                        </span>
                        <span className="gd-tool" />
                    </div>
                )}
                {view === 'time' ? (
                    <Clockface
                        hour={clock?.[0] ?? null}
                        minute={clock?.[1] ?? null}
                        onChange={chooseTime}
                    />
                ) : (
                    <>
                        <div className="gd-head">
                            <Tool label="Earlier" onClick={() => turn(-1)}>
                                <ChevronLeft className="gd-icon" />
                            </Tool>
                            <button
                                type="button"
                                className="gd-title"
                                aria-live="polite"
                                disabled={view === 'years'}
                                onClick={() =>
                                    setView(
                                        view === 'days' ? 'months' : 'years',
                                    )
                                }
                            >
                                {heading}
                            </button>
                            <Tool label="Later" onClick={() => turn(1)}>
                                <ChevronRight className="gd-icon" />
                            </Tool>
                        </div>
                        {view === 'days' ? (
                            <div className="gd-days">
                                {DAYS.map((d) => (
                                    <span key={d} className="gd-week">
                                        {d}
                                    </span>
                                ))}
                                {cells.map((d) => {
                                    const iso = isoDay(d);

                                    return (
                                        <button
                                            key={iso}
                                            type="button"
                                            className="gd-cell"
                                            tabIndex={
                                                iso === isoDay(at) ? 0 : -1
                                            }
                                            data-at={iso === isoDay(at)}
                                            data-other={d.getMonth() !== month}
                                            data-today={iso === isoDay(today)}
                                            aria-pressed={Boolean(
                                                day && iso === isoDay(day),
                                            )}
                                            aria-label={d.toLocaleDateString(
                                                'en-GB',
                                                {
                                                    weekday: 'long',
                                                    day: 'numeric',
                                                    month: 'long',
                                                    year: 'numeric',
                                                },
                                            )}
                                            aria-disabled={outside(iso, iso)}
                                            onClick={() => chooseDay(d)}
                                        >
                                            {d.getDate()}
                                        </button>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="gd-twelve">
                                {Array.from({ length: 12 }, (_, i) => {
                                    const months = view === 'months';
                                    const id = months
                                        ? `${year}-${two(i + 1)}`
                                        : String(firstYear + i);
                                    const here = months
                                        ? i === month
                                        : firstYear + i === year;
                                    const off = outside(id, id);

                                    return (
                                        <button
                                            key={id}
                                            type="button"
                                            className="gd-cell"
                                            tabIndex={here ? 0 : -1}
                                            data-at={here}
                                            data-today={isoDay(
                                                today,
                                            ).startsWith(id)}
                                            aria-pressed={picked.startsWith(id)}
                                            aria-disabled={off}
                                            onClick={() => {
                                                if (off) {
                                                    return;
                                                }

                                                if (
                                                    months &&
                                                    kind === 'month'
                                                ) {
                                                    choose(id, true);
                                                } else if (months) {
                                                    shift(i - month);
                                                    setView('days');
                                                } else {
                                                    shift(
                                                        (firstYear + i - year) *
                                                            12,
                                                    );
                                                    setView('months');
                                                }
                                            }}
                                        >
                                            {months ? MONTHS[i] : id}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
                <div className="gd-foot">
                    {clearable && (
                        <button
                            type="button"
                            className="gd-action"
                            onClick={() => choose('', true)}
                        >
                            Clear
                        </button>
                    )}
                    <button
                        type="button"
                        className="gd-action gd-main"
                        onClick={() => {
                            if (now) {
                                if (!clock) {
                                    const t = new Date();
                                    chooseTime(t.getHours(), t.getMinutes());
                                }

                                fold();
                            } else if (kind === 'month') {
                                const id = isoDay(today).slice(0, 7);

                                if (!outside(id, id)) {
                                    choose(id, true);
                                }
                            } else {
                                chooseDay(today);
                            }
                        }}
                    >
                        {now
                            ? clock
                                ? 'Done'
                                : 'Now'
                            : kind === 'month'
                              ? 'This month'
                              : 'Today'}
                    </button>
                </div>
            </div>
            <div ref={flash} className="gs-sheet-flash" aria-hidden="true" />
        </div>
    );
}

function Tool({
    label,
    onClick,
    children,
}: {
    label: string;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            className="gd-tool"
            aria-label={label}
            onClick={onClick}
        >
            {children}
        </button>
    );
}

/** Hours, minutes and am or pm, each in its own column (the value itself stays on the 24-hour clock). */
function Clockface({
    hour,
    minute,
    onChange,
}: {
    hour: number | null;
    minute: number | null;
    onChange: (hour: number, minute: number) => void;
}) {
    const h = hour ?? 9;
    const m = minute ?? 0;
    const pm = h >= 12;

    return (
        <div className="gd-clock">
            <Column
                label="Hour"
                items={[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]}
                chosen={hour === null ? null : h % 12 || 12}
                start={h % 12 || 12}
                show={(n) => String(n)}
                onPick={(n) => onChange((n % 12) + (pm ? 12 : 0), m)}
            />
            <Column
                label="Minute"
                items={Array.from({ length: 60 }, (_, i) => i)}
                chosen={minute}
                start={m}
                show={two}
                onPick={(n) => onChange(h, n)}
            />
            <Column
                label="AM or PM"
                items={[0, 1]}
                chosen={hour === null ? null : +pm}
                start={+pm}
                show={(n) => (n ? 'PM' : 'AM')}
                onPick={(n) => onChange((h % 12) + n * 12, m)}
            />
        </div>
    );
}

function Column({
    label,
    items,
    chosen,
    start,
    show,
    onPick,
}: {
    label: string;
    items: number[];
    chosen: number | null;
    start: number;
    show: (n: number) => string;
    onPick: (n: number) => void;
}) {
    const list = useRef<HTMLDivElement>(null);
    const [at, setAt] = useState(start);

    // the chosen one is in the middle of its column when the panel opens
    useEffect(() => {
        const box = list.current;
        const cell = box?.querySelector<HTMLElement>('[tabindex="0"]');

        if (box && cell) {
            box.scrollTop =
                cell.offsetTop - box.clientHeight / 2 + cell.clientHeight / 2;
        }
    }, []);

    return (
        <div
            ref={list}
            role="listbox"
            aria-label={label}
            className="gd-column"
            onKeyDown={(e) => {
                const step =
                    e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;

                if (step) {
                    e.preventDefault();
                    const i =
                        (items.indexOf(at) + step + items.length) %
                        items.length;
                    setAt(items[i]);
                    onPick(items[i]);
                    list.current
                        ?.querySelectorAll<HTMLElement>('button')
                        [i]?.focus();
                }
            }}
        >
            {items.map((n) => (
                <button
                    key={n}
                    type="button"
                    role="option"
                    className="gd-cell"
                    tabIndex={n === at ? 0 : -1}
                    aria-selected={n === chosen}
                    onClick={() => {
                        setAt(n);
                        onPick(n);
                    }}
                >
                    {show(n)}
                </button>
            ))}
        </div>
    );
}
