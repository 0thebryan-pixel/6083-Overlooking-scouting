// Front-end: reads QR codes from the device camera (hub webcam or scout phone). Grabs video frames
// and decodes them with jsQR; calls onText for every code it sees (repeats are filtered).
// Inside a guide demo it shows a pretend camera instead (guide/DemoCamera.tsx), so no real camera opens.
import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { DemoCamera } from '../guide/DemoCamera'
import { inDemo } from '../guide/demoEnv'

const SAME_CODE_COOLDOWN_MS = 1500

export function CameraScanner({ onText }: { onText: (text: string) => void }) {
  return inDemo() ? <DemoCamera onText={onText} /> : <RealCamera onText={onText} />
}

function RealCamera({ onText }: { onText: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  const onTextRef = useRef(onText)
  onTextRef.current = onText

  useEffect(() => {
    let stream: MediaStream | undefined
    let frameId = 0
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    let lastText = ''
    let lastAt = 0

    const tick = () => {
      const video = videoRef.current
      if (video && ctx && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        ctx.drawImage(video, 0, 0)
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })
        const now = Date.now()
        if (code?.data && (code.data !== lastText || now - lastAt > SAME_CODE_COOLDOWN_MS)) {
          lastText = code.data
          lastAt = now
          onTextRef.current(code.data)
        }
      }
      frameId = requestAnimationFrame(tick)
    }

    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'environment' } })
      .then((s) => {
        stream = s
        if (videoRef.current) {
          videoRef.current.srcObject = s
          void videoRef.current.play()
        }
        frameId = requestAnimationFrame(tick)
      })
      .catch((e: Error) => setError(e.message))

    return () => {
      cancelAnimationFrame(frameId)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  return (
    <div className="camera">
      {error ? <p className="error">Camera: {error}</p> : <video ref={videoRef} muted playsInline />}
    </div>
  )
}
