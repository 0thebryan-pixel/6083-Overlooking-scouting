// Front-end: pit scouting form (phones). The scout picks their name, types the team number,
// answers the season's pit questions, and shows a QR to the hub. The form in progress and the
// teams already done are kept on the phone, so a reload or switching pages loses nothing.
import { deepSolid } from '../shared/contrast'
import { useEffect, useState } from 'react'
import { Button, Checkbox, Field, Heading, HStack, Input, NativeSelect, NumberInput, Stack, Text, Textarea, Wrap } from '@chakra-ui/react'
import { TitleBar } from '@team6083/ui'
import { LuChevronRight, LuPencil, LuPlus, LuQrCode } from 'react-icons/lu'
import { encodePit, pitSections, type PitAnswer, type PitRecord } from '../core/pit'
import type { PitQuestion, Season } from '../core/season'
import { useLang } from '../i18n/LangContext'
import { local } from '../shared/kv'
import { QrLoop } from './QrLoop'

const DRAFT_KEY = 'pit.draft'
const DONE_KEY = 'pit.done'

interface Draft {
  scoutName: string
  teamNumber: number
  answers: Record<string, PitAnswer>
  notes: string
  photos: boolean
  /** Set once the QR is made; the form shows the QR until "Next team" or "Edit answers". */
  payload?: string
}

interface DoneEntry {
  teamNumber: number
  payload: string
  savedAt: string
}

const emptyDraft = (scoutName = ''): Draft => ({ scoutName, teamNumber: 0, answers: {}, notes: '', photos: false })

