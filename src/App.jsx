import { Routes, Route } from 'react-router-dom'
import Layout from './components/layout/Layout'
import Dashboard from './pages/Dashboard'
import SupplyGuard from './pages/SupplyGuard'
import RevenueRecover from './pages/RevenueRecover'
import FieldForce from './pages/FieldForce'
import AIInsights from './pages/AIInsights'
import Settings from './pages/Settings'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/supplyguard" element={<SupplyGuard />} />
        <Route path="/revenue" element={<RevenueRecover />} />
        <Route path="/fieldforce" element={<FieldForce />} />
        <Route path="/insights" element={<AIInsights />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
    </Routes>
  )
}
