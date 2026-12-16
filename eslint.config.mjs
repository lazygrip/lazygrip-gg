import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'

// Flat config. Replaces .eslintrc.json and .eslintignore, neither of which
// ESLint 9 reads any more.
//
// eslint-config-next 16 brings eslint-plugin-react-hooks, which adds the React
// Compiler rule family (version 6 when this config was written, 7.1.1 installed
// on 2026-12-15). On arrival it reported 21 findings against unchanged code:
// immutability 11, set-state-in-effect 9, purity 1, across 13 files. As of
// 2026-12-15 the count is:
//
//     react-hooks/immutability          0
//     react-hooks/set-state-in-effect   3
//     react-hooks/purity                4
//
// None of these three rules is disabled anywhere in src, so every one of those
// seven findings prints on every run.
//
// THE 21 WAS AN UNDERCOUNT OF set-state-in-effect, AND CLEARING immutability IS
// WHAT REVEALED IT. The analyser stops at the first error it finds in a function,
// so an "accessed before it is declared" report masked every setState inside the
// loaders that effect called. Moving four declarations above their effects took
// immutability from 11 to 0 and moved set-state-in-effect from 4 to 8 in the same
// run. A drop in one rule of this family may mean the work moved to another rule,
// so check the other two before calling it finished.
//
// Wrapping a loader call in an async IIFE, or reshaping a loader so its setState
// lands in a .then callback, clears a set-state-in-effect finding without
// changing what React does. That is silencing with extra steps, the same thing as
// setting the rule to 'off', and it is not done here. The only accepted fix is
// one that removes the effect, which for these findings means loading the data
// on the server.
//
// THE 2026-12-15 PASS. On main at b36fe8b immutability read 1, set-state-in-effect
// 7 and purity 4. The immutability finding was cleared by declaring resumeDraft
// in src/app/post/page.tsx above the effect that calls it. For set-state-in-effect,
// these loads moved to the server, so the client effect is gone:
//   - AuthForm's auth_error message and its password-recovery token. The login,
//     signup and reset-password pages read them from searchParams through
//     src/lib/auth-params.ts and pass them in as props.
//   - The /sequences/[slug]/update load. page.tsx is now a server component that
//     loads the sequence, its current version and the user before render
//     (src/lib/sequence-update.ts) and sends a non-author back to the sequence
//     page; UpdateSequenceClient starts from that data.
//   - BrowseContent's available-patches list. fetchBrowsePage already loaded it
//     on every request, so the client fetch could never run and was deleted.
// Kept, with the effect as it was at b36fe8b:
//   - BrowseContent, the listing fetch. It runs only when the URL filters differ
//     from the list on screen: when the server could not deliver the list, or
//     when the URL changed before the server's list for it was adopted. The
//     server cannot cover its own failure, and without this fetch that list
//     would stay on its loading skeleton.
//   - SequencePageClient, loadPage. It is the browser's own fetch when the server
//     load returned 'unavailable', and it holds the view count, which has to stay
//     on the client so that crawlers and prefetches are not counted.
//   - PostingEligibilityChecklist. It is a client modal that opens when the
//     posting gate refuses a publish, a new version, a comment, a reply or a
//     rating, and it fetches again after its own buttons, so there is no server
//     render at the moment it loads.
// What the rule reports, re-measured 2026-12-15: BrowseContent and
// SequencePageClient reach a loader that sets a loading flag before its first
// await. PostingEligibilityChecklist calls a useCallback loader whose first
// statement is the await, and it is reported anyway. BrowseContent's
// current-patch effect reaches a loader that sets state only after an await and
// is not reported; a planted synchronous setState there adds a finding at once.
//
// THE FOUR purity FINDINGS are in src/app/post/page.tsx: one in autosave and
// three in handleSubmit, each a Date.now() that runs in a timer or a submit
// handler, never during render. The cause is the analyser's alias model,
// measured 2026-12-15 by linting edited copies of the file through stdin. The
// compiler cannot tell what type selectedClass (from WOW_CLASSES.find) or
// collectionSequences has, so it treats a method call on either during render,
// such as selectedClass?.specs.map(...), as a possible mutation of the receiver
// and of the callback passed in. That possible mutation reaches every function
// that captured one of those values: handleSubmit directly, and autosave through
// updateCollectionSequence and scheduleAutosave. The plugin then reports each
// impure call inside them as if it ran during render (AliasingState.mutate calls
// appendFunctionErrors). With only <form onSubmit={handleSubmit}> and one
// selectedClass?.name.toUpperCase() in the JSX, all four print; with no method
// call on a captured value, none do. Reshaping the component to cut those routes
// would hide correct code from the rule in the same way a disable would, so the
// four stay visible.
//
// All three rules stay at 'warn', never 'off': every remaining finding prints on
// every run and in every CI job, and the counts above make drift upward visible.
// set-state-in-effect goes back to 'error' when it reads 0 with no disable, which
// is what closes LAZYGRIP-SET-STATE-IN-EFFECT-FIVE-NEED-SERVER-SIDE-DATA-LOADING
// in hub/Projects/Hub/Backlog.md. Update the counts here when a number moves.
const reactCompilerRules = {
  'react-hooks/immutability': 'warn',
  'react-hooks/set-state-in-effect': 'warn',
  'react-hooks/purity': 'warn',
}

const config = [
  {
    ignores: [
      '.next/**',
      'out/**',
      'next-env.d.ts',
      // Standalone generators, run by hand, not part of the app build.
      'src/lib/workshop/scripts/**',
    ],
  },
  ...nextCoreWebVitals,
  {
    rules: {
      // Apostrophes in copy. Predates this config.
      'react/no-unescaped-entities': 'off',
      ...reactCompilerRules,
    },
  },
]

export default config
