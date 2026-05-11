import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  Play, Square, RotateCcw, Power, RefreshCw, Search, Activity,
} from 'lucide-react'
import { api } from '../lib/api'

interface Service {
  name: string
  load: string
  active: string
  sub: string
  description: string
}

function StatusBadge({ active, sub }: { active: string; sub: string }) {
  const isRunning = sub === 'running'
  const isDead = active === 'failed' || sub === 'dead' || sub === 'failed'
  const isExited = sub === 'exited'

  let cls = 'text-[#555] bg-[#1a1a1a]'
  if (isRunning) cls = 'text-emerald-400 bg-emerald-500/10'
  else if (isDead) cls = 'text-red-400 bg-red-500/10'
  else if (isExited) cls = 'text-amber-400 bg-amber-500/10'

  return (
    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium inline-flex items-center gap-1 ${cls}`}>
      {isRunning && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" />}
      {active}
    </span>
  )
}

function SubBadge({ sub }: { sub: string }) {
  const isRunning = sub === 'running'
  const isDead = sub === 'dead' || sub === 'failed'
  const isExited = sub === 'exited'

  let cls = 'text-[#555]'
  if (isRunning) cls = 'text-emerald-400'
  else if (isDead) cls = 'text-red-400'
  else if (isExited) cls = 'text-amber-400'

  return <span className={`text-[11px] font-mono ${cls}`}>{sub}</span>
}

function SkeletonRow() {
  return (
    <div className="grid grid-cols-[2fr_100px_80px_3fr_160px] gap-4 px-5 py-3.5 border-b border-[#0f0f0f] items-center">
      <div className="skeleton h-3.5 w-40" />
      <div className="skeleton h-5 w-20 rounded-full" />
      <div className="skeleton h-3 w-14" />
      <div className="skeleton h-3 w-52" />
      <div className="flex gap-1 justify-end">
        {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-6 w-6 rounded" />)}
      </div>
    </div>
  )
}

export default function ServicesPage() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')

  const { data: services, isLoading, isError, refetch } = useQuery<Service[]>({
    queryKey: ['services'],
    queryFn: () => api.get('/system/services'),
    refetchInterval: 10000,
  })

  const controlMut = useMutation({
    mutationFn: ({ name, action }: { name: string; action: string }) =>
      api.post(`/system/services/${encodeURIComponent(name)}/action`, { action }),
    onSuccess: (_data, { action, name }) => {
      toast.success(`Service "${name}" ${action}ed`)
      qc.invalidateQueries({ queryKey: ['services'] })
    },
    onError: (err: Error, { action, name }) => {
      toast.error(`Failed to ${action} "${name}": ${err.message}`)
    },
  })

  const filtered = (services ?? []).filter(s => {
    if (!search) return true
    const q = search.toLowerCase()
    return s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
  })

  const totalCount = services?.length ?? 0
  const runningCount = services?.filter(s => s.sub === 'running').length ?? 0
  const stoppedCount = services?.filter(s => s.sub === 'dead' || s.sub === 'exited' || s.sub === 'failed').length ?? 0

  function handleAction(name: string, action: string) {
    if (action === 'stop' || action === 'disable') {
      if (!window.confirm(`Are you sure you want to ${action} "${name}"?`)) return
    }
    controlMut.mutate({ name, action })
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">Services</h1>
          <p className="text-[12px] text-[#555] mt-0.5">systemd service manager</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#444]" />
            <input
              className="input-base pl-8 w-52 text-[12px]"
              style={{ paddingTop: '6px', paddingBottom: '6px' }}
              placeholder="Search services..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button onClick={() => refetch()} className="btn btn-ghost btn-icon btn-sm" title="Refresh">
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-3">
        {[
          {
            label: 'Total Services',
            value: totalCount,
            icon: Activity,
            color: 'text-[#999]',
            iconBg: 'bg-[#1a1a1a]',
          },
          {
            label: 'Running',
            value: runningCount,
            icon: Play,
            color: 'text-emerald-400',
            iconBg: 'bg-emerald-500/10',
          },
          {
            label: 'Stopped / Exited',
            value: stoppedCount,
            icon: Square,
            color: 'text-red-400',
            iconBg: 'bg-red-500/10',
          },
        ].map(({ label, value, icon: Icon, color, iconBg }) => (
          <div key={label} className="panel-card p-4 flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${iconBg}`}>
              <Icon size={14} className={color} />
            </div>
            <div>
              <div className={`text-xl font-bold ${color}`}>
                {isLoading ? <span className="skeleton h-5 w-8 inline-block rounded" /> : value}
              </div>
              <div className="text-[11px] text-[#555] mt-0.5">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="panel-card overflow-hidden">
        {/* Column headers */}
        <div className="grid grid-cols-[2fr_100px_80px_3fr_160px] gap-4 px-5 py-2.5 border-b border-[#1e1e1e] text-[11px] font-medium text-[#444] uppercase tracking-wide">
          <span>Service Name</span>
          <span>Status</span>
          <span>Sub-state</span>
          <span>Description</span>
          <span className="text-right">Actions</span>
        </div>

        {isLoading ? (
          <div>
            {[...Array(3)].map((_, i) => <SkeletonRow key={i} />)}
          </div>
        ) : isError ? (
          <div className="p-10 text-center text-[#555] text-[13px]">
            Failed to load services. Check backend connection.
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-[#444] text-[13px]">
            {search ? `No services matching "${search}"` : 'No services found'}
          </div>
        ) : (
          <div className="divide-y divide-[#0f0f0f]">
            {filtered.map(svc => {
              const isPending = controlMut.isPending && controlMut.variables?.name === svc.name
              const isEnabled = svc.load === 'loaded'

              return (
                <div
                  key={svc.name}
                  className="grid grid-cols-[2fr_100px_80px_3fr_160px] gap-4 px-5 py-3.5 hover:bg-[#0d0d0d] transition-colors items-center"
                >
                  {/* Name */}
                  <div>
                    <div className="text-[12px] font-mono text-[#ddd] truncate">{svc.name}</div>
                    <div className="text-[10px] text-[#444] mt-0.5">{svc.load}</div>
                  </div>

                  {/* Status */}
                  <StatusBadge active={svc.active} sub={svc.sub} />

                  {/* Sub-state */}
                  <SubBadge sub={svc.sub} />

                  {/* Description */}
                  <div className="text-[12px] text-[#666] truncate" title={svc.description}>
                    {svc.description || '—'}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-1">
                    <button
                      onClick={() => handleAction(svc.name, 'start')}
                      disabled={isPending || svc.sub === 'running'}
                      className="btn btn-ghost btn-icon btn-sm"
                      title="Start"
                    >
                      <Play size={11} className="text-emerald-400" />
                    </button>
                    <button
                      onClick={() => handleAction(svc.name, 'stop')}
                      disabled={isPending || svc.sub !== 'running'}
                      className="btn btn-ghost btn-icon btn-sm"
                      title="Stop"
                    >
                      <Square size={11} className="text-amber-400" />
                    </button>
                    <button
                      onClick={() => handleAction(svc.name, 'restart')}
                      disabled={isPending}
                      className="btn btn-ghost btn-icon btn-sm"
                      title="Restart"
                    >
                      <RotateCcw size={11} className="text-sky-400" />
                    </button>
                    <button
                      onClick={() => handleAction(svc.name, isEnabled ? 'disable' : 'enable')}
                      disabled={isPending}
                      className="btn btn-ghost btn-icon btn-sm"
                      title={isEnabled ? 'Disable' : 'Enable'}
                    >
                      <Power size={11} className={isEnabled ? 'text-emerald-400' : 'text-[#555]'} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Footer */}
        {!isLoading && filtered.length > 0 && (
          <div className="px-5 py-2.5 border-t border-[#1e1e1e] text-[11px] text-[#444]">
            {search
              ? `Showing ${filtered.length} of ${totalCount} services`
              : `${totalCount} services total`}
          </div>
        )}
      </div>
    </div>
  )
}
