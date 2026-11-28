import { settle, playMotion, cancelMotion, disposeMotion } from './motion.js';
// Framework-neutral reference controllers. Each mount returns a cleanup function.
const all = (root, selector) => [...root.querySelectorAll(selector)];

export function mountMenu(root, onAction = () => {}) {
  const abort = new AbortController();
  const opts = { signal: abort.signal };
  const trigger = root.querySelector('[data-menu-trigger]');
  const menu = root.querySelector('[role="menu"]');
  const items = () => all(menu, '[role="menuitem"]').filter((item) => !item.disabled && item.getAttribute('aria-disabled') !== 'true');
  const focusItem = (item) => { items().forEach(entry=>entry.tabIndex=entry===item?0:-1); item?.focus(); };
  const close = (restore = false) => { menu.hidden = true; trigger.setAttribute('aria-expanded','false'); if (restore) trigger.focus(); };
  const open = (last = false) => {
    if (trigger.disabled) return;
    menu.hidden = false; trigger.setAttribute('aria-expanded','true');
    const bounds = trigger.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(bounds.left, innerWidth-menu.offsetWidth-8))}px`;
    menu.style.top = `${Math.max(8, Math.min(bounds.bottom+4, innerHeight-menu.offsetHeight-8))}px`;
    focusItem(last ? items().at(-1) : items()[0]);
  };
  trigger.addEventListener('click', () => menu.hidden ? open() : close(), opts);
  trigger.addEventListener('keydown', (event) => { if (['ArrowDown','ArrowUp'].includes(event.key)) { event.preventDefault(); open(event.key === 'ArrowUp'); } }, opts);
  menu.addEventListener('keydown', (event) => {
    const list = items(), index = list.indexOf(document.activeElement);
    if (event.key === 'Escape') { event.preventDefault(); close(true); return; }
    if (event.key === 'Tab') { close(true); return; }
    let next;
    if (event.key === 'ArrowDown') next = (index+1)%list.length;
    if (event.key === 'ArrowUp') next = (index-1+list.length)%list.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = list.length-1;
    if (next !== undefined) { event.preventDefault(); focusItem(list[next]); }
  }, opts);
  menu.addEventListener('click', (event) => {
    const item = event.target.closest('[role="menuitem"]');
    if (!item || !menu.contains(item) || item.disabled || item.getAttribute('aria-disabled') === 'true') return;
    close(true); onAction(item.dataset.action);
  }, opts);
  document.addEventListener('click', (event) => { if (!root.contains(event.target)) close(); }, opts);
  root.addEventListener('focusout', () => queueMicrotask(() => { if (!root.contains(document.activeElement)) close(); }), opts);
  close();
  return () => {abort.abort();disposeMotion(root);};
}

export function mountTabs(root) {
  const abort = new AbortController();
  const tabs = all(root, '[role="tab"]');
  const available = tabs.filter((tab) => !tab.disabled);
  const list=root.querySelector('[role="tablist"]');
  const marker=document.createElement('span');
  marker.className='xu-tab-marker';marker.setAttribute('aria-hidden','true');
  list.append(marker);list.dataset.motionReady='true';
  const position=(target,animate=true)=>{
    const from=getComputedStyle(marker).transform;
    const bounds=target.getBoundingClientRect(),frame=list.getBoundingClientRect();
    const next=`translate(${bounds.left-frame.left}px,${bounds.bottom-frame.top-2}px) scaleX(${bounds.width})`;
    marker.style.transform=next;
    if (animate) playMotion(marker,[{transform:from},{transform:next}]);
    else cancelMotion(marker);
  };
  const activate = (target, focus = true) => {
    tabs.forEach((tab) => {
      const selected = tab === target;
      tab.setAttribute('aria-selected', String(selected)); tab.tabIndex = selected ? 0 : -1;
      const panel = root.querySelector(`#${tab.getAttribute('aria-controls')}`);
      panel.hidden = !selected;
      if (selected && focus) settle(panel);
      if (!selected) cancelMotion(panel);
    });
    if (focus) target.focus();
    position(target,focus);
  };
  available.forEach((tab) => {
    tab.addEventListener('click', () => activate(tab), { signal:abort.signal });
    tab.addEventListener('keydown', (event) => {
      let index = available.indexOf(tab);
      if (event.key === 'ArrowRight') index = (index+1)%available.length;
      else if (event.key === 'ArrowLeft') index = (index-1+available.length)%available.length;
      else if (event.key === 'Home') index = 0;
      else if (event.key === 'End') index = available.length-1;
      else return;
      event.preventDefault(); activate(available[index]);
    }, { signal:abort.signal });
  });
  activate(tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') || available[0], false);
  const observer=new ResizeObserver(()=>position(tabs.find(tab=>tab.getAttribute('aria-selected')==='true'),false));
  observer.observe(list);
  return () => {abort.abort();observer.disconnect();disposeMotion(root);marker.remove();delete list.dataset.motionReady;};
}

