import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Folder, File, Upload, Plus, Trash2, Download, Edit2,
  ChevronRight, Home, RefreshCw, FolderPlus, Save, X
} from 'lucide-react'
import { api } from '../lib/api'
import Modal from '../components/Modal'

function formatBytes(b: number) {
  if (!b) return '—'
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1024 / 1024).toFixed(1)} MB`
}

function formatDate(d: string) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function FilesPage() {
  const qc = useQueryClient()
  const [path, setPath] = useState('/home')
  const [editFile, setEditFile] = useState<{ path: string; content: string } | null>(null)
  const [newFolder, setNewFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [renaming, setRenaming] = useState<{ path: string; name: string } | null>(null)
  const [newName, setNewName] = useState('')

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['files', path],
    queryFn: () => api.get(`/files/list?path=${encodeURIComponent(path)}`),
  })

  const deleteMutation = useMutation({
    mutationFn: (p: string) => api.delete('/files/delete', { path: p }),
    onSuccess: () => { toast.success('Deleted'); qc.invalidateQueries({ queryKey: ['files', path] }) },
  })

  const mkdirMutation = useMutation({
    mutationFn: (name: string) => api.post('/files/mkdir', { path: `${path}/${name}` }),
    onSuccess: () => {
      toast.success('Folder created')
      setNewFolder(false)
      setNewFolderName('')
      qc.invalidateQueries({ queryKey: ['files', path] })
    },
  })

  const renameMutation = useMutation({
    mutationFn: ({ from, to }: { from: string; to: string }) => api.post('/files/rename', { from, to }),
    onSuccess: () => {
      toast.success('Renamed')
      setRenaming(null)
      qc.invalidateQueries({ queryKey: ['files', path] })
    },
  })

  const saveMutation = useMutation({
    mutationFn: ({ path: p, content }: { path: string; content: string }) =>
      api.post('/files/write', { path: p, content }),
    onSuccess: () => { toast.success('File saved'); setEditFile(null) },
  })

  function navigateTo(p: string) { setPath(p) }

  function buildBreadcrumbs() {
    const parts = path.split('/').filter(Boolean)
    const crumbs = [{ label: '/', path: '/' }]
    let acc = ''
    for (const p of parts) {
      acc += '/' + p
      crumbs.push({ label: p, path: acc })
    }
    return crumbs
  }

  async function openFile(filePath: string) {
    try {
      const data = await api.get(`/files/read?path=${encodeURIComponent(filePath)}`)
      setEditFile({ path: filePath, content: data.content })
    } catch {}
  }

  function handleItemClick(item: { type: string; path: string; name: string }) {
    if (item.type === 'directory') {
      navigateTo(item.path)
    } else {
      openFile(item.path)
    }
  }

  const crumbs = buildBreadcrumbs()

  return (
    <div className="space-y-4 h-full animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">File Manager</h1>
          <p className="text-[12px] text-[#555] mt-0.5">Browse and manage server files</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setNewFolder(true)} className="btn btn-ghost btn-sm">
            <FolderPlus size={13} /> New Folder
          </button>
          <button onClick={() => refetch()} className="btn btn-ghost btn-icon btn-sm">
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Breadcrumbs */}
      <div className="panel-card px-4 py-2.5 flex items-center gap-1 flex-wrap">
        <Home size={12} className="text-[#555]" />
        {crumbs.map((c, i) => (
          <span key={c.path} className="flex items-center gap-1">
            {i > 0 && <ChevronRight size={11} className="text-[#333]" />}
            <button
              onClick={() => navigateTo(c.path)}
              className={`text-[12px] hover:text-white transition-colors ${i === crumbs.length - 1 ? 'text-white' : 'text-[#555]'}`}
            >
              {c.label}
            </button>
          </span>
        ))}
      </div>

      {/* New folder inline */}
      {newFolder && (
        <div className="panel-card px-4 py-3 flex items-center gap-3">
          <Folder size={14} className="text-amber-400" />
          <input
            autoFocus
            className="input-base flex-1"
            placeholder="Folder name"
            value={newFolderName}
            onChange={e => setNewFolderName(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && newFolderName.trim()) mkdirMutation.mutate(newFolderName.trim())
              if (e.key === 'Escape') { setNewFolder(false); setNewFolderName('') }
            }}
          />
          <button onClick={() => mkdirMutation.mutate(newFolderName.trim())} className="btn btn-primary btn-sm">
            <Save size={12} /> Create
          </button>
          <button onClick={() => { setNewFolder(false); setNewFolderName('') }} className="btn btn-ghost btn-icon btn-sm">
            <X size={13} />
          </button>
        </div>
      )}

      {/* File list */}
      <div className="panel-card overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-[auto_1fr_100px_140px_100px] gap-4 px-4 py-2.5 border-b border-[#1e1e1e] text-[11px] font-medium text-[#444] uppercase tracking-wide">
          <span className="w-5" />
          <span>Name</span>
          <span className="text-right">Size</span>
          <span className="text-right">Modified</span>
          <span className="text-right">Actions</span>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-[#444] text-[13px]">Loading...</div>
        ) : !data?.items?.length ? (
          <div className="p-8 text-center text-[#444] text-[13px]">Empty directory</div>
        ) : (
          <div className="divide-y divide-[#111]">
            {/* Parent dir */}
            {data.parent && (
              <button
                onClick={() => navigateTo(data.parent)}
                className="w-full grid grid-cols-[auto_1fr_100px_140px_100px] gap-4 px-4 py-2.5 hover:bg-[#141414] transition-colors text-left"
              >
                <Folder size={14} className="text-[#555] mt-0.5" />
                <span className="text-[13px] text-[#666]">..</span>
                <span /><span /><span />
              </button>
            )}

            {data.items.map((item: { name: string; path: string; type: string; size: number; modified: string }) => (
              <div
                key={item.path}
                className="grid grid-cols-[auto_1fr_100px_140px_100px] gap-4 px-4 py-2.5 hover:bg-[#111] transition-colors group"
              >
                <div className="mt-0.5">
                  {item.type === 'directory'
                    ? <Folder size={14} className="text-amber-400" />
                    : <File size={14} className="text-[#555]" />}
                </div>

                <div className="min-w-0">
                  {renaming?.path === item.path ? (
                    <div className="flex items-center gap-2">
                      <input
                        autoFocus
                        className="input-base text-[12px] py-0.5"
                        value={newName}
                        onChange={e => setNewName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            const dir = item.path.substring(0, item.path.lastIndexOf('/'))
                            renameMutation.mutate({ from: item.path, to: `${dir}/${newName}` })
                          }
                          if (e.key === 'Escape') setRenaming(null)
                        }}
                      />
                      <button onClick={() => setRenaming(null)} className="text-[#555] hover:text-white"><X size={12} /></button>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleItemClick(item)}
                      className="text-[13px] text-[#ccc] hover:text-white transition-colors truncate text-left max-w-full"
                    >
                      {item.name}
                    </button>
                  )}
                </div>

                <div className="text-[12px] text-[#555] text-right self-center">{item.type === 'file' ? formatBytes(item.size) : '—'}</div>
                <div className="text-[11px] text-[#444] text-right self-center">{formatDate(item.modified)}</div>
                <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {item.type === 'file' && (
                    <a
                      href={`/api/files/download?path=${encodeURIComponent(item.path)}`}
                      className="btn btn-ghost btn-icon btn-sm"
                      title="Download"
                    >
                      <Download size={12} />
                    </a>
                  )}
                  <button
                    onClick={() => { setRenaming(item); setNewName(item.name) }}
                    className="btn btn-ghost btn-icon btn-sm"
                    title="Rename"
                  >
                    <Edit2 size={12} />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Delete "${item.name}"?`)) deleteMutation.mutate(item.path)
                    }}
                    className="btn btn-ghost btn-icon btn-sm text-red-500 hover:bg-red-500/10"
                    title="Delete"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Editor modal */}
      {editFile && (
        <Modal title={editFile.path.split('/').pop() || 'Edit File'} onClose={() => setEditFile(null)} width="max-w-4xl">
          <div className="space-y-3">
            <div className="text-[11px] text-[#555] font-mono">{editFile.path}</div>
            <textarea
              className="w-full bg-[#0a0a0a] border border-[#1e1e1e] rounded-md p-3 font-mono text-[12px] text-[#ccc] h-[60vh] resize-none focus:outline-none focus:border-indigo-500"
              value={editFile.content}
              onChange={e => setEditFile(f => f ? { ...f, content: e.target.value } : f)}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditFile(null)} className="btn btn-ghost">Cancel</button>
              <button
                onClick={() => saveMutation.mutate({ path: editFile.path, content: editFile.content })}
                disabled={saveMutation.isPending}
                className="btn btn-primary"
              >
                <Save size={13} /> {saveMutation.isPending ? 'Saving...' : 'Save File'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
