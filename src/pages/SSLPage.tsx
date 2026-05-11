import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ShieldCheck, Plus, RefreshCw, Trash2, AlertTriangle, CheckCircle, Clock } from 'lucide-react'
import { api } from '../lib/api'
import Modal from '../components/Modal'

interface Cert {
  name: string
  domains: string[]
  expiry: string
  certPath: string
  keyPath: string
  daysLeft: number | null
  expired: boolean
}

function CertStatus({ cert }: { cert: Cert }) {
  if (cert.expired) return (
    <div className="flex items-center gap-1.5 text-red-400">
      <AlertTriangle size={13} />
      <span className="text-[11px] font-medium">Expired</span>
    </div>
  )
  if (cert.daysLeft !== null && cert.daysLeft < 30) return (
    <div className="flex items-center gap-1.5 text-amber-400">
      <Clock size={13} />
      <span className="text-[11px] font-medium">{cert.daysLeft}d left</span>
    </div>
  )
  return (
    <div className="flex items-center gap-1.5 text-emerald-400">
      <CheckCircle size={13} />
      <span className="text-[11px] font-medium">{cert.daysLeft !== null ? `${cert.daysLeft}d` : 'Valid'}</span>
    </div>
  )
}

export default function SSLPage() {
  const qc = useQueryClient()
  const [showObtain, setShowObtain] = useState(false)
  const [renewOutput, setRenewOutput] = useState<string | null>(null)
  const [form, setForm] = useState({ domain: '', email: '' })

  const { data: certs = [], isLoading, refetch } = useQuery<Cert[]>({
    queryKey: ['ssl-certs'],
    queryFn: () => api.get('/ssl'),
    refetchInterval: 60000,
  })

  const obtainMut = useMutation({
    mutationFn: (data: object) => api.post('/ssl/obtain', data),
    onSuccess: (res) => {
      toast.success('Certificate obtained!')
      setRenewOutput(res.output || '')
      setShowObtain(false)
      qc.invalidateQueries({ queryKey: ['ssl-certs'] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const renewMut = useMutation({
    mutationFn: (name: string) => api.post(`/ssl/${name}/renew`, {}),
    onSuccess: (res) => {
      toast.success('Certificate renewed')
      setRenewOutput(res.output || '')
      qc.invalidateQueries({ queryKey: ['ssl-certs'] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const renewAllMut = useMutation({
    mutationFn: () => api.post('/ssl/renew-all', {}),
    onSuccess: (res) => {
      toast.success('All certificates renewed')
      setRenewOutput(res.output || '')
      qc.invalidateQueries({ queryKey: ['ssl-certs'] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const deleteMut = useMutation({
    mutationFn: (name: string) => api.delete(`/ssl/${name}`),
    onSuccess: () => {
      toast.success('Certificate deleted')
      qc.invalidateQueries({ queryKey: ['ssl-certs'] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const expiringSoon = certs.filter(c => !c.expired && c.daysLeft !== null && c.daysLeft < 30)
  const expired = certs.filter(c => c.expired)

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[15px] font-semibold text-white">SSL Certificates</h1>
          <p className="text-[12px] text-[#555] mt-0.5">Manage Let's Encrypt certificates via Certbot</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => refetch()} className="btn btn-ghost btn-sm"><RefreshCw size={13} /> Refresh</button>
          <button onClick={() => renewAllMut.mutate()} disabled={renewAllMut.isPending} className="btn btn-ghost btn-sm">
            {renewAllMut.isPending ? 'Renewing...' : 'Renew All'}
          </button>
          <button onClick={() => setShowObtain(true)} className="btn btn-primary btn-sm"><Plus size={13} /> New Certificate</button>
        </div>
      </div>

      {/* Warnings */}
      {(expiringSoon.length > 0 || expired.length > 0) && (
        <div className="space-y-2">
          {expired.map(c => (
            <div key={c.name} className="flex items-center gap-3 p-3 bg-red-500/5 border border-red-500/15 rounded-lg text-[12px]">
              <AlertTriangle size={14} className="text-red-400 flex-shrink-0" />
              <span className="text-red-300"><strong>{c.name}</strong> has expired — renew immediately</span>
              <button onClick={() => renewMut.mutate(c.name)} className="ml-auto btn btn-sm text-red-400 border border-red-500/20 hover:bg-red-500/10">Renew</button>
            </div>
          ))}
          {expiringSoon.map(c => (
            <div key={c.name} className="flex items-center gap-3 p-3 bg-amber-500/5 border border-amber-500/15 rounded-lg text-[12px]">
              <Clock size={14} className="text-amber-400 flex-shrink-0" />
              <span className="text-amber-300"><strong>{c.name}</strong> expires in {c.daysLeft} days</span>
              <button onClick={() => renewMut.mutate(c.name)} className="ml-auto btn btn-sm text-amber-400 border border-amber-500/20 hover:bg-amber-500/10">Renew</button>
            </div>
          ))}
        </div>
      )}

      {/* Cert list */}
      {isLoading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="panel-card p-4 skeleton h-20" />)}</div>
      ) : !certs.length ? (
        <div className="panel-card p-12 text-center">
          <ShieldCheck size={40} className="text-[#1e1e1e] mx-auto mb-3" />
          <p className="text-[13px] text-[#444]">No SSL certificates found</p>
          <p className="text-[12px] text-[#333] mt-1">Click "New Certificate" to obtain one via Let's Encrypt</p>
        </div>
      ) : (
        <div className="space-y-3">
          {certs.map(cert => (
            <div key={cert.name} className="panel-card p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-2">
                    <ShieldCheck size={15} className={cert.expired ? 'text-red-400' : cert.daysLeft !== null && cert.daysLeft < 30 ? 'text-amber-400' : 'text-emerald-400'} />
                    <span className="text-[13px] font-medium text-white">{cert.name}</span>
                    <CertStatus cert={cert} />
                  </div>
                  <div className="space-y-1">
                    <div className="flex gap-2 flex-wrap">
                      {cert.domains.map(d => (
                        <span key={d} className="text-[10px] px-2 py-0.5 bg-[#141414] border border-[#1e1e1e] rounded font-mono text-[#888]">{d}</span>
                      ))}
                    </div>
                    <div className="text-[11px] text-[#444] mt-1">Expires: {cert.expiry}</div>
                  </div>
                </div>
                <div className="flex gap-2 ml-4 flex-shrink-0">
                  <button onClick={() => renewMut.mutate(cert.name)} disabled={renewMut.isPending} className="btn btn-ghost btn-sm">
                    <RefreshCw size={12} /> Renew
                  </button>
                  <button onClick={() => { if (confirm(`Delete certificate for ${cert.name}?`)) deleteMut.mutate(cert.name) }}
                    className="btn btn-ghost btn-sm text-red-400 hover:bg-red-500/10"><Trash2 size={13} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Command output */}
      {renewOutput && (
        <div className="panel-card p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12px] font-medium text-white">Command Output</span>
            <button onClick={() => setRenewOutput(null)} className="text-[#444] hover:text-[#999]"><span className="text-[11px]">✕ Close</span></button>
          </div>
          <pre className="text-[11px] font-mono text-[#666] bg-[#080808] border border-[#1a1a1a] rounded p-3 max-h-48 overflow-auto whitespace-pre-wrap">{renewOutput}</pre>
        </div>
      )}

      {/* Obtain modal */}
      {showObtain && (
        <Modal title="Obtain SSL Certificate" onClose={() => setShowObtain(false)}>
          <div className="space-y-4">
            <div>
              <label className="block text-[12px] text-[#666] mb-1">Domain(s)</label>
              <input className="input-base" placeholder="example.com,www.example.com" value={form.domain}
                onChange={e => setForm(f => ({ ...f, domain: e.target.value }))} />
              <p className="text-[11px] text-[#444] mt-1">Separate multiple domains with commas. DNS must point to this server.</p>
            </div>
            <div>
              <label className="block text-[12px] text-[#666] mb-1">Email (for Let's Encrypt notifications)</label>
              <input className="input-base" placeholder="admin@example.com" value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </div>
            <div className="p-3 bg-indigo-500/5 border border-indigo-500/15 rounded-lg text-[11px] text-[#666]">
              This will run <code className="text-indigo-400">certbot --nginx</code> and automatically configure your nginx config for HTTPS.
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowObtain(false)} className="btn btn-ghost">Cancel</button>
              <button onClick={() => obtainMut.mutate(form)} disabled={!form.domain || !form.email || obtainMut.isPending} className="btn btn-primary">
                {obtainMut.isPending ? 'Obtaining (may take ~30s)...' : 'Obtain Certificate'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
