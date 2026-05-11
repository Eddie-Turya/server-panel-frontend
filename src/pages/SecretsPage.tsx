import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { toast } from 'sonner'
import { Eye, EyeOff, Save, RefreshCw, Plus, Trash2, ChevronDown, ChevronRight } from 'lucide-react'

interface EnvEntry {
  type: 'entry' | 'comment'
  key?: string
  value?: string
  raw?: string
  masked?: boolean
}

interface ProjectMeta {
  name: string
  envPath: string
  exists: boolean
  mtime: string | null
}

export default function SecretsPage() {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<string | null>(null)
  const [reveal, setReveal] = useState(false)
  const [entries, setEntries] = useState<EnvEntry[]>([])
  const [dirty, setDirty] = useState(false)

  const { data: projects = [] } = useQuery<ProjectMeta[]>({
    queryKey: ['secrets'],
    queryFn: () => api.get('/secrets'),
  })

  const { isLoading: envLoading } = useQuery({
    queryKey: ['secrets', selected, reveal],
    queryFn: async () => {
      if (!selected) return null
      const data = await api.get(`/secrets/${selected}?reveal=${reveal ? 1 : 0}`)
      setEntries(data.entries)
      setDirty(false)
      return data
    },
    enabled: !!selected,
  })

  const saveMutation = useMutation({
    mutationFn: () => api.put(`/secrets/${selected}`, { entries }),
    onSuccess: () => {
      toast.success('Saved and reloaded process')
      setDirty(false)
      qc.invalidateQueries({ queryKey: ['secrets', selected] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const reloadMutation = useMutation({
    mutationFn: () => api.post(`/secrets/${selected}/reload`),
    onSuccess: () => toast.success('Process reloaded'),
    onError: (e: Error) => toast.error(e.message),
  })

  function updateEntry(i: number, field: 'key' | 'value', val: string) {
    setEntries(prev => prev.map((e, idx) => idx === i ? { ...e, [field]: val } : e))
    setDirty(true)
  }

  function removeEntry(i: number) {
    setEntries(prev => prev.filter((_, idx) => idx !== i))
    setDirty(true)
  }

  function addEntry() {
    setEntries(prev => [...prev, { type: 'entry', key: 'NEW_KEY', value: '' }])
    setDirty(true)
  }

  return (
    <div className="p-6 flex gap-6 h-full">
      {/* Left panel — project list */}
      <div className="w-56 flex-shrink-0">
        <div className="text-xs text-[#444] uppercase tracking-wider mb-3 px-1">Projects</div>
        <div className="space-y-1">
          {projects.map(p => (
            <button
              key={p.name}
              onClick={() => { setSelected(p.name); setReveal(false); setDirty(false) }}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors ${
                selected === p.name
                  ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                  : 'text-[#666] hover:text-[#ccc] hover:bg-[#141414]'
              }`}
            >
              <div className="font-medium">{p.name}</div>
              <div className="text-[10px] text-[#444] mt-0.5 truncate">{p.envPath}</div>
              {!p.exists && <div className="text-[10px] text-red-500/60 mt-0.5">file not found</div>}
            </button>
          ))}
        </div>
      </div>

      {/* Right panel — env editor */}
      <div className="flex-1 min-w-0">
        {!selected ? (
          <div className="flex items-center justify-center h-48 text-[#444] text-sm">
            Select a project to view its .env file
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">{selected}</h2>
                <div className="text-xs text-[#444] mt-0.5">{projects.find(p => p.name === selected)?.envPath}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setReveal(r => !r)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#141414] border border-[#1e1e1e] text-[#666] hover:text-white text-xs transition-colors"
                >
                  {reveal ? <EyeOff size={12} /> : <Eye size={12} />}
                  {reveal ? 'Hide' : 'Reveal'} secrets
                </button>
                <button
                  onClick={() => reloadMutation.mutate()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#141414] border border-[#1e1e1e] text-[#666] hover:text-white text-xs transition-colors"
                >
                  <RefreshCw size={12} />
                  Reload process
                </button>
                <button
                  onClick={() => saveMutation.mutate()}
                  disabled={!dirty || saveMutation.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-xs disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <Save size={12} />
                  {saveMutation.isPending ? 'Saving...' : 'Save & Reload'}
                </button>
              </div>
            </div>

            {dirty && (
              <div className="flex items-center gap-2 px-3 py-2 bg-amber-500/10 border border-amber-500/20 rounded-lg text-xs text-amber-400">
                Unsaved changes — click Save & Reload to apply
              </div>
            )}

            <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-xl overflow-hidden">
              <div className="grid grid-cols-[1fr_2fr_auto] text-[11px] text-[#444] px-4 py-2 border-b border-[#1a1a1a] uppercase tracking-wider">
                <span>Key</span><span>Value</span><span></span>
              </div>

              {envLoading ? (
                <div className="px-4 py-6 text-[#444] text-sm">Loading...</div>
              ) : (
                <div className="divide-y divide-[#141414]">
                  {entries.map((entry, i) => {
                    if (entry.type === 'comment') {
                      return (
                        <div key={i} className="px-4 py-1.5 text-xs text-[#3a3a3a] font-mono">
                          {entry.raw}
                        </div>
                      )
                    }
                    return (
                      <div key={i} className="grid grid-cols-[1fr_2fr_auto] items-center gap-3 px-4 py-1.5 hover:bg-[#111] group">
                        <input
                          value={entry.key || ''}
                          onChange={e => updateEntry(i, 'key', e.target.value)}
                          className="bg-transparent text-xs font-mono text-[#aaa] focus:text-white focus:outline-none w-full"
                          placeholder="KEY"
                        />
                        <input
                          value={entry.masked ? '••••••••' : (entry.value || '')}
                          onChange={e => { if (!entry.masked) updateEntry(i, 'value', e.target.value) }}
                          onFocus={e => { if (entry.masked) { setReveal(true) } }}
                          className="bg-transparent text-xs font-mono text-[#888] focus:text-white focus:outline-none w-full"
                          placeholder="value"
                          readOnly={entry.masked}
                        />
                        <button
                          onClick={() => removeEntry(i)}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/10 text-[#444] hover:text-red-400 transition-all"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="px-4 py-3 border-t border-[#1a1a1a]">
                <button
                  onClick={addEntry}
                  className="flex items-center gap-2 text-xs text-[#444] hover:text-indigo-400 transition-colors"
                >
                  <Plus size={13} />
                  Add variable
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
