import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { AuthProvider } from './context/AuthContext'
import { ProtectedRoute, PublicOnlyRoute } from './components/RouteGuard'
import AppLayout from './layouts/AppLayout'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Inventory = lazy(() => import('./pages/Inventory'))
const ShoppingList = lazy(() => import('./pages/ShoppingList'))
const ExpiryTracker = lazy(() => import('./pages/ExpiryTracker'))
const Recipes = lazy(() => import('./pages/Recipes'))
const Assistant = lazy(() => import('./pages/Assistant'))
const Analytics = lazy(() => import('./pages/Analytics'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Profile = lazy(() => import('./pages/Profile'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))

export default function App() {
  return <AuthProvider><AppProvider><Suspense fallback={<div className="grid min-h-screen place-items-center text-sm font-semibold text-emerald-700">Loading SmartBasket…</div>}><Routes><Route path="login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} /><Route path="register" element={<PublicOnlyRoute><Register /></PublicOnlyRoute>} /><Route path="forgot-password" element={<PublicOnlyRoute><ForgotPassword /></PublicOnlyRoute>} /><Route path="reset-password" element={<ResetPassword />} /><Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}><Route index element={<Dashboard />} /><Route path="inventory" element={<Inventory />} /><Route path="shopping-list" element={<ShoppingList />} /><Route path="expiry" element={<ExpiryTracker />} /><Route path="recipes" element={<Recipes />} /><Route path="assistant" element={<Assistant />} /><Route path="analytics" element={<Analytics />} /><Route path="notifications" element={<Notifications />} /><Route path="profile" element={<Profile />} /></Route><Route path="*" element={<Navigate to="/" replace />} /></Routes></Suspense></AppProvider></AuthProvider>
}
