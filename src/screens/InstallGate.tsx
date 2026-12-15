import { setDemoMode } from '../data'
import { browserName, installSteps } from '../lib/install'
import { AppVersion, GuideLink } from '../ui/components'
import { BrowserList } from '../ui/InstallCard'

/** Shown on iPhone and iPad, in any browser, before setup. */
export function InstallGate({ onContinue }: { onContinue: () => void }) {
  const browser = browserName()
  return (
    <div className="welcome">
      <AppVersion floating />
      <div className="welcome-top">
        <h1>Add the app to your Home Screen</h1>
        <p style={{ marginTop: 8, opacity: 0.9 }}>It takes a few seconds and keeps your records safe</p>
      </div>
      <div className="welcome-body">
        <div className="card stack">
          <h2 className="card-title">In {browser}</h2>
          <ol className="steps">{installSteps().map((s) => <li key={s}>{s}</li>)}</ol>
          <p className="notice info">Set up inside the installed app. iPhones can clear data from websites you have not opened for a week, and the installed app keeps its own separate records.</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setDemoMode(true)
            location.reload()
          }}
        >
          Try the demo first
        </button>
        <button className="btn btn-ghost" onClick={onContinue}>Set up in {browser} anyway</button>
        <GuideLink className="btn btn-ghost" />
        <div className="stack" style={{ textAlign: 'center' }}>
          <p className="small muted">Works in</p>
          <BrowserList />
        </div>
      </div>
    </div>
  )
}
