import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { toast } from 'sonner'
import { HardDrive, Download, Trash2, Plus, Cloud, RefreshCw, Database } from 'lucide-react'

interface Backup {
  name: string
  size: number
  sizeHuman: string
  created: string
  mtime: string
}

// Databases shown as quick-backup targets. Override with:
//   VITE_MYSQL_DBS="db1,db2"  VITE_PG_DBS="dbA,dbB"
const MYSQL_DBS = (import.meta.env.VITE_MYSQL_DBS || '').split(',').filter(Boolean)
const PG_DBS    = (import.meta.env.VITE_PG_DBS    || '').split(',').filter(Boolean)

export default function BackupsPage() {
  const qc = useQueryClient()
  const [offsiteOutput, setOffsiteOutput] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['backups'],
    queryFn: () => api.get('/backups'),
    refetchInterval: 15000,
  })

  const { data: offsiteStatus } = useQuery({
    queryKey: ['backups-offsite-status'],
    queryFn: () => api.get('/backups/offsite/status'),
  })

  const dumpMysql = useMutation({
    mutationFn: (db: string) => api.post(`/backups/mysql/${db}`),
    onSuccess: (res: { filename: string; sizeHuman: string }) => {
      toast.success(`Backup created: ${res.filename} (${res.sizeHuman})`)
      qc.invalidateQueries({ queryKey: ['backups'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const dumpPg = useMutation({
    mutationFn: (db: string) => api.post(`/backups/pg/${db}`),
    onSuccess: (res: { filename: string; sizeHuman: string }) => {
      toast.success(`Backup created: ${res.filename} (${res.sizeHuman})`)
      qc.invalidateQueries({ queryKey: ['backups'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const deleteMutation = useMutation({
    mutationFn: (filename: string) => api.delete(`/backups/${filename}`),
    onSuccess: () => {
      toast.success('Backup deleted')
      qc.invalidateQueries({ queryKey: ['backups'] })
    },
  })

  const offsiteMutation = useMutation({
    mutationFn: () => api.post('/backups/offsite'),
    onSuccess: (res: { message: string; output: string }) => {
      toast.success('Offsite sync complete')
      setOffsiteOutput(res.output)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const backups: Backup[] = data?.backups || []

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">Backups</h1>
          <p className="text-sm text-[#555] mt-0.5">One-click DB dumps + offsite sync to Backblaze B2</p>
        </div>
        <button
          onClick={() => qc.invalidateQueries({ queryKey: ['backups'] })}
          className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#141414] border border-[#1e1e1e] text-[#666] hover:text-white text-xs transition-colors"
        >
          <RefreshCw size={12} />
          Refresh
        </button>
      </div>

      {/* Create backups */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Database size={14} className="text-amber-400" />
            <span className="text-sm font-medium text-white">MySQL</span>
          </div>
          <div className="space-y-2">
            {MYSQL_DBS.map(db => (
              <button
                key={db}
                onClick={() => dumpMysql.mutate(db)}
                disabled={dumpMysql.isPending}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#141414] hover:bg-[#1a1a1a] text-sm text-[#aaa] hover:text-white transition-colors disabled:opacity-50"
              >
                <span className="font-mono text-xs">{db}</span>
                <div className="flex items-center gap-1.5 text-xs text-[#555]">
                  <Plus size={11} />
                  Dump
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Database size={14} className="text-blue-400" />
            <span className="text-sm font-medium text-white">PostgreSQL</span>
          </div>
          <div className="space-y-2">
            {PG_DBS.map(db => (
              <button
                key={db}
                onClick={() => dumpPg.mutate(db)}
                disabled={dumpPg.isPending}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#141414] hover:bg-[#1a1a1a] text-sm text-[#aaa] hover:text-white transition-colors disabled:opacity-50"
              >
                <span className="font-mono text-xs">{db}</span>
                <div className="flex items-center gap-1.5 text-xs text-[#555]">
                  <Plus size={11} />
                  Dump
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Offsite sync */}
      <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Cloud size={14} className="text-indigo-400" />
            <span className="text-sm font-medium text-white">Offsite Sync (rclone → Backblaze B2)</span>
          </div>
          <div className="flex items-center gap-3">
            {offsiteStatus && (
              <span className={`text-xs ${offsiteStatus.installed ? 'text-emerald-400' : 'text-red-400'}`}>
                {offsiteStatus.installed ? '● rclone installed' : '● rclone not installed'}
              </span>
            )}
            <button
              onClick={() => offsiteMutation.mutate()}
              disabled={offsiteMutation.isPending || !offsiteStatus?.installed}
              className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-xs disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Cloud size={12} />
              {offsiteMutation.isPending ? 'Syncing...' : 'Sync now'}
            </button>
          </div>
        </div>
        {offsiteStatus && !offsiteStatus.installed && (
          <div className="mt-2 text-xs text-[#555] font-mono bg-[#0a0a0a] rounded-lg p-3">
            curl https://rclone.org/install.sh | sudo bash
            <br />
            rclone config  # choose Backblaze B2, name it "b2"
          </div>
        )}
        {offsiteStatus?.remotes?.length > 0 && (
          <div className="mt-2 text-xs text-[#444]">
            Configured remotes: {offsiteStatus.remotes.join(', ')}
          </div>
        )}
        {offsiteOutput && (
          <pre className="mt-3 text-[11px] text-[#666] bg-[#0a0a0a] rounded-lg p-3 max-h-32 overflow-y-auto font-mono">
            {offsiteOutput}
          </pre>
        )}
      </div>

      {/* Backup list */}
      <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-[#1a1a1a] flex items-center justify-between">
          <span className="text-sm font-medium text-white">Backup Files</span>
          <span className="text-xs text-[#444]">{data?.dir}</span>
        </div>

        {isLoading ? (
          <div className="px-5 py-6 text-[#444] text-sm">Loading...</div>
        ) : backups.length === 0 ? (
          <div className="px-5 py-6 text-[#444] text-sm">No backups yet — create one above</div>
        ) : (
          <div className="divide-y divide-[#141414]">
            {backups.map(b => (
              <div key={b.name} className="flex items-center justify-between px-5 py-3 hover:bg-[#111] group">
                <div className="flex items-center gap-3 min-w-0">
                  <HardDrive size={14} className="text-[#444] flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-mono text-[#aaa] truncate">{b.name}</div>
                    <div className="text-xs text-[#444] mt-0.5">
                      {b.sizeHuman} · {new Date(b.mtime).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <a
                    href={`/api/backups/${b.name}/download`}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#141414] hover:bg-[#1e1e1e] text-[#666] hover:text-white text-xs transition-colors"
                  >
                    <Download size={11} />
                    Download
                  </a>
                  <button
                    onClick={() => {
                      if (confirm(`Delete ${b.name}?`)) deleteMutation.mutate(b.name)
                    }}
                    className="p-1.5 rounded-md hover:bg-red-500/10 text-[#444] hover:text-red-400 transition-colors"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
