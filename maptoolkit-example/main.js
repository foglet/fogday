import { Map, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LogoControl } from '@maptoolkit/maplibre-logo-control'
import '@maptoolkit/maplibre-logo-control/style.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

setWorkerUrl(workerUrl)
const container = document.createElement('div')
container.style.height = '400px'
document.body.append(container)
const map = new Map({
  container,
  style: 'https://styles.maptoolkit.org/light.json',
  attributionControl: { compact: false },
  center: [0, 20],
  zoom: 2
})
map.addControl(new LogoControl())