function load<T>(key: string, fallback: T): T {
  try {
    const raw = local.get(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function PitPage({ season, roster, eventKey }: { season: Season; roster: string[]; eventKey: string }) {
  const { t } = useLang()
  const [draft, setDraft] = useState<Draft>(() => load(DRAFT_KEY, emptyDraft()))
  const [done, setDone] = useState<DoneEntry[]>(() => load(DONE_KEY, []))
  const [tried, setTried] = useState(false)
  // Bumped to remount the team number box after "Next team" (it keeps its own typed text).
  const [formKey, setFormKey] = useState(0)
  const questions = season.pit ?? []

  useEffect(() => local.set(DRAFT_KEY, JSON.stringify(draft)), [draft])

  const answer = (id: string, v: PitAnswer | undefined) => {
    const answers = { ...draft.answers }
    if (v === undefined || v === '') delete answers[id]
    else answers[id] = v
    setDraft({ ...draft, answers })
  }

  const makeQr = () => {
    if (!draft.scoutName || draft.teamNumber <= 0) return setTried(true)
    const record: PitRecord = {
      eventKey,
      teamNumber: draft.teamNumber,
      scoutName: draft.scoutName,
      answers: draft.answers,
      notes: draft.notes.trim(),
      photos: draft.photos,
      savedAt: new Date().toISOString(),
    }
    const payload = encodePit(record)
    const next = [{ teamNumber: record.teamNumber, payload, savedAt: record.savedAt }, ...done.filter((d) => d.teamNumber !== record.teamNumber)]
    local.set(DONE_KEY, JSON.stringify(next))
    setDone(next)
    setTried(false)
    setDraft({ ...draft, payload })
    window.scrollTo?.(0, 0)
  }

  const nextTeam = () => {
    setDraft(emptyDraft(draft.scoutName))
    setFormKey((k) => k + 1)
  }

  if (draft.payload) {
    return (
      <Stack gap="4" align="center" textAlign="center">
        <TitleBar level={1} title={t('showQr')} description={t('pitQrFor', { team: draft.teamNumber })} />
        <QrLoop payload={draft.payload} />
        <HStack gap="2" wrap="wrap" justify="center">
          <Button variant="outline" onClick={() => setDraft({ ...draft, payload: undefined })}>
            <LuPencil /> {t('pitEdit')}
          </Button>
          <Button {...deepSolid('cyan')} onClick={nextTeam}>
            <LuPlus /> {t('pitNext')}
          </Button>
        </HStack>
        <DoneList done={done} onShow={(payload, teamNumber) => setDraft({ ...emptyDraft(draft.scoutName), teamNumber, payload })} />
      </Stack>
    )
  }

  const names = draft.scoutName && !roster.includes(draft.scoutName) ? [draft.scoutName, ...roster] : roster
  const missing = tried && (!draft.scoutName || draft.teamNumber <= 0)
  return (
    <Stack gap="5">
      <TitleBar level={1} title={t('pitTitle')} description={t('pitIntro')} />
      <HStack gap="3" align="start">
        <Field.Root flex="1" invalid={tried && !draft.scoutName}>
          <Field.Label>{t('scoutName')}</Field.Label>
          <NativeSelect.Root>
            <NativeSelect.Field aria-label={t('pickName')} value={draft.scoutName} onChange={(e) => setDraft({ ...draft, scoutName: e.target.value })}>
              <option value="">{t('pickName')}</option>
              {names.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
        </Field.Root>
        <Field.Root w="36" invalid={tried && draft.teamNumber <= 0}>
          <Field.Label>{t('teamNumber')}</Field.Label>
          <NumberInput.Root
            key={`pit-team-${formKey}`}
            min={1}
            defaultValue={draft.teamNumber ? String(draft.teamNumber) : ''}
            onValueChange={(e) => setDraft((d) => ({ ...d, teamNumber: Number.isNaN(e.valueAsNumber) ? 0 : e.valueAsNumber }))}
          >
            <NumberInput.Input inputMode="numeric" aria-label={t('teamNumber')} />
          </NumberInput.Root>
        </Field.Root>
      </HStack>

      {pitSections(questions).map((section) => (
        <Stack key={section.category} gap="3">
          <Heading size="md">{section.category}</Heading>
          {section.questions.map((q) => (
            <Question key={`${formKey}-${q.id}`} q={q} value={draft.answers[q.id]} onChange={(v) => answer(q.id, v)} />
          ))}
        </Stack>
      ))}

      <Checkbox.Root checked={draft.photos} onCheckedChange={(e) => setDraft({ ...draft, photos: !!e.checked })}>
        <Checkbox.HiddenInput />
        <Checkbox.Control />
        <Checkbox.Label>{t('pitPhotos')}</Checkbox.Label>
      </Checkbox.Root>
      <Field.Root>
        <Field.Label>{t('pitNotes')}</Field.Label>
        <Textarea value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={3} />
      </Field.Root>
      {missing && (
        <Text color="fg.error" role="alert">
          {t('pitNeedTeam')}
        </Text>
      )}
      <Button h="14" {...deepSolid('cyan')} fontSize="lg" onClick={makeQr}>
        <LuQrCode /> {t('pitMakeQr')} <LuChevronRight />
      </Button>
      <DoneList done={done} onShow={(payload, teamNumber) => setDraft({ ...draft, teamNumber, payload })} />
    </Stack>
  )
}

/** One pit question: buttons for choice and yes/no, a box for numbers and text. Tapping the
 *  chosen button again clears it. */
function Question({ q, value, onChange }: { q: PitQuestion; value: PitAnswer | undefined; onChange: (v: PitAnswer | undefined) => void }) {
  const { t } = useLang()
  const choices: { label: string; value: PitAnswer }[] =
    q.kind === 'yesno' ? [{ label: t('yes'), value: true }, { label: t('no'), value: false }] : q.kind === 'choice' ? (q.options ?? []).map((o) => ({ label: o, value: o })) : []
  return (
    <Field.Root>
      <Field.Label>
        {q.label}
        {q.unit ? ` (${q.unit})` : ''}
      </Field.Label>
      {choices.length > 0 ? (
        <Wrap gap="2" role="group" aria-label={q.label}>
          {choices.map((c) => (
            <Button
              key={String(c.value)}
              size="md"
              minW="16"
              aria-pressed={value === c.value}
              variant={value === c.value ? 'solid' : 'outline'}
              colorPalette={value === c.value ? 'cyan' : 'gray'}
              onClick={() => onChange(value === c.value ? undefined : c.value)}
            >
              {c.label}
            </Button>
          ))}
        </Wrap>
      ) : q.kind === 'number' ? (
        <NumberInput.Root
          maxW="40"
          min={0}
          defaultValue={value === undefined ? '' : String(value)}
          onValueChange={(e) => onChange(Number.isNaN(e.valueAsNumber) ? undefined : e.valueAsNumber)}
        >
          <NumberInput.Input inputMode="decimal" aria-label={q.label} />
        </NumberInput.Root>
      ) : (
        <Input aria-label={q.label} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} />
      )}
    </Field.Root>
  )
}

function DoneList({ done, onShow }: { done: DoneEntry[]; onShow: (payload: string, teamNumber: number) => void }) {
  const { t } = useLang()
  if (done.length === 0) return null
  return (
    <Stack gap="2" w="full">
      <Heading size="sm">{t('pitDone')}</Heading>
      <Wrap gap="2">
        {done.map((d) => (
          <Button key={d.teamNumber} size="sm" variant="outline" onClick={() => onShow(d.payload, d.teamNumber)}>
            <LuQrCode /> {d.teamNumber}
          </Button>
        ))}
      </Wrap>
    </Stack>
  )
}
