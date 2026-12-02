import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { SkeletonPage } from './pages/Skeleton/SkeletonPage'

const queryClient = new QueryClient()
const router = createBrowserRouter([{ path: '/', element: <SkeletonPage /> }])

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}
