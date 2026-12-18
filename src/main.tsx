import React, { lazy, Suspense, Component, type ReactNode } from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Layout } from './components/Layout'
import { Login, Register } from './pages/Auth'
import './index.css'
const L = (f: () => Promise<{ default: React.ComponentType }>) => { const C = lazy(f); return <Suspense fallback={<div className="card h-32 animate-pulse" />}><C /></Suspense> }
class Boundary extends Component<{ children: ReactNode }, { e: boolean }> { state = { e: false }; static getDerivedStateFromError() { return { e: true } }
  render() { return this.state.e ? <p role="alert" className="p-8">Something went wrong. Please refresh.</p> : this.props.children } }
const router = createBrowserRouter([
  { path: '/login', element: <Login /> }, { path: '/register', element: <Register /> },
  { element: <Layout />, children: [
    { path: '/', element: L(() => import('./pages/Home')) }, { path: '/chat', element: L(() => import('./pages/Chat')) },
    { path: '/itinerary', element: L(() => import('./pages/Itinerary')) }, { path: '/budget', element: L(() => import('./pages/Budget')) },
    { path: '/explore', element: L(() => import('./pages/Explore')) }, { path: '/dashboard', element: L(() => import('./pages/Dashboard')) },
    { path: '/settings', element: L(() => import('./pages/Settings')) }] }])
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(<Boundary><QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider></Boundary>)
