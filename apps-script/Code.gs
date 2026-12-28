/**
 * CONTROLE DE ESTOQUE - Google Planilhas + Apps Script
 * 1) Rode a função "configurar" uma vez (cria as abas e a pasta de fotos).
 * 2) Implantar > Nova implantação > App da Web (Executar como: Eu; Quem pode acessar: Qualquer pessoa).
 * 3) Cole o URL do App da Web no arquivo config.js do site (GitHub).
 * Opcional: em Configurações do projeto > Propriedades do script, crie CODIGO_EQUIPE
 * com um código que só a equipe sabe. O app pede esse código uma vez em cada celular.
 */

// A lista de itens fica no arquivo Itens.gs (fora do repositório). Sem ele, a aba Itens começa vazia.
function itensIniciais_() { return typeof ITENS !== 'undefined' ? ITENS : []; }

const EQUIPE_PADRAO = [
  ['Estoquista 1', 'Estoquista'], ['Estoquista 2', 'Estoquista'], ['Estoquista 3', 'Estoquista'],
  ['Comprador 1', 'Comprador'], ['Comprador 2', 'Comprador']
];
const CAB_MOV = ['Registrado em', 'Data', 'Movimento', 'Código', 'Item', 'Tipo de mercadoria', 'Unidade',
  'Quantidade', 'Quem retirou / Origem', 'Observação / NF', 'Registrado por', 'Função', 'Foto'];

function planilha_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function configurar() {
  const ss = planilha_();
  let sh = ss.getSheetByName('Itens') || ss.insertSheet('Itens');
  if (sh.getLastRow() < 2) {
    sh.clear();
    sh.getRange(1, 1, 1, 4).setValues([['Código', 'Item', 'Tipo de mercadoria', 'Unidade']]).setFontWeight('bold');
    const itens = itensIniciais_();
    if (itens.length) sh.getRange(2, 1, itens.length, 4).setValues(itens);
    sh.setFrozenRows(1);
  }
  sh = ss.getSheetByName('Equipe') || ss.insertSheet('Equipe');
  if (sh.getLastRow() < 2) {
    sh.clear();
    sh.getRange(1, 1, 1, 2).setValues([['Nome', 'Função (Estoquista ou Comprador)']]).setFontWeight('bold');
    sh.getRange(2, 1, EQUIPE_PADRAO.length, 2).setValues(EQUIPE_PADRAO);
  }
  sh = ss.getSheetByName('Movimentos') || ss.insertSheet('Movimentos');
  if (sh.getLastRow() < 1) {
    sh.getRange(1, 1, 1, CAB_MOV.length).setValues([CAB_MOV]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  sh = ss.getSheetByName('Estoque') || ss.insertSheet('Estoque');
  sh.clear();
  sh.getRange(1, 1, 1, 7).setValues([['Código', 'Item', 'Tipo de mercadoria', 'Unidade', 'Entradas', 'Saídas', 'Saldo']]).setFontWeight('bold');
  sh.getRange('A2').setFormula('=FILTER(Itens!A2:D, Itens!A2:A<>"")');
  sh.getRange('E2').setFormula('=MAP(A2:A, LAMBDA(c, IF(c="", "", SUMIFS(Movimentos!H:H, Movimentos!D:D, c, Movimentos!C:C, "Entrada"))))');
  sh.getRange('F2').setFormula('=MAP(A2:A, LAMBDA(c, IF(c="", "", SUMIFS(Movimentos!H:H, Movimentos!D:D, c, Movimentos!C:C, "Saída"))))');
  sh.getRange('G2').setFormula('=MAP(A2:A, LAMBDA(c, IF(c="", "", SUMIFS(Movimentos!H:H, Movimentos!D:D, c, Movimentos!C:C, "Entrada") - SUMIFS(Movimentos!H:H, Movimentos!D:D, c, Movimentos!C:C, "Saída"))))');
  sh.setFrozenRows(1);
  pastaFotos_();
  const padrao = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
  if (padrao && ss.getSheets().length > 1 && padrao.getLastRow() === 0) ss.deleteSheet(padrao);
}

function pastaFotos_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('PASTA_FOTOS');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const p = DriveApp.createFolder('Fotos - Controle de estoque');
  props.setProperty('PASTA_FOTOS', p.getId());
  return p;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function confereCodigo_(codigo) {
  const c = PropertiesService.getScriptProperties().getProperty('CODIGO_EQUIPE');
  if (c && String(codigo || '') !== c) throw new Error('CODIGO');
}

/** GET ?acao=dados&codigo=... → itens, equipe, saldos e últimos registros. */
function doGet(e) {
  try {
    confereCodigo_(e && e.parameter && e.parameter.codigo);
    return json_({ ok: true, dados: dados() });
  } catch (err) {
    return json_({ ok: false, erro: err.message });
  }
}

/** POST com corpo JSON (text/plain) → registra uma saída ou entrada. */
function doPost(e) {
  try {
    const m = JSON.parse(e.postData.contents);
    confereCodigo_(m.codigo);
    registrar(m);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, erro: err.message });
  }
}

