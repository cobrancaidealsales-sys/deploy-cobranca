import { createClient } from './vendor-supabase.js';
import { toBlob } from './vendor-imagem.js';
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
  const dlgAberto = [...document.querySelectorAll('dialog[open]')].pop();
  const box = dlgAberto ? (dlgAberto.querySelector('.toasts') || dlgAberto.appendChild(Object.assign(document.createElement('div'), { className: 'toasts' }))) : $('#toasts');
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
// Vencido: não paga e vencida · Em aberto: não paga, vence no mês corrente · À vencer: mês futuro · Pago
const effStatus = p => (p.status === 'pago' ? 'pago' : p.vencimento < today() ? 'vencido' : p.vencimento.slice(0, 7) === thisMonth() ? 'em_aberto' : 'a_vencer');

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
  conexao('sync');
  try { await loadAll(); S.loaded = true; S.loadError = null; S.sincronizado = new Date(); conexao('on'); renderAll(); if (msg) toast(msg, 'ok'); }
  catch (e) { conexao('off', e?.message || String(e)); fail(e); if (!S.loaded) { S.loadError = e?.message || String(e); renderDashboard(); renderTentativas(); } }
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
  const dlgAberto = [...document.querySelectorAll('dialog[open]')].pop(); (dlgAberto || document.body).append(bg);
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
  $$('.fin-tabs [data-screen]').forEach(x => { x.classList.toggle('on', x.dataset.screen === name); x.setAttribute('aria-current', x.dataset.screen === name ? 'page' : 'false'); });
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
    { k: 'em_dia', l: 'Em dia', c: 'var(--is-cy)', n: 0 },
    { k: 'ate30', l: 'Atraso até 30 dias', c: 'var(--is-warn)', n: 0 },
    { k: 'ate90', l: 'Atraso de 31 a 90 dias', c: 'var(--is-org)', n: 0 },
    { k: 'mais90', l: 'Inadimplentes (+90 dias)', c: 'var(--is-bad)', n: 0 },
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
  return `<svg class="vc-sp" viewBox="0 0 200 38" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-opacity=".35" style="stop-color:${cor}"/><stop offset="1" stop-opacity="0" style="stop-color:${cor}"/></linearGradient></defs><path d="${d} L200 38 L0 38Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke-width="1.6" vector-effect="non-scaling-stroke" style="stroke:${cor}"/></svg>`;
}

function renderDashboard() {
  const body = $('#vcBody');
  const per = periodo();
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
    { code: 'KPI/01', l: 'Carteira mensal ativa', v: brl0(d.carteira), cor: 'var(--is-acc)', s: d.spark.carteira, chip: varChip, f: `${d.ativos.length} contratos ativos`, tip: 'Variação em relação ao mês anterior' },
    { code: 'KPI/02', l: 'Previsão de recebimento', v: val(d.previsto), cor: 'var(--is-violet)', s: d.spark.previsto, chip: ['nt', `${d.boletos} BOLETO${d.boletos === 1 ? '' : 'S'}`], f: vazio ? 'Sem cobranças neste período' : `vencimentos em ${per.label}`, go: 'previsto' },
    { code: 'KPI/03', l: 'Total recebido', v: val(d.recebido), cor: 'var(--is-cy)', s: d.spark.recebido, chip: ['up', vazio ? '—' : pctBR(d.previsto ? (d.recebido / d.previsto) * 100 : 0)], f: vazio ? 'Sem cobranças neste período' : 'da previsão do período', go: 'pago' },
    { code: 'KPI/04', l: 'Vencido', v: val(d.vencido), cor: 'var(--is-bad)', s: d.spark.vencido, chip: ['dn', `${d.clientesVencidos} CLIENTE${d.clientesVencidos === 1 ? '' : 'S'}`], f: vazio ? 'Sem cobranças neste período' : d.novosVencidos ? `+${brl0(d.novosVencidos)} desde ontem` : 'nenhum novo vencido desde ontem', go: 'vencido' },
  ];

  // Saúde
  const C = 2 * Math.PI * 15.9; let off = 0;
  const donut = `<circle cx="21" cy="21" r="15.9" fill="none" stroke-width="4.5" style="stroke:var(--is-track)"/><circle cx="21" cy="21" r="19.6" fill="none" stroke-width=".3" stroke-dasharray=".6 1.4" style="stroke:var(--is-line)"/>` +
    (d.totalCli ? d.faixas.filter(f => f.n).map(f => { const len = (f.n / d.totalCli) * C; const s = `<circle cx="21" cy="21" r="15.9" fill="none" stroke-width="4.5" stroke-dasharray="${Math.max(len - 0.7, 0)} ${C}" stroke-dashoffset="${-off}" style="stroke:${f.c}"/>`; off += len; return s; }).join('') : '');
  const legenda = d.faixas.map(f => `<div><i style="background:${f.c};box-shadow:0 0 8px ${f.c}"></i><span>${f.l}</span><span class="n">${f.n}</span><span class="p">${d.totalCli ? Math.round((f.n / d.totalCli) * 100) : 0}%</span></div>`).join('') +
    `<div class="tot-line"><i></i><span>Total de clientes</span><span class="n">${d.totalCli}</span><span class="p"></span></div>`;

  // Recebimento
  const pr = d.previsto || 1;
  const partes = [
    { l: 'RECEBIDO', v: d.recebido, c: 'linear-gradient(90deg,var(--is-acc2),var(--is-acc))', dot: 'var(--is-acc)' },
    { l: 'A RECEBER', v: d.aReceber, c: 'var(--is-prev)', dot: 'var(--is-prev-dot)' },
    { l: 'VENCIDO', v: d.vencido, c: 'var(--is-bad)', dot: 'var(--is-bad)' },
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
      <div class="vc-lg is-mono"><span><i style="background:var(--is-prev)"></i>PREVISTO</span><span><i style="background:var(--is-rec)"></i>RECEBIDO</span><span><i style="background:var(--is-bad)"></i>VENCIDO</span></div>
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
  let g = '<defs><linearGradient id="rb" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:var(--is-rec-hi)"/><stop offset="1" stop-opacity=".6" style="stop-color:var(--is-rec)"/></linearGradient><linearGradient id="va" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-opacity=".25" style="stop-color:var(--is-bad)"/><stop offset="1" stop-opacity="0" style="stop-color:var(--is-bad)"/></linearGradient><filter id="gl"><feGaussianBlur stdDeviation="3"/></filter></defs>';
  for (let v = 0; v <= max + 1e-6; v += stepY) {
    g += `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}"${v ? ' stroke-dasharray="2 4"' : ''} style="stroke:var(--is-grid)"/>`;
    if (!narrow) g += `<text x="${l - 10}" y="${y(v) + 4}" font-size="10.5" font-family="JetBrains Mono,monospace" text-anchor="end" style="fill:var(--is-mut)">${v ? fmtK(v) : '0'}</text>`;
  }
  MESES_CURTO.forEach((m, i) => {
    const cx = l + step * i + step / 2, part = i === curMes;
    if (P[i]) g += `<rect x="${cx - bw - 1}" y="${y(P[i])}" width="${bw}" height="${ih + t - y(P[i])}" rx="2" style="fill:var(--is-prev)"/>`;
    if (R[i]) g += `<rect x="${cx + 1}" y="${y(R[i])}" width="${bw}" height="${ih + t - y(R[i])}" rx="2" fill="url(#rb)"${part ? ' opacity=".5" stroke-dasharray="3 3" style="stroke:var(--is-rec)"' : ''}/>`;
    g += `<text x="${cx}" y="${H - 8}" font-size="10.5" font-family="JetBrains Mono,monospace" text-anchor="middle" style="fill:${part ? 'var(--is-acc)' : 'var(--is-mut)'}">${narrow ? m[0] : m.toUpperCase()}</text>`;
  });
  const pts = V.map((v, i) => [l + step * i + step / 2, y(v)]), pl = pts.map(p => p.join(',')).join(' ');
  g += `<polygon points="${pts[0][0]},${t + ih} ${pl} ${pts[11][0]},${t + ih}" fill="url(#va)"/>`;
  g += `<polyline points="${pl}" fill="none" stroke-width="3" opacity=".5" filter="url(#gl)" style="stroke:var(--is-bad)"/><polyline points="${pl}" fill="none" stroke-width="1.8" stroke-linejoin="round" style="stroke:var(--is-bad)"/>`;
  g += pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" stroke-width="1.6" style="fill:var(--is-pan);stroke:var(--is-bad)"/>`).join('');
  g += `<line id="vcCur" x1="0" x2="0" y1="${t}" y2="${t + ih}" stroke-dasharray="2 3" opacity="0" style="stroke:var(--is-acc)"/>`;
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
  cobAbrir({ st: el.dataset.go === 'previsto' ? 'all' : el.dataset.go, mes: mesInteiro ? per.ym : '' });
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
  ativo: { l: 'Ativo', c: 'var(--is-cy)', ord: 0 },
  renovacao: { l: 'Renovação', c: 'var(--is-acc)', ord: 1 },
  cancelado: { l: 'Cancelado', c: 'var(--is-mut)', ord: 2 },
  churn_financeiro: { l: 'Churn financeiro', c: 'var(--is-bad)', ord: 3 },
};
const TAGS_ESP = {
  ouvidoria: { l: 'Ouvidoria', c: 'var(--is-violet)' },
  incubadora: { l: 'Incubadora', c: 'var(--is-wa)' },
  juridico: { l: 'Jurídico', c: 'var(--is-warn)' },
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
  const ad = n ? selo(`Inadimplente · ${n} parcela${n > 1 ? 's' : ''}`, 'var(--is-bad)') : selo('Adimplente', 'var(--is-cy)');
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
const SIT = { pago: ['Pago', 'var(--is-cy)'], aberto: ['Em aberto', 'var(--is-mut)'], atrasado: ['Atrasado', 'var(--is-bad)'], acordo: ['Parcela de acordo', 'var(--is-acc)'] };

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
        <div class="cl-tags">${selo(sc.l, sc.c)}${tagsCliente(c)}${emAberto ? selo(`${brl0(emAberto)} EM ABERTO`, 'var(--is-bad)', ' style="font-weight:600"') : ''}</div>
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
      <td class="k-n"><b>${esc(k.nome)}</b>${S.clContatosNovos.has(k.id) ? selo('Novo', 'var(--is-cy)') : ''}</td>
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
      const [l, cor] = f.atrasada ? ['Acordo atrasado', 'var(--is-bad)'] : SIT[f.sit];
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
  if (ac === 'parcelas') { fecharFicha(); cobAbrir({ cli: c.id }); }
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

/* ====================== PEÇAS COMUNS (Cobranças, Acordos, Cancelamentos) ====================== */
const chip = (txt, cor) => `<span class="fin-chip" style="color:${cor};border-color:${alfa(cor, .33)};background:${alfa(cor, .08)}"><i></i>${esc(txt)}</span>`;
const cliNome = c => `<b class="fin-nome">${esc(c.nome)}</b><span class="fin-cnpj">${esc(fmtCnpj(c.cnpj))}</span>`;
const brlR = v => `<span class="fin-money">${brl(v)}</span>`;
const nomeMes = ym => { const s = monthLabel(ym); return s.replace(' de ', '/').toUpperCase(); };

// segmentado com contagem: itens [{k, l, cor, n}]
const segHTML = (itens, ativo, attr) => itens.map(it => `<button type="button" ${attr}="${it.k}" class="${ativo === it.k ? 'on' : ''}" aria-pressed="${ativo === it.k}">${it.cor ? `<i style="background:${it.cor}"></i>` : ''}${it.l}${it.n != null ? `<span class="fin-n">${it.n}</span>` : ''}</button>`).join('');

// cabeçalho ordenável + barra de ordenação do celular
function cabecalho(cols, st, idHead, idBar) {
  const seta = k => `<span class="cl-arr" aria-hidden="true"><i class="${st.sort === k && st.dir === 1 ? 'on' : ''}">▲</i><i class="${st.sort === k && st.dir === -1 ? 'on' : ''}">▼</i></span>`;
  $(idHead).innerHTML = cols.map(c => c.sort === false ? `<th class="${c.cls || ''}">${c.l ? c.l.toUpperCase() : '<span class="sr-only">Ações</span>'}</th>`
    : `<th class="${c.cls || ''} ${st.sort === c.k ? 'on' : ''}" ${st.sort === c.k ? `aria-sort="${st.dir === 1 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-sort="${c.k}">${c.l.toUpperCase()}${seta(c.k)}</button></th>`).join('');
  if (idBar) $(idBar).innerHTML = '<span class="is-mono">ORDENAR:</span>' + cols.filter(c => c.sort !== false).map(c => `<button type="button" data-sort="${c.k}" class="${st.sort === c.k ? 'on' : ''}">${c.l.toUpperCase()}${st.sort === c.k ? (st.dir === 1 ? ' ▲' : ' ▼') : ''}</button>`).join('');
}
const alternaSort = (st, k) => { st.dir = st.sort === k ? -st.dir : 1; st.sort = k; };
const cmpTxt = (a, b) => collator.compare(a || '', b || '');
const cmpData = (a, b, dir) => (!a || !b) ? (a ? -1 : b ? 1 : 0) : (a < b ? -1 : a > b ? 1 : 0) * dir; // sem data sempre no fim

// janela padrão (<dialog>): cabeçalho, corpo com rolagem e rodapé fixo
function janela({ rotulo = '', titulo, selos = '', corpo = '', acoes = [], largo = false, origem }) {
  const d = document.createElement('dialog');
  d.className = 'md' + (largo ? ' md-largo' : '');
  d.setAttribute('aria-labelledby', 'mdT' + Date.now());
  const tid = d.getAttribute('aria-labelledby');
  d.innerHTML = `<div class="md-card"><header class="md-h"><div class="md-ht">${rotulo ? `<span class="is-mono">${rotulo}</span>` : ''}<h2 id="${tid}">${esc(titulo)}</h2>${selos ? `<div class="cl-tags">${selos}</div>` : ''}</div><button type="button" class="vc-icon cl-x" data-md-fechar aria-label="Fechar">${ico('fechar')}</button></header><div class="md-b modal-body">${corpo}</div><footer class="md-f"></footer></div>`;
  const foot = $('.md-f', d);
  const fechar = () => d.close();
  for (const a of acoes) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'vc-btn ' + (a.cls || ''); b.innerHTML = a.label;
    if (a.esquerda) b.style.marginRight = 'auto';
    b.onclick = async () => { b.disabled = true; try { const r = a.onClick ? await a.onClick(d) : true; if (r !== false) fechar(); } finally { if (d.isConnected) b.disabled = false; } };
    foot.append(b);
  }
  if (!acoes.length) foot.remove();
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-md-fechar]')) fechar(); });
  d.addEventListener('close', () => {
    d.remove();
    if (!document.querySelector('dialog[open]')) document.body.classList.remove('dlg-aberto');
    if (origem && document.contains(origem)) origem.focus();
  });
  document.body.append(d); // várias <dialog> abertas se empilham na camada superior pela ordem de abertura
  d.showModal(); document.body.classList.add('dlg-aberto');
  setTimeout(() => ($('.md-b input:not([type=checkbox]), .md-b select, .md-b textarea', d) || $('.md-f .primary', d) || $('[data-md-fechar]', d))?.focus(), 20);
  return d;
}
const erroForm = (d, msgs) => { const box = $('.md-err', d); if (box) box.innerHTML = msgs.map(esc).join('<br>'); return !msgs.length; };
async function copiarComAviso(txt, ok) { const r = await copiarTexto(txt).catch(() => false); toast(r ? ok : 'Não foi possível copiar. Selecione o texto e copie manualmente.', r ? 'ok' : 'err'); }
const hojeMais = n => { const d = new Date(); d.setDate(d.getDate() + n); return isoDate(d); };
const OPERADOR = () => { try { return localStorage.getItem('cis-operador') || ''; } catch (e) { return ''; } };

