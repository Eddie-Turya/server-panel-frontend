import { useState, useEffect, useRef, useCallback } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ScrollText, Search, Trash2, Download, RefreshCw, Radio, Square } from 'lucide-react'
import { api } from '../lib/api'

const GROUP_COLORS: Record<string, string> = {
  pm2: 'text-indigo-400 bg-indigo-500/10',
  nginx: 'text-emerald-400 bg-emerald-500/10',
  system: 'text-amber-400 bg-amber-500/10',
  app: 'text-sky-400 bg-sky-500/10',
}

function formatBytes(b: number) {
  if (!b) return '0 B'
  if (b < 1024) return `${b} B`
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1048576).toFixed(1)} MB`
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function colorize(line: string) {
  if (/error|ERR|ENOENT|ECONNREFUSED/i.test(line)) return 'text-red-400'
  if (/warn|WARNING/i.test(line)) return 'text-amber-400'
  if (/info|INFO/i.test(line)) return 'text-sky-400'
  if (/\b(200|201|success|SUCCESS|started|online)\b/i.test(line)) return 'text-emerald-400'
  return 'text-[#666]'
}

const MAX_LIVE_LINES = 2000

export default function LogsPage() {
  const [selectedLog, setSelectedLog] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [lines, setLines] = useState(200)
  const [groupFilter, setGroupFilter] = useState<string | null>(null)
  const [liveMode, setLiveMode] = useState(false)
  const [liveLines, setLiveLines] = useState<string[]>([])
  const [liveConnected, setLiveConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const autoScrollRef = useRef(true)

  const { data: logFiles, isLoading, refetch } = useQuery({
    queryKey: ['log-files'],
    queryFn: () => api.get('/logs'),
  })

  const { data: logContent, isLoading: contentLoading, refetch: refetchContent } = useQuery({
    queryKey: ['log-content', selectedLog, search, lines],
    queryFn: () => api.get(`/logs/read?path=${encodeURIComponent(selectedLog!)}&lines=${lines}${search ? `&search=${encodeURIComponent(search)}` : ''}`),
    enabled: !!selectedLog && !liveMode,
    refetchInterval: selectedLog && !liveMode ? 10000 : false,
  })

  const clearMut = useMutation({
    mutationFn: (path: string) => api.delete('/logs/clear', { path }),
    onSuccess: () => { toast.success('Log cleared'); refetchContent(); setLiveLines([]) },
  })

  // Start/stop WebSocket live stream
  const startLive = useCallback((logPath: string) => {
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
    setLiveLines([])
    setLiveConnected(false)

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`)
    wsRef.current = ws
    const token = localStorage.getItem('panel_token') || ''

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', token, mode: 'logs', path: logPath }))
    }
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data)
      if (msg.type === 'ready' || msg.type === 'log_start') setLiveConnected(true)
      if (msg.type === 'line') {
        setLiveLines(prev => {
          const next = [...prev, msg.data]
          return next.length > MAX_LIVE_LINES ? next.slice(-MAX_LIVE_LINES) : next
        })
      }
      if (msg.type === 'log_end') setLiveConnected(false)
    }
    ws.onclose = () => setLiveConnected(false)
  }, [])

  const stopLive = useCallback(() => {
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
    setLiveConnected(false)
  }, [])

  useEffect(() => {
    if (liveMode && selectedLog) {
      startLive(selectedLog)
    } else {
      stopLive()
    }
    return () => stopLive()
  }, [liveMode, selectedLog, startLive, stopLive])

  // Auto-scroll to bottom in live mode
  useEffect(() => {
    if (liveMode && autoScrollRef.current && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [liveLines, liveMode])

  const filteredFiles = logFiles?.filter((f: { group: string }) =>
    groupFilter ? f.group === groupFilter : true
  )
  const groups = logFiles ? [...new Set(logFiles.map((f: { group: string }) => f.group))] as string[] : []

  const displayLines = liveMode
    ? (search ? liveLines.filter(l => l.toLowerCase().includes(search.toLowerCase())) : liveLines)
    : (logContent?.content ? logContent.content.split('\n') : [])

  return (
    <div className="flex gap-4 h-[calc(100vh-120px)] animate-fade-in">
      {/* Left: file list */}
      <div className="w-60 flex-shrink-0 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h1 className="text-[13px] font-semibold text-white">Log Files</h1>
          <button onClick={() => refetch()} className="btn btn-ghost btn-icon btn-sm"><RefreshCw size={13} /></button>
        </div>

        <div className="flex gap-1 flex-wrap">
          <button onClick={() => setGroupFilter(null)} className={`btn btn-sm ${!groupFilter ? 'btn-primary' : 'btn-ghost'}`}>All</button>
          {groups.map(g => (
            <button key={g} onClick={() => setGroupFilter(g)} className={`btn btn-sm ${groupFilter === g ? 'btn-primary' : 'btn-ghost'}`}>{g}</button>
          ))}
        </div>

        <div className="panel-card flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="p-4 space-y-2">{[...Array(6)].map((_, i) => <div key={i} className="skeleton h-10 w-full rounded" />)}</div>
          ) : !filteredFiles?.length ? (
            <div className="p-4 text-center text-[12px] text-[#444]">No log files found</div>
          ) : (
            <div className="p-1.5 space-y-0.5">
              {filteredFiles.map((f: { path: string; name: string; group: string; size: number; modified: string }) => (
                <button key={f.path}
                  onClick={() => { setSelectedLog(f.path); setLiveLines([]); if (liveMode) startLive(f.path) }}
                  className={`w-full text-left px-3 py-2 rounded-md transition-all ${selectedLog === f.path ? 'bg-indigo-500/10' : 'hover:bg-[#141414]'}`}>
                  <div className="flex items-center gap-2">
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${GROUP_COLORS[f.group] || 'text-[#555]'}`}>{f.group}</span>
                    <span className={`text-[12px] truncate ${selectedLog === f.path ? 'text-indigo-400' : 'text-[#999]'}`}>{f.name}</span>
                  </div>
                  <div className="text-[10px] text-[#444] mt-0.5">{formatBytes(f.size)} · {formatDate(f.modified)}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: content */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        {selectedLog && (
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#444]" />
              <input className="input-base pl-9 text-[12px]" placeholder="Filter logs..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            {!liveMode && (
              <select className="input-base w-32" value={lines} onChange={e => setLines(Number(e.target.value))}>
                {[50, 100, 200, 500, 1000].map(n => <option key={n} value={n}>{n} lines</option>)}
              </select>
            )}
            {/* Live toggle */}
            <button
              onClick={() => setLiveMode(m => !m)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all ${liveMode ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 'btn btn-ghost'}`}
              title={liveMode ? 'Stop live stream' : 'Start live stream'}
            >
              {liveMode ? <><Square size={12} /> Stop</> : <><Radio size={12} /> Live</>}
            </button>
            {!liveMode && <button onClick={() => refetchContent()} className="btn btn-ghost btn-icon btn-sm"><RefreshCw size={13} /></button>}
            <a href={`/api/files/download?path=${encodeURIComponent(selectedLog)}`} className="btn btn-ghost btn-icon btn-sm"><Download size={13} /></a>
            <button onClick={() => { if (confirm('Clear this log file?')) clearMut.mutate(selectedLog) }}
              className="btn btn-ghost btn-icon btn-sm text-red-400 hover:bg-red-500/10"><Trash2 size={13} /></button>
          </div>
        )}

        <div className="panel-card flex-1 overflow-hidden flex flex-col">
          {!selectedLog ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <ScrollText size={40} className="text-[#1e1e1e] mx-auto mb-3" />
                <p className="text-[13px] text-[#444]">Select a log file to view</p>
              </div>
            </div>
          ) : contentLoading && !liveMode ? (
            <div className="flex-1 flex items-center justify-center text-[13px] text-[#444]">Loading...</div>
          ) : (
            <>
              <div className="flex items-center justify-between px-4 py-2 border-b border-[#1e1e1e] flex-shrink-0">
                <span className="text-[11px] font-mono text-[#555] truncate">{selectedLog}</span>
                <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
                  {liveMode ? (
                    <>
                      <div className={`w-1.5 h-1.5 rounded-full ${liveConnected ? 'bg-red-500 animate-pulse' : 'bg-[#444]'}`} />
                      <span className="text-[10px] text-[#444]">{liveConnected ? `Live · ${displayLines.length} lines` : 'Connecting...'}</span>
                    </>
                  ) : (
                    <>
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-[10px] text-[#444]">Refresh 10s</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex-1 overflow-auto p-4" onScroll={e => {
                const el = e.currentTarget
                autoScrollRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 50
              }}>
                <pre className="text-[11px] font-mono leading-relaxed whitespace-pre-wrap break-all">
                  {displayLines.length > 0
                    ? displayLines.map((line: string, i: number) => (
                      <span key={i} className={`block ${colorize(line)}`}>{line || '\u00a0'}</span>
                    ))
                    : <span className="text-[#444]">{liveMode ? 'Waiting for log output…' : '(empty log file)'}</span>
                  }
                </pre>
                <div ref={bottomRef} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
