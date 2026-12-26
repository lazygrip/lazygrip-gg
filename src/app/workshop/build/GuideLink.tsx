// A link from the builder into the guide. Always a new tab: leaving the builder
// loses whatever hasn't been copied.
export default function GuideLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <a href={`/guide/${to}`} target="_blank" rel="noopener" style={{ color: 'var(--wb-link, var(--accent))', textDecoration: 'underline', fontWeight: 500 }}>
      {children} (opens in a new tab)
    </a>
  )
}
