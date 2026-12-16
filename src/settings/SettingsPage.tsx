// Front-end: "Settings" page. Edits the scout roster on this device: the number of scouts (at
// least 6, one per robot) and each scout's name. Saved names drive the hub rotation and the
// phone's "pick your name" list. Reset goes back to the roster in config/team.ts. Below it, the
// optional cloud sync settings (CloudCard).
import { useState } from 'react'
import { Alert, Button, Card, Field, HStack, Input, NumberInput, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { TitleBar, toaster } from '@team6083/ui'
import { LuCheck, LuRotateCcw } from 'react-icons/lu'
import type { MessageKey } from '../i18n/i18n'
import { useLang } from '../i18n/LangContext'
import { CloudCard } from './CloudCard'
import { checkRoster, MAX_SCOUTS, MIN_SCOUTS, resizeRoster } from './roster'

const PROBLEM: Record<string, MessageKey> = { tooFew: 'rosterTooFew', blank: 'rosterBlank', duplicate: 'rosterDuplicate' }

interface Props {
  roster: string[]
  defaultRoster: string[]
  onSave: (roster: string[]) => void
  onReset: () => void
}

export function SettingsPage({ roster, defaultRoster, onSave, onReset }: Props) {
  const { t } = useLang()
  const [draft, setDraft] = useState(roster)
  const problem = checkRoster(draft)
  const changed = JSON.stringify(draft) !== JSON.stringify(roster)

  return (
    <Stack gap="6">
      <TitleBar level={1} title={t('settingsTitle')} description={t('settingsHint')} />
      <Card.Root size="sm">
        <Card.Header>
          <TitleBar level={3} title={t('scoutRoster')} description={t('scoutRosterHint')} />
        </Card.Header>
        <Card.Body>
          <Stack gap="4">
            <Field.Root w="44">
              <Field.Label>{t('scoutCount')}</Field.Label>
              <NumberInput.Root
                min={MIN_SCOUTS}
                max={MAX_SCOUTS}
                value={String(draft.length)}
                onValueChange={(e) => !Number.isNaN(e.valueAsNumber) && setDraft(resizeRoster(draft, Math.min(MAX_SCOUTS, Math.max(MIN_SCOUTS, e.valueAsNumber))))}
              >
                <NumberInput.Control />
                <NumberInput.Input />
              </NumberInput.Root>
              <Field.HelperText>{t('scoutCountHint', { min: MIN_SCOUTS, rest: Math.max(0, draft.length - MIN_SCOUTS) })}</Field.HelperText>
            </Field.Root>
            <SimpleGrid columns={{ base: 1, sm: 2 }} gap="3">
              {draft.map((name, i) => (
                <Field.Root key={i}>
                  <Field.Label>{t('scoutN', { n: i + 1 })}</Field.Label>
                  <Input value={name} maxLength={24} onChange={(e) => setDraft(draft.map((n, j) => (j === i ? e.target.value : n)))} />
                </Field.Root>
              ))}
            </SimpleGrid>
            {problem && (
              <Alert.Root status="warning" size="sm">
                <Alert.Indicator />
                <Alert.Title>{t(PROBLEM[problem], { min: MIN_SCOUTS })}</Alert.Title>
              </Alert.Root>
            )}
            <Text fontSize="xs" color="fg.muted">
              {t('rosterDeviceNote')}
            </Text>
            <HStack justify="end" gap="2">
              <Button
                variant="ghost"
                onClick={() => {
                  setDraft(defaultRoster)
                  onReset()
                  toaster.create({ title: t('rosterReset'), type: 'info' })
                }}
              >
                <LuRotateCcw /> {t('resetDefault')}
              </Button>
              <Button
                disabled={!!problem || !changed}
                onClick={() => {
                  const clean = draft.map((n) => n.trim())
                  setDraft(clean)
                  onSave(clean)
                  toaster.create({ title: t('rosterSaved'), type: 'success' })
                }}
              >
                <LuCheck /> {t('save')}
              </Button>
            </HStack>
          </Stack>
        </Card.Body>
      </Card.Root>
      <CloudCard />
    </Stack>
  )
}
