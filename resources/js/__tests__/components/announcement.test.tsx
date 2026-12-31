import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CharacterCount from '@/components/UI/CharacterCount';
import { countCharacters, textProblem } from '@/lib/announcement';

describe('announcement limits', () => {
    it('counts like the server: trimmed, an emoji as one', () => {
        expect(countCharacters('  hi 😀 ')).toBe(4);
    });

    it('says what stands in the way of sending', () => {
        expect(textProblem(' ', 'x')).toBe('Write a title.');
        expect(textProblem('x', ' ')).toBe('Write a message.');
        expect(textProblem('x'.repeat(163), 'x')).toBe(
            'Shorten the title by 3.',
        );
        expect(textProblem('x', 'x'.repeat(5001))).toBe(
            'Shorten the message by 1.',
        );
        expect(textProblem('x'.repeat(160), 'x'.repeat(5000))).toBeNull();
    });

    it('shows how many characters are too many', () => {
        render(<CharacterCount id="c" text={'x'.repeat(165)} max={160} />);
        expect(screen.getByText(/165 \/ 160 characters/)).toHaveTextContent(
            '5 too many',
        );
    });
});
