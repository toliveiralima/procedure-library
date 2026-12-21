/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense } from 'react';
import {
  createHashRouter,
  Navigate,
  Outlet,
  RouterProvider,
} from 'react-router-dom';
import { AppShell } from './components/AppShell.tsx';
import { LibraryProvider } from './context/LibraryContext.tsx';
import { OverviewPage } from './pages/OverviewPage.tsx';

const LibraryPage = lazy(() =>
  import('./pages/LibraryPage.tsx').then((m) => ({ default: m.LibraryPage }))
);
const TemplatesPage = lazy(() =>
  import('./pages/TemplatesPage.tsx').then((m) => ({ default: m.TemplatesPage }))
);
const PcmLibraryPage = lazy(() =>
  import('./pages/PcmLibraryPage.tsx').then((m) => ({ default: m.PcmLibraryPage }))
);
const DetailPage = lazy(() =>
  import('./pages/DetailPage.tsx').then((m) => ({ default: m.DetailPage }))
);
const EditorPage = lazy(() =>
  import('./pages/EditorPage.tsx').then((m) => ({ default: m.EditorPage }))
);
const RevisionsPage = lazy(() =>
  import('./pages/RevisionsPage.tsx').then((m) => ({ default: m.RevisionsPage }))
);
const ImportsPage = lazy(() =>
  import('./pages/ImportsPage.tsx').then((m) => ({ default: m.ImportsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage.tsx').then((m) => ({ default: m.SettingsPage }))
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg"
    >
      <span className="font-body text-body-md text-light-primary dark:text-dark-primary">
        Carregando visualização local...
      </span>
    </div>
  );
}

function RootLayout() {
  return (
    <AppShell>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Outlet />
      </Suspense>
    </AppShell>
  );
}

const router = createHashRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'biblioteca', element: <LibraryPage /> },
      { path: 'modelos', element: <TemplatesPage /> },
      { path: 'acervo-pcm', element: <PcmLibraryPage /> },
      { path: 'detalhe/:docId', element: <DetailPage /> },
      { path: 'editor', element: <EditorPage /> },
      { path: 'editor/:docId', element: <EditorPage /> },
      { path: 'revisoes', element: <RevisionsPage /> },
      { path: 'importacoes', element: <ImportsPage /> },
      { path: 'configuracoes', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

export default function App() {
  return (
    <LibraryProvider>
      <RouterProvider router={router} />
    </LibraryProvider>
  );
}
