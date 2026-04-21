import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import axios from 'axios'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider, useTheme } from './context/ThemeContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { DashboardLayout } from './components/DashboardLayout'
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'
import { Register } from './pages/Register'
import { ConfirmEmail } from './pages/ConfirmEmail'
import { SettingsPage } from './pages/Settings'
import { RecruitmentPage } from './pages/Recruitment'
import { EmployeesPage } from './pages/Employees'
import { DocumentsPage } from './pages/Documents'
import { EvaluationPage } from './pages/Evaluation'
import { ApprovalPage } from './pages/Approval'
import { OnboardingPage } from './pages/Onboarding'
import { TurnoverPage } from './pages/Turnover'
import { NotificationPage } from './pages/Notification'
import { ChatbotPage } from './pages/Chatbot'
import './pages/Modules.css'

interface KPI {
  totalCandidates: number
  hired: number
  rejected: number
  conversionRate: number
  avgScore: number
  totalEmployees: number
  totalDocuments: number
}

function DashboardHome() {
  const [kpis, setKpis] = useState<KPI | null>(null)
  const [loading, setLoading] = useState(true)
  const { t } = useTheme()

  useEffect(() => {
    const fetchKpis = async () => {
      try {
        const token = localStorage.getItem('skora_token')
        const response = await axios.get('/api/v1/kpis', {
          headers: { Authorization: `Bearer ${token}` }
        })
        setKpis(response.data)
      } catch (error) {
        console.error('Error fetching KPIs:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchKpis()
  }, [])

  if (loading) {
    return <div className="placeholder-page"><p>{t('loading')}</p></div>
  }

  return (
    <div className="dashboard-page">
      <h2>{t('dashboard')}</h2>
      <div className="kpi-grid">
        <div className="kpi-card">
          <h3>{t('totalCandidates')}</h3>
          <p className="value">{kpis?.totalCandidates || 0}</p>
        </div>
        <div className="kpi-card highlight">
          <h3>{t('hired')}</h3>
          <p className="value">{kpis?.hired || 0}</p>
        </div>
        <div className="kpi-card">
          <h3>{t('rejected')}</h3>
          <p className="value">{kpis?.rejected || 0}</p>
        </div>
        <div className="kpi-card">
          <h3>{t('conversionRate')}</h3>
          <p className="value">{kpis?.conversionRate || 0}%</p>
        </div>
        <div className="kpi-card">
          <h3>{t('avgScore')}</h3>
          <p className="value">{kpis?.avgScore || 0}/5</p>
        </div>
        <div className="kpi-card">
          <h3>{t('employees')}</h3>
          <p className="value">{kpis?.totalEmployees || 0}</p>
        </div>
        <div className="kpi-card">
          <h3>{t('documents')}</h3>
          <p className="value">{kpis?.totalDocuments || 0}</p>
        </div>
      </div>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            {/* Landing */}
            <Route path="/welcome" element={<Landing />} />

            {/* HR Auth */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/confirm-email" element={<ConfirmEmail />} />

            {/* HR Dashboard */}
            <Route element={<ProtectedRoute allowedRoles={['HR']} />}>
              <Route element={<DashboardLayout />}>
                <Route path="/" element={<DashboardHome />} />
                <Route path="/recruitment" element={<RecruitmentPage />} />
                <Route path="/employees" element={<EmployeesPage />} />
                <Route path="/evaluations" element={<EvaluationPage />} />
                <Route path="/approvals" element={<ApprovalPage />} />
                <Route path="/onboarding" element={<OnboardingPage />} />
                <Route path="/turnover" element={<TurnoverPage />} />
                <Route path="/notifications" element={<NotificationPage />} />
                <Route path="/documents" element={<DocumentsPage />} />
                <Route path="/chatbot" element={<ChatbotPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/welcome" replace />} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}

export default App
