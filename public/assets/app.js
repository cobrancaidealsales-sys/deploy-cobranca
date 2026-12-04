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
  const dlgAberto = document.querySelector('#clDlg');
  const box = dlgAberto && dlgAberto.open ? (dlgAberto.querySelector('.toasts') || dlgAberto.appendChild(Object.assign(document.createElement('div'), { className: 'toasts' }))) : $('#toasts');
  box.append(t); setTimeout(() => t.remove(), type === 'err' ? 7000 : 3500);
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
const S = { clientes: [], parcelas: [], tentativas: [], acordos: [], cancelamentos: [], contatos: [], user: null, selCliente: null, selAcordo: null, calMonth: thisMonth() };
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
  const [c, p, t, a, ca, k] = await Promise.all([
    fetchAll('clientes', '*', 'nome'),
    fetchAll('parcelas', '*', 'vencimento'),
    fetchAll('tentativas', '*', 'created_at'),
    fetchAll('acordos', '*, acordo_parcelas(*)', 'created_at'),
    fetchAll('cancelamentos', '*', 'created_at'),
    fetchAll('cliente_contatos', '*', 'created_at'),
  ]);
  S.clientes = c; S.parcelas = p; S.tentativas = t; S.acordos = a; S.cancelamentos = ca; S.contatos = k;
  S.acordos.forEach(x => x.acordo_parcelas.sort((m, n) => m.numero - n.numero));
}
async function refresh(msg) {
  try { await loadAll(); S.loaded = true; S.loadError = null; renderAll(); if (msg) toast(msg, 'ok'); }
  catch (e) { fail(e); if (!S.loaded) { S.loadError = e?.message || String(e); renderDashboard(); renderTentativas(); } }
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
  // com a ficha do cliente aberta (<dialog> na camada superior), a janela precisa ficar dentro dela
  const dlgAberto = $('#clDlg'); (dlgAberto && dlgAberto.open ? dlgAberto : document.body).append(bg);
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

/* ====================== DASHBOARD · Visão da carteira ====================== */
// Meta de recebimento do período (MOD/03). Ajuste aqui quando a meta oficial for definida.
const META_RECEBIMENTO = 85;
const brl0 = v => 'R$ ' + Math.round(Number(v) || 0).toLocaleString('pt-BR');
const pctBR = (v, d = 1) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
const MESES_CURTO = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const ontem = () => { const d = new Date(); d.setDate(d.getDate() - 1); return isoDate(d); };
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);

// Período selecionado: este mês, mês passado ou personalizado (ini/fim em AAAA-MM-DD, fuso local)
S.periodo = { tipo: 'este' };
function periodo() {
  const p = S.periodo;
  if (p.tipo === 'custom') return { ini: p.ini, fim: p.fim, ym: p.fim.slice(0, 7), label: `${fmtDate(p.ini)} a ${fmtDate(p.fim)}`, curto: `${fmtDate(p.ini).slice(0, 5)} – ${fmtDate(p.fim)}` };
  const ym = p.tipo === 'passado' ? shiftMonth(thisMonth(), -1) : thisMonth();
  return { ini: ym + '-01', fim: monthEnd(ym), ym, label: monthLabel(ym), curto: monthLabel(ym) };
}
const noPeriodo = (d, per) => d >= per.ini && d <= per.fim;

function monthStats(ym) {
  const ps = S.parcelas.filter(p => p.vencimento.startsWith(ym));
  const previsto = ps.reduce((s, p) => s + num(p.valor), 0);
  const recebido = ps.filter(p => p.status === 'pago').reduce((s, p) => s + num(p.valor), 0);
  const vencido = ps.filter(p => effStatus(p) === 'vencido').reduce((s, p) => s + num(p.valor), 0);
  return { previsto, recebido, vencido };
}
// Contrato ativo no mês: começou até o fim do mês, ainda não terminou e o cliente não está cancelado
function contratosAtivos(ym) {
  const ini = ym + '-01', fim = monthEnd(ym);
  return S.clientes.filter(c => c.status !== 'cancelado' && c.status !== 'churn_financeiro' && (!c.inicio_contrato || (c.inicio_contrato <= fim && addMonths(c.inicio_contrato, c.prazo_meses || 12) > ini)));
}
const carteiraMes = ym => contratosAtivos(ym).reduce((s, c) => s + num(c.valor_parcela), 0);
const ultimos12 = ym => Array.from({ length: 12 }, (_, i) => shiftMonth(ym, i - 11));

function calcCarteira() {
  const per = periodo(), hoje = today();
  const ps = S.parcelas.filter(p => noPeriodo(p.vencimento, per));
  const previsto = ps.reduce((s, p) => s + num(p.valor), 0);
  const pagas = ps.filter(p => p.status === 'pago');
  const recebido = pagas.reduce((s, p) => s + num(p.valor), 0);
  const vencidas = ps.filter(p => effStatus(p) === 'vencido');
  const vencido = vencidas.reduce((s, p) => s + num(p.valor), 0);
  const novosVencidos = vencidas.filter(p => p.vencimento === ontem()).reduce((s, p) => s + num(p.valor), 0);
  const aReceber = Math.max(0, previsto - recebido - vencido);
  const ativos = contratosAtivos(per.ym);
  const carteira = ativos.reduce((s, c) => s + num(c.valor_parcela), 0);
  const carteiraAnt = carteiraMes(shiftMonth(per.ym, -1));
  const varCarteira = carteiraAnt ? ((carteira - carteiraAnt) / carteiraAnt) * 100 : null;
  const meses = ultimos12(per.ym);
  const stats12 = meses.map(monthStats);
  // Saúde: clientes não cancelados pela situação do título mais atrasado, hoje
  const faixas = [
    { k: 'em_dia', l: 'Em dia', c: '#4ADEDE', n: 0 },
    { k: 'ate30', l: 'Atraso até 30 dias', c: '#F5C451', n: 0 },
    { k: 'ate90', l: 'Atraso de 31 a 90 dias', c: '#FF9A5C', n: 0 },
    { k: 'mais90', l: 'Inadimplentes (+90 dias)', c: '#FF6B7A', n: 0 },
  ];
  for (const c of S.clientes.filter(c => c.status !== 'cancelado' && c.status !== 'churn_financeiro')) {
    const atrasadas = S.parcelas.filter(p => p.cliente_id === c.id && effStatus(p) === 'vencido');
    const dias = atrasadas.length ? Math.max(...atrasadas.map(p => diasEntre(p.vencimento, hoje))) : 0;
    faixas[dias === 0 ? 0 : dias <= 30 ? 1 : dias <= 90 ? 2 : 3].n++;
  }
  const totalCli = faixas.reduce((s, f) => s + f.n, 0);
  const emDiaPct = totalCli ? (faixas[0].n / totalCli) * 100 : 0;
  const saude = !totalCli ? ['SEM DADOS', 'nt'] : emDiaPct >= 80 ? ['SAUDÁVEL', 'up'] : emDiaPct >= 65 ? ['ATENÇÃO', 'warn'] : ['CRÍTICA', 'dn'];
  const ano = per.fim.slice(0, 4);
  const anoMeses = MESES.map((_, i) => `${ano}-${pad(i + 1)}`);
  const anoStats = anoMeses.map(monthStats);
  return {
    per, ps, previsto, recebido, vencido, aReceber, novosVencidos, boletos: ps.length,
    clientesVencidos: new Set(vencidas.map(p => p.cliente_id)).size,
    ativos, carteira, varCarteira, meses, stats12,
    spark: {
      carteira: meses.map(carteiraMes),
      previsto: stats12.map(s => s.previsto),
      recebido: meses.map((m, i) => [m, stats12[i].recebido]).filter(([m]) => m < thisMonth()).map(x => x[1]), // só meses fechados
      vencido: stats12.map(s => s.vencido),
    },
    faixas, totalCli, emDiaPct, saude, ano, anoMeses, anoStats,
  };
}

