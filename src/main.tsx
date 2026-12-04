import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/poppins/400.css'
import '@fontsource/poppins/500.css'
import '@fontsource/poppins/600.css'
import '@fontsource/poppins/700.css'
import '@fontsource/poppins/800.css'
import App from './App'
import { setupPwa } from './pwa'
import { cargarGuias } from './guia'
import './index.css'

setupPwa()

// Las guías de campo se mezclan con el catálogo antes del primer render.
cargarGuias().finally(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
})
