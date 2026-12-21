// Front-end: React context that holds the chosen language (saved on the device) and gives t().
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { translate, type Lang, type MessageKey } from './i18n'

const STORAGE_KEY = 'scout.lang'

interface LangValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: MessageKey, vars?: Record<string, string | number>) => string
}

const LangContext = createContext<LangValue | null>(null)

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem(STORAGE_KEY) as Lang) || 'zh-TW')
  const setLang = (next: Lang) => {
    localStorage.setItem(STORAGE_KEY, next)
    setLangState(next)
  }
  // Tell the browser (and screen readers) which language the page is in, so Chinese is read with
  // a Chinese voice and fonts pick the right glyphs. index.html starts as "en".
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  return (
    <LangContext.Provider value={{ lang, setLang, t: (key, vars) => translate(lang, key, vars) }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLang(): LangValue {
  const value = useContext(LangContext)
  if (!value) throw new Error('useLang must be used inside <LangProvider>')
  return value
}
