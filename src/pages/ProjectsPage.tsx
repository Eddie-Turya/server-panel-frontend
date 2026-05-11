import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { toast } from 'sonner'
import {
  Play, Square, RotateCcw, RefreshCw, ExternalLink, Globe,
  Activity, Cpu, MemoryStick, Clock, ChevronDown, ChevronRight,
  CheckCircle2, XCircle, AlertCircle, Lock
} from 'lucide-react'

interface Process {
  id: number
  name: string
  status: string
  pid: number
  uptime: number
  restarts: number
  cpu: number
  memory: number
  mode: string
  instances: number
  cwd: string
}

interface Project {
  name: string
  domains: string[]
  primaryDomain: string
  enabled: boolean
  hasSSL: boolean
  upstreamPorts: number[]
  roots: string[]
  processes: Process[]
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'online') return (
    <span className="flex items-center gap-1.5 text-emerald-400 text-xs">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
      online
    </span>
  )
  if (status === 'stopped') return (
    <span className="flex items-center gap-1.5 text-[#555] text-xs">
      <span className="w-1.5 h-1.5 rounded-full bg-[#555]" />
      stopped
    </span>
  )
  return (
    <span className="flex items-center gap-1.5 text-amber-400 text-xs">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
      {status}
    </span>
  )
}

function formatUptime(ms: number) {
  if (!ms) return '—'
  const secs = Math.floor((Date.now() - ms) / 1000)
  if (secs < 60) return `${secs}s`
  if (secs < 3600) return `${Math.floor(secs / 60)}m`
  if (secs < 86400) return `${Math.floor(secs / 3600)}h`
  return `${Math.floor(secs / 86400)}d`
}

function formatMem(bytes: number) {
  if (!bytes) return '—'
  return (bytes / 1024 / 1024).toFixed(0) + ' MB'
}

