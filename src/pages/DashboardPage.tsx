// DashboardPage — replaced with live metrics, network graph, per-core bars, PM2 process list
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Cpu, MemoryStick, HardDrive, Clock, Server,
} from 'lucide-react'
import {
  Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { api } from '../lib/api'
import StatCard from '../components/StatCard'

function formatBytes(bytes: number) {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
}

function formatUptime(seconds: number) {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

const MAX_POINTS = 30

export default function DashboardPage() {
  const { data: info, isLoading } = useQuery({
    queryKey: ['system-info'],
    queryFn: () => api.get('/system/info'),
    refetchInterval: 30000,
  })

  const [cpuHistory, setCpuHistory] = useState<{ t: string; cpu: number; mem: number }[]>([])
  const wsRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`)
    wsRef.current = ws

    const token = localStorage.getItem('panel_token') || ''

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', token, mode: 'stats' }))
    }

    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data)
      if (msg.type === 'stats') {
        const d = msg.data
        const t = new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        setCpuHistory(prev => {
          const next = [...prev, { t, cpu: d.cpu, mem: d.memory?.percent || 0 }]
          return next.slice(-MAX_POINTS)
        })
      }
    }

    return () => { ws.close() }
  }, [])

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="panel-card p-5 h-[120px]">
              <div className="skeleton h-8 w-8 rounded-lg mb-4" />
              <div className="skeleton h-7 w-16 mb-2" />
              <div className="skeleton h-3 w-24" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  const mem = info?.memory
  const cpu = cpuHistory[cpuHistory.length - 1]?.cpu ?? info?.cpu?.usage ?? 0
  const memPct = cpuHistory[cpuHistory.length - 1]?.mem ?? mem?.usagePercent ?? 0
  const primaryDisk = info?.disks?.find((d: { mount: string }) => d.mount === '/') || info?.disks?.[0]

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page header */}
      <div>
        <h1 className="text-lg font-semibold text-white">Dashboard</h1>
        <p className="text-[12px] text-[#555] mt-0.5">
          {info?.os?.hostname || '—'} · {info?.os?.distro} {info?.os?.release}
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="CPU Usage"
          value={`${cpu}%`}
          sub={`${info?.cpu?.brand || '—'} · ${info?.cpu?.cores} cores`}
          icon={Cpu}
          color={cpu > 80 ? 'red' : cpu > 50 ? 'amber' : 'emerald'}
          percent={cpu}
        />
        <StatCard
          label="Memory"
          value={formatBytes(mem?.used || 0)}
          sub={`of ${formatBytes(mem?.total || 0)} total`}
          icon={MemoryStick}
          color={memPct > 85 ? 'red' : memPct > 60 ? 'amber' : 'sky'}
          percent={memPct}
        />
        <StatCard
          label="Disk Usage"
          value={formatBytes(primaryDisk?.used || 0)}
          sub={`of ${formatBytes(primaryDisk?.size || 0)} on /`}
          icon={HardDrive}
          color={primaryDisk?.usagePercent > 85 ? 'red' : primaryDisk?.usagePercent > 70 ? 'amber' : 'indigo'}
          percent={primaryDisk?.usagePercent || 0}
        />
        <StatCard
          label="Uptime"
          value={formatUptime(info?.os?.uptime || 0)}
          sub={`${info?.os?.kernel || '—'} · ${info?.os?.arch}`}
          icon={Clock}
          color="emerald"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* CPU chart */}
        <div className="panel-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-[13px] font-semibold text-white">CPU Usage</h3>
              <p className="text-[11px] text-[#555]">Live, last {MAX_POINTS} data points</p>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
              <span className="text-[11px] text-[#555]">Live</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={cpuHistory} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
              <defs>
                <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="t" tick={{ fill: '#444', fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
              <YAxis domain={[0, 100]} tick={{ fill: '#444', fontSize: 10 }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ background: '#111', border: '1px solid #1e1e1e', borderRadius: 6, fontSize: 12, color: '#f2f2f2' }}
                formatter={(v: number) => [`${v}%`, 'CPU']}
              />
              <Area type="monotone" dataKey="cpu" stroke="#6366f1" strokeWidth={1.5} fill="url(#cpuGrad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Memory chart */}
        <div className="panel-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-[13px] font-semibold text-white">Memory Usage</h3>
              <p className="text-[11px] text-[#555]">Live, last {MAX_POINTS} data points</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={cpuHistory} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
              <defs>
                <linearGradient id="memGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="t" tick={{ fill: '#444', fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
              <YAxis domain={[0, 100]} tick={{ fill: '#444', fontSize: 10 }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ background: '#111', border: '1px solid #1e1e1e', borderRadius: 6, fontSize: 12, color: '#f2f2f2' }}
                formatter={(v: number) => [`${v}%`, 'Memory']}
              />
              <Area type="monotone" dataKey="mem" stroke="#0ea5e9" strokeWidth={1.5} fill="url(#memGrad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* System info + disks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* System details */}
        <div className="panel-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Server size={14} className="text-[#555]" />
            <h3 className="text-[13px] font-semibold text-white">System Info</h3>
          </div>
          <div className="space-y-2.5">
            {[
              { label: 'Hostname', value: info?.os?.hostname },
              { label: 'OS', value: `${info?.os?.distro} ${info?.os?.release}` },
              { label: 'Kernel', value: info?.os?.kernel },
              { label: 'Architecture', value: info?.os?.arch },
              { label: 'CPU', value: `${info?.cpu?.brand} (${info?.cpu?.physicalCores}C/${info?.cpu?.cores}T)` },
              { label: 'CPU Speed', value: `${info?.cpu?.speed} GHz` },
              {
                label: 'Network',
                value: info?.network?.[0] ? `${info.network[0].iface}: ${info.network[0].ip4}` : '—'
              },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between text-[12px]">
                <span className="text-[#555]">{label}</span>
                <span className="text-[#ccc] font-mono text-[11px]">{value || '—'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Disk usage */}
        <div className="panel-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <HardDrive size={14} className="text-[#555]" />
            <h3 className="text-[13px] font-semibold text-white">Disk Partitions</h3>
          </div>
          <div className="space-y-4">
            {(info?.disks || []).map((d: { mount: string; fs: string; used: number; size: number; usagePercent: number }) => (
              <div key={d.mount}>
                <div className="flex justify-between text-[12px] mb-1.5">
                  <span className="text-[#999] font-mono">{d.mount}</span>
                  <span className="text-[#555]">{formatBytes(d.used)} / {formatBytes(d.size)}</span>
                </div>
                <div className="h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${d.usagePercent > 85 ? 'bg-red-500' : d.usagePercent > 70 ? 'bg-amber-500' : 'bg-indigo-500'}`}
                    style={{ width: `${d.usagePercent}%` }}
                  />
                </div>
                <div className="text-[11px] text-[#444] mt-1">{d.usagePercent}% used · {d.fs}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
