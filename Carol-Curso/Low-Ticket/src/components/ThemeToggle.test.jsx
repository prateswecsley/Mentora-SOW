import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ThemeToggle from './ThemeToggle';
import { useTheme } from '../context/ThemeContext';

vi.mock('../context/ThemeContext', () => ({
    useTheme: vi.fn(),
}));

describe('ThemeToggle', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders moon icon and calls toggleDarkMode when clicked (light mode)', () => {
        const toggleDarkMode = vi.fn();
        useTheme.mockReturnValue({
            isDarkMode: false,
            toggleDarkMode
        });

        render(<ThemeToggle />);

        const button = screen.getByRole('button', { name: /toggle dark mode/i });
        expect(button).toBeInTheDocument();
        expect(button).toHaveTextContent('🌙');

        fireEvent.click(button);
        expect(toggleDarkMode).toHaveBeenCalledTimes(1);
    });

    it('renders sun icon when in dark mode', () => {
        useTheme.mockReturnValue({
            isDarkMode: true,
            toggleDarkMode: vi.fn()
        });

        render(<ThemeToggle />);

        const button = screen.getByRole('button', { name: /toggle dark mode/i });
        expect(button).toHaveTextContent('☀️');
    });
});
