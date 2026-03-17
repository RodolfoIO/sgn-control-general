import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { SGNControlApp } from './SGNControlApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SGNControlApp />
  </StrictMode>,
)
