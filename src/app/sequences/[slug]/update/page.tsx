import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { fetchUpdatePage, updateFormDefaults } from '@/lib/sequence-update'
import UpdateSequenceClient from './UpdateSequenceClient'

// Loads the sequence, its current version and the signed-in user before render,
// so the form arrives filled. Both reads use the visitor's own session (the
// middleware refreshes it), the same identity the browser client had when this
// page was a client page that loaded them in an effect after mount.
export default async function UpdateSequencePage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params
  const supabase = await createClient()
  const [{ data: { user } }, initial] = await Promise.all([
    supabase.auth.getUser(),
    fetchUpdatePage(supabase, slug),
  ])

  // Only the author may publish a version. The client page sent a signed-in
  // non-author back to the sequence with router.push once both loads finished,
  // and only when the sequence and its version were found. Same condition, on
  // the server now, because router.push cannot run during a server render.
  if (user && initial.sequence && initial.currentVersion && user.id !== initial.sequence.author_id) {
    redirect(`/sequences/${slug}`)
  }

  return (
    <UpdateSequenceClient
      initial={initial}
      user={user ? { id: user.id } : null}
      defaults={updateFormDefaults(initial)}
    />
  )
}
