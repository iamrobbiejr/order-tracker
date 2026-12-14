import { setDemoMode } from '../data'
import { IconShare } from '../ui/icons'

export function InstallGate({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="welcome">
      <div className="welcome-top">
        <h1>Add to Home Screen first</h1>
        <p style={{ marginTop: 8, opacity: 0.9 }}>So your data stays safe on this iPhone</p>
      </div>
      <div className="welcome-body">
        <div className="card stack">
          <p>On iPhone, Safari can delete website data you have not opened for 7 days, and the Safari tab keeps separate data from the installed app.</p>
          <ol className="stack" style={{ paddingLeft: 20, margin: 0 }}>
            <li>Tap the <strong>Share</strong> button <span aria-hidden="true" style={{ verticalAlign: 'middle', display: 'inline-flex' }}><IconShare /></span> at the bottom of Safari.</li>
            <li>Choose <strong>Add to Home Screen</strong>.</li>
            <li>Open <strong>Orders</strong> from your Home Screen and set it up there.</li>
          </ol>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setDemoMode(true)
            location.reload()
          }}
        >
          Try the demo instead
        </button>
        <button className="btn btn-ghost" onClick={onContinue}>Set up in Safari anyway</button>
      </div>
    </div>
  )
}
