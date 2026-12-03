import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppProvider, useApp } from './lib/store'
import ErrorBoundary from './components/ErrorBoundary'
import Layout from './components/Layout'
import AdminLayout from './components/AdminLayout'
import SupplierLayout from './components/SupplierLayout'
import Home from './pages/Home'
import { initReveal } from './lib/reveal'
import './styles.css'

const Landing = lazy(() => import('./pages/Landing'))
const Testimonials = lazy(() => import('./pages/Testimonials'))
const Products = lazy(() => import('./pages/Products'))
const ProductDetail = lazy(() => import('./pages/ProductDetail'))
const Cart = lazy(() => import('./pages/Cart'))
const Checkout = lazy(() => import('./pages/Checkout'))
const OrderConfirmed = lazy(() => import('./pages/OrderConfirmed'))
const Account = lazy(() => import('./pages/Account'))
const Login = lazy(() => import('./pages/Auth').then((m) => ({ default: () => <m.Auth /> })))
const Register = lazy(() => import('./pages/Auth').then((m) => ({ default: () => <m.Auth register /> })))
const ShopByCrop = lazy(() => import('./pages/Crops').then((m) => ({ default: m.ShopByCrop })))
const CropAssistant = lazy(() => import('./pages/Crops').then((m) => ({ default: m.CropAssistant })))
const Admin = lazy(() => import('./pages/Admin'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const AdminOrders = lazy(() => import('./pages/AdminOrders'))
const AdminRentals = lazy(() => import('./pages/AdminRentals'))
const AdminMarket = lazy(() => import('./pages/AdminMarket'))
const Market = lazy(() => import('./pages/Market'))
const Supplier = lazy(() => import('./pages/Supplier'))
const Stores = lazy(() => import('./pages/Store'))
const Storefront = lazy(() => import('./pages/Store').then((m) => ({ default: m.Storefront })))
const Schemes = lazy(() => import('./pages/Schemes'))
const Sell = lazy(() => import('./pages/Sell'))
const Requests = lazy(() => import('./pages/Requests'))
const AdminSuppliers = lazy(() => import('./pages/AdminSuppliers'))
const Credits = lazy(() => import('./pages/Credits'))
const Rentals = lazy(() => import('./pages/Rentals'))
const RentalDetail = lazy(() => import('./pages/Rentals').then((m) => ({ default: m.RentalDetail })))
const CropDoctor = lazy(() => import('./pages/CropDoctor'))
const AskAI = lazy(() => import('./pages/AskAI'))
const Nursery = lazy(() => import('./pages/Nursery'))
const Learn = lazy(() => import('./pages/Learn'))
const LearnArticle = lazy(() => import('./pages/Learn').then((m) => ({ default: m.LearnArticle })))

// Visitors see the marketing landing page; signed-in users go straight to the store.
function Gate() {
  const { user } = useApp()
  return user ? <Navigate to="/shop" replace /> : <Landing />
}

// Public pages meant for visitors only; signed-in users go to the store.
function GuestOnly({ children }) {
  const { user } = useApp()
  return user ? <Navigate to="/shop" replace /> : children
}

// Account features need a login; guests are sent to the login page and come back afterwards.
function Protected({ children }) {
  const { user } = useApp()
  const { pathname } = useLocation()
  return user ? children : <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />
}

// Customer features (cart, checkout, orders, account) are for customers; admins work from the admin panel.
function CustomerOnly({ children }) {
  const { user } = useApp()
  return user?.role === 'admin' ? <Navigate to="/admin" replace /> : children
}

// The admin panel is for admins only.
function AdminOnly({ children }) {
  const { user } = useApp()
  const { pathname } = useLocation()
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />
  return user.role === 'admin' ? children : <Navigate to="/shop" replace />
}

// The supplier panel is for supplier accounts only.
function SupplierOnly({ children }) {
  const { user } = useApp()
  const { pathname } = useLocation()
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />
  return user.role === 'supplier' ? children : <Navigate to="/shop" replace />
}

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false } } })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <AppProvider>
        <BrowserRouter>
          <ErrorBoundary>
          <Suspense fallback={<div className="container pad"><div className="skeleton" /></div>}>
            <Routes>
              <Route path="/" element={<Gate />} />
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
              <Route element={<Layout />}>
                <Route path="testimonials" element={<GuestOnly><Testimonials /></GuestOnly>} />
                <Route path="stores" element={<Stores />} />
                <Route path="store/:slug" element={<Storefront />} />
                <Route path="schemes" element={<Schemes />} />
              </Route>
              <Route element={<Protected><Layout /></Protected>}>
                <Route path="shop" element={<Home />} />
                <Route path="products" element={<Products />} />
                <Route path="product/:slug" element={<ProductDetail />} />
                <Route path="cart" element={<CustomerOnly><Cart /></CustomerOnly>} />
                <Route path="checkout" element={<CustomerOnly><Checkout /></CustomerOnly>} />
                <Route path="crops" element={<ShopByCrop />} />
                <Route path="crop-assistant" element={<Protected><CropAssistant /></Protected>} />
                <Route path="crop-doctor" element={<CropDoctor />} />
                <Route path="ask-ai" element={<AskAI />} />
                <Route path="learn" element={<Learn />} />
                <Route path="learn/:slug" element={<LearnArticle />} />
                <Route path="market" element={<CustomerOnly><Market /></CustomerOnly>} />
                <Route path="nursery" element={<Nursery />} />
                <Route path="sell" element={<CustomerOnly><Sell /></CustomerOnly>} />
                <Route path="requests" element={<CustomerOnly><Requests /></CustomerOnly>} />
                <Route path="rentals" element={<Rentals />} />
                <Route path="rentals/:id" element={<RentalDetail />} />
                <Route path="order/:number" element={<CustomerOnly><OrderConfirmed /></CustomerOnly>} />
                <Route path="account" element={<CustomerOnly><Account /></CustomerOnly>} />
                <Route path="credits" element={<Credits />} />
                <Route path="*" element={<div className="container pad"><h1>Page not found</h1></div>} />
              </Route>
              <Route element={<SupplierOnly><SupplierLayout /></SupplierOnly>}>
                <Route path="supplier" element={<Supplier />} />
                <Route path="supplier/:section" element={<Supplier />} />
              </Route>
              <Route element={<AdminOnly><AdminLayout /></AdminOnly>}>
                <Route path="admin" element={<AdminDashboard />} />
                <Route path="admin/orders" element={<AdminOrders />} />
                <Route path="admin/rentals" element={<AdminRentals />} />
                <Route path="admin/market" element={<AdminMarket />} />
                <Route path="admin/suppliers" element={<AdminSuppliers />} />
                <Route path="admin/:section" element={<Admin />} />
              </Route>
            </Routes>
          </Suspense>
          </ErrorBoundary>
        </BrowserRouter>
      </AppProvider>
    </QueryClientProvider>
  </StrictMode>,
)

requestAnimationFrame(initReveal)

// Offline-capable shell (production builds only)
if ('serviceWorker' in navigator && import.meta.env.PROD) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