/** Dados para a tela: itens, equipe e saldos. */
function dados() {
  const ss = planilha_();
  const itens = ss.getSheetByName('Itens').getDataRange().getValues().slice(1).filter(r => r[0] && r[1]);
  const equipe = ss.getSheetByName('Equipe').getDataRange().getValues().slice(1).filter(r => r[0]);
  const mov = ss.getSheetByName('Movimentos').getDataRange().getValues().slice(1);
  const saldo = {};
  mov.forEach(r => {
    const c = r[3], q = Number(r[7]) || 0;
    saldo[c] = (saldo[c] || 0) + (r[2] === 'Entrada' ? q : -q);
  });
  const tz = Session.getScriptTimeZone();
  const ultimos = mov.slice(-30).reverse().map(r => ({
    data: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'dd/MM/yyyy') : String(r[1]),
    mov: r[2], item: r[4], qtd: r[7], un: r[6], quem: r[8], por: r[10], foto: r[12] ? 'sim' : ''
  }));
  return { itens: itens.map(r => r.map(String)), equipe: equipe.map(r => [String(r[0]), String(r[1])]), saldo, ultimos };
}

/** Grava uma saída ou entrada. m = {tipo, cod, qtd, data, quem, obs, usuario, foto (base64 jpeg ou '')} */
function registrar(m) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = planilha_();
    const it = ss.getSheetByName('Itens').getDataRange().getValues().find(r => String(r[0]) === String(m.cod));
    if (!it) throw new Error('Item não encontrado.');
    const eq = ss.getSheetByName('Equipe').getDataRange().getValues().find(r => String(r[0]) === String(m.usuario));
    if (!eq) throw new Error('Escolha seu nome na lista.');
    const funcao = String(eq[1]);
    const qtd = Number(m.qtd);
    if (!(qtd > 0)) throw new Error('Quantidade inválida.');
    const saida = m.tipo === 'saida';
    if (saida && /comprador/i.test(funcao)) throw new Error('Compradores não registram saídas.');
    if (saida && !m.foto) throw new Error('A foto é obrigatória na saída.');
    if (saida && !String(m.quem || '').trim()) throw new Error('Informe quem retirou.');

    let link = '';
    if (m.foto) {
      const nome = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd_HHmmss') + '_' + it[0] + '.jpg';
      const blob = Utilities.newBlob(Utilities.base64Decode(m.foto), 'image/jpeg', nome);
      link = pastaFotos_().createFile(blob).getUrl();
    }
    const p = String(m.data || '').split('-');
    const data = p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : new Date();
    ss.getSheetByName('Movimentos').appendRow([
      new Date(), data, saida ? 'Saída' : 'Entrada', it[0], it[1], it[2], it[3], qtd,
      txt_(m.quem), txt_(m.obs), txt_(m.usuario), funcao, link
    ]);
    return true;
  } finally {
    lock.releaseLock();
  }
}

function txt_(v) { const s = String(v || '').trim(); return /^[=+\-@]/.test(s) ? "'" + s : s; }
