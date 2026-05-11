import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { LogOut, RefreshCw, User } from 'lucide-react'
import { api, clearToken } from '../lib/api'

export default function TopBar() {
  const navigate = useNavigate()

  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get('/auth/me'),
    staleTime: Infinity,
  })

  function handleLogout() {
    clearToken()
    navigate('/login')
  }

  return (
    <header className="h-14 flex items-center justify-between px-6 border-b border-[#1e1e1e] bg-[#0a0a0a] flex-shrink-0">
      {/* Left: breadcrumb placeholder */}
      <div className="flex items-center gap-2 text-[13px] text-[#444]">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
        <span>Connected</span>
      </div>

      {/* Right: user + actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => window.location.reload()}
          className="btn btn-ghost btn-icon btn-sm"
          title="Reload"
        >
          <RefreshCw size={14} />
        </button>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#111] border border-[#1e1e1e]">
          <div className="w-6 h-6 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center">
            <User size={11} className="text-indigo-400" />
          </div>
          <span className="text-[12px] text-[#999] font-medium">{me?.name || 'Admin'}</span>
        </div>

        <button
          onClick={handleLogout}
          className="btn btn-ghost btn-icon btn-sm text-red-500 hover:bg-red-500/10"
          title="Logout"
        >
          <LogOut size={14} />
        </button>
      </div>
    </header>
  )
}
