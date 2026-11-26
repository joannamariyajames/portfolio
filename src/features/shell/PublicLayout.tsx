import { motion } from 'motion/react'
import { Outlet, useLocation, useOutletContext } from 'react-router-dom'
import { Failure, Loading } from '../../components/Status'
import starter from '../../data/starter.json'
import { useSiteContent } from '../../hooks/useSiteContent'
import type { SiteContent } from '../../types/content'
import { Sidebar } from './Sidebar'

export const useSite = () => useOutletContext<SiteContent>()

/** One screen: a sidebar and the chosen page. Pages scroll inside themselves. */
export function PublicLayout() {
  const { data, isPending, refetch } = useSiteContent()
  const { pathname } = useLocation()

  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <Sidebar name={data?.profile.name ?? starter.profile.name} />
      <main id="main" tabIndex={-1} className="stage">
        {isPending ? (
          <Loading label="One sec" />
        ) : !data ? (
          <Failure title="The site couldn’t load" message="The content service didn’t respond. Check your connection and try again." onRetry={() => void refetch()} />
        ) : (
          <motion.div key={pathname} className="stage__page" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
            <Outlet context={data} />
          </motion.div>
        )}
      </main>
    </div>
  )
}
