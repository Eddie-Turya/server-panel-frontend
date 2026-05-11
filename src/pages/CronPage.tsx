import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Clock, Plus, Trash2, RefreshCw, Copy, Info, ChevronDown } from 'lucide-react'
import { api } from '../lib/api'
import Modal from '../components/Modal'

// ─── Types ───────────────────────────────────────────────────────────────────

interface CronJob {
  id: number
  type: 'job' | 'comment'
  minute: string
  hour: string
  day: string
  month: string
  weekday: string
  command: string
  raw: string
  enabled: boolean
}

interface FormState {
  minute: string
  hour: string
  day: string
  month: string
  weekday: string
  command: string
}

// ─── Constants ────────────────────────────────────────────────────────────────

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const FIELD_META = [
  { key: 'minute',  label: 'Minute',  placeholder: '0-59 or *', hint: '0–59, *, */5' },
  { key: 'hour',    label: 'Hour',    placeholder: '0-23 or *', hint: '0–23, *, */2' },
  { key: 'day',     label: 'Day',     placeholder: '1-31 or *', hint: '1–31, *' },
  { key: 'month',   label: 'Month',   placeholder: '1-12 or *', hint: '1–12, *' },
  { key: 'weekday', label: 'Weekday', placeholder: '0-7 or *',  hint: '0–7 (0=Sun), *' },
] as const

const PRESETS = [
  { label: 'Custom',              value: 'custom' },
  { label: 'Every minute',        value: '* * * * *' },
  { label: 'Every hour',          value: '0 * * * *' },
  { label: 'Daily at midnight',   value: '0 0 * * *' },
  { label: 'Daily at noon',       value: '0 12 * * *' },
  { label: 'Weekly on Sunday',    value: '0 0 * * 0' },
  { label: 'Monthly on 1st',      value: '0 0 1 * *' },
]

const DEFAULT_FORM: FormState = {
  minute: '*', hour: '*', day: '*', month: '*', weekday: '*', command: '',
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function padNum(n: number): string {
  return String(n).padStart(2, '0')
}

function describeCron(m: string, h: string, d: string, mo: string, w: string): string {
  const allStar = (v: string) => v === '*'

  // Every minute
  if ([m, h, d, mo, w].every(allStar)) return 'Every minute'

  // Every N minutes
  if (m.startsWith('*/') && [h, d, mo, w].every(allStar)) {
    return `Every ${m.slice(2)} minutes`
  }

  // Hourly
  if (!allStar(m) && allStar(h) && allStar(d) && allStar(mo) && allStar(w)) {
    return `Hourly at :${padNum(parseInt(m, 10))}`
  }

  // Daily (minute + hour set, rest *)
  if (!allStar(m) && !allStar(h) && allStar(d) && allStar(mo) && allStar(w)) {
    const hi = parseInt(h, 10)
    const mi = parseInt(m, 10)
    if (!isNaN(hi) && !isNaN(mi)) {
      return `Daily at ${padNum(hi)}:${padNum(mi)}`
    }
  }

  // Weekly (minute + hour + weekday, d/mo *)
  if (!allStar(m) && !allStar(h) && allStar(d) && allStar(mo) && !allStar(w)) {
    const hi = parseInt(h, 10)
    const mi = parseInt(m, 10)
    const wi = parseInt(w, 10)
    if (!isNaN(hi) && !isNaN(mi) && !isNaN(wi) && wi >= 0 && wi <= 6) {
      return `Weekly on ${WEEKDAY_NAMES[wi]} at ${padNum(hi)}:${padNum(mi)}`
    }
  }

  // Monthly (minute + hour + day, mo/w *)
  if (!allStar(m) && !allStar(h) && !allStar(d) && allStar(mo) && allStar(w)) {
    const hi = parseInt(h, 10)
    const mi = parseInt(m, 10)
    const di = parseInt(d, 10)
    if (!isNaN(hi) && !isNaN(mi) && !isNaN(di)) {
      const suffix = di === 1 ? 'st' : di === 2 ? 'nd' : di === 3 ? 'rd' : 'th'
      return `Monthly on the ${di}${suffix} at ${padNum(hi)}:${padNum(mi)}`
    }
  }

  // Specific date (all set)
  if ([m, h, d, mo].every(v => !allStar(v))) {
    const hi = parseInt(h, 10)
    const mi = parseInt(m, 10)
    const di = parseInt(d, 10)
    const moi = parseInt(mo, 10)
    if (!isNaN(hi) && !isNaN(mi) && !isNaN(di) && !isNaN(moi)) {
      const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
      return `${monthNames[moi - 1] ?? mo} ${di} at ${padNum(hi)}:${padNum(mi)}`
    }
  }

  return `${m} ${h} ${d} ${mo} ${w}`
}

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).then(
    () => toast.success('Copied to clipboard'),
    () => toast.error('Copy failed')
  )
}

