/** @OnlyCurrentDoc */
/* Meu plano: ponte entre o app e a planilha. Cole em Extensões > Apps Script. */
var APP = 'https://hhmmac22.github.io/meu-plano/';
var ABA = 'dados';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Meu plano').addItem('Link para conectar o celular', 'mostrarLink').addToUi();
}
function chave_() {
  var p = PropertiesService.getScriptProperties(), k = p.getProperty('k');
  if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('k', k); }
  return k;
}
function mostrarLink() {
  var ui = SpreadsheetApp.getUi(), p = PropertiesService.getScriptProperties(), certo = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
  var u = p.getProperty('u') || ScriptApp.getService().getUrl() || '';
  if (!certo.test(u)) {
    var r = ui.prompt('Conectar o celular', 'Cole aqui o URL do app da Web, que termina em /exec. Ele aparece ao concluir a implantação.', ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return;
    u = r.getResponseText().trim();
    if (!certo.test(u)) { ui.alert('Esse endereço não parece certo. Ele começa com https://script.google.com/macros/s/ e termina em /exec.'); return; }
  }
  p.setProperty('u', u);
  var link = APP + '#conectar=' + Utilities.base64EncodeWebSafe(JSON.stringify({ u: u, k: chave_() })).replace(/=+$/, '');
  ui.showModalDialog(HtmlService.createHtmlOutput('<p>No app do celular, toque em Conectar e cole este link. Ele dá acesso aos seus dados: não envie a ninguém.</p><textarea style="width:100%;height:170px" onclick="this.select()">' + link + '</textarea>').setWidth(460).setHeight(280), 'Conectar o celular');
}
function aba_() {
  var s = SpreadsheetApp.getActive(), a = s.getSheetByName(ABA);
  if (!a) { a = s.insertSheet(ABA); a.appendRow(['caminho', 'conteudo', 'alterado', 'versao']); }
  return a;
}
function saida_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { return ContentService.createTextOutput('Meu plano: ligado.'); }
function doPost(e) {
  var q;
  try { q = JSON.parse(e.postData.contents); } catch (x) { return saida_({ ok: false, erro: 'pedido' }); }
  if (!q || q.k !== chave_()) return saida_({ ok: false, erro: 'chave' });
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) return saida_({ ok: false, erro: 'ocupado' });
  try {
    var a = aba_(), n = a.getLastRow(), l = n > 1 ? a.getRange(2, 1, n - 1, 4).getValues() : [], onde = {}, rev = Date.now(), novas = [];
    l.forEach(function (r, i) { onde[r[0]] = i; rev = Math.max(rev, Number(r[3]) + 1 || 0); });
    (q.env || []).forEach(function (x) {
      if (!/^(goals|days|steps|months|config|tasks|gastos)\/[\w.-]{1,80}$/.test(x.p)) return;
      var j = x.d === null ? '' : JSON.stringify(x.d); if (j.length > 45000) return;
      var r = [x.p, j, Number(x.t), rev], i = onde[x.p];
      if (i === undefined) { onde[x.p] = l.length; l.push(r); novas.push(r); }
      else if (Number(l[i][2]) < r[2]) { l[i] = r; if (i < n - 1) a.getRange(i + 2, 1, 1, 4).setValues([r]); else novas[i - (n - 1)] = r; }
    });
    if (novas.length) a.getRange(Math.max(n, 1) + 1, 1, novas.length, 4).setValues(novas);
    var docs = l.filter(function (r) { return r[0] && Number(r[3]) > Number(q.desde || 0); })
      .map(function (r) { return { p: r[0], d: r[1] === '' ? null : JSON.parse(r[1]), t: Number(r[2]) }; });
    SpreadsheetApp.flush();
    return saida_({ ok: true, rev: rev, docs: docs });
  } finally { trava.releaseLock(); }
}
