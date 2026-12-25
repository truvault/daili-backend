import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ChevronDown,
  Download,
  Inbox,
  LifeBuoy,
  Loader2,
  Mail,
  MessageSquare,
  Paperclip,
  Plus,
  Send,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { FeaturePage } from '../components/layout/FeaturePage'
import { supportApi, type SupportAttachment, type SupportTicket } from '../services/api'
import { useAuthStore, useUIStore } from '../store'
import { formatDateTime, timeAgo } from '../utils/format'
import SelectField from '../components/ui/SelectField'

const STATUS_STYLE: Record<string, string> = {
  open: 'bg-teal-500/12 text-teal-600 dark:text-teal-300',
  pending: 'bg-amber-400/15 text-amber-600 dark:text-amber-300',
  resolved: 'bg-purple-500/12 text-purple-500 dark:text-purple-300',
  closed: 'bg-slate-500/12 text-slate-500 dark:text-slate-300',
}

const FAQ = [
  {
    q: 'How do savings withdrawal fees work?',
    a: 'A 1% fee applies to standard savings withdrawals. Soft-locked goals charge 1.5%, and hard-locked goals charge 5% when you withdraw before maturity. Moving money to your available wallet is free.',
  },
  {
    q: 'Why is my KYC still pending?',
    a: 'Identity checks normally finish within a few minutes but can take up to 24 hours. If your status stays pending for longer, open a ticket with the KYC category and we will review it.',
  },
  {
    q: 'Why is a transfer still pending?',
    a: 'Interbank transfers can take a few minutes to settle. Do not retry the same transfer while it is pending. If your balance was debited and the recipient has not been credited after 30 minutes, contact support with the reference.',
  },
  {
    q: 'Can I use DAILI for more than one business?',
    a: 'Yes. Use the business and location switcher at the top of the app to move between businesses, or choose All locations for a consolidated view.',
  },
  {
    q: 'What should I attach to a support ticket?',
    a: 'Attach a screenshot or PDF that shows the issue, including any transaction reference. You can add up to 5 files and each file must be 10MB or less.',
  },
]

const MAX_FILES = 5
const MAX_FILE_BYTES = 10 * 1024 * 1024

function validateFiles(incoming: File[], existing: File[]): File[] | null {
  const combined = [...existing, ...incoming]

  if (combined.length > MAX_FILES) {
    toast.error(`You can attach up to ${MAX_FILES} files`)
    return null
  }

  const bad = incoming.find((file) => {
    const allowed = file.type === 'application/pdf' || file.type.startsWith('image/')
    return !allowed || file.size > MAX_FILE_BYTES
  })

  if (bad) {
    toast.error('Use images or PDF files up to 10MB each')
    return null
  }

  return combined
}

