'use client'

import { useState } from 'react'
import { CircleCheck, Clock, Hourglass, Megaphone, CircleHelp } from 'lucide-react'
import type { ReactNode } from 'react'

// The field notes list on /forever. It is a client component only so the status chips can filter
// the list. Every note is always shown in full, never collapsed, because the caveats that matter
// most (we have not run this ourselves) sit at the end of the text, and a note that hides its own
// caveat is worse than a long note. Status is carried by an icon and a word as well as a color.

export type FieldNote = {
  id: string
  date: string
  status: 'confirmed' | 'reported' | 'unsettled' | 'untested'
  text: string
  source: string
}

type Status = FieldNote['status']

const STATUS_ORDER: Status[] = ['confirmed', 'reported', 'unsettled', 'untested']

const STATUS_LABEL: Record<Status, string> = {
  confirmed: 'Confirmed',
  reported: 'Reported',
  unsettled: 'Unsettled',
  untested: 'Untested',
}

const STATUS_COLOR: Record<Status, string> = {
  confirmed: '#1D9E75',
  reported: '#5a8dee',
  unsettled: '#e0a020',
  untested: '#8d8aa8',
}

const STATUS_HELP: Record<Status, string> = {
  confirmed: 'Seen on the live client by someone who looked',
  reported: 'Comes from a changelog or a post, not from running it',
  unsettled: 'Sources disagree or the evidence is thin',
  untested: 'Nobody has tried it yet',
}

const STATUS_ICON: Record<Status, ReactNode> = {
  confirmed: <CircleCheck size={14} aria-hidden />,
  reported: <Megaphone size={14} aria-hidden />,
  unsettled: <CircleHelp size={14} aria-hidden />,
  untested: <Hourglass size={14} aria-hidden />,
}

// A note older than this many days gets a "getting old" flag. Three weeks is a judgment call, not a
// measurement: a Forever patch lands about that often, so older than that is worth a second look.
const STALE_AFTER_DAYS = 21

function dayNumber(iso: string): number {
  return Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86_400_000)
}

function ageDays(date: string, today: string): number {
  return dayNumber(today) - dayNumber(date)
}

function ageLabel(days: number): string {
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  return `${days} days ago`
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function StatusChip({ status }: { status: Status }) {
  return (
    <span
      title={STATUS_HELP[status]}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        fontSize: 'var(--text-xs)',
        fontWeight: 600,
        padding: '2px 8px',
        borderRadius: 'var(--radius-sm)',
        color: STATUS_COLOR[status],
        border: `0.5px solid ${STATUS_COLOR[status]}55`,
        background: `${STATUS_COLOR[status]}18`,
        whiteSpace: 'nowrap',
      }}
    >
      {STATUS_ICON[status]}
      {STATUS_LABEL[status]}
    </span>
  )
}

function NoteCard({ note, today }: { note: FieldNote; today: string }) {
  const days = ageDays(note.date, today)
  const stale = days > STALE_AFTER_DAYS
  return (
    <article
      style={{
        background: 'var(--bg-primary)',
        border: '0.5px solid var(--border)',
        borderLeft: `3px solid ${STATUS_COLOR[note.status]}`,
        borderRadius: 'var(--radius-md)',
        padding: '14px 16px',
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 10px', marginBottom: 6 }}>
        <StatusChip status={note.status} />
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
          {formatDate(note.date)} ({ageLabel(days)})
        </span>
        {stale ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 'var(--text-xs)', fontWeight: 600, color: '#e0a020' }}>
            <Clock size={13} aria-hidden />
            Getting old
          </span>
        ) : null}
      </div>
      <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{note.text}</p>
      <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', lineHeight: 1.5, margin: '8px 0 0' }}>Source: {note.source}</p>
    </article>
  )
}

export default function ForeverFieldNotes({ live, beta, today }: { live: FieldNote[]; beta: FieldNote[]; today: string }) {
  const [filter, setFilter] = useState<Status | 'all'>('all')

  const counts: Record<Status, number> = { confirmed: 0, reported: 0, unsettled: 0, untested: 0 }
  for (const n of live) counts[n.status] += 1

  const shown = filter === 'all' ? live : live.filter(n => n.status === filter)

  const chips: Array<{ key: Status | 'all'; label: string; count: number }> = [
    { key: 'all', label: 'All', count: live.length },
    ...STATUS_ORDER.filter(s => counts[s] > 0).map(s => ({ key: s, label: STATUS_LABEL[s], count: counts[s] })),
  ]

  return (
    <div>
      <div role="group" aria-label="Filter field notes by status" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {chips.map(c => {
          const active = filter === c.key
          const color = c.key === 'all' ? 'var(--accent)' : STATUS_COLOR[c.key]
          return (
            <button
              key={c.key}
              type="button"
              className="forever-chip"
              aria-pressed={active}
              onClick={() => setFilter(c.key)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 999,
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                cursor: 'pointer',
                color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                background: active ? `color-mix(in srgb, ${color} 22%, transparent)` : 'var(--bg-tertiary)',
                border: `1px solid ${active ? color : 'var(--border-strong)'}`,
              }}
            >
              {c.key === 'all' ? null : STATUS_ICON[c.key]}
              {c.label}
              <span style={{ fontFamily: 'var(--font-mono)', opacity: 0.85 }}>{c.count}</span>
            </button>
          )
        })}
      </div>

      <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        {shown.map(n => <NoteCard key={n.id} note={n} today={today} />)}
      </div>

      {beta.length > 0 ? (
        <details style={{ background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '12px 16px' }}>
          <summary style={{ cursor: 'pointer', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)' }}>
            Beta history ({beta.length})
          </summary>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', lineHeight: 1.6, margin: '10px 0 12px' }}>
            These are from before launch, so they describe the beta client and earlier addon releases and may no longer apply.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {beta.map(n => <NoteCard key={n.id} note={n} today={today} />)}
          </div>
        </details>
      ) : null}
    </div>
  )
}