export function mountPagedTable(root, records) {
  const abort = new AbortController(), opts = { signal:abort.signal };
  const items = records.map((item, idx) => ({ ...item, id: idx }));
  const input = root.querySelector('[data-table-search]'), body = root.querySelector('tbody');
  const previous = root.querySelector('[data-previous]'), next = root.querySelector('[data-next]');
  const status = root.querySelector('.pagination [role="status"]'), clear = root.querySelector('[data-clear]');
  const sort = root.querySelector('[data-sort]');
  const selectAll = root.querySelector('[data-table-select-all]');
  const batchBar = root.querySelector('[data-table-batch]');
  const selectedCount = root.querySelector('[data-table-selected-count]');
  const clearSelection = root.querySelector('[data-table-clear-selection]');
  const feedback = root.querySelector('[data-table-feedback]');
  const selected = new Set();
  let page = 1, ascending = true, editingId = null;
  const size = 4;
  const announce = (msg) => { if (feedback) feedback.textContent = msg; };
  const visibleRows = () => {
    const query = input.value.trim().toLowerCase();
    return items.filter((item) => `${item.name} ${item.platform}`.toLowerCase().includes(query))
      .sort((a,b) => ascending ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));
  };
  const syncSelectionChrome = (pageRows) => {
    if (selectAll) {
      const checkedOnPage = pageRows.filter((item) => selected.has(item.id)).length;
      selectAll.disabled = pageRows.length === 0;
      selectAll.checked = pageRows.length > 0 && checkedOnPage === pageRows.length;
      selectAll.indeterminate = checkedOnPage > 0 && checkedOnPage < pageRows.length;
    }
    if (batchBar && selectedCount) {
      batchBar.hidden = selected.size === 0;
      selectedCount.textContent = `已选择 ${selected.size} 项`;
    }
  };
  const update = (focusRowId = null) => {
    const query = input.value.trim().toLowerCase();
    const rows = visibleRows();
    const pages = Math.max(1,Math.ceil(rows.length/size)); page = Math.min(page,pages);
    const pageRows = rows.slice((page-1)*size,page*size);
    body.replaceChildren();
    pageRows.forEach((item) => {
      const row = document.createElement('tr');
      const checkCell = document.createElement('td');
      checkCell.className = 'table-check-col';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.className = 'xu-checkbox';
      box.dataset.rowSelect = String(item.id);
      box.checked = selected.has(item.id);
      box.setAttribute('aria-label', `选择 ${item.name}`);
      checkCell.append(box);
      row.append(checkCell);

      const nameCell = document.createElement('td');
      if (editingId === item.id) {
        const wrap = document.createElement('div');
        wrap.className = 'table-cell-edit-wrap';
        const editor = document.createElement('input');
        editor.type = 'text';
        editor.className = 'xu-input';
        editor.value = item.name;
        editor.maxLength = 40;
        editor.dataset.cellInput = String(item.id);
        editor.setAttribute('aria-label', `编辑 ${item.name} 名称`);
        wrap.append(editor);
        nameCell.append(wrap);
      } else {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'table-cell-btn';
        btn.dataset.editRow = String(item.id);
        btn.setAttribute('aria-label', `编辑 ${item.name}`);
        const labelSpan = document.createElement('span');
        labelSpan.textContent = item.name;
        const svgNs = 'http://www.w3.org/2000/svg';
        const pencil = document.createElementNS(svgNs, 'svg');
        pencil.setAttribute('class', 'xu-icon');
        pencil.setAttribute('aria-hidden', 'true');
        pencil.setAttribute('focusable', 'false');
        const use = document.createElementNS(svgNs, 'use');
        use.setAttribute('href', './assets/icons.svg#pencil');
        pencil.append(use);
        btn.append(labelSpan, pencil);
        nameCell.append(btn);
      }
      row.append(nameCell);

      const platformCell = document.createElement('td');
      platformCell.className = 'mono small';
      platformCell.textContent = item.platform;
      row.append(platformCell);

      const statusCell = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `xu-badge ${item.status === '进行中' ? 'success' : 'warning'}`;
      badge.textContent = item.status;
      statusCell.append(badge);
      row.append(statusCell);

      body.append(row);
    });
    if (!rows.length) {
      const row = document.createElement('tr'), cell = document.createElement('td');
      cell.colSpan = 4; cell.textContent = '没有匹配的项目，请清空筛选。';
      row.append(cell); body.append(row);
    }
    previous.disabled = page === 1; next.disabled = page === pages;
    status.textContent = `记录数：${rows.length} · 页码 ${page} / ${pages}`;
    sort.closest('th').setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
    clear.hidden = !query;
    syncSelectionChrome(pageRows);
    if (editingId !== null) {
      const activeInput = body.querySelector(`[data-cell-input="${editingId}"]`);
      activeInput?.focus();
      activeInput?.select();
    } else if (focusRowId !== null) {
      body.querySelector(`[data-edit-row="${focusRowId}"]`)?.focus();
    }
  };
  body.addEventListener('change', (event) => {
    const box = event.target.closest('[data-row-select]');
    if (!box) return;
    const id = Number(box.dataset.rowSelect);
    if (box.checked) selected.add(id);
    else selected.delete(id);
    const rows = visibleRows();
    syncSelectionChrome(rows.slice((page-1)*size,page*size));
    announce(`已选择 ${selected.size} 项。`);
  }, opts);
  body.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-edit-row]');
    if (!btn) return;
    editingId = Number(btn.dataset.editRow);
    update();
  }, opts);
  body.addEventListener('keydown', (event) => {
    const btn = event.target.closest('[data-edit-row]');
    if (btn && event.key === 'F2') {
      event.preventDefault();
      editingId = Number(btn.dataset.editRow);
      update();
      return;
    }
    const cellInput = event.target.closest('[data-cell-input]');
    if (!cellInput) return;
    const id = Number(cellInput.dataset.cellInput);
    if (event.key === 'Enter') {
      event.preventDefault();
      const value = cellInput.value.trim();
      const target = items.find((item) => item.id === id);
      if (target && value) {
        target.name = value;
        editingId = null;
        update(id);
        announce(`已更新项目名称：${value}`);
      } else {
        editingId = null;
        update(id);
        announce('名称不能为空，已保留原值。');
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      editingId = null;
      update(id);
      announce('已取消行内编辑，保留原值。');
    }
  }, opts);
  selectAll?.addEventListener('change', () => {
    const pageRows = visibleRows().slice((page-1)*size,page*size);
    if (selectAll.checked) pageRows.forEach((item) => selected.add(item.id));
    else pageRows.forEach((item) => selected.delete(item.id));
    update();
    announce(`已选择 ${selected.size} 项。`);
  }, opts);
  clearSelection?.addEventListener('click', () => {
    selected.clear();
    update();
    announce('已清空所有行选择。');
  }, opts);
  input.addEventListener('input', () => { page=1; editingId = null; update(); }, opts);
  previous.addEventListener('click', () => { page--; editingId = null; update(); }, opts);
  next.addEventListener('click', () => { page++; editingId = null; update(); }, opts);
  sort.addEventListener('click', () => { ascending=!ascending; editingId = null; update(); }, opts);
  clear.addEventListener('click', () => { input.value=''; page=1; editingId = null; update(); input.focus(); }, opts);
  update(); return () => {abort.abort();disposeMotion(root);};
}

export function mountTree(root, onSelect = () => {}) {
  const abort = new AbortController();
  const items = all(root,'[role="treeitem"]');
  const visible = () => items.filter((item) => !item.closest('[hidden]'));
  const focus = (item) => { items.forEach((entry) => entry.tabIndex=entry===item ? 0 : -1); item.focus(); };
  const expand = (item, value) => {
    const group = [...item.children].find((child) => child.getAttribute('role') === 'group');
    if (group) { item.setAttribute('aria-expanded', String(value)); group.hidden=!value;if(value)settle(group);else cancelMotion(group); }
  };
  const select = (item) => { items.forEach((entry) => entry.setAttribute('aria-selected',String(entry===item))); onSelect(item.dataset.path); };
  root.addEventListener('click', (event) => {
    const item = event.target.closest('[role="treeitem"]');
    if (!item || !root.contains(item)) return;
    focus(item); select(item);
    if (event.target.closest('[data-tree-toggle]')) expand(item,item.getAttribute('aria-expanded') !== 'true');
  }, { signal:abort.signal });
  root.addEventListener('keydown', (event) => {
    const item = event.target.closest('[role="treeitem"]');
    if (!item) return;
    const list=visible(), index=list.indexOf(item);
    let target;
    if (event.key === 'ArrowDown') target=list[Math.min(index+1,list.length-1)];
    else if (event.key === 'ArrowUp') target=list[Math.max(index-1,0)];
    else if (event.key === 'Home') target=list[0];
    else if (event.key === 'End') target=list.at(-1);
    else if (event.key === 'ArrowRight') {
      if (item.getAttribute('aria-expanded') === 'false') expand(item,true);
      else target=items.find((entry) => entry.dataset.parent===item.id);
    } else if (event.key === 'ArrowLeft') {
      if (item.getAttribute('aria-expanded') === 'true') expand(item,false);
      else target=items.find((entry) => entry.id===item.dataset.parent);
    } else if (['Enter',' '].includes(event.key)) select(item);
    else return;
    event.preventDefault(); if (target) focus(target);
  }, { signal:abort.signal });
  return () => {abort.abort();disposeMotion(root);};
}

export function mountSplitter(root) {
  const abort = new AbortController(), opts={ signal:abort.signal };
  const separator=root.querySelector('[role="separator"]'), status=root.querySelector('[role="status"]');
  let value=50;
  const set = (next) => {
    value=Math.round(Math.min(75,Math.max(25,next)));
    root.style.setProperty('--split-ratio',String(value/100));
    separator.setAttribute('aria-valuenow',String(value));
    separator.setAttribute('aria-valuetext',`左侧 ${value}%`);
    status.textContent=`左侧 ${value}% · 右侧 ${100-value}%`;
  };
  separator.addEventListener('keydown',(event) => {
    if (event.key==='ArrowLeft') set(value-5);
    else if (event.key==='ArrowRight') set(value+5);
    else if (event.key==='Home') set(25);
    else if (event.key==='End') set(75);
    else return;
    event.preventDefault();
  },opts);
  separator.addEventListener('pointerdown',(event) => { if (event.button===0) { separator.setPointerCapture(event.pointerId); separator.focus(); } },opts);
  separator.addEventListener('pointermove',(event) => {
    if (!separator.hasPointerCapture(event.pointerId)) return;
    const bounds=root.querySelector('[data-split-panels]').getBoundingClientRect();
    set((event.clientX-bounds.left-22)/Math.max(1,bounds.width-44)*100);
  },opts);
  const release=(event) => { if (separator.hasPointerCapture(event.pointerId)) separator.releasePointerCapture(event.pointerId); };
  separator.addEventListener('pointerup',release,opts); separator.addEventListener('pointercancel',release,opts);
  set(50); return () => {abort.abort();disposeMotion(root);};
}

