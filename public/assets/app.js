import { createClient } from './vendor-supabase.js';
import { SUPABASE_URL, SUPABASE_KEY, LOGIN_ATIVO } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ====================== utilidades ====================== */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const brl = v => brlFmt.format(Number(v) || 0);
const num = v => Number(v) || 0;
const pad = n => String(n).padStart(2, '0');
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => isoDate(new Date());
const thisMonth = () => today().slice(0, 7);
const fmtDate = s => (s ? s.slice(0, 10).split('-').reverse().join('/') : '—');
const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return isoDate(new Date(y, m, 0)); };
const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const monthLabel = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); };
function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  return isoDate(new Date(y, m - 1 + n, Math.min(d, last)));
}
function shiftMonth(ym, n) { return addMonths(ym + '-01', n).slice(0, 7); }
function parseMoney(v) {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').replace(/[R$\s]/g, '');
  if (!s) return 0;
  return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s) || 0;
}
function parseDateAny(v) {
  if (!v) return null;
  if (v instanceof Date && !isNaN(v)) return isoDate(new Date(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()));
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
const initials = s => (s || '?').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
const ico = n => `<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const badge = (txt, cls = '') => `<span class="badge ${cls}">${esc(txt)}</span>`;
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg;
  $('#toasts').append(t); setTimeout(() => t.remove(), type === 'err' ? 7000 : 3500);
}
function fail(err) { console.error(err); toast('Erro: ' + (err?.message || err), 'err'); }

/* ====================== rótulos ====================== */
const L = {
  cliStatus: { ativo: ['Ativo', 'green'], inadimplente: ['Inadimplente', 'red'], cadastro_incompleto: ['Cadastro incompleto', 'amber'], cancelado: ['Cancelado', 'gray'] },
  pipeline: { onboarding: 'Onboarding', customer_success: 'Customer Success' },
  parc: { a_vencer: ['À vencer', ''], em_aberto: ['Em aberto', 'amber'], pago: ['Pago', 'green'], vencido: ['Vencido', 'red'] },
  canal: { whatsapp: 'WhatsApp', email: 'E-mail', ligacao: 'Ligação' },
  resultado: { sem_resposta: 'Sem resposta', falou_com_cliente: 'Falou com cliente', promessa_pagamento: 'Promessa de pagamento', retornar_depois: 'Retornar depois' },
  acordo: { ofertado: ['Acordo ofertado', 'amber'], pago: ['Acordo pago', 'green'], rejeitado: ['Rejeitado', 'red'] },
  acParc: { pendente: ['Pendente', 'amber'], a_vencer: ['À vencer', ''], pago: ['Pago', 'green'] },
  canTipo: { cancelamento: 'Cancelamento', nao_iniciado: 'Não iniciado' },
  canStatus: { nao_iniciado: ['Não iniciado', 'gray'], em_andamento: ['Em andamento', 'amber'], cancelado: ['Cancelado', 'red'] },
  canPag: { em_aberto: ['Em aberto', 'amber'], pago: ['Pago', 'green'], nao_pago: ['Não pago', 'red'] },
};
const opts = (map, sel) => Object.entries(map).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(Array.isArray(v) ? v[0] : v)}</option>`).join('');

/* ====================== estado / dados ====================== */
const S = { clientes: [], parcelas: [], tentativas: [], acordos: [], cancelamentos: [], user: null, selCliente: null, selAcordo: null, calMonth: thisMonth() };
const cliById = id => S.clientes.find(c => c.id === id) || { nome: '(cliente removido)' };
const effStatus = p => (p.status === 'pago' ? 'pago' : p.vencimento < today() ? 'vencido' : p.status);

async function fetchAll(table, select = '*', order = 'created_at') {
  const out = []; const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await sb.from(table).select(select).order(order, { ascending: true }).range(from, from + size - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < size) return out;
  }
}
async function loadAll() {
  const [c, p, t, a, ca] = await Promise.all([
    fetchAll('clientes', '*', 'nome'),
    fetchAll('parcelas', '*', 'vencimento'),
    fetchAll('tentativas', '*', 'created_at'),
    fetchAll('acordos', '*, acordo_parcelas(*)', 'created_at'),
    fetchAll('cancelamentos', '*', 'created_at'),
  ]);
  S.clientes = c; S.parcelas = p; S.tentativas = t; S.acordos = a; S.cancelamentos = ca;
  S.acordos.forEach(x => x.acordo_parcelas.sort((m, n) => m.numero - n.numero));
}
async function refresh(msg) {
  try { await loadAll(); renderAll(); if (msg) toast(msg, 'ok'); } catch (e) { fail(e); }
}
async function run(promise, okMsg) {
  const { error } = await promise;
  if (error) { fail(error); return false; }
  await refresh(okMsg); return true;
}

/* ====================== modal ====================== */
function modal({ title, body, wide = false, actions = [] }) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><header class="row"><b>${esc(title)}</b><button class="action" data-close aria-label="Fechar">${ico('fechar')}</button></header><section>${body}</section><footer></footer></div>`;
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
  $('[data-close]', bg).onclick = close;
  const foot = $('footer', bg);
  for (const a of actions) {
    const b = document.createElement('button');
    b.textContent = a.label; if (a.primary) b.className = 'primary'; if (a.danger) b.classList.add('danger');
    if (a.left) b.style.marginRight = 'auto';
    b.onclick = async () => { b.disabled = true; try { const r = a.onClick ? await a.onClick(bg) : true; if (r !== false) close(); } finally { b.disabled = false; } };
    foot.append(b);
  }
  if (!actions.length) foot.remove();
  document.body.append(bg);
  setTimeout(() => $('input,select,textarea', $('section', bg))?.focus(), 30);
  return bg;
}
const formData = root => Object.fromEntries(new FormData($('form', root)).entries());
function required(root) {
  const f = $('form', root);
  if (!f.reportValidity()) return false;
  return true;
}
const clienteOptions = sel => `<option value="">Selecione…</option>` + S.clientes.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.nome)}</option>`).join('');
const confirmDel = txt => confirm(txt + '\n\nEssa ação não pode ser desfeita.');

