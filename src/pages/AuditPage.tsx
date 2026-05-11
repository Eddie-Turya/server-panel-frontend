import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { toast } from 'sonner'
import { RefreshCw, Trash2, Search, Filter } from 'lucide-react'

interface AuditEntry {
  ts: string
  ip: string
  user: string
  method: string
  path: string
  status: number
  ms: number
  body?: Record<string, unknown>
}

const METHOD_COLORS: Record<string, string> = {
  GET: 'text-blue-400',
  POST: 'text-emerald-400',
  PUT: 'text-amber-400',
  PATCH: 'text-orange-400',
  DELETE: 'text-red-400',
}

const STATUS_COLOR = (s: number) => {
  if (s < 300) return 'text-emerald-400'
  if (s < 400) return 'text-amber-400'
  return 'text-red-400'
}

export default function AuditPage() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [methodFilter, setMethodFilter] = useState('')
  const [page, setPage] = useState(1)

  const params = new URLSearchParams({
    page: String(page),
    limit: '100',
    ...(search ? { search } : {}),
    ...(methodFilter ? { method: methodFilter } : {}),
  })

  const { data, isLoading } = useQuery({
    queryKey: ['audit', page, search, methodFilter],
    queryFn: () => api.get(`/audit?${params}`),
    refetchInterval: 10000,
  })

  const clearMutation = useMutation({
    mutationFn: () => api.delete('/audit'),
    onSuccess: () => {
      toast.success('Audit log cleared')
      qc.invalidateQueries({ queryKey: ['audit'] })
    },
  })

  const entries: AuditEntry[] = data?.entries || []
  const total: number = data?.total || 0

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">Audit Log</h1>
          <p className="text-sm text-[#555] mt-0.5">Every panel action — who did what and when</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => qc.invalidateQueries({ queryKey: ['audit'] })}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#141414] border border-[#1e1e1e] text-[#666] hover:text-white text-xs transition-colors"
          >
            <RefreshCw size={12} />
            Refresh
          </button>
          <button
            onClick={() => { if (confirm('Clear entire audit log?')) clearMutation.mutate() }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#141414] border border-[#1e1e1e] text-[#666] hover:text-red-400 text-xs transition-colors"
          >
            <Trash2 size={12} />
            Clear
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#444]" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            placeholder="Search path, user, body..."
            className="w-full bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#aaa] placeholder:text-[#444] focus:outline-none focus:border-indigo-500/50"
          />
        </div>
        <select
          value={methodFilter}
          onChange={e => { setMethodFilter(e.target.value); setPage(1) }}
          className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg px-3 py-1.5 text-xs text-[#aaa] focus:outline-none"
        >
          <option value="">All methods</option>
          {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(m => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <span className="text-xs text-[#444]">{total.toLocaleString()} entries</span>
      </div>

      {/* Log table */}
      <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-xl overflow-hidden">
        <div className="grid grid-cols-[160px_60px_200px_1fr_60px_50px] text-[10px] text-[#444] px-4 py-2 border-b border-[#1a1a1a] uppercase tracking-wider">
          <span>Time</span>
          <span>Method</span>
          <span>Path</span>
          <span>User / IP</span>
          <span>Status</span>
          <span>ms</span>
        </div>

        {isLoading ? (
          <div className="px-4 py-6 text-[#444] text-sm">Loading...</div>
        ) : entries.length === 0 ? (
          <div className="px-4 py-6 text-[#444] text-sm">No audit entries found</div>
        ) : (
          <div className="divide-y divide-[#0f0f0f] font-mono">
            {entries.map((e, i) => (
              <div
                key={i}
                className="grid grid-cols-[160px_60px_200px_1fr_60px_50px] items-center px-4 py-1.5 hover:bg-[#111] text-xs"
              >
                <span className="text-[#444]">{new Date(e.ts).toLocaleString()}</span>
                <span className={METHOD_COLORS[e.method] || 'text-[#666]'}>{e.method}</span>
                <span className="text-[#888] truncate" title={e.path}>{e.path}</span>
                <div className="min-w-0">
                  <span className="text-[#666] truncate block">{e.user}</span>
                  <span className="text-[#3a3a3a] text-[10px]">{e.ip}</span>
                </div>
                <span className={STATUS_COLOR(e.status)}>{e.status}</span>
                <span className="text-[#444]">{e.ms}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {total > 100 && (
        <div className="flex items-center justify-between text-xs text-[#444]">
          <span>Page {page} of {Math.ceil(total / 100)}</span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage(p => p - 1)}
              className="px-3 py-1 rounded-md bg-[#141414] border border-[#1e1e1e] disabled:opacity-30 hover:text-white transition-colors"
            >
              Previous
            </button>
            <button
              disabled={page >= Math.ceil(total / 100)}
              onClick={() => setPage(p => p + 1)}
              className="px-3 py-1 rounded-md bg-[#141414] border border-[#1e1e1e] disabled:opacity-30 hover:text-white transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
