import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './lib/authContext'
import { AppRoutes } from './routes/AppRoutes'
import { Background } from './ui/Background'
import { ErrorBoundary } from './ui/ErrorBoundary'

function App() {
  return (
    <ErrorBoundary>
      <Background />
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}

export default App
