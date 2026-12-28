// Controle de estoque — app do celular. Fala com o Google Apps Script (config.js → API_URL).
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const guarda = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const le = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const API = window.API_URL || '';

  let D = { itens: [], equipe: [], saldo: {}, ultimos: [] };
  let sFoto = '', eFoto = '';

  function aviso(t) { $('aviso').innerHTML = t ? `<div class="msg err">${esc(t)}</div>` : ''; }
  function msg(id, ok, t) { $(id).innerHTML = `<div class="msg ${ok ? 'ok' : 'err'}">${esc(t)}</div>`; }

  /* abas */
  document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
    document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === 'v-' + b.dataset.v));
  });

  /* comunicação com o Google */
  async function api(corpo) {
    if (!API) throw new Error('O app ainda não foi ligado à planilha. Configure o arquivo config.js.');
    const codigo = le('estoque.codigo');
    const r = corpo
      ? await fetch(API, { method: 'POST', body: JSON.stringify({ ...corpo, codigo }) })
      : await fetch(API + '?acao=dados&codigo=' + encodeURIComponent(codigo));
    const j = await r.json();
    if (!j.ok) {
      if (j.erro === 'CODIGO') { guarda('estoque.codigo', null); pedeCodigo(); throw new Error('Código da equipe incorreto.'); }
      throw new Error(j.erro || 'Erro no servidor.');
    }
    return j;
  }

  function pedeCodigo() { if (!$('dCod').open) $('dCod').showModal(); }
  $('fCod').onsubmit = () => { guarda('estoque.codigo', $('codigo').value.trim()); setTimeout(carregar, 0); };

  async function carregar() {
    try {
      const j = await api();
      D = j.dados; aviso(''); render();
      guarda('estoque.cache', JSON.stringify(D));
    } catch (e) {
      aviso(navigator.onLine ? e.message : 'Sem internet. Os dados mostrados podem estar desatualizados.');
    }
  }

  /* telas */
  $('eu').onchange = () => { guarda('estoque.eu', $('eu').value); papel(); };
  function papel() {
    const p = (D.equipe.find(x => x[0] === $('eu').value) || [])[1] || '';
    const comprador = /comprador/i.test(p);
    $('sBtn').disabled = comprador;
    $('sMsg').innerHTML = comprador ? '<div class="msg err">Compradores não registram saídas.</div>' : '';
  }
  const cats = () => [...new Set(D.itens.map(i => i[2]))];
  function fillItens(c, i, o) {
    $(i).innerHTML = '<option value="">Escolha o item</option>' + D.itens.filter(x => x[2] === $(c).value).map(x => `<option value="${esc(x[0])}">${esc(x[1])} (${esc(x[3])})</option>`).join('');
    saldo(i, o);
  }
  function saldo(i, o) { const c = $(i).value; $(o).textContent = c ? 'Saldo atual: ' + (D.saldo[c] || 0) : ''; }

  function render() {
    const cur = $('eu').value || le('estoque.eu');
    $('eu').innerHTML = '<option value="">Escolha seu nome</option>' + D.equipe.map(p => `<option ${p[0] === cur ? 'selected' : ''}>${esc(p[0])}</option>`).join('');
    for (const [c, i, o] of [['sCat', 'sItem', 'sSaldo'], ['eCat', 'eItem', 'eSaldo']]) {
      const v = $(c).value, iv = $(i).value;
      $(c).innerHTML = cats().map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
      fillItens(c, i, o); $(i).value = iv; saldo(i, o);
      $(c).onchange = () => fillItens(c, i, o);
      $(i).onchange = () => saldo(i, o);
    }
    tabela();
    $('th').innerHTML = D.ultimos.map(u => `<tr><td>${esc(u.data)}</td><td>${esc(u.mov)}</td><td>${esc(u.item)}</td><td class="n">${esc(u.qtd)}</td><td>${esc(u.quem)}<br><span class="mut">por ${esc(u.por)}</span></td></tr>`).join('') || '<tr><td colspan="5" class="mut">Nenhum registro ainda.</td></tr>';
    papel();
  }
  function tabela() {
    const q = $('busca').value.trim().toLowerCase();
    $('tq').innerHTML = D.itens.filter(x => !q || (x[0] + ' ' + x[1]).toLowerCase().includes(q)).map(x => {
      const s = D.saldo[x[0]] || 0;
      return `<tr><td>${esc(x[1])}</td><td>${esc(x[3])}</td><td class="n ${s < 0 ? 'neg' : ''}">${s}</td></tr>`;
    }).join('');
  }
  $('busca').oninput = tabela;
  $('recarregar').onclick = carregar;

  /* fotos: reduz para no máximo 1400 px antes de enviar */
  function comprime(file) {
    return new Promise(res => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1400 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        res(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => res('');
      img.src = URL.createObjectURL(file);
    });
  }
  $('sFoto').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const u = await comprime(f);
    if (!u) return msg('sMsg', 0, 'Não consegui ler essa imagem. Tente outra foto.');
    sFoto = u.split(',')[1];
    $('ft').innerHTML = `<img src="${u}" alt="Foto"><br><span class="mut">Toque para trocar</span>`;
    $('fb').classList.add('tem');
  };
  $('eFoto').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const u = await comprime(f);
    eFoto = u ? u.split(',')[1] : '';
    $('et').textContent = u ? 'Foto anexada ✓' : 'Não consegui ler essa imagem';
    $('eb').classList.toggle('tem', !!u);
  };

  async function enviar(m, btn, msgId, textoOk) {
    const txt = btn.textContent;
    btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      await api(m);
      msg(msgId, 1, textoOk); limpa(m.tipo); carregar();
    } catch (e) {
      msg(msgId, 0, navigator.onLine ? e.message : 'Sem internet. Tente de novo quando tiver sinal.');
    }
    btn.disabled = false; btn.textContent = txt; papel();
  }
  function limpa(t) {
    if (t === 'saida') {
      $('sQtd').value = ''; $('sQuem').value = ''; $('sObs').value = ''; sFoto = ''; $('sFoto').value = '';
      $('fb').classList.remove('tem');
      $('ft').innerHTML = '<b>Tirar foto</b><br><span class="mut">Obrigatória. Toque para abrir a câmera.</span>';
    } else {
      $('eQtd').value = ''; $('eNf').value = ''; eFoto = ''; $('eFoto').value = '';
      $('eb').classList.remove('tem'); $('et').textContent = 'Foto da nota (opcional)';
    }
  }

  $('fs').onsubmit = e => {
    e.preventDefault();
    if (!$('eu').value) return msg('sMsg', 0, 'Escolha seu nome no topo.');
    if (!sFoto) return msg('sMsg', 0, 'A foto é obrigatória.');
    if (!$('sItem').value) return msg('sMsg', 0, 'Escolha o item.');
    if (!(+$('sQtd').value > 0)) return msg('sMsg', 0, 'Informe a quantidade.');
    if (!$('sQuem').value.trim()) return msg('sMsg', 0, 'Informe quem retirou.');
    enviar({ tipo: 'saida', cod: $('sItem').value, qtd: $('sQtd').value, data: $('sData').value, quem: $('sQuem').value, obs: $('sObs').value, usuario: $('eu').value, foto: sFoto }, $('sBtn'), 'sMsg', 'Saída registrada.');
  };
  $('fe').onsubmit = e => {
    e.preventDefault();
    if (!$('eu').value) return msg('eMsg', 0, 'Escolha seu nome no topo.');
    if (!$('eItem').value) return msg('eMsg', 0, 'Escolha o item.');
    if (!(+$('eQtd').value > 0)) return msg('eMsg', 0, 'Informe a quantidade.');
    enviar({ tipo: 'entrada', cod: $('eItem').value, qtd: $('eQtd').value, data: $('eData').value, quem: $('eOrig').value, obs: $('eNf').value, usuario: $('eu').value, foto: eFoto }, $('eBtn'), 'eMsg', 'Entrada registrada.');
  };

  $('sData').value = hoje(); $('eData').value = hoje();
  try { const c = JSON.parse(le('estoque.cache') || 'null'); if (c) { D = c; render(); } } catch (e) {}
  carregar();

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
