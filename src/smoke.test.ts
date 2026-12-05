import { describe, it, expect } from 'vitest'

describe('test environment', () => {
  it('runs in jsdom with indexedDB', () => {
    expect(typeof indexedDB.open).toBe('function')
  })
})
