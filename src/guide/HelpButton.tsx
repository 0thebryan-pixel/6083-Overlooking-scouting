// Guide: the round "?" button in the corner of every page that has a demo. It opens the Guide
// with that page's demo playing, starting at the chapter about this page.
// It floats over the bottom-right corner, where phone pages keep their numbers and row menus, so
// it slides out of the way while the page scrolls down and comes back on scroll up, at the
// bottom of the page, or when it gets keyboard focus (see .help-fab in index.css).
import { IconButton } from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { LuCircleHelp } from 'react-icons/lu'
import { useLang } from '../i18n/LangContext'
import type { Route } from '../useHashRoute'
import { demoForRoute } from './demos'

export function HelpButton({ route }: { route: Route }) {
  const { t } = useLang()
  const hidden = useHideOnScrollDown()
  const demo = demoForRoute(route)
  if (!demo) return null
  const chapter = demo.chapters.find((c) => c.route === route) ?? demo.chapters[0]
  return (
    <IconButton
      asChild
      aria-label={t('pageHelp')}
      title={t('pageHelp')}
      position="fixed"
      bottom={{ base: '3', md: '5' }}
      right={{ base: '3', md: '5' }}
      zIndex="sticky"
      rounded="full"
      size="md"
      variant="surface"
      shadow="md"
      className="no-print help-fab"
      data-hidden={hidden || undefined}
    >
      <a href={`#/guide?demo=${demo.id}&ch=${chapter.id}`}>
        <LuCircleHelp />
      </a>
    </IconButton>
  )
}

/** True while the page is being scrolled down (past the first 80 px and not at the very bottom). */
function useHideOnScrollDown() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let last = scrollY
    const onScroll = () => {
      const y = scrollY
      const atBottom = innerHeight + y >= document.documentElement.scrollHeight - 80
      if (y < 80 || atBottom || y < last - 8) setHidden(false)
      else if (y > last + 8) setHidden(true)
      else return
      last = y
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])
  return hidden
}
