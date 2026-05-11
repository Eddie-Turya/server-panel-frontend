import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  Shield, ShieldOff, Plus, Trash2, RefreshCw, Lock, Unlock,
} from 'lucide-react'
import { api } from '../lib/api'
import Modal from '../components/Modal'

interface FirewallRule {
  number: number
  to: string
  action: string
  from: string
  comment?: string
}

interface FirewallData {
  enabled: boolean
  defaultIn: string
  defaultOut: string
  rules: FirewallRule[]
}

interface AddRuleForm {
  type: 'allow' | 'deny'
  port: string
  protocol: 'tcp' | 'udp' | 'any'
  from: string
  comment: string
}

function ActionBadge({ action }: { action: string }) {
  const isAllow = action.toUpperCase().includes('ALLOW')
  return (
    <span
      className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
        isAllow
          ? 'text-emerald-400 bg-emerald-500/10'
          : 'text-red-400 bg-red-500/10'
      }`}
    >
      {action}
    </span>
  )
}

const DEFAULT_FORM: AddRuleForm = {
  type: 'allow',
  port: '',
  protocol: 'tcp',
  from: 'any',
  comment: '',
}

export default function FirewallPage() {
  const qc = useQueryClient()
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState<AddRuleForm>(DEFAULT_FORM)

  const { data, isLoading, isError, refetch } = useQuery<FirewallData>({
    queryKey: ['firewall'],
    queryFn: () => api.get('/firewall'),
  })

  const toggleMut = useMutation({
    mutationFn: (enable: boolean) =>
      api.post('/firewall/toggle', { enable }),
    onSuccess: (_d, enable) => {
      toast.success(`Firewall ${enable ? 'enabled' : 'disabled'}`)
      qc.invalidateQueries({ queryKey: ['firewall'] })
    },
    onError: (err: Error) => toast.error(`Failed: ${err.message}`),
  })

  const deleteMut = useMutation({
    mutationFn: (ruleNumber: number) =>
      api.delete(`/firewall/rules/${ruleNumber}`),
    onSuccess: () => {
      toast.success('Rule deleted')
      qc.invalidateQueries({ queryKey: ['firewall'] })
    },
    onError: (err: Error) => toast.error(`Failed to delete rule: ${err.message}`),
  })

  const addMut = useMutation({
    mutationFn: (payload: AddRuleForm) => api.post('/firewall/rules', payload),
    onSuccess: () => {
      toast.success('Rule added')
      setShowAdd(false)
      setForm(DEFAULT_FORM)
      qc.invalidateQueries({ queryKey: ['firewall'] })
    },
    onError: (err: Error) => toast.error(`Failed to add rule: ${err.message}`),
  })

  const resetMut = useMutation({
    mutationFn: () => api.post('/firewall/reset'),
    onSuccess: () => {
      toast.success('Firewall reset — all rules deleted')
      qc.invalidateQueries({ queryKey: ['firewall'] })
    },
    onError: (err: Error) => toast.error(`Failed to reset: ${err.message}`),
  })

  function handleDelete(rule: FirewallRule) {
    if (!window.confirm(`Delete rule #${rule.number}?\n${rule.action} ${rule.to} from ${rule.from}`)) return
    deleteMut.mutate(rule.number)
  }

  function handleReset() {
    const first = window.confirm('Are you sure? This will DELETE ALL firewall rules!')
    if (!first) return
    const input = window.prompt('Type "reset" to confirm:')
    if (input !== 'reset') {
      toast.error('Reset cancelled — confirmation text did not match')
      return
    }
    resetMut.mutate()
  }

  const rules = data?.rules ?? []
  const allowCount = rules.filter(r => r.action.toUpperCase().includes('ALLOW')).length
  const denyCount = rules.filter(r => r.action.toUpperCase().includes('DENY')).length

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">Firewall</h1>
          <p className="text-[12px] text-[#555] mt-0.5">UFW rules management</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAdd(true)}
            className="btn btn-primary btn-sm"
          >
            <Plus size={13} /> Add Rule
          </button>
          <button onClick={() => refetch()} className="btn btn-ghost btn-icon btn-sm" title="Refresh">
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Status banner */}
      {isLoading ? (
        <div className="skeleton h-16 rounded-xl" />
      ) : isError ? (
        <div className="panel-card p-4 text-[13px] text-red-400">
          Failed to load firewall status.
        </div>
      ) : (
        <div
          className={`panel-card p-4 flex items-center justify-between ${
            data?.enabled
              ? 'border-emerald-500/20 bg-emerald-500/5'
              : 'border-red-500/20 bg-red-500/5'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                data?.enabled ? 'bg-emerald-500/15' : 'bg-red-500/15'
              }`}
            >
              {data?.enabled ? (
                <Shield size={16} className="text-emerald-400" />
              ) : (
                <ShieldOff size={16} className="text-red-400" />
              )}
            </div>
            <div>
              <div
                className={`text-[13px] font-semibold ${
                  data?.enabled ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {data?.enabled ? 'Firewall is ACTIVE' : 'Firewall is INACTIVE'}
              </div>
              <div className="text-[11px] text-[#555] mt-0.5">
                Default in: {data?.defaultIn ?? '—'} · Default out: {data?.defaultOut ?? '—'}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {data?.enabled ? (
              <button
                onClick={() => {
                  if (window.confirm('Disable the firewall? This will leave your server unprotected.')) {
                    toggleMut.mutate(false)
                  }
                }}
                disabled={toggleMut.isPending}
                className="btn btn-danger btn-sm"
              >
                <Unlock size={12} /> Disable
              </button>
            ) : (
              <button
                onClick={() => toggleMut.mutate(true)}
                disabled={toggleMut.isPending}
                className="btn btn-success btn-sm"
              >
                <Lock size={12} /> Enable
              </button>
            )}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total Rules', value: rules.length, color: 'text-[#999]', bg: 'bg-[#1a1a1a]' },
          { label: 'Allow Rules', value: allowCount, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
          { label: 'Deny Rules', value: denyCount, color: 'text-red-400', bg: 'bg-red-500/10' },
        ].map(({ label, value, color, bg }) => (
          <div key={label} className="panel-card p-4">
            <div className={`text-2xl font-bold ${color}`}>
              {isLoading ? <span className="skeleton h-6 w-8 inline-block rounded" /> : value}
            </div>
            <div className="text-[11px] text-[#555] mt-1">{label}</div>
            <div className={`h-0.5 mt-3 rounded-full ${bg}`} />
          </div>
        ))}
      </div>

      {/* Rules table */}
      <div className="panel-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#1e1e1e]">
          <h2 className="text-[13px] font-semibold text-white">Rules</h2>
          <span className="text-[11px] text-[#444]">{rules.length} rules</span>
        </div>

        {/* Column headers */}
        <div className="grid grid-cols-[50px_1fr_120px_1fr_60px] gap-4 px-5 py-2.5 border-b border-[#1e1e1e] text-[11px] font-medium text-[#444] uppercase tracking-wide">
          <span>#</span>
          <span>To (Port)</span>
          <span>Action</span>
          <span>From</span>
          <span className="text-right">Del</span>
        </div>

        {isLoading ? (
          <div className="p-8 text-center">
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="grid grid-cols-[50px_1fr_120px_1fr_60px] gap-4 px-5">
                  <div className="skeleton h-3 w-8" />
                  <div className="skeleton h-3 w-20" />
                  <div className="skeleton h-5 w-16 rounded-full" />
                  <div className="skeleton h-3 w-24" />
                  <div className="skeleton h-6 w-6 rounded ml-auto" />
                </div>
              ))}
            </div>
          </div>
        ) : rules.length === 0 ? (
          <div className="p-10 text-center text-[#444] text-[13px]">
            No firewall rules configured
          </div>
        ) : (
          <div className="divide-y divide-[#0f0f0f]">
            {rules.map(rule => (
              <div
                key={rule.number}
                className="grid grid-cols-[50px_1fr_120px_1fr_60px] gap-4 px-5 py-3.5 hover:bg-[#0d0d0d] transition-colors items-center"
              >
                <span className="text-[12px] text-[#444] font-mono">{rule.number}</span>
                <span className="text-[12px] text-[#ccc] font-mono">{rule.to || 'any'}</span>
                <ActionBadge action={rule.action} />
                <div>
                  <span className="text-[12px] text-[#999] font-mono">{rule.from || 'any'}</span>
                  {rule.comment && (
                    <div className="text-[10px] text-[#444] mt-0.5">{rule.comment}</div>
                  )}
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => handleDelete(rule)}
                    disabled={deleteMut.isPending}
                    className="btn btn-ghost btn-icon btn-sm"
                    title="Delete rule"
                  >
                    <Trash2 size={11} className="text-red-400" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Danger zone */}
      <div className="panel-card border-red-500/20">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-[#1e1e1e]">
          <div className="w-7 h-7 rounded-md bg-red-500/10 flex items-center justify-center">
            <ShieldOff size={13} className="text-red-400" />
          </div>
          <div>
            <h2 className="text-[13px] font-semibold text-white">Danger Zone</h2>
            <p className="text-[11px] text-[#444]">Irreversible firewall actions</p>
          </div>
        </div>
        <div className="p-5 flex items-center justify-between">
          <div>
            <div className="text-[13px] font-medium text-[#ccc]">Reset Firewall</div>
            <div className="text-[11px] text-[#555] mt-0.5">
              Deletes all rules and resets to default state. Cannot be undone.
            </div>
          </div>
          <button
            onClick={handleReset}
            disabled={resetMut.isPending}
            className="btn btn-danger btn-sm"
          >
            {resetMut.isPending ? 'Resetting...' : 'Reset All Rules'}
          </button>
        </div>
      </div>

      {/* Add Rule Modal */}
      {showAdd && (
        <Modal title="Add Firewall Rule" onClose={() => { setShowAdd(false); setForm(DEFAULT_FORM) }}>
          <div className="space-y-4">
            {/* Type */}
            <div>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">Type</label>
              <select
                className="input-base"
                value={form.type}
                onChange={e => setForm(f => ({ ...f, type: e.target.value as 'allow' | 'deny' }))}
              >
                <option value="allow">Allow</option>
                <option value="deny">Deny</option>
              </select>
            </div>

            {/* Port */}
            <div>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">
                Port
                <span className="text-[#444] ml-1.5 font-normal">e.g. 80, 443, 8080:9000, ssh</span>
              </label>
              <input
                className="input-base"
                placeholder="80"
                value={form.port}
                onChange={e => setForm(f => ({ ...f, port: e.target.value }))}
              />
            </div>

            {/* Protocol */}
            <div>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">Protocol</label>
              <select
                className="input-base"
                value={form.protocol}
                onChange={e => setForm(f => ({ ...f, protocol: e.target.value as 'tcp' | 'udp' | 'any' }))}
              >
                <option value="tcp">TCP</option>
                <option value="udp">UDP</option>
                <option value="any">Any</option>
              </select>
            </div>

            {/* From */}
            <div>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">
                From
                <span className="text-[#444] ml-1.5 font-normal">IP address or "any"</span>
              </label>
              <input
                className="input-base"
                placeholder="any"
                value={form.from}
                onChange={e => setForm(f => ({ ...f, from: e.target.value }))}
              />
            </div>

            {/* Comment */}
            <div>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">
                Comment <span className="text-[#444] font-normal">(optional)</span>
              </label>
              <input
                className="input-base"
                placeholder="e.g. Allow HTTP traffic"
                value={form.comment}
                onChange={e => setForm(f => ({ ...f, comment: e.target.value }))}
              />
            </div>

            {/* Preview */}
            {form.port && (
              <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg px-4 py-2.5 text-[11px] font-mono text-[#666]">
                ufw {form.type} {form.protocol !== 'any' ? `proto ${form.protocol} ` : ''}
                {form.from !== 'any' ? `from ${form.from} to any port ` : ''}{form.port}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => { setShowAdd(false); setForm(DEFAULT_FORM) }}
                className="btn btn-ghost"
              >
                Cancel
              </button>
              <button
                onClick={() => addMut.mutate(form)}
                disabled={!form.port || addMut.isPending}
                className="btn btn-primary"
              >
                {addMut.isPending ? 'Adding...' : 'Add Rule'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
