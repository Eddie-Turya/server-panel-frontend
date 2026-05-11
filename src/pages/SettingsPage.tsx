import { useQuery, useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  Key, Eye, EyeOff, Server, AlertTriangle, FolderOpen,
  Cpu, MemoryStick, Globe, Monitor, Layers, Shield,
} from 'lucide-react'
import { api } from '../lib/api'

type Tab = 'general' | 'security' | 'server' | 'danger'

const TABS: { id: Tab; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'security', label: 'Security' },
  { id: 'server', label: 'Server' },
  { id: 'danger', label: 'Danger' },
]

const ALLOWED_PATHS = [
  '/home',
  '/var/www',
  '/etc/nginx',
  '/var/log',
  '/root',
  '/tmp',
]

interface SystemInfo {
  os?: {
    hostname?: string
    distro?: string
    release?: string
    kernel?: string
    arch?: string
    uptime?: number
  }
  cpu?: {
    brand?: string
    cores?: number
    physicalCores?: number
    speed?: number
  }
  memory?: {
    total?: number
    used?: number
    usagePercent?: number
  }
}

function formatBytes(bytes: number) {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
}

function formatUptime(seconds: number) {
  if (!seconds) return '—'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function SectionHeader({
  icon: Icon,
  iconColor,
  iconBg,
  title,
  subtitle,
}: {
  icon: React.ElementType
  iconColor: string
  iconBg: string
  title: string
  subtitle: string
}) {
  return (
    <div className="flex items-center gap-2.5 px-5 py-4 border-b border-[#1e1e1e]">
      <div className={`w-7 h-7 rounded-md flex items-center justify-center ${iconBg}`}>
        <Icon size={13} className={iconColor} />
      </div>
      <div>
        <h2 className="text-[13px] font-semibold text-white">{title}</h2>
        <p className="text-[11px] text-[#444]">{subtitle}</p>
      </div>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value?: string | number }) {
  return (
    <div className="flex justify-between text-[12px]">
      <span className="text-[#555]">{label}</span>
      <span className="text-[#ccc] font-mono text-[11px]">{value ?? '—'}</span>
    </div>
  )
}

// ── General Tab ────────────────────────────────────────────────────────────────

function GeneralTab() {
  const [passForm, setPassForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [showPass, setShowPass] = useState(false)

  const { data: info } = useQuery<SystemInfo>({
    queryKey: ['system-info'],
    queryFn: () => api.get('/system/info'),
    staleTime: 60_000,
  })

  const changePwMut = useMutation({
    mutationFn: () => {
      if (!passForm.currentPassword || !passForm.newPassword) {
        throw new Error('Please fill in all fields')
      }
      if (passForm.newPassword !== passForm.confirmPassword) {
        throw new Error('New passwords do not match')
      }
      if (passForm.newPassword.length < 8) {
        throw new Error('New password must be at least 8 characters')
      }
      return api.post('/auth/change-password', {
        currentPassword: passForm.currentPassword,
        newPassword: passForm.newPassword,
      })
    },
    onSuccess: () => {
      toast.success('Password changed successfully')
      setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  return (
    <div className="space-y-5">
      {/* Change Password */}
      <div className="panel-card">
        <SectionHeader
          icon={Key}
          iconColor="text-indigo-400"
          iconBg="bg-indigo-500/10"
          title="Change Password"
          subtitle="Update your admin panel login password"
        />
        <div className="p-5 space-y-4">
          {[
            { key: 'currentPassword', label: 'Current password' },
            { key: 'newPassword', label: 'New password', toggleable: true },
            { key: 'confirmPassword', label: 'Confirm new password' },
          ].map(({ key, label, toggleable }) => (
            <div key={key}>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">{label}</label>
              <div className="relative">
                <input
                  type={showPass && toggleable ? 'text' : 'password'}
                  className="input-base pr-10"
                  placeholder="••••••••"
                  value={passForm[key as keyof typeof passForm]}
                  onChange={e => setPassForm(f => ({ ...f, [key]: e.target.value }))}
                />
                {toggleable && (
                  <button
                    type="button"
                    onClick={() => setShowPass(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555] hover:text-[#999]"
                  >
                    {showPass ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                )}
              </div>
            </div>
          ))}
          <div className="flex justify-end">
            <button
              onClick={() => changePwMut.mutate()}
              disabled={changePwMut.isPending}
              className="btn btn-primary"
            >
              {changePwMut.isPending ? 'Changing...' : 'Change Password'}
            </button>
          </div>
        </div>
      </div>

      {/* Panel Info */}
      <div className="panel-card">
        <SectionHeader
          icon={Server}
          iconColor="text-sky-400"
          iconBg="bg-sky-500/10"
          title="Panel Info"
          subtitle="Server management panel details"
        />
        <div className="p-5 space-y-2.5">
          <InfoRow label="Version" value="1.0.0" />
          <InfoRow label="Uptime" value={info?.os?.uptime ? formatUptime(info.os.uptime) : '—'} />
          <InfoRow label="Hostname" value={info?.os?.hostname} />
          <InfoRow label="API Port" value="4500 (proxied via nginx)" />
        </div>
      </div>
    </div>
  )
}

// ── Security Tab ───────────────────────────────────────────────────────────────

function SecurityTab() {
  return (
    <div className="space-y-5">
      {/* Allowed Paths */}
      <div className="panel-card">
        <SectionHeader
          icon={FolderOpen}
          iconColor="text-amber-400"
          iconBg="bg-amber-500/10"
          title="Allowed File Manager Paths"
          subtitle="Directories accessible via the file manager (ALLOWED_BASES)"
        />
        <div className="p-5">
          <div className="flex flex-wrap gap-2">
            {ALLOWED_PATHS.map(path => (
              <span
                key={path}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg text-[12px] font-mono text-[#999]"
              >
                <FolderOpen size={11} className="text-[#444]" />
                {path}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-[#444] mt-3">
            These paths are configured server-side and cannot be changed from this panel.
          </p>
        </div>
      </div>

      {/* Security recommendations */}
      <div className="panel-card">
        <SectionHeader
          icon={Shield}
          iconColor="text-emerald-400"
          iconBg="bg-emerald-500/10"
          title="Security Recommendations"
          subtitle="Best practices for securing your panel"
        />
        <div className="p-5 space-y-3">
          {[
            {
              label: 'HTTPS (SSL)',
              desc: 'Always access via https:// — never over plain HTTP',
              ok: true,
            },
            {
              label: 'JWT Authentication',
              desc: 'Token-based auth with 7-day expiry, stored in localStorage',
              ok: true,
            },
            {
              label: 'Rate Limiting',
              desc: 'Login endpoint limited to 20 attempts per 15 minutes',
              ok: true,
            },
            {
              label: 'Path Restrictions',
              desc: 'File manager restricted to ALLOWED_BASES only',
              ok: true,
            },
            {
              label: 'Firewall',
              desc: 'Ensure backend port is NOT exposed publicly — proxy via nginx only',
              ok: false,
            },
          ].map(({ label, desc, ok }) => (
            <div key={label} className="flex items-start gap-3">
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                  ok ? 'bg-emerald-500/15' : 'bg-amber-500/15'
                }`}
              >
                <div className={`w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              </div>
              <div>
                <div className="text-[12px] font-medium text-[#ccc]">{label}</div>
                <div className="text-[11px] text-[#555] mt-0.5">{desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Server Tab ─────────────────────────────────────────────────────────────────

function ServerTab() {
  const { data: info, isLoading } = useQuery<SystemInfo>({
    queryKey: ['system-info'],
    queryFn: () => api.get('/system/info'),
    staleTime: 60_000,
  })

  const rows = [
    { icon: Globe, label: 'Hostname', value: info?.os?.hostname },
    { icon: Monitor, label: 'OS', value: info?.os?.distro ? `${info.os.distro} ${info.os.release ?? ''}`.trim() : undefined },
    { icon: Layers, label: 'Kernel', value: info?.os?.kernel },
    { icon: Server, label: 'Architecture', value: info?.os?.arch },
    { icon: Cpu, label: 'CPU', value: info?.cpu?.brand },
    {
      icon: Cpu,
      label: 'CPU Cores',
      value: info?.cpu?.cores != null
        ? `${info.cpu.physicalCores ?? '?'} physical / ${info.cpu.cores} logical`
        : undefined,
    },
    {
      icon: Cpu,
      label: 'CPU Speed',
      value: info?.cpu?.speed != null ? `${info.cpu.speed} GHz` : undefined,
    },
    {
      icon: MemoryStick,
      label: 'RAM Total',
      value: info?.memory?.total != null ? formatBytes(info.memory.total) : undefined,
    },
    {
      icon: MemoryStick,
      label: 'RAM Used',
      value: info?.memory?.used != null
        ? `${formatBytes(info.memory.used)} (${info.memory.usagePercent ?? 0}%)`
        : undefined,
    },
    {
      icon: Server,
      label: 'Uptime',
      value: info?.os?.uptime != null ? formatUptime(info.os.uptime) : undefined,
    },
  ]

  return (
    <div className="panel-card">
      <SectionHeader
        icon={Server}
        iconColor="text-sky-400"
        iconBg="bg-sky-500/10"
        title="Server Information"
        subtitle="Hardware and OS details fetched live from the server"
      />
      <div className="p-5">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="flex justify-between">
                <div className="skeleton h-3 w-24" />
                <div className="skeleton h-3 w-32" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
            {rows.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-md bg-[#1a1a1a] flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Icon size={12} className="text-[#555]" />
                </div>
                <div>
                  <div className="text-[11px] text-[#555]">{label}</div>
                  <div className="text-[12px] text-[#ccc] font-mono mt-0.5">{value ?? '—'}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Danger Tab ─────────────────────────────────────────────────────────────────

function DangerTab() {
  const rebootMut = useMutation({
    mutationFn: () => api.post('/system/reboot'),
    onSuccess: () => {
      toast.success('Reboot command sent. Server will restart shortly.')
    },
    onError: (err: Error) => toast.error(`Reboot failed: ${err.message}`),
  })

  function handleReboot() {
    const input = window.prompt(
      'This will immediately reboot the server.\nType "reboot" to confirm:'
    )
    if (input === null) return
    if (input !== 'reboot') {
      toast.error('Reboot cancelled — type exactly "reboot" to confirm')
      return
    }
    rebootMut.mutate()
  }

  return (
    <div className="space-y-5">
      {/* Warning banner */}
      <div className="panel-card border-red-500/20 bg-red-500/5 p-4 flex items-start gap-3">
        <div className="w-7 h-7 rounded-md bg-red-500/15 flex items-center justify-center flex-shrink-0 mt-0.5">
          <AlertTriangle size={13} className="text-red-400" />
        </div>
        <div>
          <div className="text-[13px] font-semibold text-red-400">Danger Zone</div>
          <div className="text-[12px] text-[#666] mt-1">
            Actions in this section are irreversible and may cause downtime.
            Proceed only if you know what you are doing.
          </div>
        </div>
      </div>

      {/* Reboot Server */}
      <div className="panel-card">
        <SectionHeader
          icon={AlertTriangle}
          iconColor="text-red-400"
          iconBg="bg-red-500/10"
          title="Reboot Server"
          subtitle="Immediately restart the operating system"
        />
        <div className="p-5 flex items-start justify-between gap-4">
          <div className="text-[12px] text-[#666] leading-relaxed max-w-md">
            This will immediately shut down and restart the server. All running processes will be
            terminated. The panel will be unavailable for 1–2 minutes during reboot. Ensure all
            important tasks are saved before proceeding.
          </div>
          <button
            onClick={handleReboot}
            disabled={rebootMut.isPending}
            className="btn btn-danger flex-shrink-0"
          >
            <AlertTriangle size={13} />
            {rebootMut.isPending ? 'Rebooting...' : 'Reboot Server'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('general')

  return (
    <div className="max-w-3xl space-y-5 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-lg font-semibold text-white">Settings</h1>
        <p className="text-[12px] text-[#555] mt-0.5">Panel configuration and system management</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 p-1 bg-[#111] border border-[#1e1e1e] rounded-lg w-fit">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-1.5 rounded-md text-[12px] font-medium transition-all ${
              activeTab === tab.id
                ? 'bg-[#1e1e1e] text-white'
                : 'text-[#555] hover:text-[#999]'
            } ${tab.id === 'danger' && activeTab !== 'danger' ? 'hover:text-red-400' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div key={activeTab} className="animate-fade-in">
        {activeTab === 'general' && <GeneralTab />}
        {activeTab === 'security' && <SecurityTab />}
        {activeTab === 'server' && <ServerTab />}
        {activeTab === 'danger' && <DangerTab />}
      </div>
    </div>
  )
}
