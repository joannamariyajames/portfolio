import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, RouterProvider, useRouteError } from 'react-router-dom'
import { Failure, Loading } from './components/Status'
import { Home } from './features/home/Home'
import { Interests } from './features/interests/Interests'
import { Journey } from './features/journey/Journey'
import { PublicLayout } from './features/shell/PublicLayout'
import { NotFound } from './pages/NotFound'

// The CMS is a separate chunk: visitors never download it.
const AdminApp = lazy(() => import('./features/admin/AdminApp'))

function RouteError() {
  const error = useRouteError()
  console.error(error)
  return <main><Failure title="Something went wrong" message="This page hit an unexpected error." onRetry={() => window.location.reload()} /></main>
}

const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/journey', element: <Journey /> },
      { path: '/interests', element: <Interests /> },
      // Contact details live on the landing page now; old links land there.
      { path: '/contact', element: <Navigate to="/" replace /> },
      { path: '/projects/*', element: <Navigate to="/" replace /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/admin/*',
    errorElement: <RouteError />,
    element: <Suspense fallback={<Loading label="Opening the dashboard" />}><AdminApp /></Suspense>,
  },
])

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } })

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <RouterProvider router={router} />
      </MotionConfig>
    </QueryClientProvider>
  )
}
