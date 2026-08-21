/**
 * 大肥鱼桌宠数据读写（宿主半区）：与 Python 应用共用同一份 data/*.json。
 * 格式必须与应用版一致（tasks.json / longterm.json）。
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'

export function todayDate() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function readJson(file, fallback) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

function writeJson(file, data) {
  mkdirSync(join(file, '..'), { recursive: true })
  writeFileSync(file, JSON.stringify(data, null, 2), 'utf8')
}

function dayFile(appPath) {
  return join(appPath, 'data', 'tasks.json')
}

function readDay(appPath, date) {
  const all = readJson(dayFile(appPath), {})
  return all[date] ?? { tasks: [], removed_longterm: [] }
}

function writeDay(appPath, date, day) {
  const all = readJson(dayFile(appPath), {})
  all[date] = day
  writeJson(dayFile(appPath), all)
}

function activeLongterm(plans, date) {
  return (plans || []).filter(
    (p) =>
      p.active !== false &&
      (!p.start || date >= p.start) &&
      (!p.end || date <= p.end),
  )
}

function sortTasks(tasks) {
  const inc = tasks.filter((t) => !t.done).sort((a, b) => (b.importance ?? 1) - (a.importance ?? 1))
  const done = tasks.filter((t) => t.done)
  return inc.concat(done)
}

/** 今日任务（含长期计划自动并入），未完成置顶按重要度排序。 */
export function todayTasks(appPath, date) {
  const day = readDay(appPath, date)
  const removed = new Set(day.removed_longterm || [])
  const plans = readJson(join(appPath, 'data', 'longterm.json'), [])
  const tasks = [...(day.tasks || [])]
  for (const p of activeLongterm(plans, date)) {
    if (removed.has(p.id)) continue
    if (tasks.some((t) => t.longterm_id === p.id)) continue
    tasks.push({
      id: 'lt_' + p.id,
      name: p.name,
      importance: p.importance ?? 1,
      done: false,
      source: 'longterm',
      longterm_id: p.id,
    })
  }
  return sortTasks(tasks)
}

/** 长期计划列表（供面板展示）。 */
export function longtermPlans(appPath) {
  return readJson(join(appPath, 'data', 'longterm.json'), [])
}

export function toggleTask(appPath, date, taskId) {
  const day = readDay(appPath, date)
  const task = (day.tasks || []).find((t) => t.id === taskId)
  if (!task) return { ok: false, error: '任务不存在' }
  task.done = !task.done
  writeDay(appPath, date, day)
  return { ok: true, task }
}

export function addTask(appPath, date, name, importance) {
  const day = readDay(appPath, date)
  const task = {
    id: randomUUID().slice(0, 8),
    name: String(name),
    importance: Number.isInteger(importance) && importance >= 1 && importance <= 5 ? importance : 3,
    done: false,
    source: 'manual',
  }
  day.tasks = day.tasks || []
  day.tasks.push(task)
  writeDay(appPath, date, day)
  return { ok: true, task }
}

export function removeTask(appPath, date, taskId) {
  const day = readDay(appPath, date)
  const removed = day.tasks || []
  const target = removed.find((t) => t.id === taskId)
  day.tasks = removed.filter((t) => t.id !== taskId)
  if (target?.longterm_id) {
    day.removed_longterm = [...new Set([...(day.removed_longterm || []), target.longterm_id])]
  }
  writeDay(appPath, date, day)
  return { ok: true }
}
