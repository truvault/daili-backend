import React, { useEffect, useState } from 'react'
import { Activity, Check, Copy, Mail, Shield, UserPlus, Users, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { FeaturePage } from '../../components/layout/FeaturePage'
import {
  membersApi,
  type BusinessInvitationItem,
  type BusinessMember,
  type MemberRoleOption,
  type TenantLocation,
} from '../../services/api'
import { useTenantStore, useUIStore } from '../../store'

export default function TeamScreen() {
  const { can, context, loadContext } = useTenantStore()
  const { openFeature } = useUIStore()
  const [members, setMembers] = useState<BusinessMember[]>([])
  const [invitations, setInvitations] = useState<BusinessInvitationItem[]>([])
  const [roles, setRoles] = useState<MemberRoleOption[]>([])
  const [loading, setLoading] = useState(true)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [editing, setEditing] = useState<BusinessMember | null>(null)

  const canView = can('members.view')
  const canManage = can('members.manage')
  const canViewAudit = can('audit.view')
  const locations = context?.locations ?? []

  const load = async () => {
    if (!canView) { setLoading(false); return }
    try {
      const { data } = await membersApi.list()
      setMembers(data.members)
      setInvitations(data.invitations)
      setRoles(data.roles)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not load team')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const remove = async (member: BusinessMember) => {
    if (!window.confirm(`Remove ${member.user?.full_name || 'this member'} from the business?`)) return
    try {
      await membersApi.remove(member.id)
      setMembers((prev) => prev.filter((m) => m.id !== member.id))
      toast.success('Member removed')
      loadContext()
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not remove member')
    }
  }

  const actions = (canManage || canViewAudit) ? (
    <div className="flex items-center gap-2">
      {canViewAudit && (
        <button onClick={() => openFeature('activity')} className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white">
          <Activity size={14} /> Activity
        </button>
      )}
      {canManage && (
        <button onClick={() => setInviteOpen(true)} className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white">
          <UserPlus size={14} /> Invite
        </button>
      )}
    </div>
  ) : undefined

  return (
    <FeaturePage feature="team" actions={actions}>
      <div className="px-4 pt-4 pb-6 lg:mx-auto lg:max-w-6xl lg:px-8 lg:pt-6 lg:pb-10">
        {!canView ? (
          <Empty title="No access" body="You do not have permission to view the team." />
        ) : loading ? (
          <Spinner />
        ) : (
          <>
            <SectionTitle label="Members" count={members.length} />
            <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 xl:grid-cols-3">
              {members.map((member) => (
                <div key={member.id} className="rounded-2xl surface-card card-soft-sm p-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-500/10 text-sm font-bold text-purple-500">
                      {initials(member.user?.full_name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-primary">{member.user?.full_name || 'Unknown user'}</p>
                        <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${member.role === 'owner' ? 'bg-purple-500/15 text-purple-500' : 'bg-teal-500/10 text-teal-600 dark:text-teal-300'}`}>
                          {member.role}
                        </span>
                        {member.status !== 'active' && (
                          <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[9px] font-semibold uppercase text-amber-600">{member.status}</span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-muted">{member.user?.email || member.user?.phone || 'No contact'}</p>
                      <p className="mt-1 text-[10px] text-muted">
                        {member.locations.length ? member.locations.map((l) => l.name).join(', ') : 'No locations assigned'}
                      </p>
                    </div>
                  </div>
                  {canManage && member.role !== 'owner' && (
                    <div className="mt-3 flex gap-2">
                      <button onClick={() => setEditing(member)} className="rounded-xl surface-elevated px-3 py-1.5 text-[11px] font-semibold text-secondary">
                        Edit access
                      </button>
                      <button onClick={() => remove(member)} className="rounded-xl border border-coral-400/30 px-3 py-1.5 text-[11px] font-semibold text-coral-500">
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-6">
              <SectionTitle label="Pending invitations" count={invitations.length} />
              {invitations.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-white/10 p-4 text-center text-xs text-muted">No pending invitations.</p>
              ) : (
                <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
                  {invitations.map((invitation) => (
                    <div key={invitation.id} className="flex items-center gap-3 rounded-2xl surface-card card-soft-sm p-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/10 text-amber-500">
                        <Mail size={16} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-primary">{invitation.email}</p>
                        <p className="text-[10px] capitalize text-muted">{invitation.role} · expires {formatDate(invitation.expires_at)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {inviteOpen && (
        <InviteSheet
          roles={roles}
          locations={locations}
          onClose={() => setInviteOpen(false)}
          onSaved={() => { setInviteOpen(false); load() }}
        />
      )}

      {editing && (
        <EditMemberSheet
          member={editing}
          roles={roles}
          locations={locations}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load() }}
        />
      )}
    </FeaturePage>
  )
}

function InviteSheet({ roles, locations, onClose, onSaved }: {
  roles: MemberRoleOption[]
  locations: TenantLocation[]
  onClose: () => void
  onSaved: () => void
}) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('sales')
  const [locationIds, setLocationIds] = useState<string[]>(locations.map((l) => l.id))
  const [saving, setSaving] = useState(false)
  const [token, setToken] = useState<string | null>(null)

  const assignable = roles.filter((r) => r.key !== 'owner')

  const submit = async () => {
    if (!email.trim()) { toast.error('Enter an email address'); return }
    setSaving(true)
    try {
      const { data } = await membersApi.invite({
        email: email.trim(),
        role,
        location_ids: locationIds,
      })
      setToken(data.token)
      toast.success('Invitation created')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not create invitation')
    } finally {
      setSaving(false)
    }
  }

  const copy = async () => {
    if (!token) return
    try {
      await navigator.clipboard.writeText(token)
      toast.success('Invite token copied')
    } catch {
      toast.error('Could not copy token')
    }
  }

  return (
    <Sheet title="Invite team member" icon={<UserPlus size={18} />} onClose={onClose}>
      {token ? (
        <>
          <p className="text-xs text-secondary">Share this one-time token with the invitee. They can accept it from Team & access after signing in with {email}.</p>
          <div className="mt-3 flex items-center gap-2 rounded-2xl surface-elevated p-3">
            <code className="min-w-0 flex-1 break-all text-[11px] text-primary">{token}</code>
            <button onClick={copy} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-600 text-white" aria-label="Copy token">
              <Copy size={14} />
            </button>
          </div>
          <button onClick={onSaved} className="mt-5 w-full rounded-2xl bg-purple-600 py-3.5 text-sm font-semibold text-white">Done</button>
        </>
      ) : (
        <>
          <FormField label="Email address" value={email} onChange={setEmail} placeholder="staff@example.com" type="email" />
          <p className="mb-2 mt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Role</p>
          <div className="flex flex-wrap gap-1.5">
            {assignable.map((r) => (
              <button
                key={r.key}
                onClick={() => setRole(r.key)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${role === r.key ? 'border-teal-400 bg-teal-500/10 text-teal-600 dark:text-teal-300' : 'surface-card text-muted'}`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <p className="mb-2 mt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Locations</p>
          <LocationToggles locations={locations} selected={locationIds} onChange={setLocationIds} />
          <button onClick={submit} disabled={saving} className="mt-5 w-full rounded-2xl bg-teal-600 py-3.5 text-sm font-semibold text-white disabled:opacity-50">
            {saving ? 'Creating…' : 'Create invitation'}
          </button>
        </>
      )}
    </Sheet>
  )
}

function EditMemberSheet({ member, roles, locations, onClose, onSaved }: {
  member: BusinessMember
  roles: MemberRoleOption[]
  locations: TenantLocation[]
  onClose: () => void
  onSaved: () => void
}) {
  const [role, setRole] = useState(member.role)
  const [status, setStatus] = useState<'active' | 'suspended'>(member.status)
  const [locationIds, setLocationIds] = useState<string[]>(member.locations.map((l) => l.id))
  const [saving, setSaving] = useState(false)
  const assignable = roles.filter((r) => r.key !== 'owner')

  const save = async () => {
    setSaving(true)
    try {
      await membersApi.update(member.id, { role, status, location_ids: locationIds })
      toast.success('Member access updated')
      onSaved()
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not update member')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet title="Edit access" icon={<Shield size={18} />} onClose={onClose}>
      <p className="text-xs text-secondary">{member.user?.full_name}<br /><span className="text-muted">{member.user?.email}</span></p>
      <p className="mb-2 mt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Role</p>
      <div className="flex flex-wrap gap-1.5">
        {assignable.map((r) => (
          <button key={r.key} onClick={() => setRole(r.key)} className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${role === r.key ? 'border-purple-400 bg-purple-500/10 text-purple-500' : 'surface-card text-muted'}`}>
            {r.label}
          </button>
        ))}
      </div>
      <p className="mb-2 mt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Status</p>
      <div className="flex gap-1.5">
        {(['active', 'suspended'] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={`rounded-xl border px-3 py-1.5 text-xs font-medium capitalize ${status === s ? 'border-teal-400 bg-teal-500/10 text-teal-600 dark:text-teal-300' : 'surface-card text-muted'}`}>
            {s}
          </button>
        ))}
      </div>
      <p className="mb-2 mt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Locations</p>
      <LocationToggles locations={locations} selected={locationIds} onChange={setLocationIds} />
      <button onClick={save} disabled={saving} className="mt-5 w-full rounded-2xl bg-purple-600 py-3.5 text-sm font-semibold text-white disabled:opacity-50">
        {saving ? 'Saving…' : 'Save access'}
      </button>
    </Sheet>
  )
}

function LocationToggles({ locations, selected, onChange }: {
  locations: TenantLocation[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  }
  if (locations.length === 0) return <p className="text-xs text-muted">No locations available.</p>
  return (
    <div className="flex flex-wrap gap-1.5">
      {locations.map((l) => {
        const active = selected.includes(l.id)
        return (
          <button key={l.id} onClick={() => toggle(l.id)} className={`flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium ${active ? 'border-teal-400 bg-teal-500/10 text-teal-600 dark:text-teal-300' : 'surface-card text-muted'}`}>
            {active && <Check size={12} />} {l.name}
          </button>
        )
      })}
    </div>
  )
}

function Sheet({ title, icon, onClose, children }: { title: string; icon: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-sm lg:items-center lg:p-6" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl surface-bg border-t border-white/10 p-4 pb-8 lg:rounded-3xl lg:w-full lg:max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-purple-500">{icon}</span>
            <h2 className="text-base font-semibold text-primary">{title}</h2>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full surface-elevated text-secondary" aria-label="Close">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function FormField({ label, value, onChange, placeholder, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string }) {
  return (
    <>
      <p className="mb-2 mt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} type={type} className="w-full rounded-2xl surface-elevated px-4 py-3.5 text-sm text-primary placeholder:text-muted focus:outline-none" />
    </>
  )
}

function SectionTitle({ label, count }: { label: string; count: number }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <Users size={14} className="text-muted" />
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <span className="rounded-full surface-elevated px-1.5 py-0.5 text-[9px] text-muted">{count}</span>
    </div>
  )
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl surface-card card-soft p-6 text-center">
      <p className="text-sm font-semibold text-primary">{title}</p>
      <p className="mt-1 text-xs text-muted">{body}</p>
    </div>
  )
}

function Spinner() {
  return <div className="flex justify-center py-12"><div className="h-6 w-6 animate-spin rounded-full border-2 border-purple-400 border-t-transparent" /></div>
}

function initials(name?: string | null) {
  return (name || 'DA').split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
}

function formatDate(value: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
