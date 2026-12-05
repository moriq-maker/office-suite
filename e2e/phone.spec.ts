import { spawn, type ChildProcess } from 'node:child_process'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { chromium, type Browser, type Page } from 'playwright'

const PORT = 4179
const URL_ = `http://localhost:${PORT}/`
let server: ChildProcess
let browser: Browser

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(URL_)).ok) return
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error('preview server did not start')
}

beforeAll(async () => {
  // spawn vite directly (not via npx) so server.kill() stops the real server, not just a wrapper
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
  await waitForServer()
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser?.close()
  server?.kill()
})

async function phonePage(): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 } })
  const page = await ctx.newPage()
  await page.goto(URL_)
  return page
}

async function newDoc(page: Page) {
  await page.getByRole('button', { name: 'ファイル' }).click()
  await page.getByRole('button', { name: '新規 文書' }).click()
  await page.locator('.ProseMirror').waitFor()
}

describe('phone (375px)', () => {
  it('has no horizontal overflow and every toolbar button is inside the viewport', async () => {
    const page = await phonePage()
    await newDoc(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
    const boxes = await page.locator('.doc-toolbar button').evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect()
        return { left: r.left, right: r.right, w: r.width }
      }),
    )
    expect(boxes.length).toBeGreaterThanOrEqual(14)
    for (const b of boxes) {
      expect(b.w).toBeGreaterThan(0)
      expect(b.left).toBeGreaterThanOrEqual(0)
      expect(b.right).toBeLessThanOrEqual(375)
    }
  })

  it('typing works and text survives an immediate reload', async () => {
    const page = await phonePage()
    await newDoc(page)
    await page.locator('.ProseMirror').click()
    await page.keyboard.type('スマホで入力 abc')
    await page.reload()
    await page.getByRole('button', { name: 'ファイル' }).click()
    await page.getByRole('button', { name: /^開く 無題の文書/ }).click()
    await page.locator('.ProseMirror').waitFor()
    expect(await page.locator('.ProseMirror').innerText()).toContain('スマホで入力 abc')
  })
})

describe('print', () => {
  it('hides the app chrome and keeps only the document', async () => {
    const page = await phonePage()
    await newDoc(page)
    await page.locator('.ProseMirror').click()
    await page.keyboard.type('印刷される本文')
    await page.emulateMedia({ media: 'print' })
    for (const sel of ['.doc-toolbar', '.tabs', '.doc-editor__status', '.shell__toggle', '.file-list']) {
      expect(await page.locator(sel).first().isVisible(), sel).toBe(false)
    }
    expect(await page.locator('.ProseMirror').innerText()).toContain('印刷される本文')
    expect(await page.locator('.ProseMirror').isVisible()).toBe(true)
  })
})
