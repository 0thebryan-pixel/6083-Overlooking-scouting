// Front-end: scout mode. Walks one scout through a match: setup -> phase screens (action
// buttons driven by the season config) -> endgame/tags/notes -> looping QR for the hub.
import { useReducer, useRef, useState } from 'react'
import {
  STATIONS,
  canPress,
  initialMatch,
  isIncap,
  matchReducer,
  summarize,
  toRecord,
  type MatchEvent,
  type MatchHeader,
  type MatchState,
  type Station,
} from '../core/match'
import { encodeRecord } from '../core/qr'
import type { Season } from '../core/season'
import { useLang } from '../i18n/LangContext'
import { loadPastQrs, savePastQr } from './pastQrs'
import { QrLoop } from './QrLoop'

type Screen = 'setup' | 'match' | 'finish' | 'qr'

interface Props {
  season: Season
  roster: string[]
  eventKey: string
}

export function ScoutApp({ season, roster, eventKey }: Props) {
  const { t } = useLang()
  const [screen, setScreen] = useState<Screen>('setup')
  const [header, setHeader] = useState<MatchHeader>({
    eventKey,
    matchNumber: 1,
    teamNumber: 0,
    station: 'red1',
    scoutName: '',
    practice: false,
  })
  const [match, dispatch] = useReducer(
    (s: MatchState, e: MatchEvent | { type: 'reset'; header: MatchHeader }) =>
      e.type === 'reset' ? initialMatch(e.header, season) : matchReducer(s, e, season),
    initialMatch(header, season),
  )
  const startedAt = useRef(0)
  const [payload, setPayload] = useState('')
  const now = () => (Date.now() - startedAt.current) / 1000

  const start = () => {
    dispatch({ type: 'reset', header })
    startedAt.current = Date.now()
    setScreen('match')
  }

  const finish = () => {
    const encoded = encodeRecord(toRecord(match), season)
    savePastQr({ label: `${t('matchN', { n: header.matchNumber })} · ${header.teamNumber}`, payload: encoded })
    setPayload(encoded)
    setScreen('qr')
  }

  if (screen === 'setup') {
    const ready = header.scoutName !== '' && header.matchNumber > 0 && header.teamNumber > 0
    return (
      <main className="stack">
        <label>
          {t('pickName')}
          <select value={header.scoutName} onChange={(e) => setHeader({ ...header, scoutName: e.target.value })}>
            <option value="">--</option>
            {roster.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          {t('matchNumber')}
          <input
            type="number"
            inputMode="numeric"
            value={header.matchNumber || ''}
            onChange={(e) => setHeader({ ...header, matchNumber: Number(e.target.value) })}
          />
        </label>
        <label>
          {t('station')}
          <select value={header.station} onChange={(e) => setHeader({ ...header, station: e.target.value as Station })}>
            {STATIONS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          {t('teamNumber')}
          <input
            type="number"
            inputMode="numeric"
            value={header.teamNumber || ''}
            onChange={(e) => setHeader({ ...header, teamNumber: Number(e.target.value) })}
          />
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={header.practice}
            onChange={(e) => setHeader({ ...header, practice: e.target.checked })}
          />
          {t('practice')}
        </label>
        <button className="primary" disabled={!ready} onClick={start}>
          {t('start')}
        </button>
        <PastQrList onShow={(p) => (setPayload(p), setScreen('qr'))} />
      </main>
    )
  }

  if (screen === 'match') {
    const phaseIndex = season.phases.findIndex((p) => p.id === match.phase)
    const isLast = phaseIndex === season.phases.length - 1
    const incap = isIncap(match)
    return (
      <main className="stack">
        <header className="row spread">
          <strong>
            {t('matchN', { n: header.matchNumber })} · {header.teamNumber} · {header.station}
          </strong>
          <span className="phase">{season.phases[phaseIndex].label}</span>
        </header>
        <div className="grid">
          {season.actions
            .filter((a) => a.phases.includes(match.phase))
            .map((a) => {
              const count = match.log.filter((l) => l.action === a.id && l.phase === match.phase).length
              const holding = match.holding?.action === a.id
              const disabled = !holding && !canPress(match, a.id, season)
              return a.kind === 'tap' ? (
                <button key={a.id} className="action" disabled={disabled} onClick={() => dispatch({ type: 'tap', action: a.id, t: now() })}>
                  {a.label} <b>{count}</b>
                </button>
              ) : (
                <button
                  key={a.id}
                  className={holding ? 'action holding' : 'action'}
                  disabled={disabled}
                  onPointerDown={() => dispatch({ type: 'holdStart', action: a.id, t: now() })}
                  onPointerUp={() => dispatch({ type: 'holdEnd', t: now() })}
                  onPointerLeave={() => holding && dispatch({ type: 'holdEnd', t: now() })}
                >
                  {a.label} ({t('hold')}) <b>{count}</b>
                </button>
              )
            })}
        </div>
        <div className="row">
          <button onClick={() => dispatch({ type: 'undo' })} disabled={match.log.length === 0}>
            {t('undo')}
          </button>
          <button onClick={() => dispatch({ type: 'redo' })} disabled={match.redo.length === 0}>
            {t('redo')}
          </button>
          <button className={incap ? 'warn' : ''} onClick={() => dispatch({ type: 'incap', t: now() })}>
            {incap ? t('incapOn') : t('incap')}
          </button>
          <label className="row">
            <input
              type="checkbox"
              checked={match.noShow}
              onChange={(e) => dispatch({ type: 'setNoShow', noShow: e.target.checked })}
            />
            {t('noShow')}
          </label>
        </div>
        <div className="row spread">
          <button onClick={() => dispatch({ type: 'prevPhase' })} disabled={phaseIndex === 0}>
            {t('back')}
          </button>
          <button className="primary" onClick={() => (isLast ? setScreen('finish') : dispatch({ type: 'nextPhase' }))}>
            {t('next')}
          </button>
        </div>
      </main>
    )
  }

  if (screen === 'finish') {
    const metrics = summarize(match, season)
    return (
      <main className="stack">
        <fieldset>
          <legend>{t('endgame')}</legend>
          {season.endgame.map((o) => (
            <label key={o.id} className="row">
              <input
                type="radio"
                name="endgame"
                checked={match.endgame === o.id}
                onChange={() => dispatch({ type: 'setEndgame', option: o.id })}
              />
              {o.label}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>{t('tags')}</legend>
          {season.tags.map((tag) => (
            <div key={tag.id} className="row spread">
              <span>{tag.label}</span>
              <span className="row">
                {(tag.kind === 'bool' ? [true, false] : [1, 2, 3, 4]).map((v) => (
                  <button
                    key={String(v)}
                    className={match.tags[tag.id] === v ? 'primary' : ''}
                    onClick={() => dispatch({ type: 'setTag', tag: tag.id, value: v })}
                  >
                    {typeof v === 'boolean' ? (v ? t('yes') : t('no')) : v}
                  </button>
                ))}
              </span>
            </div>
          ))}
        </fieldset>
        <label>
          {t('notes')}
          <textarea value={match.notes} onChange={(e) => dispatch({ type: 'setNotes', notes: e.target.value })} />
        </label>
        <section>
          <h3>{t('summary')}</h3>
          <ul>
            {season.actions.map((a) => (
              <li key={a.id}>
                {a.label}: {a.kind === 'hold' ? `${metrics[`${a.id}.sec`]}s` : metrics[`${a.id}.total`]}
              </li>
            ))}
            <li>Incap: {metrics['incap.sec']}s</li>
          </ul>
          <p>{t('confirmFinish')}</p>
        </section>
        <div className="row spread">
          <button onClick={() => setScreen('match')}>{t('back')}</button>
          <button className="primary" onClick={finish}>
            {t('finish')}
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="stack center">
      <p>{t('showQr')}</p>
      <QrLoop payload={payload} />
      <button
        className="primary"
        onClick={() => {
          setHeader({ ...header, matchNumber: header.matchNumber + 1, teamNumber: 0, practice: false })
          setScreen('setup')
        }}
      >
        {t('newMatch')}
      </button>
    </main>
  )
}

function PastQrList({ onShow }: { onShow: (payload: string) => void }) {
  const { t } = useLang()
  const past = loadPastQrs()
  if (past.length === 0) return null
  return (
    <details>
      <summary>
        {t('pastQrs')} ({past.length})
      </summary>
      {past.map((q) => (
        <button key={q.savedAt} onClick={() => onShow(q.payload)}>
          {q.label}
        </button>
      ))}
    </details>
  )
}
