import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Bell, Plus, Trash2, RefreshCw, AlertTriangle, CheckCircle, ToggleLeft, ToggleRight } from 'lucide-react'
import { api } from '../lib/api'
import Modal from '../components/Modal'

interface Rule {
  id: string
  name: string
  metric: 'cpu' | 'memory' | 'disk' | 'swap'
  operator: '>' | '>=' | '<'
  threshold: number
  webhookUrl: string | null
  enabled: boolean
  createdAt: string
}

interface HistoryEntry {
  id: string
  ruleId: string
  ruleName: string
  metric: string
  value: number
  threshold: number
  operator: string
  firedAt: string
}

const METRIC_LABELS: Record<string, string> = { cpu: 'CPU', memory: 'Memory', disk: 'Disk', swap: 'Swap' }
const METRIC_COLORS: Record<string, string> = {
  cpu: 'text-indigo-400',
  memory: 'text-sky-400',
  disk: 'text-amber-400',
  swap: 'text-purple-400',
}

const defaultForm = { name: '', metric: 'cpu' as Rule['metric'], operator: '>' as Rule['operator'], threshold: 80, webhookUrl: '', enabled: true }

export default function AlertsPage() {
  const qc = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [activeTab, setActiveTab] = useState<'rules' | 'history'>('rules')
  const [form, setForm] = useState(defaultForm)

  const { data: rules = [], isLoading, refetch } = useQuery<Rule[]>({
    queryKey: ['alert-rules'],
    queryFn: () => api.get('/alerts'),
    refetchInterval: 30000,
  })

  const { data: history = [], isLoading: histLoading } = useQuery<HistoryEntry[]>({
    queryKey: ['alert-history'],
    queryFn: () => api.get('/alerts/history'),
    enabled: activeTab === 'history',
    refetchInterval: activeTab === 'history' ? 30000 : false,
  })

  const createMut = useMutation({
    mutationFn: (data: object) => api.post('/alerts', data),
    onSuccess: () => { toast.success('Alert rule created'); qc.invalidateQueries({ queryKey: ['alert-rules'] }); setShowCreate(false); setForm(defaultForm) },
    onError: (e: Error) => toast.error(e.message),
  })

  const toggleMut = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => api.put(`/alerts/${id}`, { enabled }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alert-rules'] }),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/alerts/${id}`),
    onSuccess: () => { toast.success('Rule deleted'); qc.invalidateQueries({ queryKey: ['alert-rules'] }) },
  })

  const clearHistMut = useMutation({
    mutationFn: () => api.delete('/alerts/history'),
    onSuccess: () => { toast.success('History cleared'); qc.invalidateQueries({ queryKey: ['alert-history'] }) },
  })

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[15px] font-semibold text-white">Alerts</h1>
          <p className="text-[12px] text-[#555] mt-0.5">Get notified when metrics exceed thresholds</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => refetch()} className="btn btn-ghost btn-sm"><RefreshCw size={13} /></button>
          <button onClick={() => setShowCreate(true)} className="btn btn-primary btn-sm"><Plus size={13} /> New Rule</button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[#1e1e1e]">
        {(['rules', 'history'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-[12px] font-medium capitalize transition-colors border-b-2 -mb-px ${activeTab === tab ? 'text-white border-indigo-500' : 'text-[#555] border-transparent hover:text-[#999]'}`}>
            {tab} {tab === 'rules' && rules.length > 0 && <span className="ml-1 text-[10px] text-[#444]">({rules.length})</span>}
          </button>
        ))}
      </div>

      {activeTab === 'rules' && (
        <>
          {isLoading ? (
            <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="panel-card p-4 skeleton h-16" />)}</div>
          ) : !rules.length ? (
            <div className="panel-card p-12 text-center">
              <Bell size={40} className="text-[#1e1e1e] mx-auto mb-3" />
              <p className="text-[13px] text-[#444]">No alert rules configured</p>
              <p className="text-[12px] text-[#333] mt-1">Create rules to be notified when CPU, memory, or disk gets too high</p>
            </div>
          ) : (
            <div className="space-y-2">
              {rules.map(rule => (
                <div key={rule.id} className={`panel-card p-4 flex items-center gap-4 transition-opacity ${rule.enabled ? '' : 'opacity-50'}`}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-[13px] font-medium text-white">{rule.name}</span>
                      {!rule.enabled && <span className="text-[10px] text-[#444] bg-[#141414] px-1.5 py-0.5 rounded">disabled</span>}
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className={`font-mono ${METRIC_COLORS[rule.metric]}`}>{METRIC_LABELS[rule.metric]}</span>
                      <span className="text-[#555]">{rule.operator} {rule.threshold}%</span>
                      {rule.webhookUrl && <span className="text-[#444]">· webhook configured</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button onClick={() => toggleMut.mutate({ id: rule.id, enabled: !rule.enabled })} className="text-[#444] hover:text-[#999]">
                      {rule.enabled ? <ToggleRight size={20} className="text-indigo-400" /> : <ToggleLeft size={20} />}
                    </button>
                    <button onClick={() => { if (confirm('Delete this rule?')) deleteMut.mutate(rule.id) }}
                      className="btn btn-ghost btn-icon btn-sm text-red-400 hover:bg-red-500/10"><Trash2 size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="panel-card p-4 border-[#1a1a1a]">
            <h3 className="text-[12px] font-semibold text-white mb-2">How Alerts Work</h3>
            <ul className="space-y-1 text-[11px] text-[#555]">
              <li>• Metrics are checked every 30 seconds in the background</li>
              <li>• Each rule has a 5-minute cooldown to prevent spam</li>
              <li>• Webhook: sends a POST with JSON body to your URL (Slack, Discord, custom)</li>
              <li>• Fired alerts are logged in the History tab</li>
            </ul>
          </div>
        </>
      )}

      {activeTab === 'history' && (
        <>
          <div className="flex justify-end">
            <button onClick={() => clearHistMut.mutate()} className="btn btn-ghost btn-sm text-red-400 hover:bg-red-500/10">Clear History</button>
          </div>
          {histLoading ? (
            <div className="space-y-2">{[...Array(5)].map((_, i) => <div key={i} className="panel-card p-3 skeleton h-12" />)}</div>
          ) : !history.length ? (
            <div className="panel-card p-10 text-center">
              <CheckCircle size={32} className="text-[#1e1e1e] mx-auto mb-2" />
              <p className="text-[12px] text-[#444]">No alerts fired yet</p>
            </div>
          ) : (
            <div className="panel-card overflow-hidden">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-[#1e1e1e]">
                    <th className="text-left px-4 py-2.5 text-[#444] font-medium">Rule</th>
                    <th className="text-left px-4 py-2.5 text-[#444] font-medium">Metric</th>
                    <th className="text-left px-4 py-2.5 text-[#444] font-medium">Value</th>
                    <th className="text-left px-4 py-2.5 text-[#444] font-medium">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(e => (
                    <tr key={e.id} className="border-b border-[#111] hover:bg-[#111]">
                      <td className="px-4 py-2.5 text-[#ccc]">{e.ruleName}</td>
                      <td className="px-4 py-2.5">
                        <span className={`font-mono text-[11px] ${METRIC_COLORS[e.metric] || 'text-[#888]'}`}>{METRIC_LABELS[e.metric] || e.metric}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="text-amber-400 font-mono">{e.value}%</span>
                        <span className="text-[#444] ml-1 text-[10px]">({e.operator}{e.threshold}%)</span>
                      </td>
                      <td className="px-4 py-2.5 text-[#555] text-[11px]">{new Date(e.firedAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Create modal */}
      {showCreate && (
        <Modal title="New Alert Rule" onClose={() => { setShowCreate(false); setForm(defaultForm) }}>
          <div className="space-y-4">
            <div>
              <label className="block text-[12px] text-[#666] mb-1">Rule name</label>
              <input className="input-base" placeholder="High CPU Alert" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[12px] text-[#666] mb-1">Metric</label>
                <select className="input-base" value={form.metric} onChange={e => setForm(f => ({ ...f, metric: e.target.value as Rule['metric'] }))}>
                  <option value="cpu">CPU %</option>
                  <option value="memory">Memory %</option>
                  <option value="disk">Disk %</option>
                  <option value="swap">Swap %</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] text-[#666] mb-1">Condition</label>
                <select className="input-base" value={form.operator} onChange={e => setForm(f => ({ ...f, operator: e.target.value as Rule['operator'] }))}>
                  <option value=">">is above (&gt;)</option>
                  <option value=">=">is at or above (≥)</option>
                  <option value="<">is below (&lt;)</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] text-[#666] mb-1">Threshold %</label>
                <input type="number" min={0} max={100} className="input-base" value={form.threshold}
                  onChange={e => setForm(f => ({ ...f, threshold: Number(e.target.value) }))} />
              </div>
            </div>
            <div>
              <label className="block text-[12px] text-[#666] mb-1">Webhook URL <span className="text-[#444]">(optional — Slack, Discord, etc.)</span></label>
              <input className="input-base" placeholder="https://hooks.slack.com/..." value={form.webhookUrl}
                onChange={e => setForm(f => ({ ...f, webhookUrl: e.target.value }))} />
            </div>
            <div className="p-3 bg-[#0d0d0d] border border-[#1a1a1a] rounded-lg text-[11px] text-[#555]">
              Alert fires when <span className={METRIC_COLORS[form.metric]}>{METRIC_LABELS[form.metric]}</span> {form.operator} <strong className="text-[#888]">{form.threshold}%</strong>. Cooldown: 5 minutes.
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => { setShowCreate(false); setForm(defaultForm) }} className="btn btn-ghost">Cancel</button>
              <button onClick={() => createMut.mutate({ ...form, webhookUrl: form.webhookUrl || null })}
                disabled={!form.name || createMut.isPending} className="btn btn-primary">
                {createMut.isPending ? 'Creating...' : 'Create Rule'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
