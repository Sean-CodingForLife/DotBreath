import { describe, expect, it } from 'vitest'
import { nextTabIndex } from '../src/app'

describe('tab keyboard navigation', () => {
  it('wraps arrow keys and supports Home and End', () => {
    expect(nextTabIndex(0, 4, 'ArrowLeft')).toBe(3)
    expect(nextTabIndex(3, 4, 'ArrowRight')).toBe(0)
    expect(nextTabIndex(2, 4, 'ArrowRight')).toBe(3)
    expect(nextTabIndex(1, 4, 'ArrowLeft')).toBe(0)
    expect(nextTabIndex(2, 4, 'Home')).toBe(0)
    expect(nextTabIndex(2, 4, 'End')).toBe(3)
  })

  it('ignores unrelated keys and empty tab lists', () => {
    expect(nextTabIndex(1, 4, 'Tab')).toBeNull()
    expect(nextTabIndex(0, 0, 'ArrowRight')).toBeNull()
  })
})
