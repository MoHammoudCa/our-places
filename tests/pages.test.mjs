// Uses the built site the way a phone does: sign in, add a place, log a visit, rate it, open every page.
// The sheet's real script answers, on a sheet that only exists in memory.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openSite, run, until } from './browser.mjs'
import { fakeSheet } from './fake-sheet.mjs'

const config = readFileSync(new URL('../src/config.ts', import.meta.url), 'utf8')
const sheetUrl = config.match(/const SHEET_URL = '(.+)'/)[1]
const names = [...config.matchAll(/name: '([^']+)'/g)].map((m) => m[1])

const passcode = 'only for the tests'
const sheet = fakeSheet('../apps-script/Code.gs', 'change-this-word', passcode)
const ask = (body) => JSON.parse(sheet.ask(JSON.stringify({ key: passcode, ...body })))

const site = await openSite({ [sheetUrl]: sheet.ask })
const one = await site.phone()
const two = await site.phone()

const signIn = async (page, name, typed) => {
  await page.goto(site.site)
  await page.getByRole('button', { name: 'Who are you?' }).tap()
  await page.getByRole('option', { name }).tap()
  await page.getByLabel('Passcode').fill(typed)
  await page.getByRole('button', { name: 'Open our places' }).tap()
}
const placeId = (name) => sheet.rows('places').find((p) => p.name === name)?.id

await run(site, {
  'a wrong passcode is refused': async () => {
    await signIn(one, names[0], 'nope')
    await one.getByText('Wrong passcode').waitFor()
  },
  'both sign in': async () => {
    await one.getByLabel('Passcode').fill(passcode)
    await one.getByRole('button', { name: 'Open our places' }).tap()
    await one.getByRole('navigation').waitFor()
    await signIn(two, names.at(-1), passcode)
    await two.getByRole('navigation').waitFor()
  },
  'add a place': async () => {
    await one.goto(site.site + '#/add')
    await one.getByLabel('Name').fill('Test Cafe')
    await one.getByRole('button', { name: 'Coffee' }).tap()
    await one.getByLabel('Phone number').fill('+961 1 000 000')
    await one.getByRole('button', { name: 'Save place' }).tap()
    await until('the place is in the sheet', () => placeId('Test Cafe'))
    const [row] = sheet.rows('places')
    assert.deepEqual([row.category, row.status, row.phone, row.addedBy], ['Coffee', 'visited', '+961 1 000 000', names[0]])
  },
  'log a visit': async () => {
    await one.goto(site.site + '#/place/' + placeId('Test Cafe'))
    await one.getByRole('button', { name: 'We went' }).tap()
    await one.getByLabel('Note').fill('first time')
    await one.getByRole('button', { name: 'Save visit' }).tap()
    await until('the visit is in the sheet', () => sheet.rows('visits').some((v) => v.note === 'first time' && v.placeId === placeId('Test Cafe')))
  },
  'edit a place': async () => {
    await one.goto(site.site + `#/place/${placeId('Test Cafe')}/edit`)
    await one.getByLabel('Area').fill('Hamra')
    await one.getByRole('button', { name: 'Save changes' }).tap()
    await until('the area is in the sheet', () => sheet.rows('places')[0].area === 'Hamra')
  },
  'the other phone sees it': async () => {
    await two.reload()
    await two.getByText('Test Cafe').first().waitFor()
  },
  "a visit written by the money site shows, and a change to it doesn't clear its note": async () => {
    const id = 'm-test'
    ask({ ops: [{ type: 'put', sheet: 'visits', id, row: { id, placeId: placeId('Test Cafe'), date: '2026-01-02', withWho: 'family', note: 'from money', createdBy: names[0] } }] })
    ask({ ops: [{ type: 'patch', sheet: 'visits', id, row: { date: '2026-01-03' } }] })
    const visit = ask({ action: 'load' }).visits.find((v) => v.id === id)
    assert.deepEqual([visit.date, visit.withWho, visit.note], ['2026-01-03', 'family', 'from money'])
    await two.goto(site.site + '#/place/' + placeId('Test Cafe'))
    await two.reload()
    await two.getByText('from money').first().waitFor()
  },
  'every page opens': async () => {
    ask({ ops: [{ type: 'put', sheet: 'config', id: 'show:s1', row: { id: 'show:s1', value: JSON.stringify({ title: 'Test Film', kind: 'movie', status: 'watched', addedBy: names[0], createdAt: 1, posterChecked: Date.now() }) } }] })
    await two.reload()
    for (const [path, text] of [
      ['/', 'Where to tonight?'], ['/pick', "Tonight's pick"], ['/wish', 'Want to go'], ['/add', 'Add a place'], ['/stats', 'Our stats'], ['/settings', 'Settings'],
      ['/place/:id', 'Test Cafe'], ['/place/:id/edit', 'Edit place'],
      ['/watch', 'Movies & series'], ['/watch/add', 'Add a movie or series'], ['/watch/s1', 'Test Film'], ['/watch/s1/edit', 'Edit'],
    ]) {
      await two.goto(site.site + '#' + path.replace(':id', placeId('Test Cafe')))
      await two.getByRole('heading', { level: 1, name: text }).waitFor()
    }
  },
  'the demo opens': async () => {
    const guest = await site.phone()
    await guest.goto(site.site + '?demo')
    await guest.getByText('Hayat Doner').first().waitFor()
  },
})
