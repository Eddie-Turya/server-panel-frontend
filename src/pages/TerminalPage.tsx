import { useEffect, useRef, useState } from 'react'
import { Terminal as TermIcon, Plus, X } from 'lucide-react'

// xterm is loaded dynamically to avoid SSR issues
let Terminal: typeof import('xterm').Terminal
let FitAddon: typeof import('xterm-addon-fit').FitAddon
let WebLinksAddon: typeof import('xterm-addon-web-links').WebLinksAddon

interface Tab {
  id: number
  label: string
}

let tabIdCounter = 0

function TerminalInstance({ active, token }: { active: boolean; token: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<import('xterm').Terminal | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const fitRef = useRef<import('xterm-addon-fit').FitAddon | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!containerRef.current) return
    let destroyed = false

    async function init() {
      const xterm = await import('xterm')
      const fitAddon = await import('xterm-addon-fit')
      const webLinks = await import('xterm-addon-web-links')

      const term = new xterm.Terminal({
        disableStdin: true,
        theme: {
          background: '#080808',
          foreground: '#e0e0e0',
          cursor: '#6366f1',
          selectionBackground: '#6366f130',
          black: '#1a1a1a',
          brightBlack: '#333',
          white: '#e0e0e0',
          brightWhite: '#fff',
          blue: '#6366f1',
          brightBlue: '#818cf8',
          green: '#10b981',
          brightGreen: '#34d399',
          red: '#ef4444',
          brightRed: '#f87171',
          yellow: '#f59e0b',
          brightYellow: '#fbbf24',
          cyan: '#06b6d4',
          brightCyan: '#22d3ee',
          magenta: '#a855f7',
          brightMagenta: '#c084fc',
        },
        fontFamily: '"JetBrains Mono", "Fira Code", monospace',
        fontSize: 13,
        lineHeight: 1.5,
        cursorBlink: true,
        cursorStyle: 'block',
        scrollback: 5000,
        allowTransparency: true,
      })

      const fit = new fitAddon.FitAddon()
      term.loadAddon(fit)
      term.loadAddon(new webLinks.WebLinksAddon())
      fitRef.current = fit
      termRef.current = term

      if (destroyed) return

      term.open(containerRef.current!)
      fit.fit()

      // WebSocket
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`)
      wsRef.current = ws

      ws.onopen = () => {
        ws.send(JSON.stringify({
          type: 'auth',
          token,
          mode: 'terminal',
          cols: term.cols,
          rows: term.rows,
        }))
      }

      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data)
        if (msg.type === 'output') term.write(msg.data)
        if (msg.type === 'ready') {
          term.options.disableStdin = false
          setReady(true)
          term.focus()
        }
        if (msg.type === 'exit') term.write('\r\n\x1b[90m[session ended]\x1b[0m\r\n')
        if (msg.type === 'error') term.write(`\r\n\x1b[31m${msg.message}\x1b[0m\r\n`)
      }

      ws.onclose = () => {
        if (!destroyed) term.write('\r\n\x1b[90m[disconnected]\x1b[0m\r\n')
      }

      term.onData(data => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'input', data }))
        }
      })

      // Resize observer
      const ro = new ResizeObserver(() => {
        try { fit.fit() } catch {}
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }))
        }
      })
      if (containerRef.current) ro.observe(containerRef.current)

      return () => {
        ro.disconnect()
      }
    }

    const cleanup = init()
    return () => {
      destroyed = true
      cleanup.then(fn => fn?.())
      wsRef.current?.close()
      termRef.current?.dispose()
    }
  }, [token])

  useEffect(() => {
    if (active && fitRef.current) {
      setTimeout(() => {
        try { fitRef.current!.fit() } catch {}
      }, 50)
    }
  }, [active])

  return (
    <div className="flex-1 relative" style={{ display: active ? 'flex' : 'none', minHeight: 0 }}>
      <div ref={containerRef} className="flex-1" style={{ minHeight: 0 }} />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#080808] z-10">
          <div className="flex items-center gap-3 text-[#444] text-[13px]">
            <div className="w-4 h-4 border-2 border-[#333] border-t-indigo-500 rounded-full animate-spin" />
            Connecting to shell…
          </div>
        </div>
      )}
    </div>
  )
}

export default function TerminalPage() {
  const token = localStorage.getItem('panel_token') || ''
  const [tabs, setTabs] = useState<Tab[]>([{ id: ++tabIdCounter, label: `Terminal 1` }])
  const [activeTab, setActiveTab] = useState(tabIdCounter)

  function addTab() {
    const id = ++tabIdCounter
    setTabs(t => [...t, { id, label: `Terminal ${t.length + 1}` }])
    setActiveTab(id)
  }

  function closeTab(id: number) {
    const remaining = tabs.filter(t => t.id !== id)
    if (!remaining.length) {
      const newId = ++tabIdCounter
      setTabs([{ id: newId, label: 'Terminal 1' }])
      setActiveTab(newId)
    } else {
      setTabs(remaining)
      if (activeTab === id) setActiveTab(remaining[remaining.length - 1].id)
    }
  }

  return (
    <div className="flex flex-col h-full animate-fade-in">
      {/* Header + tabs */}
      <div className="flex items-center gap-0 border-b border-[#1e1e1e] flex-shrink-0 bg-[#0a0a0a]">
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-r border-[#1e1e1e]">
          <TermIcon size={13} className="text-indigo-400" />
          <span className="text-[12px] font-semibold text-white">Terminal</span>
        </div>

        <div className="flex items-center flex-1 overflow-x-auto">
          {tabs.map(tab => (
            <div
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 cursor-pointer border-r border-[#1e1e1e] flex-shrink-0 transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#111] text-white'
                  : 'text-[#555] hover:text-[#999] hover:bg-[#0f0f0f]'
              }`}
            >
              <span className="text-[12px]">{tab.label}</span>
              <button
                onClick={e => { e.stopPropagation(); closeTab(tab.id) }}
                className="hover:text-red-400 transition-colors"
              >
                <X size={11} />
              </button>
            </div>
          ))}
          <button onClick={addTab} className="px-3 py-2.5 text-[#444] hover:text-[#999] transition-colors flex-shrink-0">
            <Plus size={13} />
          </button>
        </div>
      </div>

      {/* Terminal(s) */}
      <div className="flex-1 bg-[#080808] overflow-hidden flex flex-col">
        {tabs.map(tab => (
          <TerminalInstance key={tab.id} active={activeTab === tab.id} token={token} />
        ))}
      </div>
    </div>
  )
}
