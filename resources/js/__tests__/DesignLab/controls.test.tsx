import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { GlassMenu } from '../../design-lab/glass-theme/react/GlassMenu';
import { GlassSidebar } from '../../design-lab/glass-theme/react/GlassSidebar';
import { GlassSlider } from '../../design-lab/glass-theme/react/GlassSlider';
import { GlassStage } from '../../design-lab/glass-theme/react/GlassStage';
import { GlassToggle } from '../../design-lab/glass-theme/react/GlassToggle';

const items = ['One', 'Two', 'Three', 'Four'].map((label) => ({
    label,
    icon: null,
}));

function Harness() {
    const [on, setOn] = useState(false);
    const [value, setValue] = useState(20);
    const [page, setPage] = useState(0);

    return (
        <GlassStage>
            <GlassToggle checked={on} onChange={setOn} label="Power" />
            <GlassSlider value={value} onChange={setValue} label="Level" />
            <GlassMenu items={items} label="Tools" />
            <GlassSidebar
                items={items}
                selected={page}
                onSelect={setPage}
                label="Pages"
            />
        </GlassStage>
    );
}

describe('glass controls', () => {
    it('toggles a switch from the keyboard', async () => {
        const user = userEvent.setup();
        render(<Harness />);
        const toggle = screen.getByRole('switch', { name: 'Power' });

        expect(toggle).toHaveAttribute('aria-checked', 'false');
        toggle.focus();
        await user.keyboard(' ');
        expect(toggle).toHaveAttribute('aria-checked', 'true');
        await user.keyboard('{Enter}');
        expect(toggle).toHaveAttribute('aria-checked', 'false');
    });

    it('reports the slider value', () => {
        render(<Harness />);
        const slider = screen.getByRole('slider', { name: 'Level' });

        fireEvent.change(slider, { target: { value: '70' } });
        expect(slider).toHaveValue('70');
    });

    it('opens a menu, moves with arrows and closes with Escape', async () => {
        const user = userEvent.setup();
        render(<Harness />);
        const toolbar = screen.getByRole('toolbar', { name: 'Tools' });

        await user.click(toolbar.querySelector('[data-shortcut="1"]')!);
        const rows = screen.getAllByRole('menuitem');
        expect(rows).toHaveLength(4);
        expect(rows[1]).toHaveFocus();

        await user.keyboard('{ArrowDown}');
        expect(rows[2]).toHaveFocus();

        await user.keyboard('{Escape}');
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
        expect(
            screen
                .getByRole('toolbar', { name: 'Tools' })
                .querySelector('[data-shortcut="1"]'),
        ).toHaveFocus();
    });

    it('marks the chosen sidebar row', async () => {
        const user = userEvent.setup();
        render(<Harness />);
        const nav = screen.getByRole('navigation', { name: 'Pages' });
        const row = nav.querySelectorAll('button')[2];

        await user.click(row);
        expect(row).toHaveAttribute('aria-current', 'page');
    });
});