function sparkSVG(arr, cor, id) {
  if (arr.length < 2) arr = [arr[0] || 0, arr[0] || 0];
  const n = arr.length, mn = Math.min(...arr), mx = Math.max(...arr);
  const pts = arr.map((v, i) => [(i / (n - 1)) * 200, 34 - ((v - mn) / (mx - mn || 1)) * 28]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return `<svg class="vc-sp" viewBox="0 0 200 38" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity=".35"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></linearGradient></defs><path d="${d} L200 38 L0 38Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${cor}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
}

function renderDashboard() {
  const body = $('#vcBody');
  const per = periodo();
  $('#vcCode').textContent = `IS/FIN-${per.ym.slice(5, 7)}${per.ym.slice(2, 4)}`;
  $$('.vc-per [data-per]').forEach(b => b.classList.toggle('on', b.dataset.per === S.periodo.tipo));
  $('#perCustom').textContent = S.periodo.tipo === 'custom' ? per.curto.toUpperCase() : 'PERSONALIZADO';

  if (S.loadError) {
    body.innerHTML = `<section class="is-card vc-state"><span class="is-mono">ERRO DE CARGA</span><h2>Não foi possível carregar os dados</h2><p>${esc(S.loadError)}</p><button class="vc-btn primary" id="vcRetry">${ico('sincronizar')}<span>Tentar de novo</span></button></section>`;
    $('#vcRetry').onclick = async () => { S.loadError = null; S.loaded = false; renderDashboard(); await refresh(); };
    return;
  }
  if (!S.loaded) {
    const sk = '<div class="vc-sk" style="width:55%"></div><div class="vc-sk big"></div><div class="vc-sk" style="height:38px"></div><div class="vc-sk" style="width:40%"></div>';
    body.innerHTML = `<section class="vc-kpis">${[1, 2, 3, 4].map(i => `<article class="is-card vc-k" aria-busy="true"><span class="is-mono">KPI/0${i}</span>${sk}</article>`).join('')}</section>
      <div class="vc-row"><section class="is-card" aria-busy="true"><div class="vc-sk" style="height:200px"></div></section><section class="is-card" aria-busy="true"><div class="vc-sk" style="height:200px"></div></section></div>
      <section class="is-card" aria-busy="true"><div class="vc-sk" style="height:320px"></div></section>`;
    return;
  }

  const d = calcCarteira();
  const vazio = d.boletos === 0;
  const val = v => (vazio ? '—' : brl0(v));
  const varChip = d.varCarteira == null ? ['nt', 'SEM BASE'] : Math.abs(d.varCarteira) < 0.05 ? ['nt', '= 0,0%'] : d.varCarteira > 0 ? ['up', `▲ ${pctBR(d.varCarteira)}`] : ['dn', `▼ ${pctBR(Math.abs(d.varCarteira))}`];
  const kpis = [
    { code: 'KPI/01', l: 'Carteira mensal ativa', v: brl0(d.carteira), cor: '#6F9FFF', s: d.spark.carteira, chip: varChip, f: `${d.ativos.length} contratos ativos`, tip: 'Variação em relação ao mês anterior' },
    { code: 'KPI/02', l: 'Previsão de recebimento', v: val(d.previsto), cor: '#A28BFF', s: d.spark.previsto, chip: ['nt', `${d.boletos} BOLETO${d.boletos === 1 ? '' : 'S'}`], f: vazio ? 'Sem cobranças neste período' : `vencimentos em ${per.label}`, go: 'previsto' },
    { code: 'KPI/03', l: 'Total recebido', v: val(d.recebido), cor: '#4ADEDE', s: d.spark.recebido, chip: ['up', vazio ? '—' : pctBR(d.previsto ? (d.recebido / d.previsto) * 100 : 0)], f: vazio ? 'Sem cobranças neste período' : 'da previsão do período', go: 'pago' },
    { code: 'KPI/04', l: 'Vencido', v: val(d.vencido), cor: '#FF6B7A', s: d.spark.vencido, chip: ['dn', `${d.clientesVencidos} CLIENTE${d.clientesVencidos === 1 ? '' : 'S'}`], f: vazio ? 'Sem cobranças neste período' : d.novosVencidos ? `+${brl0(d.novosVencidos)} desde ontem` : 'nenhum novo vencido desde ontem', go: 'vencido' },
  ];

  // Saúde
  const C = 2 * Math.PI * 15.9; let off = 0;
  const donut = `<circle cx="21" cy="21" r="15.9" fill="none" stroke="#0A1229" stroke-width="4.5"/><circle cx="21" cy="21" r="19.6" fill="none" stroke="#24305A" stroke-width=".3" stroke-dasharray=".6 1.4"/>` +
    (d.totalCli ? d.faixas.filter(f => f.n).map(f => { const len = (f.n / d.totalCli) * C; const s = `<circle cx="21" cy="21" r="15.9" fill="none" stroke="${f.c}" stroke-width="4.5" stroke-dasharray="${Math.max(len - 0.7, 0)} ${C}" stroke-dashoffset="${-off}"/>`; off += len; return s; }).join('') : '');
  const legenda = d.faixas.map(f => `<div><i style="background:${f.c};box-shadow:0 0 8px ${f.c}"></i><span>${f.l}</span><span class="n">${f.n}</span><span class="p">${d.totalCli ? Math.round((f.n / d.totalCli) * 100) : 0}%</span></div>`).join('') +
    `<div class="tot-line"><i></i><span>Total de clientes</span><span class="n">${d.totalCli}</span><span class="p"></span></div>`;

  // Recebimento
  const pr = d.previsto || 1;
  const partes = [
    { l: 'RECEBIDO', v: d.recebido, c: 'linear-gradient(90deg,#3E74E8,#6F9FFF)', dot: '#6F9FFF' },
    { l: 'A RECEBER', v: d.aReceber, c: '#2B3A66', dot: '#4A5C94' },
    { l: 'VENCIDO', v: d.vencido, c: '#FF6B7A', dot: '#FF6B7A' },
  ];
  const recPct = d.previsto ? (d.recebido / d.previsto) * 100 : 0;

  // Totais do ano
  const soma = k => d.anoStats.reduce((s, x) => s + x[k], 0);
  const tP = soma('previsto'), tR = soma('recebido'), tV = soma('vencido');

  body.innerHTML = `
  <section class="vc-kpis">${kpis.map((k, i) => `
    <article class="is-card vc-k" ${k.go ? `data-go="${k.go}" tabindex="0" role="button" aria-label="${k.l}: ver cobranças"` : ''} ${k.tip ? `title="${k.tip}"` : ''}>
      <div class="h"><span class="is-mono">${k.code}</span><span class="is-chip is-chip--${k.chip[0]}">${k.chip[1]}</span></div>
      <span class="t">${k.l}</span><div class="v">${k.v}</div>${sparkSVG(k.s, k.cor, 'spk' + i)}<div class="f">${esc(k.f)}</div>
    </article>`).join('')}
  </section>
  <div class="vc-row">
    <section class="is-card" aria-labelledby="h-saude">
      <div class="ch"><div><span class="is-mono">MOD/02 · SAÚDE</span><h2 id="h-saude">Saúde da carteira</h2><p>Clientes ativos por situação de pagamento, hoje</p></div><span class="is-chip is-chip--${d.saude[1]}">${d.saude[0]}</span></div>
      <div class="vc-health">
        <div class="vc-donut"><svg viewBox="0 0 42 42" role="img" aria-label="${d.faixas.map(f => `${f.l}: ${f.n}`).join(', ')}">${donut}</svg><div class="c"><b>${d.totalCli ? Math.round(d.emDiaPct) + '%' : '—'}</b><span class="is-mono">EM DIA</span></div></div>
        <div class="vc-leg">${legenda}</div>
      </div>
    </section>
    <section class="is-card" aria-labelledby="h-rec">
      <div class="ch"><div><span class="is-mono">MOD/03 · RECEBIMENTO</span><h2 id="h-rec">Recebimento do período</h2><p>Quanto da previsão de ${esc(per.label)} já entrou</p></div><span class="is-chip is-chip--nt">META ${META_RECEBIMENTO}%</span></div>
      ${vazio ? '<div class="vc-empty"><b>—</b><span>Sem cobranças neste período</span></div>' : `
      <div class="vc-rec"><b>${pctBR(recPct)}</b><span>${brl0(d.recebido)} de ${brl0(d.previsto)}</span></div>
      <div class="vc-bar" role="img" aria-label="Recebido ${pctBR((d.recebido / pr) * 100)}, a receber ${pctBR((d.aReceber / pr) * 100)}, vencido ${pctBR((d.vencido / pr) * 100)} da previsão">${partes.map(p => `<i style="width:0;background:${p.c}" data-w="${(p.v / pr) * 100}"></i>`).join('')}<span class="meta" style="left:${META_RECEBIMENTO}%"></span></div>
      <div class="vc-ticks is-mono"><span style="left:0;transform:none">0%</span><span class="g" style="left:${META_RECEBIMENTO}%">▲ META</span><span style="right:0;left:auto;transform:none">100%</span></div>
      <div class="vc-parts">${partes.map(p => `<div><small class="is-mono"><i style="background:${p.dot}"></i>${p.l}</small><strong>${brl0(p.v)}</strong><em>${pctBR((p.v / pr) * 100)} da previsão</em></div>`).join('')}</div>`}
    </section>
  </div>
  <section class="is-card" aria-labelledby="h-evo">
    <div class="ch">
      <div><span class="is-mono">MOD/04 · CONSOLIDADO ${d.ano}</span><h2 id="h-evo">Evolução financeira</h2><p>Previsto, recebido e vencido mês a mês</p></div>
      <div class="vc-lg is-mono"><span><i style="background:#2B3A66"></i>PREVISTO</span><span><i style="background:#6F9FFF"></i>RECEBIDO</span><span><i style="background:#FF6B7A"></i>VENCIDO</span></div>
    </div>
    <div class="vc-tot">${[['PREVISTO/ANO', brl0(tP)], ['RECEBIDO/ANO', brl0(tR)], ['VENCIDO/ANO', brl0(tV)], ['TAXA DE RECEB.', tP ? pctBR((tR / tP) * 100) : '—']].map(t => `<div><span class="is-mono">${t[0]}</span><strong>${t[1]}</strong></div>`).join('')}</div>
    <div class="vc-fig"><svg id="vcChart" role="img" aria-label="Previsto, recebido e vencido por mês em ${d.ano}"></svg><div class="vc-tip" id="vcTip"></div></div>
    ${d.ano === thisMonth().slice(0, 4) ? `<p class="vc-note is-mono">${MESES[new Date().getMonth()]} = PARCIAL ATÉ HOJE</p>` : ''}
  </section>`;

  requestAnimationFrame(() => requestAnimationFrame(() => $$('.vc-bar i', body).forEach(i => (i.style.width = i.dataset.w + '%'))));
  S.vcChartData = d;
  drawChart();
}

function drawChart() {
  const svg = $('#vcChart'), d = S.vcChartData; if (!svg || !d) return;
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const P = d.anoStats.map(s => s.previsto), R = d.anoStats.map(s => s.recebido), V = d.anoStats.map(s => s.vencido);
  const narrow = W < 520, l = narrow ? 8 : 58, r = 8, t = 10, b = 28, iw = W - l - r, ih = H - t - b;
  const maxV = Math.max(1, ...P, ...R, ...V);
  const mag = Math.pow(10, Math.floor(Math.log10(maxV)));
  const stepY = [1, 2, 2.5, 5, 10].map(x => x * mag / 2).find(s => maxV / s <= 5) || mag;
  const max = Math.ceil(maxV / stepY) * stepY;
  const y = v => t + ih - (v / max) * ih, step = iw / 12, bw = Math.min(step * 0.3, 16);
  const curMes = d.ano === thisMonth().slice(0, 4) ? new Date().getMonth() : -1;
  const fmtK = v => v >= 1e6 ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'M' : v >= 1e3 ? (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'K' : String(v);
  let g = '<defs><linearGradient id="rb" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8DB3FF"/><stop offset="1" stop-color="#3E74E8" stop-opacity=".55"/></linearGradient><linearGradient id="va" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#FF6B7A" stop-opacity=".25"/><stop offset="1" stop-color="#FF6B7A" stop-opacity="0"/></linearGradient><filter id="gl"><feGaussianBlur stdDeviation="3"/></filter></defs>';
  for (let v = 0; v <= max + 1e-6; v += stepY) {
    g += `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" stroke="#1E2A4D"${v ? ' stroke-dasharray="2 4"' : ''}/>`;
    if (!narrow) g += `<text x="${l - 10}" y="${y(v) + 4}" fill="#8FA6D6" font-size="10.5" font-family="JetBrains Mono,monospace" text-anchor="end">${v ? fmtK(v) : '0'}</text>`;
  }
  MESES_CURTO.forEach((m, i) => {
    const cx = l + step * i + step / 2, part = i === curMes;
    if (P[i]) g += `<rect x="${cx - bw - 1}" y="${y(P[i])}" width="${bw}" height="${ih + t - y(P[i])}" rx="2" fill="#2B3A66"/>`;
    if (R[i]) g += `<rect x="${cx + 1}" y="${y(R[i])}" width="${bw}" height="${ih + t - y(R[i])}" rx="2" fill="url(#rb)"${part ? ' opacity=".5" stroke="#6F9FFF" stroke-dasharray="3 3"' : ''}/>`;
    g += `<text x="${cx}" y="${H - 8}" fill="${part ? '#6F9FFF' : '#8FA6D6'}" font-size="10.5" font-family="JetBrains Mono,monospace" text-anchor="middle">${narrow ? m[0] : m.toUpperCase()}</text>`;
  });
  const pts = V.map((v, i) => [l + step * i + step / 2, y(v)]), pl = pts.map(p => p.join(',')).join(' ');
  g += `<polygon points="${pts[0][0]},${t + ih} ${pl} ${pts[11][0]},${t + ih}" fill="url(#va)"/>`;
  g += `<polyline points="${pl}" fill="none" stroke="#FF6B7A" stroke-width="3" opacity=".5" filter="url(#gl)"/><polyline points="${pl}" fill="none" stroke="#FF6B7A" stroke-width="1.8" stroke-linejoin="round"/>`;
  g += pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#0A1022" stroke="#FF6B7A" stroke-width="1.6"/>`).join('');
  g += `<line id="vcCur" x1="0" x2="0" y1="${t}" y2="${t + ih}" stroke="#6F9FFF" stroke-dasharray="2 3" opacity="0"/>`;
  MESES_CURTO.forEach((m, i) => { g += `<rect x="${l + step * i}" y="${t}" width="${step}" height="${ih}" fill="transparent" data-i="${i}"/>`; });
  svg.innerHTML = g;
}
new ResizeObserver(() => drawChart()).observe($('#vcBody'));
$('#vcBody').addEventListener('mousemove', e => {
  const svg = $('#vcChart'), tip = $('#vcTip'); if (!svg || !svg.contains(e.target)) return;
  const i = e.target.dataset?.i, cur = $('#vcCur');
  if (i === undefined) { tip.style.opacity = 0; return; }
  const d = S.vcChartData, n = +i, s = d.anoStats[n], bb = e.target.getBBox();
  cur.setAttribute('x1', bb.x + bb.width / 2); cur.setAttribute('x2', bb.x + bb.width / 2); cur.setAttribute('opacity', 1);
  const parcial = d.ano === thisMonth().slice(0, 4) && n === new Date().getMonth();
  tip.innerHTML = `<b>${MESES[n]}/${d.ano}${parcial ? ' · PARCIAL' : ''}</b><br>Previsto ${brl(s.previsto)}<br>Recebido ${brl(s.recebido)} · ${pctBR(s.previsto ? (s.recebido / s.previsto) * 100 : 0)}<br>Vencido ${brl(s.vencido)}`;
  const box = svg.getBoundingClientRect(); let x = e.clientX - box.left + 16; if (x > box.width - 230) x -= 250;
  tip.style.left = x + 'px'; tip.style.top = Math.max(0, e.clientY - box.top - 50) + 'px'; tip.style.opacity = 1;
});
$('#vcBody').addEventListener('mouseleave', () => { const tip = $('#vcTip'), c = $('#vcCur'); if (tip) tip.style.opacity = 0; if (c) c.setAttribute('opacity', 0); }, true);
// Clique nos KPIs: abre Cobranças já filtrado
$('#vcBody').addEventListener('click', e => kpiGo(e.target.closest('[data-go]')));
$('#vcBody').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-go]')) { e.preventDefault(); kpiGo(e.target); } });
function kpiGo(el) {
  if (!el) return;
  const per = periodo(), mesInteiro = per.ini.endsWith('-01') && per.fim === monthEnd(per.ym);
  $('#cobCliente').value = ''; $('#cobSearch').value = '';
  $('#cobStatus').value = el.dataset.go === 'previsto' ? '' : el.dataset.go;
  $('#cobMonth').value = mesInteiro ? per.ym : '';
  S.calMonth = per.ym;
  renderCobrancas(); go('Cobranças'); $('[data-view="lista"]').click();
  if (!mesInteiro) toast('Período personalizado: a lista mostra todos os meses. Use o filtro de mês se precisar.');
}

