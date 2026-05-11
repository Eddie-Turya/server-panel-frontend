import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Webhook, Plus, Trash2, Play, Copy, ChevronRight, Check, X, RefreshCw, Terminal } from 'lucide-react'
import { api } from '../lib/api'
import Modal from '../components/Modal'

interface Hook {
  id: string
  name: string
  project: string
  branch: string
  commands: string[]
  description: string
  createdAt: string
  lastRun: string | null
  lastStatus: 'success' | 'failed' | 'running' | null
}

function StatusBadge({ status }: { status: Hook['lastStatus'] }) {
  if (!status) return <span className="text-[10px] text-[#444]">never run</span>
  const map = {
    success: 'text-emerald-400 bg-emerald-500/10',
    failed: 'text-red-400 bg-red-500/10',
    running: 'text-amber-400 bg-amber-500/10 animate-pulse',
  }
  return <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${map[status]}`}>{status}</span>
}

export default function WebhooksPage() {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<Hook | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [showLog, setShowLog] = useState<Hook | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', project: '', branch: 'main', description: '', commands: 'git pull\nnpm install\npm2 restart app' })

  const { data: hooks = [], isLoading, refetch } = useQuery<Hook[]>({
    queryKey: ['webhooks'],
    queryFn: () => api.get('/webhooks'),
    refetchInterval: 10000,
  })

  const { data: logData, isLoading: logLoading } = useQuery({
    queryKey: ['webhook-log', showLog?.id],
    queryFn: () => api.get(`/webhooks/${showLog!.id}/log`),
    enabled: !!showLog,
    refetchInterval: showLog?.lastStatus === 'running' ? 2000 : false,
  })

  const createMut = useMutation({
    mutationFn: (data: object) => api.post('/webhooks', data),
    onSuccess: (hook) => {
      toast.success('Webhook created')
      qc.invalidateQueries({ queryKey: ['webhooks'] })
      setShowCreate(false)
      setSelected(hook)
    },
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/webhooks/${id}`),
    onSuccess: () => {
      toast.success('Webhook deleted')
      qc.invalidateQueries({ queryKey: ['webhooks'] })
      setSelected(null)
    },
  })

  const triggerMut = useMutation({
    mutationFn: (id: string) => api.post(`/webhooks/${id}/trigger`, {}),
    onSuccess: () => {
      toast.success('Deploy triggered')
      qc.invalidateQueries({ queryKey: ['webhooks'] })
    },
  })

  function copy(text: string, key: string) {
    navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 2000)
  }

  const webhookUrl = (id: string) => `${window.location.origin}/api/webhooks/incoming/${id}`

  return (
    <div className="flex gap-4 h-[calc(100vh-120px)] animate-fade-in">
      {/* Left: list */}
      <div className="w-64 flex-shrink-0 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h1 className="text-[13px] font-semibold text-white">Deploy Webhooks</h1>
          <div className="flex gap-1">
            <button onClick={() => refetch()} className="btn btn-ghost btn-icon btn-sm"><RefreshCw size={13} /></button>
            <button onClick={() => setShowCreate(true)} className="btn btn-primary btn-sm"><Plus size={13} /> New</button>
          </div>
        </div>

        <div className="panel-card flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="p-4 space-y-2">{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-12 w-full rounded" />)}</div>
          ) : !hooks.length ? (
            <div className="p-6 text-center">
              <Webhook size={28} className="text-[#1e1e1e] mx-auto mb-2" />
              <p className="text-[12px] text-[#444]">No webhooks yet</p>
              <p className="text-[11px] text-[#333] mt-1">Create one to auto-deploy on git push</p>
            </div>
          ) : (
            <div className="p-1.5 space-y-0.5">
              {hooks.map(h => (
                <button key={h.id} onClick={() => setSelected(h)}
                  className={`w-full text-left px-3 py-2.5 rounded-md transition-all ${selected?.id === h.id ? 'bg-indigo-500/10' : 'hover:bg-[#141414]'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[12px] font-medium truncate ${selected?.id === h.id ? 'text-indigo-400' : 'text-[#ccc]'}`}>{h.name}</span>
                    <StatusBadge status={h.lastStatus} />
                  </div>
                  <div className="text-[10px] text-[#444] mt-0.5">{h.project} · {h.branch}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: detail */}
      <div className="flex-1 flex flex-col gap-4 min-w-0">
        {!selected ? (
          <div className="flex-1 panel-card flex items-center justify-center">
            <div className="text-center">
              <Webhook size={40} className="text-[#1e1e1e] mx-auto mb-3" />
              <p className="text-[13px] text-[#444]">Select a webhook to view details</p>
            </div>
          </div>
        ) : (
          <>
            <div className="panel-card p-5">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-[14px] font-semibold text-white">{selected.name}</h2>
                  {selected.description && <p className="text-[12px] text-[#555] mt-0.5">{selected.description}</p>}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setShowLog(selected)} className="btn btn-ghost btn-sm"><Terminal size={13} /> Logs</button>
                  <button onClick={() => triggerMut.mutate(selected.id)} disabled={triggerMut.isPending} className="btn btn-primary btn-sm">
                    <Play size={12} /> Deploy
                  </button>
                  <button onClick={() => { if (confirm('Delete this webhook?')) deleteMut.mutate(selected.id) }}
                    className="btn btn-ghost btn-sm text-red-400 hover:bg-red-500/10"><Trash2 size={13} /></button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <div className="text-[10px] text-[#444] mb-1">Project</div>
                  <div className="text-[12px] text-[#ccc] font-mono">{selected.project}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#444] mb-1">Branch</div>
                  <div className="text-[12px] text-[#ccc] font-mono">{selected.branch}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#444] mb-1">Last Run</div>
                  <div className="text-[12px] text-[#ccc]">{selected.lastRun ? new Date(selected.lastRun).toLocaleString() : '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#444] mb-1">Status</div>
                  <StatusBadge status={selected.lastStatus} />
                </div>
              </div>

              {/* Webhook URL */}
              <div className="mb-4">
                <div className="text-[10px] text-[#444] mb-1.5">Webhook URL <span className="text-[#333]">(add to GitHub → Settings → Webhooks)</span></div>
                <div className="flex items-center gap-2 bg-[#0a0a0a] border border-[#1e1e1e] rounded-md px-3 py-2">
                  <code className="text-[11px] text-indigo-300 flex-1 truncate">{webhookUrl(selected.id)}</code>
                  <button onClick={() => copy(webhookUrl(selected.id), 'url')} className="text-[#444] hover:text-[#999] flex-shrink-0">
                    {copied === 'url' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  </button>
                </div>
              </div>

              {/* Commands */}
              <div>
                <div className="text-[10px] text-[#444] mb-1.5">Deploy Commands</div>
                <div className="bg-[#0a0a0a] border border-[#1e1e1e] rounded-md p-3">
                  {selected.commands.length ? (
                    <ol className="space-y-1">
                      {selected.commands.map((cmd, i) => (
                        <li key={i} className="flex items-start gap-2 text-[11px] font-mono">
                          <span className="text-[#333] select-none">{i + 1}.</span>
                          <span className="text-[#888]">{cmd}</span>
                        </li>
                      ))}
                    </ol>
                  ) : <span className="text-[11px] text-[#444]">No commands configured</span>}
                </div>
              </div>
            </div>

            {/* GitHub setup instructions */}
            <div className="panel-card p-4">
              <h3 className="text-[12px] font-semibold text-white mb-3">GitHub Setup</h3>
              <ol className="space-y-2 text-[12px] text-[#666]">
                <li className="flex gap-2"><span className="text-indigo-400 font-mono flex-shrink-0">1.</span> Go to your repo → Settings → Webhooks → Add webhook</li>
                <li className="flex gap-2"><span className="text-indigo-400 font-mono flex-shrink-0">2.</span> Paste the Webhook URL above as the Payload URL</li>
                <li className="flex gap-2"><span className="text-indigo-400 font-mono flex-shrink-0">3.</span> Set Content type to <code className="text-[#888] bg-[#111] px-1 rounded">application/json</code></li>
                <li className="flex gap-2"><span className="text-indigo-400 font-mono flex-shrink-0">4.</span> Select <em>Just the push event</em></li>
                <li className="flex gap-2"><span className="text-indigo-400 font-mono flex-shrink-0">5.</span> Click <strong>Add webhook</strong> — every push to <code className="text-[#888] bg-[#111] px-1 rounded">{selected.branch}</code> will auto-deploy</li>
              </ol>
            </div>
          </>
        )}
      </div>

      {/* Create modal */}
      {showCreate && (
        <Modal title="New Deploy Webhook" onClose={() => setShowCreate(false)}>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] text-[#666] mb-1">Name</label>
                <input className="input-base" placeholder="Deploy my app" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div>
                <label className="block text-[12px] text-[#666] mb-1">Project / PM2 name</label>
                <input className="input-base" placeholder="my-api" value={form.project} onChange={e => setForm(f => ({ ...f, project: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] text-[#666] mb-1">Branch</label>
                <input className="input-base" placeholder="main" value={form.branch} onChange={e => setForm(f => ({ ...f, branch: e.target.value }))} />
              </div>
              <div>
                <label className="block text-[12px] text-[#666] mb-1">Description (optional)</label>
                <input className="input-base" placeholder="Auto-deploy on push" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="block text-[12px] text-[#666] mb-1">Deploy commands <span className="text-[#444]">(one per line)</span></label>
              <textarea className="input-base font-mono text-[12px] h-32 resize-none" value={form.commands} onChange={e => setForm(f => ({ ...f, commands: e.target.value }))} />
              <p className="text-[11px] text-[#444] mt-1">Commands run in sequence. Failure in any command stops the deploy.</p>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowCreate(false)} className="btn btn-ghost">Cancel</button>
              <button
                onClick={() => createMut.mutate({ ...form, commands: form.commands.split('\n').map(l => l.trim()).filter(Boolean) })}
                disabled={!form.name || !form.project || createMut.isPending}
                className="btn btn-primary"
              >
                {createMut.isPending ? 'Creating...' : 'Create Webhook'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Log modal */}
      {showLog && (
        <Modal title={`Deploy Log — ${showLog.name}`} onClose={() => setShowLog(null)}>
          <div className="bg-[#080808] border border-[#1e1e1e] rounded-lg h-80 overflow-auto p-3 font-mono text-[11px]">
            {logLoading ? (
              <div className="text-[#444]">Loading...</div>
            ) : logData?.content ? (
              logData.content.split('\n').map((line: string, i: number) => (
                <div key={i} className={
                  line.includes('=== Deploy') ? 'text-indigo-400 font-semibold mt-2' :
                  line.includes('FAILED') || line.includes('error') ? 'text-red-400' :
                  line.includes('SUCCESS') ? 'text-emerald-400' : 'text-[#666]'
                }>{line || '\u00a0'}</div>
              ))
            ) : (
              <div className="text-[#444]">No deploy history yet</div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
