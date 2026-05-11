import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, useCallback, useEffect } from 'react'
import { toast } from 'sonner'
import {
  Globe, Shield, RefreshCw, Plus, Pencil, Trash2, Power, CheckCircle,
  XCircle, FileText, AlertTriangle, RotateCcw,
} from 'lucide-react'
import { api } from '../lib/api'

// ─── Types ────────────────────────────────────────────────────────────────────

interface NginxSite {
  name: string
  enabled: boolean
  size: number
  modified: string
}

interface SslCert {
  domain: string
  expiry: string
  daysLeft: number
}

type Template = 'static' | 'proxy' | 'phpfpm' | 'blank'
type TabId = 'sites' | 'ssl'

// ─── Nginx config templates ───────────────────────────────────────────────────

function generateConfig(
  template: Template,
  domain: string,
  port: string,
  rootPath: string,
): string {
  const d = domain || 'example.com'
  const p = port || '3000'
  const r = rootPath || '/var/www/html'

  switch (template) {
    case 'static':
      return `server {
    listen 80;
    server_name ${d};
    root ${r};
    index index.html index.php;
    location / { try_files $uri $uri/ =404; }
    access_log /var/log/nginx/${d}-access.log;
    error_log /var/log/nginx/${d}-error.log;
}`

    case 'proxy':
      return `server {
    listen 80;
    server_name ${d};
    location / {
        proxy_pass http://localhost:${p};
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
    access_log /var/log/nginx/${d}-access.log;
    error_log /var/log/nginx/${d}-error.log;
}`

    case 'phpfpm':
      return `server {
    listen 80;
    server_name ${d};
    root ${r};
    index index.php index.html;
    location / { try_files $uri $uri/ /index.php?$query_string; }
    location ~ \\.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/var/run/php/php8.1-fpm.sock;
    }
    location ~ /\\.ht { deny all; }
    access_log /var/log/nginx/${d}-access.log;
    error_log /var/log/nginx/${d}-error.log;
}`

    default:
      return `server {
    listen 80;
    server_name ${d};

    # Add your configuration here

}`
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KB`
}

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    })
  } catch {
    return iso
  }
}

// ─── Edit Modal ───────────────────────────────────────────────────────────────

interface EditModalProps { site: NginxSite; onClose: () => void }

function EditModal({ site, onClose }: EditModalProps) {
  const qc = useQueryClient()
  const [config, setConfig] = useState('')
  const [ready, setReady] = useState(false)

  const { data: siteData } = useQuery({
    queryKey: ['nginx-site-content', site.name],
    queryFn: () => api.get(`/nginx/${site.name}`) as Promise<{ content: string }>,
  })

  useEffect(() => {
    if (siteData && !ready) {
      setConfig((siteData as any)?.content ?? '')
      setReady(true)
    }
  }, [siteData, ready])

  const save = useMutation({
    mutationFn: () => api.put(`/nginx/${site.name}`, { content: config }),
    onSuccess: () => {
      toast.success(`Saved ${site.name}`)
      qc.invalidateQueries({ queryKey: ['nginx-sites'] })
      onClose()
    },
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 animate-fade-in">
      <div
        className="panel-card w-full max-w-3xl flex flex-col"
        style={{ maxHeight: '90vh' }}
      >
        {/* header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1e1e1e]">
          <div className="flex items-center gap-2.5">
            <FileText size={15} className="text-indigo-400" />
            <span className="font-semibold text-[#f2f2f2] font-mono text-[13px]">{site.name}</span>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-icon btn-sm">
            <XCircle size={15} />
          </button>
        </div>

        {/* body */}
        <div className="flex-1 overflow-hidden p-4" style={{ minHeight: 0 }}>
          {!ready ? (
            <div className="skeleton w-full h-64 rounded-lg" />
          ) : (
            <textarea
              value={config}
              onChange={e => setConfig(e.target.value)}
              className="w-full h-full min-h-[420px] input-base resize-none leading-relaxed"
              spellCheck={false}
              style={{
                fontFamily: "'JetBrains Mono','Fira Code',monospace",
                fontSize: 13,
                background: '#0a0a0a',
                color: '#e2e8f0',
              }}
            />
          )}
        </div>

        {/* footer */}
        <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-[#1e1e1e]">
          <button onClick={onClose} className="btn btn-ghost btn-sm">Cancel</button>
          <button
            onClick={() => save.mutate()}
            disabled={save.isPending || !ready}
            className="btn btn-primary btn-sm"
          >
            {save.isPending && <RefreshCw size={13} className="animate-spin" />}
            Save Config
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── New Site Modal ───────────────────────────────────────────────────────────

function NewSiteModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [template, setTemplate] = useState<Template>('proxy')
  const [domain, setDomain] = useState('')
  const [port, setPort] = useState('3000')
  const [rootPath, setRootPath] = useState('/var/www/html')
  const [config, setConfig] = useState('')
  const [generated, setGenerated] = useState(false)

  const handleGenerate = useCallback(() => {
    setConfig(generateConfig(template, domain, port, rootPath))
    setGenerated(true)
  }, [template, domain, port, rootPath])

  const create = useMutation({
    mutationFn: () => api.post('/nginx', { name: name.trim(), content: config }),
    onSuccess: () => {
      toast.success(`Site "${name}" created`)
      qc.invalidateQueries({ queryKey: ['nginx-sites'] })
      onClose()
    },
  })

  const TEMPLATES: { id: Template; label: string }[] = [
    { id: 'static', label: 'Static Site' },
    { id: 'proxy', label: 'Reverse Proxy' },
    { id: 'phpfpm', label: 'PHP-FPM' },
    { id: 'blank', label: 'Blank' },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 animate-fade-in">
      <div
        className="panel-card w-full max-w-2xl flex flex-col"
        style={{ maxHeight: '92vh' }}
      >
        {/* header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1e1e1e]">
          <div className="flex items-center gap-2.5">
            <Plus size={15} className="text-indigo-400" />
            <span className="font-semibold text-[#f2f2f2]">New Nginx Site</span>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-icon btn-sm">
            <XCircle size={15} />
          </button>
        </div>

        {/* body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4" style={{ minHeight: 0 }}>
          {/* name */}
          <div>
            <label className="block text-[12px] text-[#666] mb-1.5 font-medium">
              Site name <span className="text-red-400">*</span>
            </label>
            <input
              className="input-base"
              placeholder="mysite.conf"
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </div>

          {/* template */}
          <div>
            <label className="block text-[12px] text-[#666] mb-1.5 font-medium">Template</label>
            <div className="grid grid-cols-4 gap-2">
              {TEMPLATES.map(t => (
                <button
                  key={t.id}
                  onClick={() => { setTemplate(t.id); setGenerated(false) }}
                  className={[
                    'py-2 px-2 rounded-lg text-[12px] font-medium border transition-all',
                    template === t.id
                      ? 'border-indigo-500/50 bg-indigo-500/10 text-indigo-300'
                      : 'border-[#1e1e1e] bg-[#0d0d0d] text-[#666] hover:text-[#ccc] hover:border-[#333]',
                  ].join(' ')}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* domain */}
          <div>
            <label className="block text-[12px] text-[#666] mb-1.5 font-medium">Domain name</label>
            <input
              className="input-base"
              placeholder="example.com"
              value={domain}
              onChange={e => { setDomain(e.target.value); setGenerated(false) }}
            />
          </div>

          {/* port — proxy only */}
          {template === 'proxy' && (
            <div>
              <label className="block text-[12px] text-[#666] mb-1.5 font-medium">Port</label>
              <input
                className="input-base"
                placeholder="3000"
                value={port}
                onChange={e => { setPort(e.target.value); setGenerated(false) }}
              />
            </div>
          )}

          {/* root path — static / phpfpm */}
          {(template === 'static' || template === 'phpfpm') && (
            <div>
              <label className="block text-[12px] text-[#666] mb-1.5 font-medium">Root path</label>
              <input
                className="input-base"
                placeholder="/var/www/html"
                value={rootPath}
                onChange={e => { setRootPath(e.target.value); setGenerated(false) }}
              />
            </div>
          )}

          {/* generate */}
          <button onClick={handleGenerate} className="btn btn-ghost btn-sm w-full justify-center">
            <RefreshCw size={13} className={generated ? 'text-emerald-400' : ''} />
            {generated ? 'Regenerate Config' : 'Generate Config'}
          </button>

          {/* raw textarea */}
          <div>
            <label className="block text-[12px] text-[#666] mb-1.5 font-medium">
              Nginx config <span className="text-red-400">*</span>
            </label>
            <textarea
              rows={14}
              value={config}
              onChange={e => setConfig(e.target.value)}
              placeholder={'Click "Generate Config" or paste your nginx config here…'}
              className="input-base resize-y leading-relaxed"
              spellCheck={false}
              style={{
                fontFamily: "'JetBrains Mono','Fira Code',monospace",
                fontSize: 13,
                background: '#0a0a0a',
                color: '#e2e8f0',
              }}
            />
          </div>
        </div>

        {/* footer */}
        <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-[#1e1e1e]">
          <button onClick={onClose} className="btn btn-ghost btn-sm">Cancel</button>
          <button
            onClick={() => create.mutate()}
            disabled={create.isPending || !name.trim() || !config.trim()}
            className="btn btn-primary btn-sm"
          >
            {create.isPending
              ? <RefreshCw size={13} className="animate-spin" />
              : <Plus size={13} />}
            Create Site
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Delete Confirm ───────────────────────────────────────────────────────────

interface DeleteConfirmProps {
  name: string
  onConfirm: () => void
  onCancel: () => void
  isPending: boolean
}

function DeleteConfirm({ name, onConfirm, onCancel, isPending }: DeleteConfirmProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 animate-fade-in">
      <div className="panel-card w-full max-w-sm p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-red-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
            <AlertTriangle size={16} className="text-red-400" />
          </div>
          <div>
            <p className="font-semibold text-[#f2f2f2]">Delete site?</p>
            <p className="text-[12px] text-[#666] mt-1">
              This will permanently remove{' '}
              <span className="font-mono text-[#ccc]">{name}</span> from nginx.
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button onClick={onCancel} className="btn btn-ghost btn-sm">Cancel</button>
          <button onClick={onConfirm} disabled={isPending} className="btn btn-danger btn-sm">
            {isPending ? <RefreshCw size={13} className="animate-spin" /> : <Trash2 size={13} />}
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Site Card ────────────────────────────────────────────────────────────────

interface SiteCardProps {
  site: NginxSite
  onEdit: (s: NginxSite) => void
  onDelete: (s: NginxSite) => void
}

function SiteCard({ site, onEdit, onDelete }: SiteCardProps) {
  const qc = useQueryClient()

  const toggle = useMutation({
    mutationFn: () =>
      site.enabled
        ? api.post(`/nginx/${site.name}/disable`)
        : api.post(`/nginx/${site.name}/enable`),
    onSuccess: () => {
      toast.success(site.enabled ? `Disabled ${site.name}` : `Enabled ${site.name}`)
      qc.invalidateQueries({ queryKey: ['nginx-sites'] })
    },
  })

  return (
    <div className="panel-card p-4 flex items-center gap-4 group hover:border-[#2a2a2a] transition-colors animate-fade-in">
      {/* icon */}
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
        site.enabled ? 'bg-emerald-500/10' : 'bg-[#161616]'
      }`}>
        <Globe size={15} className={site.enabled ? 'text-emerald-400' : 'text-[#444]'} />
      </div>

      {/* info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-mono text-[13px] text-[#e2e8f0] font-medium truncate">
            {site.name}
          </span>
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${
            site.enabled
              ? 'text-emerald-400 bg-emerald-500/10'
              : 'text-[#555] bg-[#161616]'
          }`}>
            {site.enabled ? 'enabled' : 'disabled'}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-[11px] text-[#444]">{fmtBytes(site.size)}</span>
          <span className="text-[#2a2a2a]">·</span>
          <span className="text-[11px] text-[#444]">Modified {fmtDate(site.modified)}</span>
        </div>
      </div>

      {/* actions */}
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          title="Edit config"
          onClick={() => onEdit(site)}
          className="btn btn-ghost btn-sm btn-icon"
        >
          <Pencil size={13} />
        </button>
        <button
          title={site.enabled ? 'Disable' : 'Enable'}
          onClick={() => toggle.mutate()}
          disabled={toggle.isPending}
          className={`btn btn-sm btn-icon ${site.enabled ? 'btn-ghost' : 'btn-success'}`}
        >
          {toggle.isPending
            ? <RefreshCw size={13} className="animate-spin" />
            : <Power size={13} />}
        </button>
        <button
          title="Delete site"
          onClick={() => onDelete(site)}
          className="btn btn-danger btn-sm btn-icon"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  )
}