/* ---------- seletor de período + calendário ---------- */
$$('.vc-per [data-per]').forEach(b => b.addEventListener('click', e => {
  e.stopPropagation();
  if (b.dataset.per === 'custom') return abrirCalendario();
  fecharCalendario(); S.periodo = { tipo: b.dataset.per }; renderDashboard();
}));
const cal = $('#vcCal');
let calSel = null; // { ini, fim, mes }
function abrirCalendario() {
  const p = periodo();
  calSel = { ini: S.periodo.tipo === 'custom' ? p.ini : null, fim: S.periodo.tipo === 'custom' ? p.fim : null, mes: p.ym };
  cal.hidden = false; $('#perCustom').setAttribute('aria-expanded', 'true'); renderCalendario();
}
function fecharCalendario() { cal.hidden = true; $('#perCustom').setAttribute('aria-expanded', 'false'); }
function renderCalendario() {
  const meses = [calSel.mes, shiftMonth(calSel.mes, 1)];
  const mesHTML = ym => {
    const [y, m] = ym.split('-').map(Number); const first = new Date(y, m - 1, 1).getDay(), dias = new Date(y, m, 0).getDate();
    let h = `<div class="cal-m"><div class="cal-t">${monthLabel(ym).replace(/^./, x => x.toUpperCase())}</div><div class="cal-g">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<span class="cal-dow">${x}</span>`).join('')}`;
    for (let i = 0; i < first; i++) h += '<span></span>';
    for (let dd = 1; dd <= dias; dd++) {
      const iso = `${ym}-${pad(dd)}`, a = calSel.ini, b = calSel.fim || calSel.ini;
      const cls = [iso === today() ? 'hoje' : '', a && iso >= a && b && iso <= b ? 'in' : '', iso === a ? 'ini' : '', iso === (calSel.fim || '') ? 'fim' : ''].join(' ');
      h += `<button type="button" class="cal-d ${cls}" data-d="${iso}" aria-label="${fmtDate(iso)}" aria-pressed="${iso === a || iso === calSel.fim}">${dd}</button>`;
    }
    return h + '</div></div>';
  };
  const resumo = calSel.ini ? `${fmtDate(calSel.ini)} → ${calSel.fim ? fmtDate(calSel.fim) : 'escolha o fim'}` : 'Escolha a data inicial';
  cal.innerHTML = `<div class="cal-head"><button type="button" class="vc-icon" data-nav="-1" aria-label="Mês anterior">${ico('voltar')}</button><span class="is-mono">PERÍODO PERSONALIZADO</span><button type="button" class="vc-icon" data-nav="1" aria-label="Próximo mês" style="transform:scaleX(-1)">${ico('voltar')}</button></div>
    <div class="cal-ms">${meses.map(mesHTML).join('')}</div>
    <div class="cal-foot"><span class="is-mono" id="calResumo">${resumo}</span><div class="btnrow"><button type="button" data-cal="cancel">Cancelar</button><button type="button" class="primary" data-cal="ok" ${calSel.ini && calSel.fim ? '' : 'disabled'}>Aplicar</button></div></div>`;
}
cal.addEventListener('click', e => {
  e.stopPropagation();
  const nav = e.target.closest('[data-nav]'); if (nav) { calSel.mes = shiftMonth(calSel.mes, +nav.dataset.nav); return renderCalendario(); }
  const dia = e.target.closest('[data-d]');
  if (dia) {
    const v = dia.dataset.d;
    if (!calSel.ini || calSel.fim) { calSel.ini = v; calSel.fim = null; }
    else if (v < calSel.ini) { calSel.fim = calSel.ini; calSel.ini = v; }
    else calSel.fim = v;
    return renderCalendario();
  }
  const act = e.target.closest('[data-cal]')?.dataset.cal;
  if (act === 'cancel') fecharCalendario();
  if (act === 'ok' && calSel.ini && calSel.fim) { S.periodo = { tipo: 'custom', ini: calSel.ini, fim: calSel.fim }; fecharCalendario(); renderDashboard(); }
});
document.addEventListener('click', e => { if (!cal.hidden && !e.target.closest('#vcCal') && !e.target.closest('#perCustom')) fecharCalendario(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !cal.hidden) { fecharCalendario(); $('#perCustom').focus(); } });

const exportDashXlsx = () => {
  const d = calcCarteira();
  const rows = MESES.map((l, i) => { const s = d.anoStats[i]; return [`${l}/${d.ano}`, s.previsto, s.recebido, s.vencido]; });
  downloadXlsx(`visao-da-carteira-${d.ano}.xlsx`, ['Mês', 'Previsto (R$)', 'Recebido (R$)', 'Vencido (R$)'], rows).catch(fail);
};

/* ====================== CLIENTES (lista + ficha em modal) ====================== */
// Janela de renovação: contratos vigentes a até N dias da data de renovação ficam com status "Renovação"
const JANELA_RENOVACAO_DIAS = 60;
const vencidasDe = id => S.parcelas.filter(p => p.cliente_id === id && effStatus(p) === 'vencido');
const STATUS_CONTRATO = {
  ativo: { l: 'Ativo', c: '#4ADEDE', ord: 0 },
  renovacao: { l: 'Renovação', c: '#6F9FFF', ord: 1 },
  cancelado: { l: 'Cancelado', c: '#8FA6D6', ord: 2 },
  churn_financeiro: { l: 'Churn financeiro', c: '#FF6B7A', ord: 3 },
};
const TAGS_ESP = {
  ouvidoria: { l: 'Ouvidoria', c: '#A28BFF' },
  incubadora: { l: 'Incubadora', c: '#3DDC97' },
  juridico: { l: 'Jurídico', c: '#F5C451' },
};
const encerrado = c => c.status === 'cancelado' || c.status === 'churn_financeiro';
const dataRenovacao = c => (encerrado(c) || !c.inicio_contrato ? null : addMonths(c.inicio_contrato, c.prazo_meses || 12));
function statusContrato(c) {
  if (c.status === 'cancelado') return 'cancelado';
  if (c.status === 'churn_financeiro') return 'churn_financeiro';
  const r = dataRenovacao(c);
  return r && diasEntre(today(), r) <= JANELA_RENOVACAO_DIAS ? 'renovacao' : 'ativo';
}
const selo = (txt, cor, extra = '') => `<span class="cl-selo" style="color:${cor};border-color:${alfa(cor, .33)};background:${alfa(cor, .08)}"${extra}>${esc(txt)}</span>`;
const fmtCnpj = v => { const d = String(v || '').replace(/\D/g, ''); return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : (v || '—'); };
const fmtContrato = v => { const s = String(v || '').trim(); return /^\d+$/.test(s) ? s.padStart(8, '0') : (s || '—'); };
const fmtPlano = v => (!v ? '—' : /ideal sales/i.test(v) ? v : `${v} - Ideal Sales`);
const fmtPct = v => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
const codigoCli = c => 'CLI-' + String(c.codigo ?? 0).padStart(4, '0');
const liquida = c => num(c.valor_parcela) * (1 - num(c.retencao_percentual) / 100);
function tagsCliente(c) {
  const n = vencidasDe(c.id).length;
  const ad = n ? selo(`Inadimplente · ${n} parcela${n > 1 ? 's' : ''}`, '#FF6B7A') : selo('Adimplente', '#4ADEDE');
  return ad + (c.tags_especiais || []).filter(t => TAGS_ESP[t]).map(t => selo(TAGS_ESP[t].l, TAGS_ESP[t].c)).join('');
}

// ---------- lista ----------
S.cl = { sort: 'cliente', dir: 1 };
const COLS = [
  { k: 'cliente', l: 'Cliente' }, { k: 'contrato', l: 'Contrato' }, { k: 'plano', l: 'Plano / mensalidade' },
  { k: 'status', l: 'Status' }, { k: 'tags', l: 'Tags' }, { k: 'renovacao', l: 'Renovação' },
];
const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });
function compara(a, b, k) {
  switch (k) {
    case 'contrato': return (parseInt(String(a.contrato || '').replace(/\D/g, '')) || 0) - (parseInt(String(b.contrato || '').replace(/\D/g, '')) || 0);
    case 'plano': return num(a.valor_parcela) - num(b.valor_parcela);
    case 'status': return STATUS_CONTRATO[statusContrato(a)].ord - STATUS_CONTRATO[statusContrato(b)].ord || collator.compare(a.nome, b.nome);
    case 'tags': return vencidasDe(a.id).length - vencidasDe(b.id).length || (a.tags_especiais || []).length - (b.tags_especiais || []).length;
    default: return collator.compare(a.nome, b.nome);
  }
}
['#cliSearch', '#cliStatus', '#cliTag'].forEach(s => $(s).addEventListener('input', () => renderClientes()));
const mqCli = matchMedia('(max-width: 760px)');
const ajustaPlaceholder = () => { $('#cliSearch').placeholder = mqCli.matches ? 'Nome, CNPJ ou contrato' : 'Buscar por nome, CNPJ ou contrato'; };
mqCli.addEventListener('change', ajustaPlaceholder); ajustaPlaceholder();
function renderClientes() {
  const q = norm($('#cliSearch').value), qd = q.replace(/\D/g, ''), st = $('#cliStatus').value, tg = $('#cliTag').value;
  $('#clCode').textContent = 'IS/CLI-' + String(S.clientes.length).padStart(4, '0');
  const lista = S.clientes.filter(c => {
    if (st && statusContrato(c) !== st) return false;
    if (tg) {
      const inad = vencidasDe(c.id).length > 0;
      if (tg === 'adimplente' ? inad : tg === 'inadimplente' ? !inad : !(c.tags_especiais || []).includes(tg)) return false;
    }
    if (!q) return true;
    return [c.nome, c.razao_social, c.cnpj, c.contrato].some(v => norm(v).includes(q)) || (qd.length >= 3 && [c.cnpj, c.contrato].some(v => String(v || '').replace(/\D/g, '').includes(qd)));
  });
  const { sort, dir } = S.cl;
  lista.sort((a, b) => {
    if (sort === 'renovacao') { // sem data sempre no fim
      const ra = dataRenovacao(a), rb = dataRenovacao(b);
      if (!ra || !rb) return ra ? -1 : rb ? 1 : collator.compare(a.nome, b.nome);
      return (ra < rb ? -1 : ra > rb ? 1 : 0) * dir;
    }
    return compara(a, b, sort) * dir;
  });
  $('#clCount').textContent = `${lista.length} DE ${S.clientes.length} CLIENTES`;
  const seta = k => `<span class="cl-arr" aria-hidden="true"><i class="${sort === k && dir === 1 ? 'on' : ''}">▲</i><i class="${sort === k && dir === -1 ? 'on' : ''}">▼</i></span>`;
  $('#clHead').innerHTML = COLS.map(c => `<th ${sort === c.k ? `aria-sort="${dir === 1 ? 'ascending' : 'descending'}" class="on"` : ''}><button type="button" data-sort="${c.k}">${c.l.toUpperCase()}${seta(c.k)}</button></th>`).join('') + '<th><span class="sr-only">Abrir</span></th>';
  $('#clSortBar').innerHTML = '<span class="is-mono">ORDENAR:</span>' + COLS.map(c => `<button type="button" data-sort="${c.k}" class="${sort === c.k ? 'on' : ''}" ${sort === c.k ? `aria-pressed="true"` : ''}>${c.l.split(' /')[0].toUpperCase()}${sort === c.k ? (dir === 1 ? ' ▲' : ' ▼') : ''}</button>`).join('');
  $('#cliBody').innerHTML = lista.length ? lista.map(c => {
    const sc = STATUS_CONTRATO[statusContrato(c)], ren = dataRenovacao(c);
    return `<tr data-id="${c.id}" tabindex="0" aria-label="Abrir ficha de ${esc(c.nome)}">
      <td class="c-cli"><b>${esc(c.nome)}</b><span class="cl-sub">${esc(fmtCnpj(c.cnpj))}</span></td>
      <td class="c-ct">${esc(fmtContrato(c.contrato))}</td>
      <td class="c-pl"><span>${esc(fmtPlano(c.plano))}</span><span class="cl-sub">${brl(c.valor_parcela)}/mês</span></td>
      <td class="c-st">${selo(sc.l, sc.c)}</td>
      <td class="c-tg"><div class="cl-tags">${tagsCliente(c)}</div></td>
      <td class="c-rn ${statusContrato(c) === 'renovacao' ? 'azul' : ''}">${ren ? fmtDate(ren) : '—'}</td>
      <td class="c-go" aria-hidden="true">›</td></tr>`;
  }).join('') : `<tr><td colspan="7" class="empty">Nenhum cliente com esses filtros.</td></tr>`;
  if (S.clAberto) renderFicha(); // mantém o modal em dia após salvar algo
}
function ordenar(k) { S.cl.dir = S.cl.sort === k ? -S.cl.dir : 1; S.cl.sort = k; renderClientes(); }
$('#clHead').addEventListener('click', e => { const b = e.target.closest('[data-sort]'); if (b) { ordenar(b.dataset.sort); $(`#clHead [data-sort="${b.dataset.sort}"]`).focus(); } });
$('#clSortBar').addEventListener('click', e => { const b = e.target.closest('[data-sort]'); if (b) ordenar(b.dataset.sort); });
$('#cliBody').addEventListener('click', e => { const tr = e.target.closest('tr[data-id]'); if (tr) abrirFicha(tr.dataset.id, tr); });
$('#cliBody').addEventListener('keydown', e => { const tr = e.target.closest('tr[data-id]'); if (tr && e.target === tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrirFicha(tr.dataset.id, tr); } });

