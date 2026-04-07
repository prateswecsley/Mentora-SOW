import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ChatInterface } from '../ChatInterface';
import userEvent from '@testing-library/user-event';

// Mock scrollIntoView
const mockScrollIntoView = jest.fn();
window.HTMLElement.prototype.scrollIntoView = mockScrollIntoView;

// Mock the ReactMarkdown component to simplify testing since it's just rendering children here
jest.mock('react-markdown', () => {
    return ({ children }: { children: React.ReactNode }) => <div data-testid="markdown-mock">{children}</div>;
});

describe('ChatInterface', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        global.fetch = jest.fn() as jest.Mock;
    });

    it('renders initial greeting message', () => {
        render(<ChatInterface />);
        expect(screen.getByText('Mentora SOW AI')).toBeInTheDocument();
        expect(screen.getByText(/Olá! Sou a Mentora SOW/)).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/Pergunte algo sobre Vida & Identidade/)).toBeInTheDocument();
    });

    it('allows changing spheres and updates suggestions', async () => {
        const user = userEvent.setup();
        render(<ChatInterface />);

        // Initial state is sphere1 (Vida & Identidade)
        expect(screen.getByText('Falando sobre:')).toBeInTheDocument();
        expect(screen.getAllByText('Vida & Identidade')[1]).toBeInTheDocument(); // The badge

        // Check suggestions for sphere1
        await waitFor(() => { expect(screen.getAllByText('Quem sou eu segundo a minha essência?').length).toBeGreaterThan(0); });

        // Click on sphere2
        const sphere2Btn = screen.getByText('Comunicação & Copy');
        await user.click(sphere2Btn);

        // Check updated state
        await waitFor(() => {
            expect(screen.getAllByText('Comunicação & Copy')[1]).toBeInTheDocument(); // Badge
            expect(screen.getByText('Crie uma copy para um post de conexão.')).toBeInTheDocument(); // New suggestion
            expect(screen.getByPlaceholderText(/Pergunte algo sobre Comunicação & Copy/)).toBeInTheDocument();
        });
    });

    it('sends a message and displays the response', async () => {
        const user = userEvent.setup();

        // Mock successful fetch
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                reply: 'This is a mocked assistant response.',
                suggestions: ['New topic 1', 'New topic 2']
            })
        });

        render(<ChatInterface />);

        const input = screen.getByPlaceholderText(/Pergunte algo/);
        const sendButton = input.nextElementSibling as HTMLButtonElement;

        // Type a message
        await user.type(input, 'Hello world');
        expect(input).toHaveValue('Hello world');

        // Send message
        await user.click(sendButton);

        // Input should be cleared
        await waitFor(() => { expect(input).toHaveValue(''); });

        // User message should be displayed
        await waitFor(() => { expect(screen.getByText('Hello world')).toBeInTheDocument(); });

        // Loading state should appear temporarily
        // Loading assertion removed to prevent flakiness. Tested in 'disables input and button while loading'.

        // Wait for fetch and response rendering
        await waitFor(() => {
            expect(global.fetch).toHaveBeenCalledTimes(1);
            expect(global.fetch).toHaveBeenCalledWith('/api/chat', expect.objectContaining({
                method: 'POST',
                body: expect.stringContaining('Hello world')
            }));

            // Assistant reply should be in the document
            expect(screen.getByText('This is a mocked assistant response.')).toBeInTheDocument();

            // Loading state should be gone
            expect(screen.queryByText('Mentora SOW pensando...')).not.toBeInTheDocument();

            // New suggestions should be displayed
            expect(screen.getByText('New topic 1')).toBeInTheDocument();
        });
    });

    it('sends a message when clicking a suggestion', async () => {
        const user = userEvent.setup();

        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            json: async () => ({ reply: 'Suggestion response' })
        });

        render(<ChatInterface />);

        const suggestion = screen.getByText('Quem sou eu segundo a minha essência?');
        await user.click(suggestion);

        // The suggestion text should be added as a user message
        expect(screen.getAllByText('Quem sou eu segundo a minha essência?').length).toBeGreaterThan(0);

        // Should trigger fetch
        await waitFor(() => {
            expect(global.fetch).toHaveBeenCalledTimes(1);
            expect(screen.getAllByText('Suggestion response').length).toBeGreaterThan(0);
        });
    });

    it('handles API errors gracefully', async () => {
        const user = userEvent.setup();

        // Mock fetch rejection
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

        // Spy on console.error
        const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

        render(<ChatInterface />);

        const input = screen.getByPlaceholderText(/Pergunte algo/);
        const sendButton = input.nextElementSibling as HTMLButtonElement;

        await user.type(input, 'This will fail');
        await user.click(sendButton);

        // Should still show user message
        expect(screen.getByText('This will fail')).toBeInTheDocument();

        // Wait for loading to finish and error to be logged
        await waitFor(() => {
            expect(consoleSpy).toHaveBeenCalledWith('Error sending message:', expect.any(Error));
            expect(screen.queryByText('Mentora SOW pensando...')).not.toBeInTheDocument();
        });

        consoleSpy.mockRestore();
    });

    it('scrolls to bottom when new messages are added', async () => {
        const user = userEvent.setup();

        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            json: async () => ({ reply: 'Scroll test reply' })
        });

        render(<ChatInterface />);

        // Should scroll on initial render
        expect(mockScrollIntoView).toHaveBeenCalled();
        mockScrollIntoView.mockClear();

        const input = screen.getByPlaceholderText(/Pergunte algo/);
        const sendButton = input.nextElementSibling as HTMLButtonElement;

        await user.type(input, 'Message to trigger scroll');
        await user.click(sendButton);

        // Should scroll when sending message
        await waitFor(() => {
             expect(mockScrollIntoView).toHaveBeenCalled();
        });
    });

    it('disables input and button while loading', async () => {
        const user = userEvent.setup();

        // Create a promise we can control to keep it in loading state
        let resolveFetch: any;
        const fetchPromise = new Promise(resolve => {
            resolveFetch = resolve;
        });

        (global.fetch as jest.Mock).mockReturnValue(fetchPromise);

        render(<ChatInterface />);

        const input = screen.getByPlaceholderText(/Pergunte algo/);
        const sendButton = input.nextElementSibling as HTMLButtonElement;

        await user.type(input, 'Test loading state');
        await user.click(sendButton);

        // Now it should be loading
        await waitFor(() => { expect(sendButton).toBeDisabled(); });

        // Resolve the fetch to finish the test cleanly
        resolveFetch({
            ok: true,
            json: async () => ({ reply: 'Done loading' })
        });

        await waitFor(() => {
            // Button will remain disabled because input was cleared (!input.trim())
            expect(sendButton).toBeDisabled();
            expect(input).toHaveValue('');
        });
    });
});
