import { useState } from 'react'
import { SUPPORTED_BROWSERS, browserName, installSteps, useInstall } from '../lib/install'
import { IconSave } from './icons'

const DISMISSED = 'order-tracker:install-dismissed'

export function BrowserList() {
  return (
    <div className="browsers" role="group" aria-label="Works in these browsers">
      {SUPPORTED_BROWSERS.map((b) => <span key={b}>{b}</span>)}
    </div>
  )
}

/** One-tap install offer for Home. Shown only when the browser supports it and the user has not said no. */
export function InstallOffer() {
  const { install, installed } = useInstall()
  const [hidden, setHidden] = useState(() => localStorage.getItem(DISMISSED) === '1')
  if (!install || installed || hidden) return null
  return (
    <section className="card stack">
      <div>
        <h2 className="card-title">Put Orders on your home screen</h2>
        <p className="small muted">Opens like a normal app, even without internet.</p>
      </div>
      <div className="btn-row">
        <button className="btn btn-ghost" onClick={() => { localStorage.setItem(DISMISSED, '1'); setHidden(true) }}>Not now</button>
        <button className="btn btn-primary" onClick={() => void install()}>Install</button>
      </div>
    </section>
  )
}

/** Install help for Settings, worded for the browser in use. */
export function InstallHelp() {
  const { install, installed } = useInstall()
  if (installed) return <p className="notice info">Installed. You are using the app version.</p>
  return (
    <>
      <p className="small muted">Works in all of these:</p>
      <BrowserList />
      {install ? (
        <button className="btn btn-primary" onClick={() => void install()}><IconSave /> Install the app</button>
      ) : (
        <div className="stack">
          <p style={{ fontWeight: 700 }}>To install from {browserName()}:</p>
          <ol className="steps">{installSteps().map((s) => <li key={s}>{s}</li>)}</ol>
        </div>
      )}
    </>
  )
}
