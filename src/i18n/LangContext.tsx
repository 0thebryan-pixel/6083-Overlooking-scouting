// Front-end: React context that holds the chosen language (saved on the device) and gives t().
import { createContext, useContext, useState, type ReactNode } from 'react'
import { translate, type Lang, type MessageKey } from './i18n'

const STORAGE_KEY = 'scout.lang'

interface LangValue {
  lang: Lang
  toggle: () => void
  t: (key: MessageKey, vars?: Record<string, string | number>) => string
}

const LangContext = createContext<LangValue | null>(null)

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem(STORAGE_KEY) as Lang) || 'zh-TW')
  const toggle = () => {
    const next: Lang = lang === 'en' ? 'zh-TW' : 'en'
    localStorage.setItem(STORAGE_KEY, next)
    setLang(next)
  }
  return (
    <LangContext.Provider value={{ lang, toggle, t: (key, vars) => translate(lang, key, vars) }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLang(): LangValue {
  const value = useContext(LangContext)
  if (!value) throw new Error('useLang must be used inside <LangProvider>')
  return value
}
