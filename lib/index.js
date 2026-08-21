/**
 * dsh-dafeiyu — 宿主（服务端）半区。
 *
 * 一个 cordis 插件行，为 web profile 挂载「大肥鱼桌宠」能力：
 * /api/dsh-dafeiyu 状态/启动/停止/今日任务路由、dafeiyu_pet 智能体工具、
 * 系统提示词通告与设置面板。桌宠本体是 Python 桌面应用，由 launch 路由
 * 以脱离控制台方式拉起（应用目录含 main.pyw 时用 pythonw 脚本模式，否则用打包的 .exe）。
 */

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import z from '@deepseek-ai/schemastery'
import { installSettingsSection, settingsNamespace } from '@deepseek-ai/dsh-settings'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { makeRoutes } from './routes.js'
import * as pet from './launcher.js'
import * as tasks from './tasks.js'

/** 稳定 cordis 插件名。 */
export const name = 'dafeiyu'

/** 挂载前需要的宿主服务。 */
export const inject = ['webServer', 'tools', 'systemPrompt']

/** 设置命名空间。 */
export const DAFEIYU_SETTINGS_NAMESPACE = settingsNamespace('dsh-dafeiyu')

/** 桌宠应用默认目录：代码里不写死任何本机路径（隐私）。
 *  本机路径放在插件目录的 local.json（如 {"appPath": "C:/..."}），不随分发走。 */
const DEFAULT_APP_PATH = ''

const PKG_ROOT = fileURLToPath(new URL('..', import.meta.url))
const LOCAL_JSON = join(PKG_ROOT, 'local.json')

function readLocal() {
  try {
    if (!existsSync(LOCAL_JSON)) return {}
    return JSON.parse(readFileSync(LOCAL_JSON, 'utf8'))
  } catch {
    return {}
  }
}

/** appPath 解析顺序：设置 → 本机 local.json → 空（用户在设置里配置）。 */
function resolveAppPathDefault() {
  return DEFAULT_APP_PATH || readLocal().appPath || ''
}

export const Config = z.object({
  enabled: z.boolean().default(true),
  announceToAgent: z.boolean().default(true),
  appPath: z.string().default(DEFAULT_APP_PATH),
  exePath: z.string().default(''),
  pythonwPath: z.string().default(''),
})

const DEFAULTS = {
  enabled: true,
  announceToAgent: true,
  appPath: '',
  exePath: '',
  pythonwPath: '',
}

const SECTION_ORDER = 170

export const GUIDANCE =
  '本机已安装 dsh-dafeiyu 插件（大肥鱼桌宠 · DeepSeek Harness 插件版）：在 dsh web 侧边栏提供「大肥鱼桌宠」入口，可启动/停止桌面宠物（Python 桌面应用，应用目录含 main.pyw 时以 pythonw 运行，否则用打包的 exe），并在面板中查看与管理今日任务（勾选完成/新增/删除，含长期计划自动并入）。能力：侧边栏「大肥鱼桌宠」入口；agent 可通过 dafeiyu_pet 工具查询状态、启动/停止桌宠、查看今日任务、勾选任务。数据与应用版共用 <appPath>/data/*.json。限制：桌宠窗口面向本机用户；loopback-only 接口不对外网开放；启动/停止需要正确配置 appPath（可在 DSH 设置中配置，本机默认读取插件目录 local.json）。用户提到「大肥鱼 / 桌宠 / 启动桌宠 / 今日任务」时即指本插件，请据此协作。'

/** 智能体工具输出渲染（唯一文本形状）。 */
function text(value) {
  return [{ type: 'text', text: value }]
}