export default function ProjectsPage() {
  const qc = useQueryClient()
  const [expandedLogs, setExpandedLogs] = useState<string | null>(null)
  const [logs, setLogs] = useState<Record<string, { stdout: string; stderr: string }>>({})

  const { data, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects'),
    refetchInterval: 5000,
  })

  const action = useMutation({
    mutationFn: ({ name, act }: { name: string; act: string }) =>
      api.post(`/projects/${encodeURIComponent(name)}/${act}`),
    onSuccess: (_, { act }) => {
      toast.success(`${act} successful`)
      qc.invalidateQueries({ queryKey: ['projects'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const loadLogs = async (name: string) => {
    if (expandedLogs === name) { setExpandedLogs(null); return }
    try {
      const data = await api.get(`/projects/${encodeURIComponent(name)}/logs?lines=80`)
      setLogs(prev => ({ ...prev, [name]: data }))
      setExpandedLogs(name)
    } catch {}
  }

  const projects: Project[] = data?.projects || []
  const allProcesses: Process[] = data?.processes || []

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">Projects</h1>
          <p className="text-sm text-[#555] mt-0.5">All deployed sites and their PM2 processes</p>
        </div>
        <button
          onClick={() => qc.invalidateQueries({ queryKey: ['projects'] })}
          className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#141414] border border-[#1e1e1e] text-[#666] hover:text-white text-xs transition-colors"
        >
          <RefreshCw size={12} />
          Refresh
        </button>
      </div>

      {isLoading ? (
        <div className="text-[#555] text-sm">Loading...</div>
      ) : (
        <div className="space-y-3">
          {projects.map(project => (
            <div key={project.name} className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-xl overflow-hidden">
              {/* Header */}
              <div className="px-5 py-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${project.enabled ? 'bg-indigo-500/10' : 'bg-[#1a1a1a]'}`}>
                    <Globe size={15} className={project.enabled ? 'text-indigo-400' : 'text-[#444]'} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-white">{project.name}</span>
                      {project.hasSSL && <Lock size={11} className="text-emerald-500" />}
                      {!project.enabled && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1e1e1e] text-[#555]">disabled</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                      {project.domains.slice(0, 4).map(d => (
                        <a
                          key={d}
                          href={`https://${d}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-indigo-400/80 hover:text-indigo-400 flex items-center gap-1"
                        >
                          {d} <ExternalLink size={9} />
                        </a>
                      ))}
                      {project.upstreamPorts.length > 0 && (
                        <span className="text-xs text-[#444]">
                          → :{project.upstreamPorts.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Process controls */}
                {project.processes.length > 0 && (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {project.processes.map(proc => (
                      <div key={proc.id} className="flex items-center gap-2">
                        <StatusBadge status={proc.status} />
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => action.mutate({ name: proc.name, act: 'start' })}
                            disabled={proc.status === 'online'}
                            title="Start"
                            className="p-1.5 rounded-md hover:bg-emerald-500/10 text-[#444] hover:text-emerald-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          >
                            <Play size={13} />
                          </button>
                          <button
                            onClick={() => action.mutate({ name: proc.name, act: 'stop' })}
                            disabled={proc.status !== 'online'}
                            title="Stop"
                            className="p-1.5 rounded-md hover:bg-red-500/10 text-[#444] hover:text-red-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          >
                            <Square size={13} />
                          </button>
                          <button
                            onClick={() => action.mutate({ name: proc.name, act: 'restart' })}
                            title="Restart"
                            className="p-1.5 rounded-md hover:bg-amber-500/10 text-[#444] hover:text-amber-400 transition-colors"
                          >
                            <RotateCcw size={13} />
                          </button>
                          <button
                            onClick={() => action.mutate({ name: proc.name, act: 'reload' })}
                            title="Reload with env"
                            className="p-1.5 rounded-md hover:bg-indigo-500/10 text-[#444] hover:text-indigo-400 transition-colors"
                          >
                            <RefreshCw size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Process stats */}
              {project.processes.length > 0 && (
                <div className="px-5 pb-3 flex flex-wrap gap-4">
                  {project.processes.map(proc => (
                    <div key={proc.id} className="flex items-center gap-4 text-xs text-[#555]">
                      <span className="text-[#3a3a3a]">#{proc.id} {proc.name}</span>
                      <span className="flex items-center gap-1"><Cpu size={10} />{proc.cpu}%</span>
                      <span className="flex items-center gap-1"><MemoryStick size={10} />{formatMem(proc.memory)}</span>
                      <span className="flex items-center gap-1"><Clock size={10} />{formatUptime(proc.uptime)}</span>
                      {proc.restarts > 0 && (
                        <span className="text-amber-500/70">{proc.restarts} restarts</span>
                      )}
                      {proc.mode === 'cluster' && (
                        <span className="text-[#3a3a3a]">{proc.instances}× cluster</span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Log toggle */}
              {project.processes.length > 0 && (
                <div className="border-t border-[#1a1a1a]">
                  <button
                    onClick={() => loadLogs(project.processes[0].name)}
                    className="w-full px-5 py-2 flex items-center gap-2 text-xs text-[#444] hover:text-[#666] transition-colors"
                  >
                    {expandedLogs === project.processes[0].name
                      ? <ChevronDown size={12} />
                      : <ChevronRight size={12} />}
                    Live logs
                  </button>
                  {expandedLogs === project.processes[0].name && logs[project.processes[0].name] && (
                    <div className="px-5 pb-4">
                      {logs[project.processes[0].name].stderr && (
                        <div className="mb-2">
                          <div className="text-[10px] text-red-500/60 mb-1">stderr</div>
                          <pre className="text-[11px] text-red-400/80 bg-[#0a0a0a] rounded-lg p-3 overflow-x-auto max-h-48 whitespace-pre-wrap font-mono">
                            {logs[project.processes[0].name].stderr.slice(-3000)}
                          </pre>
                        </div>
                      )}
                      <div className="text-[10px] text-[#444] mb-1">stdout</div>
                      <pre className="text-[11px] text-[#888] bg-[#0a0a0a] rounded-lg p-3 overflow-x-auto max-h-48 whitespace-pre-wrap font-mono">
                        {logs[project.processes[0].name].stdout.slice(-3000) || '(empty)'}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Unlinked processes */}
          {(() => {
            const linkedIds = new Set(projects.flatMap(p => p.processes.map(p => p.id)))
            const unlinked = allProcesses.filter(p => !linkedIds.has(p.id))
            if (!unlinked.length) return null
            return (
              <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-xl p-5">
                <div className="text-xs text-[#444] mb-3">Processes without nginx config</div>
                <div className="space-y-2">
                  {unlinked.map(proc => (
                    <div key={proc.id} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <StatusBadge status={proc.status} />
                        <span className="text-sm text-[#888]">{proc.name}</span>
                        <span className="text-xs text-[#444]">{formatMem(proc.memory)} · {formatUptime(proc.uptime)}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => action.mutate({ name: proc.name, act: 'restart' })} className="p-1.5 rounded-md hover:bg-amber-500/10 text-[#444] hover:text-amber-400 transition-colors"><RotateCcw size={13} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}
        </div>
      )}
    </div>
  )
}
