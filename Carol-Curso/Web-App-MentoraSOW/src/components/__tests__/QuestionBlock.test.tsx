import { render, screen, fireEvent, act } from '@testing-library/react'
import { QuestionBlock } from '../QuestionBlock'

// Use fake timers to test the debounced save functionality
jest.useFakeTimers()

describe('QuestionBlock', () => {
    const defaultProps = {
        id: 1,
        title: 'Test Question',
        tip: 'Test Tip',
        example: 'Test Example',
        value: '',
        onChange: jest.fn(),
        onSave: jest.fn(),
    }

    beforeEach(() => {
        jest.clearAllMocks()
    })

    it('renders correctly with given props', () => {
        render(<QuestionBlock {...defaultProps} />)

        expect(screen.getByText('1')).toBeInTheDocument()
        expect(screen.getByText('Test Question')).toBeInTheDocument()
        expect(screen.getByText('Test Tip')).toBeInTheDocument()
        expect(screen.getByText('"Test Example"')).toBeInTheDocument()
        expect(screen.getByPlaceholderText('Sua resposta...')).toBeInTheDocument()
    })

    it('calls onChange when typing in textarea', () => {
        render(<QuestionBlock {...defaultProps} />)

        const textarea = screen.getByPlaceholderText('Sua resposta...')
        fireEvent.change(textarea, { target: { value: 'New answer' } })

        expect(defaultProps.onChange).toHaveBeenCalledWith('New answer')
    })

    it('displays "Digitando..." while typing and calls onSave after delay', () => {
        render(<QuestionBlock {...defaultProps} />)

        const textarea = screen.getByPlaceholderText('Sua resposta...')

        // Initial state
        expect(screen.getByText('Salvo')).toBeInTheDocument()
        expect(screen.queryByText('Digitando...')).not.toBeInTheDocument()

        // Type something
        fireEvent.change(textarea, { target: { value: 'Typing...' } })

        // Should show "Digitando..."
        expect(screen.getByText('Digitando...')).toBeInTheDocument()
        expect(screen.queryByText('Salvo')).not.toBeInTheDocument()

        // Fast-forward time by 2 seconds
        act(() => {
            jest.advanceTimersByTime(2000)
        })

        // Should have called onSave
        expect(defaultProps.onSave).toHaveBeenCalledTimes(1)

        // State should revert to "Salvo"
        expect(screen.getByText('Salvo')).toBeInTheDocument()
        expect(screen.queryByText('Digitando...')).not.toBeInTheDocument()
    })

    it('calls onSave when textarea loses focus (onBlur)', () => {
        render(<QuestionBlock {...defaultProps} />)

        const textarea = screen.getByPlaceholderText('Sua resposta...')
        fireEvent.blur(textarea)

        expect(defaultProps.onSave).toHaveBeenCalledTimes(1)
    })
})
