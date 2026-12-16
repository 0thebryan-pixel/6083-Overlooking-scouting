// Guide: the round "?" button in the corner of every page that has a demo. It opens the Guide
// with that page's demo playing, starting at the chapter about this page.
import { IconButton } from '@chakra-ui/react'
import { LuCircleHelp } from 'react-icons/lu'
import { useLang } from '../i18n/LangContext'
import type { Route } from '../useHashRoute'
import { demoForRoute } from './demos'

export function HelpButton({ route }: { route: Route }) {
  const { t } = useLang()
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
      className="no-print"
    >
      <a href={`#/guide?demo=${demo.id}&ch=${chapter.id}`}>
        <LuCircleHelp />
      </a>
    </IconButton>
  )
}