/* ====================== COBRANÇAS ====================== */
const ST_PARC = {
  vencido: { l: 'Vencido', c: 'var(--is-bad)', o: 0 },
  em_aberto: { l: 'Em aberto', c: 'var(--is-acc)', o: 1 },
  a_vencer: { l: 'À vencer', c: 'var(--is-mut)', o: 2 },
  pago: { l: 'Pago', c: 'var(--is-cy)', o: 3 },
};
const ORDEM_ST = ['vencido', 'em_aberto', 'a_vencer', 'pago'];
const FORMAS = ['Pix', 'Boleto bancário', 'Cartão de crédito', 'Stripe', 'Transferência', 'Dinheiro'];
const compDe = p => (p.competencia || p.vencimento).slice(0, 7);
const parcRot = p => `${pad(p.numero)}/${pad(p.total || 12)}`;
S.cob = { st: 'all', view: 'lista', cli: '', mes: '', dia: null, sort: 'status', dir: 1, limite: 50 };

function cobBase() {
  const f = S.cob;
  return S.parcelas.filter(p => (!f.cli || p.cliente_id === f.cli) && (!f.mes || p.vencimento.startsWith(f.mes)) && (!f.dia || p.vencimento === f.dia));
}
function cobLista() {
  const f = S.cob, l = cobBase().filter(p => f.st === 'all' || effStatus(p) === f.st);
  const s = f.sort, d = f.dir, nome = p => cliById(p.cliente_id).nome;
  return l.sort((a, b) => {
    switch (s) {
      case 'cliente': return cmpTxt(nome(a), nome(b)) * d || a.vencimento.localeCompare(b.vencimento);
      case 'parcela': return (a.numero - b.numero) * d || cmpTxt(nome(a), nome(b));
      case 'competencia': return compDe(a).localeCompare(compDe(b)) * d || cmpTxt(nome(a), nome(b));
      case 'vencimento': return a.vencimento.localeCompare(b.vencimento) * d || cmpTxt(nome(a), nome(b));
      case 'valor': return (num(a.valor) - num(b.valor)) * d;
      case 'pago': return cmpData(a.pago_em, b.pago_em, d) || cmpTxt(nome(a), nome(b));
      default: return (ST_PARC[effStatus(a)].o - ST_PARC[effStatus(b)].o) * d || a.vencimento.localeCompare(b.vencimento);
    }
  });
}
// atalho usado pelo Dashboard e pela ficha do cliente
function cobAbrir(filtros = {}) {
  Object.assign(S.cob, { st: 'all', view: 'lista', cli: '', mes: '', dia: null }, filtros);
  renderCobrancas(); go('Cobranças');
}

function renderCobrancas() {
  const f = S.cob, hj = new Date();
  const chaveFiltro = [f.st, f.view, f.cli, f.mes, f.dia, f.sort, f.dir].join('|');
  if (f._chave !== chaveFiltro) { f._chave = chaveFiltro; f.limite = 50; }
  // filtros
  const base = cobBase();
  $('#cobSeg').innerHTML = segHTML([{ k: 'all', l: 'TODOS', n: base.length }].concat(['a_vencer', 'em_aberto', 'pago', 'vencido'].map(k => ({ k, l: ST_PARC[k].l.toUpperCase(), cor: ST_PARC[k].c, n: base.filter(p => effStatus(p) === k).length }))), f.st, 'data-cst');
  $$('#cobViews [data-cview]').forEach(b => { b.classList.toggle('on', b.dataset.cview === f.view); b.setAttribute('aria-pressed', b.dataset.cview === f.view); });
  $('#cobCliente').innerHTML = '<option value="">TODOS OS CLIENTES</option>' + S.clientes.slice().sort((a, b) => cmpTxt(a.nome, b.nome)).map(c => `<option value="${c.id}" ${c.id === f.cli ? 'selected' : ''}>${esc(c.nome)}</option>`).join('');
  const meses = [...new Set(S.parcelas.map(p => p.vencimento.slice(0, 7)))].sort();
  $('#cobMes').innerHTML = '<option value="">TODOS OS MESES</option>' + meses.map(m => `<option value="${m}" ${m === f.mes ? 'selected' : ''}>${nomeMes(m)}</option>`).join('');
  $('#cobDia').innerHTML = f.dia ? `<button type="button" class="fin-dia" data-limpar-dia aria-label="Remover filtro do dia ${fmtDate(f.dia)}">VENCIMENTO ${fmtDate(f.dia)} <span aria-hidden="true">✕</span></button>` : '';
  // totais
  const l = cobLista();
  const soma = arr => arr.reduce((s, p) => s + num(p.valor), 0);
  $('#cobTot').innerHTML = `${l.length} PARCELA${l.length === 1 ? '' : 'S'} · TOTAL ${brl(soma(l))} · RECEBIDO ${brl(soma(l.filter(p => p.status === 'pago')))} · <span class="bad">VENCIDO ${brl(soma(l.filter(p => effStatus(p) === 'vencido')))}</span>`;
  const box = $('#cobView');
  if (f.view === 'kanban') box.innerHTML = cobKanban(l);
  else if (f.view === 'calendario') box.innerHTML = cobCalendario();
  else box.innerHTML = cobTabela(l);
  if (f.view === 'lista') cabecalho(COB_COLS, S.cob, '#cobHead', '#cobSortBar');
}
const COB_COLS = [
  { k: 'cliente', l: 'Cliente', cls: 'c-cli' }, { k: 'parcela', l: 'Parcela' }, { k: 'competencia', l: 'Competência' }, { k: 'vencimento', l: 'Vencimento' },
  { k: 'valor', l: 'Valor', cls: 'r' }, { k: 'status', l: 'Status' }, { k: 'pago', l: 'Pago em' }, { k: 'acoes', l: '', sort: false },
];
function cobTabela(todas) {
  const l = todas.slice(0, S.cob.limite), resto = todas.length - l.length;
  return `<div class="cl-sortbar fin-sortbar" id="cobSortBar" role="group" aria-label="Ordenar lista"></div>
  <div class="tc-tbl"><table class="fin-tbl"><thead><tr id="cobHead"></tr></thead><tbody>${l.length ? l.map(p => {
    const c = cliById(p.cliente_id), st = ST_PARC[effStatus(p)];
    return `<tr data-pid="${p.id}" tabindex="0" aria-label="Parcela ${parcRot(p)} de ${esc(c.nome)}">
      <td class="c-cli">${cliNome(c)}</td><td data-l="PARCELA" class="mono">${parcRot(p)}</td><td data-l="COMPETÊNCIA" class="mono">${competencia(compDe(p) + '-01')}</td>
      <td data-l="VENCIMENTO" class="mono">${fmtDate(p.vencimento)}</td><td data-l="VALOR" class="r">${brlR(p.valor)}</td><td data-l="STATUS">${chip(st.l, st.c)}</td>
      <td data-l="PAGO EM" class="mono">${p.pago_em && p.status === 'pago' ? fmtDate(p.pago_em) : '—'}</td>
      <td class="fin-acts">${p.status !== 'pago' ? `<button type="button" class="vc-btn fin-ok" data-baixar="${p.id}">Baixar</button>` : ''}<button type="button" class="vc-btn" data-detalhe="${p.id}">Detalhes</button></td></tr>`;
  }).join('') : '<tr><td colspan="8" class="empty">Nenhuma parcela com esses filtros.</td></tr>'}</tbody></table></div>
  ${resto > 0 ? `<div class="tc-more"><button type="button" class="vc-btn" data-cob-mais>CARREGAR MAIS (${resto})</button></div>` : ''}`;
}
function cobKanban(l) {
  const cols = S.cob.st === 'all' ? ORDEM_ST : [S.cob.st];
  return `<div class="fin-kanban">${cols.map(k => {
    const st = ST_PARC[k], it = l.filter(p => effStatus(p) === k);
    return `<section class="fin-col" style="--c:${st.c}" aria-label="${st.l}"><header><b>${st.l}</b><span class="is-mono">${it.length} · ${brl(it.reduce((s, p) => s + num(p.valor), 0))}</span></header><div class="fin-col-b">${it.length ? it.map(p => {
      const c = cliById(p.cliente_id);
      return `<button type="button" class="fin-card" data-detalhe="${p.id}"><b>${esc(c.nome)}</b><span class="is-mono">${parcRot(p)} · ${fmtDate(p.vencimento)}</span><span class="fin-money">${brl(p.valor)}</span></button>`;
    }).join('') : '<p class="empty">—</p>'}</div></section>`;
  }).join('')}</div>`;
}
function cobCalendario() {
  const ym = S.cob.mes || thisMonth(), [y, m] = ym.split('-').map(Number);
  const l = S.parcelas.filter(p => (!S.cob.cli || p.cliente_id === S.cob.cli) && (S.cob.st === 'all' || effStatus(p) === S.cob.st) && p.vencimento.startsWith(ym));
  const first = new Date(y, m - 1, 1).getDay(), dias = new Date(y, m, 0).getDate();
  const doDia = iso => l.filter(p => p.vencimento === iso).sort((a, b) => ST_PARC[effStatus(a)].o - ST_PARC[effStatus(b)].o);
  const item = p => { const st = ST_PARC[effStatus(p)]; return `<button type="button" class="fin-ev" style="border-left-color:${st.c}" data-detalhe="${p.id}" title="${esc(cliById(p.cliente_id).nome)} · ${brl(p.valor)} · ${st.l}"><span class="ev-n">${esc(cliById(p.cliente_id).nome)}</span><span class="fin-money ev-v">${brl(p.valor)}</span></button>`; };
  let grid = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'].map(d => `<div class="fin-dow">${d}</div>`).join('');
  for (let i = 0; i < first; i++) grid += '<div class="fin-day out"></div>';
  let agenda = '';
  for (let d = 1; d <= dias; d++) {
    const iso = `${ym}-${pad(d)}`, ps = doDia(iso), tot = ps.reduce((s, p) => s + num(p.valor), 0);
    grid += `<div class="fin-day ${iso === today() ? 'hoje' : ''}"><b>${d}</b>${ps.slice(0, 3).map(item).join('')}${ps.length > 3 ? `<button type="button" class="fin-mais" data-dia="${iso}">+${ps.length - 3} mais</button>` : ''}${ps.length ? `<span class="fin-dtot">${brl(tot)}</span>` : ''}</div>`;
    if (ps.length) agenda += `<div class="fin-ag ${iso === today() ? 'hoje' : ''}"><div class="fin-ag-h"><b>${new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</b><span class="is-mono">${ps.length} · ${brl(tot)}</span></div>${ps.map(item).join('')}</div>`;
  }
  const resto = (7 - ((first + dias) % 7)) % 7; for (let i = 0; i < resto; i++) grid += '<div class="fin-day out"></div>';
  return `<div class="fin-calh">${S.cob.mes ? `<button type="button" class="vc-icon" data-calnav="-1" aria-label="Mês anterior">${ico('voltar')}</button>` : ''}<b>${monthLabel(ym).replace(/^./, x => x.toUpperCase())}</b>${S.cob.mes ? `<button type="button" class="vc-icon" data-calnav="1" aria-label="Próximo mês" style="transform:scaleX(-1)">${ico('voltar')}</button>` : '<span class="is-mono fin-aviso">ESCOLHA UM MÊS NO FILTRO PARA NAVEGAR</span>'}</div>
    <div class="fin-cal">${grid}</div><div class="fin-agenda">${agenda || '<p class="empty">Nenhuma parcela neste mês.</p>'}</div>`;
}

