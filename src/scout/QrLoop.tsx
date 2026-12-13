// Front-end: shows one or more QR frames, cycling through them on a loop so the hub can scan all.
import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { Text } from '@chakra-ui/react'
import { toFrames } from '../core/qr'
import { useLang } from '../i18n/LangContext'

const FRAME_MS = 700

export function QrLoop({ payload }: { payload: string }) {
  const { t } = useLang()
  const frames = useMemo(() => toFrames(payload), [payload])
  const [svgs, setSvgs] = useState<string[]>([])
  const [index, setIndex] = useState(0)

  useEffect(() => {
    let alive = true
    Promise.all(frames.map((f) => QRCode.toString(f, { type: 'svg', errorCorrectionLevel: 'M', margin: 2 }))).then(
      (out) => alive && setSvgs(out),
    )
    return () => {
      alive = false
    }
  }, [frames])

  useEffect(() => {
    if (frames.length < 2) return
    const id = setInterval(() => setIndex((i) => (i + 1) % frames.length), FRAME_MS)
    return () => clearInterval(id)
  }, [frames.length])

  return (
    <div>
      <div className="qr-image" dangerouslySetInnerHTML={{ __html: svgs[index] ?? '' }} />
      <Text color="fg.muted">{t('frameN', { i: index + 1, n: frames.length })}</Text>
    </div>
  )
}
