// Guide: pretend camera shown instead of the real one during a demo. A dark viewfinder; when the
// demo script holds up a QR code (holdUpQr), the code slides into view and is "read" a moment
// later, exactly as if the real camera had seen it.
import { useEffect, useRef, useState } from 'react'
import { Box, Image, Text } from '@chakra-ui/react'
import QRCode from 'qrcode'
import { onDemoCamera } from './demoEnv'

const READ_AFTER_MS = 700
const SHOW_FOR_MS = 1200

export function DemoCamera({ onText }: { onText: (text: string) => void }) {
  const [qr, setQr] = useState<string>()
  const onTextRef = useRef(onText)
  useEffect(() => {
    onTextRef.current = onText
  })
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = []
    const off = onDemoCamera((text) => {
      void QRCode.toDataURL(text, { margin: 1, width: 220 })
        .catch(() => '')
        .then((url) => setQr(url))
      timers.push(setTimeout(() => onTextRef.current(text), READ_AFTER_MS))
      timers.push(setTimeout(() => setQr(undefined), SHOW_FOR_MS))
    })
    return () => {
      off()
      timers.forEach(clearTimeout)
    }
  }, [])
  return (
    <Box className="camera" data-guide="demo-camera" position="relative" bg="gray.900" rounded="md" aspectRatio={4 / 3} maxW="sm" overflow="hidden">
      <Box position="absolute" inset="12%" borderWidth="3px" borderColor="whiteAlpha.700" borderStyle="dashed" rounded="md" />
      <Text position="absolute" bottom="2" w="full" textAlign="center" fontSize="xs" color="whiteAlpha.800">
        Demo camera
      </Text>
      {qr && (
        <Image
          src={qr}
          alt="QR code"
          position="absolute"
          top="50%"
          left="50%"
          w="45%"
          transform="translate(-50%, -50%)"
          rounded="sm"
          css={{ animation: 'demo-qr-in 0.45s ease-out' }}
        />
      )}
    </Box>
  )
}