export function mountChart(root) {
  const abort = new AbortController(), opts = { signal:abort.signal };
  const svg = root.querySelector('[data-chart-svg]'), empty = root.querySelector('[data-chart-empty]');
  const status = root.querySelector('[data-chart-status]'), restore = root.querySelector('[data-chart-restore]');
  const kinds = all(root, '[data-chart-kind]'), legends = all(root, '[data-chart-series]'), points = all(root, '[data-chart-point]');
  const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];
  const series = {
    fps: { label:'渲染帧率', unit:'fps', color:'var(--xu-chart-1)', values:[56, 59, 58, 60] },
    throughput: { label:'路径吞吐', unit:'kseg', color:'var(--xu-chart-2)', values:[38, 46, 52, 64] }
  };
  let kind = 'line', active = 3;
  const visible = { fps:true, throughput:true };
  const xs = [104, 224, 344, 464];
  const yOf = (v) => Math.round(180 - (v / 80) * 148);
  const render = (animate = false) => {
    kinds.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.chartKind === kind)));
    legends.forEach((btn) => btn.setAttribute('aria-pressed', String(visible[btn.dataset.chartSeries])));
    points.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === active)));
    const activeKeys = Object.keys(series).filter((key) => visible[key]);
    if (!activeKeys.length) {
      svg.innerHTML = '';
      empty.hidden = false;
      status.textContent = '暂无可见序列，请开启图例。';
      return;
    }
    empty.hidden = true;
    if (kind === 'donut') {
      const primary = series[activeKeys[0]];
      const total = primary.values.reduce((a, b) => a + b, 0);
      const r = 62, cx = 280, cy = 108, circ = 2 * Math.PI * r;
      let offset = 0;
      const palette = ['var(--xu-chart-1)', 'var(--xu-chart-2)', 'var(--xu-chart-3)', 'var(--xu-chart-4)'];
      const arcs = primary.values.map((val, i) => {
        const len = (val / total) * circ;
        const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${palette[i]}" stroke-width="${i === active ? 24 : 18}" stroke-dasharray="${Math.max(1, len - 3).toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>`;
        offset += len;
        return seg;
      }).join('');
      svg.innerHTML = `${arcs}<text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="var(--xu-text)" font-size="16" font-weight="600">${quarters[active]}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" fill="var(--xu-muted)" font-size="12">${primary.values[active]} ${primary.unit}</text>`;
    } else {
      const grid = [0, 20, 40, 60, 80].map((tick) => {
        const y = yOf(tick);
        return `<line x1="48" y1="${y}" x2="528" y2="${y}" stroke="var(--xu-border)" stroke-width="1"/><text x="38" y="${y + 4}" text-anchor="end" fill="var(--xu-muted)" font-size="11">${tick}</text>`;
      }).join('');
      const xLabels = quarters.map((q, i) => `<text x="${xs[i]}" y="204" text-anchor="middle" fill="${i === active ? 'var(--xu-text)' : 'var(--xu-muted)'}" font-size="11" font-weight="${i === active ? '600' : '400'}">${q}</text>`).join('');
      const crosshair = `<line x1="${xs[active]}" y1="24" x2="${xs[active]}" y2="180" stroke="var(--xu-control-border)" stroke-width="1" stroke-dasharray="4 4"/>`;
      const shapes = activeKeys.map((key, idx) => {
        const item = series[key];
        const coords = item.values.map((v, i) => [xs[i], yOf(v)]);
        if (kind === 'bar') {
          const width = activeKeys.length > 1 ? 22 : 34;
          const shift = activeKeys.length > 1 ? (idx === 0 ? -13 : 13) : 0;
          return coords.map(([x, y], i) => `<rect x="${x + shift - width / 2}" y="${y}" width="${width}" height="${180 - y}" rx="4" fill="${item.color}" fill-opacity="${i === active ? '1' : '0.78'}" stroke="${i === active ? 'var(--xu-text)' : 'none'}" stroke-width="1.5"/>`).join('');
        }
        const d = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
        const area = kind === 'area' ? `<path d="${d} L${coords.at(-1)[0]} 180 L${coords[0][0]} 180 Z" fill="${item.color}" fill-opacity="0.16"/>` : '';
        const dots = coords.map(([x, y], i) => `${i === active ? `<circle cx="${x}" cy="${y}" r="8" fill="${item.color}" fill-opacity="0.22"/>` : ''}<circle cx="${x}" cy="${y}" r="${i === active ? 4.5 : 3.5}" fill="${item.color}" stroke="var(--xu-surface)" stroke-width="1.5"/>`).join('');
        return `${area}<path d="${d}" fill="none" stroke="${item.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>${dots}`;
      }).join('');
      svg.innerHTML = `${grid}${xLabels}${crosshair}${shapes}`;
    }
    if (animate) settle(svg);
    const details = activeKeys.map((key) => `${series[key].label} ${series[key].values[active]} ${series[key].unit}`).join(' · ');
    status.textContent = `当前数据点：${quarters[active]} · ${details}`;
  };
  kinds.forEach((btn) => btn.addEventListener('click', () => { kind = btn.dataset.chartKind; render(true); }, opts));
  legends.forEach((btn) => btn.addEventListener('click', () => {
    const key = btn.dataset.chartSeries;
    visible[key] = !visible[key];
    render(true);
  }, opts));
  restore.addEventListener('click', () => {
    visible.fps = true; visible.throughput = true;
    render(true); legends[0]?.focus();
  }, opts);
  points.forEach((btn, i) => {
    btn.addEventListener('click', () => { active = i; render(false); }, opts);
    btn.addEventListener('keydown', (event) => {
      let next;
      if (event.key === 'ArrowRight') next = (i + 1) % points.length;
      else if (event.key === 'ArrowLeft') next = (i - 1 + points.length) % points.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = points.length - 1;
      else return;
      event.preventDefault();
      active = next; render(false); points[next].focus();
    }, opts);
  });
  render(false);
  return () => { abort.abort(); disposeMotion(root); };
}

export function mountPhone(root) {
  const abort = new AbortController();
  const opts = { signal: abort.signal };
  const device = root.querySelector('[data-phone-device]');
  const shellBody = root.querySelector('[data-phone-shell-body]');
  const notch = root.querySelector('[data-phone-notch]');
  const bottomLabel = root.querySelector('[data-phone-bottom-label]');
  const titleEl = root.querySelector('[data-phone-title]');
  const backBtn = root.querySelector('[data-phone-back]');
  const popBtn = root.querySelector('[data-phone-pop]');
  const views = all(root, '[data-phone-view]');
  const tabs = all(root, '[data-phone-tab]');
  const platformBtns = all(root, '[data-phone-platform]');
  const layoutBtns = all(root, '[data-phone-layout]');
  const imeBtn = root.querySelector('[data-phone-ime]');
  const sheetBackdrop = root.querySelector('[data-phone-sheet]');
  const sheet = sheetBackdrop.querySelector('.phone-sheet');
  const sheetClose = root.querySelector('[data-phone-sheet-close]');
  const snackbar = root.querySelector('[data-phone-snackbar]');
  const snackbarText = root.querySelector('[data-phone-snackbar-text]');
  const statusEl = root.querySelector('[data-phone-status]');
  const detailHeading = root.querySelector('[data-phone-detail-heading]');
  const detailCopy = root.querySelector('[data-phone-detail-copy]');
  const backHint = root.querySelector('[data-phone-back-hint]');
  const metaPlatform = root.querySelector('[data-phone-meta-platform]');
  const metaInsets = root.querySelector('[data-phone-meta-insets]');
  const metaStack = root.querySelector('[data-phone-meta-stack]');
  const taskFilters = all(root, '[data-phone-task-filter]');
  const taskRows = all(root, '[data-phone-task]');
  const taskEmpty = root.querySelector('[data-phone-empty]');
  const taskResetBtn = root.querySelector('[data-phone-task-reset]');
  const viewport = root.querySelector('[data-phone-viewport]');
  const refreshBtn = root.querySelector('[data-phone-refresh]');
  const refreshStatus = root.querySelector('[data-phone-refresh-status]');
  const progressBar = root.querySelector('[data-phone-progress]');
  const progressPct = root.querySelector('[data-phone-progress-pct]');
  const openDialogBtn = root.querySelector('[data-phone-open-dialog]');
  const dialogBackdrop = root.querySelector('[data-phone-dialog]');
  const dialogEl = dialogBackdrop?.querySelector('.phone-dialog');
  const dialogCancelBtn = root.querySelector('[data-phone-dialog-cancel]');
  const dialogConfirmBtn = root.querySelector('[data-phone-dialog-confirm]');
  const phoneSlider = root.querySelector('[data-phone-slider]');
  const phoneSliderOut = root.querySelector('[data-phone-slider-output]');
  const phoneRadios = all(root, '[data-phone-radio]');

  let platform = 'ios';
  let layout = 'portrait';
  let ime = false;
  let activeTab = 'overview';
  let detailId = null;
  let taskFilter = 'all';
  let archivedDone = false;
  let opener = null;
  let dialogOpener = null;
  let snackbarTimer = null;
  let refreshCount = 1;
  let progressVal = 72;
  let pullStartY = null;

  const details = {
    physics: {
      title: '滚动物理与拖拽阈值',
      copy: '指针位移超过 8 dp 阈值后捕获纵向滚动，并取消行项目按压高亮；高速离手触发惯性衰减，触底由平台策略处理。'
    },
    insets: {
      title: '安全区与边缘延伸',
      copy: 'canvas 与模态遮罩延伸至系统栏下方，顶栏、底栏与软键盘避让区读取统一的系统插槽高度，避免写死色块填补。'
    }
  };
  const tabTitles = { overview: '工作区概览', tasks: '任务队列', settings: '设备与偏好' };

  const sync = (animate = false) => {
    device.dataset.platform = platform;
    device.dataset.layout = layout;
    device.dataset.ime = String(ime);
    platformBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.phonePlatform === platform)));
    layoutBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.phoneLayout === layout)));
    imeBtn.setAttribute('aria-pressed', String(ime));

    const topInset = platform === 'ios' ? (layout === 'portrait' ? 44 : 0) : 24;
    const bottomInset = platform === 'ios' ? 34 : 16;
    const imeInset = ime ? 260 : 0;
    notch.textContent = platform === 'ios' ? `SAFE TOP ${topInset}` : `ANDROID ${topInset}`;
    bottomLabel.textContent = platform === 'ios' ? `SAFE BOTTOM ${bottomInset}` : `GESTURE BAR ${bottomInset}`;

    tabs.forEach((tab) => {
      const current = tab.dataset.phoneTab === activeTab;
      if (current) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });

    const showingDetail = Boolean(detailId);
    backBtn.hidden = !showingDetail;
    titleEl.textContent = showingDetail ? details[detailId].title : tabTitles[activeTab];
    views.forEach((view) => {
      view.hidden = showingDetail ? view.dataset.phoneView !== 'detail' : view.dataset.phoneView !== activeTab;
    });
    if (showingDetail) {
      detailHeading.textContent = details[detailId].title;
      detailCopy.textContent = details[detailId].copy;
      backHint.textContent = platform === 'ios'
        ? '当前返回模式：iOS 左缘轻扫返回 + 居中标题'
        : '当前返回模式：Android 预测返回栈 + 左对齐标题';
      if (animate) settle(root.querySelector('[data-phone-view="detail"]'));
    } else if (animate) {
      settle(root.querySelector(`[data-phone-view="${activeTab}"]`));
    }

    taskFilters.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.phoneTaskFilter === taskFilter)));
    taskRows.forEach((row) => {
      const kind = row.dataset.phoneTask;
      const hiddenByArchive = archivedDone && kind === 'done';
      const matches = taskFilter === 'all' ? !hiddenByArchive : taskFilter === kind && !hiddenByArchive;
      row.hidden = !matches;
    });
    if (taskEmpty) taskEmpty.hidden = taskRows.some((row) => !row.hidden);
    if (progressBar && progressPct) {
      progressBar.value = progressVal;
      progressBar.setAttribute('aria-valuetext', `${progressVal}%`);
      progressBar.className = progressVal >= 100 ? 'xu-progress success' : 'xu-progress';
      progressPct.textContent = `${progressVal}%`;
    }

    const platformText = platform === 'ios' ? 'iOS · Bouncing' : 'Android · Clamping';
    const layoutText = layout === 'portrait' ? '竖屏 · 底部导航栏' : '横屏 · 左侧导航轨';
    metaPlatform.textContent = platformText;
    metaInsets.textContent = `top ${topInset} · btm ${bottomInset} · ime ${imeInset}`;
    metaStack.textContent = showingDetail ? `[${activeTab}, detail:${detailId}]` : `[${activeTab}]`;
    statusEl.textContent = `当前姿态：${platform === 'ios' ? 'iOS' : 'Android'} ${layoutText}${ime ? '（软键盘已展开）' : ''}`;
  };

  const hideSnackbar = () => {
    clearTimeout(snackbarTimer);
    snackbar.hidden = true;
    snackbarText.textContent = '';
  };
  const showSnackbar = (message) => {
    clearTimeout(snackbarTimer);
    snackbarText.textContent = message;
    snackbar.hidden = false;
    settle(snackbar);
    snackbarTimer = setTimeout(hideSnackbar, 3200);
  };

  const closeSheet = (restore = false) => {
    if (sheetBackdrop.hidden) return;
    sheetBackdrop.hidden = true;
    shellBody.inert = false;
    if (restore && opener?.isConnected) opener.focus();
    opener = null;
  };
  const openSheet = (trigger) => {
    opener = trigger || document.activeElement;
    sheetBackdrop.hidden = false;
    shellBody.inert = true;
    playMotion(sheet, [{ transform: 'translateY(12px)' }, { transform: 'translateY(0)' }], 'enter');
    sheetClose.focus();
  };

  platformBtns.forEach((btn) => btn.addEventListener('click', () => {
    platform = btn.dataset.phonePlatform;
    sync(false);
  }, opts));
  layoutBtns.forEach((btn) => btn.addEventListener('click', () => {
    layout = btn.dataset.phoneLayout;
    sync(true);
  }, opts));
  imeBtn.addEventListener('click', () => {
    ime = !ime;
    sync(false);
  }, opts);

  tabs.forEach((tab) => tab.addEventListener('click', () => {
    activeTab = tab.dataset.phoneTab;
    detailId = null;
    sync(true);
  }, opts));

  all(root, '[data-phone-push]').forEach((btn) => btn.addEventListener('click', () => {
    detailId = btn.dataset.phonePush;
    sync(true);
    backBtn.focus();
  }, opts));

  const popRoute = () => {
    if (!detailId) return;
    detailId = null;
    sync(true);
    root.querySelector(`[data-phone-tab="${activeTab}"]`)?.focus();
  };
  backBtn.addEventListener('click', popRoute, opts);
  popBtn.addEventListener('click', popRoute, opts);

  taskFilters.forEach((btn) => btn.addEventListener('click', () => {
    taskFilter = btn.dataset.phoneTaskFilter;
    sync(false);
  }, opts));
  taskRows.forEach((row) => row.addEventListener('click', () => {
    showSnackbar('已更新任务状态（不抢占底部导航与焦点）。');
  }, opts));

  root.querySelector('[data-phone-setting-bar]')?.addEventListener('change', (event) => {
    showSnackbar(event.currentTarget.checked ? '状态栏图标对比度已设为自动跟随主题。' : '已切换为手动状态栏外观。');
  }, opts);

  const triggerRefresh = () => {
    refreshCount += 1;
    progressVal = progressVal >= 100 ? 72 : Math.min(100, progressVal + 14);
    sync(false);
    if (refreshStatus) refreshStatus.textContent = `已同步 #${refreshCount}`;
    if (refreshBtn) playMotion(refreshBtn, [{ transform: 'translateY(3px)' }, { transform: 'translateY(0)' }], 'settle');
    showSnackbar('列表已刷新，触觉确认与当前状态已同步。');
  };
  refreshBtn?.addEventListener('click', triggerRefresh, opts);
  viewport?.addEventListener('pointerdown', (event) => {
    if (activeTab !== 'overview' || detailId || viewport.scrollTop > 0) return;
    if (event.target.closest('button, a, input')) return;
    pullStartY = event.clientY;
  }, opts);
  viewport?.addEventListener('pointerup', (event) => {
    if (pullStartY === null) return;
    const pulled = event.clientY - pullStartY;
    pullStartY = null;
    if (pulled >= 64) triggerRefresh();
  }, opts);
  viewport?.addEventListener('pointercancel', () => { pullStartY = null; }, opts);

  const noteForm = root.querySelector('[data-phone-note-form]');
  const noteInput = root.querySelector('[data-phone-note-input]');
  const noteClear = root.querySelector('[data-phone-note-clear]');
  const noteCopy = root.querySelector('[data-phone-note-copy]');
  const noteError = root.querySelector('[data-phone-note-error]');
  const syncNoteClear = () => {
    if (noteClear && noteInput) noteClear.hidden = noteInput.value.length === 0;
  };
  const validateNote = () => {
    if (!noteInput || !noteError) return true;
    const trimmed = noteInput.value.trim();
    const valid = trimmed.length >= 2 && trimmed.length <= 40;
    noteInput.setAttribute('aria-invalid', String(!valid));
    noteError.textContent = valid ? '' : '请输入 2–40 个非空白字符，当前输入已保留。';
    return valid;
  };
  noteInput?.addEventListener('focus', () => {
    if (!ime) {
      ime = true;
      sync(false);
    }
  }, opts);
  noteInput?.addEventListener('input', () => {
    syncNoteClear();
    if (noteInput.getAttribute('aria-invalid') === 'true') validateNote();
  }, opts);
  noteInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && ime) {
      event.preventDefault();
      event.stopPropagation();
      ime = false;
      sync(false);
    }
  }, opts);
  noteClear?.addEventListener('click', () => {
    if (!noteInput || !noteError) return;
    noteInput.value = '';
    noteInput.removeAttribute('aria-invalid');
    noteError.textContent = '';
    syncNoteClear();
    noteInput.focus();
    if (!ime) {
      ime = true;
      sync(false);
    }
  }, opts);
  noteCopy?.addEventListener('click', async () => {
    if (!noteInput || !noteError) return;
    const value = noteInput.value;
    if (value.trim().length === 0) {
      validateNote();
      noteInput.focus();
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(value);
      showSnackbar('已复制移动草稿到剪贴板。');
    } catch {
      noteInput.focus();
      noteInput.select();
      showSnackbar('复制未完成，已选中草稿以便手动复制。');
    }
  }, opts);
  noteForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validateNote()) {
      noteInput?.focus();
      return;
    }
    if (noteInput) noteInput.removeAttribute('aria-invalid');
    if (noteError) noteError.textContent = '';
    ime = false;
    sync(false);
    showSnackbar('已保存移动草稿，未丢失当前导航状态。');
  }, opts);
  syncNoteClear();

  all(root, '[data-phone-open-sheet]').forEach((btn) => btn.addEventListener('click', () => openSheet(btn), opts));
  sheetClose.addEventListener('click', () => closeSheet(true), opts);
  sheetBackdrop.addEventListener('click', (event) => {
    if (event.target === sheetBackdrop) closeSheet(true);
  }, opts);
  sheet.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeSheet(true);
    }
  }, opts);
  all(root, '[data-phone-sheet-action]').forEach((btn) => btn.addEventListener('click', () => {
    const action = btn.dataset.phoneSheetAction;
    closeSheet(false);
    if (action === 'detail') {
      activeTab = 'overview';
      detailId = 'insets';
      sync(true);
      backBtn.focus();
    } else {
      showSnackbar('Snackbar 已定位在底栏与安全区之上。');
      root.querySelector('[data-phone-open-sheet]')?.focus();
    }
  }, opts));
  root.querySelector('[data-phone-snackbar-close]')?.addEventListener('click', hideSnackbar, opts);

  const closeDialog = (restore = false) => {
    if (!dialogBackdrop || dialogBackdrop.hidden) return;
    dialogBackdrop.hidden = true;
    shellBody.inert = false;
    if (restore && dialogOpener?.isConnected) dialogOpener.focus();
    dialogOpener = null;
  };
  const openDialog = (trigger) => {
    if (!dialogBackdrop) return;
    dialogOpener = trigger || document.activeElement;
    dialogBackdrop.hidden = false;
    shellBody.inert = true;
    playMotion(dialogEl, [{ opacity: 0 }, { opacity: 1 }], 'enter');
    dialogCancelBtn?.focus();
  };
  openDialogBtn?.addEventListener('click', () => openDialog(openDialogBtn), opts);
  dialogCancelBtn?.addEventListener('click', () => closeDialog(true), opts);
  dialogConfirmBtn?.addEventListener('click', () => {
    archivedDone = true;
    closeDialog(true);
    sync(false);
    showSnackbar('已归档已完成任务。');
  }, opts);
  dialogBackdrop?.addEventListener('click', (event) => {
    if (event.target === dialogBackdrop) closeDialog(true);
  }, opts);
  dialogEl?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeDialog(true);
    }
  }, opts);
  taskResetBtn?.addEventListener('click', () => {
    archivedDone = false;
    taskFilter = 'all';
    sync(false);
    showSnackbar('已恢复全部任务显示。');
  }, opts);
  const syncSliderPct = (slider) => {
    if (!slider) return;
    const min = Number(slider.min || 0), max = Number(slider.max || 100);
    const pct = max > min ? ((Number(slider.value) - min) / (max - min)) * 100 : 0;
    slider.style.setProperty('--range-pct', `${pct}%`);
  };
  syncSliderPct(phoneSlider);
  phoneSlider?.addEventListener('input', () => {
    const val = phoneSlider.value;
    phoneSlider.setAttribute('aria-valuetext', `${val}%`);
    syncSliderPct(phoneSlider);
    if (phoneSliderOut) phoneSliderOut.textContent = `${val}%`;
  }, opts);
  phoneRadios.forEach((radio) => radio.addEventListener('change', (event) => {
    if (!event.currentTarget.checked) return;
    showSnackbar(event.currentTarget.value === 'auto' ? '已切换为自动增量同步。' : '已切换为仅手动同步。');
  }, opts));

  sync(false);
  return () => {
    clearTimeout(snackbarTimer);
    shellBody.inert = false;
    abort.abort();
    disposeMotion(root);
  };
}

