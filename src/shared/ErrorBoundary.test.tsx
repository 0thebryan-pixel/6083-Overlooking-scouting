// Tests: a crash inside the app shows the Reload screen instead of a blank page.
import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary'

function Boom(): never {
  throw new Error('kaboom')
}

it('shows a reload screen when a page crashes', () => {
  localStorage.setItem('scout.lang', 'en')
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
  render(<ErrorBoundary><Boom /></ErrorBoundary>)
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
  spy.mockRestore()
})
