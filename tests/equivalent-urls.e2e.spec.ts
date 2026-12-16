import { test, expect, type Page, type Frame } from '@playwright/test'
import { openParent, mountFrame, initializedChild, fixture } from './support.ts'

// A child rarely writes its URL exactly like the src it received: vue-router leaves ":" and "," unencoded when
// URLSearchParams encodes them, and a reactive state mirrored in the query appends the new params last.
const AT = '2026-12-16T08:31:23.629Z'
const src = (city?: string) => fixture('router-child/') + '?' + new URLSearchParams({ ...(city ? { city } : {}), at: AT })

const childNavigations = (child: Frame): Promise<string[]> => child.evaluate(() => (window as any).navigations)
const childCity = (child: Frame) => child.evaluate(() => (window as any).router.currentRoute.value.query.city)

// mirror the query in a state that keeps the order of its keys, like reactiveSearchParams from @data-fair/lib-vue
const mirrorQueryInState = (child: Frame) => child.evaluate(() => {
  const router = (window as any).router
  const state: Record<string, string> = { ...router.currentRoute.value.query }
  router.afterEach((to: any, _from: any, failure: any) => {
    if (failure) return
    Object.assign(state, to.query)
    for (const key of Object.keys(state)) if (!(key in to.query)) delete state[key]
    router.replace({ query: { ...state } })
  })
})

// like app-dashboards: the parent changes its own param, then the src that derives from it a few microtasks later
const chooseCity = (page: Page, city: string, src: string) => page.evaluate(async ({ city, src }) => {
  (window as any).params.city = city
  await Promise.resolve()
  document.querySelector('d-frame')!.setAttribute('src', src)
}, { city, src })

test.describe('equivalent URLs written differently by the parent and by the child', () => {
  test('should not loop between two values when the src follows a param of the parent', async ({ page }) => {
    await openParent(page, fixture('reactive-parent.html'))
    await mountFrame(page, { src: src(), 'sync-params': '*:el1_' })
    const child = await initializedChild(page)
    await mirrorQueryInState(child)

    await chooseCity(page, 'A', src('A'))
    await expect.poll(() => childCity(child)).toBe('A')
    await page.waitForTimeout(100)
    await chooseCity(page, 'B', src('B'))
    await page.waitForTimeout(500)

    const navigations = await childNavigations(child)
    await page.waitForTimeout(200)
    expect(await childNavigations(child)).toHaveLength(navigations.length)
    expect(await childCity(child)).toBe('B')
    // the previous value did not come back as a choice of the child
    expect(new URL(page.url()).searchParams.get('el1_city')).toBe(null)
  })

  test('should not send to the child a src equivalent to its current URL', async ({ page }) => {
    await openParent(page, fixture('reactive-parent.html'))
    await mountFrame(page, { src: src(), 'sync-params': '*:el1_' })
    const child = await initializedChild(page)
    await mirrorQueryInState(child)
    await chooseCity(page, 'A', src('A'))
    await expect.poll(() => childCity(child)).toBe('A')
    await page.waitForTimeout(100)

    await child.evaluate(() => {
      (window as any).updates = []
      window.addEventListener('message', e => { if (e.data?.[1] === 'updateSrc') (window as any).updates.push(e.data[2]) })
    })
    await page.evaluate(() => { (window as any).params.unrelated = '1' })
    await page.waitForTimeout(100)
    expect(await child.evaluate(() => (window as any).updates)).toEqual([])
  })

  test('should not navigate in the child on a src equivalent to its current URL', async ({ page }) => {
    await openParent(page, fixture('reactive-parent.html'))
    await mountFrame(page, { src: src('A'), 'sync-params': '*:el1_' })
    const child = await initializedChild(page)
    const navigations = await childNavigations(child)
    // sent directly: a parent with an older version of the library still sends it
    const url = new URL(child.url())
    url.search = new URLSearchParams([...url.searchParams].reverse()).toString()
    await page.evaluate(href => { (document.querySelector('d-frame') as any).postMessageToChild(['df-parent', 'updateSrc', href]) }, url.href)
    await page.waitForTimeout(100)
    expect(await childNavigations(child)).toEqual(navigations)
  })
})