export function mountSwitch(root) {
  const abort = new AbortController(), opts = { signal: abort.signal };
  const syncEl = root.querySelector('[data-switch-sync]');
  const hapticsEl = root.querySelector('[data-switch-haptics]');
  const statusEl = root.querySelector('[data-switch-status]');
  const update = () => {
    if (!statusEl) return;
    statusEl.textContent = `自动同步：${syncEl?.checked ? '已开启' : '已关闭'} · 触觉反馈：${hapticsEl?.checked ? '已开启' : '已关闭'}`;
  };
  [syncEl, hapticsEl].forEach((el) => el?.addEventListener('change', update, opts));
  update();
  return () => abort.abort();
}

export function mountRadio(root) {
  const abort = new AbortController(), opts = { signal: abort.signal };
  const statusEl = root.querySelector('[data-radio-status]');
  const labels = { realtime: '实时增量同步', battery: '省电批处理', manual: '仅手动触发' };
  const update = () => {
    const selected = root.querySelector('input[type="radio"][data-radio-input]:checked');
    if (statusEl && selected) statusEl.textContent = `当前策略：${labels[selected.value] || selected.value} (${selected.value})`;
  };
  all(root, 'input[type="radio"][data-radio-input]').forEach((input) => input.addEventListener('change', update, opts));
  update();
  return () => abort.abort();
}

