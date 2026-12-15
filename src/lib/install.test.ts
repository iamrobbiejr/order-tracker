import { describe, expect, it } from 'vitest'
import { browserName, installSteps } from './install'

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko)'
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)'

describe('browserName', () => {
  it.each([
    [`${IOS} Version/18.0 Mobile/15E148 Safari/604.1`, 'Safari'],
    [`${IOS} CriOS/131.0 Mobile/15E148 Safari/604.1`, 'Chrome'],
    [`${IOS} FxiOS/133.0 Mobile/15E148 Safari/605.1.15`, 'Firefox'],
    [`${IOS} Version/18.0 EdgiOS/131.0 Mobile/15E148 Safari/604.1`, 'Edge'],
    [`${ANDROID} Chrome/131.0 Mobile Safari/537.36`, 'Chrome'],
    [`${ANDROID} SamsungBrowser/27.0 Chrome/125.0 Mobile Safari/537.36`, 'Samsung Internet'],
    [`${ANDROID} Chrome/131.0 Mobile Safari/537.36 OPR/86.0`, 'Opera'],
    [`${WIN} Chrome/131.0 Safari/537.36 Edg/131.0`, 'Edge'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0', 'Firefox'],
  ])('%s', (ua, name) => expect(browserName(ua)).toBe(name))
})

describe('installSteps', () => {
  it('never tells another iPhone browser to look for Safari', () => {
    for (const b of ['CriOS/131.0', 'FxiOS/133.0', 'EdgiOS/131.0']) {
      expect(installSteps(`${IOS} ${b} Mobile/15E148 Safari/604.1`, true).join(' ')).not.toContain('Safari')
    }
  })
  it('uses the menu on Android', () => {
    expect(installSteps(`${ANDROID} Chrome/131.0 Mobile Safari/537.36`, false)[0]).toContain('Chrome menu')
  })
})
