// GitHub turns Cloudflare's shared servers away when the LG-Changelog page asks for history
// live, so the Cloudflare build writes the newest 500 commits down once. Every push to main
// builds again, so the list is as new as the site. Anywhere else this does nothing.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

if (process.env.WORKERS_CI) {
  try {
    const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
    const shallow = () => git('rev-parse', '--is-shallow-repository').trim() === 'true'
    // Cloudflare clones only the newest commit, so fetch the rest first.
    if (shallow()) git('fetch', '--unshallow')
    if (shallow()) throw new Error('the clone is still shallow')
    const commits = git('log', '-z', '-n', '500', '--format=%H%n%aI%n%B')
      .split('\0')
      .filter(Boolean)
      .map(record => {
        const [sha, date, message = ''] = record.split('\n')
        // GitHub's API gives dates in UTC and the page takes the day straight from the string.
        return { sha, date: new Date(date).toISOString(), message: message.trim() }
      })
    writeFileSync('src/data/lg-commits.json', JSON.stringify(commits) + '\n')
    console.log(`[lg-history] wrote ${commits.length} commits`)
  } catch (err) {
    console.warn('[lg-history] could not read history, the page will ask GitHub instead:', err.message)
  }
}
