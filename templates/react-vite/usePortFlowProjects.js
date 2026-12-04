import { useEffect, useState } from 'react'

/**
 * Drop-in React hook for loading PortFlow's generated projects.json without changing your site's styling.
 */
export function usePortFlowProjects(dataPath = '/projects.json', fallbackProjects = []) {
  const [projects, setProjects] = useState(fallbackProjects)
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    let active = true
    fetch(dataPath)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json()
      })
      .then((doc) => {
        if (!active || !doc || !Array.isArray(doc.projects)) return
        const visible = doc.projects
          .filter(
            (item) =>
              item &&
              item.visible !== false &&
              (!item.destinations || item.destinations.portfolio !== false),
          )
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        setProjects(visible)
        setStatus('loaded')
      })
      .catch(() => {
        if (active) setStatus('fallback')
      })
    return () => {
      active = false
    }
  }, [dataPath])

  return { projects, status }
}
