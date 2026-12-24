export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load ${src}`))
    img.src = src
  })
}

// Prefer the rear camera; fall back to any camera unless the user denied access.
export async function openCamera() {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' } },
    })
  } catch (err) {
    if ((err as Error)?.name === 'NotAllowedError') throw err
    return navigator.mediaDevices.getUserMedia({ audio: false, video: true })
  }
}

export function cameraErrorMessage(err: unknown) {
  switch ((err as Error)?.name) {
    case 'NotAllowedError':
      return 'Camera access was blocked. Allow it in the browser, then try again.'
    case 'NotReadableError':
      return 'The camera is already in use. Close other apps using it, then try again.'
    case 'NotFoundError':
      return 'No camera was found on this device.'
    default:
      return 'Could not start the camera. Use HTTPS and a device with a camera.'
  }
}

export function stopStream(video: HTMLVideoElement | null) {
  const stream = video?.srcObject as MediaStream | null | undefined
  if (!video || !stream) return
  stream.getTracks().forEach((track) => track.stop())
  video.srcObject = null
}
