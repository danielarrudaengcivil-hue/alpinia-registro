// Encomendas: recebe pela etiqueta e dá baixa. Os dados ficam na planilha do condomínio; aqui fica só a chave de quem entrou.
const ENVIO = 'https://script.google.com/macros/s/AKfycbyTk1oJbqGJUTbxEC-feXSGa7JBudCPUNUS3ieNms4jZFOD6fYjUNRfT9-lld5KVr8M/exec';
const $ = i => document.getElementById(i), TELAS = ['login', 'casa', 'rec', 'rfim', 'bx', 'bfim', 'mud'];
const LS = { g: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, s: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { } } };
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
const novoId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => (x % 36).toString(36)).join('');
const norm = t => String(t || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]/g, '');
const so = t => String(t || '').replace(/\D/g, ''), diz = m => { $('msg').textContent = m || ''; };
// aberta dentro do Alpínia Administração: quem entra e quem fecha é o app
let APP = null; try { if (parent !== window) APP = parent.Encomendas || null; } catch { }
if (APP) document.documentElement.classList.add('emb');
let chave = LS.g('enc_chave'), eu = LS.g('enc_nome'), D = { espera: [], entregues: [], tel: {}, nomes: {} }, atual = '';

/* ---------- servidor ---------- */
async function pede(d, prazo = 60000, de) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), prazo); let r;
  try { r = await (await fetch(ENVIO, { method: 'POST', body: JSON.stringify({ ...d, chave }), signal: c.signal })).json(); }
  catch { throw new Error('Sem resposta. Confira a internet e tente de novo.'); } finally { clearTimeout(t); }
  if (r.entrar) { if (APP) { await APP.renova(); chave = LS.g('enc_chave'); if (!de) return pede(d, prazo, true); throw new Error('Não consegui entrar. Feche e abra o app de novo.'); } telaEntrar(); throw new Error(r.erro); }
  if (!r.ok) throw new Error(String(r.erro || '').replace(/^(Error|Exception):\s*/, '') || 'Não deu certo. Tente de novo.');
  return r;
}
async function ocupa(b, texto, f) { const a = b.textContent; b.disabled = true; b.textContent = texto; diz(); try { return await f(); } catch (e) { diz(e.message); } finally { b.disabled = false; b.textContent = a; } }

/* ---------- telas ---------- */
function mostra(t) { if (cam) fechaCam(); atual = t; diz(); TELAS.forEach(x => { $(x).hidden = x !== t; }); $('topo').hidden = t === 'login'; $('topo').textContent = t === 'casa' ? (APP ? 'Início' : 'Sair') : 'Voltar'; $('sub').textContent = t === 'login' ? 'Setor administrativo' : eu; scrollTo(0, 0); }
function casa(novo) { mostra('casa'); pinta(); if (novo !== false) carrega(); }
$('topo').onclick = () => atual !== 'casa' ? casa() : APP ? APP.fecha() : telaEntrar();

let quem = '';
const marca = id => { quem = id; for (const b of $('quem').children) b.setAttribute('aria-pressed', b.dataset.id === id); };
async function telaEntrar() {
  chave = eu = ''; LS.s('enc_chave', ''); LS.s('enc_nome', ''); D = { espera: [], entregues: [], tel: {}, nomes: {} }; $('senha').value = ''; mostra('login'); $('quem').replaceChildren(); $('qn').textContent = 'Carregando a lista…';
  try { const r = await pede({ acao: 'encEquipe' }); $('quem').replaceChildren(...r.nomes.map(p => { const b = el('button', '', p.nome); b.dataset.id = p.id; b.setAttribute('aria-pressed', 'false'); b.onclick = () => { marca(p.id); $('senha').focus(); }; return b; })); $('qn').textContent = r.nomes.length ? 'Toque no seu nome' : 'Nenhum nome cadastrado ainda'; marca(r.nomes.length === 1 ? r.nomes[0].id : LS.g('enc_quem')); }
  catch (e) { $('qn').textContent = 'A lista não carregou'; diz(e.message); }
}
$('login').onsubmit = e => { e.preventDefault(); if (!$('quem').children.length) return telaEntrar(); if (!quem) return diz('Toque no seu nome.'); const senha = $('senha').value.trim(); if (!/^\d{6}$/.test(senha)) return diz('A senha tem 6 números.');
  ocupa($('ent'), 'Entrando…', async () => { $('senha').value = ''; const r = await pede({ acao: 'encEntrar', id: quem, senha }); chave = r.chave; eu = r.nome; LS.s('enc_chave', chave); LS.s('enc_nome', eu); LS.s('enc_quem', quem); casa(); }); };