export function mountSlider(root) {
  const abort = new AbortController(), opts = { signal: abort.signal };
  const input = root.querySelector('[data-slider-input]');
  const locked = root.querySelector('#slider-locked');
  const output = root.querySelector('[data-slider-output]');
  const statusEl = root.querySelector('[data-slider-status]');
  if (locked) locked.style.setProperty('--range-pct', '80%');
  const apply = (raw) => {
    if (!input) return;
    const min = Number(input.min || 0), max = Number(input.max || 100), step = Number(input.step || 1);
    const clamped = Math.max(min, Math.min(max, Math.round(Number(raw) / step) * step));
    input.value = String(clamped);
    input.setAttribute('aria-valuetext', `${clamped}%`);
    input.style.setProperty('--range-pct', `${max > min ? ((clamped - min) / (max - min)) * 100 : 0}%`);
    if (output) output.textContent = `${clamped}%`;
    if (statusEl) statusEl.textContent = `当前触觉强度：${clamped}%`;
  };
  input?.addEventListener('input', () => apply(input.value), opts);
  all(root, '[data-slider-step]').forEach((btn) => btn.addEventListener('click', () => {
    if (input) apply(Number(input.value) + Number(btn.dataset.sliderStep || 0));
  }, opts));
  apply(input?.value ?? 60);
  return () => abort.abort();
}

