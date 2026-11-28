/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppRouter } from './app/AppRouter';
import { FirebaseProvider } from './app/FirebaseProvider';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <AppRouter />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
