/**
 * dsh-dafeiyu — 浏览器半区。
 *
 * 在 dsh web GUI 侧边栏注入「大肥鱼桌宠」入口：点击弹出控制面板（启动/停止
 * 桌宠、查看与管理今日任务）。纯 DOM 实现（无 React），与 shell 的 React
 * 调和互不干扰；挂载失败只记日志，绝不抛出。
 */
window.__ModuleLoader__.load({
  id: 'dsh-dafeiyu',
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

    /** 宿主半区路由族（同源）。 */
    const API = {
      status: '/api/dsh-dafeiyu/status',
      launch: '/api/dsh-dafeiyu/launch',
      stop: '/api/dsh-dafeiyu/stop',
      today: '/api/dsh-dafeiyu/today',
      toggle: '/api/dsh-dafeiyu/toggle',
      add: '/api/dsh-dafeiyu/add',
      remove: '/api/dsh-dafeiyu/remove',
    };

    /** 稳定选择器。 */
    const ENTRY_SELECTOR = '[data-dsh-dafeiyu-entry]';
    const PANEL_SELECTOR = '[data-dsh-dafeiyu-panel]';

    /** 侧边栏图标：一条小鱼。 */
    const FISH_ICON =
      '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 8c2.4-2.6 5.6-3.2 8.3-2.2L12.8 4.2l.6 2.2c1.7.4 1.7 3.4 0 3.8l-.6 2.2-2-1.6c-2.7 1-5.9.4-8.3-2.2z"/><circle cx="11.2" cy="8" r="0.9" fill="currentColor" stroke="none"/></svg>';

    /** 样式。 */
    function injectStyles() {
      if (document.querySelector('[data-dsh-dafeiyu-styles]')) return;
      const style = document.createElement('style');
      style.setAttribute('data-dsh-dafeiyu-styles', '');
      style.textContent = `
[data-dsh-dafeiyu-entry] {
  display: flex; align-items: center; gap: 10px; width: 100%;
  padding: 8px 12px; margin: 2px 0; border: none; border-radius: 8px;
  background: transparent; color: inherit; font: inherit; font-size: 13px;
  line-height: 1.4; text-align: left; cursor: pointer;
}
[data-dsh-dafeiyu-entry]:hover { background: color-mix(in srgb, currentColor 8%, transparent); }
[data-dsh-dafeiyu-entry-icon] {
  display: inline-flex; flex: none; width: 18px; height: 18px;
  align-items: center; justify-content: center; color: inherit;
}
[data-dsh-dafeiyu-entry-label] { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
[data-dsh-dafeiyu-panel] {
  position: fixed; top: 64px; right: 16px; width: 390px; max-height: calc(100vh - 96px);
  overflow-y: auto; background: #ffffff; border: 1px solid #dbe3ec; border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.18); z-index: 2147483645;
  font-size: 13px; color: #111111; padding: 14px 16px;
  box-sizing: border-box; display: none;
}
[data-dsh-dafeiyu-panel][data-visible='true'] { display: block; }
[data-dsh-dafeiyu-panel] .df-head {
  display: flex; align-items: center; gap: 8px; margin-bottom: 10px;
}
[data-dsh-dafeiyu-panel] .df-title { font-size: 15px; font-weight: 700; color: #16365c; flex: 1; }
[data-dsh-dafeiyu-panel] .df-link {
  background: transparent; border: none; color: #7a8794; font-size: 12px;
  cursor: pointer; padding: 2px 6px; border-radius: 6px;
}
[data-dsh-dafeiyu-panel] .df-link:hover { background: #eef1f5; color: #111; }
[data-dsh-dafeiyu-panel] .df-status {
  display: flex; align-items: center; gap: 8px; margin-bottom: 10px;
  padding: 8px 10px; background: #f7f9fc; border-radius: 8px;
}
[data-dsh-dafeiyu-panel] .df-dot { width: 8px; height: 8px; border-radius: 50%; background: #c0392b; }
[data-dsh-dafeiyu-panel] .df-dot[data-running='true'] { background: #27ae60; }
[data-dsh-dafeiyu-panel] .df-status-text { flex: 1; color: #33404f; }
[data-dsh-dafeiyu-panel] .df-btn {
  background: #2f7fdd; color: #fff; border: none; border-radius: 8px;
  padding: 5px 12px; font-size: 12px; cursor: pointer;
}
[data-dsh-dafeiyu-panel] .df-btn:hover { background: #1f6ac8; }
[data-dsh-dafeiyu-panel] .df-btn:disabled { opacity: 0.5; cursor: default; }
[data-dsh-dafeiyu-panel] .df-btn.ghost { background: #f1f4f8; color: #111; }
[data-dsh-dafeiyu-panel] .df-btn.ghost:hover { background: #e3e9f0; }
[data-dsh-dafeiyu-panel] .df-section { margin: 10px 0 6px; font-weight: 600; color: #33404f; }
[data-dsh-dafeiyu-panel] .df-task {
  display: flex; align-items: center; gap: 8px; padding: 5px 6px; border-radius: 6px;
}
[data-dsh-dafeiyu-panel] .df-task:hover { background: #f7f9fc; }
[data-dsh-dafeiyu-panel] .df-task-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #111; }
[data-dsh-dafeiyu-panel] .df-task.done .df-task-name { color: #b8c2cd; text-decoration: line-through; }
[data-dsh-dafeiyu-panel] .df-task-star { color: #d4a017; font-size: 12px; }
[data-dsh-dafeiyu-panel] .df-task-x {
  background: transparent; border: none; color: #b8c2cd; font-size: 12px;
  cursor: pointer; padding: 2px 4px; border-radius: 4px;
}
[data-dsh-dafeiyu-panel] .df-task-x:hover { color: #c0392b; background: #fdecea; }
[data-dsh-dafeiyu-panel] .df-add { display: flex; gap: 6px; margin-top: 8px; }
[data-dsh-dafeiyu-panel] .df-add input {
  flex: 1; border: 1px solid #d5dee8; border-radius: 6px; padding: 5px 8px;
  font-size: 12px; color: #111; background: #fff;
}
[data-dsh-dafeiyu-panel] .df-add select {
  border: 1px solid #d5dee8; border-radius: 6px; padding: 5px 4px; font-size: 12px; color: #111; background: #fff;
}
[data-dsh-dafeiyu-panel] .df-empty { color: #8894a2; padding: 6px 2px; }
[data-dsh-dafeiyu-panel] .df-hint { color: #8894a2; font-size: 12px; margin-top: 8px; }
[data-dsh-dafeiyu-toast] {
  position: fixed; top: 16px; left: 50%; transform: translateX(-50%);
  z-index: 2147483646; max-width: min(420px, calc(100vw - 32px));
  padding: 9px 16px; border-radius: 10px; background: rgba(20,22,26,0.92); color: #f2f4f8;
  font-size: 13px; line-height: 1.5; box-shadow: 0 6px 24px rgba(0,0,0,0.28);
  opacity: 0; transform: translateX(-50%) translateY(-6px);
  transition: opacity 0.18s ease, transform 0.18s ease; pointer-events: none;
}
[data-dsh-dafeiyu-toast][data-visible='true'] { opacity: 1; transform: translateX(-50%) translateY(0); }
[data-dsh-dafeiyu-toast][data-kind='error'] { background: rgba(120,32,32,0.94); }
`;
      document.head.appendChild(style);
    }

    /** 轻量 toast。 */
    let toastEl = null;
    let toastTimer = null;
    function toast(message, kind) {
      if (toastEl === null) {
        toastEl = document.createElement('div');
        toastEl.setAttribute('data-dsh-dafeiyu-toast', '');
        document.body.appendChild(toastEl);
      }
      toastEl.textContent = message;
      toastEl.dataset.kind = kind === 'error' ? 'error' : 'info';
      requestAnimationFrame(() => {
        toastEl.dataset.visible = 'true';
      });
      if (toastTimer !== null) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        delete toastEl.dataset.visible;
      }, 2400);
    }

    /** JSON 请求助手。 */
    async function j(url, options) {
      try {
        const res = await fetch(url, options);
        return await res.json();
      } catch {
        return null;
      }
    }

    /** 侧边栏入口 → 面板开关。 */
    let panel = null;
    function togglePanel() {
      if (panel === null) buildPanel();
      const visible = panel.dataset.visible === 'true';
      panel.dataset.visible = visible ? 'false' : 'true';
      if (!visible) refreshPanel();
    }

    function buildPanel() {
      panel = document.createElement('div');
      panel.setAttribute('data-dsh-dafeiyu-panel', '');
      panel.innerHTML = `
        <div class="df-head">
          <span class="df-title">🐟 大肥鱼桌宠</span>
          <button type="button" class="df-link" data-act="refresh">刷新</button>
          <button type="button" class="df-link" data-act="close">✕</button>
        </div>
        <div class="df-status">
          <span class="df-dot" data-role="dot"></span>
          <span class="df-status-text" data-role="status">查询中…</span>
          <button type="button" class="df-btn" data-act="launch">启动</button>
          <button type="button" class="df-btn ghost" data-act="stop">停止</button>
        </div>
        <div class="df-section">今日任务</div>
        <div data-role="tasks"><div class="df-empty">加载中…</div></div>
        <div class="df-add">
          <input data-role="new-name" placeholder="新任务" />
          <select data-role="new-imp">
            <option value="1">★1</option><option value="2" selected>★2</option>
            <option value="3">★3</option><option value="4">★4</option><option value="5">★5</option>
          </select>
          <button type="button" class="df-btn" data-act="add">添加</button>
        </div>
        <div class="df-hint" data-role="hint"></div>
      `;
      document.body.appendChild(panel);
      panel.querySelector('[data-act="close"]').addEventListener('click', () => {
        panel.dataset.visible = 'false';
      });
      panel.querySelector('[data-act="refresh"]').addEventListener('click', refreshPanel);
      panel.querySelector('[data-act="launch"]').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        const r = await j(API.launch, { method: 'POST' });
        if (r && r.ok) toast('桌宠已启动');
        else toast((r && r.error) || '启动失败', 'error');
        btn.disabled = false;
        refreshPanel();
      });
      panel.querySelector('[data-act="stop"]').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        const r = await j(API.stop, { method: 'POST' });
        if (r && r.ok) toast('桌宠已停止');
        else toast((r && r.error) || '停止失败', 'error');
        btn.disabled = false;
        refreshPanel();
      });
      panel.querySelector('[data-act="add"]').addEventListener('click', async () => {
        const input = panel.querySelector('[data-role="new-name"]');
        const name = input.value.trim();
        if (!name) return;
        const imp = Number(panel.querySelector('[data-role="new-imp"]').value);
        const r = await j(API.add, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name, importance: imp }),
        });
        if (r && r.ok) {
          input.value = '';
          refreshPanel();
        } else toast((r && r.error) || '添加失败', 'error');
      });
    }

    /** 刷新面板：状态 + 今日任务。 */
    async function refreshPanel() {
      if (panel === null) return;
      const status = await j(API.status);
      const statusEl = panel.querySelector('[data-role="status"]');
      const dot = panel.querySelector('[data-role="dot"]');
      if (status && status.supported) {
        dot.dataset.running = String(status.running);
        statusEl.textContent = status.running
          ? `运行中（pid ${status.pid}）`
          : status.exeAvailable
            ? '未运行（可用 .exe）'
            : '未运行（脚本模式）';
      } else {
        dot.dataset.running = 'false';
        statusEl.textContent = '不可用：请先在 DSH 设置中配置 appPath';
      }
      const data = await j(API.today);
      const box = panel.querySelector('[data-role="tasks"]');
      const hint = panel.querySelector('[data-role="hint"]');
      if (!data) {
        box.innerHTML = '<div class="df-empty">读取任务失败</div>';
        return;
      }
      const list = data.tasks || [];
      if (list.length === 0) {
        box.innerHTML = '<div class="df-empty">今天还没有任务</div>';
      } else {
        box.innerHTML = '';
        for (const t of list) {
          const row = document.createElement('div');
          row.className = 'df-task' + (t.done ? ' done' : '');
          row.innerHTML =
            '<input type="checkbox"' + (t.done ? ' checked' : '') + ' />' +
            '<span class="df-task-name"></span>' +
            '<span class="df-task-star">★' + (t.importance ?? 1) + '</span>' +
            '<button type="button" class="df-task-x">删除</button>';
          row.querySelector('.df-task-name').textContent = t.name;
          row.querySelector('input').addEventListener('change', async () => {
            await j(API.toggle, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ taskId: t.id }),
            });
            refreshPanel();
          });
          row.querySelector('.df-task-x').addEventListener('click', async () => {
            await j(API.remove, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ taskId: t.id }),
            });
            refreshPanel();
          });
          box.appendChild(row);
        }
      }
      const plans = data.longterm || [];
      hint.textContent = `长期计划 ${plans.length} 条` + (plans.length > 0 ? '：' + plans.slice(0, 3).map((p) => p.name).join('、') : '');
    }

    // ---- 侧边栏入口（与 dsh-desktop 相同的 DOM 注入方式） ----

    function createEntry() {
      const entry = document.createElement('button');
      entry.type = 'button';
      entry.dataset.dshDafeiyuEntry = '';
      entry.setAttribute('aria-label', '大肥鱼桌宠');
      entry.setAttribute('title', '大肥鱼桌宠（启动/停止 + 今日任务）');
      entry.innerHTML =
        '<span data-dsh-dafeiyu-entry-icon>' + FISH_ICON + '</span>' +
        '<span data-dsh-dafeiyu-entry-label>大肥鱼桌宠</span>';
      entry.addEventListener('click', togglePanel);
      return entry;
    }

    function sidebarRoot() {
      const column = document.querySelector('[data-pane="sidebar"], [class*="sidebarCol"]');
      if (column === null) return undefined;
      const logoOwner = column.querySelector('[class*="logoRow"]')?.parentElement;
      return logoOwner ?? column.firstElementChild;
    }

    function newSessionButton(root) {
      const nested = root.querySelector('button[class*="newSession"]');
      if (nested !== null) return nested;
      for (const child of root.children) {
        if (child.tagName === 'BUTTON') return child;
      }
      return undefined;
    }

    function placeEntry(root, entry) {
      const button = newSessionButton(root);
      if (button === undefined) return false;
      if (entry.parentElement !== root) {
        const row = button.closest('[class*="logoRow"]');
        const base = row !== null && row.parentElement === root ? row : button;
        const family = Array.from(root.children).filter(
          (el) =>
            el instanceof HTMLElement &&
            el.matches(
              '[data-dsh-taskboard-entry], [data-dsh-ssh-entry], [data-dsh-desktop-entry], [data-dsh-dafeiyu-entry]',
            ),
        );
        const anchor =
          family.length > 0 ? family[family.length - 1].nextElementSibling : base.nextElementSibling;
        root.insertBefore(entry, anchor);
      }
      return true;
    }

    function mountSidebarEntry() {
      const entry = createEntry();
      let root;
      let placed = false;

      const tryPlace = () => {
        if (root !== undefined && !root.isConnected) {
          rootObserver.disconnect();
          root = undefined;
          placed = false;
        }
        if (placed) {
          if (document.body.contains(entry)) return;
          rootObserver.disconnect();
          root = undefined;
          placed = false;
        }
        root ??= sidebarRoot();
        if (root === undefined) return;
        placed = placeEntry(root, entry);
        if (placed) rootObserver.observe(root, { childList: true, subtree: true });
      };

      const waitObserver = new MutationObserver(() => {
        tryPlace();
      });
      waitObserver.observe(document.body, { childList: true, subtree: true });

      const rootObserver = new MutationObserver(() => {
        if (root === undefined || !root.isConnected) {
          placed = false;
          tryPlace();
          return;
        }
        if (!root.contains(entry)) {
          placed = placeEntry(root, entry);
        }
      });

      tryPlace();

      return () => {
        waitObserver.disconnect();
        rootObserver.disconnect();
        entry.remove();
        if (panel !== null) panel.remove();
        document.querySelectorAll('[data-dsh-dafeiyu-styles], [data-dsh-dafeiyu-toast]').forEach((el) => el.remove());
      };
    }

    const inject = ['slots', 'locale'];

    function apply(ctx) {
      try {
        injectStyles();
        mountSidebarEntry();
      } catch (error) {
        console.warn('[dsh-dafeiyu] mount failed:', error);
      }
      ctx.effect(
        () => () => {
          // 面板/入口挂在文档级，卸载时由清理函数处理
        },
        'dsh-dafeiyu: ui',
      );
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