export function mountProgress(root) {
  const abort = new AbortController(), opts = { signal: abort.signal };
  const bar = root.querySelector('[data-progress-bar]');
  const pct = root.querySelector('[data-progress-pct]');
  const statusEl = root.querySelector('[data-progress-status]');
  let value = Number(bar?.value ?? 65);
  const render = (tone = '', message = '') => {
    if (bar) {
      bar.value = value;
      bar.setAttribute('aria-valuetext', `${value}%`);
      bar.className = tone ? `xu-progress ${tone}` : 'xu-progress';
    }
    if (pct) pct.textContent = `${value}%`;
    if (statusEl) statusEl.textContent = message;
  };
  all(root, '[data-progress-action]').forEach((btn) => btn.addEventListener('click', () => {
    const action = btn.dataset.progressAction;
    if (action === 'advance') {
      value = Math.min(100, value + 20);
      if (value >= 100) render('success', '构建已完成：100%');
      else render('', `构建进行中：${value}%`);
    } else if (action === 'complete') {
      value = 100;
      render('success', '构建已完成：100%');
    } else if (action === 'error') {
      render('danger', '构建已暂停：请检查签名后重试。');
    } else if (action === 'reset') {
      value = 0;
      render('', '已重置为 0%，等待启动。');
    }
  }, opts));
  render('', `构建进行中：${value}%`);
  return () => abort.abort();
}

export function mountBadge(root) {
  const abort = new AbortController(), opts = { signal: abort.signal };
  const hostCount = root.querySelector('[data-badge-host-count]');
  const countEl = root.querySelector('[data-badge-count]');
  const hostDot = root.querySelector('[data-badge-host-dot]');
  const dotEl = root.querySelector('[data-badge-dot]');
  const statusEl = root.querySelector('[data-badge-status]');
  let count = 3;
  const render = () => {
    const text = count > 99 ? '99+' : String(count);
    if (countEl) {
      countEl.textContent = text;
      countEl.hidden = count === 0;
    }
    if (hostCount) hostCount.setAttribute('aria-label', count === 0 ? '收件箱通知 暂无未读' : `收件箱通知 ${text} 条未读`);
    if (dotEl) dotEl.hidden = count === 0;
    if (hostDot) hostDot.setAttribute('aria-label', count === 0 ? '发布通道 暂无未读更新' : '发布通道 有未读更新');
    if (statusEl) statusEl.textContent = count === 0 ? '当前暂无未读消息，状态点已隐藏。' : `当前未读计数：${count}，胶囊显示 ${text}`;
  };
  all(root, '[data-badge-op]').forEach((btn) => btn.addEventListener('click', () => {
    const op = btn.dataset.badgeOp;
    if (op === 'inc') count += 1;
    else if (op === 'overflow') count = 128;
    else if (op === 'clear') count = 0;
    render();
  }, opts));
  render();
  return () => abort.abort();
}

export function mountDialog(root) {
  const abort = new AbortController(), opts = { signal: abort.signal };
  const modal = root.querySelector('[data-dialog-modal]');
  const titleEl = root.querySelector('[data-dialog-title]');
  const descEl = root.querySelector('[data-dialog-desc]');
  const cancelBtn = root.querySelector('[data-dialog-cancel]');
  const closeBtn = root.querySelector('[data-dialog-close]');
  const confirmBtn = root.querySelector('[data-dialog-confirm]');
  const statusEl = root.querySelector('[data-dialog-status]');
  let opener = null;
  let activeMode = 'publish';
  const configs = {
    publish: { title: '确认发布工作区版本', desc: '将把当前资源包标记为可分发状态，所有订阅者可见。', label: '确认发布', danger: false, confirmed: '已确认：发布工作区版本。' },
    revoke: { title: '确认撤销签名凭证', desc: '此操作不可撤销，现有已签名包将需要重新签发。', label: '撤销凭证', danger: true, confirmed: '已确认：撤销签名凭证。' }
  };
  const closeModal = (msg) => {
    if (msg && statusEl) statusEl.textContent = msg;
    if (modal?.open) modal.close();
  };
  all(root, '[data-dialog-open]').forEach((btn) => btn.addEventListener('click', () => {
    if (!modal) return;
    opener = btn;
    activeMode = btn.dataset.dialogOpen || 'publish';
    const cfg = configs[activeMode] || configs.publish;
    if (titleEl) titleEl.textContent = cfg.title;
    if (descEl) descEl.textContent = cfg.desc;
    if (confirmBtn) {
      confirmBtn.textContent = cfg.label;
      confirmBtn.className = cfg.danger ? 'xu-button danger' : 'xu-button primary';
    }
    if (!modal.open) modal.showModal();
    cancelBtn?.focus();
  }, opts));
  cancelBtn?.addEventListener('click', () => closeModal('已取消操作，未做更改。'), opts);
  closeBtn?.addEventListener('click', () => closeModal('已取消操作，未做更改。'), opts);
  confirmBtn?.addEventListener('click', () => closeModal((configs[activeMode] || configs.publish).confirmed), opts);
  modal?.addEventListener('click', (event) => {
    if (event.target === modal) closeModal('已取消操作，未做更改。');
  }, opts);
  modal?.addEventListener('cancel', () => {
    if (statusEl) statusEl.textContent = '已取消操作，未做更改。';
  }, opts);
  modal?.addEventListener('close', () => {
    if (opener?.isConnected) opener.focus();
  }, opts);
  return () => {
    if (modal?.open) modal.close();
    abort.abort();
  };
}

