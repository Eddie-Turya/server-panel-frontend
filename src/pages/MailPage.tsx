import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Mail, Plus, Trash2, Key, RefreshCw, AtSign, Globe,
  AlertCircle, Copy,
} from 'lucide-react'
import { api } from '../lib/api'
import Modal from '../components/Modal'

interface Domain {
  domain: string
  users: number
  aliases: number
}

interface User {
  email: string
  quota_mb: number
  created_at: string
}

// ---------------------------------------------------------------------------
// MailPage — manage virtual mail domains, mailboxes and aliases.
// The backend route /api/mail shells out to the mail-* CLI tools installed
// by mail/install.sh.
// ---------------------------------------------------------------------------

export default function MailPage() {
  const qc = useQueryClient()
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null)
  const [showAddDomain, setShowAddDomain] = useState(false)
  const [showAddUser, setShowAddUser] = useState(false)
  const [showAddAlias, setShowAddAlias] = useState(false)
  const [passwordFor, setPasswordFor] = useState<User | null>(null)

  const { data: status } = useQuery<{ installed: boolean; message: string }>({
    queryKey: ['mail', 'status'],
    queryFn: () => api.get('/mail/status'),
  })

  const { data: domains = [], isLoading: loadingDomains } = useQuery<Domain[]>({
    queryKey: ['mail', 'domains'],
    queryFn: () => api.get('/mail/domains'),
    enabled: status?.installed === true,
  })

  const { data: users = [], isLoading: loadingUsers } = useQuery<User[]>({
    queryKey: ['mail', 'users', selectedDomain || 'all'],
    queryFn: () =>
      api.get(selectedDomain ? `/mail/users?domain=${selectedDomain}` : '/mail/users'),
    enabled: status?.installed === true,
  })

  const addDomainMut = useMutation({
    mutationFn: (domain: string) => api.post('/mail/domains', { domain }),
    onSuccess: () => {
      toast.success('Domain added')
      qc.invalidateQueries({ queryKey: ['mail'] })
      setShowAddDomain(false)
    },
  })

  const removeDomainMut = useMutation({
    mutationFn: (domain: string) => api.delete(`/mail/domains/${encodeURIComponent(domain)}`),
    onSuccess: () => {
      toast.success('Domain removed')
      qc.invalidateQueries({ queryKey: ['mail'] })
      setSelectedDomain(null)
    },
  })

  const addUserMut = useMutation({
    mutationFn: (body: { email: string; password: string; quota_mb: number }) =>
      api.post('/mail/users', body),
    onSuccess: () => {
      toast.success('Mailbox created')
      qc.invalidateQueries({ queryKey: ['mail'] })
      setShowAddUser(false)
    },
  })

  const deleteUserMut = useMutation({
    mutationFn: (email: string) => api.delete(`/mail/users/${encodeURIComponent(email)}`),
    onSuccess: () => {
      toast.success('Mailbox deleted')
      qc.invalidateQueries({ queryKey: ['mail'] })
    },
  })

  const setPasswordMut = useMutation({
    mutationFn: (body: { email: string; password: string }) =>
      api.post(`/mail/users/${encodeURIComponent(body.email)}/password`, { password: body.password }),
    onSuccess: () => {
      toast.success('Password updated')
      setPasswordFor(null)
    },
  })

  const addAliasMut = useMutation({
    mutationFn: (body: { source: string; destination: string }) =>
      api.post('/mail/aliases', body),
    onSuccess: () => {
      toast.success('Alias created')
      qc.invalidateQueries({ queryKey: ['mail'] })
      setShowAddAlias(false)
    },
  })

  const filteredUsers = useMemo(
    () => (selectedDomain ? users.filter(u => u.email.endsWith(`@${selectedDomain}`)) : users),
    [users, selectedDomain],
  )

  // ----- not installed yet --------------------------------------------------
  if (status && !status.installed) {
    return <NotInstalled message={status.message} />
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-[#1e1e1e]">
        <div className="flex items-center gap-3">
          <Mail size={18} className="text-indigo-400" />
          <div>
            <h1 className="text-[15px] font-semibold text-white">Mail</h1>
            <p className="text-[11px] text-[#666] mt-0.5">
              Manage email accounts and aliases for your domains
            </p>
          </div>
        </div>
        <button
          onClick={() => qc.invalidateQueries({ queryKey: ['mail'] })}
          className="p-1.5 rounded text-[#666] hover:text-white hover:bg-[#1a1a1a]"
          title="Refresh"
        >
          <RefreshCw size={14} />
        </button>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Domains sidebar */}
        <div className="w-72 border-r border-[#1e1e1e] flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#1e1e1e]">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#888] uppercase tracking-wide">
              <Globe size={12} />
              Domains
            </div>
            <button
              onClick={() => setShowAddDomain(true)}
              className="p-1 rounded hover:bg-[#1a1a1a] text-[#666] hover:text-white"
              title="Add domain"
            >
              <Plus size={14} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            <button
              onClick={() => setSelectedDomain(null)}
              className={`w-full text-left px-4 py-2.5 text-[12.5px] border-b border-[#151515] ${
                selectedDomain === null ? 'bg-indigo-500/10 text-indigo-400' : 'text-[#aaa] hover:bg-[#111]'
              }`}
            >
              <span className="font-medium">All mailboxes</span>
              <span className="ml-2 text-[10px] text-[#555]">
                {domains.reduce((s, d) => s + d.users, 0)}
              </span>
            </button>

            {loadingDomains && <div className="p-4 text-[11px] text-[#555]">Loading...</div>}

            {domains.map(d => (
              <button
                key={d.domain}
                onClick={() => setSelectedDomain(d.domain)}
                className={`w-full text-left px-4 py-2.5 text-[12.5px] border-b border-[#151515] ${
                  selectedDomain === d.domain ? 'bg-indigo-500/10 text-indigo-400' : 'text-[#aaa] hover:bg-[#111]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium truncate">{d.domain}</span>
                  <span className="text-[10px] text-[#555] flex-shrink-0 ml-2">
                    {d.users} · {d.aliases}a
                  </span>
                </div>
              </button>
            ))}

            {!loadingDomains && domains.length === 0 && (
              <div className="p-4 text-[11px] text-[#555] text-center">
                No domains yet. Click <Plus size={10} className="inline" /> to add one.
              </div>
            )}
          </div>
        </div>

        {/* Mailboxes pane */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-6 py-3 border-b border-[#1e1e1e]">
            <div>
              <h2 className="text-[13px] font-semibold text-white">
                {selectedDomain ? `Mailboxes for ${selectedDomain}` : 'All mailboxes'}
              </h2>
              <p className="text-[10px] text-[#555] mt-0.5">{filteredUsers.length} accounts</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowAddAlias(true)}
                disabled={domains.length === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded text-[11.5px] font-medium border border-[#2a2a2a] text-[#ccc] hover:bg-[#1a1a1a] disabled:opacity-40"
              >
                <AtSign size={12} /> Add alias
              </button>
              <button
                onClick={() => setShowAddUser(true)}
                disabled={domains.length === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded text-[11.5px] font-medium bg-indigo-500 text-white hover:bg-indigo-600 disabled:opacity-40"
              >
                <Plus size={12} /> Create mailbox
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loadingUsers && <div className="p-6 text-[11px] text-[#555]">Loading...</div>}

            {!loadingUsers && filteredUsers.length === 0 && (
              <div className="p-8 text-center text-[12px] text-[#555]">
                No mailboxes{selectedDomain ? ` for ${selectedDomain}` : ''} yet.
              </div>
            )}

            {filteredUsers.length > 0 && (
              <table className="w-full text-[12px]">
                <thead className="bg-[#0c0c0c] text-[10px] text-[#555] uppercase tracking-wide">
                  <tr>
                    <th className="text-left px-6 py-2 font-semibold">Email</th>
                    <th className="text-left px-6 py-2 font-semibold">Quota</th>
                    <th className="text-left px-6 py-2 font-semibold">Created</th>
                    <th className="text-right px-6 py-2 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map(u => (
                    <tr key={u.email} className="border-b border-[#151515] hover:bg-[#0e0e0e]">
                      <td className="px-6 py-2.5 text-white font-medium">{u.email}</td>
                      <td className="px-6 py-2.5 text-[#888]">
                        {u.quota_mb ? `${u.quota_mb} MB` : 'unlimited'}
                      </td>
                      <td className="px-6 py-2.5 text-[#666] text-[11px]">{u.created_at}</td>
                      <td className="px-6 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setPasswordFor(u)}
                            className="p-1.5 rounded text-[#666] hover:text-indigo-400 hover:bg-[#1a1a1a]"
                            title="Change password"
                          >
                            <Key size={13} />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete ${u.email}? Mail files will be removed.`))
                                deleteUserMut.mutate(u.email)
                            }}
                            className="p-1.5 rounded text-[#666] hover:text-red-400 hover:bg-[#1a1a1a]"
                            title="Delete mailbox"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Domain footer when a domain is selected */}
          {selectedDomain && (
            <div className="px-6 py-3 border-t border-[#1e1e1e] flex items-center justify-between">
              <div className="text-[11px] text-[#555]">
                DNS records for <span className="text-[#888]">{selectedDomain}</span> are in <code className="text-[#888]">/root/mail-dns-records.txt</code> on the server.
              </div>
              <button
                onClick={() => {
                  if (confirm(`Remove ${selectedDomain}? ALL mailboxes and mail data will be deleted.`))
                    removeDomainMut.mutate(selectedDomain)
                }}
                className="text-[11px] text-red-400 hover:text-red-300"
              >
                Remove domain
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ----- modals ----- */}
      {showAddDomain && (
        <AddDomainModal
          onClose={() => setShowAddDomain(false)}
          onSubmit={d => addDomainMut.mutate(d)}
          busy={addDomainMut.isPending}
        />
      )}

      {showAddUser && (
        <AddUserModal
          domains={domains}
          defaultDomain={selectedDomain}
          onClose={() => setShowAddUser(false)}
          onSubmit={body => addUserMut.mutate(body)}
          busy={addUserMut.isPending}
        />
      )}

      {showAddAlias && (
        <AddAliasModal
          domains={domains}
          defaultDomain={selectedDomain}
          onClose={() => setShowAddAlias(false)}
          onSubmit={body => addAliasMut.mutate(body)}
          busy={addAliasMut.isPending}
        />
      )}

      {passwordFor && (
        <PasswordModal
          user={passwordFor}
          onClose={() => setPasswordFor(null)}
          onSubmit={pw => setPasswordMut.mutate({ email: passwordFor.email, password: pw })}
          busy={setPasswordMut.isPending}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
function NotInstalled({ message }: { message: string }) {
  return (
    <div className="h-full flex items-center justify-center p-8">
      <div className="max-w-lg text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/10 mb-4">
          <AlertCircle size={22} className="text-amber-400" />
        </div>
        <h2 className="text-[15px] font-semibold text-white mb-2">Mail stack not installed</h2>
        <p className="text-[12px] text-[#888] mb-6">{message}</p>
        <div className="text-left bg-[#0a0a0a] border border-[#1e1e1e] rounded-lg p-4 text-[11.5px] text-[#aaa] font-mono">
          <div className="text-[10px] text-[#555] uppercase tracking-wide mb-2">Run on the server</div>
          <div>cd ~/server-panel/mail</div>
          <div>sudo bash install.sh</div>
        </div>
        <p className="text-[11px] text-[#555] mt-4">
          After install, reload this page.
        </p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
function AddDomainModal({
  onClose, onSubmit, busy,
}: { onClose: () => void; onSubmit: (d: string) => void; busy: boolean }) {
  const [domain, setDomain] = useState('')
  return (
    <Modal title="Add mail domain" onClose={onClose}>
      <form
        onSubmit={e => {
          e.preventDefault()
          onSubmit(domain.trim())
        }}
        className="space-y-4"
      >
        <div>
          <label className="text-[11px] text-[#888] block mb-1">Domain</label>
          <input
            autoFocus
            value={domain}
            onChange={e => setDomain(e.target.value)}
            placeholder="example.com"
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded px-3 py-2 text-[13px] text-white focus:border-indigo-500 outline-none"
          />
          <p className="text-[10.5px] text-[#555] mt-1.5">
            A DKIM key will be generated. You'll need to add MX, SPF, DMARC and DKIM DNS records after.
          </p>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-[12px] text-[#888] hover:text-white">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!domain || busy}
            className="px-4 py-1.5 bg-indigo-500 text-white rounded text-[12px] font-medium hover:bg-indigo-600 disabled:opacity-40"
          >
            {busy ? 'Adding...' : 'Add domain'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function AddUserModal({
  domains, defaultDomain, onClose, onSubmit, busy,
}: {
  domains: Domain[]
  defaultDomain: string | null
  onClose: () => void
  onSubmit: (body: { email: string; password: string; quota_mb: number }) => void
  busy: boolean
}) {
  const [local, setLocal] = useState('')
  const [domain, setDomain] = useState(defaultDomain || domains[0]?.domain || '')
  const [password, setPassword] = useState('')
  const [quota, setQuota] = useState('0')
  const [show, setShow] = useState(false)

  function randomize() {
    const pw = Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map(b => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[b % 62])
      .join('')
    setPassword(pw)
    setShow(true)
  }

  return (
    <Modal title="Create mailbox" onClose={onClose}>
      <form
        onSubmit={e => {
          e.preventDefault()
          onSubmit({
            email: `${local.trim()}@${domain}`,
            password,
            quota_mb: Number(quota) || 0,
          })
        }}
        className="space-y-3"
      >
        <div>
          <label className="text-[11px] text-[#888] block mb-1">Email address</label>
          <div className="flex">
            <input
              autoFocus
              value={local}
              onChange={e => setLocal(e.target.value)}
              placeholder="hello"
              className="flex-1 bg-[#0a0a0a] border border-[#2a2a2a] rounded-l px-3 py-2 text-[13px] text-white focus:border-indigo-500 outline-none"
            />
            <div className="bg-[#0a0a0a] border border-l-0 border-[#2a2a2a] rounded-r px-2 py-2 text-[12px] text-[#888]">@</div>
            <select
              value={domain}
              onChange={e => setDomain(e.target.value)}
              className="bg-[#0a0a0a] border border-l-0 border-[#2a2a2a] rounded-r px-2 py-2 text-[13px] text-white focus:border-indigo-500 outline-none"
            >
              {domains.map(d => <option key={d.domain} value={d.domain}>{d.domain}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="text-[11px] text-[#888] block mb-1">Password</label>
          <div className="flex gap-2">
            <input
              type={show ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              minLength={8}
              className="flex-1 bg-[#0a0a0a] border border-[#2a2a2a] rounded px-3 py-2 text-[13px] text-white focus:border-indigo-500 outline-none font-mono"
            />
            <button
              type="button"
              onClick={randomize}
              className="px-3 py-2 text-[11.5px] border border-[#2a2a2a] text-[#ccc] rounded hover:bg-[#1a1a1a]"
            >
              Generate
            </button>
            {password && (
              <button
                type="button"
                onClick={() => { navigator.clipboard.writeText(password); toast.success('Copied') }}
                className="px-3 py-2 text-[11.5px] border border-[#2a2a2a] text-[#ccc] rounded hover:bg-[#1a1a1a]"
              >
                <Copy size={12} />
              </button>
            )}
          </div>
          <p className="text-[10.5px] text-[#555] mt-1">At least 8 characters.</p>
        </div>

        <div>
          <label className="text-[11px] text-[#888] block mb-1">Quota (MB, 0 = unlimited)</label>
          <input
            type="number"
            min="0"
            value={quota}
            onChange={e => setQuota(e.target.value)}
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded px-3 py-2 text-[13px] text-white focus:border-indigo-500 outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-[12px] text-[#888] hover:text-white">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!local || !domain || password.length < 8 || busy}
            className="px-4 py-1.5 bg-indigo-500 text-white rounded text-[12px] font-medium hover:bg-indigo-600 disabled:opacity-40"
          >
            {busy ? 'Creating...' : 'Create'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function AddAliasModal({
  domains, defaultDomain, onClose, onSubmit, busy,
}: {
  domains: Domain[]
  defaultDomain: string | null
  onClose: () => void
  onSubmit: (body: { source: string; destination: string }) => void
  busy: boolean
}) {
  const [local, setLocal] = useState('')
  const [domain, setDomain] = useState(defaultDomain || domains[0]?.domain || '')
  const [dest, setDest] = useState('')

  return (
    <Modal title="Create alias (forward)" onClose={onClose}>
      <form
        onSubmit={e => {
          e.preventDefault()
          onSubmit({ source: `${local.trim()}@${domain}`, destination: dest.trim() })
        }}
        className="space-y-3"
      >
        <div>
          <label className="text-[11px] text-[#888] block mb-1">From</label>
          <div className="flex">
            <input
              autoFocus
              value={local}
              onChange={e => setLocal(e.target.value)}
              placeholder="sales"
              className="flex-1 bg-[#0a0a0a] border border-[#2a2a2a] rounded-l px-3 py-2 text-[13px] text-white focus:border-indigo-500 outline-none"
            />
            <div className="bg-[#0a0a0a] border border-l-0 border-[#2a2a2a] px-2 py-2 text-[12px] text-[#888]">@</div>
            <select
              value={domain}
              onChange={e => setDomain(e.target.value)}
              className="bg-[#0a0a0a] border border-l-0 border-[#2a2a2a] rounded-r px-2 py-2 text-[13px] text-white focus:border-indigo-500 outline-none"
            >
              {domains.map(d => <option key={d.domain} value={d.domain}>{d.domain}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="text-[11px] text-[#888] block mb-1">Forward to</label>
          <input
            value={dest}
            onChange={e => setDest(e.target.value)}
            placeholder="you@gmail.com"
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded px-3 py-2 text-[13px] text-white focus:border-indigo-500 outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-[12px] text-[#888] hover:text-white">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!local || !dest || busy}
            className="px-4 py-1.5 bg-indigo-500 text-white rounded text-[12px] font-medium hover:bg-indigo-600 disabled:opacity-40"
          >
            {busy ? 'Creating...' : 'Create alias'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function PasswordModal({
  user, onClose, onSubmit, busy,
}: { user: User; onClose: () => void; onSubmit: (pw: string) => void; busy: boolean }) {
  const [pw, setPw] = useState('')
  return (
    <Modal title={`Change password — ${user.email}`} onClose={onClose}>
      <form
        onSubmit={e => {
          e.preventDefault()
          onSubmit(pw)
        }}
        className="space-y-3"
      >
        <div>
          <label className="text-[11px] text-[#888] block mb-1">New password</label>
          <input
            autoFocus
            type="password"
            minLength={8}
            value={pw}
            onChange={e => setPw(e.target.value)}
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded px-3 py-2 text-[13px] text-white focus:border-indigo-500 outline-none font-mono"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-[12px] text-[#888] hover:text-white">
            Cancel
          </button>
          <button
            type="submit"
            disabled={pw.length < 8 || busy}
            className="px-4 py-1.5 bg-indigo-500 text-white rounded text-[12px] font-medium hover:bg-indigo-600 disabled:opacity-40"
          >
            {busy ? 'Saving...' : 'Update password'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