// eventos da tela de Cobranças
const cobTela = $('[data-name="Cobranças"]');
cobTela.addEventListener('click', e => {
  const t = e.target;
  const st = t.closest('[data-cst]'); if (st) { S.cob.st = st.dataset.cst; return renderCobrancas(); }
  const vw = t.closest('[data-cview]'); if (vw) { S.cob.view = vw.dataset.cview; return renderCobrancas(); }
  if (t.closest('[data-limpar-dia]')) { S.cob.dia = null; return renderCobrancas(); }
  const nav = t.closest('[data-calnav]'); if (nav) { S.cob.mes = shiftMonth(S.cob.mes, +nav.dataset.calnav); return renderCobrancas(); }
  const dia = t.closest('[data-dia]'); if (dia) { Object.assign(S.cob, { dia: dia.dataset.dia, view: 'lista', mes: dia.dataset.dia.slice(0, 7) }); return renderCobrancas(); }
  const so = t.closest('[data-sort]'); if (so) { alternaSort(S.cob, so.dataset.sort); renderCobrancas(); $(`#cobHead [data-sort="${so.dataset.sort}"]`)?.focus(); return; }
  const bx = t.closest('[data-baixar]'); if (bx) return baixaParcela(S.parcelas.find(p => p.id === bx.dataset.baixar), bx);
  const dt = t.closest('[data-detalhe]'); if (dt) return detalheParcela(S.parcelas.find(p => p.id === dt.dataset.detalhe), dt);
  const tr = t.closest('tr[data-pid]'); if (tr) return detalheParcela(S.parcelas.find(p => p.id === tr.dataset.pid), tr);
  if (t.closest('[data-reload-cob]')) return refresh('Lista recarregada.');
  if (t.closest('[data-cob-mais]')) { S.cob.limite += 50; return renderCobrancas(); }
});
cobTela.addEventListener('keydown', e => { const tr = e.target.closest('tr[data-pid]'); if (tr && e.target === tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); detalheParcela(S.parcelas.find(p => p.id === tr.dataset.pid), tr); } });
$('#cobCliente').addEventListener('change', e => { S.cob.cli = e.target.value; renderCobrancas(); });
$('#cobMes').addEventListener('change', e => { S.cob.mes = e.target.value; S.cob.dia = null; renderCobrancas(); });

function resumoParcela(p) {
  const c = cliById(p.cliente_id);
  return [`Cliente: ${c.nome} (${fmtCnpj(c.cnpj)})`, `Parcela: ${parcRot(p)} · competência ${competencia(compDe(p) + '-01')}`, `Vencimento: ${fmtDate(p.vencimento)}`, `Valor: ${brl(p.valor)}`, `Status: ${ST_PARC[effStatus(p)].l}${p.status === 'pago' && p.pago_em ? ` em ${fmtDate(p.pago_em)}` : ''}`].join('\n');
}
function detalheParcela(p, origem) {
  if (!p) return;
  const c = cliById(p.cliente_id), e = effStatus(p), st = ST_PARC[e], pago = p.status === 'pago';
  const atraso = e === 'vencido' ? diasEntre(p.vencimento, today()) : pago && p.pago_em ? Math.max(0, diasEntre(p.vencimento, p.pago_em)) : 0;
  janela({
    rotulo: `PARCELA ${parcRot(p)} · ${nomeMes(compDe(p))}`, titulo: c.nome, selos: chip(st.l, st.c), origem,
    corpo: `<div class="cl-grid g-3">${campo('CNPJ', `<span class="mono">${esc(fmtCnpj(c.cnpj))}</span>`)}${campo('COMPETÊNCIA', competencia(compDe(p) + '-01'))}${campo('VENCIMENTO', fmtDate(p.vencimento))}${campo('VALOR', brl(p.valor))}${campo('PAGO EM', pago && p.pago_em ? fmtDate(p.pago_em) : '—')}${campo('DIAS EM ATRASO', atraso ? `${atraso} dia${atraso === 1 ? '' : 's'}` : '—')}</div>
      ${pago && (p.pago_valor != null || p.forma_pagamento) ? `<p class="cl-nota">Baixa: ${p.pago_valor != null ? `<b>${brl(p.pago_valor)}</b>` : ''}${p.forma_pagamento ? ` via <b>${esc(p.forma_pagamento)}</b>` : ''}.</p>` : ''}`,
    acoes: [
      { label: 'Excluir', cls: 'fin-del', esquerda: true, onClick: () => confirmDel('Excluir esta parcela?') ? run(sb.from('parcelas').delete().eq('id', p.id), 'Parcela excluída.') : false },
      ...(pago ? [{ label: 'Desfazer baixa', onClick: () => run(sb.from('parcelas').update({ status: 'a_vencer', pago_em: null, pago_valor: null, forma_pagamento: null }).eq('id', p.id), 'Baixa desfeita.') }] : []),
      { label: 'Copiar resumo', onClick: async () => { await copiarComAviso(resumoParcela(p), 'Resumo copiado.'); return false; } },
      ...(!pago ? [{ label: 'Registrar pagamento', cls: 'primary', onClick: d => { d.close(); baixaParcela(p, origem); } }] : []),
    ],
  });
}
function baixaParcela(p, origem) {
  if (!p) return;
  const c = cliById(p.cliente_id);
  janela({
    rotulo: `BAIXA MANUAL · PARCELA ${parcRot(p)}`, titulo: c.nome, selos: chip(ST_PARC[effStatus(p)].l, ST_PARC[effStatus(p)].c), origem,
    corpo: `<form class="md-form g2" onsubmit="return false">
      <label class="field">DATA DO PAGAMENTO *<input name="data" type="date" required value="${today()}" max="${today()}"></label>
      <label class="field">VALOR PAGO (R$) *<input name="valor" type="number" step="0.01" min="0.01" required value="${num(p.valor).toFixed(2)}"></label>
      <label class="field full">FORMA DE PAGAMENTO *<select name="forma" required><option value="">Selecione…</option>${FORMAS.map(fp => `<option ${c.pagamento_meio === fp ? 'selected' : ''}>${fp}</option>`).join('')}</select></label>
      <p class="md-hint full">Valor da parcela: ${brl(p.valor)} · vencimento ${fmtDate(p.vencimento)}</p>
      <div class="md-err full" role="alert"></div></form>`,
    acoes: [{ label: 'Cancelar' }, {
      label: 'Registrar pagamento', cls: 'primary', onClick: async d => {
        const f = Object.fromEntries(new FormData($('form', d)).entries()), v = parseMoney(f.valor), err = [];
        if (!f.data) err.push('Informe a data do pagamento.'); else if (f.data > today()) err.push('A data do pagamento não pode ser futura.');
        if (!(v > 0)) err.push('Informe o valor pago.');
        if (!f.forma) err.push('Escolha a forma de pagamento.');
        if (!erroForm(d, err)) return false;
        return run(sb.from('parcelas').update({ status: 'pago', pago_em: f.data, pago_valor: v, forma_pagamento: f.forma }).eq('id', p.id), `Pagamento registrado para ${c.nome}.`);
      }
    }],
  });
}
function novaParcela() {
  const prox = shiftMonth(thisMonth(), 1);
  const d = janela({
    rotulo: 'COBRANÇAS', titulo: 'Nova parcela', origem: $('#cobNew'),
    corpo: `<form class="md-form g2" onsubmit="return false">
      <label class="field full">CLIENTE *<select name="cliente_id" required><option value="">Selecione…</option>${S.clientes.slice().sort((a, b) => cmpTxt(a.nome, b.nome)).map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></label>
      <label class="field">COMPETÊNCIA *<input name="competencia" type="month" required value="${prox}"></label>
      <label class="field">VENCIMENTO *<input name="vencimento" type="date" required value="${prox}-10"></label>
      <label class="field">VALOR (R$) *<input name="valor" type="number" step="0.01" min="0.01" required></label>
      <label class="field">Nº DA PARCELA<input name="numero" type="number" min="1" max="12" value="1"></label>
      <div class="md-err full" role="alert"></div></form>`,
    acoes: [{ label: 'Cancelar' }, {
      label: 'Criar parcela', cls: 'primary', onClick: async d => {
        const f = Object.fromEntries(new FormData($('form', d)).entries()), v = parseMoney(f.valor), n = parseInt(f.numero) || 1, err = [];
        if (!f.cliente_id) err.push('Escolha o cliente.');
        if (!f.competencia) err.push('Informe a competência.');
        if (!f.vencimento) err.push('Informe o vencimento.');
        if (!(v > 0)) err.push('O valor precisa ser maior que zero.');
        if (n < 1 || n > 12) err.push('O nº da parcela vai de 1 a 12.');
        if (!erroForm(d, err)) return false;
        const c = cliById(f.cliente_id);
        const { error } = await sb.from('parcelas').insert({ cliente_id: f.cliente_id, numero: n, total: c.prazo_meses || 12, competencia: f.competencia + '-01', vencimento: f.vencimento, valor: v, status: 'a_vencer' });
        if (error) { fail(error); return false; }
        Object.assign(S.cob, { mes: f.vencimento.slice(0, 7), dia: null, cli: '', st: 'all' });
        await refresh(`Parcela criada para ${c.nome}.`);
      }
    }],
  });
  const form = $('form', d), sel = $('[name=cliente_id]', form), comp = $('[name=competencia]', form);
  const preenche = () => {
    const c = S.clientes.find(x => x.id === sel.value); if (!c) return;
    $('[name=valor]', form).value = num(c.valor_parcela).toFixed(2);
    const diaV = c.inicio_contrato ? +c.inicio_contrato.slice(8) : 10, [yy, mm] = comp.value.split('-').map(Number);
    if (comp.value) $('[name=vencimento]', form).value = `${comp.value}-${pad(Math.min(diaV, new Date(yy, mm, 0).getDate()))}`;
    const usados = S.parcelas.filter(p => p.cliente_id === c.id).map(p => p.numero);
    $('[name=numero]', form).value = Math.min(12, (usados.length ? Math.max(...usados) : 0) + 1);
  };
  sel.onchange = preenche; comp.onchange = preenche;
}
$('#cobNew').onclick = () => novaParcela();
$('#cobExport').onclick = () => downloadXlsx(`cobrancas-${S.cob.mes || 'todos-os-meses'}.xlsx`, ['Cliente', 'CNPJ', 'Parcela', 'Competência', 'Vencimento', 'Valor (R$)', 'Status', 'Pago em'],
  cobLista().map(p => { const c = cliById(p.cliente_id); return [c.nome, fmtCnpj(c.cnpj), parcRot(p), competencia(compDe(p) + '-01'), fmtDate(p.vencimento), num(p.valor), ST_PARC[effStatus(p)].l, p.status === 'pago' && p.pago_em ? fmtDate(p.pago_em) : '']; })).catch(fail);