export function mountRichText(root) {
  const abort = new AbortController(), opts = { signal: abort.signal };
  const editor = root.querySelector('[data-rt-editor]');
  const tools = all(root, '[data-rt-cmd]');
  const modes = all(root, '[data-rt-mode]');
  const linkBar = root.querySelector('[data-rt-link-bar]');
  const linkInput = root.querySelector('[data-rt-link-input]');
  const linkCancel = root.querySelector('[data-rt-link-cancel]');
  const countEl = root.querySelector('[data-rt-count]');
  const statusEl = root.querySelector('[data-rt-status]');
  let mode = 'edit';
  let composing = false;
  let savedRange = null;

  const findAncestor = (node, selector) => {
    let cur = node?.nodeType === 3 ? node.parentElement : node;
    while (cur && cur !== editor) {
      if (cur.matches?.(selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  };
  const currentRange = () => {
    const sel = window.getSelection();
    if (sel?.rangeCount && editor.contains(sel.anchorNode)) return sel.getRangeAt(0);
    return null;
  };
  const syncPressed = () => {
    const range = currentRange();
    const anchor = range?.startContainer || editor.firstElementChild || editor;
    const checks = {
      bold: Boolean(findAncestor(anchor, 'strong, b')),
      italic: Boolean(findAncestor(anchor, 'em, i')),
      underline: Boolean(findAncestor(anchor, 'u')),
      code: Boolean(findAncestor(anchor, 'code')),
      heading: Boolean(findAncestor(anchor, 'h2')),
      list: Boolean(findAncestor(anchor, 'ul')),
      link: Boolean(findAncestor(anchor, 'a')) || !linkBar?.hidden
    };
    tools.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Boolean(checks[btn.dataset.rtCmd])));
    });
  };
  const updateMetrics = () => {
    const text = editor.textContent.replace(/\u200B/g, '').trim();
    editor.dataset.empty = String(text.length === 0);
    if (countEl) countEl.textContent = `${text.length} 字符`;
    syncPressed();
  };
  const unwrapElement = (el) => {
    const parent = el.parentNode;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  };
  const toggleInline = (tagName, label) => {
    const range = currentRange();
    const active = range ? findAncestor(range.commonAncestorContainer, tagName) : null;
    if (active) {
      unwrapElement(active);
      statusEl.textContent = `已取消${label}格式。`;
    } else if (range && !range.collapsed) {
      const node = document.createElement(tagName);
      node.append(range.extractContents());
      range.insertNode(node);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      const next = document.createRange();
      next.selectNodeContents(node);
      sel?.addRange(next);
      statusEl.textContent = `已应用${label}格式。`;
    } else {
      const existing = editor.querySelector(tagName);
      if (existing && !range) {
        unwrapElement(existing);
        statusEl.textContent = `已取消${label}格式。`;
      } else {
        const node = document.createElement(tagName);
        node.textContent = label;
        const block = (range && findAncestor(range.startContainer, 'p, h2, li')) || editor.lastElementChild || editor;
        if (block === editor) {
          const p = document.createElement('p');
          p.append(node);
          editor.append(p);
        } else {
          block.append(document.createTextNode(' '), node);
        }
        statusEl.textContent = `已插入${label}片段。`;
      }
    }
    updateMetrics();
  };
  const toggleHeading = () => {
    const range = currentRange();
    const block = (range && findAncestor(range.startContainer, 'p, h2')) || editor.querySelector('h2, p');
    if (!block) return;
    const nextTag = block.tagName === 'H2' ? 'p' : 'h2';
    const next = document.createElement(nextTag);
    next.append(...block.childNodes);
    block.replaceWith(next);
    statusEl.textContent = nextTag === 'h2' ? '已切换为二级标题。' : '已恢复普通段落。';
    updateMetrics();
  };
  const toggleList = () => {
    const range = currentRange();
    const ul = (range && findAncestor(range.startContainer, 'ul')) || editor.querySelector('ul');
    if (ul) {
      const frag = document.createDocumentFragment();
      all(ul, 'li').forEach((li) => {
        const p = document.createElement('p');
        p.append(...li.childNodes);
        frag.append(p);
      });
      ul.replaceWith(frag);
      statusEl.textContent = '已取消项目列表。';
    } else {
      const block = (range && findAncestor(range.startContainer, 'p, h2')) || editor.querySelector('p, h2');
      const list = document.createElement('ul');
      const li = document.createElement('li');
      if (block) {
        li.append(...block.childNodes);
        list.append(li);
        block.replaceWith(list);
      } else {
        li.textContent = '列表条目';
        list.append(li);
        editor.append(list);
      }
      statusEl.textContent = '已切换为项目列表。';
    }
    updateMetrics();
  };
  const openLinkBar = () => {
    savedRange = currentRange()?.cloneRange() || null;
    linkBar.hidden = false;
    syncPressed();
    linkInput?.focus();
    linkInput?.select();
    statusEl.textContent = '请输入链接地址后按应用链接。';
  };
  const closeLinkBar = (restore = true) => {
    linkBar.hidden = true;
    syncPressed();
    if (restore) editor.focus();
  };
  const runCommand = (cmd) => {
    if (mode !== 'edit') return;
    if (composing) {
      statusEl.textContent = 'IME 组合输入中，工具栏动作已延后。';
      return;
    }
    if (cmd === 'bold') toggleInline('strong', '加粗');
    else if (cmd === 'italic') toggleInline('em', '斜体');
    else if (cmd === 'underline') toggleInline('u', '下划线');
    else if (cmd === 'code') toggleInline('code', '行内代码');
    else if (cmd === 'heading') toggleHeading();
    else if (cmd === 'list') toggleList();
    else if (cmd === 'link') openLinkBar();
  };
  const setMode = (nextMode) => {
    mode = nextMode;
    modes.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.rtMode === mode)));
    const editable = mode === 'edit';
    editor.contentEditable = editable ? 'true' : 'false';
    editor.tabIndex = mode === 'disabled' ? -1 : 0;
    if (mode === 'readonly') editor.setAttribute('aria-readonly', 'true');
    else editor.removeAttribute('aria-readonly');
    if (mode === 'disabled') editor.setAttribute('aria-disabled', 'true');
    else editor.removeAttribute('aria-disabled');
    tools.forEach((btn) => { btn.disabled = !editable; });
    if (!editable) closeLinkBar(false);
    const messages = {
      edit: '当前模式：可编辑。',
      readonly: '当前模式：只读（可选中复制，不可编辑）。',
      disabled: '当前模式：已禁用。'
    };
    statusEl.textContent = messages[mode];
  };

  tools.forEach((btn) => btn.addEventListener('click', () => runCommand(btn.dataset.rtCmd), opts));
  modes.forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.rtMode), opts));
  linkBar?.addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = linkInput?.value.trim() || '';
    if (!raw || !/^https?:\/\//i.test(raw)) {
      statusEl.textContent = '请输入以 https:// 或 http:// 开头的有效链接。';
      linkInput?.focus();
      return;
    }
    const a = document.createElement('a');
    a.href = raw;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (savedRange && !savedRange.collapsed && editor.contains(savedRange.commonAncestorContainer)) {
      a.append(savedRange.extractContents());
      savedRange.insertNode(a);
    } else {
      a.textContent = raw;
      const targetBlock = editor.lastElementChild || editor;
      if (targetBlock === editor) {
        const p = document.createElement('p');
        p.append(a);
        editor.append(p);
      } else {
        targetBlock.append(document.createTextNode(' '), a);
      }
    }
    closeLinkBar(true);
    updateMetrics();
    statusEl.textContent = `已插入链接：${raw}`;
  }, opts);
  linkCancel?.addEventListener('click', () => {
    closeLinkBar(true);
    statusEl.textContent = '已取消插入链接。';
  }, opts);
  editor.addEventListener('compositionstart', () => {
    composing = true;
    statusEl.textContent = 'IME 组合输入中，已暂缓工具栏动作。';
  }, opts);
  editor.addEventListener('compositionend', () => {
    composing = false;
    updateMetrics();
    statusEl.textContent = '已完成组合输入提交。';
  }, opts);
  editor.addEventListener('input', updateMetrics, opts);
  editor.addEventListener('keyup', syncPressed, opts);
  editor.addEventListener('mouseup', syncPressed, opts);
  editor.addEventListener('keydown', (event) => {
    if (mode !== 'edit' || composing) return;
    const mod = event.ctrlKey || event.metaKey;
    if (!mod) return;
    const key = event.key.toLowerCase();
    if (key === 'b') { event.preventDefault(); runCommand('bold'); }
    else if (key === 'i') { event.preventDefault(); runCommand('italic'); }
    else if (key === 'u') { event.preventDefault(); runCommand('underline'); }
    else if (key === 'k') { event.preventDefault(); runCommand('link'); }
  }, opts);

  setMode('edit');
  updateMetrics();
  return () => { abort.abort(); disposeMotion(root); };
}