// ---------- ficha do cliente (modal com abas) ----------
const dlg = $('#clDlg');
let fichaOrigem = null;
function abrirFicha(id, origem) {
  S.clAberto = id; S.clAba = 'cadastro'; S.clNovoContato = false; S.clContatosNovos = S.clContatosNovos || new Set();
  fichaOrigem = origem || document.activeElement;
  renderFicha();
  if (!dlg.open) dlg.showModal();
  document.body.classList.add('dlg-aberto');
  $('.cl-tab[aria-selected="true"]', dlg)?.focus();
}
function fecharFicha() { if (dlg.open) dlg.close(); }
dlg.addEventListener('close', () => {
  S.clAberto = null; document.body.classList.remove('dlg-aberto');
  const alvo = fichaOrigem && document.contains(fichaOrigem) ? fichaOrigem : $(`#cliBody tr[data-id]`);
  alvo?.focus(); fichaOrigem = null;
});
dlg.addEventListener('click', e => { if (e.target === dlg) fecharFicha(); }); // clique fora do card
// Esc com uma janela aberta dentro da ficha fecha só a janela (o modal() trata o Esc dela)
dlg.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.modal-bg', dlg)) e.preventDefault(); }, true);
dlg.addEventListener('cancel', e => { if ($('.modal-bg', dlg)) e.preventDefault(); });

const competencia = d => { const [y, m] = d.split('-'); return `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+m - 1]}/${y.slice(2)}`; };
function faturasDe(c) {
  const ct = fmtContrato(c.contrato).replace(/\D/g, '') || codigoCli(c).replace(/\D/g, '');
  const parcelas = S.parcelas.filter(p => p.cliente_id === c.id).map(p => ({ id: p.id, tipo: 'parcela', codigo: `${ct}-${pad(p.numero)}`, venc: p.vencimento, valor: num(p.valor), pago: p.status === 'pago' ? (p.pago_em || p.vencimento) : null, sit: effStatus(p) === 'pago' ? 'pago' : effStatus(p) === 'vencido' ? 'atrasado' : 'aberto' }));
  const acordos = S.acordos.filter(a => a.cliente_id === c.id && a.status !== 'rejeitado').flatMap(a => a.acordo_parcelas.map(p => ({ id: p.id, tipo: 'acordo', codigo: `AC-${ct.slice(-4)}-${pad(p.numero)}`, venc: p.vencimento, valor: num(p.valor), pago: p.status === 'pago' ? (p.pago_em || p.vencimento) : null, sit: p.status === 'pago' ? 'pago' : 'acordo', atrasada: p.status !== 'pago' && p.vencimento < today() })));
  return parcelas.concat(acordos).sort((a, b) => b.venc.localeCompare(a.venc));
}
const SIT = { pago: ['Pago', '#4ADEDE'], aberto: ['Em aberto', '#8FA6D6'], atrasado: ['Atrasado', '#FF6B7A'], acordo: ['Parcela de acordo', '#6F9FFF'] };

function renderFicha() {
  const c = S.clientes.find(x => x.id === S.clAberto);
  if (!c) { fecharFicha(); return; }
  const sc = STATUS_CONTRATO[statusContrato(c)];
  const venc = vencidasDe(c.id), emAberto = venc.reduce((s, p) => s + num(p.valor), 0);
  const contatos = S.contatos.filter(k => k.cliente_id === c.id).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const abas = [
    { k: 'cadastro', l: 'Informações cadastrais', curto: 'Cadastro', ic: 'cliente-empresa', n: null },
    { k: 'contatos', l: 'Contatos do cliente', curto: 'Contatos', ic: 'telefone', n: contatos.length },
    { k: 'pagamentos', l: 'Pagamentos', curto: 'Pagamentos', ic: 'financeiro', n: venc.length || null },
  ];
  const aba = S.clAba;
  const extras = $$(':scope > .modal-bg, :scope > .toasts', dlg);
  dlg.innerHTML = `<div class="cl-card">
    <header class="cl-dh">
      <div class="cl-dh-txt">
        <span class="is-mono">${codigoCli(c)} · ${esc(fmtCnpj(c.cnpj))}</span>
        <h2 id="clDlgTitle">${esc(c.nome)}</h2>
        <div class="cl-tags">${selo(sc.l, sc.c)}${tagsCliente(c)}${emAberto ? selo(`${brl0(emAberto)} EM ABERTO`, '#FF6B7A', ' style="font-weight:600"') : ''}</div>
      </div>
      <button type="button" class="vc-icon cl-x" data-fechar aria-label="Fechar">${ico('fechar')}</button>
    </header>
    <div class="cl-tabs" role="tablist" aria-label="Seções da ficha">${abas.map(a => `<button type="button" role="tab" class="cl-tab" id="tab-${a.k}" aria-controls="pane-${a.k}" aria-selected="${aba === a.k}" tabindex="${aba === a.k ? 0 : -1}" data-aba="${a.k}"><span class="cl-tab-ic">${ico(a.ic)}</span><span class="cl-l-full">${a.l}</span><span class="cl-l-short">${a.curto}</span>${a.n ? `<span class="cl-cnt">${a.n}</span>` : ''}</button>`).join('')}</div>
    <div class="cl-body modal-body" role="tabpanel" id="pane-${aba}" aria-labelledby="tab-${aba}" tabindex="0">${aba === 'cadastro' ? fichaCadastro(c) : aba === 'contatos' ? fichaContatos(c, contatos) : fichaPagamentos(c)}</div>
  </div>`;
  dlg.append(...extras);
}