/* ====================== navegação ====================== */
function go(name) {
  $$('.screen').forEach(s => s.classList.toggle('active', s.dataset.name === name));
  $$('.navitem').forEach(x => x.classList.toggle('active', x.dataset.screen === name));
  $('#crumb').textContent = name === 'Dashboard' && S.dashView === 'tentativas' ? 'DASHBOARD / TENTATIVAS' : name.toUpperCase();
  scrollTo(0, 0);
}
$$('[data-screen]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); if (!b.disabled) { go(b.dataset.screen); closeDrawer(); } }));

/* ====================== menu lateral ====================== */
const mqMobile = matchMedia('(max-width: 760px)');
function setCollapsed(on) {
  document.body.classList.toggle('sb-collapsed', on);
  $('#toggleSidebar').setAttribute('aria-expanded', String(!on));
  $('#toggleSidebar').setAttribute('aria-label', on ? 'Expandir menu' : 'Recolher menu');
  try { localStorage.setItem('cis-menu-recolhido', on ? '1' : '0'); } catch (e) { }
}
try { setCollapsed(localStorage.getItem('cis-menu-recolhido') === '1'); } catch (e) { }
const toggleCollapsed = () => setCollapsed(!document.body.classList.contains('sb-collapsed'));
$('#toggleSidebar').onclick = toggleCollapsed;
function openDrawer() { document.body.classList.add('sb-open'); $('#sidebarOverlay').hidden = false; }
function closeDrawer() { document.body.classList.remove('sb-open'); $('#sidebarOverlay').hidden = true; }
$('#openSidebar').onclick = openDrawer;
$('#sidebarOverlay').onclick = closeDrawer;
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
mqMobile.addEventListener('change', closeDrawer);

// Atalho escondido: Ctrl + → abre o menu, Ctrl + ← fecha
document.addEventListener('keydown', e => {
  if (!e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
  const t = e.target;
  if (t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return; // não atrapalha a edição de texto
  e.preventDefault();
  const abrir = e.key === 'ArrowRight';
  if (mqMobile.matches) abrir ? openDrawer() : closeDrawer();
  else setCollapsed(!abrir);
});
$$('[data-view-tabs] button').forEach(b => b.addEventListener('click', () => {
  const root = b.closest('.panel');
  $$('[data-view-tabs] button', root).forEach(x => x.classList.toggle('active', x === b));
  $$('[data-view-panel]', root).forEach(x => (x.hidden = x.dataset.viewPanel !== b.dataset.view));
}));
$$('[data-reload]').forEach(b => b.addEventListener('click', () => refresh('Dados atualizados')));

/* ====================== excel ====================== */
let excelLib;
const excel = async () => (excelLib ||= await import('./vendor-excel.js'));
async function downloadXlsx(filename, header, rows) {
  const { writeExcelFile } = await excel();
  const data = [header.map(h => ({ value: h, fontWeight: 'bold' })), ...rows.map(r => r.map(v => ({ value: v ?? '' })))];
  const blob = await writeExcelFile(data, { columns: header.map(h => ({ width: Math.max(12, h.length + 4) })) }).toBlob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ====================== DASHBOARD ====================== */
const dashMonth = $('#dashMonth');
dashMonth.value = thisMonth();
dashMonth.onchange = () => renderDashboard();

function monthStats(ym) {
  const ps = S.parcelas.filter(p => p.vencimento.startsWith(ym));
  const previsto = ps.reduce((s, p) => s + num(p.valor), 0);
  const recebido = ps.filter(p => p.status === 'pago').reduce((s, p) => s + num(p.valor), 0);
  const vencido = ps.filter(p => effStatus(p) === 'vencido').reduce((s, p) => s + num(p.valor), 0);
  return { previsto, recebido, vencido };
}
function dashResumo(ym) {
  const end = monthEnd(ym);
  const ativos = S.clientes.filter(c => c.status === 'ativo' || c.status === 'inadimplente');
  const carteira = ativos.reduce((s, c) => s + num(c.valor_parcela), 0);
  const m = monthStats(ym);
  const vencidoAte = S.parcelas.filter(p => effStatus(p) === 'vencido' && p.vencimento <= end).reduce((s, p) => s + num(p.valor), 0);
  const pct = m.previsto ? Math.round((m.recebido / m.previsto) * 100) : 0;
  const jaVenceu = S.parcelas.filter(p => p.vencimento <= end && p.vencimento < today() || (p.status === 'pago' && p.vencimento <= end));
  const base = jaVenceu.reduce((s, p) => s + num(p.valor), 0);
  const tx = base ? (vencidoAte / base) * 100 : 0;
  const [saude, saudeCls] = tx < 5 ? ['Carteira saudável', 'green'] : tx < 15 ? ['Carteira moderada', 'amber'] : ['Carteira crítica', 'red'];
  return { end, ativos, carteira, m, vencidoAte, pct, base, tx, saude, saudeCls };
}
function renderDashboard() {
  const ym = dashMonth.value || thisMonth();
  const { ativos, carteira, m, vencidoAte } = dashResumo(ym);
  const cards = [
    ['#6aafff', 'Carteira mensal ativa', brl(carteira), `${ativos.length} contratos ativos`],
    ['#b3a1ed', 'Previsão de recebimento', brl(m.previsto), 'Parcelas do período'],
    ['#52ce9a', 'Recebido', brl(m.recebido), 'Pagamentos efetivados'],
    ['#fa7b84', 'Vencido', brl(vencidoAte), 'Em atraso até o fim do período'],
  ];
  $('#dashCards').innerHTML = cards.map(([c, t, v, s]) => `<article class="panel card"><div class="accent" style="background:${c}"></div><small>${t}</small><strong>${v}</strong><p>${s}</p></article>`).join('');

  const pct = m.previsto ? Math.round((m.recebido / m.previsto) * 100) : 0;
  const ang = Math.PI * (1 - Math.min(pct, 100) / 100);
  const x = 100 + 80 * Math.cos(ang), y = 100 - 80 * Math.sin(ang);
  $('#dashMeter').innerHTML = `<svg viewBox="0 0 200 110"><path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#1d3049" stroke-width="16" stroke-linecap="round"/>${pct > 0 ? `<path d="M20 100 A80 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="#52ce9a" stroke-width="16" stroke-linecap="round"/>` : ''}</svg><div class="num">${pct}%</div><small>${brl(m.recebido)} de ${brl(m.previsto)}</small>`;

  const year = ym.slice(0, 4);
  const months = MESES.map((lbl, i) => ({ lbl, ym: `${year}-${pad(i + 1)}`, ...monthStats(`${year}-${pad(i + 1)}`) }));
  const max = Math.max(1, ...months.map(x => x.previsto));
  const h = v => Math.round((v / max) * 150);
  $('#chartSub').textContent = `Ano de ${year} · valores por vencimento da parcela.`;
  $('#dashChart').innerHTML = months.map(x => `<div class="month ${x.ym === ym ? 'current' : ''}" title="${x.lbl}/${year}\nCarteira: ${brl(x.previsto)}\nRecebido: ${brl(x.recebido)}\nVencido: ${brl(x.vencido)}"><div class="barstack"><i style="height:${h(x.previsto)}px"></i><b style="height:${h(x.recebido)}px"></b><u style="height:${h(x.vencido)}px"></u></div><span>${x.lbl}</span></div>`).join('');

  const { base, tx, saude: bt, saudeCls: bc } = dashResumo(ym);
  $('#healthText').textContent = `${tx.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% em atraso até o período (${brl(vencidoAte)} de ${brl(base)} já vencidos).`;
  const hb = $('#healthBadge'); hb.textContent = bt; hb.className = 'badge ' + bc;
}
const exportDashXlsx = () => {
  const ym = dashMonth.value || thisMonth(); const year = ym.slice(0, 4);
  const rows = MESES.map((l, i) => { const s = monthStats(`${year}-${pad(i + 1)}`); return [`${l}/${year}`, s.previsto, s.recebido, s.vencido]; });
  downloadXlsx(`dashboard-${year}.xlsx`, ['Mês', 'Previsto (R$)', 'Recebido (R$)', 'Vencido (R$)'], rows).catch(fail);
};

/* ====================== CLIENTES ====================== */
['#cliSearch', '#cliStatus', '#cliPipe'].forEach(s => $(s).addEventListener('input', () => renderClientes()));
const vencidasDe = id => S.parcelas.filter(p => p.cliente_id === id && effStatus(p) === 'vencido');
function saude(c) {
  if (c.status === 'cadastro_incompleto') return badge('Aguardando dados', 'gray');
  if (c.status === 'cancelado') return badge('Cancelado', 'gray');
  const n = vencidasDe(c.id).length;
  return n ? badge(`${n} parcela${n > 1 ? 's' : ''}`, 'red') : badge('Adimplente', 'green');
}
function renderClientes() {
  const q = norm($('#cliSearch').value), st = $('#cliStatus').value, pp = $('#cliPipe').value;
  const list = S.clientes.filter(c => (!st || c.status === st) && (!pp || c.pipeline === pp) && (!q || [c.nome, c.cnpj, c.contrato].some(v => norm(v).includes(q))));
  $('#cliBody').innerHTML = list.length ? list.map(c => {
    const [sl, sc] = L.cliStatus[c.status] || [c.status, ''];
    return `<tr class="clickable ${S.selCliente === c.id ? 'selected' : ''}" data-id="${c.id}"><td><strong>${esc(c.nome)}</strong><span class="sub">${esc([L.pipeline[c.pipeline], c.observacao].filter(Boolean).join(' · '))}</span></td><td>${esc(c.cnpj || '—')}</td><td>${esc(c.plano || '—')}</td><td>${esc(c.contrato || '—')}</td><td>${badge(sl, sc)}</td><td>${saude(c)}</td><td><div class="acts"><button class="action" data-edit title="Editar">${ico('editar')}</button><button class="action" data-del title="Excluir">${ico('excluir')}</button></div></td></tr>`;
  }).join('') : `<tr><td colspan="7" class="empty">Nenhum cliente encontrado.</td></tr>`;
  renderClienteDetail();
}
$('#cliBody').addEventListener('click', e => {
  const tr = e.target.closest('tr[data-id]'); if (!tr) return;
  const c = S.clientes.find(x => x.id === tr.dataset.id);
  if (e.target.closest('[data-edit]')) return clienteForm(c);
  if (e.target.closest('[data-del]')) {
    if (confirmDel(`Excluir o cliente "${c.nome}"? Parcelas, tentativas, acordos e cancelamentos dele também serão apagados.`))
      run(sb.from('clientes').delete().eq('id', c.id), 'Cliente excluído');
    return;
  }
  S.selCliente = c.id; renderClientes();
  $('#cliDetail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
function renderClienteDetail() {
  const box = $('#cliDetail');
  const c = S.clientes.find(x => x.id === S.selCliente);
  if (!c) { box.hidden = true; return; }
  const ps = S.parcelas.filter(p => p.cliente_id === c.id);
  const aberto = ps.filter(p => p.status !== 'pago').reduce((s, p) => s + num(p.valor), 0);
  const pago = ps.filter(p => p.status === 'pago').reduce((s, p) => s + num(p.valor), 0);
  const item = (k, v) => `<div><small>${k}</small><b>${esc(v)}</b></div>`;
  box.hidden = false;
  box.innerHTML = `<div class="panelhead"><div><h2>Cadastro do cliente · ${esc(c.nome)}</h2><p>${ps.length} parcelas cadastradas · contrato de ${c.prazo_meses} meses${c.inicio_contrato ? ' desde ' + fmtDate(c.inicio_contrato) : ''}.</p></div>
  <div class="btnrow"><button data-a="parcelas">${ico('cobrancas')} Ver parcelas</button><button data-a="gerar">${ico('adicionar')} Gerar parcelas</button><button data-a="tentativa">${ico('telefone')} Registrar tentativa</button><button data-a="editar">${ico('editar')} Editar cadastro</button></div></div>
  <div class="detailstrip">${item('NOME', c.nome)}${item('CNPJ', c.cnpj || '—')}${item('PLANO', c.plano || '—')}${item('CONTRATO', c.contrato || '—')}${item('STATUS', (L.cliStatus[c.status] || [c.status])[0])}${item('RETENÇÃO', c.retencao ? 'Sim' : 'Não')}${item('SIMPLES NACIONAL', c.simples_nacional ? 'Sim' : 'Não')}${item('RECEBÍVEIS EM ABERTO', brl(aberto))}${item('VALOR PAGO', brl(pago))}${item('CONTATOS', `${c.telefones.length} telefone${c.telefones.length === 1 ? '' : 's'} · ${c.emails.length} e-mail${c.emails.length === 1 ? '' : 's'}`)}</div>
  ${c.telefones.length || c.emails.length ? `<p class="hint">${ico('telefone')} ${esc(c.telefones.join(' · ') || '—')} &nbsp; ${ico('email')} ${esc(c.emails.join(' · ') || '—')}</p>` : ''}`;
  box.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'editar') clienteForm(c);
    if (a === 'tentativa') tentativaForm(c.id);
    if (a === 'gerar') gerarParcelasForm(c);
    if (a === 'parcelas') { $('#cobCliente').value = c.id; $('#cobMonth').value = ''; $('#cobStatus').value = ''; renderCobrancas(); go('Cobranças'); $('[data-view="lista"]').click(); }
  };
}
const splitList = s => String(s || '').split(/[\n,;]+/).map(x => x.trim()).filter(Boolean);
function clienteForm(c) {
  const isNew = !c; c ||= { status: 'ativo', pipeline: 'customer_success', prazo_meses: 12, telefones: [], emails: [], valor_parcela: '' };
  const v = k => esc(c[k] ?? '');
  modal({
    title: isNew ? 'Novo cliente' : 'Editar cliente · ' + c.nome, wide: true,
    body: `<form class="formgrid">
      <label class="field full">NOME *<input name="nome" required value="${v('nome')}"></label>
      <label class="field">CNPJ<input name="cnpj" value="${v('cnpj')}" placeholder="00.000.000/0000-00"></label>
      <label class="field">PLANO<input name="plano" list="planos" value="${v('plano')}"><datalist id="planos"><option>Start</option><option>Pró</option><option>Advance</option></datalist></label>
      <label class="field">CONTRATO<input name="contrato" value="${v('contrato')}" placeholder="CTR-2026-000"></label>
      <label class="field">VALOR DA PARCELA (R$)<input name="valor_parcela" type="number" step="0.01" min="0" value="${v('valor_parcela')}"></label>
      <label class="field">STATUS<select name="status">${opts(L.cliStatus, c.status)}</select></label>
      <label class="field">PIPELINE<select name="pipeline">${opts(L.pipeline, c.pipeline)}</select></label>
      <label class="field">INÍCIO DO CONTRATO (1º VENCIMENTO)<input name="inicio_contrato" type="date" value="${v('inicio_contrato')}"></label>
      <label class="field">PRAZO (MESES)<input name="prazo_meses" type="number" min="1" max="120" value="${v('prazo_meses')}"></label>
      <label class="field">TELEFONES (um por linha)<textarea name="telefones">${esc(c.telefones.join('\n'))}</textarea></label>
      <label class="field">E-MAILS (um por linha)<textarea name="emails">${esc(c.emails.join('\n'))}</textarea></label>
      <label class="field check"><input type="checkbox" name="retencao" ${c.retencao ? 'checked' : ''}> Retenção</label>
      <label class="field check"><input type="checkbox" name="simples_nacional" ${c.simples_nacional ? 'checked' : ''}> Simples Nacional</label>
      <label class="field full">OBSERVAÇÃO<textarea name="observacao">${v('observacao')}</textarea></label>
      ${isNew ? `<label class="field check full"><input type="checkbox" name="gerar" checked> Gerar as parcelas do contrato automaticamente (precisa de valor, início e prazo)</label>` : ''}
    </form>`,
    actions: [{ label: 'Cancelar' }, {
      label: isNew ? 'Cadastrar cliente' : 'Salvar alterações', primary: true, onClick: async root => {
        if (!required(root)) return false;
        const f = formData(root);
        const row = {
          nome: f.nome.trim(), cnpj: f.cnpj.trim() || null, plano: f.plano.trim() || null, contrato: f.contrato.trim() || null,
          valor_parcela: parseMoney(f.valor_parcela), status: f.status, pipeline: f.pipeline, inicio_contrato: f.inicio_contrato || null,
          prazo_meses: Math.max(1, parseInt(f.prazo_meses) || 12), telefones: splitList(f.telefones), emails: splitList(f.emails),
          retencao: !!f.retencao, simples_nacional: !!f.simples_nacional, observacao: f.observacao.trim() || null,
        };
        if (isNew) {
          const { data, error } = await sb.from('clientes').insert(row).select().single();
          if (error) { fail(error); return false; }
          if (f.gerar && row.valor_parcela > 0 && row.inicio_contrato) {
            const { error: e2 } = await sb.from('parcelas').insert(planoParcelas(data.id, row.inicio_contrato, row.prazo_meses, row.valor_parcela));
            if (e2) fail(e2);
          }
          S.selCliente = data.id;
          await refresh('Cliente cadastrado');
        } else {
          return run(sb.from('clientes').update(row).eq('id', c.id), 'Cadastro atualizado');
        }
      }
    }]
  });
}
function planoParcelas(clienteId, inicio, total, valor, startNum = 1) {
  return Array.from({ length: total - startNum + 1 }, (_, i) => {
    const n = startNum + i; const venc = addMonths(inicio, n - 1);
    return { cliente_id: clienteId, numero: n, total, vencimento: venc, valor, status: venc.slice(0, 7) === thisMonth() ? 'em_aberto' : 'a_vencer' };
  });
}
function gerarParcelasForm(c) {
  const existentes = S.parcelas.filter(p => p.cliente_id === c.id).length;
  modal({
    title: 'Gerar parcelas · ' + c.nome,
    body: `<form class="formgrid">
      <label class="field">1º VENCIMENTO<input name="inicio" type="date" required value="${esc(c.inicio_contrato || today())}"></label>
      <label class="field">VALOR DA PARCELA (R$)<input name="valor" type="number" step="0.01" min="0.01" required value="${esc(c.valor_parcela || '')}"></label>
      <label class="field">TOTAL DE PARCELAS<input name="total" type="number" min="1" max="120" required value="${esc(c.prazo_meses || 12)}"></label>
      <label class="field">COMEÇAR NA PARCELA Nº<input name="start" type="number" min="1" required value="1"></label>
    </form><p class="hint">${existentes ? `Este cliente já tem ${existentes} parcelas. As novas serão adicionadas sem apagar as existentes.` : 'Uma parcela por mês, no mesmo dia do 1º vencimento.'}</p>`,
    actions: [{ label: 'Cancelar' }, {
      label: 'Gerar parcelas', primary: true, onClick: async root => {
        if (!required(root)) return false;
        const f = formData(root); const total = parseInt(f.total), start = parseInt(f.start);
        if (start > total) { toast('A parcela inicial não pode ser maior que o total.', 'err'); return false; }
        return run(sb.from('parcelas').insert(planoParcelas(c.id, f.inicio, total, parseMoney(f.valor), start)), 'Parcelas geradas');
      }
    }]
  });
}
const TEMPLATE_COLS = ['Nome', 'CNPJ', 'Plano', 'Contrato', 'Status', 'Pipeline', 'Valor parcela', 'Início contrato', 'Prazo (meses)', 'Telefones', 'E-mails', 'Retenção', 'Simples Nacional', 'Observação'];
$('#cliTemplate').onclick = () => downloadXlsx('modelo-clientes.xlsx', TEMPLATE_COLS, [
  ['Empresa Exemplo Ltda', '00.000.000/0001-00', 'Advance', 'CTR-2026-100', 'Ativo', 'Customer Success', 2297, '10/01/2027', 12, '(11) 99999-0000; (11) 3333-0000', 'financeiro@exemplo.com', 'Não', 'Sim', 'Status: Ativo, Inadimplente, Cadastro incompleto ou Cancelado'],
]).catch(fail);
$('#cliImport').onclick = () => $('#cliFile').click();
$('#cliFile').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try {
    const { readSheet } = await excel();
    const rows = await readSheet(file);
    if (rows.length < 2) return toast('A planilha está vazia.', 'err');
    const head = rows[0].map(norm); const idx = name => head.indexOf(norm(name));
    if (idx('Nome') < 0) return toast('Coluna "Nome" não encontrada. Use o Modelo XLSX.', 'err');
    const get = (r, n) => { const i = idx(n); return i < 0 ? null : r[i]; };
    const yes = v => ['sim', 's', 'yes', 'true', '1', 'x'].includes(norm(v));
    const stMap = { ativo: 'ativo', inadimplente: 'inadimplente', 'cadastro incompleto': 'cadastro_incompleto', cancelado: 'cancelado' };
    const ppMap = { onboarding: 'onboarding', 'customer success': 'customer_success' };
    const parsed = rows.slice(1).filter(r => String(get(r, 'Nome') ?? '').trim()).map(r => ({
      nome: String(get(r, 'Nome')).trim(), cnpj: String(get(r, 'CNPJ') ?? '').trim() || null, plano: String(get(r, 'Plano') ?? '').trim() || null,
      contrato: String(get(r, 'Contrato') ?? '').trim() || null, status: stMap[norm(get(r, 'Status'))] || 'ativo', pipeline: ppMap[norm(get(r, 'Pipeline'))] || 'customer_success',
      valor_parcela: parseMoney(get(r, 'Valor parcela')), inicio_contrato: parseDateAny(get(r, 'Início contrato')), prazo_meses: parseInt(get(r, 'Prazo (meses)')) || 12,
      telefones: splitList(get(r, 'Telefones')), emails: splitList(get(r, 'E-mails')), retencao: yes(get(r, 'Retenção')), simples_nacional: yes(get(r, 'Simples Nacional')),
      observacao: String(get(r, 'Observação') ?? '').trim() || null,
    }));
    const dup = parsed.filter(p => S.clientes.some(c => (p.cnpj && c.cnpj === p.cnpj) || norm(c.nome) === norm(p.nome)));
    modal({
      title: 'Importar planilha', wide: true,
      body: `<form><p>${parsed.length} clientes encontrados em <b>${esc(file.name)}</b>.${dup.length ? ` <span class="danger">${dup.length} já parecem existir (mesmo nome ou CNPJ) e serão ignorados.</span>` : ''}</p>
      <div style="overflow:auto;max-height:300px;margin-top:12px"><table><thead><tr><th>NOME</th><th>CNPJ</th><th>PLANO</th><th>VALOR</th><th>INÍCIO</th><th>STATUS</th></tr></thead><tbody>${parsed.slice(0, 50).map(p => `<tr><td>${esc(p.nome)}</td><td>${esc(p.cnpj || '—')}</td><td>${esc(p.plano || '—')}</td><td>${brl(p.valor_parcela)}</td><td>${fmtDate(p.inicio_contrato)}</td><td>${esc(L.cliStatus[p.status][0])}</td></tr>`).join('')}</tbody></table></div>
      <label class="field check" style="margin-top:14px"><input type="checkbox" name="gerar" checked> Gerar as parcelas dos contratos com valor e data de início</label></form>`,
      actions: [{ label: 'Cancelar' }, {
        label: 'Importar', primary: true, onClick: async root => {
          const novos = parsed.filter(p => !dup.includes(p));
          if (!novos.length) { toast('Nada novo para importar.'); return; }
          const { data, error } = await sb.from('clientes').insert(novos).select();
          if (error) { fail(error); return false; }
          if (formData(root).gerar) {
            const parc = data.filter(c => c.valor_parcela > 0 && c.inicio_contrato).flatMap(c => planoParcelas(c.id, c.inicio_contrato, c.prazo_meses, c.valor_parcela));
            if (parc.length) { const { error: e2 } = await sb.from('parcelas').insert(parc); if (e2) fail(e2); }
          }
          await refresh(`${data.length} clientes importados`);
        }
      }]
    });
  } catch (err) { fail(err); }
};
$('#cliNew').onclick = () => clienteForm();

/* ====================== COBRANÇAS ====================== */
$('#cobMonth').value = thisMonth();
['#cobStatus', '#cobCliente', '#cobMonth', '#cobSearch'].forEach(s => $(s).addEventListener('input', () => { if (s === '#cobMonth' && $('#cobMonth').value) S.calMonth = $('#cobMonth').value; renderCobrancas(); }));
function cobFiltered({ ignoreMonth = false } = {}) {
  const st = $('#cobStatus').value, cli = $('#cobCliente').value, ym = $('#cobMonth').value, q = norm($('#cobSearch').value);
  return S.parcelas.filter(p => {
    const e = effStatus(p); const c = cliById(p.cliente_id);
    if (st && e !== st) return false;
    if (cli && p.cliente_id !== cli) return false;
    if (q && ![c.nome, c.cnpj, c.contrato].some(v => norm(v).includes(q))) return false;
    // Vencidos acumulam: aparecem no mês filtrado e em todos os meses seguintes até serem pagos
    if (ym && !ignoreMonth) return e === 'vencido' ? p.vencimento <= monthEnd(ym) : p.vencimento.startsWith(ym);
    return true;
  });
}
const parcLabel = p => `Parcela ${pad(p.numero)}${p.total ? '/' + pad(p.total) : ''}`;
function renderCobrancas() {
  const sel = $('#cobCliente'), cur = sel.value;
  sel.innerHTML = '<option value="">Todos os clientes</option>' + S.clientes.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('');
  sel.value = cur;
  const list = cobFiltered();
  // Kanban
  const cols = [['a_vencer', 'À vencer'], ['em_aberto', 'Em aberto'], ['pago', 'Pago'], ['vencido', 'Vencido']];
  $('#cobKanban').innerHTML = cols.map(([k, t]) => {
    const items = list.filter(p => effStatus(p) === k);
    return `<div class="column"><div class="colhead"><h3>${t}</h3><span>${items.length}</span></div>${items.map(p => {
      const c = cliById(p.cliente_id);
      const line = k === 'pago' ? `Pago em ${fmtDate(p.pago_em || p.vencimento)}` : k === 'vencido' ? `${parcLabel(p)} · venceu em ${fmtDate(p.vencimento)}` : `${parcLabel(p)} · ${fmtDate(p.vencimento)}`;
      const right = k === 'pago' ? 'Confirmado' : k === 'vencido' ? `${vencidasDe(p.cliente_id).length} parcela(s)` : (c.plano || '');
      return `<div class="ticket" data-pid="${p.id}"><strong>${esc(c.nome)}</strong><p>${line}</p><footer><span>${brl(p.valor)}</span><span>${esc(right)}</span></footer></div>`;
    }).join('') || '<p class="empty">—</p>'}</div>`;
  }).join('');
  // Lista
  $('#cobBody').innerHTML = list.length ? list.map(p => {
    const [l, cl] = L.parc[effStatus(p)];
    return `<tr><td>${esc(cliById(p.cliente_id).nome)}</td><td>${pad(p.numero)}${p.total ? '/' + pad(p.total) : ''}</td><td>${fmtDate(p.vencimento)}</td><td>${brl(p.valor)}</td><td>${badge(l, cl)}</td><td><div class="acts"><button data-pid="${p.id}">Ver parcela</button>${p.status !== 'pago' ? `<button data-pay="${p.id}">${ico('sucesso')} Pago</button>` : ''}</div></td></tr>`;
  }).join('') : `<tr><td colspan="6" class="empty">Nenhuma parcela para os filtros selecionados.</td></tr>`;
  renderCalendar();
}
function renderCalendar() {
  const ym = S.calMonth; const [y, m] = ym.split('-').map(Number);
  $('#calTitle').textContent = monthLabel(ym);
  const first = new Date(y, m - 1, 1); const startDow = first.getDay();
  const list = cobFiltered({ ignoreMonth: true }).filter(p => p.vencimento.startsWith(ym));
  const days = new Date(y, m, 0).getDate();
  let html = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'].map(d => `<div class="dow">${d}</div>`).join('');
  for (let i = 0; i < startDow; i++) html += '<div class="day out"></div>';
  for (let d = 1; d <= days; d++) {
    const iso = `${ym}-${pad(d)}`;
    const evs = list.filter(p => p.vencimento === iso);
    html += `<div class="day ${iso === today() ? 'today' : ''}"><b>${d}</b>${evs.map(p => {
      const e = effStatus(p); const cls = { pago: 'green', vencido: 'red', em_aberto: 'amber' }[e] || '';
      return `<span class="event ${cls}" data-pid="${p.id}" title="${esc(cliById(p.cliente_id).nome)} · ${brl(p.valor)} · ${L.parc[e][0]}">${esc(cliById(p.cliente_id).nome)} · ${e === 'pago' ? 'Pago' : brl(p.valor).replace('R$', '').trim()}</span>`;
    }).join('')}</div>`;
  }
  const rest = (7 - ((startDow + days) % 7)) % 7;
  for (let i = 0; i < rest; i++) html += '<div class="day out"></div>';
  $('#cobCal').innerHTML = html;
}
$('#calPrev').onclick = () => { S.calMonth = shiftMonth(S.calMonth, -1); renderCalendar(); };
$('#calNext').onclick = () => { S.calMonth = shiftMonth(S.calMonth, 1); renderCalendar(); };
$('[data-name="Cobranças"]').addEventListener('click', e => {
  const pay = e.target.closest('[data-pay]');
  if (pay) return run(sb.from('parcelas').update({ status: 'pago', pago_em: today() }).eq('id', pay.dataset.pay), 'Parcela marcada como paga');
  const t = e.target.closest('[data-pid]');
  if (t) parcelaForm(S.parcelas.find(p => p.id === t.dataset.pid));
});
function parcelaForm(p) {
  const isNew = !p; p ||= { status: 'a_vencer', numero: 1, vencimento: today(), cliente_id: $('#cobCliente').value };
  const c = cliById(p.cliente_id);
  modal({
    title: isNew ? 'Nova parcela' : `${c.nome} · ${parcLabel(p)}`,
    body: `${!isNew ? `<div class="kv"><div><small>SITUAÇÃO</small>${badge(...L.parc[effStatus(p)])}</div><div><small>CLIENTE</small><b>${esc(c.nome)}</b></div><div><small>PLANO</small><b>${esc(c.plano || '—')}</b></div></div>` : ''}
    <form class="formgrid">
      ${isNew ? `<label class="field full">CLIENTE *<select name="cliente_id" required>${clienteOptions(p.cliente_id)}</select></label>` : ''}
      <label class="field">Nº DA PARCELA<input name="numero" type="number" min="1" required value="${esc(p.numero)}"></label>
      <label class="field">TOTAL DE PARCELAS<input name="total" type="number" min="1" value="${esc(p.total ?? '')}"></label>
      <label class="field">VENCIMENTO<input name="vencimento" type="date" required value="${esc(p.vencimento)}"></label>
      <label class="field">VALOR (R$)<input name="valor" type="number" step="0.01" min="0" required value="${esc(p.valor ?? c.valor_parcela ?? '')}"></label>
      <label class="field">STATUS<select name="status">${opts({ a_vencer: 'À vencer', em_aberto: 'Em aberto', pago: 'Pago' }, p.status)}</select></label>
      <label class="field">PAGO EM<input name="pago_em" type="date" value="${esc(p.pago_em || '')}"></label>
      <label class="field full">OBSERVAÇÃO<textarea name="observacao">${esc(p.observacao || '')}</textarea></label>
    </form><p class="hint">Parcelas não pagas com vencimento passado aparecem automaticamente como <b>Vencido</b>.</p>`,
    actions: [
      ...(!isNew ? [{ label: 'Excluir', danger: true, left: true, onClick: () => confirmDel('Excluir esta parcela?') ? run(sb.from('parcelas').delete().eq('id', p.id), 'Parcela excluída') : false }] : []),
      { label: 'Cancelar' },
      ...(!isNew && p.status !== 'pago' ? [{ label: 'Marcar como pago', onClick: () => run(sb.from('parcelas').update({ status: 'pago', pago_em: today() }).eq('id', p.id), 'Parcela marcada como paga') }] : []),
      {
        label: isNew ? 'Criar parcela' : 'Salvar', primary: true, onClick: async root => {
          if (!required(root)) return false;
          const f = formData(root);
          const row = { numero: parseInt(f.numero), total: parseInt(f.total) || null, vencimento: f.vencimento, valor: parseMoney(f.valor), status: f.status, pago_em: f.status === 'pago' ? (f.pago_em || today()) : null, observacao: f.observacao.trim() || null };
          if (isNew) row.cliente_id = f.cliente_id;
          return run(isNew ? sb.from('parcelas').insert(row) : sb.from('parcelas').update(row).eq('id', p.id), isNew ? 'Parcela criada' : 'Parcela atualizada');
        }
      }]
  });
}
$('#cobNew').onclick = () => parcelaForm();
$('#cobExport').onclick = () => downloadXlsx(`cobrancas-${$('#cobMonth').value || 'todas'}.xlsx`, ['Cliente', 'CNPJ', 'Contrato', 'Parcela', 'Vencimento', 'Valor (R$)', 'Status', 'Pago em'],
  cobFiltered().map(p => { const c = cliById(p.cliente_id); return [c.nome, c.cnpj || '', c.contrato || '', `${p.numero}${p.total ? '/' + p.total : ''}`, fmtDate(p.vencimento), num(p.valor), L.parc[effStatus(p)][0], p.pago_em ? fmtDate(p.pago_em) : '']; })).catch(fail);

/* ====================== TENTATIVAS ====================== */
$('#tenDate').value = today();
$('#tenDate').onchange = () => renderTentativas();
const tenDay = () => { const d = $('#tenDate').value || today(); return S.tentativas.filter(t => isoDate(new Date(t.created_at)) === d); };
function renderTentativas() {
  const d = $('#tenDate').value || today();
  const list = tenDay();
  const cnt = k => list.filter(t => t.canal === k).length;
  const wa = cnt('whatsapp'), em = cnt('email'), li = cnt('ligacao'), tot = list.length;
  $('#tenTel').textContent = li; $('#tenWa').textContent = wa; $('#tenMail').textContent = em;
  const a = tot ? (wa / tot) * 100 : 0, b = tot ? a + (em / tot) * 100 : 0;
  $('#tenDonut').style.background = tot ? `conic-gradient(var(--green) 0 ${a}%,var(--blue) ${a}% ${b}%,var(--amber) ${b}%)` : 'var(--panel2)';
  const res = Object.entries(L.resultado).map(([k, l]) => [l, list.filter(t => t.resultado === k).length]);
  const max = Math.max(1, ...res.map(r => r[1]));
  $('#tenBars').innerHTML = res.map(([l, n]) => `<div class="hbar"><span>${l}</span><i style="width:${(n / max) * 100}%"></i><b>${n}</b></div>`).join('');
  $('#tenTitle').textContent = d === today() ? 'Registros do dia' : `Registros de ${fmtDate(d)}`;
  const byCli = {};
  for (const t of list) (byCli[t.cliente_id] ||= []).push(t);
  const rows = Object.entries(byCli);
  $('#tenBody').innerHTML = rows.length ? rows.map(([cid, ts]) => {
    const last = ts[ts.length - 1]; const obs = [...ts].reverse().find(t => t.observacao)?.observacao;
    return `<tr class="clickable" data-cid="${cid}"><td>${esc(cliById(cid).nome)}</td><td>${ts.length}</td><td>${ts.filter(t => t.canal === 'whatsapp').length}</td><td>${ts.filter(t => t.canal === 'email').length}</td><td>${ts.filter(t => t.canal === 'ligacao').length}</td><td>${esc(L.resultado[last.resultado])}</td><td><button class="action" title="${esc(obs || 'Ver registros')}">${ico('observacao')}${obs ? ' ' + esc(obs.length > 28 ? obs.slice(0, 28) + '…' : obs) : ''}</button></td></tr>`;
  }).join('') : `<tr><td colspan="7" class="empty">Nenhuma tentativa registrada neste dia.</td></tr>`;
}
$('#tenBody').addEventListener('click', e => {
  const tr = e.target.closest('tr[data-cid]'); if (!tr) return;
  const ts = tenDay().filter(t => t.cliente_id === tr.dataset.cid);
  const bg = modal({
    title: 'Tentativas · ' + cliById(tr.dataset.cid).nome, wide: true,
    body: `<table><thead><tr><th>HORA</th><th>CANAL</th><th>RESULTADO</th><th>OBSERVAÇÃO</th><th></th></tr></thead><tbody>${ts.map(t => `<tr><td>${new Date(t.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</td><td>${L.canal[t.canal]}</td><td>${L.resultado[t.resultado]}</td><td>${esc(t.observacao || '—')}</td><td><button class="action" data-tdel="${t.id}" title="Excluir">${ico('excluir')}</button></td></tr>`).join('')}</tbody></table>`,
    actions: [{ label: 'Nova tentativa', onClick: () => { tentativaForm(tr.dataset.cid); } }, { label: 'Fechar', primary: true }],
  });
  bg.addEventListener('click', ev => {
    const d = ev.target.closest('[data-tdel]');
    if (d && confirmDel('Excluir esta tentativa?')) { bg.remove(); run(sb.from('tentativas').delete().eq('id', d.dataset.tdel), 'Tentativa excluída'); }
  });
});
function tentativaForm(cid) {
  modal({
    title: 'Registrar tentativa de contato',
    body: `<form class="formgrid">
      <label class="field full">CLIENTE *<select name="cliente_id" required>${clienteOptions(cid)}</select></label>
      <label class="field">CANAL<select name="canal">${opts(L.canal, 'whatsapp')}</select></label>
      <label class="field">RESULTADO<select name="resultado">${opts(L.resultado, 'sem_resposta')}</select></label>
      <label class="field full">OBSERVAÇÃO<textarea name="observacao"></textarea></label></form>`,
    actions: [{ label: 'Cancelar' }, {
      label: 'Registrar', primary: true, onClick: async root => {
        if (!required(root)) return false;
        const f = formData(root);
        $('#tenDate').value = today();
        return run(sb.from('tentativas').insert({ cliente_id: f.cliente_id, canal: f.canal, resultado: f.resultado, observacao: f.observacao.trim() || null }), 'Tentativa registrada');
      }
    }]
  });
}
$('#tenNew').onclick = () => tentativaForm();
const exportTenXlsx = () => downloadXlsx(`tentativas-${$('#tenDate').value}.xlsx`, ['Data/hora', 'Cliente', 'Canal', 'Resultado', 'Observação'],
  tenDay().map(t => [new Date(t.created_at).toLocaleString('pt-BR'), cliById(t.cliente_id).nome, L.canal[t.canal], L.resultado[t.resultado], t.observacao || ''])).catch(fail);

/* ====================== ACORDOS ====================== */
['#acoSearch', '#acoStatus'].forEach(s => $(s).addEventListener('input', () => renderAcordos()));
function renderAcordos() {
  const q = norm($('#acoSearch').value), st = $('#acoStatus').value;
  const list = S.acordos.filter(a => (!st || a.status === st) && (!q || norm(cliById(a.cliente_id).nome).includes(q))).reverse();
  $('#acoBody').innerHTML = list.length ? list.map(a => {
    const ps = a.acordo_parcelas; const [l, cl] = L.acordo[a.status];
    const parc = ps.length ? (ps.every(p => num(p.valor) === num(ps[0].valor)) ? `${ps.length}× ${brl(ps[0].valor)}` : `${ps.length} parcelas`) : '—';
    return `<tr class="clickable ${S.selAcordo === a.id ? 'selected' : ''}" data-aid="${a.id}"><td>${esc(cliById(a.cliente_id).nome)}</td><td>${brl(a.valor_total)}</td><td>${parc}</td><td>${badge(l, cl)}</td><td><button>Ver acordo</button></td></tr>`;
  }).join('') : `<tr><td colspan="5" class="empty">Nenhum acordo encontrado.</td></tr>`;
  renderAcordoDetail();
}
$('#acoBody').addEventListener('click', e => { const tr = e.target.closest('tr[data-aid]'); if (tr) { S.selAcordo = tr.dataset.aid; renderAcordos(); } });
function renderAcordoDetail() {
  const box = $('#acoDetail'); const a = S.acordos.find(x => x.id === S.selAcordo);
  if (!a) { box.innerHTML = '<h2>Condições da negociação</h2><p>Selecione um acordo para ver as parcelas.</p>'; return; }
  const pago = a.acordo_parcelas.filter(p => p.status === 'pago').reduce((s, p) => s + num(p.valor), 0);
  box.innerHTML = `<div class="panelhead"><div><h2>Condições da negociação</h2><p>${esc(cliById(a.cliente_id).nome)} · ${brl(pago)} pagos de ${brl(a.valor_total)}</p></div>${badge(...L.acordo[a.status])}</div>
  ${a.observacao ? `<p class="hint">${esc(a.observacao)}</p>` : ''}
  <div class="installments" style="margin-top:16px">${a.acordo_parcelas.map(p => {
    const venc = p.status !== 'pago' && p.vencimento < today();
    const [l, cl] = venc ? ['Vencido', 'red'] : L.acParc[p.status];
    return `<div class="installment"><span>Parcela ${p.numero}</span><b>${brl(p.valor)}</b>${badge(l, cl)}<div class="acts"><small>${fmtDate(p.status === 'pago' && p.pago_em ? p.pago_em : p.vencimento)}</small>${p.status !== 'pago' ? `<button data-appay="${p.id}" title="Marcar como paga">${ico('sucesso')}</button>` : `<button data-apundo="${p.id}" title="Desfazer pagamento">${ico('voltar')}</button>`}</div></div>`;
  }).join('') || '<p class="empty">Sem parcelas.</p>'}</div>
  <div class="btnrow" style="margin-top:16px">${a.status !== 'pago' ? `<button data-ast="pago">${ico('sucesso')} Marcar acordo pago</button>` : ''}${a.status !== 'rejeitado' ? `<button data-ast="rejeitado">${ico('cancelamentos')} Rejeitado</button>` : ''}${a.status !== 'ofertado' ? `<button data-ast="ofertado">${ico('pendente')} Voltar para ofertado</button>` : ''}<button data-aedit>${ico('editar')} Editar</button><button data-adel class="danger">${ico('excluir')} Excluir</button></div>`;
  box.onclick = async e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.appay) {
      await run(sb.from('acordo_parcelas').update({ status: 'pago', pago_em: today() }).eq('id', t.dataset.appay), 'Parcela do acordo paga');
      const ac = S.acordos.find(x => x.id === a.id);
      if (ac && ac.status === 'ofertado' && ac.acordo_parcelas.every(p => p.status === 'pago')) run(sb.from('acordos').update({ status: 'pago' }).eq('id', a.id), 'Todas as parcelas pagas: acordo marcado como pago');
    }
    if (t.dataset.apundo) run(sb.from('acordo_parcelas').update({ status: 'a_vencer', pago_em: null }).eq('id', t.dataset.apundo), 'Pagamento desfeito');
    if (t.dataset.ast) run(sb.from('acordos').update({ status: t.dataset.ast }).eq('id', a.id), 'Status do acordo atualizado');
    if ('aedit' in t.dataset) acordoForm(a);
    if ('adel' in t.dataset && confirmDel('Excluir este acordo e suas parcelas?')) { S.selAcordo = null; run(sb.from('acordos').delete().eq('id', a.id), 'Acordo excluído'); }
  };
}
function acordoForm(a) {
  const isNew = !a;
  const first = a?.acordo_parcelas[0];
  modal({
    title: isNew ? 'Ofertar acordo' : 'Editar acordo · ' + cliById(a.cliente_id).nome,
    body: `<form class="formgrid">
      <label class="field full">CLIENTE *<select name="cliente_id" required ${isNew ? '' : 'disabled'}>${clienteOptions(a?.cliente_id || S.selCliente)}</select></label>
      <label class="field">VALOR TOTAL (R$)<input name="valor_total" type="number" step="0.01" min="0.01" required value="${esc(a?.valor_total ?? '')}"></label>
      <label class="field">Nº DE PARCELAS<input name="n" type="number" min="1" max="60" required value="${esc(a?.acordo_parcelas.length || 3)}"></label>
      <label class="field">1º VENCIMENTO<input name="venc" type="date" required value="${esc(first?.vencimento || addMonths(today(), 0))}"></label>
      <label class="field full">OBSERVAÇÃO<textarea name="observacao">${esc(a?.observacao || '')}</textarea></label></form>
      <p class="hint" id="acoHint">${isNew ? 'Escolha o cliente para sugerir o valor das parcelas vencidas.' : 'Ao salvar, as parcelas do acordo são recriadas com os novos valores e as que já estavam pagas continuam pagas.'}</p>`,
    actions: [{ label: 'Cancelar' }, {
      label: isNew ? 'Ofertar acordo' : 'Salvar', primary: true, onClick: async root => {
        if (!required(root)) return false;
        const f = formData(root); const total = parseMoney(f.valor_total), n = parseInt(f.n);
        const base = Math.floor((total / n) * 100) / 100;
        const mk = id => Array.from({ length: n }, (_, i) => {
          const old = a?.acordo_parcelas[i];
          const pago = old?.status === 'pago';
          return { acordo_id: id, numero: i + 1, valor: i === n - 1 ? +(total - base * (n - 1)).toFixed(2) : base, vencimento: addMonths(f.venc, i), status: pago ? 'pago' : i === 0 ? 'a_vencer' : 'pendente', pago_em: pago ? old.pago_em : null };
        });
        if (isNew) {
          const { data, error } = await sb.from('acordos').insert({ cliente_id: f.cliente_id, valor_total: total, status: 'ofertado', observacao: f.observacao.trim() || null }).select().single();
          if (error) { fail(error); return false; }
          S.selAcordo = data.id;
          return run(sb.from('acordo_parcelas').insert(mk(data.id)), 'Acordo ofertado');
        }
        const { error } = await sb.from('acordos').update({ valor_total: total, observacao: f.observacao.trim() || null }).eq('id', a.id);
        if (error) { fail(error); return false; }
        const { error: e2 } = await sb.from('acordo_parcelas').delete().eq('acordo_id', a.id);
        if (e2) { fail(e2); return false; }
        return run(sb.from('acordo_parcelas').insert(mk(a.id)), 'Acordo atualizado');
      }
    }]
  });
  if (isNew) {
    const sel = $('.modal select[name="cliente_id"]');
    const sug = () => {
      const v = vencidasDe(sel.value); const tot = v.reduce((s, p) => s + num(p.valor), 0);
      $('#acoHint').textContent = sel.value ? (v.length ? `${v.length} parcela(s) vencida(s) somando ${brl(tot)}.` : 'Este cliente não tem parcelas vencidas.') : '';
      const inp = $('.modal input[name="valor_total"]'); if (tot && !inp.value) inp.value = tot.toFixed(2);
    };
    sel.onchange = sug; if (sel.value) sug();
  }
}
$('#acoNew').onclick = () => acordoForm();

/* ====================== CANCELAMENTOS ====================== */
['#canSearch', '#canTipo', '#canPag'].forEach(s => $(s).addEventListener('input', () => renderCancelamentos()));
function renderCancelamentos() {
  const q = norm($('#canSearch').value), tp = $('#canTipo').value, pg = $('#canPag').value;
  const list = S.cancelamentos.filter(x => { const c = cliById(x.cliente_id); return (!tp || x.tipo === tp) && (!pg || x.pagamento === pg) && (!q || [c.nome, c.cnpj].some(v => norm(v).includes(q))); });
  $('#canBody').innerHTML = list.length ? list.map(x => {
    const c = cliById(x.cliente_id);
    return `<tr class="clickable" data-xid="${x.id}"><td>${esc(c.nome)}</td><td>${esc(c.cnpj || '—')}</td><td>${brl(x.valor_parcela)}</td><td>${x.tempo_contrato_meses} ${x.tempo_contrato_meses === 1 ? 'mês' : 'meses'}</td><td><button class="action">${L.canTipo[x.tipo]}</button></td><td><button class="action">${x.tem_multa ? 'Sim' : 'Não'}</button></td><td>${brl(x.valor_multa)}</td><td>${badge(...L.canStatus[x.status])}</td><td>${badge(...L.canPag[x.pagamento])}</td><td><button class="action" title="Editar">${ico('editar')}</button></td></tr>`;
  }).join('') : `<tr><td colspan="10" class="empty">Nenhum cancelamento registrado.</td></tr>`;
}
$('#canBody').addEventListener('click', e => { const tr = e.target.closest('tr[data-xid]'); if (tr) cancelForm(S.cancelamentos.find(x => x.id === tr.dataset.xid)); });
function mesesContrato(c) {
  if (!c?.inicio_contrato) return 0;
  const [y, m] = c.inicio_contrato.split('-').map(Number); const n = new Date();
  return Math.max(0, (n.getFullYear() - y) * 12 + (n.getMonth() + 1 - m));
}
function calcMulta(clienteId) {
  const ps = S.parcelas.filter(p => p.cliente_id === clienteId && p.status !== 'pago');
  const ym = thisMonth();
  const vencidas = ps.filter(p => effStatus(p) === 'vencido').reduce((s, p) => s + num(p.valor), 0);
  const doMes = ps.filter(p => effStatus(p) !== 'vencido' && p.vencimento.startsWith(ym)).reduce((s, p) => s + num(p.valor), 0);
  const saldo = ps.filter(p => p.vencimento > monthEnd(ym)).reduce((s, p) => s + num(p.valor), 0);
  return { saldo, vencidas, doMes, total: +(saldo * 0.2 + vencidas + doMes).toFixed(2) };
}
function cancelForm(x) {
  const isNew = !x; x ||= { tipo: 'cancelamento', status: 'em_andamento', pagamento: 'em_aberto', tem_multa: true };
  const bg = modal({
    title: isNew ? 'Adicionar cliente aos cancelamentos' : 'Cancelamento · ' + cliById(x.cliente_id).nome, wide: true,
    body: `<form class="formgrid">
      <label class="field full">CLIENTE *<select name="cliente_id" required ${isNew ? '' : 'disabled'}>${clienteOptions(x.cliente_id || S.selCliente)}</select></label>
      <label class="field">VALOR DA PARCELA (R$)<input name="valor_parcela" type="number" step="0.01" min="0" value="${esc(x.valor_parcela ?? '')}"></label>
      <label class="field">TEMPO DE CONTRATO (MESES)<input name="tempo_contrato_meses" type="number" min="0" value="${esc(x.tempo_contrato_meses ?? '')}"></label>
      <label class="field">TIPO DE SOLICITAÇÃO<select name="tipo">${opts(L.canTipo, x.tipo)}</select></label>
      <label class="field">STATUS<select name="status">${opts(L.canStatus, x.status)}</select></label>
      <label class="field">PAGAMENTO<select name="pagamento">${opts(L.canPag, x.pagamento)}</select></label>
      <label class="field check"><input type="checkbox" name="tem_multa" ${x.tem_multa ? 'checked' : ''}> Tem multa</label>
      <label class="field">VALOR DA MULTA (R$)<input name="valor_multa" type="number" step="0.01" min="0" value="${esc(x.valor_multa ?? '')}"></label>
      <div class="field" style="align-content:end"><button type="button" id="calcMulta">${ico('financeiro')} Calcular multa</button></div>
      <label class="field full">OBSERVAÇÃO<textarea name="observacao">${esc(x.observacao || '')}</textarea></label>
      <label class="field check full"><input type="checkbox" name="marcar_cliente" checked> Quando o status for "Cancelado", marcar o cliente como cancelado</label>
    </form><p class="hint" id="multaHint">Multa: 20% do saldo das parcelas futuras + parcelas vencidas + parcela do mês não paga.</p>`,
    actions: [
      ...(!isNew ? [{ label: 'Excluir', danger: true, left: true, onClick: () => confirmDel('Remover este registro de cancelamento?') ? run(sb.from('cancelamentos').delete().eq('id', x.id), 'Registro removido') : false }] : []),
      { label: 'Cancelar' }, {
        label: isNew ? 'Adicionar' : 'Salvar', primary: true, onClick: async root => {
          if (!required(root)) return false;
          const f = formData(root); const cid = isNew ? f.cliente_id : x.cliente_id;
          const row = { valor_parcela: parseMoney(f.valor_parcela), tempo_contrato_meses: parseInt(f.tempo_contrato_meses) || 0, tipo: f.tipo, status: f.status, pagamento: f.pagamento, tem_multa: !!f.tem_multa, valor_multa: f.tem_multa ? parseMoney(f.valor_multa) : 0, observacao: f.observacao.trim() || null };
          if (isNew) row.cliente_id = cid;
          const { error } = isNew ? await sb.from('cancelamentos').insert(row) : await sb.from('cancelamentos').update(row).eq('id', x.id);
          if (error) { fail(error); return false; }
          if (f.status === 'cancelado' && f.marcar_cliente && cliById(cid).status !== 'cancelado') await sb.from('clientes').update({ status: 'cancelado' }).eq('id', cid);
          await refresh(isNew ? 'Cliente adicionado aos cancelamentos' : 'Cancelamento atualizado');
        }
      }]
  });
  const sel = $('select[name="cliente_id"]', bg);
  const fill = () => {
    const c = S.clientes.find(k => k.id === sel.value); if (!c || !isNew) return;
    $('input[name="valor_parcela"]', bg).value = c.valor_parcela || '';
    $('input[name="tempo_contrato_meses"]', bg).value = mesesContrato(c);
  };
  sel.onchange = fill; fill();
  $('#calcMulta', bg).onclick = () => {
    if (!sel.value) return toast('Selecione o cliente primeiro.', 'err');
    const m = calcMulta(sel.value);
    $('input[name="valor_multa"]', bg).value = m.total.toFixed(2);
    $('input[name="tem_multa"]', bg).checked = m.total > 0;
    $('#multaHint', bg).textContent = `20% × ${brl(m.saldo)} (saldo futuro) + ${brl(m.vencidas)} (vencidas) + ${brl(m.doMes)} (parcela do mês) = ${brl(m.total)}`;
  };
}
$('#canNew').onclick = () => cancelForm();


/* ====================== DASHBOARD: troca de painel, relatório e atalhos ====================== */
S.dashView = (() => { try { return localStorage.getItem('cis-dash-view') === 'tentativas' ? 'tentativas' : 'financeiro'; } catch (e) { return 'financeiro'; } })();
const dashScreen = $('[data-name="Dashboard"]');
const dashAtivo = () => dashScreen.classList.contains('active');
function setDashView(v) {
  S.dashView = v;
  $$('[data-dash]', dashScreen).forEach(el => (el.hidden = el.dataset.dash !== v));
  $$('[data-dashview]', dashScreen).forEach(o => o.setAttribute('aria-selected', String(o.dataset.dashview === v)));
  if (dashAtivo()) $('#crumb').textContent = v === 'tentativas' ? 'DASHBOARD / TENTATIVAS' : 'DASHBOARD';
  try { localStorage.setItem('cis-dash-view', v); } catch (e) { }
}
const closeDashMenus = () => $$('.dash-switch', dashScreen).forEach(sw => { $('.dash-menu', sw).hidden = true; $('.dash-title', sw).setAttribute('aria-expanded', 'false'); });
dashScreen.addEventListener('click', e => {
  const title = e.target.closest('.dash-title');
  if (title) {
    const menu = title.nextElementSibling, open = menu.hidden;
    closeDashMenus(); menu.hidden = !open; title.setAttribute('aria-expanded', String(open));
    if (open) $('[aria-selected="true"]', menu)?.focus();
    return;
  }
  const opt = e.target.closest('[data-dashview]');
  if (opt) { closeDashMenus(); setDashView(opt.dataset.dashview); scrollTo(0, 0); }
});
document.addEventListener('click', e => { if (!e.target.closest('.dash-switch')) closeDashMenus(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDashMenus(); });
setDashView(S.dashView);

const agora = () => new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const pct1 = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
function relatorioFinanceiro() {
  const ym = dashMonth.value || thisMonth(); const year = ym.slice(0, 4);
  const r = dashResumo(ym);
  const linhas = MESES.map((l, i) => { const s = monthStats(`${year}-${pad(i + 1)}`); return `${l.padEnd(5)}${brl(s.previsto).padStart(15)}${brl(s.recebido).padStart(15)}${brl(s.vencido).padStart(15)}`; });
  return [
    'RELATÓRIO FINANCEIRO · IDEAL SALES',
    `Período: ${monthLabel(ym)}`,
    `Gerado em: ${agora()}`,
    '',
    'RESUMO',
    `Carteira mensal ativa: ${brl(r.carteira)} (${r.ativos.length} contratos ativos)`,
    `Previsão de recebimento: ${brl(r.m.previsto)}`,
    `Recebido: ${brl(r.m.recebido)} (${r.pct}% do previsto)`,
    `Vencido até o fim do período: ${brl(r.vencidoAte)}`,
    `Saúde da carteira: ${r.saude} · ${pct1(r.tx)} em atraso`,
    '',
    `EVOLUÇÃO ${year}`,
    `${'MÊS'.padEnd(5)}${'PREVISTO'.padStart(15)}${'RECEBIDO'.padStart(15)}${'VENCIDO'.padStart(15)}`,
    ...linhas,
  ].join('\n');
}
function relatorioTentativas() {
  const d = $('#tenDate').value || today();
  const list = tenDay();
  const cnt = (k, f = 'canal', l = list) => l.filter(t => t[f] === k).length;
  const byCli = {}; for (const t of list) (byCli[t.cliente_id] ||= []).push(t);
  const clientes = Object.entries(byCli).map(([cid, ts]) => {
    const last = ts[ts.length - 1]; const obs = [...ts].reverse().find(t => t.observacao)?.observacao;
    return `• ${cliById(cid).nome}: ${ts.length} tentativa(s) (WhatsApp ${cnt('whatsapp', 'canal', ts)}, E-mail ${cnt('email', 'canal', ts)}, Ligação ${cnt('ligacao', 'canal', ts)})\n  Último resultado: ${L.resultado[last.resultado]}${obs ? `\n  Observação: ${obs}` : ''}`;
  });
  return [
    'RELATÓRIO DE TENTATIVAS DE CONTATO · IDEAL SALES',
    `Dia: ${fmtDate(d)}`,
    `Gerado em: ${agora()}`,
    '',
    `TOTAL: ${list.length} tentativa(s)`,
    `Por canal: WhatsApp ${cnt('whatsapp')} · E-mail ${cnt('email')} · Ligação ${cnt('ligacao')}`,
    `Resultados: ${Object.entries(L.resultado).map(([k, l]) => `${l} ${cnt(k, 'resultado')}`).join(' · ')}`,
    '',
    'REGISTROS POR CLIENTE',
    ...(clientes.length ? clientes : ['Nenhuma tentativa registrada neste dia.']),
  ].join('\n');
}
const relatorioAtual = () => (S.dashView === 'tentativas' ? relatorioTentativas() : relatorioFinanceiro());
async function copiarTexto(txt) {
  try { await navigator.clipboard.writeText(txt); return true; }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
    document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}
async function copiarRelatorio() {
  const ok = await copiarTexto(relatorioAtual());
  toast(ok ? 'Relatório copiado para a área de transferência' : 'Não foi possível copiar. Selecione o texto da prévia e copie manualmente.', ok ? 'ok' : 'err');
  return ok;
}
function abrirExportacao() {
  if ($('.modal-bg')) return;
  const ten = S.dashView === 'tentativas';
  modal({
    title: ten ? 'Exportar relatório · Tentativas de contato' : 'Exportar relatório · Financeiro', wide: true,
    body: `<p class="hint" style="margin:0 0 10px">Prévia do que será copiado:</p><pre class="export-pre" tabindex="0">${esc(relatorioAtual())}</pre>
      <p class="hint">Atalhos no Dashboard: <kbd>Ctrl</kbd> + <kbd>A</kbd> abre esta janela · <kbd>Ctrl</kbd> + <kbd>C</kbd> copia o relatório.</p>`,
    actions: [
      { label: 'Baixar planilha (XLSX)', left: true, onClick: () => { (ten ? exportTenXlsx : exportDashXlsx)(); return false; } },
      { label: 'Fechar' },
      { label: 'Copiar relatório', primary: true, onClick: async () => { await copiarRelatorio(); return false; } },
    ],
  });
}
$('#dashExport').onclick = abrirExportacao;
$('#tenExport').onclick = abrirExportacao;

// Atalhos escondidos do Dashboard: Ctrl+A abre a exportação, Ctrl+C copia o relatório
document.addEventListener('keydown', e => {
  if (!e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || !dashAtivo() || !$('#app') || $('#app').hidden) return;
  const k = e.key.toLowerCase(); if (k !== 'a' && k !== 'c') return;
  const t = e.target;
  if (t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return; // campos de texto mantêm o comportamento normal
  if (k === 'a') {
    const pre = $('.modal-bg .export-pre');
    if (pre) { e.preventDefault(); const r = document.createRange(); r.selectNodeContents(pre); getSelection().removeAllRanges(); getSelection().addRange(r); return; } // na exportação, seleciona só a prévia
    if ($('.modal-bg')) return; // em outras janelas, Ctrl+A funciona normalmente
    e.preventDefault(); abrirExportacao();
  } else {
    if (String(getSelection()).trim()) return; // com texto selecionado, Ctrl+C copia a seleção normalmente
    e.preventDefault(); copiarRelatorio();
  }
});

/* ====================== render geral ====================== */
function renderAll() {
  renderDashboard(); renderClientes(); renderCobrancas(); renderTentativas(); renderAcordos(); renderCancelamentos();
}

/* ====================== autenticação ====================== */
let signup = false;
function setLoginMode(isSignup) {
  signup = isSignup;
  $('#nameField').hidden = !isSignup;
  $('#loginTitle').textContent = isSignup ? 'Criar conta' : 'Bem-vindo de volta';
  $('#loginSub').textContent = isSignup ? 'Cadastre-se para acessar o sistema de cobrança.' : 'Entre com seu acesso corporativo.';
  $('#loginBtn').textContent = isSignup ? 'Criar conta' : 'Entrar no sistema';
  $('#toggleMode').textContent = isSignup ? 'Já tenho conta. Entrar' : 'Não tem conta? Criar conta';
  $('#forgot').hidden = isSignup;
  $('input[name="senha"]').autocomplete = isSignup ? 'new-password' : 'current-password';
  msg('');
}
const msg = (t, cls = '') => { const m = $('#loginMsg'); m.textContent = t; m.className = 'msg ' + cls; };
$('#toggleMode').onclick = () => setLoginMode(!signup);
$('#forgot').onclick = async () => {
  const email = $('input[name="email"]').value.trim();
  if (!email) return msg('Digite seu e-mail acima e clique novamente em "Esqueci minha senha".', 'err');
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  msg(error ? error.message : 'Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha.', error ? 'err' : 'ok');
};
$('#loginForm').onsubmit = async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target).entries());
  const btn = $('#loginBtn'); btn.disabled = true; msg('');
  try {
    if (signup) {
      const { data, error } = await sb.auth.signUp({ email: f.email.trim(), password: f.senha, options: { data: { nome: f.nome?.trim() }, emailRedirectTo: location.origin + location.pathname } });
      if (error) return msg(traduz(error.message), 'err');
      if (!data.session) { msg('Conta criada! Enviamos um link de confirmação para o seu e-mail. Confirme e depois entre aqui.', 'ok'); setTimeout(() => { setLoginMode(false); msg('Confirme seu e-mail e entre com sua senha.', 'ok'); }, 50); }
    } else {
      const { error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.senha });
      if (error) msg(traduz(error.message), 'err');
    }
  } finally { btn.disabled = false; }
};
function traduz(m) {
  if (/invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(m)) return 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada.';
  if (/already registered/i.test(m)) return 'Este e-mail já tem conta. Use "Entrar".';
  if (/password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/rate limit/i.test(m)) return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos.';
  return m;
}
$('#logout').onclick = () => sb.auth.signOut();

let started = false;
async function showApp(session) {
  S.user = session.user;
  const nome = session.user.user_metadata?.nome;
  $('#userEmail').textContent = nome || session.user.email;
  $('#avatar').textContent = initials(nome || session.user.email);
  $('#boot').hidden = true; $('#login').hidden = true; $('#app').hidden = false;
  if (!started) { started = true; try { await loadAll(); renderAll(); } catch (e) { fail(e); } }
}
function showLogin() {
  started = false; S.user = null;
  $('#boot').hidden = true; $('#app').hidden = true; $('#login').hidden = false;
  setLoginMode(false);
}
if (!LOGIN_ATIVO) {
  $('#logout').hidden = true;
  showApp({ user: { email: '', user_metadata: { nome: 'Ideal Sales' } } });
} else sb.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    setTimeout(() => modal({
      title: 'Definir nova senha',
      body: `<form><label class="field">NOVA SENHA<input name="senha" type="password" minlength="6" required autocomplete="new-password"></label></form>`,
      actions: [{
        label: 'Salvar senha', primary: true, onClick: async root => {
          if (!required(root)) return false;
          const { error } = await sb.auth.updateUser({ password: formData(root).senha });
          if (error) { fail(error); return false; }
          toast('Senha alterada com sucesso', 'ok');
        }
      }]
    }), 0);
  }
  // evita chamar a API dentro do callback (recomendação do supabase-js)
  setTimeout(() => (session ? showApp(session) : showLogin()), 0);
});
