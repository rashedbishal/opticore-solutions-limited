/**
 * Questions before an action, in the CMS and staff portal's own glass dialog instead of the browser's box.
 *
 *     onClick={async () => (await ask('Delete the role?', { yes: 'Delete', danger: true })) && router.delete(…)}
 *     const why = await askWhy('Why is this changing?'); // null when cancelled, as with window.prompt
 *
 * `AskDialog`, mounted by both layouts, shows them.
 */
export interface Question {
    text: string;
    /** a second line that explains what will happen */
    detail?: string;
    /** the words on the button that goes ahead: what will happen, not "OK" */
    yes: string;
    no: string;
    danger: boolean;
    /** the person has to write something */
    write: boolean;
    answer: (value: string | null) => void;
}

type Options = Partial<Omit<Question, 'text' | 'write' | 'answer'>>;

let show: ((question: Question) => void) | null = null;

export function onQuestion(handler: typeof show) {
    show = handler;
}

const put = (text: string, write: boolean, options: Options) =>
    new Promise<string | null>((answer) => {
        const question = {
            text,
            write,
            yes: 'Continue',
            no: 'Cancel',
            danger: false,
            ...options,
            answer,
        };

        if (show) {
            show(question);
        } else {
            answer(null);
        }
    });

export const ask = async (text: string, options: Options = {}) =>
    (await put(text, false, options)) !== null;

export const askWhy = (text: string, options: Options = {}) =>
    put(text, true, options);

/** Before anything is deleted: names it, so a wrong click is seen. `verb` is the word on the button that was pressed. */
export const askDelete = (name: string, verb = 'Delete') =>
    ask(`${verb} “${name}”?`, { yes: verb, danger: true });