function campo(rot, val, extra = '') { return `<div class="cl-f ${extra}"><small>${rot}</small><b>${val}</b></div>`; }
function fichaCadastro(c) {
  const copiar = v => v ? `<span class="cl-id"><code>${esc(v)}</code><button type="button" class="cl-copy" data-copiar="${esc(v)}">Copiar</button></span>` : '—';
  return `
    <h3 class="cl-bloco is-mono">EMPRESA</h3>
    <div class="cl-grid g-emp">${campo('RAZÃO SOCIAL', esc(c.razao_social || '—'))}${campo('CNPJ', `<span class="mono">${esc(fmtCnpj(c.cnpj))}</span>`)}</div>
    <h3 class="cl-bloco is-mono">CONTRATO E VALORES</h3>
    <div class="cl-grid g-3">
      ${campo('CONTRATO', `<span class="mono">${esc(fmtContrato(c.contrato))}</span>`)}${campo('PLANO', esc(fmtPlano(c.plano)))}${campo('PAGAMENTO', esc(c.pagamento_meio || '—'))}
      ${campo('VENDA', fmtDate(c.data_venda))}${campo('PRIMEIRO VENCIMENTO', fmtDate(c.inicio_contrato))}${campo('SIMPLES NACIONAL', c.simples_nacional ? 'Sim' : 'Não')}
      ${campo('MENSALIDADE BRUTA', brl(c.valor_parcela))}${campo('MENSALIDADE LÍQUIDA', brl(liquida(c)))}${campo('RETENÇÃO', fmtPct(c.retencao_percentual))}
    </div>
    <h3 class="cl-bloco is-mono">INTEGRAÇÕES</h3>
    <div class="cl-grid g-2">${campo('CONTACT ID', copiar(c.crm_contact_id))}${campo('OPPORTUNITY ID', copiar(c.crm_opportunity_id))}</div>
    <div class="cl-acoes">
      <button type="button" class="vc-btn" data-acao="editar">${ico('editar')}<span>Editar cadastro</span></button>
      <button type="button" class="vc-btn" data-acao="parcelas">${ico('cobrancas')}<span>Ver parcelas</span></button>
      <button type="button" class="vc-btn" data-acao="gerar">${ico('adicionar')}<span>Gerar parcelas</span></button>
      <button type="button" class="vc-btn" data-acao="tentativa">${ico('telefone')}<span>Registrar tentativa</span></button>
      <button type="button" class="vc-btn cl-del" data-acao="excluir">${ico('excluir')}<span>Excluir cliente</span></button>
    </div>`;
}
function fichaContatos(c, contatos) {
  const tel = t => { const d = t.replace(/\D/g, ''); return `<span class="cl-tel"><span class="mono">${esc(t)}</span><a class="cl-ligar" href="tel:+55${d.replace(/^55/, '')}" aria-label="Ligar para ${esc(t)}">${ico('telefone')}Ligar</a></span>`; };
  const form = S.clNovoContato ? `
    <form class="cl-cform" id="clCForm" novalidate>
      <label class="field">NOME *<input name="nome" autocomplete="off"></label>
      <label class="field">CARGO<input name="cargo" autocomplete="off"></label>
      <label class="field">TELEFONE<input name="telefone" inputmode="tel" placeholder="(11) 90000-0000" autocomplete="off"></label>
      <label class="field">E-MAIL<input name="email" type="email" placeholder="nome@empresa.com.br" autocomplete="off"></label>
      <div class="cl-cerr" id="clCErr" role="alert"></div>
      <div class="cl-cbtn"><button type="button" class="vc-btn" data-cf="cancelar">Cancelar</button><button type="submit" class="vc-btn primary">Salvar contato</button></div>
    </form>` : '';
  return `
    <div class="cl-chead"><span class="is-mono">CONTATOS · ${contatos.length}</span>${S.clNovoContato ? '' : `<button type="button" class="vc-btn primary" data-cf="abrir">${ico('adicionar')}<span>Adicionar contato</span></button>`}</div>
    ${form}
    ${contatos.length ? `<div class="tc-tbl"><table class="cl-ctbl"><thead><tr><th>NOME</th><th>CARGO</th><th>TELEFONES · LIGAR</th><th>E-MAILS</th></tr></thead><tbody>${contatos.map(k => `<tr>
      <td class="k-n"><b>${esc(k.nome)}</b>${S.clContatosNovos.has(k.id) ? selo('Novo', '#4ADEDE') : ''}</td>
      <td class="k-c">${esc(k.cargo || '—')}</td>
      <td class="k-t">${k.telefones.length ? k.telefones.map(tel).join('') : '<span class="cl-mut">—</span>'}</td>
      <td class="k-e">${k.emails.length ? k.emails.map(m => `<a href="mailto:${esc(m)}">${esc(m)}</a>`).join('<br>') : '<span class="cl-mut">—</span>'}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="empty">Nenhum contato cadastrado.</p>'}`;
}
function fichaPagamentos(c) {
  const fat = faturasDe(c), ano = thisMonth().slice(0, 4), hj = today();
  const venc = fat.filter(f => f.sit === 'atrasado' || f.atrasada);
  const emAberto = venc.reduce((s, f) => s + f.valor, 0);
  const doAno = fat.filter(f => f.tipo === 'parcela' && f.venc.startsWith(ano));
  const pagosAno = doAno.filter(f => f.pago);
  const acordoPagoAno = fat.filter(f => f.tipo === 'acordo' && f.pago && f.pago.startsWith(ano));
  const pagas = fat.filter(f => f.pago);
  const atraso = pagas.length ? pagas.reduce((s, f) => s + Math.max(0, diasEntre(f.venc, f.pago)), 0) / pagas.length : null;
  const prox = fat.filter(f => !f.pago && f.venc >= hj).sort((a, b) => a.venc.localeCompare(b.venc))[0];
  const cards = [
    ['EM ABERTO', brl(emAberto), `${venc.length} fatura${venc.length === 1 ? '' : 's'} vencida${venc.length === 1 ? '' : 's'}`, emAberto ? 'bad' : ''],
    [`PAGO EM ${ano}`, brl(pagosAno.concat(acordoPagoAno).reduce((s, f) => s + f.valor, 0)), `${pagosAno.length} de ${doAno.length} faturas${acordoPagoAno.length ? ` + ${acordoPagoAno.length} de acordo` : ''}`, ''],
    ['ATRASO MÉDIO', atraso == null ? '—' : `${Math.round(atraso)} dia${Math.round(atraso) === 1 ? '' : 's'}`, 'nas faturas pagas', ''],
    ['PRÓXIMO VENCIMENTO', prox ? fmtDate(prox.venc).slice(0, 5) : '—', prox ? brl(prox.valor) : 'sem faturas futuras', ''],
  ];
  const acordo = S.acordos.find(a => a.cliente_id === c.id && a.status === 'ofertado');
  const cancel = S.cancelamentos.find(x => x.cliente_id === c.id && x.status === 'em_andamento');
  const maisAntiga = venc.slice().sort((a, b) => a.venc.localeCompare(b.venc))[0];
  const nota = emAberto
    ? `Total vencido: <b>${brl(emAberto)}</b>. ${acordo ? `Acordo ativo de ${brl(acordo.valor_total)} em ${acordo.acordo_parcelas.length} parcela(s).` : cancel ? 'Cliente em negociação de cancelamento.' : `Fatura mais antiga em aberto desde ${fmtDate(maisAntiga.venc)}.`}`
    : `Nenhuma fatura vencida. Forma de pagamento: <b>${esc(c.pagamento_meio || 'não informada')}</b>.`;
  return `
    <div class="cl-pcards">${cards.map(([t, v, s, cls]) => `<div class="cl-pc ${cls}"><small class="is-mono">${t}</small><b>${v}</b><span>${s}</span></div>`).join('')}</div>
    ${fat.length ? `<div class="tc-tbl"><table class="cl-ftbl"><thead><tr><th>FATURA</th><th>COMPETÊNCIA</th><th>VENCIMENTO</th><th style="text-align:right">VALOR</th><th>PAGO EM</th><th>SITUAÇÃO</th></tr></thead><tbody>${fat.map(f => {
      const [l, cor] = f.atrasada ? ['Acordo atrasado', '#FF6B7A'] : SIT[f.sit];
      return `<tr><td class="mono">${esc(f.codigo)}</td><td class="mono">${competencia(f.venc)}</td><td class="mono">${fmtDate(f.venc)}</td><td class="mono r">${brl(f.valor)}</td><td class="mono">${f.pago ? fmtDate(f.pago) : '—'}</td><td>${selo(l, cor)}</td></tr>`;
    }).join('')}</tbody></table></div>` : '<p class="empty">Nenhuma fatura cadastrada.</p>'}
    <p class="cl-nota">${nota}</p>`;
}

// eventos da ficha
dlg.addEventListener('click', async e => {
  if (e.target.closest('[data-fechar]')) return fecharFicha();
  const tab = e.target.closest('[data-aba]'); if (tab) { S.clAba = tab.dataset.aba; renderFicha(); $(`#tab-${S.clAba}`).focus(); return; }
  const cp = e.target.closest('[data-copiar]');
  if (cp) { const ok = await copiarTexto(cp.dataset.copiar).catch(() => false); cp.textContent = ok ? 'Copiado' : 'Selecione e copie'; cp.classList.toggle('ok', !!ok); setTimeout(() => { cp.textContent = 'Copiar'; cp.classList.remove('ok'); }, 1400); return; }
  const cf = e.target.closest('[data-cf]')?.dataset.cf;
  if (cf === 'abrir') { S.clNovoContato = true; renderFicha(); $('#clCForm input[name="nome"]').focus(); return; }
  if (cf === 'cancelar') { S.clNovoContato = false; renderFicha(); $('[data-cf="abrir"]', dlg)?.focus(); return; }
  const ac = e.target.closest('[data-acao]')?.dataset.acao; if (!ac) return;
  const c = S.clientes.find(x => x.id === S.clAberto);
  if (ac === 'editar') clienteForm(c);
  if (ac === 'gerar') gerarParcelasForm(c);
  if (ac === 'tentativa') tentativaForm(c.id);
  if (ac === 'parcelas') { fecharFicha(); $('#cobCliente').value = c.id; $('#cobMonth').value = ''; $('#cobStatus').value = ''; renderCobrancas(); go('Cobranças'); $('[data-view="lista"]').click(); }
  if (ac === 'excluir' && confirmDel(`Excluir o cliente "${c.nome}"? Parcelas, tentativas, acordos, cancelamentos e contatos dele também serão apagados.`)) { fecharFicha(); run(sb.from('clientes').delete().eq('id', c.id), 'Cliente excluído'); }
});
dlg.addEventListener('keydown', e => {
  const tab = e.target.closest('.cl-tab'); if (!tab || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
  e.preventDefault();
  const tabs = $$('.cl-tab', dlg), i = tabs.indexOf(tab), n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
  S.clAba = n.dataset.aba; renderFicha(); $(`#tab-${S.clAba}`).focus();
});
dlg.addEventListener('submit', async e => {
  if (e.target.id !== 'clCForm') return;
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target).entries());
  const nome = f.nome.trim(), cargo = f.cargo.trim(), tel = f.telefone.trim(), email = f.email.trim();
  const erros = [];
  if (!nome) erros.push('Informe o nome.');
  if (!tel && !email) erros.push('Informe um telefone ou e-mail.');
  if (tel && tel.replace(/\D/g, '').length < 10) erros.push('Telefone precisa de DDD + número.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.push('E-mail inválido.');
  if (erros.length) { $('#clCErr').innerHTML = erros.map(esc).join('<br>'); return; }
  const btn = $('button[type="submit"]', e.target); btn.disabled = true;
  const { data, error } = await sb.from('cliente_contatos').insert({ cliente_id: S.clAberto, nome, cargo: cargo || null, telefones: tel ? [tel] : [], emails: email ? [email] : [] }).select().single();
  if (error) { btn.disabled = false; $('#clCErr').textContent = 'Não foi possível salvar o contato: ' + error.message; return; }
  S.contatos.push(data); S.clContatosNovos.add(data.id); S.clNovoContato = false;
  renderFicha(); toast('Contato adicionado', 'ok'); $('[data-cf="abrir"]', dlg)?.focus();
});

const splitList = s => String(s || '').split(/[\n,;]+/).map(x => x.trim()).filter(Boolean);
const PAGAMENTOS = ['Stripe', 'Boleto bancário', 'Pix', 'Cartão de crédito'];
function clienteForm(c) {
  const isNew = !c; c ||= { status: 'ativo', pipeline: 'customer_success', prazo_meses: 12, telefones: [], emails: [], valor_parcela: '', tags_especiais: [], retencao_percentual: 0 };
  const v = k => esc(c[k] ?? '');
  const tags = c.tags_especiais || [];
  modal({
    title: isNew ? 'Novo cliente' : 'Editar cliente · ' + c.nome, wide: true,
    body: `<form class="formgrid">
      <label class="field">NOME FANTASIA *<input name="nome" required value="${v('nome')}"></label>
      <label class="field">RAZÃO SOCIAL<input name="razao_social" value="${v('razao_social')}"></label>
      <label class="field">CNPJ<input name="cnpj" value="${v('cnpj')}" placeholder="00.000.000/0000-00"></label>
      <label class="field">CONTRATO (8 DÍGITOS)<input name="contrato" value="${v('contrato')}" placeholder="02041662" inputmode="numeric"></label>
      <label class="field">PLANO<input name="plano" list="planos" value="${v('plano')}"><datalist id="planos"><option>Start</option><option>Pró</option><option>Advance</option></datalist></label>
      <label class="field">PAGAMENTO<select name="pagamento_meio"><option value="">—</option>${PAGAMENTOS.map(p => `<option ${c.pagamento_meio === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
      <label class="field">MENSALIDADE BRUTA (R$)<input name="valor_parcela" type="number" step="0.01" min="0" value="${v('valor_parcela')}"></label>
      <label class="field">RETENÇÃO (%)<input name="retencao_percentual" type="number" step="0.01" min="0" max="100" value="${v('retencao_percentual')}"></label>
      <label class="field">STATUS DO CONTRATO<select name="status">${[['ativo', 'Ativo'], ['cancelado', 'Cancelado'], ['churn_financeiro', 'Churn financeiro'], ['inadimplente', 'Inadimplente (legado)'], ['cadastro_incompleto', 'Cadastro incompleto']].map(([k, l]) => `<option value="${k}" ${c.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field">PIPELINE<select name="pipeline">${opts(L.pipeline, c.pipeline)}</select></label>
      <label class="field">DATA DA VENDA<input name="data_venda" type="date" value="${v('data_venda')}"></label>
      <label class="field">PRIMEIRO VENCIMENTO<input name="inicio_contrato" type="date" value="${v('inicio_contrato')}"></label>
      <label class="field">PRAZO (MESES)<input name="prazo_meses" type="number" min="1" max="120" value="${v('prazo_meses')}"></label>
      <label class="field">CONTACT ID (CRM)<input name="crm_contact_id" value="${v('crm_contact_id')}"></label>
      <label class="field">OPPORTUNITY ID (CRM)<input name="crm_opportunity_id" value="${v('crm_opportunity_id')}"></label>
      ${isNew ? `<label class="field">TELEFONE DO CONTATO PRINCIPAL<input name="telefone" inputmode="tel"></label><label class="field">E-MAIL DO CONTATO PRINCIPAL<input name="email" type="email"></label>` : ''}
      <fieldset class="field full cl-tagsel"><legend>TAGS ESPECIAIS</legend>${Object.entries(TAGS_ESP).map(([k, t]) => `<label class="field check"><input type="checkbox" name="tag_${k}" ${tags.includes(k) ? 'checked' : ''}> ${t.l}</label>`).join('')}</fieldset>
      <label class="field check"><input type="checkbox" name="simples_nacional" ${c.simples_nacional ? 'checked' : ''}> Simples Nacional</label>
      <label class="field check"><input type="checkbox" name="retencao" ${c.retencao ? 'checked' : ''}> Cliente em retenção</label>
      <label class="field full">OBSERVAÇÃO<textarea name="observacao">${v('observacao')}</textarea></label>
      ${isNew ? `<label class="field check full"><input type="checkbox" name="gerar" checked> Gerar as parcelas do contrato automaticamente (precisa de mensalidade, primeiro vencimento e prazo)</label>` : ''}
    </form>`,
    actions: [{ label: 'Cancelar' }, {
      label: isNew ? 'Cadastrar cliente' : 'Salvar alterações', primary: true, onClick: async root => {
        if (!required(root)) return false;
        const f = formData(root);
        const ct = f.contrato.trim();
        const row = {
          nome: f.nome.trim(), razao_social: f.razao_social.trim() || null, cnpj: f.cnpj.trim() || null, plano: f.plano.trim() || null,
          contrato: /^\d+$/.test(ct) ? ct.padStart(8, '0') : ct || null, pagamento_meio: f.pagamento_meio || null,
          valor_parcela: parseMoney(f.valor_parcela), retencao_percentual: Math.min(100, Math.max(0, parseMoney(f.retencao_percentual))),
          status: f.status, pipeline: f.pipeline, data_venda: f.data_venda || null, inicio_contrato: f.inicio_contrato || null,
          prazo_meses: Math.max(1, parseInt(f.prazo_meses) || 12), crm_contact_id: f.crm_contact_id.trim() || null, crm_opportunity_id: f.crm_opportunity_id.trim() || null,
          tags_especiais: Object.keys(TAGS_ESP).filter(k => f['tag_' + k]), simples_nacional: !!f.simples_nacional, retencao: !!f.retencao, observacao: f.observacao.trim() || null,
        };
        if (!isNew) return run(sb.from('clientes').update(row).eq('id', c.id), 'Cadastro atualizado');
        const { data, error } = await sb.from('clientes').insert(row).select().single();
        if (error) { fail(error); return false; }
        const tel = (f.telefone || '').trim(), email = (f.email || '').trim();
        if (tel || email) { const { error: e1 } = await sb.from('cliente_contatos').insert({ cliente_id: data.id, nome: 'Contato principal', telefones: tel ? [tel] : [], emails: email ? [email] : [] }); if (e1) fail(e1); }
        if (f.gerar && row.valor_parcela > 0 && row.inicio_contrato) {
          const { error: e2 } = await sb.from('parcelas').insert(planoParcelas(data.id, row.inicio_contrato, row.prazo_meses, row.valor_parcela));
          if (e2) fail(e2);
        }
        S.selCliente = data.id;
        await refresh('Cliente cadastrado');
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

/* ====================== TENTATIVAS DE CONTATO (dashboard 03A) ====================== */
// Cores fixas desta tela (iguais em todos os blocos)
const CANAIS = [
  { k: 'ligacao', l: 'TELEFONE', n: 'Telefone', c: '#6F9FFF', ic: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>' },
  { k: 'whatsapp', l: 'WHATSAPP', n: 'WhatsApp', c: '#3DDC97', ic: '<path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 10c0 3 2 5 5 5l1-1.5-2-1-1 1c-1-.5-1.5-1-2-2l1-1-1-2z"/>' },
  { k: 'email', l: 'E-MAIL', n: 'E-mail', c: '#A28BFF', ic: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>' },
];
const RESULTADOS = [
  { k: 'sem_resposta', l: 'Sem resposta', curto: 'SEM RESP.', c: '#FF6B7A' },
  { k: 'falou_com_cliente', l: 'Falou com cliente', curto: 'FALOU', c: '#6F9FFF' },
  { k: 'promessa_pagamento', l: 'Promessa de pagamento', curto: 'PROMESSA', c: '#4ADEDE' },
  { k: 'retornar_depois', l: 'Retornar depois', curto: 'RETORNAR', c: '#F5C451' },
];
const canalDe = k => CANAIS.find(c => c.k === k) || CANAIS[0];
const resDe = k => RESULTADOS.find(r => r.k === k) || RESULTADOS[0];
const HORA_INI = 8, HORA_FIM = 18; // horário de operação da curva por hora
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dia = t => isoDate(new Date(t.created_at));
const pctOuTraco = (a, b) => (b ? pctBR((a / b) * 100) : '—');
const alfa = (hex, a) => hex + Math.round(Math.min(1, a) * 255).toString(16).padStart(2, '0');

S.tc = { per: 'hoje', fCanal: 'all', fRes: 'all', q: '', limite: 50 };
function tcPeriodo() {
  const hj = today(), agora = new Date();
  if (S.tc.per === '7d') { const ini = isoDate(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 6)); return { ini, fim: hj, txt: 'dos últimos 7 dias', titulo: 'Registros dos últimos 7 dias', vazio: 'Nenhuma tentativa registrada nos últimos 7 dias.', ant: { ini: isoDate(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 13)), fim: isoDate(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 7)) }, antTxt: 'vs 7 dias anteriores' }; }
  if (S.tc.per === 'mes') { const ym = thisMonth(), antYm = shiftMonth(ym, -1); const diaAnt = Math.min(agora.getDate(), +monthEnd(antYm).slice(8)); return { ini: ym + '-01', fim: hj, txt: 'do mês', titulo: 'Registros do mês', vazio: 'Nenhuma tentativa registrada neste mês.', ant: { ini: antYm + '-01', fim: `${antYm}-${pad(diaAnt)}` }, antTxt: 'vs mesmo período do mês passado' }; }
  return { ini: hj, fim: hj, txt: 'de hoje', titulo: 'Registros do dia', vazio: 'Nenhuma tentativa registrada hoje.', ant: { ini: ontem(), fim: ontem(), ateHora: hhmm(agora) }, antTxt: 'vs mesmo horário de ontem' };
}
const naJanela = (t, j) => { const d = dia(t); if (d < j.ini || d > j.fim) return false; return !j.ateHora || hhmm(new Date(t.created_at)) <= j.ateHora; };

function calcTentativas() {
  const per = tcPeriodo();
  const lista = S.tentativas.filter(t => naJanela(t, per)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const anterior = S.tentativas.filter(t => naJanela(t, per.ant));
  const contato = l => l.filter(t => t.resultado === 'falou_com_cliente' || t.resultado === 'promessa_pagamento').length;
  // série: por hora (HOJE) ou por dia (7 DIAS / MÊS)
  let rotulos, chave;
  if (S.tc.per === 'hoje') {
    // horário de operação, ampliado se houver registros fora dele
    const horas = lista.map(t => new Date(t.created_at).getHours());
    const hIni = Math.min(HORA_INI, ...horas), hFim = Math.max(HORA_FIM, ...horas);
    rotulos = Array.from({ length: hFim - hIni + 1 }, (_, i) => hIni + i); chave = t => new Date(t.created_at).getHours();
  }
  else {
    rotulos = [];
    for (let d = per.ini; d <= per.fim; d = isoDate(new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8) + 1))) rotulos.push(d);
    chave = dia;
  }
  const serie = l => rotulos.map(r => l.filter(t => chave(t) === r).length);
  const variacao = (a, b) => (b ? ((a - b) / b) * 100 : null);
  const porCanal = CANAIS.map(c => {
    const l = lista.filter(t => t.canal === c.k), la = anterior.filter(t => t.canal === c.k);
    const res = Object.fromEntries(RESULTADOS.map(r => [r.k, l.filter(t => t.resultado === r.k).length]));
    return { ...c, total: l.length, res, contato: contato(l), promessas: res.promessa_pagamento, serie: serie(l), variacao: variacao(l.length, la.length) };
  });
  const porRes = RESULTADOS.map(r => ({ ...r, total: lista.filter(t => t.resultado === r.k).length }));
  const clientes = new Set(lista.map(t => t.cliente_id)).size;
  return {
    per, lista, total: lista.length, porCanal, porRes, clientes,
    contato: contato(lista), serieTotal: serie(lista), variacaoTotal: variacao(lista.length, anterior.length),
    prometido: lista.filter(t => t.resultado === 'promessa_pagamento').reduce((s, t) => s + num(t.valor_prometido), 0),
  };
}

function chipVar(v, txt) {
  if (v == null) return `<span class="is-chip is-chip--nt" title="Sem base de comparação ${txt}">SEM BASE</span>`;
  if (Math.abs(v) < 0.5) return `<span class="is-chip is-chip--nt" title="${txt}">= 0%</span>`;
  return `<span class="is-chip is-chip--${v > 0 ? 'up' : 'dn'}" title="${txt}">${v > 0 ? '▲' : '▼'} ${Math.round(Math.abs(v))}%</span>`;
}
const icoCanal = (d, c) => `<span class="tc-ic" style="color:${c};background:${alfa(c, .1)};border-color:${alfa(c, .33)}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></span>`;

function renderTentativas() {
  const body = $('#tcBody'); if (!body) return;
  const per = tcPeriodo(), hj = new Date();
  $('#tcCode').textContent = `IS/CTT-${pad(hj.getDate())}${pad(hj.getMonth() + 1)}`;
  $('#tcLive').hidden = S.tc.per !== 'hoje';
  $$('[data-tper]').forEach(b => b.classList.toggle('on', b.dataset.tper === S.tc.per));

  if (S.loadError) {
    body.innerHTML = `<section class="is-card vc-state"><span class="is-mono">ERRO DE CARGA</span><h2>Não foi possível carregar as tentativas</h2><p>${esc(S.loadError)}</p><button class="vc-btn primary" id="tcRetry">${ico('sincronizar')}<span>Tentar de novo</span></button></section>`;
    $('#tcRetry').onclick = async () => { S.loadError = null; S.loaded = false; renderTentativas(); await refresh(); };
    return;
  }
  if (!S.loaded) {
    const sk = '<div class="vc-sk" style="width:50%"></div><div class="vc-sk big"></div><div class="vc-sk" style="height:36px"></div><div class="vc-sk" style="width:70%"></div>';
    body.innerHTML = `<section class="vc-kpis">${CANAIS.concat([{ l: 'TOTAL' }]).map(c => `<article class="is-card vc-k" aria-busy="true"><span class="is-mono">${c.l}</span>${sk}</article>`).join('')}</section>
      <div class="tc-row"><section class="is-card" aria-busy="true"><div class="vc-sk" style="height:220px"></div></section><section class="is-card" aria-busy="true"><div class="vc-sk" style="height:220px"></div></section></div>
      <section class="is-card" aria-busy="true">${'<div class="vc-sk" style="height:20px;margin:12px 0"></div>'.repeat(6)}</section>`;
    return;
  }

  const d = calcTentativas();
  S.tcData = d;
  const T = d.total;
  // KPIs
  const kpis = d.porCanal.map((c, i) => `
    <article class="is-card vc-k tc-k">
      <div class="h"><span class="t">${icoCanal(c.ic, c.c)}${c.l}</span>${chipVar(c.variacao, per.antTxt)}</div>
      <div class="tc-vrow"><span class="v">${c.total}</span><span>tentativas</span></div>
      ${sparkSVG(c.serie, c.c, 'tsp' + i)}
      <div class="tc-kf"><div><span class="is-mono">TAXA DE CONTATO</span><b>${pctOuTraco(c.contato, c.total)}</b></div><div><span class="is-mono">PROMESSAS</span><b>${c.promessas}</b></div></div>
    </article>`).join('') + `
    <article class="is-card vc-k tc-k">
      <div class="h"><span class="t">${icoCanal('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>', '#DCE5F7')}TOTAL</span>${chipVar(d.variacaoTotal, per.antTxt)}</div>
      <div class="tc-vrow"><span class="v">${T}</span><span>tentativas</span></div>
      ${sparkSVG(d.serieTotal, '#DCE5F7', 'tsp3')}
      <div class="tc-kf"><div><span class="is-mono">TAXA DE CONTATO</span><b>${pctOuTraco(d.contato, T)}</b></div><div><span class="is-mono">POR CLIENTE</span><b>${d.clientes ? (T / d.clientes).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—'}</b></div></div>
    </article>`;

  // Rosca de canais
  const C = 2 * Math.PI * 15.9; let off = 0;
  const donut = `<circle cx="21" cy="21" r="15.9" fill="none" stroke="#0A1229" stroke-width="4.5"/><circle cx="21" cy="21" r="19.6" fill="none" stroke="#24305A" stroke-width=".3" stroke-dasharray=".6 1.4"/>` +
    (T ? d.porCanal.filter(c => c.total).map(c => { const len = (c.total / T) * C; const s = `<circle cx="21" cy="21" r="15.9" fill="none" stroke="${c.c}" stroke-width="4.5" stroke-dasharray="${Math.max(len - 0.7, 0)} ${C}" stroke-dashoffset="${-off}"/>`; off += len; return s; }).join('') : '');
  const comTent = d.porCanal.filter(c => c.total);
  const ord = comTent.slice().sort((a, b) => b.contato / b.total - a.contato / a.total);
  const best = ord[0], worst = ord.length > 1 ? ord[ord.length - 1] : null;
  const frase = !best ? `Sem tentativas ${per.txt} para comparar os canais.`
    : `Melhor taxa de contato ${per.txt}: <b>${best.n}</b>, com ${pctBR((best.contato / best.total) * 100)} das tentativas virando conversa ou promessa.` +
      (worst && worst.k !== best.k ? ` ${worst.n} fica em ${pctBR((worst.contato / worst.total) * 100)}.` : '');

  // Registros (filtros)
  const f = S.tc, q = norm(f.q);
  const filtrados = d.lista.filter(t => (f.fCanal === 'all' || t.canal === f.fCanal) && (f.fRes === 'all' || t.resultado === f.fRes) && (!q || norm(cliById(t.cliente_id).nome + ' ' + (t.operador || '')).includes(q)));
  const visiveis = filtrados.slice(0, f.limite);
  const fmtHora = t => { const dt = new Date(t.created_at); return S.tc.per === 'hoje' ? hhmm(dt) : `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)} ${hhmm(dt)}`; };
  const linhas = visiveis.map(t => {
    const c = canalDe(t.canal), r = resDe(t.resultado);
    return `<tr data-tid="${t.id}" tabindex="0"><td class="hr">${fmtHora(t)}</td><td class="cli"><a href="#" data-cli="${t.cliente_id}">${esc(cliById(t.cliente_id).nome)}</a></td><td class="cnl"><span class="tc-cn" style="color:${c.c}"><i style="background:${c.c}"></i>${c.l}</span></td><td class="op">${esc(t.operador || '—')}</td><td class="rsl"><span class="tc-rs" style="color:${r.c};border-color:${alfa(r.c, .33)};background:${alfa(r.c, .08)}">${r.l}</span></td><td class="nt2">${esc(t.observacao || '')}</td><td class="val">${t.resultado === 'promessa_pagamento' && num(t.valor_prometido) ? brl0(t.valor_prometido) : ''}</td></tr>`;
  }).join('');

  body.innerHTML = `
  <section class="vc-kpis">${kpis}</section>
  <div class="tc-row">
    <section class="is-card" aria-labelledby="h-canal">
      <div class="ch"><div><span class="is-mono">MOD/02 · CANAIS</span><h2 id="h-canal">Tentativas por canal (%)</h2><p>Divisão das tentativas ${per.txt}</p></div></div>
      <div class="tc-mix">
        <div class="vc-donut tc-donut"><svg viewBox="0 0 42 42" aria-hidden="true">${donut}</svg><div class="c"><b>${T}</b><span class="is-mono">TENTATIVAS</span></div></div>
        <div class="tc-leg">${d.porCanal.map(c => `<div class="li"><div class="a"><i style="background:${c.c};box-shadow:0 0 8px ${c.c}"></i><span>${c.n}</span><b>${T ? pctBR((c.total / T) * 100) : '—'}</b><span class="n">${c.total}</span></div><div class="track"><i style="background:${c.c}" data-w="${T ? (c.total / T) * 100 : 0}"></i></div></div>`).join('')}</div>
      </div>
      <div class="tc-best">${frase}</div>
    </section>
    <section class="is-card" aria-labelledby="h-res">
      <div class="ch"><div><span class="is-mono">MOD/03 · DESFECHOS</span><h2 id="h-res">Resultados registrados</h2><p>Como terminou cada tentativa, no total e por canal</p></div><span class="is-chip is-chip--up">${brl0(d.prometido)} PROMETIDOS</span></div>
      <div class="tc-res">${d.porRes.map(r => `<button type="button" class="tc-r ${f.fRes === r.k && f.fCanal === 'all' ? 'on' : ''}" style="--c:${r.c}" data-fres="${r.k}" title="Filtrar os registros por ${r.l}"><span class="tl">${r.l}</span><strong>${r.total}</strong><em>${T ? pctBR((r.total / T) * 100) : '—'} das tentativas</em></button>`).join('')}</div>
      <div class="tc-stack" role="img" aria-label="${d.porRes.map(r => `${r.l}: ${r.total}`).join(', ')}">${d.porRes.map(r => `<i style="width:0;background:${r.c}" data-w="${T ? (r.total / T) * 100 : 0}" title="${r.l}"></i>`).join('')}</div>
      <div class="tc-tbl"><table class="tc-mx"><thead><tr><th>CANAL</th>${RESULTADOS.map(r => `<th title="${r.l}"><abbr title="${r.l}">${r.curto}</abbr></th>`).join('')}</tr></thead><tbody>${d.porCanal.map(c => `<tr><td>${c.n}</td>${RESULTADOS.map(r => { const v = c.res[r.k], p = c.total ? v / c.total : 0; return `<td><button type="button" data-fres="${r.k}" data-fcanal="${c.k}" class="${f.fRes === r.k && f.fCanal === c.k ? 'on' : ''}" style="background:${alfa(r.c, 0.08 + p * 0.5)}" title="${c.n} · ${r.l}: filtrar registros">${v}<small>${c.total ? Math.round(p * 100) + '%' : '—'}</small></button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
    </section>
  </div>
  <section class="is-card" aria-labelledby="h-log">
    <div class="tc-logh"><div><span class="is-mono">MOD/04 · LOG</span><h2 id="h-log">${per.titulo}</h2></div><span class="is-mono">${filtrados.length} DE ${T} REGISTROS</span></div>
    <div class="tc-filters">
      <label class="tc-search"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="tcQ" type="search" placeholder="Buscar cliente ou operador" aria-label="Buscar cliente ou operador" value="${esc(f.q)}"></label>
      <div class="vc-per tc-seg" role="group" aria-label="Filtrar por canal">${[['all', 'TODOS', null]].concat(CANAIS.map(c => [c.k, c.l, c.c])).map(([k, l, c]) => `<button type="button" data-fc="${k}" class="${f.fCanal === k ? 'on' : ''}">${c ? `<i style="background:${c}"></i>` : ''}${l}</button>`).join('')}</div>
      <select id="tcRes" aria-label="Filtrar por resultado"><option value="all">TODOS OS RESULTADOS</option>${RESULTADOS.map(r => `<option value="${r.k}" ${f.fRes === r.k ? 'selected' : ''}>${r.l.toUpperCase()}</option>`).join('')}</select>
      ${f.fCanal !== 'all' || f.fRes !== 'all' || f.q ? '<button type="button" class="vc-btn" id="tcLimpar">LIMPAR FILTROS</button>' : ''}
    </div>
    <div class="tc-tbl"><table class="tc-log"><thead><tr><th>HORA</th><th>CLIENTE</th><th>CANAL</th><th>OPERADOR</th><th>RESULTADO</th><th>OBSERVAÇÃO</th><th style="text-align:right">PROMETIDO</th></tr></thead>
      <tbody>${linhas || `<tr><td colspan="7" class="empty">${T ? 'Nenhum registro com esses filtros.' : per.vazio}</td></tr>`}</tbody></table></div>
    ${filtrados.length > visiveis.length ? `<div class="tc-more"><button type="button" class="vc-btn" id="tcMais">CARREGAR MAIS (${filtrados.length - visiveis.length})</button></div>` : ''}
  </section>`;

  requestAnimationFrame(() => requestAnimationFrame(() => $$('#tcBody [data-w]').forEach(i => (i.style.width = i.dataset.w + '%'))));
  const qInput = $('#tcQ');
  if (S.tc.focoBusca) { qInput.focus(); qInput.setSelectionRange(qInput.value.length, qInput.value.length); S.tc.focoBusca = false; }
}

// Eventos do painel (delegados: o conteúdo é redesenhado a cada mudança)
$$('[data-tper]').forEach(b => b.addEventListener('click', () => { S.tc.per = b.dataset.tper; S.tc.limite = 50; renderTentativas(); agendarAoVivo(); }));
const tcBody = $('#tcBody');
tcBody.addEventListener('click', e => {
  const cli = e.target.closest('[data-cli]');
  if (cli) { e.preventDefault(); abrirFicha(cli.dataset.cli, cli); return; }
  const fr = e.target.closest('[data-fres]');
  if (fr) {
    const k = fr.dataset.fres, c = fr.dataset.fcanal || 'all';
    const mesmo = S.tc.fRes === k && S.tc.fCanal === c;
    S.tc.fRes = mesmo ? 'all' : k; S.tc.fCanal = mesmo ? 'all' : c; S.tc.limite = 50;
    renderTentativas(); $('#h-log').scrollIntoView({ behavior: 'smooth', block: 'start' }); return;
  }
  const fc = e.target.closest('[data-fc]'); if (fc) { S.tc.fCanal = fc.dataset.fc; S.tc.limite = 50; return renderTentativas(); }
  if (e.target.closest('#tcLimpar')) { Object.assign(S.tc, { fCanal: 'all', fRes: 'all', q: '', limite: 50 }); return renderTentativas(); }
  if (e.target.closest('#tcMais')) { S.tc.limite += 50; return renderTentativas(); }
  const tr = e.target.closest('tr[data-tid]'); if (tr) tentativaDetalhe(tr.dataset.tid);
});
tcBody.addEventListener('keydown', e => { const tr = e.target.closest('tr[data-tid]'); if (tr && e.target === tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tentativaDetalhe(tr.dataset.tid); } });
tcBody.addEventListener('change', e => { if (e.target.id === 'tcRes') { S.tc.fRes = e.target.value; S.tc.limite = 50; renderTentativas(); } });
tcBody.addEventListener('input', e => { if (e.target.id === 'tcQ') { S.tc.q = e.target.value; S.tc.limite = 50; S.tc.focoBusca = true; renderTentativas(); } });

function tentativaDetalhe(id) {
  const t = S.tentativas.find(x => x.id === id); if (!t) return;
  const c = canalDe(t.canal), r = resDe(t.resultado);
  modal({
    title: 'Tentativa · ' + cliById(t.cliente_id).nome,
    body: `<div class="kv"><div><small>DATA E HORA</small><b>${new Date(t.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</b></div><div><small>CANAL</small><b style="color:${c.c}">${c.n}</b></div><div><small>OPERADOR</small><b>${esc(t.operador || '—')}</b></div></div>
      <div class="kv"><div><small>RESULTADO</small><b style="color:${r.c}">${r.l}</b></div><div><small>PROMETIDO</small><b>${t.resultado === 'promessa_pagamento' && num(t.valor_prometido) ? brl(t.valor_prometido) : '—'}</b></div><div><small>CLIENTE</small><b>${esc(cliById(t.cliente_id).nome)}</b></div></div>
      <p class="hint" style="white-space:pre-wrap">${esc(t.observacao || 'Sem observação.')}</p>`,
    actions: [
      { label: 'Excluir', danger: true, left: true, onClick: () => confirmDel('Excluir esta tentativa?') ? run(sb.from('tentativas').delete().eq('id', t.id), 'Tentativa excluída') : false },
      { label: 'Nova tentativa para este cliente', onClick: () => { setTimeout(() => tentativaForm(t.cliente_id), 0); } },
      { label: 'Fechar', primary: true },
    ],
  });
}

// "AO VIVO": em HOJE, recarrega as tentativas a cada 60s enquanto o painel está aberto e a aba visível
let aoVivoTimer = null;
function agendarAoVivo() {
  clearInterval(aoVivoTimer);
  if (S.tc.per !== 'hoje') return;
  aoVivoTimer = setInterval(async () => {
    if (document.hidden || !dashAtivo() || S.dashView !== 'tentativas' || !S.loaded || $('.modal-bg')) return;
    try { S.tentativas = await fetchAll('tentativas', '*', 'created_at'); renderTentativas(); } catch (e) { console.warn('Atualização automática falhou', e); }
  }, 60000);
}

const OPERADOR_KEY = 'cis-operador';
function tentativaForm(cid) {
  const operadores = [...new Set(S.tentativas.map(t => t.operador).filter(Boolean))].sort();
  let ultimo = ''; try { ultimo = localStorage.getItem(OPERADOR_KEY) || ''; } catch (e) { }
  const bg = modal({
    title: 'Registrar tentativa de contato',
    body: `<form class="formgrid">
      <label class="field full">CLIENTE *<select name="cliente_id" required>${clienteOptions(cid)}</select></label>
      <label class="field">CANAL<select name="canal">${CANAIS.map(c => `<option value="${c.k}" ${c.k === 'whatsapp' ? 'selected' : ''}>${c.n}</option>`).join('')}</select></label>
      <label class="field">RESULTADO<select name="resultado">${RESULTADOS.map(r => `<option value="${r.k}">${r.l}</option>`).join('')}</select></label>
      <label class="field">OPERADOR<input name="operador" list="listaOperadores" value="${esc(ultimo)}" placeholder="Quem fez o contato" maxlength="80"><datalist id="listaOperadores">${operadores.map(o => `<option value="${esc(o)}">`).join('')}</datalist></label>
      <label class="field" id="campoValor" hidden>VALOR PROMETIDO (R$)<input name="valor_prometido" type="number" step="0.01" min="0"></label>
      <label class="field full">OBSERVAÇÃO<textarea name="observacao"></textarea></label></form>`,
    actions: [{ label: 'Cancelar' }, {
      label: 'Registrar', primary: true, onClick: async root => {
        if (!required(root)) return false;
        const f = formData(root);
        const operador = f.operador.trim() || null;
        try { if (operador) localStorage.setItem(OPERADOR_KEY, operador); } catch (e) { }
        const promessa = f.resultado === 'promessa_pagamento';
        return run(sb.from('tentativas').insert({ cliente_id: f.cliente_id, canal: f.canal, resultado: f.resultado, operador, valor_prometido: promessa && f.valor_prometido ? parseMoney(f.valor_prometido) : null, observacao: f.observacao.trim() || null }), 'Tentativa registrada');
      }
    }]
  });
  const sel = $('select[name="resultado"]', bg), campo = $('#campoValor', bg);
  sel.onchange = () => { campo.hidden = sel.value !== 'promessa_pagamento'; if (!campo.hidden) $('input', campo).focus(); };
}
$('#tenNew').onclick = () => tentativaForm();
const exportTenXlsx = () => {
  const d = calcTentativas();
  downloadXlsx(`tentativas-${d.per.ini}${d.per.fim !== d.per.ini ? '_a_' + d.per.fim : ''}.xlsx`, ['Data/hora', 'Cliente', 'Canal', 'Operador', 'Resultado', 'Observação', 'Prometido (R$)'],
    d.lista.map(t => [new Date(t.created_at).toLocaleString('pt-BR'), cliById(t.cliente_id).nome, canalDe(t.canal).n, t.operador || '', resDe(t.resultado).l, t.observacao || '', t.resultado === 'promessa_pagamento' ? num(t.valor_prometido) : ''])).catch(fail);
};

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
  const d = calcCarteira();
  const linhas = MESES.map((l, i) => { const s = d.anoStats[i]; return `${l.padEnd(5)}${brl0(s.previsto).padStart(14)}${brl0(s.recebido).padStart(14)}${brl0(s.vencido).padStart(14)}`; });
  const pr = d.previsto || 1;
  return [
    'VISÃO DA CARTEIRA · IDEAL SALES',
    `Período: ${d.per.label}`,
    `Gerado em: ${agora()}`,
    '',
    'INDICADORES',
    `Carteira mensal ativa: ${brl0(d.carteira)} (${d.ativos.length} contratos ativos${d.varCarteira == null ? '' : `, ${d.varCarteira >= 0 ? '+' : '-'}${pctBR(Math.abs(d.varCarteira))} vs mês anterior`})`,
    `Previsão de recebimento: ${brl0(d.previsto)} (${d.boletos} boletos)`,
    `Total recebido: ${brl0(d.recebido)} (${pctBR((d.recebido / pr) * 100)} da previsão · meta ${META_RECEBIMENTO}%)`,
    `A receber no prazo: ${brl0(d.aReceber)}`,
    `Vencido: ${brl0(d.vencido)} (${d.clientesVencidos} clientes)`,
    '',
    `SAÚDE DA CARTEIRA: ${d.saude[0]} · ${Math.round(d.emDiaPct)}% em dia`,
    ...d.faixas.map(f => `${f.l}: ${f.n}`),
    `Total de clientes: ${d.totalCli}`,
    '',
    `EVOLUÇÃO ${d.ano}`,
    `${'MÊS'.padEnd(5)}${'PREVISTO'.padStart(14)}${'RECEBIDO'.padStart(14)}${'VENCIDO'.padStart(14)}`,
    ...linhas,
  ].join('\n');
}
function relatorioTentativas() {
  const d = calcTentativas(), T = d.total;
  const porCli = {}; for (const t of d.lista) (porCli[t.cliente_id] ||= []).push(t);
  const clientes = Object.entries(porCli).map(([cid, ts]) => {
    const ult = ts[0], obs = ts.find(t => t.observacao)?.observacao, prom = ts.filter(t => t.resultado === 'promessa_pagamento').reduce((s, t) => s + num(t.valor_prometido), 0);
    return `• ${cliById(cid).nome}: ${ts.length} tentativa(s) · último resultado: ${resDe(ult.resultado).l}${prom ? ` · prometido ${brl0(prom)}` : ''}${obs ? `\n  Observação: ${obs}` : ''}`;
  });
  return [
    'TENTATIVAS DE CONTATO · IDEAL SALES',
    `Período: ${d.per.ini === d.per.fim ? fmtDate(d.per.ini) : `${fmtDate(d.per.ini)} a ${fmtDate(d.per.fim)}`}`,
    `Gerado em: ${agora()}`,
    '',
    `TOTAL: ${T} tentativa(s) · ${d.clientes} cliente(s) contatado(s) · taxa de contato ${pctOuTraco(d.contato, T)}`,
    `Valor prometido: ${brl0(d.prometido)}`,
    '',
    'POR CANAL',
    ...d.porCanal.map(c => `${c.n}: ${c.total} (${T ? pctBR((c.total / T) * 100) : '—'}) · taxa de contato ${pctOuTraco(c.contato, c.total)} · ${c.promessas} promessa(s)`),
    '',
    'RESULTADOS',
    ...d.porRes.map(r => `${r.l}: ${r.total} (${T ? pctBR((r.total / T) * 100) : '—'})`),
    '',
    'REGISTROS POR CLIENTE',
    ...(clientes.length ? clientes : [d.per.vazio]),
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
  if (!started) { started = true; renderDashboard(); renderTentativas(); agendarAoVivo(); await refresh(); }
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