/* ====================== TENTATIVAS DE CONTATO (dashboard 03A) ====================== */
// Cores fixas desta tela (iguais em todos os blocos)
const CANAIS = [
  { k: 'ligacao', l: 'TELEFONE', n: 'Telefone', c: 'var(--is-acc)', ic: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>' },
  { k: 'whatsapp', l: 'WHATSAPP', n: 'WhatsApp', c: 'var(--is-wa)', ic: '<path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 10c0 3 2 5 5 5l1-1.5-2-1-1 1c-1-.5-1.5-1-2-2l1-1-1-2z"/>' },
  { k: 'email', l: 'E-MAIL', n: 'E-mail', c: 'var(--is-violet)', ic: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>' },
];
const RESULTADOS = [
  { k: 'sem_resposta', l: 'Sem resposta', curto: 'SEM RESP.', c: 'var(--is-bad)' },
  { k: 'falou_com_cliente', l: 'Falou com cliente', curto: 'FALOU', c: 'var(--is-acc)' },
  { k: 'promessa_pagamento', l: 'Promessa de pagamento', curto: 'PROMESSA', c: 'var(--is-cy)' },
  { k: 'retornar_depois', l: 'Retornar depois', curto: 'RETORNAR', c: 'var(--is-warn)' },
];
const canalDe = k => CANAIS.find(c => c.k === k) || CANAIS[0];
const resDe = k => RESULTADOS.find(r => r.k === k) || RESULTADOS[0];
const HORA_INI = 8, HORA_FIM = 18; // horário de operação da curva por hora
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dia = t => isoDate(new Date(t.created_at));
const pctOuTraco = (a, b) => (b ? pctBR((a / b) * 100) : '—');
const alfa = (cor, a) => `color-mix(in srgb,${cor} ${Math.round(Math.min(1, a) * 100)}%,transparent)`;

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
      <div class="h"><span class="t">${icoCanal('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>', 'var(--is-ink2)')}TOTAL</span>${chipVar(d.variacaoTotal, per.antTxt)}</div>
      <div class="tc-vrow"><span class="v">${T}</span><span>tentativas</span></div>
      ${sparkSVG(d.serieTotal, 'var(--is-ink2)', 'tsp3')}
      <div class="tc-kf"><div><span class="is-mono">TAXA DE CONTATO</span><b>${pctOuTraco(d.contato, T)}</b></div><div><span class="is-mono">POR CLIENTE</span><b>${d.clientes ? (T / d.clientes).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—'}</b></div></div>
    </article>`;

  // Rosca de canais
  const C = 2 * Math.PI * 15.9; let off = 0;
  const donut = `<circle cx="21" cy="21" r="15.9" fill="none" stroke-width="4.5" style="stroke:var(--is-track)"/><circle cx="21" cy="21" r="19.6" fill="none" stroke-width=".3" stroke-dasharray=".6 1.4" style="stroke:var(--is-line)"/>` +
    (T ? d.porCanal.filter(c => c.total).map(c => { const len = (c.total / T) * C; const s = `<circle cx="21" cy="21" r="15.9" fill="none" stroke-width="4.5" stroke-dasharray="${Math.max(len - 0.7, 0)} ${C}" stroke-dashoffset="${-off}" style="stroke:${c.c}"/>`; off += len; return s; }).join('') : '');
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
const ST_ACO = { ofertado: { l: 'Acordo ofertado', c: 'var(--is-warn)', o: 0 }, pago: { l: 'Acordo pago', c: 'var(--is-cy)', o: 1 }, rejeitado: { l: 'Rejeitado', c: 'var(--is-bad)', o: 2 } };
const DESCONTO_MAX = 50, PARCELAS_MAX = 12;
const acoCod = a => '#AC-' + String(a.codigo ?? 0).padStart(4, '0');
const acoCrono = a => a.acordo_parcelas.slice().sort((x, y) => (y.entrada - x.entrada) || x.numero - y.numero);
const acoNumParc = a => a.numero_parcelas || a.acordo_parcelas.filter(p => !p.entrada).length;
const acoEntrada = a => num(a.entrada) || num(a.acordo_parcelas.find(p => p.entrada)?.valor);
const acoParcLabel = a => `${acoEntrada(a) ? 'Entrada + ' : ''}${acoNumParc(a)}×`;
S.aco = { st: 'all', q: '', sort: 'data', dir: -1 };

function acoLista() {
  const f = S.aco, q = norm(f.q);
  const base = S.acordos.filter(a => !q || norm(cliById(a.cliente_id).nome).includes(q));
  const l = base.filter(a => f.st === 'all' || a.status === f.st);
  const prog = a => { const c = a.acordo_parcelas; return c.length ? c.filter(p => p.status === 'pago').length / c.length : 0; };
  l.sort((a, b) => {
    switch (f.sort) {
      case 'cliente': return cmpTxt(cliById(a.cliente_id).nome, cliById(b.cliente_id).nome) * f.dir;
      case 'valor': return (num(a.valor_total) - num(b.valor_total)) * f.dir;
      case 'parcelas': return (prog(a) - prog(b)) * f.dir || (acoNumParc(a) - acoNumParc(b)) * f.dir;
      case 'status': return (ST_ACO[a.status].o - ST_ACO[b.status].o) * f.dir || b.created_at.localeCompare(a.created_at);
      default: return a.created_at.localeCompare(b.created_at) * f.dir;
    }
  });
  return { base, l };
}
const ACO_COLS = [{ k: 'cliente', l: 'Cliente', cls: 'c-cli' }, { k: 'valor', l: 'Valor', cls: 'r' }, { k: 'parcelas', l: 'Parcelas' }, { k: 'status', l: 'Status' }];
function renderAcordos() {
  const { base, l } = acoLista();
  $('#acoSeg').innerHTML = segHTML([{ k: 'all', l: 'TODOS', n: base.length }].concat(Object.entries(ST_ACO).map(([k, s]) => ({ k, l: s.l.toUpperCase(), cor: s.c, n: base.filter(a => a.status === k).length }))), S.aco.st, 'data-ast');
  $('#acoCount').textContent = `${l.length} ACORDO${l.length === 1 ? '' : 'S'} · ${brl(l.reduce((s, a) => s + num(a.valor_total), 0))}`;
  cabecalho(ACO_COLS, S.aco, '#acoHead', '#acoSortBar');
  $('#acoBody').innerHTML = l.length ? l.map(a => {
    const c = cliById(a.cliente_id), st = ST_ACO[a.status], cr = a.acordo_parcelas, pagas = cr.filter(p => p.status === 'pago').length;
    return `<tr data-aid="${a.id}" tabindex="0" class="${S.selAcordo === a.id ? 'sel' : ''}" aria-label="Acordo ${acoCod(a)} de ${esc(c.nome)}">
      <td class="c-cli"><b class="fin-nome">${esc(c.nome)}</b><span class="fin-cnpj">${acoCod(a)} · ${fmtDate(a.created_at)}</span></td>
      <td data-l="VALOR" class="r"><span class="fin-cel">${brlR(a.valor_total)}${num(a.desconto_percentual) > 0 ? `<span class="fin-sub">−${fmtPct(a.desconto_percentual)} de ${brl(a.divida_original)}</span>` : ''}</span></td>
      <td data-l="PARCELAS"><span class="fin-cel"><span class="mono">${acoParcLabel(a)}</span>${a.status !== 'rejeitado' && cr.length ? `<span class="fin-prog" role="img" aria-label="${pagas} de ${cr.length} pagas"><i style="width:${(pagas / cr.length) * 100}%"></i></span><span class="fin-sub">${pagas}/${cr.length} pagas</span>` : ''}</span></td>
      <td data-l="STATUS">${chip(st.l, st.c)}</td></tr>`;
  }).join('') : '<tr><td colspan="4" class="empty">Nenhum acordo com esses filtros.</td></tr>';
  renderAcordoDetalhe();
}
function renderAcordoDetalhe() {
  const box = $('#acoDetail'), a = S.acordos.find(x => x.id === S.selAcordo);
  if (!a) { box.innerHTML = `<div class="ac-vazio">${ico('acordos')}<p>Selecione um acordo para ver as parcelas.</p></div>`; return; }
  const c = cliById(a.cliente_id), st = ST_ACO[a.status], n = acoNumParc(a), ent = acoEntrada(a);
  const desc = num(a.desconto_percentual), div = num(a.divida_original) || num(a.valor_total);
  const parcVal = a.acordo_parcelas.find(p => !p.entrada)?.valor;
  const originais = (a.parcelas_originais || []).map(id => S.parcelas.find(p => p.id === id)).filter(Boolean);
  const situ = p => p.status === 'pago' ? chip('Pago', 'var(--is-cy)') : p.status === 'cancelada' ? chip('Cancelada', 'var(--is-mut)') : chip(p.vencimento < today() ? 'Atrasada' : 'Aguardando', p.vencimento < today() ? 'var(--is-bad)' : 'var(--is-warn)');
  box.innerHTML = `
    <div class="ac-h"><span class="is-mono">MOD/02 · CONDIÇÕES · ${acoCod(a)}</span><h2>${esc(c.nome)}</h2>${chip(st.l, st.c)}</div>
    <div class="cl-grid g-2">
      ${campo('DÍVIDA ORIGINAL', brl(div))}${campo('DESCONTO', desc ? `${fmtPct(desc)} (−${brl(div - num(a.valor_total))})` : 'Sem desconto')}
      ${campo('VALOR NEGOCIADO', brl(a.valor_total))}${campo('ENTRADA', ent ? brl(ent) : 'Sem entrada')}
      ${campo('PARCELAMENTO', parcVal != null ? `${n}× de ${brl(parcVal)}` : `${n}×`)}${a.status === 'ofertado' ? campo('VÁLIDA ATÉ', fmtDate(a.validade)) : campo('OFERTADO EM', fmtDate(a.created_at))}
    </div>
    ${a.status === 'rejeitado' && a.motivo_recusa ? `<div class="ac-recusa"><small class="is-mono">MOTIVO DA RECUSA</small><p>${esc(a.motivo_recusa)}</p></div>` : ''}
    <h3 class="cl-bloco is-mono">PARCELAS ORIGINAIS NEGOCIADAS</h3>
    ${originais.length ? `<div class="tc-tbl"><table class="ac-mini"><thead><tr><th>COMPETÊNCIA</th><th>VENC. ORIGINAL</th><th class="r">VALOR</th></tr></thead><tbody>${originais.map(p => `<tr><td class="mono">${competencia(compDe(p) + '-01')}</td><td class="mono">${fmtDate(p.vencimento)}</td><td class="r">${brlR(p.valor)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="fin-sub">Não informadas neste acordo.</p>'}
    <h3 class="cl-bloco is-mono">CRONOGRAMA DO ACORDO</h3>
    <div class="tc-tbl"><table class="ac-mini"><thead><tr><th>Nº</th><th>VENC.</th><th class="r">VALOR (R$)</th><th>SITUAÇÃO</th></tr></thead><tbody>${acoCrono(a).map(p => `<tr><td class="mono">${p.entrada ? 'Entrada' : `${p.numero}/${n}`}</td><td class="mono" title="${fmtDate(p.status === 'pago' && p.pago_em ? p.pago_em : p.vencimento)}">${fmtDate(p.status === 'pago' && p.pago_em ? p.pago_em : p.vencimento).replace(/\/(\d{2})(\d{2})$/, '/$2')}</td><td class="r"><span class="fin-money">${brl(p.valor).replace('R$', '').trim()}</span></td><td>${situ(p)}${a.status === 'ofertado' && p.status !== 'pago' && p.status !== 'cancelada' ? ` <button type="button" class="ac-bx" data-appay="${p.id}" title="Registrar pagamento desta parcela" aria-label="Registrar pagamento desta parcela">${ico('sucesso')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
    <p class="fin-sub ac-rod">Ofertado por ${esc(a.criado_por || 'operador não informado')} em ${fmtDate(a.created_at)}.</p>
    ${a.status === 'ofertado' ? `<div class="ac-acoes"><button type="button" class="vc-btn" data-aco="copiar">${ico('copiar')}<span>Copiar proposta</span></button><button type="button" class="vc-btn fin-del" data-aco="rejeitar">Marcar como rejeitado</button><button type="button" class="vc-btn primary" data-aco="pago">Marcar como pago</button></div>` : ''}
    <button type="button" class="ac-excluir" data-aco="excluir">Excluir acordo</button>`;
}
function textoProposta(a) {
  const c = cliById(a.cliente_id), n = acoNumParc(a);
  return [`Proposta de acordo · ${c.nome} (${fmtCnpj(c.cnpj)})`, `Dívida original: ${brl(num(a.divida_original) || a.valor_total)}`, `Desconto: ${fmtPct(a.desconto_percentual)}`, `Valor negociado: ${brl(a.valor_total)}`,
    ...acoCrono(a).map(p => p.entrada ? `Entrada: ${brl(p.valor)} em ${fmtDate(p.vencimento)}` : `Parcela ${p.numero}/${n}: ${brl(p.valor)} em ${fmtDate(p.vencimento)}`),
    `Proposta válida até ${fmtDate(a.validade)}.`].join('\n');
}
const acoTela = $('[data-name="Acordos"]');
function selecionaAcordo(id) {
  S.selAcordo = id; renderAcordos();
  if (matchMedia('(max-width: 1180px)').matches) $('#acoDetail').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
acoTela.addEventListener('click', async e => {
  const t = e.target;
  const st = t.closest('[data-ast]'); if (st) { S.aco.st = st.dataset.ast; return renderAcordos(); }
  const so = t.closest('[data-sort]'); if (so) { alternaSort(S.aco, so.dataset.sort); renderAcordos(); $(`#acoHead [data-sort="${so.dataset.sort}"]`)?.focus(); return; }
  const tr = t.closest('tr[data-aid]'); if (tr) return selecionaAcordo(tr.dataset.aid);
  const a = S.acordos.find(x => x.id === S.selAcordo); if (!a) return;
  const pay = t.closest('[data-appay]');
  if (pay) {
    await run(sb.from('acordo_parcelas').update({ status: 'pago', pago_em: today() }).eq('id', pay.dataset.appay), 'Parcela do acordo baixada.');
    const ac = S.acordos.find(x => x.id === a.id);
    if (ac && ac.status === 'ofertado' && ac.acordo_parcelas.every(p => p.status === 'pago')) quitarAcordo(ac, true);
    return;
  }
  const ac = t.closest('[data-aco]')?.dataset.aco; if (!ac) return;
  const c = cliById(a.cliente_id);
  if (ac === 'copiar') return copiarComAviso(textoProposta(a), 'Proposta copiada.');
  if (ac === 'pago') return quitarAcordo(a);
  if (ac === 'excluir') { if (confirmDel(`Excluir o acordo ${acoCod(a)} de ${c.nome}?`)) { S.selAcordo = null; run(sb.from('acordos').delete().eq('id', a.id), 'Acordo excluído.'); } return; }
  if (ac === 'rejeitar') janela({
    rotulo: `ACORDO ${acoCod(a)}`, titulo: 'Marcar como rejeitado', selos: chip(c.nome, 'var(--is-mut)'), origem: t.closest('button'),
    corpo: `<form class="md-form" onsubmit="return false"><label class="field full">MOTIVO DA RECUSA *<textarea name="motivo" rows="4" placeholder="Ex.: cliente pediu prazo maior"></textarea></label><div class="md-err" role="alert"></div></form>`,
    acoes: [{ label: 'Cancelar' }, { label: 'Marcar como rejeitado', cls: 'primary', onClick: async d => {
      const motivo = $('[name=motivo]', d).value.trim();
      if (!erroForm(d, motivo ? [] : ['Informe o motivo da recusa.'])) return false;
      const { error } = await sb.from('acordos').update({ status: 'rejeitado', motivo_recusa: motivo }).eq('id', a.id);
      if (error) { fail(error); return false; }
      return run(sb.from('acordo_parcelas').update({ status: 'cancelada' }).eq('acordo_id', a.id).neq('status', 'pago'), `Acordo de ${c.nome} marcado como rejeitado.`);
    } }],
  });
});
acoTela.addEventListener('keydown', e => { const tr = e.target.closest('tr[data-aid]'); if (tr && e.target === tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selecionaAcordo(tr.dataset.aid); } });
$('#acoSearch').addEventListener('input', e => { S.aco.q = e.target.value; renderAcordos(); });

// Quitar: acordo pago, cronograma pago e as parcelas originais baixadas como "Acordo #AC-…"
async function quitarAcordo(a, automatico = false) {
  const c = cliById(a.cliente_id);
  if (!automatico && !confirm(`Marcar o acordo ${acoCod(a)} de ${c.nome} como pago (quitado)?\n\nAs parcelas do acordo e as parcelas originais negociadas serão baixadas com a data de hoje.`)) return;
  const hj = today();
  const r1 = await sb.from('acordo_parcelas').update({ status: 'pago', pago_em: hj }).eq('acordo_id', a.id).neq('status', 'pago');
  if (r1.error) return fail(r1.error);
  if ((a.parcelas_originais || []).length) {
    const r2 = await sb.from('parcelas').update({ status: 'pago', pago_em: hj, forma_pagamento: `Acordo ${acoCod(a)}` }).in('id', a.parcelas_originais).neq('status', 'pago');
    if (r2.error) return fail(r2.error);
  }
  return run(sb.from('acordos').update({ status: 'pago' }).eq('id', a.id), `Acordo de ${c.nome} marcado como pago.`);
}

function ofertarAcordo() {
  const elegiveis = S.clientes.filter(c => vencidasDe(c.id).length && !S.acordos.some(a => a.cliente_id === c.id && a.status === 'ofertado')).sort((a, b) => cmpTxt(a.nome, b.nome));
  const d = janela({
    rotulo: 'ACORDOS', titulo: 'Ofertar acordo', largo: true, origem: $('#acoNew'),
    corpo: `<div class="md-split"><form class="md-form g2" onsubmit="return false">
      <label class="field full">CLIENTE INADIMPLENTE *<select name="cliente_id"><option value="">${elegiveis.length ? 'Selecione…' : 'Nenhum cliente com parcelas vencidas sem acordo em aberto'}</option>${elegiveis.map(c => { const n = vencidasDe(c.id).length; return `<option value="${c.id}">${esc(c.nome)} · ${n} parcela${n > 1 ? 's' : ''}</option>`; }).join('')}</select></label>
      <fieldset class="field full ac-venc"><legend>PARCELAS VENCIDAS</legend><div id="acVenc"><p class="fin-sub">Escolha o cliente.</p></div></fieldset>
      <label class="field">DESCONTO (%)<input name="desconto" type="number" min="0" max="${DESCONTO_MAX}" step="0.5" value="0"></label>
      <label class="field">ENTRADA (R$)<input name="entrada" type="number" min="0" step="0.01" value="0"></label>
      <label class="field">Nº DE PARCELAS<select name="n">${Array.from({ length: PARCELAS_MAX }, (_, i) => `<option value="${i + 1}" ${i === 2 ? 'selected' : ''}>${i + 1}×</option>`).join('')}</select></label>
      <label class="field">1º VENCIMENTO *<input name="venc" type="date" min="${today()}" value="${hojeMais(10)}"></label>
      <label class="field">PROPOSTA VÁLIDA ATÉ *<input name="validade" type="date" min="${today()}" value="${hojeMais(5)}"></label>
      <label class="field">OFERTADO POR<input name="operador" value="${esc(OPERADOR())}" placeholder="Seu nome"></label>
      <div class="md-err full" role="alert"></div></form>
      <aside class="md-prev" id="acPrev" aria-live="polite"></aside></div>`,
    acoes: [{ label: 'Cancelar' }, { label: 'Ofertar acordo', cls: 'primary', onClick: async d => {
      const v = calcOferta(d); if (!erroForm(d, v.erros)) return false;
      const op = $('[name=operador]', d).value.trim(); try { if (op) localStorage.setItem('cis-operador', op); } catch (e) { }
      const { data, error } = await sb.from('acordos').insert({ cliente_id: v.cliente.id, status: 'ofertado', valor_total: v.negociado, divida_original: v.divida, desconto_percentual: v.desc, entrada: v.entrada, numero_parcelas: v.n, primeiro_vencimento: v.venc, validade: v.validade, criado_por: op || null, parcelas_originais: v.sel.map(p => p.id) }).select().single();
      if (error) { fail(error); return false; }
      const { error: e2 } = await sb.from('acordo_parcelas').insert(v.crono.map(p => ({ acordo_id: data.id, numero: p.numero, valor: p.valor, vencimento: p.venc, status: 'pendente', entrada: p.entrada })));
      if (e2) { fail(e2); return false; }
      S.selAcordo = data.id; S.aco.st = 'all';
      await refresh(`Acordo ofertado para ${v.cliente.nome}.`);
    } }],
  });
  const form = $('form', d);
  const atualiza = () => {
    const sel = $('[name=cliente_id]', form).value;
    if (form.dataset.cli !== sel) {
      form.dataset.cli = sel;
      const vs = sel ? vencidasDe(sel).sort((a, b) => a.vencimento.localeCompare(b.vencimento)) : [];
      $('#acVenc', d).innerHTML = vs.length ? vs.map(p => `<label class="field check ac-chk"><input type="checkbox" name="parc" value="${p.id}" checked><span class="mono">${competencia(compDe(p) + '-01')}</span><span class="mono">${fmtDate(p.vencimento)}</span><span class="fin-money">${brl(p.valor)}</span></label>`).join('') : '<p class="fin-sub">Escolha o cliente.</p>';
    }
    const v = calcOferta(d);
    $('#acPrev', d).innerHTML = `<span class="is-mono">PRÉVIA DA PROPOSTA</span>
      <div class="prev-l"><span>Dívida selecionada</span><b>${brl(v.divida)}</b></div>
      <div class="prev-l"><span>Desconto (${fmtPct(v.desc)})</span><b>−${brl(v.divida - v.negociado)}</b></div>
      <div class="prev-l tot"><span>Valor negociado</span><b>${brl(v.negociado)}</b></div>
      <span class="is-mono" style="margin-top:14px;display:block">CRONOGRAMA</span>
      ${v.crono.length ? v.crono.map(p => `<div class="prev-l"><span>${p.entrada ? 'Entrada' : `Parcela ${p.numero}/${v.n}`} · ${fmtDate(p.venc)}</span><b>${brl(p.valor)}</b></div>`).join('') : '<p class="fin-sub">Selecione as parcelas vencidas.</p>'}`;
  };
  form.addEventListener('input', atualiza); form.addEventListener('change', atualiza); atualiza();
}
function calcOferta(d) {
  const f = $('form', d), cid = $('[name=cliente_id]', f).value, cliente = S.clientes.find(c => c.id === cid);
  const ids = $$('[name=parc]:checked', f).map(x => x.value), sel = S.parcelas.filter(p => ids.includes(p.id));
  const divida = +sel.reduce((s, p) => s + num(p.valor), 0).toFixed(2);
  const desc = Math.min(DESCONTO_MAX, Math.max(0, parseMoney($('[name=desconto]', f).value)));
  const negociado = +(divida * (1 - desc / 100)).toFixed(2);
  const entrada = Math.max(0, parseMoney($('[name=entrada]', f).value)), n = parseInt($('[name=n]', f).value) || 3;
  const venc = $('[name=venc]', f).value, validade = $('[name=validade]', f).value;
  const resto = Math.max(0, negociado - entrada), base = Math.floor((resto / n) * 100) / 100;
  const crono = negociado > 0 && venc ? [
    ...(entrada > 0 ? [{ entrada: true, numero: 0, valor: entrada, venc: hojeMais(2) }] : []),
    ...Array.from({ length: n }, (_, i) => ({ entrada: false, numero: i + 1, valor: i === n - 1 ? +(resto - base * (n - 1)).toFixed(2) : base, venc: addMonths(venc, i) })),
  ] : [];
  const erros = [];
  if (!cliente) erros.push('Escolha o cliente inadimplente.');
  else if (!sel.length) erros.push('Selecione ao menos uma parcela vencida.');
  const descIn = parseMoney($('[name=desconto]', f).value);
  if (descIn < 0 || descIn > DESCONTO_MAX) erros.push(`O desconto vai de 0 a ${DESCONTO_MAX}%.`);
  if (entrada < 0 || (negociado > 0 && entrada >= negociado)) erros.push('A entrada precisa ser menor que o valor negociado.');
  if (!venc) erros.push('Informe o 1º vencimento.'); else if (venc < today()) erros.push('O 1º vencimento não pode ser anterior a hoje.');
  if (!validade) erros.push('Informe a validade da proposta.'); else if (validade < today()) erros.push('A validade não pode ser anterior a hoje.');
  return { cliente, sel, divida, desc, negociado, entrada, n, venc, validade, crono, erros };
}
$('#acoNew').onclick = () => ofertarAcordo();

/* ====================== CANCELAMENTOS ====================== */
const TIPO_CAN = { cancelamento: { l: 'Cancelamento', c: 'var(--is-bad)' }, nao_iniciado: { l: 'Não iniciado', c: 'var(--is-violet)' } };
const ST_CAN = { nao_iniciado: { l: 'Não iniciado', c: 'var(--is-acc)' }, em_andamento: { l: 'Em andamento', c: 'var(--is-warn)' }, cancelado: { l: 'Cancelado', c: 'var(--is-cy)' } };
const PAG_CAN = { em_aberto: { l: 'Em aberto', c: 'var(--is-mut)' }, pago: { l: 'Pago', c: 'var(--is-cy)' }, nao_pago: { l: 'Não pago', c: 'var(--is-bad)' } };
S.can = { tipo: 'all', pag: 'all', q: '', sort: 'data', dir: -1 };

// Memória de cálculo: fidelidade = prazo do contrato; "Não iniciado" não tem multa
function calcCancel({ cliente, tipo, meses, mensalidade, vencidas, mesPaga }) {
  const prazo = cliente?.prazo_meses || 12;
  const restantes = Math.max(0, prazo - (meses || 0));
  const saldo = restantes * mensalidade, multa20 = +(saldo * 0.2).toFixed(2);
  const vVenc = (vencidas || 0) * mensalidade, vMes = mesPaga ? 0 : mensalidade;
  const temMulta = tipo === 'cancelamento' && restantes > 0;
  return { prazo, restantes, saldo, multa20, vVenc, vMes, temMulta, total: temMulta ? +(multa20 + vVenc + vMes).toFixed(2) : null, pendencias: +(vVenc + vMes).toFixed(2), motivoSem: tipo !== 'cancelamento' ? 'Solicitação "Não iniciado"' : 'Contrato fora do período de fidelidade' };
}
const calcDe = k => calcCancel({ cliente: cliById(k.cliente_id), tipo: k.tipo, meses: k.tempo_contrato_meses, mensalidade: num(k.valor_parcela), vencidas: k.parcelas_vencidas, mesPaga: k.parcela_mes_paga });

function canLista() {
  const f = S.can, q = norm(f.q), qd = q.replace(/\D/g, '');
  const busca = S.cancelamentos.filter(k => { const c = cliById(k.cliente_id); return !q || norm(c.nome).includes(q) || (qd.length >= 3 && String(c.cnpj || '').replace(/\D/g, '').includes(qd)); });
  const porTipo = busca.filter(k => f.pag === 'all' || k.pagamento === f.pag);
  const porPag = busca.filter(k => f.tipo === 'all' || k.tipo === f.tipo);
  const l = busca.filter(k => (f.tipo === 'all' || k.tipo === f.tipo) && (f.pag === 'all' || k.pagamento === f.pag));
  const nome = k => cliById(k.cliente_id).nome;
  l.sort((a, b) => {
    switch (f.sort) {
      case 'cliente': return cmpTxt(nome(a), nome(b)) * f.dir;
      case 'valor': return (num(a.valor_parcela) - num(b.valor_parcela)) * f.dir;
      case 'tempo': return (a.tempo_contrato_meses - b.tempo_contrato_meses) * f.dir;
      case 'tipo': return cmpTxt(TIPO_CAN[a.tipo].l, TIPO_CAN[b.tipo].l) * f.dir;
      case 'multa': return ((calcDe(a).total ?? -1) - (calcDe(b).total ?? -1)) * f.dir;
      case 'temmulta': return ((calcDe(a).temMulta ? 1 : 0) - (calcDe(b).temMulta ? 1 : 0)) * f.dir;
      case 'status': return cmpTxt(ST_CAN[a.status].l, ST_CAN[b.status].l) * f.dir;
      case 'pagamento': return cmpTxt(PAG_CAN[a.pagamento].l, PAG_CAN[b.pagamento].l) * f.dir;
      default: return (a.data_solicitacao || a.created_at).localeCompare(b.data_solicitacao || b.created_at) * f.dir || b.created_at.localeCompare(a.created_at);
    }
  });
  return { porTipo, porPag, l };
}
const CAN_COLS = [{ k: 'cliente', l: 'Nome do cliente', cls: 'c-cli' }, { k: 'valor', l: 'Valor da parcela', cls: 'r' }, { k: 'tempo', l: 'Tempo de contrato' }, { k: 'tipo', l: 'Tipo de solicitação' }, { k: 'temmulta', l: 'Tem multa' }, { k: 'multa', l: 'Valor multa', cls: 'r' }, { k: 'status', l: 'Status' }, { k: 'pagamento', l: 'Pagamento' }];
function renderCancelamentos() {
  const { porTipo, porPag, l } = canLista();
  $('#canTipoSeg').innerHTML = segHTML([{ k: 'all', l: 'TODOS', n: porTipo.length }].concat(Object.entries(TIPO_CAN).map(([k, t]) => ({ k, l: t.l.toUpperCase(), cor: t.c, n: porTipo.filter(x => x.tipo === k).length }))), S.can.tipo, 'data-ctipo');
  $('#canPagSeg').innerHTML = segHTML([{ k: 'all', l: 'TODOS PAGAMENTOS', n: porPag.length }].concat(Object.entries(PAG_CAN).map(([k, t]) => ({ k, l: t.l.toUpperCase(), cor: t.c, n: porPag.filter(x => x.pagamento === k).length }))), S.can.pag, 'data-cpag');
  $('#canCount').textContent = `${l.length} SOLICITAÇ${l.length === 1 ? 'ÃO' : 'ÕES'} · MULTAS ${brl(l.reduce((s, k) => s + (calcDe(k).total || 0), 0))}`;
  cabecalho(CAN_COLS, S.can, '#canHead', '#canSortBar');
  $('#canBody').innerHTML = l.length ? l.map(k => {
    const c = cliById(k.cliente_id), m = calcDe(k);
    return `<tr data-kid="${k.id}" tabindex="0" aria-label="Solicitação de ${esc(c.nome)}">
      <td class="c-cli">${cliNome(c)}</td><td data-l="VALOR DA PARCELA" class="r">${brlR(k.valor_parcela)}</td><td data-l="TEMPO DE CONTRATO" class="mono">${k.tempo_contrato_meses}/${m.prazo} meses</td>
      <td data-l="TIPO">${chip(TIPO_CAN[k.tipo].l, TIPO_CAN[k.tipo].c)}</td><td data-l="TEM MULTA">${m.temMulta ? chip('Sim', 'var(--is-warn)') : chip('Não', 'var(--is-mut)')}</td>
      <td data-l="VALOR MULTA" class="r">${m.temMulta ? brlR(m.total) : '<span class="fin-sub">—</span>'}</td><td data-l="STATUS">${chip(ST_CAN[k.status].l, ST_CAN[k.status].c)}</td><td data-l="PAGAMENTO">${chip(PAG_CAN[k.pagamento].l, PAG_CAN[k.pagamento].c)}</td></tr>`;
  }).join('') : '<tr><td colspan="8" class="empty">Nenhuma solicitação com esses filtros.</td></tr>';
}
function linhasMemoria(m, mensalidade, vencidas) {
  const L = [];
  if (m.temMulta) {
    L.push(['Saldo restante do contrato', `${m.restantes} ${m.restantes === 1 ? 'mês' : 'meses'} × ${brl(mensalidade)}`, m.saldo, 'info']);
    L.push(['Multa contratual', '20% do saldo restante', m.multa20]);
  } else L.push([m.motivoSem, 'Sem multa', null, 'info']);
  L.push(['Parcelas vencidas', `${vencidas || 0} × ${brl(mensalidade)}`, m.vVenc]);
  L.push(['Parcela do mês', m.vMes ? 'Não paga' : 'Paga', m.vMes]);
  L.push(m.temMulta ? ['Total da multa', '', m.total, 'tot'] : ['Pendências a receber', '', m.pendencias, 'tot']);
  return L;
}
const memoriaHTML = L => `<div class="mem">${L.map(([t, d, v, cls]) => `<div class="mem-l ${cls || ''}"><div><b>${esc(t)}</b>${d ? `<span>${esc(d)}</span>` : ''}</div><span class="fin-money">${v == null ? '—' : brl(v)}</span></div>`).join('')}</div>`;
function memoriaTexto(k) {
  const c = cliById(k.cliente_id), m = calcDe(k);
  return [`Memória de cálculo · ${c.nome} (${fmtCnpj(c.cnpj)})`, `Solicitação: ${fmtDate(k.data_solicitacao)} · ${TIPO_CAN[k.tipo].l}`, `Tempo de contrato: ${k.tempo_contrato_meses}/${m.prazo} meses`,
    ...linhasMemoria(m, num(k.valor_parcela), k.parcelas_vencidas).map(([t, d, v]) => `${t}${d ? ` (${d})` : ''}: ${v == null ? '—' : brl(v)}`)].join('\n');
}
function memoriaCancel(k, origem) {
  const c = cliById(k.cliente_id), m = calcDe(k), valor = m.temMulta ? m.total : m.pendencias;
  janela({
    rotulo: `SOLICITAÇÃO · ${fmtDate(k.data_solicitacao)}`, titulo: c.nome, origem,
    selos: chip(TIPO_CAN[k.tipo].l, TIPO_CAN[k.tipo].c) + chip(ST_CAN[k.status].l, ST_CAN[k.status].c) + chip('Pagamento: ' + PAG_CAN[k.pagamento].l, PAG_CAN[k.pagamento].c),
    corpo: `<div class="cl-grid g-3">${campo('CNPJ', `<span class="mono">${esc(fmtCnpj(c.cnpj))}</span>`)}${campo('VALOR DA PARCELA', brl(k.valor_parcela))}${campo('TEMPO DE CONTRATO', `${k.tempo_contrato_meses}/${m.prazo} meses`)}${campo('MESES RESTANTES', String(m.restantes))}${campo('PARCELAS VENCIDAS', String(k.parcelas_vencidas))}${campo('PARCELA DO MÊS', k.parcela_mes_paga ? 'Paga' : 'Não paga')}</div>
      <h3 class="cl-bloco is-mono">MEMÓRIA DE CÁLCULO</h3>${memoriaHTML(linhasMemoria(m, num(k.valor_parcela), k.parcelas_vencidas))}`,
    acoes: [
      { label: 'Excluir', cls: 'fin-del', esquerda: true, onClick: () => confirmDel('Remover esta solicitação de cancelamento?') ? run(sb.from('cancelamentos').delete().eq('id', k.id), 'Solicitação removida.') : false },
      { label: 'Editar', onClick: d => { d.close(); setTimeout(() => formCancel(k), 0); } },
      { label: 'Copiar memória de cálculo', onClick: async () => { await copiarComAviso(memoriaTexto(k), 'Memória de cálculo copiada.'); return false; } },
      ...(k.pagamento !== 'pago' && valor > 0 ? [{ label: 'Registrar pagamento', cls: 'primary', onClick: async () => {
        const { error } = await sb.from('cancelamentos').update({ pagamento: 'pago', status: 'cancelado' }).eq('id', k.id);
        if (error) { fail(error); return false; }
        if (!['cancelado', 'churn_financeiro'].includes(c.status)) await sb.from('clientes').update({ status: 'cancelado' }).eq('id', c.id);
        await refresh(`Pagamento registrado para ${c.nome}.`);
      } }] : []),
    ],
  });
}
const canTela = $('[data-name="Cancelamentos"]');
canTela.addEventListener('click', e => {
  const t = e.target;
  const ti = t.closest('[data-ctipo]'); if (ti) { S.can.tipo = ti.dataset.ctipo; return renderCancelamentos(); }
  const pg = t.closest('[data-cpag]'); if (pg) { S.can.pag = pg.dataset.cpag; return renderCancelamentos(); }
  const so = t.closest('[data-sort]'); if (so) { alternaSort(S.can, so.dataset.sort); renderCancelamentos(); $(`#canHead [data-sort="${so.dataset.sort}"]`)?.focus(); return; }
  const tr = t.closest('tr[data-kid]'); if (tr) memoriaCancel(S.cancelamentos.find(k => k.id === tr.dataset.kid), tr);
});
canTela.addEventListener('keydown', e => { const tr = e.target.closest('tr[data-kid]'); if (tr && e.target === tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); memoriaCancel(S.cancelamentos.find(k => k.id === tr.dataset.kid), tr); } });
$('#canSearch').addEventListener('input', e => { S.can.q = e.target.value; renderCancelamentos(); });

function mesesContrato(c) {
  if (!c?.inicio_contrato) return 0;
  const [y, m, d] = c.inicio_contrato.split('-').map(Number), n = new Date();
  let meses = (n.getFullYear() - y) * 12 + (n.getMonth() + 1 - m); if (n.getDate() < d) meses--;
  return Math.max(0, meses);
}
function formCancel(k) {
  const novo = !k;
  const naLista = new Set(S.cancelamentos.map(x => x.cliente_id));
  const opcoes = novo ? S.clientes.filter(c => !naLista.has(c.id)).sort((a, b) => cmpTxt(a.nome, b.nome)) : [cliById(k.cliente_id)];
  const d = janela({
    rotulo: 'CANCELAMENTOS', titulo: novo ? 'Adicionar cliente' : 'Editar solicitação', largo: true, origem: novo ? $('#canNew') : null,
    corpo: `<div class="md-split"><form class="md-form g2" onsubmit="return false">
      <label class="field full">CLIENTE *<select name="cliente_id" ${novo ? '' : 'disabled'}><option value="">${opcoes.length ? 'Selecione…' : 'Todos os clientes já estão na lista'}</option>${opcoes.map(c => `<option value="${c.id}" ${!novo ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
      <label class="field">TIPO DE SOLICITAÇÃO *<select name="tipo">${Object.entries(TIPO_CAN).map(([v, t]) => `<option value="${v}" ${(k?.tipo || 'cancelamento') === v ? 'selected' : ''}>${t.l}</option>`).join('')}</select></label>
      <label class="field">DATA DA SOLICITAÇÃO *<input name="data" type="date" value="${k?.data_solicitacao || today()}" max="${today()}"></label>
      <label class="field">MESES DE CONTRATO CUMPRIDOS *<input name="meses" type="number" min="0" value="${k?.tempo_contrato_meses ?? ''}"></label>
      <label class="field">PARCELAS VENCIDAS<input name="vencidas" type="number" min="0" value="${k?.parcelas_vencidas ?? ''}"></label>
      <label class="field check full"><input type="checkbox" name="mes_aberta" ${k && !k.parcela_mes_paga ? 'checked' : ''}> Parcela do mês ainda não paga</label>
      ${novo ? '' : `<label class="field">STATUS<select name="status">${Object.entries(ST_CAN).map(([v, t]) => `<option value="${v}" ${k.status === v ? 'selected' : ''}>${t.l}</option>`).join('')}</select></label>
      <label class="field">PAGAMENTO<select name="pagamento">${Object.entries(PAG_CAN).map(([v, t]) => `<option value="${v}" ${k.pagamento === v ? 'selected' : ''}>${t.l}</option>`).join('')}</select></label>`}
      <p class="md-hint full" id="cnPrazo"></p>
      <div class="md-err full" role="alert"></div></form>
      <aside class="md-prev" id="cnPrev" aria-live="polite"></aside></div>`,
    acoes: [{ label: 'Cancelar' }, { label: novo ? 'Adicionar' : 'Salvar', cls: 'primary', onClick: async d => {
      const v = leCancel(d); if (!erroForm(d, v.erros)) return false;
      const row = { tipo: v.tipo, data_solicitacao: v.data, tempo_contrato_meses: v.meses, parcelas_vencidas: v.vencidas, parcela_mes_paga: !v.mesAberta, valor_parcela: v.mensalidade, tem_multa: v.m.temMulta, valor_multa: v.m.total || 0 };
      if (novo) Object.assign(row, { cliente_id: v.cliente.id, status: 'nao_iniciado', pagamento: 'em_aberto' });
      else Object.assign(row, { status: $('[name=status]', d).value, pagamento: $('[name=pagamento]', d).value });
      return run(novo ? sb.from('cancelamentos').insert(row) : sb.from('cancelamentos').update(row).eq('id', k.id), novo ? `${v.cliente.nome} adicionado aos cancelamentos.` : 'Solicitação atualizada.');
    } }],
  });
  const form = $('form', d), sel = $('[name=cliente_id]', form);
  const preencheCliente = () => {
    const c = S.clientes.find(x => x.id === sel.value); if (!c || !novo) return;
    $('[name=meses]', form).value = Math.min(mesesContrato(c), c.prazo_meses || 12);
    $('[name=vencidas]', form).value = vencidasDe(c.id).length;
    $('[name=mes_aberta]', form).checked = S.parcelas.some(p => p.cliente_id === c.id && p.status !== 'pago' && p.vencimento.startsWith(thisMonth()) && effStatus(p) !== 'vencido');
  };
  const atualiza = () => {
    const v = leCancel(d);
    $('#cnPrazo', d).textContent = v.cliente ? `Mensalidade ${brl(v.mensalidade)} · fidelidade de ${v.m.prazo} meses (prazo do contrato).` : '';
    $('#cnPrev', d).innerHTML = `<span class="is-mono">PRÉVIA DA MEMÓRIA DE CÁLCULO</span>${v.cliente ? memoriaHTML(linhasMemoria(v.m, v.mensalidade, v.vencidas)) : '<p class="fin-sub">Escolha o cliente.</p>'}`;
  };
  sel.addEventListener('change', () => { preencheCliente(); atualiza(); });
  form.addEventListener('input', atualiza); form.addEventListener('change', atualiza); atualiza();
}
function leCancel(d) {
  const f = $('form', d), cid = $('[name=cliente_id]', f).value, cliente = S.clientes.find(c => c.id === cid);
  const tipo = $('[name=tipo]', f).value, data = $('[name=data]', f).value;
  const mesesTxt = $('[name=meses]', f).value, meses = parseInt(mesesTxt), vencidas = Math.max(0, parseInt($('[name=vencidas]', f).value) || 0), mesAberta = $('[name=mes_aberta]', f).checked;
  const mensalidade = num(cliente?.valor_parcela), prazo = cliente?.prazo_meses || 12;
  const m = calcCancel({ cliente, tipo, meses: meses || 0, mensalidade, vencidas, mesPaga: !mesAberta });
  const erros = [];
  if (!cliente) erros.push('Escolha o cliente.');
  if (!data) erros.push('Informe a data da solicitação.');
  if (mesesTxt === '' || isNaN(meses) || meses < 0 || meses > prazo) erros.push(`Meses cumpridos vai de 0 a ${prazo}.`);
  return { cliente, tipo, data, meses: meses || 0, vencidas, mesAberta, mensalidade, m, erros };
}
$('#canNew').onclick = () => formCancel();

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
  const k = e.key.toLowerCase(); if (!'acps'.includes(k) || k.length !== 1) return;
  const t = e.target;
  if (k === 'p') { e.preventDefault(); if (!document.querySelector('dialog[open], .modal-bg')) abrirImagem(); return; } // no Dashboard, Ctrl+P exporta imagem em vez de imprimir
  if (k === 's') { e.preventDefault(); if (!$('.modal-bg') && (!document.querySelector('dialog[open]') || $('dialog[open][data-img]'))) baixarImagem(); return; }
  if (t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return; // campos de texto mantêm o comportamento normal
  if (k === 'c' && $('dialog[open][data-img]')) { if (String(getSelection()).trim()) return; e.preventDefault(); copiarImagem(); return; }
  if (document.querySelector('dialog[open]')) return; // outras janelas abertas: comportamento normal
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

/* ====================== DASHBOARD: exportar imagem (Ctrl+P · Ctrl+C · Ctrl+S) ====================== */
const nomeDash = () => (S.dashView === 'tentativas' ? 'Tentativas de contato' : 'Visão da carteira');
const arquivoDash = () => `dashboard-${S.dashView === 'tentativas' ? 'tentativas-de-contato' : 'visao-da-carteira'}-${today()}.png`;
S.img = null; // { chave, blob, url }
function gerarImagem() {
  const no = $(`[data-dash="${S.dashView}"]`, dashScreen);
  const chave = S.dashView + '|' + document.documentElement.dataset.theme + '|' + no.offsetWidth + '|' + no.innerHTML.length;
  if (S.img && S.img.chave === chave) return S.img.promessa;
  const fundo = getComputedStyle(document.body).backgroundColor;
  const promessa = (async () => {
    await document.fonts.ready;
    // ícones <use href="#i-..."> apontam para o sprite fora da área capturada: embute o desenho durante a captura
    const volta = [...no.querySelectorAll('svg use')].map(u => {
      const svg = u.closest('svg'), sym = document.querySelector(u.getAttribute('href') || '');
      if (!svg || !sym) return null;
      const antes = svg.innerHTML, vb = svg.getAttribute('viewBox');
      svg.setAttribute('viewBox', sym.getAttribute('viewBox')); svg.innerHTML = sym.innerHTML;
      return () => { svg.innerHTML = antes; vb === null ? svg.removeAttribute('viewBox') : svg.setAttribute('viewBox', vb); };
    }).filter(Boolean);
    try {
    const blob = await toBlob(no, {
      pixelRatio: 2, backgroundColor: fundo, cacheBust: false,
      style: { margin: '0', padding: '28px' }, width: no.offsetWidth + 56, height: no.offsetHeight + 56,
      filter: el => !(el.classList && (el.classList.contains('vc-cal') || el.classList.contains('dash-menu') || el.classList.contains('vc-tip'))),
    });
    if (!blob) throw new Error('A imagem saiu vazia.');
    return blob;
    } finally { volta.forEach(f => f()); }
  })();
  if (S.img?.url) URL.revokeObjectURL(S.img.url);
  S.img = { chave, promessa, url: null };
  promessa.catch(() => { if (S.img?.promessa === promessa) S.img = null; });
  return promessa;
}
async function baixarImagem() {
  try {
    const blob = await gerarImagem();
    const url = URL.createObjectURL(blob), lnk = Object.assign(document.createElement('a'), { href: url, download: arquivoDash() });
    document.body.append(lnk); lnk.click(); lnk.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Imagem PNG baixada', 'ok');
  } catch (e) { fail(e); }
}
async function copiarImagem() {
  try {
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('este navegador não copia imagens. Use "Baixar PNG".');
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': gerarImagem() })]);
    toast('Imagem copiada para a área de transferência', 'ok');
  } catch (e) { toast('Não foi possível copiar a imagem: ' + (e?.message || e), 'err'); }
}
function abrirImagem() {
  const d = janela({
    rotulo: 'EXPORTAR IMAGEM', titulo: `Dashboard · ${nomeDash()}`, largo: true,
    corpo: `<div class="img-prev" aria-busy="true"><div class="img-load"><div class="spinner"></div><p>Gerando a imagem…</p></div></div>
      <p class="md-hint img-dica">Atalhos no Dashboard: <kbd>Ctrl</kbd> + <kbd>P</kbd> abre esta prévia · <kbd>Ctrl</kbd> + <kbd>C</kbd> copia a imagem · <kbd>Ctrl</kbd> + <kbd>S</kbd> baixa o PNG direto.</p>`,
    acoes: [
      { label: 'Fechar' },
      { label: `${ico('copiar')}<span>Copiar imagem</span>`, onClick: async () => { await copiarImagem(); return false; } },
      { label: `${ico('download')}<span>Baixar PNG</span>`, cls: 'primary', onClick: async () => { await baixarImagem(); return false; } },
    ],
  });
  d.dataset.img = '';
  $$('.md-f .vc-btn', d).forEach(b => (b.disabled = true));
  $('.md-f .vc-btn:first-child', d).disabled = false;
  gerarImagem().then(blob => {
    if (!d.isConnected) return;
    const url = URL.createObjectURL(blob);
    d.addEventListener('close', () => URL.revokeObjectURL(url));
    const box = $('.img-prev', d); box.removeAttribute('aria-busy');
    box.innerHTML = `<img src="${url}" alt="Prévia da imagem do dashboard ${esc(nomeDash())}">`;
    $$('.md-f .vc-btn', d).forEach(b => (b.disabled = false));
    $('.md-f .primary', d)?.focus();
  }).catch(e => {
    if (!d.isConnected) return;
    $('.img-prev', d).innerHTML = `<div class="img-load"><p>Não foi possível gerar a imagem.</p><p class="md-hint">${esc(e?.message || String(e))}</p></div>`;
  });
}

/* ====================== TOPO: conexão, tema e notificações ====================== */
const VERSAO = 'v3.0.0';
function conexao(st, erro = '') {
  const b = $('#tbConn'); if (!b) return;
  if (st === 'on' && !navigator.onLine) st = 'off';
  b.dataset.st = st;
  const hora = S.sincronizado ? S.sincronizado.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
  $('span', b).textContent = st === 'on' ? 'Conectado' : st === 'sync' ? 'Conectando…' : 'Desconectado';
  b.title = st === 'on' ? `Integrado ao Ideal Sales · sincronizado às ${hora}. Clique para sincronizar de novo.`
    : st === 'sync' ? 'Conectando ao Ideal Sales…'
      : `Sem conexão com o Ideal Sales${erro ? ': ' + erro : navigator.onLine ? '' : ' (sem internet)'}. Clique para tentar de novo.`;
  b.setAttribute('aria-label', b.title);
}
$('#tbConn').onclick = () => { if ($('#tbConn').dataset.st !== 'sync') refresh('Dados sincronizados com o Ideal Sales.'); };
addEventListener('offline', () => conexao('off'));
addEventListener('online', () => refresh());

const TEMAS = { dark: 'Escuro', light: 'Claro', purple: 'Roxo' };
function temaAtual() { const t = document.documentElement.dataset.theme; return TEMAS[t] ? t : 'dark'; }
function syncTema() {
  const t = temaAtual(), b = $('#tbTema');
  b.setAttribute('aria-label', `Tema: ${TEMAS[t]}. Clique para trocar`); b.title = `Tema: ${TEMAS[t]}`;
  $$('#tmPop [data-set-theme]').forEach(x => x.setAttribute('aria-checked', String(x.dataset.setTheme === t)));
}
function aplicarTema(novo) {
  const root = document.documentElement;
  root.classList.add('theme-anim'); root.dataset.theme = novo;
  try { localStorage.setItem('is-theme', novo); } catch (e) { }
  syncTema(); setTimeout(() => root.classList.remove('theme-anim'), 260);
}
function fecharTemas() { $('#tmPop').hidden = true; $('#tbTema').setAttribute('aria-expanded', 'false'); }
$('#tbTema').onclick = () => {
  if (!$('#tmPop').hidden) return fecharTemas();
  fecharNotif(); $('#tmPop').hidden = false; $('#tbTema').setAttribute('aria-expanded', 'true');
  $('#tmPop [aria-checked="true"]')?.focus();
};
$('#tmPop').addEventListener('click', e => { const b = e.target.closest('[data-set-theme]'); if (!b) return; aplicarTema(b.dataset.setTheme); fecharTemas(); $('#tbTema').focus(); });
$('#tmPop').addEventListener('keydown', e => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault(); const it = $$('#tmPop [data-set-theme]'), k = it.indexOf(document.activeElement);
  it[(k + (e.key === 'ArrowDown' ? 1 : it.length - 1)) % it.length].focus();
});
document.addEventListener('click', e => { if (!e.target.closest('.tb-tm')) fecharTemas(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#tmPop').hidden) { fecharTemas(); $('#tbTema').focus(); } });
syncTema();

function notificacoes() {
  if (!S.loaded) return [];
  const hj = today(), itens = [];
  const venc = S.parcelas.filter(p => effStatus(p) === 'vencido');
  if (venc.length) itens.push({ k: 'venc', tom: 'bad', ic: 'alerta', t: `${venc.length} parcela${venc.length > 1 ? 's' : ''} vencida${venc.length > 1 ? 's' : ''}`, s: `${brl0(venc.reduce((s, p) => s + num(p.valor), 0))} em atraso`, go: () => cobAbrir({ st: 'vencido' }) });
  const hoje = S.parcelas.filter(p => p.status !== 'pago' && p.vencimento === hj);
  if (hoje.length) itens.push({ k: 'hoje', tom: 'warn', ic: 'pendente', t: `${hoje.length} parcela${hoje.length > 1 ? 's vencem' : ' vence'} hoje`, s: brl0(hoje.reduce((s, p) => s + num(p.valor), 0)), go: () => cobAbrir({ dia: hj, mes: hj.slice(0, 7) }) });
  const prom = S.tentativas.filter(t => t.resultado === 'promessa_pagamento' && (t.created_at || '').slice(0, 10) >= hojeMais(-7));
  if (prom.length) itens.push({ k: 'prom', tom: 'ok', ic: 'whatsapp', t: `${prom.length} promessa${prom.length > 1 ? 's' : ''} de pagamento`, s: 'Nos últimos 7 dias', go: () => { go('Dashboard'); setDashView('tentativas'); } });
  const ofert = S.acordos.filter(x => x.status === 'ofertado');
  if (ofert.length) itens.push({ k: 'aco', tom: 'warn', ic: 'acordos', t: `${ofert.length} acordo${ofert.length > 1 ? 's' : ''} aguardando resposta`, s: 'Ofertados ao cliente', go: () => { S.aco.st = 'ofertado'; renderAcordos(); go('Acordos'); } });
  const canc = S.cancelamentos.filter(x => x.status !== 'cancelado');
  if (canc.length) itens.push({ k: 'can', tom: 'violet', ic: 'cancelamentos', t: `${canc.length} cancelamento${canc.length > 1 ? 's' : ''} em aberto`, s: 'Não iniciados ou em andamento', go: () => go('Cancelamentos') });
  const ren = S.clientes.filter(c => statusContrato(c) === 'renovacao');
  if (ren.length) itens.push({ k: 'ren', tom: 'info', ic: 'renovacao', t: `${ren.length} contrato${ren.length > 1 ? 's' : ''} em renovação`, s: 'Vencem nos próximos 60 dias', go: () => go('Clientes') });
  return itens;
}
const assinaturaNotif = itens => itens.map(i => i.k + ':' + i.t).join('|');
function renderNotificacoes() {
  const itens = notificacoes(), pop = $('#ntPop');
  let lidas = ''; try { lidas = localStorage.getItem('cis-notif-lidas') || ''; } catch (e) { }
  const novas = itens.length && assinaturaNotif(itens) !== lidas ? itens.length : 0, badge = $('#tbBadge');
  badge.hidden = !novas; badge.textContent = novas > 9 ? '9+' : novas;
  $('#tbNotif').setAttribute('aria-label', novas ? `Notificações: ${novas} nova${novas > 1 ? 's' : ''}` : 'Notificações');
  pop.innerHTML = `<header><b>Notificações</b>${itens.length ? `<button type="button" class="nt-lidas" data-nt-lidas ${novas ? '' : 'disabled'}>Marcar como lidas</button>` : ''}</header>
    ${!S.loaded ? '<p class="nt-vazio">Carregando…</p>' : itens.length ? `<ul>${itens.map((i, n) => `<li><button type="button" data-nt="${n}" data-tone="${i.tom}"><span class="nt-ic">${ico(i.ic)}</span><span class="nt-tx"><b>${esc(i.t)}</b><small>${esc(i.s)}</small></span><span class="nt-go" aria-hidden="true">›</span></button></li>`).join('')}</ul>` : '<p class="nt-vazio">Nada pendente por aqui.</p>'}`;
  S.notif = itens;
}
function fecharNotif() { $('#ntPop').hidden = true; $('#tbNotif').setAttribute('aria-expanded', 'false'); }
$('#tbNotif').onclick = () => {
  const abrir = $('#ntPop').hidden;
  if (!abrir) return fecharNotif();
  fecharTemas(); renderNotificacoes(); $('#ntPop').hidden = false; $('#tbNotif').setAttribute('aria-expanded', 'true');
  $('#ntPop button:not([disabled])')?.focus();
};
$('#ntPop').addEventListener('click', e => {
  if (e.target.closest('[data-nt-lidas]')) { try { localStorage.setItem('cis-notif-lidas', assinaturaNotif(S.notif || [])); } catch (er) { } renderNotificacoes(); $('#tbNotif').focus(); return; }
  const b = e.target.closest('[data-nt]'); if (!b) return;
  const it = S.notif[+b.dataset.nt]; fecharNotif(); it?.go(); closeDrawer();
});
document.addEventListener('click', e => { if (!e.target.closest('.tb-nt')) fecharNotif(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#ntPop').hidden) { fecharNotif(); $('#tbNotif').focus(); } });

/* ====================== CONFIGURAÇÕES ====================== */
function abrirConfig() {
  closeDrawer();
  const nome = $('#userEmail').textContent.trim(), email = S.user?.email || '';
  janela({
    rotulo: 'SISTEMA', titulo: 'Configurações', origem: $('#abrirConfig'),
    corpo: `<div class="cfg">
      <div class="cfg-l"><span class="user__avatar" aria-hidden="true">${esc(initials(nome))}</span><div><small class="is-mono">NOME DO USUÁRIO</small><b>${esc(nome)}</b>${email ? `<span>${esc(email)}</span>` : ''}</div></div>
      <div class="cfg-l"><span class="cfg-ic" aria-hidden="true">${ico('configuracoes')}</span><div><small class="is-mono">VERSÃO DO SISTEMA</small><b class="mono">${VERSAO}</b></div></div>
    </div>`,
    acoes: [
      { label: `${ico('sair')}<span>Sair</span>`, cls: 'fin-del', esquerda: true, onClick: async () => {
        if (LOGIN_ATIVO) { await sb.auth.signOut(); return true; }
        toast('O login está desligado nesta versão de teste, então não há sessão para encerrar.');
        return false;
      } },
      { label: 'Fechar', cls: 'primary' },
    ],
  });
}
$('#abrirConfig').onclick = abrirConfig;

/* ====================== render geral ====================== */
function renderAll() {
  renderDashboard(); renderClientes(); renderCobrancas(); renderTentativas(); renderAcordos(); renderCancelamentos(); renderNotificacoes();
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
  if (!started) { started = true; renderDashboard(); renderTentativas(); renderNotificacoes(); agendarAoVivo(); await refresh(); }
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