/** 构建 dafeiyu_pet 智能体工具。 */
function dafeiyuTool(resolve) {
  return defineTool({
    name: 'dafeiyu_pet',
    description:
      '管理桌面宠物「大肥鱼桌宠」：查询运行状态、启动/停止桌宠、查看今日任务、勾选完成任务。触发词：大肥鱼、桌宠、启动桌宠、今日任务。',
    parameters: {
      action: {
        type: 'string',
        enum: ['status', 'launch', 'stop', 'today', 'toggle'],
        description: '动作：status 查询 / launch 启动 / stop 停止 / today 今日任务 / toggle 勾选任务',
      },
      taskId: { type: 'string', description: 'action=toggle 时必填：任务 id' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean', required: true },
          result: { type: 'json' },
          error: { type: 'string' },
        },
      },
      render: (_args, value) =>
        text(
          value.ok
            ? `dafeiyu: ${JSON.stringify(value.result ?? {})}`
            : `dafeiyu failed: ${value.error ?? 'unknown error'}`,
        ),
    },
    async execute(args) {
      const cfg = resolve()
      if (!cfg.enabled) return { ok: false, error: 'plugin disabled' }
      const date = tasks.todayDate()
      switch (args.action) {
        case 'status':
          return { ok: true, result: pet.statusPet(cfg) }
        case 'launch':
          return { ok: true, result: pet.launchPet(cfg) }
        case 'stop':
          return { ok: true, result: pet.stopPet(cfg) }
        case 'today':
          return {
            ok: true,
            result: { date, tasks: tasks.todayTasks(cfg.appPath, date) },
          }
        case 'toggle':
          if (!args.taskId) return { ok: false, error: 'taskId required for toggle' }
          return { ok: true, result: tasks.toggleTask(cfg.appPath, date, args.taskId) }
        default:
          return { ok: false, error: `unknown action: ${args.action}` }
      }
    },
  })
}

/**
 * 挂载桌宠能力：路由、工具、通告、设置。
 */
export function apply(ctx, config) {
  let current = () => config ?? {}
  const resolve = () => {
    const value = current()
    return {
      enabled: value.enabled ?? DEFAULTS.enabled,
      announceToAgent: value.announceToAgent ?? DEFAULTS.announceToAgent,
      appPath: value.appPath || resolveAppPathDefault(),
      exePath: value.exePath ?? DEFAULTS.exePath,
      pythonwPath: value.pythonwPath ?? DEFAULTS.pythonwPath,
    }
  }

  let disposeRoutes
  let disposeTool
  let disposeSection

  const sync = () => {
    if (disposeSection !== void 0) {
      disposeSection()
      disposeSection = void 0
    }
    if (disposeRoutes !== void 0) {
      disposeRoutes()
      disposeRoutes = void 0
    }
    if (disposeTool !== void 0) {
      disposeTool()
      disposeTool = void 0
    }
    const value = resolve()
    if (!value.enabled) return
    if (value.announceToAgent) {
      disposeSection = ctx.systemPrompt.section({
        name: 'plugin:dsh-dafeiyu',
        order: SECTION_ORDER,
        text: GUIDANCE,
      })
    }
    const routes = makeRoutes({
      status: () => pet.statusPet(value),
      launch: () => pet.launchPet(value),
      stop: () => pet.stopPet(value),
      today: () => ({
        date: tasks.todayDate(),
        tasks: tasks.todayTasks(value.appPath, tasks.todayDate()),
        longterm: tasks.longtermPlans(value.appPath),
      }),
      toggle: (body) => tasks.toggleTask(value.appPath, tasks.todayDate(), body?.taskId),
      add: (body) => tasks.addTask(value.appPath, tasks.todayDate(), body?.name, body?.importance),
      remove: (body) => tasks.removeTask(value.appPath, tasks.todayDate(), body?.taskId),
    })
    disposeRoutes = ctx.effect(() => {
      const disposers = routes.map((route) => ctx.webServer.register(route))
      return () => {
        for (const dispose of disposers) dispose()
      }
    }, 'dsh-dafeiyu: routes')
    disposeTool = ctx.effect(() => {
      const disposer = ctx.tools.register(dafeiyuTool(resolve))
      return () => disposer()
    }, 'dsh-dafeiyu: tool')
  }

  installSettingsSection(ctx, DAFEIYU_SETTINGS_NAMESPACE, Config, config ?? {}, {
    setSource: (source) => {
      current = source
      sync()
    },
    onChange: sync,
  })
  sync()
}