/* ---------- lista ---------- */
let buscando = null;
const carrega = () => buscando = buscando || pede({ acao: 'encLista' }).then(r => { D = r; if (atual === 'casa') { diz(); pinta(); } }).catch(e => { if (atual === 'casa') diz(e.message); }).finally(() => { buscando = null; });
const data = t => { const m = /^(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d)/.exec(t || ''); return m ? new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00-04:00`) : null; };
const dias = t => { const d = data(t); return d ? Math.floor((Date.now() - d) / 864e5) : 0; };
const acha = (x, q) => { const n = norm(q).replace(/^(BLOCO|BL)/, '').replace(/^(\d[AB])/, '0$1').replace(/(APTO|AP)(?=\d)/, ''); return !n || norm(x.un).replace('BL', '').replace('AP', '').includes(n) || [x.nome, x.cod, x.outros].some(v => norm(v).includes(norm(q))); };
// o texto não leva nome nem código completo: só o necessário para a pessoa saber que é dela
const recado = x => `Olá! Chegou ${x.tipo === 'Envelope' ? 'uma correspondência' : 'uma encomenda'} para o ${x.un}${x.cod ? `, etiqueta final ${x.cod.slice(-4)}` : ''}. Está guardada na administração do Jardim Paradiso Alpínia.\n\nPara retirar, apresente o QR Code deste link:\n${new URL("qr/#" + x.id, location.href.split(/[?#]/)[0]).href}\n\nSe outra pessoa for buscar, encaminhe esta mensagem só para ela.`;
const linkWa = (x, tel) => { let n = so(tel); if (n.length === 10 || n.length === 11) n = '55' + n; return 'https://wa.me/' + (/^55\d{10,11}$/.test(n) ? n : '') + '?text=' + encodeURIComponent(recado(x)); };
function item(x, feita) {
  const d = el('div', 'li'), n = dias(x.em);
  if (!feita) d.append(el('span', 'tag' + (n > 6 ? ' v' : ''), n < 1 ? 'hoje' : n === 1 ? '1 dia' : n + ' dias'));
  d.append(el('b', '', x.un), el('p', '', [x.tipo, x.nome].filter(Boolean).join(' · ')), el('p', 'm', (x.cod || 'sem código') + (feita ? ` · retirada por ${x.ret || '(removido)'} em ${x.ent.slice(0, 16)}` : ` · recebida ${x.em.slice(0, 16)}`) + (!feita && x.av ? ' · WhatsApp aberto ' + x.av.slice(0, 16) : '')));
  if (feita) return d;
  const a = el('div', 'ac'), w = el('a', 'b w', x.av ? 'Avisar de novo' : 'Avisar'), b = el('button', '', 'Dar baixa'), m = el('button', '', 'Corrigir');
  w.href = linkWa(x, D.tel[x.un]); w.target = '_blank'; w.rel = 'noopener noreferrer'; w.onclick = () => avisou(x); b.onclick = () => { baixa(); escolhe(x.un, [x.id]); }; m.onclick = () => corrige(x); a.append(w, b, m); d.append(a); return d;
}
function avisou(x) { pede({ acao: 'encAviso', id: x.id }).then(r => { Object.assign(x, r.item); if (atual === 'casa') pinta(); }).catch(() => { }); }
function pinta() {
  const q = $('q').value, l = D.espera.filter(x => acha(x, q)).sort((a, b) => data(a.em) - data(b.em)); $('tot').textContent = `Aguardando retirada (${D.espera.length})`;
  $('lista').replaceChildren(...(l.length ? l.map(x => item(x)) : [el('p', 'vz', q ? 'Nada encontrado.' : 'Nenhuma encomenda aguardando.')]));
  $('feitas').replaceChildren(...(D.entregues.length ? D.entregues.map(x => item(x, 1)) : [el('p', 'vz', 'Nenhuma entrega ainda.')]));
}
$('q').oninput = pinta;

/* ---------- bloco, entrada e apartamento, em três toques ---------- */
function unidade(caixa, muda) {
  let bl = '', en = '', ap = '';
  const grade = (rot, cls, l, v, f) => { const t = el('p', 't', rot), g = el('div', 'gr ' + cls); l.forEach(([k, n]) => { const b = el('button', '', n); b.setAttribute('aria-pressed', k === v); b.onclick = () => f(k); g.append(b); }); return [t, g]; };
  const ver = () => {
    if (ap) { const b = el('button', 'un', val()); b.append(el('small', '', 'trocar')); b.onclick = () => poe(''); caixa.replaceChildren(b); return; }
    const p = [];
    if (!bl) p.push(...grade('Bloco', 'g8', Array.from({ length: 16 }, (_, i) => [String(i + 1).padStart(2, '0'), String(i + 1).padStart(2, '0')]), bl, v => { bl = v; ver(); }));
    else { const b = el('button', 'un', 'BL' + bl + en); b.append(el('small', '', 'trocar')); b.onclick = () => { if (en) en = ''; else bl = ''; ver(); }; p.push(b);
      if (!en) p.push(...grade('Entrada', 'g2', [['A', 'Entrada A'], ['B', 'Entrada B']], en, v => { en = v; ver(); }));
      else p.push(...grade('Apartamento', 'g8', [1, 2, 3, 4].flatMap(a => [1, 2, 3, 4].map(n => [`${a}0${n}`, `${a}0${n}`])), ap, v => { ap = v; ver(); muda(val()); })); }
    caixa.replaceChildren(...p);
  };
  const val = () => ap ? `BL${bl}${en} AP${ap}` : '', poe = v => { const m = /^BL(\d\d)([AB]) AP(\d{3})$/.exec(v || ''); [bl, en, ap] = m ? m.slice(1) : ['', '', '']; ver(); muda(val()); };
  ver(); return { val, poe };
}

/* ---------- foto e leitura ---------- */
let libs = null;
const carregaLib = () => libs = libs || Promise.all(['lib/zxing.js', 'lib/tesseract.min.js'].map(s => new Promise((ok, no) => { const x = el('script'); x.src = s; x.onload = ok; x.onerror = no; document.head.append(x); }))).catch(e => { libs = null; throw e; });
const abre = f => new Promise((ok, no) => { const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { i.solta = () => URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('Não consegui ler a foto. Tente de novo.')); }; i.src = u; });
// foto guardada bem menor que a original: ocupa pouco no Drive e a etiqueta continua legível
const reduz = i => { const k = Math.min(1, 1280 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .68); };

/* ---------- receber ---------- */
let R = null, vez = 0;
const run = unidade($('run'), v => { if (!R) return; $('nch').replaceChildren(...(D.nomes[v] || []).map(n => { const b = el('button', '', n); b.onclick = () => { $('nome').value = n; }; return b; })); const t = D.tel[v] || ''; if (!R.telMeu) $('tel').value = t; $('telm').textContent = t && !R.telMeu ? 'Último celular usado neste apartamento. Confira se é da mesma pessoa.' : ''; if (v) $('sug').hidden = true; });
$('tel').oninput = () => { if (R) R.telMeu = true; $('telm').textContent = ''; };
const tipos = [...$('tipo').children]; tipos.forEach(b => b.onclick = () => tipos.forEach(x => x.setAttribute('aria-pressed', x === b)));
function receber() { vez++; R = { id: novoId(), foto: '', outros: [] }; ['cod', 'nome', 'tel'].forEach(i => { $(i).value = ''; }); run.poe(''); tipos[0].onclick(); $('sug').hidden = true; $('r1').hidden = false; $('r2').hidden = true; $('rst').textContent = ''; mostra('rec'); carregaLib().catch(() => { }); }
$('ir-rec').onclick = $('rmais').onclick = receber;
async function etiqueta(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; const v = ++vez, meu = () => v === vez && atual === 'rec'; diz();
  let im; try { im = await abre(f); } catch (x) { return diz(x.message); } if (!meu()) return im.solta();
  R.foto = reduz(im); R.outros = []; $('rimg').src = R.foto; $('fig').hidden = false; $('r1').hidden = true; $('r2').hidden = false; $('cod').value = ''; $('sug').hidden = true; $('rl').hidden = false; $('rst').textContent = 'Lendo o código…';
  try {
    await carregaLib(); const c = await Etiqueta.codigos(im); if (!meu()) return; const tem = c.cods.length > 0;
    if (tem) { if (!$('cod').value) $('cod').value = c.cods[0]; R.outros = c.cods.slice(1); const ja = D.espera.find(x => casa1(x, c.cods)) || D.entregues.find(x => x.st !== 'Cancelada' && casa1(x, c.cods)); if (ja) { $('rl').hidden = true; $('rst').textContent = ''; return diz(`Esta etiqueta já foi recebida em ${ja.em.slice(0, 16)}, para ${ja.un}${ja.ent ? ', e entregue em ' + ja.ent.slice(0, 16) : ''}.`); } }
    $('rst').textContent = tem ? 'Código lido. Procurando o apartamento…' : 'Código de barras não lido. Tentando pelo texto…';
    const t = await Etiqueta.texto(im, c.ang).catch(() => null); if (!meu()) return;
    if (t) { if (!$('cod').value && t.rastreio) $('cod').value = t.rastreio; if (!$('nome').value) $('nome').value = t.nome; if (t.uni && !run.val()) { $('sut').textContent = t.uni; $('sus').onclick = () => run.poe(t.uni); $('sug').hidden = false; } }
    $('rst').textContent = !$('cod').value ? 'Não consegui ler o código. Digite ou fotografe mais de perto.' : !tem ? 'Código lido pelo texto. Confira com a foto.' : t && t.uni ? 'Código lido. Confira o apartamento.' : 'Código lido. Escolha o apartamento.';
  } catch { if (meu()) $('rst').textContent = 'A leitura automática falhou. Digite o código.'; }
  finally { im.solta(); if (v === vez) $('rl').hidden = true; }
}
const casa1 = (x, cods) => [x.cod, ...String(x.outros || '').split(' ')].some(c => c && cods.map(k => k.toUpperCase()).includes(c));
$('rcam').onchange = $('rgal').onchange = $('rcam2').onchange = etiqueta;
$('rman').onclick = () => { $('r1').hidden = true; $('r2').hidden = false; $('fig').hidden = true; $('rst').textContent = 'Digite o código da etiqueta.'; $('cod').focus(); };
$('rsal').onclick = () => {
  const un = run.val(), cod = $('cod').value.trim(), tel = so($('tel').value); if (!cod && !R.foto) return diz('Fotografe a etiqueta ou digite o código.'); if (!un) return diz('Escolha o bloco, a entrada e o apartamento.'); if (tel && !/^(55)?\d{10,11}$/.test(tel)) return diz('Confira o celular, com DDD.');
  ocupa($('rsal'), 'Salvando…', async () => {
    const r = await pede({ acao: 'encReceber', id: R.id, cod, outros: R.outros, un, nome: $('nome').value.trim(), tel, tipo: tipos.find(b => b.getAttribute('aria-pressed') === 'true').textContent, foto: R.foto.split(',')[1] || '' }), x = r.item; vez++;
    D.espera.push(x); if (tel) D.tel[un] = tel; mostra('rfim'); $('rres').textContent = [x.un, x.nome, x.cod && 'código ' + x.cod].filter(Boolean).join(' · '); $('rwa').href = linkWa(x, tel); $('rwa').onclick = () => avisou(x); $('rwm').textContent = tel ? 'O WhatsApp abre com o texto pronto. Confira e toque em enviar.' : 'Sem celular informado: o WhatsApp abre com o texto pronto e você escolhe o contato.'; $('rfim').focus();
  });
};
$('rvol').onclick = $('bvol').onclick = () => casa();

/* ---------- baixa ---------- */
let B = null;
const bun = unidade($('bun'), v => { if (v && B) escolhe(v); else $('b2').hidden = true; });
function baixa() { vez++; B = { op: novoId(), un: '' }; $('b2').hidden = true; $('b1').hidden = false; bun.poe(''); $('ret').value = ''; $('bst').textContent = 'Ou escolha o apartamento:'; $('bl').hidden = true; mostra('bx'); carregaLib().catch(() => { }); carrega(); }
$('ir-bx').onclick = $('bmais').onclick = baixa;
function escolhe(un, ids, qr) {
  const l = D.espera.filter(x => x.un === un); diz(); if (!l.length) { $('b2').hidden = true; $('bst').textContent = `Nenhuma encomenda aguardando para ${un}.`; return; }
  B.un = un; $('bst').textContent = 'Ou escolha o apartamento:'; if (bun.val() !== un) { bun.poe(un); if (ids) escolhe(un, ids, qr); return; }
  B.qr = qr ? ids[0] : "";
  $('bt').textContent = un; $('bqr').hidden = !qr; $('bli').replaceChildren(...l.map(x => { const a = el('label', 'ck'), c = el('input'), s = el('span', '', [x.tipo, x.nome].filter(Boolean).join(' · ')); c.type = 'checkbox'; c.value = x.id; c.checked = ids ? ids.includes(x.id) : l.length === 1; s.append(el('small', '', `${x.cod || 'sem código'} · recebida ${x.em.slice(0, 16)}`)); a.append(c, s); return a; }));
  $('rch').replaceChildren(...[...new Set(l.map(x => x.nome).filter(Boolean))].map(n => { const b = el('button', '', n); b.onclick = () => { $('ret').value = n; }; return b; })); $('b2').hidden = false; apaga(); $('b2').scrollIntoView({ block: 'start' });
}
// o QR do morador só diz qual é o pacote; quem retira continua informando o nome e assinando
async function porQr(id, meu) {
  await buscando; if (!meu()) return; const tem = () => D.espera.find(x => x.id === id); let x = tem(); if (!x) { await carrega(); if (!meu()) return; x = tem(); }
  if (x) return escolhe(x.un, [x.id], true); const j = D.entregues.find(x => x.id === id);
  $('bst').textContent = j ? `Este QR Code já foi usado: entregue em ${j.ent.slice(0, 16)}, para ${j.un}.` : 'Este QR Code não vale mais. Confira o apartamento e o nome:';
}
async function porCod(cods, meu) {
  let x = D.espera.find(x => casa1(x, cods)); if (!x && cods.length) { await carrega(); if (!meu()) return; x = D.espera.find(x => casa1(x, cods)); }
  if (x) return escolhe(x.un, [x.id]); const j = D.entregues.find(x => casa1(x, cods)); $('bst').textContent = !cods.length ? 'Não consegui ler o código. Fotografe mais de perto ou escolha o apartamento:' : j ? `Este pacote já foi entregue em ${j.ent.slice(0, 16)}, para ${j.un}.` : `O código ${cods[0]} não está na lista de espera. Escolha o apartamento:`;
}
// câmera ao vivo: lê o QR do morador ou o código de barras do pacote sem precisar bater foto
let cam = null; const fechaCam = () => { if (cam) cam.getTracks().forEach(t => t.stop()); cam = null; $('vid').srcObject = null; $('vivo').hidden = true; };
$('vfe').onclick = () => { vez++; fechaCam(); }; $('bvivo').hidden = !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
$('bvivo').onclick = async () => {
  const v = ++vez, meu = () => v === vez && atual === 'bx'; diz(); $('b2').hidden = true; $('vivo').hidden = false; $('vst').textContent = 'Abrindo a câmera…';
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); if (!meu()) return s.getTracks().forEach(t => t.stop());
    cam = s; $('vid').srcObject = s; await $('vid').play(); await carregaLib(); $('vst').textContent = 'Aponte para o QR Code ou para o código de barras'; let fora = 0;
    while (meu() && cam) {
      const r = $('vid').videoWidth ? await Etiqueta.quadro($('vid')) : { cods: [] }; if (!meu()) return;
      if (r.qr) { fechaCam(); $('bst').textContent = 'Conferindo…'; return await porQr(r.qr, meu); }
      if (r.cods.length && (D.espera.some(x => casa1(x, r.cods)) || ++fora > 5)) { fechaCam(); $('bst').textContent = 'Conferindo…'; return await porCod(r.cods, meu); }
      await new Promise(ok => setTimeout(ok, 120));
    }
  } catch (e) { if (v !== vez) return; fechaCam(); diz(/NotAllowed|Security/.test(e && e.name) ? 'A câmera não foi liberada para esta página. Libere no navegador ou use a foto.' : 'Não consegui abrir a câmera. Use a foto.'); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden && cam) { vez++; fechaCam(); } });
$('bcam').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; const v = ++vez, meu = () => v === vez && atual === 'bx'; diz(); $('bl').hidden = false; $('bst').textContent = 'Lendo o código…'; $('b2').hidden = true; let im;
  try { im = await abre(f); await carregaLib(); const c = await Etiqueta.codigos(im); let cods = c.cods; if (c.qr) return await porQr(c.qr, meu); if (!cods.length) { const t = await Etiqueta.texto(im, c.ang); cods = t.rastreio ? [t.rastreio] : []; } await buscando; if (!meu()) return;
    await porCod(cods, meu); }
  catch (x) { if (meu()) $('bst').textContent = 'A leitura falhou. Escolha o apartamento:'; } finally { if (im) im.solta(); if (v === vez) $('bl').hidden = true; }
};
const cv = $('ass'), cx = cv.getContext('2d'); let risco = 0, ant = null;
function apaga() { const k = 2, r = cv.getBoundingClientRect(); if (r.width) { cv.width = r.width * k; cv.height = r.height * k; } cx.setTransform(k, 0, 0, k, 0, 0); cx.fillStyle = '#fff'; cx.fillRect(0, 0, r.width, r.height); cx.strokeStyle = '#14205c'; cx.lineWidth = 2.6; cx.lineCap = cx.lineJoin = 'round'; risco = 0; ant = null; }
const pt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.onpointerdown = e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { } ant = pt(e); };
cv.onpointermove = e => { if (!ant) return; const p = pt(e); cx.beginPath(); cx.moveTo(...ant); cx.lineTo(...p); cx.stroke(); risco += Math.hypot(p[0] - ant[0], p[1] - ant[1]); ant = p; };
cv.onpointerup = cv.onpointercancel = () => { ant = null; };
$('limpa').onclick = apaga;
$('bsal').onclick = () => {
  const ids = [...$('bli').querySelectorAll('input:checked')].map(c => c.value), ret = $('ret').value.trim(); if (!ids.length) return diz('Marque o que está sendo entregue.'); if (ret.length < 3) return diz('Informe o nome de quem está retirando.'); if (risco < 60) return diz('Falta a assinatura.');
  ocupa($('bsal'), 'Registrando…', async () => { await pede({ acao: 'encBaixar', ids, ret, op: B.op, qr: !!B.qr && ids.includes(B.qr), ass: cv.toDataURL('image/png').split(',')[1] }); D.espera = D.espera.filter(x => !ids.includes(x.id)); $('bres').textContent = `${B.un} · ${ids.length === 1 ? '1 encomenda' : ids.length + ' encomendas'} · retirada por ${ret}`; apaga(); mostra('bfim'); $('bfim').focus(); carrega(); });
};

