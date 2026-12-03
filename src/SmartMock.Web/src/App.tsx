import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { createQueryClient } from './api/session'
import { ToastProvider } from './components/ToastProvider'
import { LanguageProvider } from './i18n/LanguageProvider'
import { GuestRunProvider } from './pages/Shared/GuestRunProvider'
import { routes } from './routing/routes'

const queryClient = createQueryClient()
const router = createBrowserRouter(routes)

type AppProps = {
  client?: QueryClient
  appRouter?: ReturnType<typeof createBrowserRouter>
}

export default function App({ client = queryClient, appRouter = router }: AppProps) {
  return (
    <QueryClientProvider client={client}>
      <LanguageProvider>
        <ToastProvider>
          <GuestRunProvider>
            <RouterProvider router={appRouter} />
          </GuestRunProvider>
        </ToastProvider>
      </LanguageProvider>
    </QueryClientProvider>
  )
}
