import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { QuestionBlock } from '../QuestionBlock';

// Mock setTimeout and clearTimeout
jest.useFakeTimers();

describe('QuestionBlock', () => {
    const mockOnChange = jest.fn();
    const mockOnSave = jest.fn();

    const defaultProps = {
        id: 1,
        title: 'Test Title',
        tip: 'Test Tip',
        example: 'Test Example',
        value: 'Initial value',
        onChange: mockOnChange,
        onSave: mockOnSave,
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('renders the component with provided props', () => {
        render(<QuestionBlock {...defaultProps} />);

        // Check title, tip, and example
        expect(screen.getByText('Test Title')).toBeInTheDocument();
        expect(screen.getByText('Test Tip')).toBeInTheDocument();
        expect(screen.getByText('"Test Example"')).toBeInTheDocument();

        // Check textarea value
        const textarea = screen.getByPlaceholderText('Sua resposta...');
        expect(textarea).toHaveValue('Initial value');
    });

    it('calls onChange when typing in the textarea', () => {
        render(<QuestionBlock {...defaultProps} />);

        const textarea = screen.getByPlaceholderText('Sua resposta...');

        fireEvent.change(textarea, { target: { value: 'New text' } });

        expect(mockOnChange).toHaveBeenCalledWith('New text');
    });

    it('calls onSave and shows "Salvo" after 2000ms of typing', () => {
        render(<QuestionBlock {...defaultProps} />);

        const textarea = screen.getByPlaceholderText('Sua resposta...');

        // Ensure initial state
        expect(screen.getByText('Salvo')).toBeInTheDocument();

        // Trigger typing
        fireEvent.change(textarea, { target: { value: 'Typing' } });

        // Status should be "Digitando..."
        expect(screen.getByText('Digitando...')).toBeInTheDocument();

        // Fast forward 2000ms
        act(() => {
            jest.advanceTimersByTime(2000);
        });

        // onSave should have been called
        expect(mockOnSave).toHaveBeenCalled();

        // Status should be back to "Salvo"
        expect(screen.getByText('Salvo')).toBeInTheDocument();
    });

    it('calls onSave on blur', () => {
        render(<QuestionBlock {...defaultProps} />);

        const textarea = screen.getByPlaceholderText('Sua resposta...');

        fireEvent.blur(textarea);

        expect(mockOnSave).toHaveBeenCalled();
    });
});
