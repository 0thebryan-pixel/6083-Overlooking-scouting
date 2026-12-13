// Front-end: hub mode (laptop). Scans scout QR codes by webcam or handheld scanner, shows a
// clear colored confirmation for each scan, and lists every stored record. Tabs: Scan, Event.
import { useEffect, useRef, useState } from 'react'
import type { MatchRecord } from '../core/match'
import { ScanPipeline, type ScanResult } from '../core/scan'
import type { Season } from '../core/season'
import { useLang } from '../i18n/LangContext'
import { CameraScanner } from './CameraScanner'
import { EventPanel } from './EventPanel'
import { loadRecords, saveRecords } from './storage'

export function HubApp({ season, eventKey }: { season: Season; eventKey: string }) {
  const { t } = useLang()
  const [records, setRecords] = useState<MatchRecord[]>([])
  const pipeline = useRef<ScanPipeline | null>(null)
  const [result, setResult] = useState<ScanResult | null>(null)
  const [camera, setCamera] = useState(false)
  const [typed, setTyped] = useState('')
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<'scan' | 'event'>('scan')

  useEffect(() => {
    void loadRecords().then((stored) => {
      pipeline.current = new ScanPipeline(season, stored)
      setRecords(stored)
      setReady(true)
    })
  }, [season])

  const handle = (text: string) => {
    const pipe = pipeline.current
    if (!pipe) return
    const r = pipe.scan(text)
    setResult(r)
    if (r.kind === 'saved' && r.status !== 'duplicate') {
      setRecords(pipe.records)
      void saveRecords(pipe.records)
    }
  }

  const sorted = [...records].sort(
    (a, b) => a.header.matchNumber - b.header.matchNumber || a.header.station.localeCompare(b.header.station),
  )

  const tabs = (
    <div className="row">
      <button className={tab === 'scan' ? 'primary' : ''} onClick={() => setTab('scan')}>
        {t('tabScan')}
      </button>
      <button className={tab === 'event' ? 'primary' : ''} onClick={() => setTab('event')}>
        {t('tabEvent')}
      </button>
    </div>
  )

  if (tab === 'event') {
    return (
      <main className="stack">
        {tabs}
        <EventPanel defaultEventKey={eventKey} />
      </main>
    )
  }

  return (
    <main className="stack">
      {tabs}
      <h2>{t('scanTitle')}</h2>
      <div className="row">
        <button className="primary" disabled={!ready} onClick={() => setCamera(!camera)}>
          {camera ? t('cameraOff') : t('cameraOn')}
        </button>
      </div>
      {camera && <CameraScanner onText={handle} />}
      <input
        aria-label={t('pasteHint')}
        placeholder={t('pasteHint')}
        disabled={!ready}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && typed.trim()) {
            handle(typed)
            setTyped('')
          }
        }}
      />
      {result && <ScanBanner result={result} />}
      <h3>{t('recordsN', { n: records.length })}</h3>
      <table className="records">
        <thead>
          <tr>
            <th>#</th>
            <th>{t('station')}</th>
            <th>{t('team')}</th>
            <th>{t('scoutCol')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={`${r.header.practice}-${r.header.matchNumber}-${r.header.station}-${r.header.scoutName}`}>
              <td>{r.header.matchNumber}</td>
              <td>{r.header.station}</td>
              <td>{r.header.teamNumber}</td>
              <td>{r.header.scoutName}</td>
              <td>{[r.header.practice && 'practice', r.noShow && 'no-show'].filter(Boolean).join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  )
}

function ScanBanner({ result }: { result: ScanResult }) {
  const { t } = useLang()
  if (result.kind === 'error') return <p className="banner error" role="status">{result.error}</p>
  if (result.kind === 'progress') {
    return <p className="banner info" role="status">{t('scanProgress', { have: result.have, total: result.total })}</p>
  }
  const vars = { match: result.matchNumber, team: result.teamNumber, scout: result.scoutName }
  const key = result.status === 'added' ? 'scanAdded' : result.status === 'duplicate' ? 'scanDuplicate' : 'scanReplaced'
  return (
    <p className={`banner ${result.status === 'duplicate' ? 'warn' : 'ok'}`} role="status">
      {t(key, vars)}
    </p>
  )
}
