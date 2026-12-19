// Prints the calendar invite for a guest, ready to paste into Google Calendar.
//   npm run invite -- <episode number> --studio <studio link>
// Reads content/upcoming. The studio link is passed in and never saved: this repo is public.
// Needs Node 22.18 or newer (it imports a .ts file).
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { guestInvite } from '../src/lib/invite.ts'

const args = process.argv.slice(2)
const at = args.indexOf('--studio')
const studio = at >= 0 ? args[at + 1] : undefined
const num = Number(args[0])
const fail = (msg) => { console.error(msg); process.exit(1) }

if (!Number.isInteger(num) || !studio || !URL.canParse(studio)) {
  fail('Usage: npm run invite -- <episode number> --studio <https link>')
}
const dir = path.join(import.meta.dirname, '../content/upcoming')
const file = fs.readdirSync(dir).find((f) => f.endsWith('.md') && f.startsWith(`${num}-`))
if (!file) fail(`No upcoming episode ${num} in content/upcoming`)

const data = matter(fs.readFileSync(path.join(dir, file), 'utf8')).data
const invite = guestInvite(
  { duration_min: 90, topics: [], summary: '', ...data, slug: file.slice(0, -3) },
  studio,
)
console.log(`TITLE\n${invite.title}\n\nLOCATION\n${invite.location}\n\nDESCRIPTION\n${invite.description}`)
