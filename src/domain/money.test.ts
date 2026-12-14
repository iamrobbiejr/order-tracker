import { describe, expect, it } from 'vitest'
import { computeDiscount, computeFee, priceOrder, grossDue } from './calc'
import { convert, divRoundHalfUp, formatMoney, parseMoney, parsePercent, parseRate, percentOfRounded, roundToStep } from './money'

describe('rounding', () => {
  it('rounds half up', () => {
    expect(divRoundHalfUp(5, 10)).toBe(1)
    expect(divRoundHalfUp(4, 10)).toBe(0)
    expect(divRoundHalfUp(-5, 10)).toBe(-1)
    expect(roundToStep(12345, 100)).toBe(12300)
    expect(roundToStep(12350, 100)).toBe(12400)
    expect(roundToStep(12350, 500)).toBe(12500)
  })
  it('takes a percentage with integer maths', () => {
    expect(percentOfRounded(123450, 1000, 1)).toBe(12345)
    expect(percentOfRounded(123450, 1000, 100)).toBe(12300)
  })
})

describe('worked example from the decisions doc', () => {
  const base = { cartTotal: 123450, feeBps: 1000, feeAmount: 0, feeOverridden: false, discountType: 'percent' as const, discountValue: 500 }
  it('step 1: amount due 1,289.50', () => {
    const p = priceOrder(base, 100)
    expect(p.feeAmount).toBe(12300)
    expect(p.discountAmount).toBe(6800)
    expect(grossDue(p)).toBe(128950)
  })
  it('step 10: amount due 1,284.50', () => {
    const p = priceOrder(base, 1000)
    expect(p.feeAmount).toBe(12000)
    expect(p.discountAmount).toBe(7000)
    expect(grossDue(p)).toBe(128450)
  })
  it('keeps a fee typed by hand', () => {
    const p = priceOrder({ ...base, feeAmount: 15000, feeOverridden: true }, 100)
    expect(p.feeAmount).toBe(15000)
  })
})

describe('discount', () => {
  it('uses a flat discount as typed', () => {
    expect(computeDiscount(10000, 1000, 'flat', 2550, 100)).toBe(2550)
  })
  it('never exceeds cart + fee', () => {
    expect(computeDiscount(10000, 1000, 'flat', 50000, 100)).toBe(11000)
    expect(computeDiscount(10000, 1000, 'percent', 20000, 100)).toBe(11000)
  })
  it('is zero for none', () => {
    expect(computeDiscount(10000, 1000, 'none', 500, 100)).toBe(0)
  })
  it('fee is zero for an empty cart', () => {
    expect(computeFee(0, 1000, 100)).toBe(0)
  })
})

describe('conversion', () => {
  it('converts USD 10 at 15 to 150', () => {
    expect(convert(1000, 15)).toBe(15000)
  })
  it('rounds to the cent', () => {
    expect(convert(1000, 18.2345)).toBe(18235)
    expect(convert(333, 0.5)).toBe(167)
  })
  it('rejects bad rates', () => {
    expect(() => convert(100, 0)).toThrow()
  })
})

describe('parsing', () => {
  it('parses money in several styles', () => {
    expect(parseMoney('1234.5')).toBe(123450)
    expect(parseMoney('1 234,50')).toBe(123450)
    expect(parseMoney('1,234.50')).toBe(123450)
    expect(parseMoney('15')).toBe(1500)
    expect(parseMoney('.5')).toBe(50)
    expect(parseMoney('-20')).toBe(-2000)
    expect(parseMoney('abc')).toBeNull()
    expect(parseMoney('1.234')).toBeNull()
    expect(parseMoney('')).toBeNull()
  })
  it('parses percentages to basis points', () => {
    expect(parsePercent('10')).toBe(1000)
    expect(parsePercent('7.5')).toBe(750)
    expect(parsePercent('x')).toBeNull()
  })
  it('parses rates', () => {
    expect(parseRate('18.20')).toBe(18.2)
    expect(parseRate('0')).toBeNull()
    expect(parseRate('1,5')).toBe(1.5)
  })
  it('formats with the currency code', () => {
    expect(formatMoney(123450, 'ZAR')).toBe('ZAR 1,234.50')
    expect(formatMoney(-500, 'USD')).toBe('-USD 5.00')
  })
})
