import type { Question } from '@/lib/ask';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { onQuestion } from '@/lib/ask';
import CmsModal from './CmsModal';

/** Shows the questions of `lib/ask`. Mounted once by the CMS and staff layouts. */
export default function AskDialog() {
    const [question, setQuestion] = useState<Question | null>(null);

    useEffect(() => {
        onQuestion(setQuestion);

        return () => onQuestion(null);
    }, []);

    const reply = (value: string | null) => {
        question?.answer(value);
        setQuestion(null);
    };
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        reply(String(new FormData(event.currentTarget).get('why') ?? ''));
    };

    return (
        <CmsModal
            open={question !== null}
            onClose={() => reply(null)}
            label={question?.text ?? ''}
            className="max-w-md"
            z="z-[210]"
        >
            {question && (
                <form onSubmit={submit}>
                    <h2 className="text-lg font-bold text-balance text-white">
                        <label htmlFor={question.write ? 'ask-why' : undefined}>
                            {question.text}
                        </label>
                    </h2>
                    {question.detail && (
                        <p className="mt-2 text-sm text-zinc-400">
                            {question.detail}
                        </p>
                    )}
                    {question.write && (
                        <textarea
                            id="ask-why"
                            name="why"
                            rows={3}
                            autoFocus
                            className="mt-4 block w-full rounded-lg px-4 py-2.5 text-sm"
                        />
                    )}
                    <div className="mt-6 flex flex-wrap justify-end gap-3">
                        <button
                            type="button"
                            onClick={() => reply(null)}
                            className="min-h-11 rounded-lg px-5 text-sm font-semibold text-zinc-300"
                        >
                            {question.no}
                        </button>
                        <button
                            type="submit"
                            className={`min-h-11 rounded-lg bg-gradient-to-br px-5 text-sm font-semibold text-white ${
                                question.danger
                                    ? 'from-red-600 to-rose-500'
                                    : 'from-violet-600 to-purple-600'
                            }`}
                        >
                            {question.yes}
                        </button>
                    </div>
                </form>
            )}
        </CmsModal>
    );
}
