import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Download,
  Loader2,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  UserCheck,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { FeaturePage } from '../components/layout/FeaturePage'
import {
  supportApi,
  type SupportAttachment,
  type SupportPriority,
  type SupportStatus,
  type SupportTicket,
} from '../services/api'
import { useAuthStore } from '../store'
import { formatDateTime, timeAgo } from '../utils/format'
import SelectField from '../components/ui/SelectField'

const STATUS_STYLE: Record<string, string> = {
  open: 'bg-teal-500/12 text-teal-600 dark:text-teal-300',
  pending: 'bg-amber-400/15 text-amber-600 dark:text-amber-300',
  resolved: 'bg-purple-500/12 text-purple-500 dark:text-purple-300',
  closed: 'bg-slate-500/12 text-slate-500 dark:text-slate-300',
}

const STATUSES: SupportStatus[] = ['open', 'pending', 'resolved', 'closed']
const PRIORITIES: SupportPriority[] = ['low', 'normal', 'high', 'urgent']
const MAX_FILES = 5
const MAX_FILE_BYTES = 10 * 1024 * 1024

export default function SupportInboxScreen() {
  const { user } = useAuthStore()
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [active, setActive] = useState<SupportTicket | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | SupportStatus>('all')
  const [reply, setReply] = useState('')
  const [internal, setInternal] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [replying, setReplying] = useState(false)
  const [saving, setSaving] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await supportApi.agent.list()
      setTickets(data.tickets)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not load support inbox')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return tickets.filter((ticket) => {
      if (statusFilter !== 'all' && ticket.status !== statusFilter) return false
      if (!needle) return true
      const haystack = [
        ticket.reference,
        ticket.subject,
        ticket.user?.full_name,
        ticket.user?.email,
        ticket.user?.phone,
      ].filter(Boolean).join(' ').toLowerCase()
      return haystack.includes(needle)
    })
  }, [tickets, query, statusFilter])

  const openTicket = async (ticket: SupportTicket) => {
    setActive(ticket)
    setDetailLoading(true)
    try {
      const { data } = await supportApi.agent.get(ticket.id)
      setActive(data.ticket)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not load ticket')
    } finally {
      setDetailLoading(false)
    }
  }

  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!active || !reply.trim()) return

    setReplying(true)
    try {
      const { data } = await supportApi.agent.reply(active.id, reply.trim(), { internal, files })
      const detail = await supportApi.agent.get(active.id)
      setActive(detail.data.ticket)
      setTickets((prev) => prev.map((ticket) => (ticket.id === data.ticket.id ? { ...ticket, ...data.ticket } : ticket)))
      setReply('')
      setFiles([])
      setInternal(false)
      toast.success('Reply sent')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not send reply')
    } finally {
      setReplying(false)
    }
  }

  const updateTicket = async (data: { status?: SupportStatus; priority?: SupportPriority; assigned_to?: string | null }) => {
    if (!active) return
    setSaving(true)
    try {
      const response = await supportApi.agent.update(active.id, data)
      setActive((prev) => (prev ? { ...prev, ...response.data.ticket } : prev))
      setTickets((prev) => prev.map((ticket) => (ticket.id === active.id ? { ...ticket, ...response.data.ticket } : ticket)))
      toast.success('Ticket updated')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not update ticket')
    } finally {
      setSaving(false)
    }
  }

  const downloadAttachment = async (attachment: SupportAttachment) => {
    try {
      const { data } = await supportApi.downloadAttachment(attachment.id)
      const url = URL.createObjectURL(data)
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch {
      toast.error('Could not open attachment')
    }
  }

  const addFiles = (list: FileList | null) => {
    const incoming = Array.from(list ?? [])
    if (files.length + incoming.length > MAX_FILES) {
      toast.error(`You can attach up to ${MAX_FILES} files`)
      return
    }
    const bad = incoming.find((file) => {
      const allowed = file.type === 'application/pdf' || file.type.startsWith('image/')
      return !allowed || file.size > MAX_FILE_BYTES
    })
    if (bad) {
      toast.error('Use images or PDF files up to 10MB each')
      return
    }
    setFiles((prev) => [...prev, ...incoming])
  }

  const actions = (
    <div className="flex items-center gap-2">
      <button onClick={load} disabled={loading} className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
        <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
      </button>
      {active && (
        <button onClick={() => setActive(null)} className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white">
          <ArrowLeft size={14} /> Inbox
        </button>
      )}
    </div>
  )

  return (
    <FeaturePage feature="support-inbox" actions={actions}>
      <div className="mx-auto w-full max-w-6xl px-4 pt-4 pb-6 lg:px-8 lg:pt-6 lg:pb-10">
        <div className="grid gap-3 lg:grid-cols-[340px_minmax(0,1fr)]">
          <div className={`${active ? 'hidden lg:block' : 'block'} space-y-2`}>
            <div className="flex items-center gap-2 rounded-2xl surface-card card-soft-sm px-3 py-2.5">
              <Search size={15} className="shrink-0 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search reference, name, phone"
                className="w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                onClick={() => setStatusFilter('all')}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold ${statusFilter === 'all' ? 'bg-purple-500 text-white' : 'surface-elevated text-secondary'}`}
              >
                All
              </button>
              {STATUSES.map((status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold capitalize ${statusFilter === status ? 'bg-purple-500 text-white' : 'surface-elevated text-secondary'}`}
                >
                  {status}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="flex justify-center py-10"><Loader2 className="animate-spin text-purple-400" /></div>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl surface-card card-soft-sm px-4 py-8 text-center text-[11px] text-muted">
                No tickets match this view.
              </div>
            ) : (
              filtered.map((ticket) => (
                <button
                  key={ticket.id}
                  onClick={() => openTicket(ticket)}
                  className={`w-full rounded-2xl p-3 text-left transition ${active?.id === ticket.id ? 'bg-purple-500/10 ring-1 ring-purple-400/40' : 'surface-card card-soft-sm'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-primary">{ticket.subject}</p>
                      <p className="mt-0.5 text-[10px] text-muted">{ticket.reference} · {ticket.user?.full_name ?? 'Unknown user'}</p>
                      {ticket.latest_message && <p className="mt-1 truncate text-[11px] text-secondary">{ticket.latest_message.body}</p>}
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${STATUS_STYLE[ticket.status] ?? STATUS_STYLE.closed}`}>
                      {ticket.status}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[9px] text-muted">
                    <span>{ticket.priority} priority · {ticket.messages_count ?? 0} msgs</span>
                    <span>{ticket.last_reply_at ? timeAgo(ticket.last_reply_at) : 'new'}</span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className={`${active ? 'block' : 'hidden lg:block'}`}>
            {!active ? (
              <div className="flex min-h-[50vh] items-center justify-center rounded-2xl border border-dashed border-surface-elevated text-center">
                <div>
                  <p className="text-sm font-semibold text-primary">Select a ticket</p>
                  <p className="mt-1 text-[11px] text-muted">Conversations and customer details appear here.</p>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl surface-card card-soft-sm">
                <div className="border-b border-surface-elevated p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-primary">{active.subject}</h2>
                      <p className="mt-0.5 text-[11px] text-muted">{active.reference} · {active.category}</p>
                      <p className="mt-1 text-[11px] text-secondary">
                        {active.user?.full_name ?? 'Unknown user'} · {active.user?.email ?? active.user?.phone ?? 'No contact'}
                      </p>
                    </div>
                    <button
                      onClick={() => updateTicket({ assigned_to: user?.id ?? null })}
                      disabled={saving || active.assigned_to === user?.id}
                      className="flex items-center gap-1.5 rounded-xl surface-elevated px-3 py-1.5 text-[10px] font-semibold text-secondary disabled:opacity-50"
                    >
                      <UserCheck size={12} /> {active.assigned_to === user?.id ? 'Assigned to you' : 'Assign to me'}
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[9px] font-semibold uppercase tracking-wider text-muted">Status</label>
                      <SelectField
                        value={active.status}
                        disabled={saving}
                        onChange={(next) => updateTicket({ status: next as SupportStatus })}
                        title="Status"
                        options={STATUSES.map((status) => ({ value: status, label: status }))}
                        className="w-full rounded-xl surface-elevated px-2.5 py-2 text-xs capitalize text-primary focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[9px] font-semibold uppercase tracking-wider text-muted">Priority</label>
                      <SelectField
                        value={active.priority}
                        disabled={saving}
                        onChange={(next) => updateTicket({ priority: next as SupportPriority })}
                        title="Priority"
                        options={PRIORITIES.map((priority) => ({ value: priority, label: priority }))}
                        className="w-full rounded-xl surface-elevated px-2.5 py-2 text-xs capitalize text-primary focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="max-h-[45vh] space-y-3 overflow-y-auto p-4 lg:max-h-[calc(100vh-24rem)]">
                  {detailLoading ? (
                    <div className="flex justify-center py-10"><Loader2 className="animate-spin text-purple-400" /></div>
                  ) : (active.messages ?? []).map((message) => {
                    const agentMessage = message.sender_type === 'agent'
                    return (
                      <div key={message.id} className={`flex ${agentMessage ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
                          message.is_internal
                            ? 'border border-amber-400/30 bg-amber-400/10 text-primary'
                            : agentMessage
                              ? 'bg-purple-500 text-white'
                              : 'surface-elevated text-primary'
                        }`}>
                          {message.is_internal && <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-amber-600">Internal note</p>}
                          <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.body}</p>
                          {!!message.attachments?.length && (
                            <div className="mt-2 space-y-1.5">
                              {message.attachments.map((attachment) => (
                                <button
                                  key={attachment.id}
                                  onClick={() => downloadAttachment(attachment)}
                                  className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[11px] ${agentMessage && !message.is_internal ? 'bg-white/15 text-white' : 'surface-card text-secondary'}`}
                                >
                                  <Download size={12} className="shrink-0" />
                                  <span className="truncate">{attachment.original_name}</span>
                                </button>
                              ))}
                            </div>
                          )}
                          <p className={`mt-1.5 text-[9px] ${agentMessage && !message.is_internal ? 'text-white/70' : 'text-muted'}`}>
                            {message.sender?.full_name ?? message.sender_type} · {formatDateTime(message.created_at)}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <form onSubmit={sendReply} className="border-t border-surface-elevated p-3">
                  <textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    rows={3}
                    placeholder={internal ? 'Write an internal note (customer will not see it)...' : 'Write a reply to the customer...'}
                    className="w-full resize-none bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                  />
                  {files.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {files.map((file) => (
                        <span key={`${file.name}-${file.size}`} className="flex items-center gap-1 rounded-lg surface-elevated px-2 py-1 text-[10px] text-secondary">
                          <span className="max-w-[150px] truncate">{file.name}</span>
                          <button type="button" onClick={() => setFiles((prev) => prev.filter((f) => f !== file))} aria-label="Remove file">
                            <X size={11} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-elevated pt-2">
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => fileInput.current?.click()} className="flex items-center gap-1.5 text-[11px] font-semibold text-secondary">
                        <Paperclip size={13} /> Attach
                      </button>
                      <input
                        ref={fileInput}
                        type="file"
                        multiple
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          addFiles(e.target.files)
                          e.target.value = ''
                        }}
                      />
                      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-secondary">
                        <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="accent-amber-500" />
                        Internal
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={replying || !reply.trim()}
                      className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[11px] font-semibold text-white disabled:opacity-50 ${internal ? 'bg-amber-500' : 'bg-purple-500'}`}
                    >
                      {replying ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                      {internal ? 'Add note' : 'Send reply'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </FeaturePage>
  )
}
