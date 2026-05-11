import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  Cpu, Play, Square, RotateCcw, Trash2, Plus,
  RefreshCw, Activity, Eye, Save
} from 'lucide-react'
import { api } from '../lib/api'
import Modal from '../components/Modal'

function formatUptime(ms: number) {
  if (!ms) return '—'
  const s = Math.floor((Date.now() - ms) / 1000)
  if (s < 60) return `${s}s`
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`
  if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`
  return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`
}

function formatBytes(b: number) {
  if (!b) return '0 B'
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1048576).toFixed(1)} MB`
}

const STATUS_COLORS: Record<string, string> = {
  online: 'text-emerald-400 bg-emerald-500/10',
  stopped: 'text-[#555] bg-[#1a1a1a]',
  errored: 'text-red-400 bg-red-500/10',
  stopping: 'text-amber-400 bg-amber-500/10',
  launching: 'text-sky-400 bg-sky-500/10',
}

export default function ProcessesPage() {
  const qc = useQueryClient()
  const [viewLogs, setViewLogs] = useState<number | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [newProc, setNewProc] = useState({ name: '', script: '', cwd: '', instances: '1' })

  const { data: processes, isLoading, refetch } = useQuery({
    queryKey: ['processes'],
    queryFn: () => api.get('/processes'),
    refetchInterval: 5000,
  })

  const { data: logs } = useQuery({
    queryKey: ['process-logs', viewLogs],
    queryFn: () => api.get(`/processes/${viewLogs}/logs?lines=200`),
    enabled: viewLogs !== null,
    refetchInterval: 3000,
  })

  const mutation = (action: string) => (id: number) =>
    api.post(`/processes/${id}/${action}`).then(() => {
      toast.success(`Process ${action}ed`)
      qc.invalidateQueries({ queryKey: ['processes'] })
    })

  const startMut = useMutation({ mutationFn: mutation('start') })
  const stopMut = useMutation({ mutationFn: mutation('stop') })
  const restartMut = useMutation({ mutationFn: mutation('restart') })

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/processes/${id}`),
    onSuccess: () => { toast.success('Process deleted'); qc.invalidateQueries({ queryKey: ['processes'] }) },
  })

  const createMut = useMutation({
    mutationFn: () => api.post('/processes', { ...newProc, instances: parseInt(newProc.instances) }),
    onSuccess: () => {
      toast.success(`Process '${newProc.name}' started`)
      setShowCreate(false)
      setNewProc({ name: '', script: '', cwd: '', instances: '1' })
      qc.invalidateQueries({ queryKey: ['processes'] })
    },
  })

  const saveMut = useMutation({
    mutationFn: () => api.post('/processes/action/save'),
    onSuccess: () => toast.success('PM2 list saved'),
  })

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">Processes</h1>
          <p className="text-[12px] text-[#555] mt-0.5">PM2 process manager</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => saveMut.mutate()} disabled={saveMut.isPending} className="btn btn-ghost btn-sm">
            <Save size={13} /> Save List
          </button>
          <button onClick={() => setShowCreate(true)} className="btn btn-primary btn-sm">
            <Plus size={13} /> New Process
          </button>
          <button onClick={() => refetch()} className="btn btn-ghost btn-icon btn-sm">
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Process table */}
      <div className="panel-card overflow-hidden">
        <div className="grid grid-cols-[50px_1fr_90px_70px_80px_80px_60px_120px] gap-3 px-5 py-2.5 border-b border-[#1e1e1e] text-[11px] font-medium text-[#444] uppercase tracking-wide">
          <span>ID</span>
          <span>Name</span>
          <span>Status</span>
          <span className="text-right">CPU</span>
          <span className="text-right">Memory</span>
          <span className="text-right">Uptime</span>
          <span className="text-right">↺</span>
          <span className="text-right">Actions</span>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-[#444]">Loading processes...</div>
        ) : !processes?.length ? (
          <div className="p-8 text-center text-[#444] text-[13px]">No PM2 processes found</div>
        ) : (
          <div className="divide-y divide-[#0f0f0f]">
            {processes.map((p: {
              id: number; name: string; status: string; cpu: number;
              memory: number; uptime: number; restarts: number; mode: string
            }) => (
              <div key={p.id} className="grid grid-cols-[50px_1fr_90px_70px_80px_80px_60px_120px] gap-3 px-5 py-3 hover:bg-[#0f0f0f] transition-colors items-center">
                <span className="text-[12px] text-[#444] font-mono">{p.id}</span>
                <div>
                  <div className="text-[13px] font-medium text-[#ddd]">{p.name}</div>
                  <div className="text-[10px] text-[#444] mt-0.5">{p.mode} mode</div>
                </div>
                <div>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[p.status] || 'text-[#555]'}`}>
                    {p.status}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[12px] text-[#999]">{p.cpu}%</span>
                </div>
                <div className="text-right">
                  <span className="text-[12px] text-[#999]">{formatBytes(p.memory)}</span>
                </div>
                <div className="text-right">
                  <span className="text-[12px] text-[#999]">{formatUptime(p.uptime)}</span>
                </div>
                <div className="text-right">
                  <span className="text-[12px] text-[#666]">{p.restarts}</span>
                </div>
                <div className="flex items-center justify-end gap-1">
                  {p.status !== 'online' && (
                    <button onClick={() => startMut.mutate(p.id)} className="btn btn-ghost btn-icon btn-sm" title="Start">
                      <Play size={11} className="text-emerald-400" />
                    </button>
                  )}
                  {p.status === 'online' && (
                    <button onClick={() => stopMut.mutate(p.id)} className="btn btn-ghost btn-icon btn-sm" title="Stop">
                      <Square size={11} className="text-amber-400" />
                    </button>
                  )}
                  <button onClick={() => restartMut.mutate(p.id)} className="btn btn-ghost btn-icon btn-sm" title="Restart">
                    <RotateCcw size={11} className="text-sky-400" />
                  </button>
                  <button onClick={() => setViewLogs(p.id)} className="btn btn-ghost btn-icon btn-sm" title="Logs">
                    <Eye size={11} className="text-[#555]" />
                  </button>
                  <button
                    onClick={() => { if (confirm(`Delete process "${p.name}"?`)) deleteMut.mutate(p.id) }}
                    className="btn btn-ghost btn-icon btn-sm" title="Delete"
                  >
                    <Trash2 size={11} className="text-red-400" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Logs modal */}
      {viewLogs !== null && (
        <Modal
          title={`Logs — ${processes?.find((p: { id: number }) => p.id === viewLogs)?.name || viewLogs}`}
          onClose={() => setViewLogs(null)}
          width="max-w-4xl"
        >
          <div className="space-y-3">
            {logs?.stdout && (
              <div>
                <div className="text-[11px] text-emerald-400 mb-1.5 font-medium">stdout</div>
                <pre className="bg-[#080808] rounded-md p-3 text-[11px] font-mono text-[#aaa] h-48 overflow-auto whitespace-pre-wrap">
                  {logs.stdout || '(empty)'}
                </pre>
              </div>
            )}
            {logs?.stderr && (
              <div>
                <div className="text-[11px] text-red-400 mb-1.5 font-medium">stderr</div>
                <pre className="bg-[#080808] rounded-md p-3 text-[11px] font-mono text-[#f87171] h-32 overflow-auto whitespace-pre-wrap">
                  {logs.stderr || '(empty)'}
                </pre>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Create modal */}
      {showCreate && (
        <Modal title="Start New Process" onClose={() => setShowCreate(false)}>
          <div className="space-y-4">
            {[
              { key: 'name', label: 'Process name', placeholder: 'my-api' },
              { key: 'script', label: 'Script / entry file', placeholder: '/home/user/app/src/index.js' },
              { key: 'cwd', label: 'Working directory (optional)', placeholder: '/home/user/app' },
              { key: 'instances', label: 'Instances', placeholder: '1' },
            ].map(({ key, label, placeholder }) => (
              <div key={key}>
                <label className="block text-[12px] font-medium text-[#666] mb-1.5">{label}</label>
                <input
                  className="input-base"
                  placeholder={placeholder}
                  value={newProc[key as keyof typeof newProc]}
                  onChange={e => setNewProc(p => ({ ...p, [key]: e.target.value }))}
                />
              </div>
            ))}
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowCreate(false)} className="btn btn-ghost">Cancel</button>
              <button onClick={() => createMut.mutate()} disabled={!newProc.name || !newProc.script || createMut.isPending} className="btn btn-primary">
                {createMut.isPending ? 'Starting...' : 'Start Process'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