// ─── Live preview ─────────────────────────────────────────────────────────────

function CronPreview({ form }: { form: FormState }) {
  const expr = `${form.minute} ${form.hour} ${form.day} ${form.month} ${form.weekday}`
  const full = form.command ? `${expr} ${form.command}` : expr
  const human = describeCron(form.minute, form.hour, form.day, form.month, form.weekday)

  return (
    <div className="rounded-lg bg-[#0a0a0a] border border-[#1e1e1e] p-3 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-[#444] uppercase tracking-wider">Preview</span>
        <span className="text-[11px] text-indigo-400">{human}</span>
      </div>
      <div className="font-mono text-[12px] text-[#ccc] break-all">{full || <span className="text-[#333]">…</span>}</div>
    </div>
  )
}

// ─── Add Job Modal ────────────────────────────────────────────────────────────

function AddJobModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const [form, setForm] = useState<FormState>(DEFAULT_FORM)
  const [preset, setPreset] = useState('custom')

  const addMut = useMutation({
    mutationFn: () => api.post('/cron', form),
    onSuccess: () => {
      toast.success('Cron job added')
      qc.invalidateQueries({ queryKey: ['cron-jobs'] })
      onClose()
    },
    onError: () => toast.error('Failed to add cron job'),
  })

  function setField(key: keyof FormState, value: string) {
    setForm(f => ({ ...f, [key]: value }))
    setPreset('custom')
  }

  function applyPreset(value: string) {
    setPreset(value)
    if (value === 'custom') return
    const parts = value.split(' ')
    if (parts.length === 5) {
      setForm(f => ({
        ...f,
        minute: parts[0],
        hour: parts[1],
        day: parts[2],
        month: parts[3],
        weekday: parts[4],
      }))
    }
  }

  const canSubmit = form.command.trim() && !addMut.isPending

  return (
    <Modal title="Add Cron Job" onClose={onClose} width="max-w-xl">
      <div className="space-y-5">
        {/* Preset dropdown */}
        <div>
          <label className="block text-[12px] font-medium text-[#666] mb-2">Quick preset</label>
          <div className="relative">
            <select
              className="input-base appearance-none pr-8 w-full"
              value={preset}
              onChange={e => applyPreset(e.target.value)}
            >
              {PRESETS.map(p => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
            <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#444] pointer-events-none" />
          </div>
        </div>

        {/* Schedule fields */}
        <div>
          <label className="block text-[12px] font-medium text-[#666] mb-2">Schedule</label>
          <div className="grid grid-cols-5 gap-2">
            {FIELD_META.map(({ key, label, placeholder, hint }) => (
              <div key={key}>
                <label className="block text-[10px] text-[#444] mb-1">
                  {label}
                  <span className="ml-1 text-[#333]" title={hint}>?</span>
                </label>
                <input
                  className="input-base text-center font-mono text-[13px] px-2"
                  placeholder={placeholder.split(' ')[0]}
                  value={form[key as keyof FormState]}
                  onChange={e => setField(key as keyof FormState, e.target.value)}
                  title={hint}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Command */}
        <div>
          <label className="block text-[12px] font-medium text-[#666] mb-1.5">Command</label>
          <input
            className="input-base font-mono"
            placeholder="/usr/bin/php /var/www/artisan schedule:run >> /dev/null 2>&1"
            value={form.command}
            onChange={e => setField('command', e.target.value)}
            autoFocus
          />
        </div>

        {/* Live preview */}
        <CronPreview form={form} />

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button
            onClick={() => addMut.mutate()}
            disabled={!canSubmit}
            className="btn btn-primary"
          >
            {addMut.isPending ? 'Adding…' : 'Add Cron Job'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Job Card ─────────────────────────────────────────────────────────────────

function JobCard({ job, onDelete }: { job: CronJob; onDelete: (id: number) => void }) {
  const expr = `${job.minute} ${job.hour} ${job.day} ${job.month} ${job.weekday}`
  const fullLine = `${expr} ${job.command}`
  const human = describeCron(job.minute, job.hour, job.day, job.month, job.weekday)

  return (
    <div className="panel-card p-4 hover:border-[#2a2a2a] transition-colors group">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0 space-y-2">
          {/* Human-readable schedule */}
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 flex-shrink-0" />
            <span className="text-[13px] font-medium text-white">{human}</span>
          </div>

          {/* Raw cron expression */}
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded">
              {expr}
            </span>
          </div>

          {/* Command */}
          <div className="font-mono text-[12px] text-[#888] truncate" title={job.command}>
            {job.command}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => copyToClipboard(fullLine)}
            className="btn btn-ghost btn-icon btn-sm"
            title="Copy cron line"
          >
            <Copy size={12} />
          </button>
          <button
            onClick={() => {
              if (window.confirm('Delete this cron job?')) onDelete(job.id)
            }}
            className="btn btn-ghost btn-icon btn-sm text-red-400 hover:bg-red-500/10"
            title="Delete"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CronPage() {
  const qc = useQueryClient()
  const [showAdd, setShowAdd] = useState(false)

  const { data: jobs, isLoading, refetch } = useQuery<CronJob[]>({
    queryKey: ['cron-jobs'],
    queryFn: () => api.get('/cron'),
  })

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/cron/${id}`),
    onSuccess: () => {
      toast.success('Cron job deleted')
      qc.invalidateQueries({ queryKey: ['cron-jobs'] })
    },
    onError: () => toast.error('Failed to delete cron job'),
  })

  // ─── Stats ──────────────────────────────────────────────────────────────────

  const { jobEntries, comments, activeCount } = useMemo(() => {
    const all = jobs ?? []
    const jobEntries = all.filter(j => j.type === 'job')
    const comments = all.filter(j => j.type === 'comment')
    const activeCount = jobEntries.filter(j => j.enabled !== false).length
    return { jobEntries, comments, activeCount }
  }, [jobs])

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">Cron Jobs</h1>
          <p className="text-[12px] text-[#555] mt-0.5">Scheduled tasks for this server</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowAdd(true)} className="btn btn-primary btn-sm">
            <Plus size={13} /> Add Job
          </button>
          <button onClick={() => refetch()} className="btn btn-ghost btn-icon btn-sm">
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="panel-card px-4 py-2.5 flex items-center gap-2.5">
          <Clock size={13} className="text-[#555]" />
          <span className="text-[12px] text-[#888]">
            <span className="text-white font-semibold">{jobEntries.length}</span> job{jobEntries.length !== 1 ? 's' : ''}
          </span>
        </div>
        <div className="panel-card px-4 py-2.5 flex items-center gap-2.5">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span className="text-[12px] text-[#888]">
            <span className="text-white font-semibold">{activeCount}</span> active
          </span>
        </div>
        {comments.length > 0 && (
          <div className="panel-card px-4 py-2.5 flex items-center gap-2.5">
            <span className="text-[12px] text-[#555] font-mono">#</span>
            <span className="text-[12px] text-[#888]">
              <span className="text-white font-semibold">{comments.length}</span> comment{comments.length !== 1 ? 's' : ''}
            </span>
          </div>
        )}
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-3 px-4 py-3 bg-indigo-500/5 border border-indigo-500/15 rounded-lg">
        <Info size={14} className="text-indigo-400 flex-shrink-0 mt-0.5" />
        <p className="text-[12px] text-[#888]">
          Crontab entries for the user running this panel. Format:{' '}
          <span className="font-mono text-indigo-400">minute hour day month weekday command</span>
        </p>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="panel-card p-4">
              <div className="skeleton h-4 w-32 mb-2 rounded" />
              <div className="skeleton h-3 w-20 mb-2 rounded" />
              <div className="skeleton h-3 w-64 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && jobEntries.length === 0 && (
        <div className="panel-card p-12 text-center">
          <Clock size={40} className="text-[#1e1e1e] mx-auto mb-3" />
          <p className="text-[13px] text-[#444]">No cron jobs configured</p>
          <p className="text-[11px] text-[#333] mt-1 mb-4">Scheduled tasks will appear here</p>
          <button onClick={() => setShowAdd(true)} className="btn btn-ghost btn-sm">
            <Plus size={12} /> Add your first job
          </button>
        </div>
      )}

      {/* Job cards */}
      {!isLoading && jobEntries.length > 0 && (
        <div className="space-y-3">
          {jobEntries.map(job => (
            <JobCard
              key={job.id}
              job={job}
              onDelete={id => deleteMut.mutate(id)}
            />
          ))}
        </div>
      )}

      {/* Comment lines */}
      {!isLoading && comments.length > 0 && (
        <div>
          <div className="text-[11px] font-medium text-[#444] uppercase tracking-wider mb-2 flex items-center gap-2">
            <span className="font-mono">#</span> Comment lines
          </div>
          <div className="panel-card divide-y divide-[#0f0f0f]">
            {comments.map(c => (
              <div key={c.id} className="px-4 py-2.5 flex items-center justify-between group">
                <span className="text-[12px] font-mono text-[#333] italic truncate">{c.raw}</span>
                <button
                  onClick={() => copyToClipboard(c.raw)}
                  className="btn btn-ghost btn-icon btn-sm opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Copy"
                >
                  <Copy size={11} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add modal */}
      {showAdd && <AddJobModal onClose={() => setShowAdd(false)} />}
    </div>
  )
}