/* ---------- corrigir ---------- */
let M = null; const mun = unidade($('mun'), () => { });
function corrige(x) {
  M = x; mun.poe(''); $('mt').textContent = `${x.un} · ${[x.nome, x.cod].filter(Boolean).join(' · ')}`; mostra('mud');
  $('mcan')?.remove(); const b = el('button', '', 'Cancelar este registro'); b.id = 'mcan'; let certo = false;
  b.onclick = () => { if (!certo) { certo = true; b.textContent = 'Toque de novo para cancelar o registro'; return; } ocupa(b, 'Cancelando…', async () => { await pede({ acao: 'encMudar', id: x.id, cancelar: true }); casa(); }); }; $('mud').append(b);
}
$('msal').onclick = () => { const un = mun.val(); if (!un) return diz('Escolha o apartamento certo.'); ocupa($('msal'), 'Salvando…', async () => { await pede({ acao: 'encMudar', id: M.id, un }); casa(); }); };

document.addEventListener('visibilitychange', () => { if (!document.hidden && atual === 'casa') carrega(); });
// vindo do app de gestão: o passe do endereço vale uma vez e some da barra na hora
async function porPasse(passe) {
  mostra('login'); $('quem').replaceChildren(); $('qn').textContent = 'Abrindo…'; $('login').inert = true;
  try { const r = await pede({ acao: 'encPasse', passe }); chave = r.chave; eu = r.nome; LS.s('enc_chave', chave); LS.s('enc_nome', eu); casa(); }
  catch (e) { if (chave && eu) casa(); else { await telaEntrar(); diz(e.message); } } finally { $('login').inert = false; }
}
const passe = (/^#p=([a-z0-9]{32})$/.exec(location.hash) || [])[1]; if (passe) history.replaceState(null, '', location.pathname);
if (passe && !APP) porPasse(passe); else if (chave && eu) casa(); else if (APP) casa(); else telaEntrar();
