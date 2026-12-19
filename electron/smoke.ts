// Developer-only self test. Runs only when MYSPACE_SMOKE=1 (never in normal use).
// It fills a throw-away database with sample data, visits every page and saves screenshots.
import fs from 'node:fs'
import path from 'node:path'
import { app, type BrowserWindow } from 'electron'
import type { Store } from './database'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const d = (offset: number): string => {
  const x = new Date(); x.setDate(x.getDate() + offset)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

function seed(s: Store): void {
  s.setSetting('userName', 'Alex')
  const f1 = s.create('folders', { name: 'Cybersecurity' }).id as number
  s.create('folders', { name: 'Personal' })
  s.create('notes', { title: 'SOC Level 1 – log analysis', folder_id: f1, pinned: true, tags: 'soc, blue-team',
    content: '# Log analysis\n\nKey ideas for **triage**:\n\n- Check the *timeline* first\n- Correlate by host and user\n\n```\nGet-WinEvent -FilterHashtable @{LogName="Security"; Id=4625}\n```\n\n> Always document your findings.\n\n| Event | Meaning |\n|---|---|\n| 4624 | Logon |\n| 4625 | Failed logon |\n' })
  s.create('notes', { title: 'Weekly review ideas', tags: 'planning', content: 'Plan the week on **Sunday**.\n\n1. Review goals\n2. Pick 3 priorities' })
  s.create('notes', { title: 'Reading list', folder_id: 2, content: 'Blue Team Handbook\nApplied Network Security Monitoring' })
  const tasks: [string, string, string | null, boolean, string][] = [
    ['Finish TryHackMe Splunk room', 'high', d(0), false, 'Study'],
    ['Write incident report template', 'medium', d(0), false, 'Study'],
    ['Buy groceries', 'low', d(0), true, 'Personal'],
    ['Submit lab assignment', 'high', d(-1), false, 'College'],
    ['Review firewall logs', 'medium', d(2), false, 'Study'],
    ['Plan weekend trip', 'low', d(4), false, 'Personal'],
    ['Backup laptop', 'medium', null, false, 'Personal'],
    ['Read SIEM chapter', 'medium', d(-2), true, 'Study'],
    ['Email professor', 'low', d(-3), true, 'College'],
  ]
  for (const [title, priority, due, done, category] of tasks) {
    const t = s.create('tasks', { title, priority, due_date: due, completed: done, category, description: '' })
    if (done) s.db.prepare('UPDATE tasks SET completed_at = ? WHERE id = ?').run(new Date(Date.now() - Math.floor(Math.random() * 6) * 86400000).toISOString(), t.id as number)
  }
  for (let i = 0; i < 4; i++) s.db.prepare('UPDATE tasks SET completed_at = ? WHERE id = ?').run(new Date(Date.now() - i * 86400000).toISOString(), 3 + (i % 2) * 5)
  const ev = (title: string, off: number, sh: number, eh: number, color: string) =>
    s.create('events', { title, description: '', start_at: `${d(off)}T${String(sh).padStart(2, '0')}:00`, end_at: `${d(off)}T${String(eh).padStart(2, '0')}:30`, all_day: false, color })
  ev('Networking class', 0, 15, 16, 'blue'); ev('Study session: SOC', 0, 18, 19, 'purple')
  ev('Team meeting', 1, 10, 11, 'orange'); ev('Gym', 2, 7, 8, 'green'); ev('CTF practice', 3, 20, 22, 'red')
  s.create('events', { title: 'Exam week', description: '', start_at: `${d(5)}T00:00`, end_at: `${d(7)}T23:59`, all_day: true, color: 'pink' })
  const hb = ['Exercise', 'Read 20 pages', 'Practice TryHackMe', 'Meditate'].map((name, i) =>
    s.create('habits', { name, color: ['green', 'blue', 'purple', 'orange'][i] }).id as number)
  hb.forEach((id, i) => { for (let k = 0; k < 14; k++) if ((k + i * 3) % (i + 2) !== 1 || k < 3) s.toggleHabit(id, d(-k)) })
  const g1 = s.create('goals', { title: 'Complete SOC Level 1 path', category: 'Career', deadline: d(40), description: 'Finish all rooms and the final assessment.' }).id as number
  for (const [t, done] of [['Intro to SIEM', true], ['Splunk basics', true], ['Incident response', false], ['Final assessment', false]] as const) s.create('milestones', { goal_id: g1, title: t, done })
  const g2 = s.create('goals', { title: 'Read 12 books this year', category: 'Personal', deadline: d(120) }).id as number
  s.create('milestones', { goal_id: g2, title: 'Read book 4', done: true }); s.create('milestones', { goal_id: g2, title: 'Read book 8', done: false })
  s.create('goals', { title: 'Run a 5K', category: 'Health', deadline: d(-5), completed: true })
  const sub = ['TryHackMe', 'SOC Level 1', 'Blue Team'].map((name, i) => s.create('study_subjects', { name, color: ['red', 'blue', 'teal'][i] }).id as number)
  const it = (subject_id: number, kind: string, title: string, status: string) => s.create('study_items', { subject_id, kind, title, status })
  it(sub[0], 'room', 'Splunk: Basics', 'done'); it(sub[0], 'room', 'Windows Event Logs', 'in_progress'); it(sub[0], 'room', 'Phishing Analysis', 'todo')
  it(sub[1], 'course', 'SOC Level 1 path', 'in_progress'); it(sub[1], 'lesson', 'Triage fundamentals', 'done'); it(sub[2], 'milestone', 'Build home SIEM lab', 'todo')
  for (let k = 0; k < 10; k++) if (k !== 4) s.create('study_sessions', { subject_id: sub[k % 3], date: d(-k), minutes: 30 + ((k * 25) % 90), note: '' })
  s.create('study_refs', { kind: 'note', title: 'Cyber kill chain stages', category: 'Theory', content: 'Recon → Weaponization → Delivery → Exploitation → Installation → C2 → Actions' })
  s.create('study_refs', { kind: 'command', title: 'List listening ports', category: 'Network', content: 'netstat -ano | findstr LISTENING' })
  s.create('study_refs', { kind: 'command', title: 'Search failed logons', category: 'Windows', content: 'Get-WinEvent -FilterHashtable @{LogName="Security";Id=4625}' })
  s.create('study_refs', { kind: 'tool', title: 'Wireshark', category: 'Network', content: 'Packet capture and protocol analysis.', url: 'https://www.wireshark.org' })
  s.create('study_refs', { kind: 'tool', title: 'Splunk', category: 'SIEM', content: 'Search and analyse machine data.' })
  s.create('journal', { date: d(0), mood: 'good', title: 'Productive day', content: 'Finished two rooms and went for a run.' })
  s.create('journal', { date: d(-1), mood: 'okay', title: 'Slow start', content: 'Hard to focus in the morning, better after lunch.' })
  s.create('journal', { date: d(-3), mood: 'great', title: 'Lab went well', content: 'Solved the lab on the first try!' })
}

export async function runSmoke(win: BrowserWindow, store: Store): Promise<void> {
  const out = process.env.MYSPACE_SHOTS || '/tmp/shots'
  fs.mkdirSync(out, { recursive: true })
  const errors: string[] = []
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(`[${e.level}] ${e.message}`) })
  win.webContents.on('render-process-gone', (_e, d2) => { console.log('SMOKE RENDERER GONE', d2.reason); app.exit(2) })
  await new Promise<void>((r) => win.webContents.once('did-finish-load', () => r()))
  if (process.env.MYSPACE_SEED !== '0') { seed(store); win.webContents.reload(); await new Promise<void>((r) => win.webContents.once('did-finish-load', () => r())) }
  await wait(1200)
  const js = <T,>(code: string) => win.webContents.executeJavaScript(code) as Promise<T>
  const rootLen = await js<number>('document.getElementById("root").innerText.length')
  console.log('SMOKE root text length', rootLen)
  const pages = (process.env.MYSPACE_PAGES || 'dashboard,planner,notes,calendar,habits,goals,study,journal,settings').split(',')
  const themes = (process.env.MYSPACE_THEMES || 'light,dark').split(',')
  for (const theme of themes) {
    await js(`window.api.setSetting('theme', '${theme}')`)
    await wait(500)
    for (const p of pages) {
      await js(`location.hash = '#/${p}'`)
      await wait(900)
      const img = await win.webContents.capturePage()
      fs.writeFileSync(path.join(out, `${theme}-${p}.png`), img.toPNG())
    }
  }
  const extra = process.env.MYSPACE_EXTRA
  if (extra) { try { console.log('SMOKE extra ->', JSON.stringify(await js<unknown>(extra))) } catch (e) { console.log('SMOKE extra error', String(e)) } }
  if (extra) { fs.writeFileSync(path.join(out, 'extra.png'), (await win.webContents.capturePage()).toPNG()) }
  console.log('SMOKE console problems:', errors.length ? '\n' + errors.join('\n') : 'none')
  console.log('SMOKE DONE')
  app.exit(0)
}
