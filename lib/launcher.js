/**
 * 大肥鱼桌宠 launcher（宿主半区）：解析桌宠应用目录与启动器（.exe 或 pythonw），
 * 以脱离控制台方式拉起/停止桌面宠物进程，并用 pid 文件记录运行状态。
 * 纯 Node，无 cordis 依赖，可单测。
 */

import { spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

function pidFile(appPath) {
  return join(appPath, 'data', 'pet.pid')
}

/** 解析桌宠应用目录；未配置或不存在时返回 null。 */
export function resolveAppPath(configured) {
  if (typeof configured === 'string' && configured.length > 0 && existsSync(configured)) return configured
  return null
}

/** 解析 pythonw 可执行文件：配置优先 → 常见安装目录 → PATH 兜底。 */
export function resolvePythonw(configured) {
  if (typeof configured === 'string' && configured.length > 0 && existsSync(configured)) return configured
  const base = process.env.LOCALAPPDATA
  if (base) {
    const programs = join(base, 'Programs', 'Python')
    if (existsSync(programs)) {
      try {
        const dirs = readdirSync(programs).sort().reverse()
        for (const dir of dirs) {
          const pw = join(programs, dir, 'pythonw.exe')
          if (existsSync(pw)) return pw
        }
      } catch {
        /* ignore */
      }
    }
  }
  return 'pythonw'
}

/** 解析桌宠 .exe（若已打包）；否则返回 null（走 pythonw 脚本模式）。 */
export function resolveExe(configured, appPath) {
  if (typeof configured === 'string' && configured.length > 0 && existsSync(configured)) return configured
  if (appPath) {
    for (const candidate of [join(appPath, '大肥鱼桌宠.exe'), join(appPath, 'dist', '大肥鱼桌宠.exe')]) {
      if (existsSync(candidate)) return candidate
    }
  }
  return null
}

function readPid(appPath) {
  if (!appPath) return null
  try {
    const raw = readFileSync(pidFile(appPath), 'utf8').trim()
    const pid = Number(raw)
    return Number.isInteger(pid) && pid > 0 ? pid : null
  } catch {
    return null
  }
}

function writePid(appPath, pid) {
  if (!appPath) return
  mkdirSync(join(appPath, 'data'), { recursive: true })
  writeFileSync(pidFile(appPath), String(pid), 'utf8')
}

function clearPid(appPath) {
  if (!appPath) return
  try {
    rmSync(pidFile(appPath), { force: true })
  } catch {
    /* ignore */
  }
}

export function isAlive(pid) {
  if (!pid) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

/** 启动桌宠（detached、无控制台）。返回 { ok, pid?, error? }。 */
export function launchPet({ appPath, exePath, pythonwPath }) {
  const app = resolveAppPath(appPath)
  if (!app) return { ok: false, error: '未找到桌宠应用目录，请在 DSH 设置里配置 appPath' }
  // 单实例：已在运行则直接返回
  const existing = readPid(app)
  if (existing && isAlive(existing)) return { ok: true, alreadyRunning: true, pid: existing }
  // 优先脚本模式：应用目录里有 main.pyw（带 data/ 与 assets/，与用户实际使用的桌宠一致）。
  // 仅当显式配置了 exePath、或目录里没有 main.pyw 时才用 .exe。
  const exeOverride = typeof exePath === 'string' && exePath.length > 0 ? resolveExe(exePath, app) : null
  const hasScript = existsSync(join(app, 'main.pyw'))
  const exe = exeOverride || (!hasScript ? resolveExe('', app) : null)
  let child
  try {
    if (exe) {
      child = spawn(exe, [], { cwd: app, detached: true, stdio: 'ignore', windowsHide: true })
    } else {
      const pythonw = resolvePythonw(pythonwPath)
      child = spawn(pythonw, ['main.pyw'], { cwd: app, detached: true, stdio: 'ignore', windowsHide: true })
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
  child.unref()
  writePid(app, child.pid)
  return { ok: true, pid: child.pid }
}

/** 停止桌宠（按 pid 文件）。返回 { ok, stopped, pid? }。 */
export function stopPet({ appPath }) {
  const app = resolveAppPath(appPath)
  if (!app) return { ok: false, error: 'appPath 未配置' }
  const pid = readPid(app)
  if (pid && isAlive(pid)) {
    try {
      process.kill(pid)
    } catch {
      /* ignore */
    }
    clearPid(app)
    return { ok: true, stopped: true, pid }
  }
  clearPid(app)
  return { ok: true, stopped: false }
}

/** 状态探测。 */
export function statusPet({ appPath, exePath, pythonwPath }) {
  const app = resolveAppPath(appPath)
  const pid = readPid(app)
  const running = pid !== null && isAlive(pid)
  return {
    supported: app !== null,
    running,
    pid: running ? pid : null,
    appPath: app,
    scriptAvailable: app !== null && existsSync(join(app, 'main.pyw')),
    exeAvailable: app !== null && resolveExe(exePath, app) !== null,
    pythonw: resolvePythonw(pythonwPath),
  }
}
