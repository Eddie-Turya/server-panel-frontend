import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Server, Eye, EyeOff } from 'lucide-react'
import { api } from '../lib/api'

export default function SetupPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/auth/setup', form)
      toast.success('Admin account created! You can now log in.')
      navigate('/login')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#080808] flex items-center justify-center p-4">
      <div className="relative w-full max-w-sm animate-slide-up">
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center mb-4">
            <Server size={22} color="white" />
          </div>
          <h1 className="text-xl font-semibold text-white">Initial Setup</h1>
          <p className="text-[13px] text-[#555] mt-1">Create your admin account</p>
        </div>
        <div className="panel-card p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">Full name</label>
              <input className="input-base" placeholder="Your Name" value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">Email</label>
              <input className="input-base" type="email" placeholder="admin@example.com" value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#666] mb-1.5">Password</label>
              <div className="relative">
                <input className="input-base pr-10" type={showPass ? 'text' : 'password'} placeholder="At least 8 characters"
                  value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required minLength={8} />
                <button type="button" onClick={() => setShowPass(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555] hover:text-[#999]">
                  {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn btn-primary w-full justify-center">
              {loading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
