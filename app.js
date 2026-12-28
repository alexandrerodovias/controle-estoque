// Controle de estoque — app do celular. Dados e fotos no Supabase (config.js).
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const br = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '';
  const DOMINIO = '@example.com'; // "estoquista1" vira "estoquista1@example.com"

  let sb = null, eu = null; // eu = {email, nome, papel}
  let itens = [], saldo = {}, ultimos = [];
  let sFoto = null, eFoto = null; // Blob JPEG

  function aviso(t) { $('aviso').innerHTML = t ? `<div class="msg err">${esc(t)}</div>` : ''; }
  function msg(id, ok, t) { $(id).innerHTML = `<div class="msg ${ok ? 'ok' : 'err'}">${esc(t)}</div>`; }
  function erro(e) {
    if (!navigator.onLine) return 'Sem internet. Tente de novo quando tiver sinal.';
    const m = e && (e.message || e.error_description) || 'Erro desconhecido.';
    if (/row-level security|violates/i.test(m)) return 'Você não tem permissão para esse registro.';
    if (/Invalid login/i.test(m)) return 'Usuário ou senha incorretos.';
    return m;
  }

  /* abas */
  function aba(v) {
    document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x.dataset.v === v));
    document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  }
  document.querySelectorAll('nav button').forEach(b => b.onclick = () => aba(b.dataset.v));

  /* login */
  function telaLogin(on) {
    $('fLogin').hidden = !on; $('nav').hidden = on; $('who').hidden = on;
    if (on) document.querySelectorAll('section').forEach(s => s.classList.remove('on'));
  }
  $('fLogin').onsubmit = async e => {
    e.preventDefault();
    let u = $('lUser').value.trim().toLowerCase();
    if (!u || !$('lSenha').value) return msg('lMsg', 0, 'Informe usuário e senha.');
    if (!u.includes('@')) u += DOMINIO;
    $('lBtn').disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: u, password: $('lSenha').value });
    $('lBtn').disabled = false;
    if (error) return msg('lMsg', 0, erro(error));
    $('lSenha').value = ''; $('lMsg').innerHTML = '';
    entrar();
  };
  $('sair').onclick = async () => { await sb.auth.signOut(); eu = null; telaLogin(true); };

  async function entrar() {
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return telaLogin(true);
    const { data, error } = await sb.from('equipe').select('email,nome,papel');
    const meu = (data || []).find(p => p.email.toLowerCase() === (user.email || '').toLowerCase());
    if (error || !meu) {
      await sb.auth.signOut(); telaLogin(true);
      return msg('lMsg', 0, error ? erro(error) : 'Este usuário não está na equipe. Peça ao responsável para incluí-lo.');
    }
    eu = meu;
    $('euNome').textContent = `${eu.nome} · ${eu.papel}`;
    telaLogin(false);
    aba(eu.papel === 'Comprador' ? 'q' : 's');
    papel();
    carregar();
  }

  /* dados */
  async function carregar() {
    try {
      const [a, b, c] = await Promise.all([
        sb.from('itens').select('cod,nome,cat,un').order('cat').order('nome'),
        sb.from('saldos').select('cod,saldo'),
        sb.from('historico').select('*').order('criado_em', { ascending: false }).limit(30)
      ]);
      const falha = a.error || b.error || c.error;
      if (falha) throw falha;
      itens = a.data; saldo = {}; b.data.forEach(r => saldo[r.cod] = Number(r.saldo));
      ultimos = c.data;
      aviso(itens.length ? '' : 'Nenhum item cadastrado ainda. Rode o arquivo itens.sql no Supabase.');
      render();
    } catch (e) { aviso(erro(e)); }
  }

  function papel() {
    const comprador = eu && eu.papel === 'Comprador';
    $('sBtn').disabled = comprador;
    $('sMsg').innerHTML = comprador ? '<div class="msg err">Compradores não registram saídas.</div>' : '';
  }
  const cats = () => [...new Set(itens.map(i => i.cat))];
  const item = c => itens.find(i => i.cod === c);
  function fillItens(c, i, o) {
    $(i).innerHTML = '<option value="">Escolha o item</option>' + itens.filter(x => x.cat === $(c).value).map(x => `<option value="${esc(x.cod)}">${esc(x.nome)} (${esc(x.un)})</option>`).join('');
    mostraSaldo(i, o);
  }
  function mostraSaldo(i, o) { const c = $(i).value; $(o).textContent = c ? `Saldo atual: ${saldo[c] || 0} ${item(c)?.un || ''}` : ''; }

  function render() {
    for (const [c, i, o] of [['sCat', 'sItem', 'sSaldo'], ['eCat', 'eItem', 'eSaldo']]) {
      const v = $(c).value, iv = $(i).value;
      $(c).innerHTML = cats().map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
      fillItens(c, i, o); $(i).value = iv; mostraSaldo(i, o);
      $(c).onchange = () => fillItens(c, i, o);
      $(i).onchange = () => mostraSaldo(i, o);
    }
    tabela();
    $('th').innerHTML = ultimos.map(u => `<tr><td>${br(u.data)}</td><td>${u.tipo === 'saida' ? 'Saída' : 'Entrada'}</td><td>${esc(u.item)}</td><td class="n">${esc(u.qtd)}</td><td>${esc(u.quem)}<br><span class="mut">por ${esc(u.registrado_por)}</span></td><td>${u.foto ? `<button class="lnk" type="button" data-foto="${esc(u.foto)}">ver</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="mut">Nenhum registro ainda.</td></tr>';
    papel();
  }
  function tabela() {
    const q = $('busca').value.trim().toLowerCase();
    $('tq').innerHTML = itens.filter(x => !q || (x.cod + ' ' + x.nome).toLowerCase().includes(q)).map(x => {
      const s = saldo[x.cod] || 0;
      return `<tr><td>${esc(x.nome)}</td><td>${esc(x.un)}</td><td class="n ${s < 0 ? 'neg' : ''}">${s}</td></tr>`;
    }).join('');
  }
  $('busca').oninput = tabela;
  $('recarregar').onclick = carregar;

  /* ver foto */
  $('th').onclick = async e => {
    const b = e.target.closest('[data-foto]'); if (!b) return;
    const { data, error } = await sb.storage.from('fotos').createSignedUrl(b.dataset.foto, 300);
    if (error) return aviso(erro(error));
    $('dImg').src = data.signedUrl; $('dFoto').showModal();
  };
  $('dX').onclick = () => $('dFoto').close();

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
        c.toBlob(b => res(b), 'image/jpeg', 0.8);
      };
      img.onerror = () => res(null);
      img.src = URL.createObjectURL(file);
    });
  }
  $('sFoto').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    sFoto = await comprime(f);
    if (!sFoto) return msg('sMsg', 0, 'Não consegui ler essa imagem. Tente outra foto.');
    $('ft').innerHTML = `<img src="${URL.createObjectURL(sFoto)}" alt="Foto"><br><span class="mut">Toque para trocar</span>`;
    $('fb').classList.add('tem');
  };
  $('eFoto').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    eFoto = await comprime(f);
    $('et').textContent = eFoto ? 'Foto anexada ✓' : 'Não consegui ler essa imagem';
    $('eb').classList.toggle('tem', !!eFoto);
  };

  async function sobeFoto(blob, cod) {
    if (!blob) return null;
    const id = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2));
    const caminho = `${hoje().slice(0, 7)}/${cod}_${id}.jpg`;
    const { error } = await sb.storage.from('fotos').upload(caminho, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
    return caminho;
  }

  async function enviar(m, blob, btn, msgId, textoOk) {
    const txt = btn.textContent;
    btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      m.foto = await sobeFoto(blob, m.cod);
      const { error } = await sb.from('movs').insert({ ...m, usuario_email: eu.email });
      if (error) throw error;
      msg(msgId, 1, textoOk); limpa(m.tipo); carregar();
    } catch (e) { msg(msgId, 0, erro(e)); }
    btn.disabled = false; btn.textContent = txt; papel();
  }
  function limpa(t) {
    if (t === 'saida') {
      $('sQtd').value = ''; $('sQuem').value = ''; $('sObs').value = ''; sFoto = null; $('sFoto').value = '';
      $('fb').classList.remove('tem');
      $('ft').innerHTML = '<b>Tirar foto</b><br><span class="mut">Obrigatória. Toque para abrir a câmera.</span>';
    } else {
      $('eQtd').value = ''; $('eNf').value = ''; eFoto = null; $('eFoto').value = '';
      $('eb').classList.remove('tem'); $('et').textContent = 'Foto da nota (opcional)';
    }
  }

  $('fs').onsubmit = e => {
    e.preventDefault();
    if (!sFoto) return msg('sMsg', 0, 'A foto é obrigatória.');
    if (!$('sItem').value) return msg('sMsg', 0, 'Escolha o item.');
    if (!(+$('sQtd').value > 0)) return msg('sMsg', 0, 'Informe a quantidade.');
    if (!$('sQuem').value.trim()) return msg('sMsg', 0, 'Informe quem retirou.');
    enviar({ tipo: 'saida', cod: $('sItem').value, qtd: +$('sQtd').value, data: $('sData').value || hoje(), quem: $('sQuem').value.trim(), obs: $('sObs').value.trim() }, sFoto, $('sBtn'), 'sMsg', 'Saída registrada.');
  };
  $('fe').onsubmit = e => {
    e.preventDefault();
    if (!$('eItem').value) return msg('eMsg', 0, 'Escolha o item.');
    if (!(+$('eQtd').value > 0)) return msg('eMsg', 0, 'Informe a quantidade.');
    const nf = $('eNf').value.trim();
    enviar({ tipo: 'entrada', cod: $('eItem').value, qtd: +$('eQtd').value, data: $('eData').value || hoje(), quem: $('eOrig').value, obs: nf ? 'NF ' + nf : '' }, eFoto, $('eBtn'), 'eMsg', 'Entrada registrada.');
  };

  /* início */
  $('sData').value = hoje(); $('eData').value = hoje();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (!window.supabase || !window.SUPABASE_URL || !window.SUPABASE_KEY) {
    aviso(window.supabase ? 'O app ainda não foi ligado ao banco de dados. Preencha o arquivo config.js.' : 'Sem internet para abrir o app.');
    return;
  }
  sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  entrar();
})();
