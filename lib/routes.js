/**
 * /api/dsh-dafeiyu 路由族：状态探测、启动/停止桌宠、今日任务读写。
 * 全部走 loopback-only 信任围栏（会拉起本地 GUI 进程、读写本地文件）。
 */

import { writeJson, isLoopbackRequest, readBody } from './http-utils.js'

export function makeRoutes(deps) {
  const { status, launch, stop, today, toggle, add, remove } = deps
  const fence = (req, res) => {
    if (!isLoopbackRequest(req)) {
      writeJson(res, 403, { error: 'forbidden: loopback-only' })
      return false
    }
    return true
  }
  const method = (req, res, want) => {
    if (req.method !== want) {
      writeJson(res, 405, { error: `method not allowed: ${req.method}` })
      return false
    }
    return true
  }
  const fail = (res, error) => writeJson(res, 500, { error: error instanceof Error ? error.message : String(error) })

  return [
    {
      kind: 'exact',
      path: '/api/dsh-dafeiyu/status',
      handler: async (req, res) => {
        if (!fence(req, res) || !method(req, res, 'GET')) return
        writeJson(res, 200, status())
      },
    },
    {
      kind: 'exact',
      path: '/api/dsh-dafeiyu/launch',
      handler: async (req, res) => {
        if (!fence(req, res) || !method(req, res, 'POST')) return
        try {
          const result = launch()
          writeJson(res, result.ok ? 200 : 409, result)
        } catch (error) {
          fail(res, error)
        }
      },
    },
    {
      kind: 'exact',
      path: '/api/dsh-dafeiyu/stop',
      handler: async (req, res) => {
        if (!fence(req, res) || !method(req, res, 'POST')) return
        try {
          writeJson(res, 200, stop())
        } catch (error) {
          fail(res, error)
        }
      },
    },
    {
      kind: 'exact',
      path: '/api/dsh-dafeiyu/today',
      handler: async (req, res) => {
        if (!fence(req, res) || !method(req, res, 'GET')) return
        try {
          writeJson(res, 200, today())
        } catch (error) {
          fail(res, error)
        }
      },
    },
    {
      kind: 'exact',
      path: '/api/dsh-dafeiyu/toggle',
      handler: async (req, res) => {
        if (!fence(req, res) || !method(req, res, 'POST')) return
        try {
          const body = await readBody(req)
          writeJson(res, 200, toggle(body))
        } catch (error) {
          fail(res, error)
        }
      },
    },
    {
      kind: 'exact',
      path: '/api/dsh-dafeiyu/add',
      handler: async (req, res) => {
        if (!fence(req, res) || !method(req, res, 'POST')) return
        try {
          const body = await readBody(req)
          writeJson(res, 200, add(body))
        } catch (error) {
          fail(res, error)
        }
      },
    },
    {
      kind: 'exact',
      path: '/api/dsh-dafeiyu/remove',
      handler: async (req, res) => {
        if (!fence(req, res) || !method(req, res, 'POST')) return
        try {
          const body = await readBody(req)
          writeJson(res, 200, remove(body))
        } catch (error) {
          fail(res, error)
        }
      },
    },
  ]
}
