import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Database, Table2, Play, Trash2, Plus, Download,
  ChevronRight, RefreshCw, AlertTriangle
} from 'lucide-react'
import { api } from '../lib/api'
import Modal from '../components/Modal'

// ── PostgreSQL explorer (embedded component) ─────────────────────────────────
function PgExplorer() {
  const [selectedDb, setSelectedDb] = useState<string | null>(null)
  const [selectedTable, setSelectedTable] = useState<{ schema: string; name: string } | null>(null)
  const [page, setPage] = useState(1)
  const [sql, setSql] = useState('')
  const [queryResult, setQueryResult] = useState<{ rows?: unknown[]; rowCount?: number; elapsed?: number; error?: string } | null>(null)
  const [queryRunning, setQueryRunning] = useState(false)

  const { data: dbs, isLoading } = useQuery({
    queryKey: ['pg-databases'],
    queryFn: () => api.get('/databases/pg'),
  })

  const { data: tables } = useQuery({
    queryKey: ['pg-tables', selectedDb],
    queryFn: () => api.get(`/databases/pg/${selectedDb}/tables`),
    enabled: !!selectedDb,
  })

  const { data: tableData } = useQuery({
    queryKey: ['pg-table-data', selectedDb, selectedTable, page],
    queryFn: () => api.get(`/databases/pg/${selectedDb}/tables/${selectedTable!.schema}/${selectedTable!.name}/data?page=${page}&limit=50`),
    enabled: !!selectedDb && !!selectedTable,
  })

  async function runQuery() {
    if (!sql.trim() || !selectedDb) return
    setQueryRunning(true)
    setQueryResult(null)
    try {
      const result = await api.post(`/databases/pg/${selectedDb}/query`, { sql })
      setQueryResult(result)
    } catch (err: unknown) {
      setQueryResult({ error: (err as Error).message })
    } finally {
      setQueryRunning(false)
    }
  }

  return (
    <div className="flex gap-4 h-full">
      {/* DB list */}
      <div className="w-56 flex-shrink-0 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-white">PostgreSQL</h2>
        </div>
        <div className="panel-card flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="p-4 text-[#444] text-xs">Connecting...</div>
          ) : (
            <div className="p-1.5 space-y-0.5">
              {(dbs || []).map((db: { name: string; sizeHuman: string }) => (
                <button key={db.name} onClick={() => { setSelectedDb(db.name); setSelectedTable(null) }}
                  className={`w-full text-left px-3 py-2 rounded-md transition-all ${selectedDb === db.name ? 'bg-indigo-500/10 text-indigo-400' : 'text-[#666] hover:text-[#ccc] hover:bg-[#141414]'}`}>
                  <div className="flex items-center gap-2">
                    <Database size={12} className={selectedDb === db.name ? 'text-indigo-400' : 'text-[#444]'} />
                    <span className="text-[12px] font-medium truncate">{db.name}</span>
                  </div>
                  <div className="text-[10px] text-[#444] mt-0.5 pl-5">{db.sizeHuman}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tables */}
      <div className="w-48 flex-shrink-0 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <ChevronRight size={12} className="text-[#444]" />
          <h2 className="text-[13px] font-semibold text-white truncate">{selectedDb || 'Tables'}</h2>
          {selectedDb && (
            <a href={`/api/databases/pg/${selectedDb}/export`} className="ml-auto btn btn-ghost btn-icon btn-sm" title="Export SQL">
              <Download size={12} />
            </a>
          )}
        </div>
        <div className="panel-card flex-1 overflow-y-auto">
          {!selectedDb ? (
            <div className="p-4 text-center text-[12px] text-[#444]">Select a database</div>
          ) : (
            <div className="p-1.5 space-y-0.5">
              {(tables || []).map((t: { name: string; schema: string; rowCount: number | null; sizeHuman: string }) => (
                <button key={`${t.schema}.${t.name}`}
                  onClick={() => { setSelectedTable({ schema: t.schema, name: t.name }); setPage(1); setQueryResult(null) }}
                  className={`w-full text-left px-3 py-2 rounded-md transition-all ${selectedTable?.name === t.name && selectedTable?.schema === t.schema ? 'bg-indigo-500/10 text-indigo-400' : 'text-[#666] hover:text-[#ccc] hover:bg-[#141414]'}`}>
                  <div className="flex items-center gap-2">
                    <Table2 size={11} className={selectedTable?.name === t.name ? 'text-indigo-400' : 'text-[#444]'} />
                    <span className="text-[12px] truncate">{t.name}</span>
                  </div>
                  <div className="text-[10px] text-[#444] mt-0.5 pl-5">
                    {t.rowCount == null ? '— rows' : `${Number(t.rowCount).toLocaleString()} rows`} · {t.sizeHuman}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Data + Query */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        {selectedDb && (
          <div className="panel-card p-3 flex-shrink-0">
            <div className="flex gap-2">
              <textarea className="flex-1 bg-[#0a0a0a] border border-[#1e1e1e] rounded-md p-3 font-mono text-[12px] text-[#ccc] h-20 resize-none focus:outline-none focus:border-indigo-500"
                placeholder={`SELECT * FROM ${selectedTable ? `"${selectedTable.schema}"."${selectedTable.name}"` : 'table'} LIMIT 10;`}
                value={sql} onChange={e => setSql(e.target.value)}
                onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runQuery() } }} />
              <button onClick={runQuery} disabled={queryRunning || !sql.trim()} className="btn btn-primary flex-shrink-0 self-end">
                {queryRunning ? <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Play size={13} />}
                Run
              </button>
            </div>
            <div className="text-[10px] text-[#333] mt-1.5">Ctrl+Enter to run</div>
          </div>
        )}

        {queryResult && (
          <div className="panel-card overflow-hidden flex-shrink-0">
            {queryResult.error ? (
              <div className="p-3 flex items-center gap-2 text-red-400 text-[12px]"><AlertTriangle size={13} /> {queryResult.error}</div>
            ) : queryResult.rows ? (
              <div>
                <div className="px-3 py-2 border-b border-[#1e1e1e] text-[11px] text-[#555]">{queryResult.rows.length} rows · {queryResult.elapsed}ms</div>
                <div className="overflow-auto max-h-48">
                  <table className="w-full text-[11px]">
                    <thead><tr className="border-b border-[#1e1e1e]">
                      {queryResult.rows.length > 0 && Object.keys(queryResult.rows[0] as object).map(k => (
                        <th key={k} className="text-left px-3 py-1.5 text-[#555] font-medium whitespace-nowrap">{k}</th>
                      ))}
                    </tr></thead>
                    <tbody>{queryResult.rows.map((row, i) => (
                      <tr key={i} className="border-b border-[#111] hover:bg-[#141414]">
                        {Object.values(row as object).map((v: unknown, j) => (
                          <td key={j} className="px-3 py-1.5 text-[#888] font-mono whitespace-nowrap max-w-[200px] truncate">
                            {v === null ? <span className="text-[#444]">NULL</span> : String(v)}
                          </td>
                        ))}
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="px-3 py-2 text-[12px] text-emerald-400">✓ {queryResult.rowCount} row(s) affected · {queryResult.elapsed}ms</div>
            )}
          </div>
        )}

        {selectedTable && tableData && !queryResult && (
          <div className="panel-card flex-1 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#1e1e1e] flex-shrink-0">
              <span className="text-[12px] font-medium text-white font-mono">{selectedTable.schema}.{selectedTable.name}</span>
              <span className="text-[11px] text-[#555]">{((page-1)*50)+1}–{Math.min(page*50, tableData.total)} of {tableData.total?.toLocaleString()} rows</span>
            </div>
            <div className="flex-1 overflow-auto">
              <table className="w-full text-[11px]">
                <thead className="sticky top-0 bg-[#0f0f0f]"><tr className="border-b border-[#1e1e1e]">
                  {tableData.columns?.map((col: { name: string; type: string }) => (
                    <th key={col.name} className="text-left px-3 py-2 text-[#555] font-medium whitespace-nowrap">
                      <span>{col.name}</span>
                      <div className="text-[9px] text-[#333] font-mono font-normal">{col.type}</div>
                    </th>
                  ))}
                </tr></thead>
                <tbody>{tableData.rows?.map((row: Record<string, unknown>, i: number) => (
                  <tr key={i} className="border-b border-[#111] hover:bg-[#111]">
                    {Object.values(row).map((v, j) => (
                      <td key={j} className="px-3 py-1.5 text-[#888] font-mono whitespace-nowrap max-w-[200px] truncate">
                        {v === null ? <span className="text-[#333]">NULL</span> : String(v)}
                      </td>
                    ))}
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-4 py-2 border-t border-[#1e1e1e] flex-shrink-0">
              <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page===1} className="btn btn-ghost btn-sm">← Prev</button>
              <span className="text-[11px] text-[#555]">Page {page} of {Math.ceil(tableData.total/50)}</span>
              <button onClick={() => setPage(p => p+1)} disabled={page*50>=tableData.total} className="btn btn-ghost btn-sm">Next →</button>
            </div>
          </div>
        )}

        {!selectedDb && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <Database size={40} className="text-[#1e1e1e] mx-auto mb-3" />
              <p className="text-[13px] text-[#444]">Select a database to get started</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function formatBytes(b: number) {
  if (!b) return '0 B'
  if (b < 1024) return `${b} B`
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1048576).toFixed(1)} MB`
}

export default function DatabasesPage() {
  const qc = useQueryClient()
  const [engine, setEngine] = useState<'mysql' | 'pg'>('mysql')
  const [selectedDb, setSelectedDb] = useState<string | null>(null)
  const [selectedTable, setSelectedTable] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [sql, setSql] = useState('')
  const [queryResult, setQueryResult] = useState<{ rows?: unknown[]; affectedRows?: number; elapsed?: number; error?: string } | null>(null)
  const [queryRunning, setQueryRunning] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [newDbName, setNewDbName] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)

  const { data: databases, isLoading, refetch } = useQuery({
    queryKey: ['databases'],
    queryFn: () => api.get('/databases'),
  })

  const { data: tables } = useQuery({
    queryKey: ['db-tables', selectedDb],
    queryFn: () => api.get(`/databases/${selectedDb}/tables`),
    enabled: !!selectedDb,
  })

  const { data: tableDataRaw, isLoading: tableDataLoading } = useQuery({
    queryKey: ['db-table-data', selectedDb, selectedTable, page],
    queryFn: () => api.get(`/databases/${selectedDb}/tables/${selectedTable}/data?page=${page}&limit=50`),
    enabled: !!selectedDb && !!selectedTable,
    placeholderData: (prev: unknown) => prev,
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tableData = tableDataRaw as any

  const createMutation = useMutation({
    mutationFn: () => api.post('/databases', { name: newDbName }),
    onSuccess: () => {
      toast.success(`Database '${newDbName}' created`)
      setShowCreate(false)
      setNewDbName('')
      qc.invalidateQueries({ queryKey: ['databases'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (db: string) => api.delete(`/databases/${db}`),
    onSuccess: (_, db) => {
      toast.success(`Database '${db}' dropped`)
      if (selectedDb === db) { setSelectedDb(null); setSelectedTable(null) }
      setDeleteConfirm(null)
      qc.invalidateQueries({ queryKey: ['databases'] })
    },
  })

  async function runQuery() {
    if (!sql.trim() || !selectedDb) return
    setQueryRunning(true)
    setQueryResult(null)
    try {
      const result = await api.post(`/databases/${selectedDb}/query`, { sql })
      setQueryResult(result)
    } catch (err: unknown) {
      setQueryResult({ error: (err as Error).message })
    } finally {
      setQueryRunning(false)
    }
  }

  if (engine === 'pg') {
    return (
      <div className="flex flex-col h-[calc(100vh-120px)] animate-fade-in p-1">
        <div className="flex items-center gap-2 mb-4">
          <div className="flex rounded-lg overflow-hidden border border-[#1e1e1e] text-xs">
            <button onClick={() => setEngine('mysql')} className="px-3 py-1.5 bg-[#141414] text-[#555] hover:text-white transition-colors">MySQL</button>
            <button className="px-3 py-1.5 bg-indigo-600 text-white">PostgreSQL</button>
          </div>
        </div>
        <div className="flex-1 min-h-0">
          <PgExplorer />
        </div>
      </div>
    )
  }

  return (
    <div className="flex gap-4 h-[calc(100vh-120px)] animate-fade-in">
      {/* Left: DB list */}
      <div className="w-56 flex-shrink-0 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-[13px] font-semibold text-white">Databases</h1>
            <div className="flex rounded-lg overflow-hidden border border-[#1e1e1e] text-xs">
              <button className="px-3 py-1 bg-indigo-600 text-white">MySQL</button>
              <button onClick={() => setEngine('pg')} className="px-3 py-1 bg-[#141414] text-[#555] hover:text-white transition-colors">PostgreSQL</button>
            </div>
          </div>
          <div className="flex gap-1">
            <button onClick={() => setShowCreate(true)} className="btn btn-ghost btn-icon btn-sm" title="Create DB">
              <Plus size={13} />
            </button>
            <button onClick={() => refetch()} className="btn btn-ghost btn-icon btn-sm">
              <RefreshCw size={13} />
            </button>
          </div>
        </div>

        <div className="panel-card flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-8 w-full rounded" />)}
            </div>
          ) : (
            <div className="p-1.5 space-y-0.5">
              {databases?.map((db: { name: string; tableCount: number; size: number }) => (
                <button
                  key={db.name}
                  onClick={() => { setSelectedDb(db.name); setSelectedTable(null); setPage(1) }}
                  className={`w-full text-left px-3 py-2 rounded-md transition-all ${
                    selectedDb === db.name
                      ? 'bg-indigo-500/10 text-indigo-400'
                      : 'text-[#666] hover:text-[#ccc] hover:bg-[#141414]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Database size={12} className={selectedDb === db.name ? 'text-indigo-400' : 'text-[#444]'} />
                    <span className="text-[12px] font-medium truncate">{db.name}</span>
                  </div>
                  <div className="text-[10px] text-[#444] mt-0.5 pl-5">
                    {db.tableCount} tables · {formatBytes(db.size)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Middle: Tables list */}
      <div className="w-48 flex-shrink-0 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <ChevronRight size={12} className="text-[#444]" />
          <h2 className="text-[13px] font-semibold text-white truncate">{selectedDb || 'Tables'}</h2>
          {selectedDb && (
            <a
              href={`/api/databases/${selectedDb}/export`}
              className="ml-auto btn btn-ghost btn-icon btn-sm"
              title="Export SQL"
            >
              <Download size={12} />
            </a>
          )}
        </div>

        <div className="panel-card flex-1 overflow-y-auto">
          {!selectedDb ? (
            <div className="p-4 text-center text-[12px] text-[#444]">Select a database</div>
          ) : (
            <div className="p-1.5 space-y-0.5">
              {tables?.map((t: { name: string; rowCount: number; size: number }) => (
                <button
                  key={t.name}
                  onClick={() => { setSelectedTable(t.name); setPage(1); setQueryResult(null) }}
                  className={`w-full text-left px-3 py-2 rounded-md transition-all ${
                    selectedTable === t.name
                      ? 'bg-indigo-500/10 text-indigo-400'
                      : 'text-[#666] hover:text-[#ccc] hover:bg-[#141414]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Table2 size={11} className={selectedTable === t.name ? 'text-indigo-400' : 'text-[#444]'} />
                    <span className="text-[12px] truncate">{t.name}</span>
                  </div>
                  <div className="text-[10px] text-[#444] mt-0.5 pl-5">
                    {t.rowCount?.toLocaleString()} rows
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Data + Query */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        {/* SQL Editor */}
        {selectedDb && (
          <div className="panel-card p-3 flex-shrink-0">
            <div className="flex gap-2">
              <textarea
                className="flex-1 bg-[#0a0a0a] border border-[#1e1e1e] rounded-md p-3 font-mono text-[12px] text-[#ccc] h-20 resize-none focus:outline-none focus:border-indigo-500"
                placeholder={`SELECT * FROM ${selectedTable || 'table'} LIMIT 10;`}
                value={sql}
                onChange={e => setSql(e.target.value)}
                onKeyDown={e => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runQuery() }
                }}
              />
              <button
                onClick={runQuery}
                disabled={queryRunning || !sql.trim()}
                className="btn btn-primary flex-shrink-0 self-end"
              >
                {queryRunning
                  ? <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  : <Play size={13} />}
                Run
              </button>
            </div>
            <div className="text-[10px] text-[#333] mt-1.5">Ctrl+Enter to run</div>
          </div>
        )}

        {/* Query result */}
        {queryResult && (
          <div className="panel-card overflow-hidden flex-shrink-0">
            <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#1a1a1a]">
              <span className="text-[10px] text-[#444]">Query result</span>
              <button onClick={() => setQueryResult(null)} className="text-[10px] text-[#444] hover:text-[#999]">
                ✕ Close
              </button>
            </div>
            {queryResult.error ? (
              <div className="p-3 flex items-center gap-2 text-red-400 text-[12px]">
                <AlertTriangle size={13} /> {queryResult.error}
              </div>
            ) : queryResult.rows ? (
              <div>
                <div className="px-3 py-2 border-b border-[#1e1e1e] text-[11px] text-[#555]">
                  {queryResult.rows.length} rows · {queryResult.elapsed}ms
                </div>
                <div className="overflow-auto max-h-48">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="border-b border-[#1e1e1e]">
                        {queryResult.rows.length > 0 && Object.keys(queryResult.rows[0] as object).map(k => (
                          <th key={k} className="text-left px-3 py-1.5 text-[#555] font-medium whitespace-nowrap">{k}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {queryResult.rows.map((row, i) => (
                        <tr key={i} className="border-b border-[#111] hover:bg-[#141414]">
                          {Object.values(row as Record<string, unknown>).map((v, j) => (
                            <td key={j} className="px-3 py-1.5 text-[#888] font-mono whitespace-nowrap max-w-[200px] truncate">
                              {v === null ? <span className="text-[#444]">NULL</span> : String(v as string)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="px-3 py-2 text-[12px] text-emerald-400">
                ✓ {queryResult.affectedRows} row(s) affected · {queryResult.elapsed}ms
              </div>
            )}
          </div>
        )}

        {/* Table data loading */}
        {selectedTable && tableDataLoading && !tableData && !queryResult && (
          <div className="panel-card flex-1 flex items-center justify-center">
            <div className="flex items-center gap-2 text-[#444] text-[12px]">
              <div className="w-4 h-4 border-2 border-[#333] border-t-indigo-500 rounded-full animate-spin" />
              Loading {selectedTable}…
            </div>
          </div>
        )}

        {/* Table data */}
        {selectedTable && tableData && !queryResult && (
          <div className="panel-card flex-1 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#1e1e1e] flex-shrink-0">
              <span className="text-[12px] font-medium text-white font-mono">{selectedDb}.{selectedTable}</span>
              <span className="text-[11px] text-[#555]">
                {((page - 1) * 50) + 1}–{Math.min(page * 50, tableData.total)} of {tableData.total?.toLocaleString()} rows
              </span>
            </div>
            <div className="flex-1 overflow-auto">
              <table className="w-full text-[11px]">
                <thead className="sticky top-0 bg-[#0f0f0f]">
                  <tr className="border-b border-[#1e1e1e]">
                    {tableData.columns?.map((col: { name: string; type: string; key: string }) => (
                      <th key={col.name} className="text-left px-3 py-2 text-[#555] font-medium whitespace-nowrap">
                        <span>{col.name}</span>
                        {col.key === 'PRI' && <span className="ml-1 text-amber-400 text-[9px]">PK</span>}
                        <div className="text-[9px] text-[#333] font-mono font-normal">{col.type}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tableData.rows?.map((row: Record<string, unknown>, i: number) => (
                    <tr key={i} className="border-b border-[#111] hover:bg-[#111]">
                      {Object.values(row).map((v, j) => (
                        <td key={j} className="px-3 py-1.5 text-[#888] font-mono whitespace-nowrap max-w-[200px] truncate">
                          {v === null ? <span className="text-[#333]">NULL</span> : String(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-4 py-2 border-t border-[#1e1e1e] flex-shrink-0">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn btn-ghost btn-sm">← Prev</button>
              <span className="text-[11px] text-[#555]">Page {page} of {Math.ceil(tableData.total / 50)}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page * 50 >= tableData.total} className="btn btn-ghost btn-sm">Next →</button>
            </div>
          </div>
        )}

        {!selectedDb && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <Database size={40} className="text-[#1e1e1e] mx-auto mb-3" />
              <p className="text-[13px] text-[#444]">Select a database to get started</p>
            </div>
          </div>
        )}
      </div>

      {/* Create DB modal */}
      {showCreate && (
        <Modal title="Create Database" onClose={() => setShowCreate(false)}>
          <div className="space-y-4">
            <div>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">Database name</label>
              <input autoFocus className="input-base" placeholder="my_database" value={newDbName}
                onChange={e => setNewDbName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && createMutation.mutate()} />
              <p className="text-[11px] text-[#444] mt-1">Only letters, numbers, and underscores</p>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowCreate(false)} className="btn btn-ghost">Cancel</button>
              <button onClick={() => createMutation.mutate()} disabled={!newDbName.trim() || createMutation.isPending} className="btn btn-primary">
                {createMutation.isPending ? 'Creating...' : 'Create Database'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <Modal title="Drop Database" onClose={() => setDeleteConfirm(null)}>
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3 bg-red-500/5 border border-red-500/15 rounded-lg">
              <AlertTriangle size={16} className="text-red-400 flex-shrink-0 mt-0.5" />
              <div className="text-[12px] text-[#ccc]">
                This will permanently delete <span className="font-mono text-red-400">{deleteConfirm}</span> and all its data. This cannot be undone.
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleteConfirm(null)} className="btn btn-ghost">Cancel</button>
              <button onClick={() => deleteMutation.mutate(deleteConfirm!)} className="btn btn-danger">
                {deleteMutation.isPending ? 'Dropping...' : 'Drop Database'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
