import { useLocation } from 'react-router-dom'
import { syncHomeStage } from '../lib/home-stage.ts'

/** Writes the city and home flags during render, before the header measures the hero. */
export function HomeStage() {
  const { pathname } = useLocation()
  syncHomeStage(pathname)
  return null
}
