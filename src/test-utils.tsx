// Tests: render helper that wraps a component in the same providers the app uses
// (team UI library + our language context), with English selected.
import { render } from '@testing-library/react'
import { UiProvider } from '@team6083/ui'
import type { ReactNode } from 'react'
import { LangProvider } from './i18n/LangContext'

export function renderWithUi(ui: ReactNode) {
  localStorage.setItem('scout.lang', 'en')
  return render(
    <UiProvider locale="en">
      <LangProvider>{ui}</LangProvider>
    </UiProvider>,
  )
}