export default function SupportScreen() {
  const { user } = useAuthStore()
  const { openFeature } = useUIStore()
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [active, setActive] = useState<SupportTicket | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [composerOpen, setComposerOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [form, setForm] = useState({ subject: '', category: 'general', priority: 'normal', message: '' })
  const [files, setFiles] = useState<File[]>([])
  const [sending, setSending] = useState(false)
  const [reply, setReply] = useState('')
  const [replyFiles, setReplyFiles] = useState<File[]>([])
  const [replying, setReplying] = useState(false)
  const [closing, setClosing] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const replyInput = useRef<HTMLInputElement>(null)

  const loadTickets = async () => {
    setLoading(true)
    try {
      const { data } = await supportApi.list()
      setTickets(data.tickets)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not load your tickets')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTickets()
  }, [])

  const openTicket = async (ticket: SupportTicket) => {
    setActive(ticket)
    setDetailLoading(true)
    try {
      const { data } = await supportApi.get(ticket.id)
      setActive(data.ticket)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not load this ticket')
    } finally {
      setDetailLoading(false)
    }
  }

  const createTicket = async (event: React.FormEvent) => {
    event.preventDefault()

    if (form.subject.trim().length < 3 || form.message.trim().length < 5) {
      toast.error('Add a clear subject and describe the issue')
      return
    }

    setSending(true)
    try {
      const { data } = await supportApi.create(form, files)
      setTickets((prev) => [data.ticket, ...prev])
      setActive(data.ticket)
      setComposerOpen(false)
      setForm({ subject: '', category: 'general', priority: 'normal', message: '' })
      setFiles([])
      toast.success('Ticket created. We will get back to you shortly.')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not create ticket')
    } finally {
      setSending(false)
    }
  }

  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!active || !reply.trim()) return

    setReplying(true)
    try {
      const { data } = await supportApi.reply(active.id, reply.trim(), replyFiles)
      setActive(data.ticket)
      setTickets((prev) => prev.map((ticket) => (ticket.id === data.ticket.id ? { ...ticket, ...data.ticket } : ticket)))
      setReply('')
      setReplyFiles([])
      toast.success('Reply sent')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not send reply')
    } finally {
      setReplying(false)
    }
  }

  const closeTicket = async () => {
    if (!active || !window.confirm('Close this ticket? You can still open a new one later.')) return
    setClosing(true)
    try {
      const { data } = await supportApi.close(active.id)
      setActive(data.ticket)
      setTickets((prev) => prev.map((ticket) => (ticket.id === data.ticket.id ? { ...ticket, ...data.ticket } : ticket)))
      toast.success('Ticket closed')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not close ticket')
    } finally {
      setClosing(false)
    }
  }

  const downloadAttachment = async (attachment: SupportAttachment) => {
    try {
      const { data } = await supportApi.downloadAttachment(attachment.id)
      const url = URL.createObjectURL(data)
      const opened = window.open(url, '_blank', 'noopener,noreferrer')
      if (!opened) {
        const link = document.createElement('a')
        link.href = url
        link.download = attachment.original_name
        link.click()
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch {
      toast.error('Could not open attachment')
    }
  }

  const actions = user?.is_support_agent ? (
    <button
      onClick={() => openFeature('support-inbox')}
      className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white"
    >
      <Inbox size={14} /> Agent inbox
    </button>
  ) : undefined

  if (active) {
    return (
      <FeaturePage
        feature="support"
        title={active.subject}
        eyebrow={`${active.reference} · ${active.category}`}
        subtitle={`${active.status} · updated ${active.last_reply_at ? timeAgo(active.last_reply_at) : 'just now'}`}
        actions={
          <button
            onClick={() => setActive(null)}
            className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white"
          >
            <ArrowLeft size={14} /> Tickets
          </button>
        }
      >
        <div className="px-4 pt-4 pb-6 lg:mx-auto lg:max-w-3xl lg:px-6 lg:pt-6">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase ${STATUS_STYLE[active.status] ?? STATUS_STYLE.closed}`}>
              {active.status}
            </span>
            <span className="rounded-full surface-elevated px-2.5 py-1 text-[10px] font-semibold uppercase text-secondary">
              {active.priority} priority
            </span>
            {active.status !== 'closed' && (
              <button
                onClick={closeTicket}
                disabled={closing}
                className="ml-auto rounded-xl border border-coral-400/30 px-3 py-1.5 text-[11px] font-semibold text-coral-500 disabled:opacity-50"
              >
                {closing ? 'Closing...' : 'Close ticket'}
              </button>
            )}
          </div>

          {detailLoading ? (
            <div className="flex justify-center py-10"><Loader2 className="animate-spin text-purple-400" /></div>
          ) : (
            <div className="space-y-3">
              {(active.messages ?? []).map((message) => {
                const mine = message.sender_type === 'user'
                return (
                  <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${mine ? 'bg-purple-500 text-white' : 'surface-card card-soft-sm text-primary'}`}>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.body}</p>
                      {!!message.attachments?.length && (
                        <div className="mt-2 space-y-1.5">
                          {message.attachments.map((attachment) => (
                            <button
                              key={attachment.id}
                              onClick={() => downloadAttachment(attachment)}
                              className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[11px] ${mine ? 'bg-white/15 text-white' : 'surface-elevated text-secondary'}`}
                            >
                              <Download size={12} className="shrink-0" />
                              <span className="truncate">{attachment.original_name}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      <p className={`mt-1.5 text-[9px] ${mine ? 'text-white/70' : 'text-muted'}`}>
                        {message.sender_type === 'agent' ? 'DAILI Support · ' : ''}{formatDateTime(message.created_at)}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {active.status !== 'closed' && (
            <form onSubmit={sendReply} className="mt-5 rounded-2xl surface-card card-soft-sm p-3">
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                rows={3}
                placeholder="Write a reply..."
                className="w-full resize-none bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
              />
              {replyFiles.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {replyFiles.map((file) => (
                    <span key={`${file.name}-${file.size}`} className="flex items-center gap-1 rounded-lg surface-elevated px-2 py-1 text-[10px] text-secondary">
                      <span className="max-w-[150px] truncate">{file.name}</span>
                      <button type="button" onClick={() => setReplyFiles((prev) => prev.filter((f) => f !== file))} aria-label="Remove file">
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between gap-2 border-t border-surface-elevated pt-2">
                <button
                  type="button"
                  onClick={() => replyInput.current?.click()}
                  className="flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-[11px] font-semibold text-secondary"
                >
                  <Paperclip size={13} /> Attach
                </button>
                <input
                  ref={replyInput}
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const next = validateFiles(Array.from(e.target.files ?? []), replyFiles)
                    if (next) setReplyFiles(next)
                    e.target.value = ''
                  }}
                />
                <button
                  type="submit"
                  disabled={replying || !reply.trim()}
                  className="flex items-center gap-1.5 rounded-xl bg-purple-500 px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-50"
                >
                  {replying ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                  Send reply
                </button>
              </div>
            </form>
          )}
        </div>
      </FeaturePage>
    )
  }

  return (
    <FeaturePage feature="support" actions={actions}>
      <div className="px-4 pt-4 pb-6 lg:mx-auto lg:max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6 lg:px-8 lg:pt-6 lg:pb-10">
        <div className="rounded-2xl surface-card card-soft-sm p-4 lg:col-start-1 lg:row-start-1">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-500/12 text-teal-500">
              <LifeBuoy size={19} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-primary">We are here to help</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Open a ticket for account, transfer, KYC or savings issues. For urgent matters email us directly.
              </p>
              <a href="mailto:support@daililife.site" className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-purple-500">
                <Mail size={12} /> support@daililife.site
              </a>
            </div>
          </div>
          <button
            onClick={() => setComposerOpen((open) => !open)}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-purple-500 px-3 py-2.5 text-xs font-semibold text-white"
          >
            {composerOpen ? <X size={14} /> : <Plus size={14} />}
            {composerOpen ? 'Cancel' : 'New support ticket'}
          </button>
        </div>

        {composerOpen && (
          <form onSubmit={createTicket} className="mt-3 rounded-2xl surface-card card-soft-sm p-4 lg:col-start-1 lg:row-start-2">
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">Subject</label>
            <input
              value={form.subject}
              onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value }))}
              maxLength={160}
              placeholder="Briefly describe the issue"
              className="mb-3 w-full rounded-xl surface-elevated px-3 py-2.5 text-sm text-primary placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-purple-400/50"
            />

            <div className="mb-3 grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">Category</label>
                <SelectField
                  value={form.category}
                  onChange={(next) => setForm((prev) => ({ ...prev, category: next }))}
                  title="Category"
                  options={['general', 'account', 'transfer', 'kyc', 'savings', 'business', 'other'].map((category) => ({ value: category, label: category }))}
                  className="w-full rounded-xl surface-elevated px-2.5 py-2.5 text-xs text-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">Priority</label>
                <SelectField
                  value={form.priority}
                  onChange={(next) => setForm((prev) => ({ ...prev, priority: next }))}
                  title="Priority"
                  options={['low', 'normal', 'high', 'urgent'].map((priority) => ({ value: priority, label: priority }))}
                  className="w-full rounded-xl surface-elevated px-2.5 py-2.5 text-xs text-primary focus:outline-none"
                />
              </div>
            </div>

            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">Message</label>
            <textarea
              value={form.message}
              onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
              rows={4}
              maxLength={5000}
              placeholder="What happened? Include transaction references if you have them."
              className="mb-3 w-full resize-none rounded-xl surface-elevated px-3 py-2.5 text-sm text-primary placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-purple-400/50"
            />

            {files.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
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

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-[11px] font-semibold text-secondary"
              >
                <Paperclip size={13} /> Attach files
              </button>
              <input
                ref={fileInput}
                type="file"
                multiple
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const next = validateFiles(Array.from(e.target.files ?? []), files)
                  if (next) setFiles(next)
                  e.target.value = ''
                }}
              />
              <button
                type="submit"
                disabled={sending}
                className="flex items-center gap-1.5 rounded-xl bg-purple-500 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                Submit ticket
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-24 lg:mt-0">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-primary">Your tickets</h2>
            <button onClick={loadTickets} className="text-[11px] font-semibold text-purple-500">Refresh</button>
          </div>

          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="animate-spin text-purple-400" /></div>
          ) : tickets.length === 0 ? (
            <div className="rounded-2xl surface-card card-soft-sm px-4 py-8 text-center">
              <MessageSquare className="mx-auto mb-2 text-muted" size={22} />
              <p className="text-sm font-semibold text-primary">No tickets yet</p>
              <p className="mt-1 text-[11px] text-muted">When you contact support, your conversations appear here.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {tickets.map((ticket) => (
                <button
                  key={ticket.id}
                  onClick={() => openTicket(ticket)}
                  className="w-full rounded-2xl surface-card card-soft-sm p-3 text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-primary">{ticket.subject}</p>
                      <p className="mt-0.5 text-[10px] text-muted">{ticket.reference} · {ticket.category}</p>
                      {ticket.latest_message && (
                        <p className="mt-1 truncate text-[11px] text-secondary">{ticket.latest_message.body}</p>
                      )}
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${STATUS_STYLE[ticket.status] ?? STATUS_STYLE.closed}`}>
                      {ticket.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[9px] text-muted">
                    {ticket.last_reply_at ? `Updated ${timeAgo(ticket.last_reply_at)}` : 'Just created'}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 lg:col-start-1 lg:row-start-3 lg:mt-0">
          <h2 className="mb-2 text-sm font-semibold text-primary">Frequently asked</h2>
          <div className="space-y-2">
            {FAQ.map((item, index) => (
              <div key={item.q} className="overflow-hidden rounded-2xl surface-card card-soft-sm">
                <button
                  onClick={() => setOpenFaq((current) => (current === index ? null : index))}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left"
                >
                  <span className="text-[12px] font-semibold text-primary">{item.q}</span>
                  <ChevronDown size={14} className={`shrink-0 text-muted transition-transform ${openFaq === index ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === index && (
                  <p className="px-3.5 pb-3 text-[11px] leading-relaxed text-secondary">{item.a}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </FeaturePage>
  )
}
