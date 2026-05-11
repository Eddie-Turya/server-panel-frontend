import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Server, Eye, EyeOff, LogIn } from 'lucide-react'
import { api, setToken, isAuthenticated } from '../lib/api'

export default function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isAuthenticated()) navigate('/', { replace: true })
  }, [navigate])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const data = await api.post('/auth/login', { email, password })
      setToken(data.token)
      toast.success(`Welcome back, ${data.admin.name}!`)
      navigate('/', { replace: true })
    } catch (err: unknown) {
      // error already toasted by api layer
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#080808] flex items-center justify-center p-4">
      {/* Background grid */}
      <div className="absolute inset-0 opacity-[0.03]"
        style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '32px 32px' }} />

      <div className="relative w-full max-w-sm animate-slide-up">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500 flex items-center justify-center mb-4 shadow-lg shadow-indigo-500/20">
            <Server size={22} color="white" />
          </div>
          <h1 className="text-xl font-semibold text-white">Server Panel</h1>
          <p className="text-[13px] text-[#555] mt-1">{window.location.hostname}</p>
        </div>

        {/* Card */}
        <div className="panel-card p-6">
          <h2 className="text-[15px] font-semibold text-white mb-1">Sign in</h2>
          <p className="text-[12px] text-[#555] mb-6">Enter your admin credentials to continue</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">Email address</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="admin@example.com"
                required
                autoComplete="email"
                className="input-base"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  className="input-base pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555] hover:text-[#999] transition-colors"
                >
                  {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full justify-center mt-2"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <><LogIn size={14} /> Sign in</>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-[11px] text-[#333] mt-6">
          First time?{' '}
          <a href="/setup" className="text-indigo-400 hover:text-indigo-300 transition-colors">
            Set up admin account →
          </a>
        </p>
      </div>
    </div>
  )
}
