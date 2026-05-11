import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, FolderOpen, Database, Globe,
  ScrollText, Terminal, Clock, Settings, Server,
  Boxes, KeyRound, HardDriveDownload, ClipboardList,
  Shield, Activity, Webhook, ShieldCheck, Bell, Mail
} from 'lucide-react'

const sections = [
  {
    label: 'Overview',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'Dashboard', exact: true as const },
    ],
  },
  {
    label: 'Applications',
    items: [
      { to: '/projects', icon: Boxes, label: 'Projects' },
      { to: '/processes', icon: Activity, label: 'Processes' },
    ],
  },
  {
    label: 'Web',
    items: [
      { to: '/domains', icon: Globe, label: 'Domains & Nginx' },
      { to: '/ssl', icon: ShieldCheck, label: 'SSL Certificates' },
      { to: '/firewall', icon: Shield, label: 'Firewall' },
      { to: '/webhooks', icon: Webhook, label: 'Deploy Webhooks' },
    ],
  },
  {
    label: 'Data',
    items: [
      { to: '/databases', icon: Database, label: 'Databases' },
      { to: '/secrets', icon: KeyRound, label: 'Secrets & Env' },
      { to: '/backups', icon: HardDriveDownload, label: 'Backups' },
    ],
  },
  {
    label: 'Communication',
    items: [
      { to: '/mail', icon: Mail, label: 'Mail' },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/files', icon: FolderOpen, label: 'File Manager' },
      { to: '/logs', icon: ScrollText, label: 'Log Viewer' },
      { to: '/cron', icon: Clock, label: 'Cron Jobs' },
      { to: '/terminal', icon: Terminal, label: 'Terminal' },
    ],
  },
  {
    label: 'Admin',
    items: [
      { to: '/alerts', icon: Bell, label: 'Alerts' },
      { to: '/audit', icon: ClipboardList, label: 'Audit Log' },
      { to: '/settings', icon: Settings, label: 'Settings' },
    ],
  },
]

export default function Sidebar() {
  const location = useLocation()

  return (
    <aside className="w-[220px] flex-shrink-0 flex flex-col border-r border-[#1e1e1e] bg-[#0a0a0a]">
      {/* Logo */}
      <div className="h-14 flex items-center px-4 border-b border-[#1e1e1e] flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-indigo-500 flex items-center justify-center flex-shrink-0">
            <Server size={14} color="white" />
          </div>
          <div>
            <div className="text-[13px] font-semibold text-white leading-none">Server Panel</div>
            <div className="text-[10px] text-[#444] mt-0.5">{window.location.hostname}</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-2 px-2">
        {sections.map((section, si) => (
          <div key={section.label} className={si > 0 ? 'mt-4' : ''}>
            <div className="px-3 mb-1 text-[10px] font-semibold text-[#333] uppercase tracking-widest">
              {section.label}
            </div>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const { to, icon: Icon, label } = item
                const isActive = ('exact' in item && item.exact)
                  ? location.pathname === to
                  : location.pathname.startsWith(to)

                return (
                  <NavLink
                    key={to}
                    to={to}
                    className={`
                      flex items-center gap-2.5 px-3 py-[7px] rounded-md text-[12.5px] font-medium
                      transition-all duration-100 group
                      ${isActive
                        ? 'bg-indigo-500/10 text-indigo-400'
                        : 'text-[#555] hover:text-[#ccc] hover:bg-[#141414]'
                      }
                    `}
                  >
                    <Icon
                      size={14}
                      className={isActive ? 'text-indigo-400' : 'text-[#444] group-hover:text-[#888]'}
                      strokeWidth={isActive ? 2.2 : 1.8}
                    />
                    <span className="flex-1 truncate">{label}</span>
                    {isActive && <span className="w-1 h-1 rounded-full bg-indigo-400 flex-shrink-0" />}
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-4 py-3 border-t border-[#1e1e1e] flex-shrink-0">
        <div className="text-[10px] text-[#2a2a2a] text-center">v2.0</div>
      </div>
    </aside>
  )
}
