import type { ComponentType } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import screens from './screens.json';

/*
 * Every screen of People & structure (CMS and the employee's side in the staff portal), drawn with the data the backend
 * really sends it (screens.json), then with every list empty, then with every button pressed. It catches a screen that
 * crashes or a button that throws; it does not check what each button sends.
 */

vi.mock('@inertiajs/react', async () => {
    const { inertiaMock, useFormMock } =
        await import('../../helpers/inertiaMocks');

    return {
        ...inertiaMock,
        // (the real page props always carry `errors`, and who is signed in)
        usePage: () => {
            const page = inertiaMock.usePage();

            return {
                ...page,
                props: { ...page.props, errors: {}, auth: { user: null } },
            };
        },
        useForm: (initial: Record<string, unknown>) => useFormMock(initial),
    };
});

// Say yes to every "are you sure?", so the action behind it runs too.
vi.mock('@/lib/ask', () => ({
    ask: vi.fn(async () => true),
    askDelete: vi.fn(async () => true),
    askWhy: vi.fn(async () => 'because'),
}));

const pages = import.meta.glob<{ default: ComponentType<object> }>(
    '../../../pages/{Admin,Staff}/**/*.tsx',
);

type Props = Record<string, unknown>;

const emptied = (props: Props): Props =>
    Object.fromEntries(
        Object.entries(props).map(([key, value]) => [
            key,
            Array.isArray(value) ? [] : value,
        ]),
    );

async function draw(name: string, props: Props) {
    const { default: Page } = await pages[`../../../pages/${name}.tsx`]();

    return render(<Page {...props} />);
}

vi.setConfig({ testTimeout: 30000 });

describe.each(Object.entries(screens as unknown as Record<string, Props>))(
    '%s',
    (name, props) => {
        let problems: string[];

        beforeEach(() => {
            problems = [];
            vi.spyOn(console, 'error').mockImplementation((...args) => {
                problems.push(args.map(String).join(' ').slice(0, 200));
            });
            vi.stubGlobal(
                'fetch',
                vi.fn(async () => new Response('{}', { status: 200 })),
            );
        });

        afterEach(() => {
            cleanup();
            vi.restoreAllMocks();
            vi.unstubAllGlobals();
        });

        it('draws with its data', async () => {
            const { container } = await draw(name, props);

            expect(container.textContent).not.toBe('');
            expect(problems).toEqual([]);
        });

        it('draws with nothing to list', async () => {
            const { container } = await draw(name, emptied(props));

            expect(container.textContent).not.toBe('');
            expect(problems).toEqual([]);
        });

        it('takes a press on every button', async () => {
            const { baseElement } = await draw(name, props);

            for (const button of Array.from(
                baseElement.querySelectorAll('button'),
            )) {
                if (button.isConnected) {
                    await act(async () => {
                        fireEvent.click(button);
                    });
                }
            }

            expect(problems).toEqual([]);
        });
    },
);