// ─── Sites Tab ────────────────────────────────────────────────────────────────

function SitesTab() {
  const qc = useQueryClient()
  const [editSite, setEditSite] = useState<NginxSite | null>(null)
  const [deleteSite, setDeleteSite] = useState<NginxSite | null>(null)
  const [showNew, setShowNew] = useState(false)

  const { data, isLoading } = useQuery<NginxSite[]>({
    queryKey: ['nginx-sites'],
    queryFn: () => api.get('/nginx'),
  })

  const sites = data ?? []

  const testConfig = useMutation({
    mutationFn: () => api.post('/nginx/test'),
    onSuccess: (r: any) =>
      r?.success ? toast.success('Config test passed') : toast.error(r?.message || 'Test failed'),
  })

  const reload = useMutation({
    mutationFn: () => api.post('/nginx/reload'),
    onSuccess: () => toast.success('Nginx reloaded successfully'),
  })

  const deleteSiteMutation = useMutation({
    mutationFn: (name: string) => api.delete(`/nginx/${name}`),
    onSuccess: (_, name) => {
      toast.success(`Deleted ${name}`)
      qc.invalidateQueries({ queryKey: ['nginx-sites'] })
      setDeleteSite(null)
    },
  })

  return (
    <>
      {/* toolbar */}
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <p className="text-[13px] font-semibold text-[#f2f2f2]">Nginx Sites</p>
          <p className="text-[12px] text-[#555] mt-0.5">
            {isLoading
              ? 'Loading…'
              : `${sites.length} site${sites.length !== 1 ? 's' : ''} configured`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => testConfig.mutate()}
            disabled={testConfig.isPending}
            className="btn btn-ghost btn-sm"
          >
            {testConfig.isPending
              ? <RefreshCw size={13} className="animate-spin" />
              : <CheckCircle size={13} />}
            Test Config
          </button>
          <button
            onClick={() => reload.mutate()}
            disabled={reload.isPending}
            className="btn btn-ghost btn-sm"
          >
            {reload.isPending
              ? <RefreshCw size={13} className="animate-spin" />
              : <RotateCcw size={13} />}
            Reload Nginx
          </button>
          <button onClick={() => setShowNew(true)} className="btn btn-primary btn-sm">
            <Plus size={13} />
            New Site
          </button>
        </div>
      </div>

      {/* list */}
      {isLoading ? (
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="panel-card p-4 flex items-center gap-4">
              <div className="skeleton w-9 h-9 rounded-lg" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-3.5 w-40 rounded" />
                <div className="skeleton h-3 w-24 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : sites.length === 0 ? (
        <div className="panel-card p-14 flex flex-col items-center text-center">
          <Globe size={32} className="text-[#2a2a2a] mb-3" />
          <p className="text-[#555] font-medium text-[13px]">No sites configured</p>
          <p className="text-[12px] text-[#3a3a3a] mt-1">
            Create a new site to get started
          </p>
          <button
            onClick={() => setShowNew(true)}
            className="btn btn-primary btn-sm mt-5"
          >
            <Plus size={13} /> New Site
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {sites.map(site => (
            <SiteCard
              key={site.name}
              site={site}
              onEdit={setEditSite}
              onDelete={setDeleteSite}
            />
          ))}
        </div>
      )}

      {/* modals */}
      {editSite && (
        <EditModal site={editSite} onClose={() => setEditSite(null)} />
      )}
      {showNew && (
        <NewSiteModal onClose={() => setShowNew(false)} />
      )}
      {deleteSite && (
        <DeleteConfirm
          name={deleteSite.name}
          onConfirm={() => deleteSiteMutation.mutate(deleteSite.name)}
          onCancel={() => setDeleteSite(null)}
          isPending={deleteSiteMutation.isPending}
        />
      )}
    </>
  )
}

