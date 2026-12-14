import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '../ui/toast'
import { ErrorBoundary } from './ErrorBoundary'
import { Gate } from './Gate'
import { Layout } from './Layout'
import { Home } from '../screens/Home'
import { Shipments } from '../screens/Shipments'
import { ShipmentDetail } from '../screens/ShipmentDetail'
import { ShipmentForm } from '../screens/ShipmentForm'
import { Clients } from '../screens/Clients'
import { ClientDetail } from '../screens/ClientDetail'
import { ClientForm } from '../screens/ClientForm'
import { OrderForm } from '../screens/OrderForm'
import { OrderDetail } from '../screens/OrderDetail'
import { PaymentForm } from '../screens/PaymentForm'
import { WhoOwes } from '../screens/WhoOwes'
import { Stats } from '../screens/Stats'
import { SettingsScreen } from '../screens/Settings'

export default function App() {
  return (
    <ErrorBoundary>
    <ToastProvider>
      <HashRouter>
        <Gate>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="shipments" element={<Shipments />} />
              <Route path="clients" element={<Clients />} />
              <Route path="stats" element={<Stats />} />
              <Route path="settings" element={<SettingsScreen />} />
              <Route path="owed" element={<WhoOwes />} />
              <Route path="shipments/new" element={<ShipmentForm />} />
              <Route path="shipments/:id" element={<ShipmentDetail />} />
              <Route path="shipments/:id/edit" element={<ShipmentForm />} />
              <Route path="clients/new" element={<ClientForm />} />
              <Route path="clients/:id" element={<ClientDetail />} />
              <Route path="clients/:id/edit" element={<ClientForm />} />
              <Route path="orders/new" element={<OrderForm />} />
              <Route path="orders/:id" element={<OrderDetail />} />
              <Route path="orders/:id/edit" element={<OrderForm />} />
              <Route path="payments/new" element={<PaymentForm />} />
              <Route path="payments/:id/edit" element={<PaymentForm />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Gate>
      </HashRouter>
    </ToastProvider>
    </ErrorBoundary>
  )
}
