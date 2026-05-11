import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { isAuthenticated } from './lib/api'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import SetupPage from './pages/SetupPage'
import DashboardPage from './pages/DashboardPage'
import FilesPage from './pages/FilesPage'
import DatabasesPage from './pages/DatabasesPage'
import DomainsPage from './pages/DomainsPage'
import ProcessesPage from './pages/ProcessesPage'
import LogsPage from './pages/LogsPage'
import TerminalPage from './pages/TerminalPage'
import CronPage from './pages/CronPage'
import SettingsPage from './pages/SettingsPage'
import ProjectsPage from './pages/ProjectsPage'
import SecretsPage from './pages/SecretsPage'
import BackupsPage from './pages/BackupsPage'
import AuditPage from './pages/AuditPage'
import FirewallPage from './pages/FirewallPage'
import WebhooksPage from './pages/WebhooksPage'
import SSLPage from './pages/SSLPage'
import AlertsPage from './pages/AlertsPage'
import MailPage from './pages/MailPage'

function PrivateRoute({ children }: { children: React.ReactNode }) {
  return isAuthenticated() ? <>{children}</> : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/setup" element={<SetupPage />} />
        <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
          <Route index element={<DashboardPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="files" element={<FilesPage />} />
          <Route path="databases" element={<DatabasesPage />} />
          <Route path="domains" element={<DomainsPage />} />
          <Route path="firewall" element={<FirewallPage />} />
          <Route path="processes" element={<ProcessesPage />} />
          <Route path="logs" element={<LogsPage />} />
          <Route path="terminal" element={<TerminalPage />} />
          <Route path="cron" element={<CronPage />} />
          <Route path="secrets" element={<SecretsPage />} />
          <Route path="backups" element={<BackupsPage />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="webhooks" element={<WebhooksPage />} />
          <Route path="ssl" element={<SSLPage />} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="mail" element={<MailPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
