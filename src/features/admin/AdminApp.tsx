import { useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Failure, Loading } from '../../components/Status'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { env } from '../../lib/env'
import '../../styles/admin.css'
import { AdminLayout } from './AdminLayout'
import { AuthProvider, useAuth } from './auth'
import { Login } from './Login'
import { Overview } from './Overview'
import { ProfilePage } from './ProfilePage'
import { ResourceEditor, ResourceList } from './ResourcePages'
import { resources } from './resources'
import { ToastProvider } from './toast'

function NotConfigured() {
  return (
    <main className="gate">
      <div className="gate__card">
        <h1>Backend not connected</h1>
        <p>The dashboard needs a Supabase project. The public site is currently showing the built-in starter content.</p>
        <ol>
          <li>Create a Supabase project and run the files in <code>supabase/</code>.</li>
          <li>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> (see <code>.env.example</code>).</li>
          <li>Restart the dev server, or redeploy.</li>
        </ol>
        <p>The README walks through each step.</p>
        <Link to="/" className="button">Back to the site</Link>
      </div>
    </main>
  )
}

/** UI gate only. The real permission check is Row Level Security in the database. */
function Guarded() {
  const { state, signOut, retry } = useAuth()
  const location = useLocation()
  const onLogin = location.pathname === '/admin/login'

  if (state.status === 'loading') return <Loading label="Checking your session" />
  if (state.status === 'signedOut') {
    return onLogin ? <Login /> : <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  }
  if (state.status === 'error') return <Failure title="Couldn’t verify access" message={state.message} onRetry={retry} />
  if (state.status === 'forbidden') {
    return (
      <main className="gate">
        <div className="gate__card">
          <h1>Not authorised</h1>
          <p>{state.email} is signed in, but isn’t an administrator of this site.</p>
          <button type="button" className="button" onClick={() => void signOut()}>Sign out</button>
        </div>
      </main>
    )
  }
  if (onLogin) {
    const from = (location.state as { from?: string } | null)?.from
    return <Navigate to={from?.startsWith('/admin') ? from : '/admin'} replace />
  }

  return (
    <Routes>
      <Route element={<AdminLayout email={state.email} />}>
        <Route index element={<Overview />} />
        <Route path="profile" element={<ProfilePage />} />
        {resources.flatMap((resource) => [
          <Route key={resource.key} path={resource.key} element={<ResourceList key={resource.key} resource={resource} />} />,
          <Route key={`${resource.key}-new`} path={`${resource.key}/new`} element={<ResourceEditor key={`${resource.key}-new`} resource={resource} />} />,
          <Route key={`${resource.key}-edit`} path={`${resource.key}/:id`} element={<ResourceEditor key={`${resource.key}-edit`} resource={resource} />} />,
        ])}
        <Route path="*" element={<div className="blank"><p>That admin page doesn’t exist.</p><Link to="/admin" className="button">Go to the overview</Link></div>} />
      </Route>
    </Routes>
  )
}

export default function AdminApp() {
  useDocumentTitle('Admin — portfolio')
  useEffect(() => {
    const meta = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex, nofollow' })
    document.head.append(meta)
    return () => meta.remove()
  }, [])

  if (!env.isConfigured) return <NotConfigured />
  return (
    <ToastProvider>
      <AuthProvider>
        <Guarded />
      </AuthProvider>
    </ToastProvider>
  )
}
