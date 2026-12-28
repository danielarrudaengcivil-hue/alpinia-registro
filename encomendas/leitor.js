/* Leitura da etiqueta no próprio celular: código de barras e QR (zxing-wasm, MIT) e texto (Tesseract, Apache 2.0).
   Nada é enviado a outros serviços; as bibliotecas ficam nesta mesma pasta. */
window.Etiqueta = (() => {
  const L = "lib/", LINEAR = /Code|Codabar|ITF|EAN|UPC/i;
  let ocr = null, prep = false;
  const tela = (im, w, h, g = 0) => { // desenha já girado de g graus, para o texto ficar em pé
    const q = ((Math.round(g / 90) * 90) % 360 + 360) % 360, s = q % 180 !== 0, c = document.createElement("canvas"); c.width = s ? h : w; c.height = s ? w : h;
    const x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.translate(c.width / 2, c.height / 2); x.rotate(-g * Math.PI / 180); x.drawImage(im, -w / 2, -h / 2, w, h); return c; };
  const cabe = (im, lado) => { const k = Math.min(1, lado / Math.max(im.width, im.height)); return [Math.round(im.width * k), Math.round(im.height * k)]; };
  const dados = c => c.getContext("2d").getImageData(0, 0, c.width, c.height);
  // o rastreio é o código que serve para achar o pacote depois; chave de nota fiscal (44 números) e links ficam de fora
  const serve = t => /^[A-Za-z0-9-]{6,34}$/.test(t);
  const peso = a => (/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(a.t) ? 8 : 0) + (LINEAR.test(a.f) ? 2 : 0) + a.n + (/^\d{5}-?\d{3}$/.test(a.t) ? -9 : 0);
  // inclinação medida pelos cantos do código: a etiqueta quase nunca está reta
  const inclina = a => { const p = a.position, q = p && p.topLeft && p.topRight; if (!q || p.topLeft.x === p.topRight.x && p.topLeft.y === p.topRight.y) return a.orientation; return Math.round(Math.atan2(p.topRight.y - p.topLeft.y, p.topRight.x - p.topLeft.x) * 1800 / Math.PI) / 10; };
  const pronta = () => { if (!prep) { prep = true; ZXingWASM.prepareZXingModule({ overrides: { locateFile: (p, d) => p.endsWith(".wasm") ? L + p : d + p } }); } };
  // QR Code de retirada, gerado por esta página e mostrado no celular do morador
  const retirada = l => { for (const a of l) { const m = /^ALP:([a-z0-9]{10,24})$/.exec(String(a.text || "").trim()); if (m) return m[1]; } return ""; };
  // leitura rápida de um quadro da câmera ao vivo
  async function quadro(video) {
    const k = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight)), l = await (pronta(), ZXingWASM.readBarcodes(dados(tela(video, Math.round(video.videoWidth * k), Math.round(video.videoHeight * k))), { tryHarder: true, tryRotate: true, tryInvert: false, maxNumberOfSymbols: 6 }));
    return { qr: retirada(l), cods: l.map(a => String(a.text || "").trim()).filter(serve) };
  }
  async function codigos(im) {
    pronta(); let qr = "";
    const m = new Map(); let ang = null, lin = false;
    for (const lado of [4000, 2600, 1600]) {
      const [w, h] = cabe(im, lado), l = await ZXingWASM.readBarcodes(dados(tela(im, w, h)), { tryHarder: true, tryRotate: true, tryInvert: false, maxNumberOfSymbols: 12 });
      for (const a of l) { const t = String(a.text || "").trim(), ln = LINEAR.test(a.format); if (ang === null || ln && !lin) { ang = inclina(a); lin = ln; } if (serve(t)) { const v = m.get(t) || { t, f: a.format, n: 0 }; v.n++; if (ln) v.f = a.format; m.set(t, v); } }
      qr = qr || retirada(l); if (m.size || qr) break;
    }
    return { cods: [...m.values()].sort((a, b) => peso(b) - peso(a)).map(a => a.t), ang, qr };
  }
  const limpo = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  // unidade só quando bloco, entrada e apartamento aparecem inteiros; o resto fica para a pessoa escolher
  function unidade(txt) {
    const t = limpo(txt).replace(/[^A-Z0-9]+/g, " "), AP = "(?:APARTAMENTO|APTO|APT|AP)", BL = "(?:BLOCO|BLC|BL|B)", N = "([1-4IL][O0DQ][1-4])", B = "([O0]?[1-9]|1[0-6])", E = "(?:ENTRADA |ENT )?([AB])";
    const f = (b, e, a) => "BL" + b.replace("O", "0").padStart(2, "0") + e + " AP" + a.replace(/^[IL]/, "1").replace(/[ODQ]/, "0"); let m;
    if (m = new RegExp(`\\b${BL} ?${B} ?${E} ?${AP} ?${N}\\b`).exec(t)) return f(m[1], m[2], m[3]);
    if (m = new RegExp(`\\b${AP} ?${N} ?${BL} ?${B} ?${E}\\b`).exec(t)) return f(m[2], m[3], m[1]);
    if (m = new RegExp(`\\b${BL} ?${B} ?${E} ${N}\\b`).exec(t)) return f(m[1], m[2], m[3]);
    if (m = new RegExp(`\\b${N} ?${BL} ?${B} ?${E}\\b`).exec(t)) return f(m[2], m[3], m[1]);
    return "";
  }
  // nome: a linha logo antes do endereço do condomínio
  function nome(txt) {
    const d = /DESTINAT[ÁA]RIO: *(\p{L}{3,}(?: \p{L}{2,}){1,6})/iu.exec(txt); if (d) return d[1].slice(0, 80);
    const l = txt.split("\n").map(s => s.replace(/[^\p{L} '-]+/gu, " ").replace(/\s+/g, " ").trim()), i = l.findIndex(s => /TRAVESSA|CANOA|QUE[BR]RADA|RUA ?PRAIA/.test(limpo(s)));
    for (let j = i - 1; j >= 0 && j >= i - 4; j--) { const p = l[j].split(" ").filter(x => x.length > 1); if (p.length > 1 && l[j].length > 7 && !/REMET|DESTIN|LTDA|COMERCIO|BLOCO|\bAP\b|TARUMA/.test(limpo(l[j]))) return p.join(" ").slice(0, 80); }
    return "";
  }
  async function texto(im, ang) {
    if (!ocr) ocr = Tesseract.createWorker("por", 1, { workerPath: L + "worker.min.js", corePath: L, langPath: L, workerBlobURL: false }).then(async w => { await w.setParameters({ tessedit_pageseg_mode: "11" }); return w; }).catch(e => { ocr = null; throw e; });
    const w = await ocr, [a, b] = cabe(im, 2800); let m = null;
    for (const g of ang === null ? [0, 90, -90, 180] : [ang]) { const r = (await w.recognize(tela(im, a, b, g))).data, p = r.text.split(/\s+/).filter(x => /^[\p{L}]{4,}$/u.test(x)).length; if (!m || p > m.p) m = { p, t: r.text, g }; }
    const r = /\b[A-Z]{2}\s?\d{3}\s?\d{3}\s?\d{3}\s?BR\b/.exec(m.t);
    return { txt: m.t, uni: unidade(m.t), nome: nome(m.t), rastreio: r ? r[0].replace(/\s/g, "") : "", p: m.p, g: m.g };
  }
  return { quadro, codigos, texto, unidade };
})();