// ─── SSL Tab ──────────────────────────────────────────────────────────────────

function DaysLeftBadge({ days }: { days: number }) {
  const cls =
    days < 15
      ? 'text-red-400 bg-red-500/10'
      : days < 30
        ? 'text-amber-400 bg-amber-500/10'
        : 'text-emerald-400 bg-emerald-500/10'
  return (
    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${cls}`}>
      {days < 0 ? 'Expired' : `${days}d left`}
    </span>
  )
}

function SslTab() {
  const { data, isLoading } = useQuery<SslCert[]>({
    queryKey: ['ssl-certs'],
    queryFn: () => api.get('/nginx/ssl'),
  })

  const certs = data ?? []

  const renewAll = useMutation({
    mutationFn: () => api.post('/nginx/ssl/renew', {}),
    onSuccess: () => toast.success('Renewing all certificates…'),
  })

  const renew = useMutation({
    mutationFn: (domain: string) => api.post('/nginx/ssl/renew', { domain }),
    onSuccess: (_, domain) => toast.success(`Renewing certificate for ${domain}…`),
  })

  return (
    <>
      {/* toolbar */}
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <p className="text-[13px] font-semibold text-[#f2f2f2]">SSL Certificates</p>
          <p className="text-[12px] text-[#555] mt-0.5">
            {isLoading
              ? 'Loading…'
              : `${certs.length} certificate${certs.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        <button
          onClick={() => renewAll.mutate()}
          disabled={renewAll.isPending || certs.length === 0}
          className="btn btn-ghost btn-sm"
        >
          {renewAll.isPending
            ? <RefreshCw size={13} className="animate-spin" />
            : <Shield size={13} />}
          Renew All
        </button>
      </div>

      {/* list */}
      {isLoading ? (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="panel-card p-4 flex items-center gap-4">
              <div className="skeleton w-9 h-9 rounded-lg" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-3.5 w-44 rounded" />
                <div className="skeleton h-3 w-28 rounded" />
              </div>
              <div className="skeleton h-7 w-16 rounded-md" />
            </div>
          ))}
        </div>
      ) : certs.length === 0 ? (
        <div className="panel-card p-14 flex flex-col items-center text-center">
          <Shield size={32} className="text-[#2a2a2a] mb-3" />
          <p className="text-[#555] font-medium text-[13px]">No SSL certificates found</p>
          <p className="text-[12px] text-[#3a3a3a] mt-1">
            Certificates managed by Certbot will appear here
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {certs.map(cert => {
            const iconCls =
              cert.daysLeft < 15
                ? 'text-red-400'
                : cert.daysLeft < 30
                  ? 'text-amber-400'
                  : 'text-emerald-400'
            const bgCls =
              cert.daysLeft < 15
                ? 'bg-red-500/10'
                : cert.daysLeft < 30
                  ? 'bg-amber-500/10'
                  : 'bg-emerald-500/10'
            return (
              <div
                key={cert.domain}
                className="panel-card p-4 flex items-center gap-4 group hover:border-[#2a2a2a] transition-colors animate-fade-in"
              >
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${bgCls}`}>
                  <Shield size={15} className={iconCls} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[13px] text-[#e2e8f0] font-medium">
                      {cert.domain}
                    </span>
                    <DaysLeftBadge days={cert.daysLeft} />
                  </div>
                  <p className="text-[11px] text-[#444] mt-0.5">
                    Expires {fmtDate(cert.expiry)}
                  </p>
                </div>

                <button
                  onClick={() => renew.mutate(cert.domain)}
                  disabled={renew.isPending}
                  className="btn btn-ghost btn-sm opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  {renew.isPending
                    ? <RefreshCw size={13} className="animate-spin" />
                    : <RefreshCw size={13} />}
                  Renew
                </button>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DomainsPage() {
  const [tab, setTab] = useState<TabId>('sites')

  const tabs: { id: TabId; label: string; Icon: React.ElementType }[] = [
    { id: 'sites', label: 'Sites', Icon: Globe },
    { id: 'ssl', label: 'SSL Certificates', Icon: Shield },
  ]

  return (
    <div className="p-6 max-w-5xl mx-auto animate-fade-in">
      {/* page header */}
      <div className="mb-6">
        <div className="flex items-center gap-2.5 mb-1">
          <Globe size={18} className="text-indigo-400" />
          <h1 className="text-[18px] font-semibold text-[#f2f2f2]">Domains & Nginx</h1>
        </div>
        <p className="text-[13px] text-[#555]">
          Manage nginx virtual hosts and SSL certificates
        </p>
      </div>

      {/* tab nav */}
      <div className="flex items-center gap-0 border-b border-[#1e1e1e] mb-6">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={[
              'flex items-center gap-1.5 px-4 py-2.5 text-[13px] font-medium border-b-2 -mb-px transition-colors',
              tab === id
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-[#555] hover:text-[#aaa]',
            ].join(' ')}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>

      {tab === 'sites' && <SitesTab />}
      {tab === 'ssl' && <SslTab />}
    </div>
  )
}
