import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/mona-sans/wght.css'
import '@fontsource-variable/newsreader/opsz.css'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import './index.css'
import Landing from './pages/Landing'
import Measure from './pages/Measure'
import MeasureRealtime from './pages/MeasureRealtime'

// ponytail: pathname switch instead of a router; every link is a full page load.
const path = window.location.pathname.replace(/\/+$/, '') || '/'
const page =
  path === '/measure' ? (
    <Measure />
  ) : path === '/measure-realtime' ? (
    <MeasureRealtime />
  ) : (
    <Landing option={path === '/' ? undefined : path.slice(1)} />
  )

createRoot(document.getElementById('root')!).render(<StrictMode>{page}</StrictMode>)
