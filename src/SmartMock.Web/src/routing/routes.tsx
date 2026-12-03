import type { RouteObject } from 'react-router'
import { AppShell } from '../components/AppShell/AppShell'
import { AuthPage } from '../pages/Auth/AuthPage'
import { BankPage } from '../pages/Bank/BankPage'
import { BanksPage } from '../pages/Banks/BanksPage'
import { HomePage } from '../pages/Home/HomePage'
import { NotFoundPage } from '../pages/NotFound/NotFoundPage'
import { PreferencesPage } from '../pages/Preferences/PreferencesPage'
import { GuestResultPage } from '../pages/Result/GuestResultPage'
import { ResultPage } from '../pages/Result/ResultPage'
import { ResultsPage } from '../pages/Results/ResultsPage'
import { SharedPage } from '../pages/Shared/SharedPage'
import { GuestTestPage } from '../pages/TakeTest/GuestTestPage'
import { TakeTestPage } from '../pages/TakeTest/TakeTestPage'
import { SharedSetupPage } from '../pages/TestSetup/SharedSetupPage'
import { TestSetupPage } from '../pages/TestSetup/TestSetupPage'
import { RequireSignedIn, RequireSignedOut, SignedInOrGuest } from './guards'

/* The routes in docs/05 section 4. The others arrive with their screens. */
export const routes: RouteObject[] = [
  {
    element: <RequireSignedIn />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/banks', element: <BanksPage /> },
          { path: '/banks/:bankId', element: <BankPage /> },
          { path: '/test/new', element: <TestSetupPage /> },
          { path: '/results', element: <ResultsPage /> },
          { path: '/results/:attemptId', element: <ResultPage /> },
          { path: '/preferences', element: <PreferencesPage /> },
        ],
      },
      // Taking a test hides the navigation.
      {
        element: <AppShell focus />,
        children: [{ path: '/test/:attemptId', element: <TakeTestPage /> }],
      },
    ],
  },
  {
    element: <SignedInOrGuest />,
    children: [
      { path: '/s/:code', element: <SharedPage /> },
      { path: '/s/:code/test/new', element: <SharedSetupPage /> },
      { path: '/s/:code/result', element: <GuestResultPage /> },
    ],
  },
  {
    element: <SignedInOrGuest focus />,
    children: [{ path: '/s/:code/test', element: <GuestTestPage /> }],
  },
  {
    element: <RequireSignedOut />,
    children: [
      // One page for both paths, so switching tabs doesn't rebuild it (or the phone panel).
      {
        element: <AuthPage />,
        children: [
          { path: '/login', element: null },
          { path: '/signup', element: null },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]