export function mountWorkspace(root) {
  const abort = new AbortController(), opts = { signal: abort.signal };
  const grid = root.querySelector('[data-ws-grid]');
  const panes = all(root, '[data-ws-pane]');
  const presets = all(root, '[data-ws-preset]');
  const resetBtn = root.querySelector('[data-ws-reset]');
  const moveBar = root.querySelector('[data-ws-move-bar]');
  const moveLabel = root.querySelector('[data-ws-move-label]');
  const confirmMoveBtn = root.querySelector('[data-ws-confirm]');
  const cancelMoveBtn = root.querySelector('[data-ws-cancel]');
  const statusEl = root.querySelector('[data-ws-status]');

  const names = { files: '文件树', editor: '代码编辑器', terminal: '终端输出' };
  let preset = 'default';
  let slots = { files: 'left', editor: 'main', terminal: 'bottom' };
  let maximized = null;
  let movingId = null;
  let candidateSlot = null;
  let draggedId = null;

  const slotList = () => (preset === 'focus' ? ['main', 'right', 'bottom'] : ['left', 'main', 'bottom']);
  const paneAt = (slot) => Object.keys(slots).find((id) => slots[id] === slot);
  const swapSlots = (id, targetSlot) => {
    const fromSlot = slots[id];
    const occupant = paneAt(targetSlot);
    if (occupant && occupant !== id) slots[occupant] = fromSlot;
    slots[id] = targetSlot;
  };
  const render = (animate = false) => {
    grid.dataset.preset = preset;
    grid.dataset.maximized = String(Boolean(maximized));
    presets.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.wsPreset === preset)));
    panes.forEach((pane) => {
      const id = pane.dataset.wsPane;
      const slot = maximized === id ? 'main' : slots[id];
      pane.dataset.slot = slot;
      pane.hidden = Boolean(maximized && maximized !== id);
      pane.dataset.moving = String(movingId === id);
      pane.dataset.dropActive = String(Boolean(movingId && slots[id] === candidateSlot && id !== movingId));
      const tag = pane.querySelector('[data-ws-slot-label]');
      if (tag) tag.textContent = slot;
      const moveBtn = pane.querySelector('[data-ws-move]');
      if (moveBtn) moveBtn.setAttribute('aria-pressed', String(movingId === id));
      const maxBtn = pane.querySelector('[data-ws-max]');
      if (maxBtn) maxBtn.setAttribute('aria-pressed', String(maximized === id));
      if (animate) settle(pane);
    });
    if (moveBar) moveBar.hidden = !movingId;
    if (movingId && moveLabel) {
      moveLabel.textContent = `正在移动 ${names[movingId]} · 目标位置：${candidateSlot}（方向键切换，Enter 确认，Esc 取消）`;
    }
  };
  const startMove = (id) => {
    if (maximized) return;
    movingId = id;
    const list = slotList();
    candidateSlot = list[(list.indexOf(slots[id]) + 1) % list.length];
    render(false);
    statusEl.textContent = `已进入移动模式：${names[id]}，目标位置 ${candidateSlot}。`;
  };
  const commitMove = () => {
    if (!movingId || !candidateSlot) return;
    const moved = movingId;
    swapSlots(moved, candidateSlot);
    movingId = null;
    candidateSlot = null;
    render(true);
    root.querySelector(`[data-ws-head="${moved}"]`)?.focus();
    statusEl.textContent = `已将 ${names[moved]} 停靠至 ${slots[moved]} 区域。`;
  };
  const cancelMove = () => {
    if (!movingId) return;
    const prev = movingId;
    movingId = null;
    candidateSlot = null;
    render(false);
    root.querySelector(`[data-ws-move="${prev}"]`)?.focus();
    statusEl.textContent = '已取消移动，布局保持不变。';
  };
  const applyPreset = (nextPreset) => {
    preset = nextPreset;
    maximized = null;
    movingId = null;
    slots = preset === 'focus'
      ? { editor: 'main', files: 'right', terminal: 'bottom' }
      : { files: 'left', editor: 'main', terminal: 'bottom' };
    render(true);
    statusEl.textContent = preset === 'focus'
      ? '已切换为双栏专注布局（编辑器在 main，文件树在 right）。'
      : '已切换为默认工作区布局（文件树在 left，编辑器在 main，终端在 bottom）。';
  };

  presets.forEach((btn) => btn.addEventListener('click', () => applyPreset(btn.dataset.wsPreset), opts));
  resetBtn?.addEventListener('click', () => {
    applyPreset('default');
    statusEl.textContent = '已重置为默认工作区布局。';
  }, opts);
  confirmMoveBtn?.addEventListener('click', commitMove, opts);
  cancelMoveBtn?.addEventListener('click', cancelMove, opts);

  panes.forEach((pane) => {
    const id = pane.dataset.wsPane;
    const head = pane.querySelector('[data-ws-head]');
    const moveBtn = pane.querySelector('[data-ws-move]');
    const maxBtn = pane.querySelector('[data-ws-max]');

    moveBtn?.addEventListener('click', () => {
      if (movingId === id) cancelMove();
      else startMove(id);
    }, opts);
    maxBtn?.addEventListener('click', () => {
      movingId = null;
      maximized = maximized === id ? null : id;
      render(true);
      statusEl.textContent = maximized ? `已最大化面板：${names[id]}。` : '已恢复工作区多面板布局。';
    }, opts);
    head?.addEventListener('keydown', (event) => {
      if (event.altKey && event.key.toLowerCase() === 'm') {
        event.preventDefault();
        startMove(id);
        return;
      }
      if (event.ctrlKey && event.key === 'Tab') {
        event.preventDefault();
        const heads = all(root, '[data-ws-head]').filter((el) => !el.closest('[hidden]'));
        const cur = heads.indexOf(head);
        const step = event.shiftKey ? -1 : 1;
        heads[(cur + step + heads.length) % heads.length]?.focus();
        return;
      }
      if (movingId) {
        const list = slotList();
        const idx = list.indexOf(candidateSlot);
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          event.preventDefault();
          candidateSlot = list[(idx + 1) % list.length];
          render(false);
          statusEl.textContent = `目标停靠位置：${candidateSlot}`;
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          event.preventDefault();
          candidateSlot = list[(idx - 1 + list.length) % list.length];
          render(false);
          statusEl.textContent = `目标停靠位置：${candidateSlot}`;
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          commitMove();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          cancelMove();
        }
      }
    }, opts);

    pane.addEventListener('dragstart', () => { draggedId = id; }, opts);
    pane.addEventListener('dragover', (event) => {
      if (!draggedId || draggedId === id) return;
      event.preventDefault();
      pane.dataset.dropActive = 'true';
    }, opts);
    pane.addEventListener('dragleave', () => { pane.dataset.dropActive = 'false'; }, opts);
    pane.addEventListener('drop', (event) => {
      event.preventDefault();
      pane.dataset.dropActive = 'false';
      if (!draggedId || draggedId === id) return;
      const moved = draggedId;
      swapSlots(moved, slots[id]);
      draggedId = null;
      render(true);
      statusEl.textContent = `已将 ${names[moved]} 停靠至 ${slots[moved]} 区域。`;
    }, opts);
    pane.addEventListener('dragend', () => {
      draggedId = null;
      panes.forEach((item) => { item.dataset.dropActive = 'false'; });
    }, opts);
  });

  root.addEventListener('keydown', (event) => {
    if (!movingId) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      cancelMove();
    } else if (event.target.closest('[data-ws-move]')) {
      const list = slotList();
      const idx = list.indexOf(candidateSlot);
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        candidateSlot = list[(idx + 1) % list.length];
        render(false);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        candidateSlot = list[(idx - 1 + list.length) % list.length];
        render(false);
      }
    }
  }, opts);

  render(false);
  return () => { abort.abort(); disposeMotion(root); };
}
