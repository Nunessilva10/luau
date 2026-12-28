/* Luau Vintage · cardapio do cliente. Tudo vem do banco e se atualiza sozinho. */
(function () {
  inicio = "cardapio"; tela = "cardapio";
  const TERMOS = ["Carne", "Coração", "Frango", "Queijo", "Bacon", "Misto", "Pão de alho", "Camarão", "Feijão", "Coca-Cola", "Guaraná", "Fanta", "Refrigerante", "Água", "H2O", "Caldinho", "Espetinho"];
  const APELIDOS = { 1: "espeto churrasco", 2: "espeto churrasco", 3: "coalho espeto churrasco", 4: "espeto churrasco", 5: "espeto churrasco", 6: "coalho espeto churrasco", 7: "espeto churrasco", 8: "espeto churrasco", 10: "caldo", 11: "caldo", 12: "refrigerante refri", 13: "refrigerante refri cocacola coke", 14: "refrigerante refri laranja", 15: "agua mineral", 16: "agua mineral", 17: "refrigerante refri cocacola coke 1l garrafa", 18: "refrigerante refri 1l garrafa", 19: "agua saborizada limao", 20: "agua saborizada limao" };
  const INSTA = "https://www.instagram.com/" + LUGAR.instagram + "/";
  const btnInsta = '<a class="btn insta" href="' + INSTA + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6" fill="currentColor"/></svg>Seguir o Luau no Instagram</a>';

  /* ---------- guarda deste celular ---------- */
  const KEY = "luau";
  const ler = (k, d) => { try { const v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
  const gravar = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)) } catch (e) {} };
  let dev = ler(":dev", ""); if (!dev) { dev = uuid(); gravar(":dev", dev) }
  let E = Object.assign({ ver: 0, menu: [], extras: [], cfg: null, aberto: false, teste: false, pedidos: [], chamado: null }, ler(":cardapio", {}));   // o cardapio guardado aparece na hora, mesmo com sinal fraco
  let sacola = ler(":sacola", []), form = { nome: ler(":nome", ""), obs: "", mesa: "", metodo: ler(":metodo", "") };
  const olhar = /[?&]vista=olhar/.test(location.search); if (olhar) document.body.classList.add("olhar");

  /* ---------- mesa: vem do QR e vale 12 horas ---------- */
  const limpaMesa = t => String(t || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
  const mesaURL = limpaMesa(new URLSearchParams(location.search).get("mesa")), MESA_VALE = 12 * 36e5;
  let mesaQR = null, balcao = false;   // balcao: quem abriu pelo QR geral confirmou que nao esta em mesa
  if (mesaURL) {
    gravar(":mesa", { m: /^avulso$/i.test(mesaURL) ? "avulso" : mesaURL.replace(/^0+(?=\d+$)/, ""), em: Date.now(), qr: true });
    const u = new URL(location.href); u.searchParams.delete("mesa"); history.replaceState(history.state, "", u.pathname + u.search + u.hash);
  }
  function confereMesa() {
    const g = ler(":mesa", null), vale = g && Date.now() - g.em < MESA_VALE && Date.now() >= g.em && (!E.cfg || g.m === "avulso" || E.cfg.mesas.includes(g.m)), antes = mesaQR + "|" + form.mesa;
    mesaQR = vale && g.qr ? g.m : null; balcao = !!(vale && g.ok); form.mesa = vale && !g.qr ? g.m : "";
    if (g && !vale) gravar(":mesa", null);
    return antes !== mesaQR + "|" + form.mesa;
  }
  confereMesa();
  const escolheMesa = m => { form.mesa = m; gravar(":mesa", m ? { m, em: Date.now(), qr: false } : null) };
  /* leu o QR errado ou mudou de lugar: volta a escolher na lista */
  const trocaMesa = () => { escolheMesa(mesaQR === "avulso" ? "" : mesaQR); mesaQR = null; pintaChip(); pintaSacola(); pintaGarcom(); const s = tela === "garcom" ? $("#gmesa") : $("#fmesa"); if (s) s.focus() };
  const opcoesMesa = av => '<option value="">Escolha sua mesa</option>' + E.cfg.mesas.concat(av ? "avulso" : []).map(m => '<option value="' + esc(m) + '"' + (form.mesa === m ? " selected" : "") + ">" + (m === "avulso" ? "Não estou em mesa, retiro no balcão" : nomeMesa(m)) + "</option>").join("");

  const item = id => E.menu.find(i => i.id == id), extra = id => E.extras.find(e => e.id == id);
  const serve = (e, i) => e.on && (e.cats.includes(i.cat) || e.itens.includes(i.id)), extrasDe = i => E.extras.filter(e => serve(e, i));
  const qtdSacola = () => sacola.reduce((a, l) => a + l.qtd, 0), qtdItem = id => sacola.filter(l => l.id == id).reduce((a, l) => a + l.qtd, 0);
  /* quantos ainda cabem na sacola: o estoque manda, quando o Luau esta contando */
  const cabe = i => { const r = (item(i.id) || i).resta; return r ? Math.min(30, r - qtdItem(i.id)) : 30 };
  const unit = l => item(l.id).preco + l.ex.reduce((a, e) => a + (extra(e) ? extra(e).preco : 0), 0);
  const arred = n => Math.round(n * 100) / 100, totSacola = () => arred(sacola.reduce((a, l) => a + l.qtd * unit(l), 0));
  const totBebida = () => arred(sacola.filter(l => E.cfg.bebidas.includes(item(l.id).cat)).reduce((a, l) => a + l.qtd * unit(l), 0));
  const detalhe = l => l.ops.concat(l.ex.map(e => "+ " + extra(e).nome), l.obs || []).join(", ");
  function limpaSacola() { sacola = sacola.filter(l => l.qtd > 0 && item(l.id) && !item(l.id).esgotado); sacola.forEach(l => l.ex = l.ex.filter(e => extra(e) && serve(extra(e), item(l.id)))); gravar(":sacola", sacola) }

  /* ---------- cardapio ---------- */
  const mais = i => i.esgotado ? "" : (qtdItem(i.id) ? '<b class="tem">' + qtdItem(i.id) + "</b>" : "") + '<button class="soma" data-um="' + i.id + '" aria-label="Escolher ' + esc(i.nome) + '">+</button>';
  function pintaCardapio() {
    if (!E.cfg) { $("#menu").innerHTML = '<div class="card vazio"><b>Carregando o cardápio</b>Só um instante.</div>'; return }
    const cats = E.cfg.categorias.filter(c => E.menu.some(i => i.cat === c)), dest = E.menu.filter(i => i.destaque).sort((a, b) => a.destaque - b.destaque);
    $("#menu").innerHTML = '<div class="barcat"><div class="cats">' + cats.map((c, n) => '<button class="cat' + (n ? "" : " on") + '" data-cat="' + n + '">' + esc(c) + "</button>").join("") + '</div><button class="lupa" id="lupa" aria-label="Buscar no cardápio">' + LUPA + "</button></div>" +
      (dest.length ? '<h3>Destaques da brasa</h3><div class="dest">' + dest.map(i => '<div class="dcard' + (i.esgotado ? " esgot" : "") + '"><button class="ver" data-ver="' + i.id + '"><img src="' + esc(foto(i)) + '" alt=""><span class="n">' + esc(i.nome) + '</span><span class="p">' + (i.esgotado ? "Esgotado" : fmt(i.preco)) + "</span></button>" + mais(i) + "</div>").join("") + "</div>" : "") +
      cats.map((c, n) => '<h3 id="c' + n + '">' + esc(c) + '</h3><div class="grade">' + E.menu.filter(i => i.cat === c).map(i =>
        '<div class="fitem' + (i.esgotado ? " esgot" : "") + '"><button class="ver" data-ver="' + i.id + '"><span class="n">' + esc(i.nome) + (i.obs ? "<small>" + esc(i.obs) + "</small>" : "") + '<span class="p">' + (i.esgotado ? '<span class="selo" style="display:inline-block;color:#fff">Esgotado</span>' : fmt(i.preco)) + '</span></span><span class="f"><img src="' + esc(foto(i)) + '" alt="" loading="lazy"></span></button>' + mais(i) + "</div>").join("") + "</div>").join("") + '<p class="ilus" style="font-size:11px">Fotos ilustrativas · <a href="creditos.html" style="color:inherit;display:inline-block;padding:8px 4px">créditos</a></p>';
    $("#lupa").onclick = abreBusca;
    $$("[data-cat]").forEach(b => b.onclick = () => { $$("[data-cat]").forEach(x => x.classList.toggle("on", x === b)); document.getElementById("c" + b.dataset.cat).scrollIntoView({ behavior: "smooth", block: "start" }) });
    $$("[data-ver],[data-um]").forEach(b => b.onclick = () => { const i = item(b.dataset.ver || b.dataset.um); i.esgotado ? toast(i.nome + " esgotou por hoje.") : ficha(i) });
  }

  /* ---------- busca com sugestoes (mesma ideia da tapiocaria) ---------- */
  const LUPA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
  const norm = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/-/g, " ").replace(/\bh20\b/g, "h2o");
  const SOLTAS = /\b(com|de|da|do|e)\b/g, semSoltas = t => t.replace(SOLTAS, m => "#".repeat(m.length)), solta = p => /^(com|de|da|do|e)$/.test(p);   // "co" nao pode achar "com"
  const tem = (t, p) => (solta(p) ? t : semSoltas(t)).includes(" " + p);
  const texto = i => " " + norm(i.nome + " " + i.cat + " " + (i.obs || "") + " " + (APELIDOS[i.id] || ""));
  function acha(q) {
    const ps = norm(q).split(/\s+/).filter(Boolean); if (!ps.length) return [];
    const nota = i => { const n = norm(i.nome); return n.startsWith(ps.join(" ")) ? 0 : (" " + n).includes(" " + ps.join(" ")) ? 1 : ps.every(p => (" " + n).includes(" " + p)) ? 2 : 3 };
    return E.menu.filter(i => { const t = texto(i); return ps.every(p => tem(t, p)) }).sort((a, b) => nota(a) - nota(b) || !!a.esgotado - !!b.esgotado);
  }
  function completa(q) {   // o resto da palavra que aparece apagado no campo
    const n = norm(q); if (!n.trim()) return "";
    const t = TERMOS.concat(E.menu.map(i => i.nome)).find(x => norm(x).startsWith(n) && x.length > q.length && acha(x).length);
    return t ? t.slice(q.length) : "";
  }
  const marca = (nome, q) => { const ps = norm(q).split(/\s+/).filter(Boolean), n = " " + semSoltas(norm(nome)); let m = null; ps.forEach(p => { const k = n.indexOf(" " + p); if (k >= 0 && !m) m = [k, k + p.length] }); return m ? esc(nome.slice(0, m[0])) + "<mark>" + esc(nome.slice(m[0], m[1])) + "</mark>" + esc(nome.slice(m[1])) : esc(nome) };
  function abreBusca() { buscando = true; $("#busca").classList.add("on"); $("#q").value = ""; pintaBusca(); $("#q").focus(); historico() }
  function fechaBusca() { if (!buscando) return; buscando = false; $("#busca").classList.remove("on"); $("#q").blur(); historico() }
  function pintaBusca() {
    const q = $("#q").value, l = q.trim() ? acha(q) : E.menu.filter(i => i.destaque), n = norm(q).trim();
    $("#resto").innerHTML = "<i>" + esc(q) + "</i>" + esc(completa(q)); $("#limpaq").hidden = !q;
    const ts = TERMOS.filter(t => (!n || (" " + norm(t)).includes(" " + n)) && norm(t) !== n && acha(t).length).slice(0, n ? 4 : 8);
    $("#achados").innerHTML = (ts.length ? '<div class="termos">' + ts.map(t => "<button data-termo='" + esc(t) + "'>" + esc(t) + "</button>").join("") + "</div>" : "") +
      (l.length ? '<p class="qtos">' + (q.trim() ? l.length + (l.length === 1 ? " opção" : " opções") : "Destaques da casa") + "</p>" + l.map(i => '<div class="ach' + (i.esgotado ? " esgot" : "") + '"><button class="ver" data-ach="' + i.id + '"><img src="' + foto(i) + '" alt=""><span><b>' + marca(i.nome, q) + "</b><small>" + (i.esgotado ? "Esgotado por hoje" : fmt(i.preco)) + "</small></span></button>" + (i.esgotado ? "" : (qtdItem(i.id) ? '<em>' + qtdItem(i.id) + "</em>" : "") + '<button class="mm" data-achmais="' + i.id + '" aria-label="Adicionar ' + esc(i.nome) + '">+</button>') + "</div>").join("")
        : '<div class="vazio"><b>Não achamos "' + esc(q.trim()) + '"</b>Tente carne, camarão ou Coca-Cola.</div>');
    $$("[data-termo]").forEach(b => b.onclick = () => { $("#q").value = b.dataset.termo; pintaBusca(); $("#achados").scrollTop = 0 });
    $$("[data-achmais]").forEach(b => b.onclick = () => { $("#q").blur(); ficha(item(b.dataset.achmais)) });
    $$("[data-ach]").forEach(b => b.onclick = () => { const i = item(b.dataset.ach); if (i.esgotado) return toast(i.nome + " esgotou por hoje."); $("#q").blur();
      ficha(i) });
  }
  $("#q").oninput = pintaBusca;
  $("#q").onkeydown = e => {
    const c = completa($("#q").value);
    if (c && (e.key === "Enter" || (e.key === "ArrowRight" && $("#q").selectionStart === $("#q").value.length))) { e.preventDefault(); $("#q").value += c; pintaBusca() } else if (e.key === "Enter") $("#q").blur();
  };
  $("#limpaq").onclick = () => { $("#q").value = ""; pintaBusca(); $("#q").focus() };
  $("#fechaq").onclick = window.fechaBusca = fechaBusca;
  function mudouSacola() {
    limpaSacola();
    const dx = $("#menu .dest") ? $("#menu .dest").scrollLeft : 0, x = $("#menu .cats") ? $("#menu .cats").scrollLeft : 0, on = $("#menu .cat.on") ? $("#menu .cat.on").dataset.cat : "0";
    pintaCardapio(); if ($("#menu .cats")) $("#menu .cats").scrollLeft = x; if ($("#menu .dest")) $("#menu .dest").scrollLeft = dx; $$("#menu .cat").forEach(c => c.classList.toggle("on", c.dataset.cat === on));
    if (buscando) pintaBusca(); pintaSacola(); pintaNav();
  }

  /* ---------- ficha do item: o + sempre passa por aqui, para a pessoa decidir o complemento ---------- */
  function ficha(i) {
    if (!i || i.esgotado) return;
    let q = 1, nenhum = false; const ops = i.opcoes || E.cfg.opcoes[i.cat] || [], sel = new Set(), ex = new Set(), comps = extrasDe(i), ponto = ops.includes("Ao ponto");
    abrir('<img class="heroi" src="' + esc(foto(i)) + '" alt=""><h2 style="margin-top:14px">' + esc(i.nome) + '</h2><p class="sub" style="margin:0">' + (i.obs ? esc(i.obs) : "") + "</p>" +
      (ops.length ? "<label>Como você prefere?</label><div class='ops'>" + ops.map(o => '<button class="op" data-op="' + esc(o) + '">' + esc(o) + "</button>").join("") + "</div>" : "") +
      (comps.length ? "<label id='lcomp'>Quer complementar? Escolha uma opção</label><div class='comps'>" + comps.map(e => '<button class="comp" aria-pressed="false" data-ex="' + e.id + '"><i></i><span>' + esc(e.nome) + "</span><b>" + (e.preco ? "+ " + fmt(e.preco) : "grátis") + "</b></button>").join("") + '<button class="comp nao" aria-pressed="false" data-nao><i></i><span>Não quero complemento</span></button></div>' : "") +
      '<label for="fobs">Observação (opcional)</label><input id="fobs" maxlength="100" placeholder="Escreva aqui se precisar">' +
      '<div class="rod fixo"><div class="step"><button class="mm" data-q="-1" aria-label="Menos um">−</button><span class="qt">1</span><button class="mm" data-q="1" aria-label="Mais um">+</button></div><button class="btn" data-add></button></div><button class="btn sec" data-fecha>Voltar ao cardápio</button>');
    const f = $("#folha"), liga = (b, v) => { b.classList.toggle("on", v); b.setAttribute("aria-pressed", v) };
    const upd = () => { f.querySelector(".qt").textContent = q; f.querySelector("[data-add]").textContent = "Adicionar · " + fmt(unit({ id: i.id, ex: [...ex] }) * q) };
    f.querySelectorAll("[data-ex]").forEach(b => b.onclick = () => { const e = +b.dataset.ex, t = ex.has(e); t ? ex.delete(e) : ex.add(e); liga(b, !t); nenhum = false; liga(f.querySelector("[data-nao]"), false); upd() });
    if (comps.length) f.querySelector("[data-nao]").onclick = () => { nenhum = !nenhum; ex.clear(); f.querySelectorAll("[data-ex]").forEach(b => liga(b, false)); liga(f.querySelector("[data-nao]"), nenhum); upd() };
    f.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { const lim = cabe(i); if (+b.dataset.q > 0 && q >= lim) return lim < 30 ? toast(lim > 0 ? soRestam(item(i.id).resta, i.nome) : "Você já colocou na sacola tudo o que resta.") : 0; q = Math.max(1, q + +b.dataset.q); upd() });
    f.querySelectorAll("[data-op]").forEach(b => b.onclick = () => {
      const o = b.dataset.op, tinha = sel.has(o); if (ponto) { sel.clear(); f.querySelectorAll(".op").forEach(x => x.classList.remove("on")) }
      tinha ? sel.delete(o) : sel.add(o); b.classList.toggle("on", !tinha);
    });
    f.querySelector("[data-add]").onclick = () => {
      if (comps.length && !ex.size && !nenhum) { const l = $("#lcomp"); l.classList.remove("falta"); void l.offsetWidth; l.classList.add("falta"); l.scrollIntoView({ block: "center", behavior: "smooth" }); return toast("Escolha um complemento ou marque que não quer.") }
      if (q > cabe(i)) return toast(cabe(i) > 0 ? soRestam(cabe(i), i.nome) : "Você já colocou na sacola tudo o que resta.");
      const obs = $("#fobs").value.trim(), o = [...sel], e = E.extras.map(x => x.id).filter(x => ex.has(x));
      const igual = sacola.find(l => l.id === i.id && l.obs === obs && l.ops.join() === o.join() && l.ex.join() === e.join());
      igual ? igual.qtd = Math.min(30, igual.qtd + q) : sacola.push({ id: i.id, qtd: q, ops: o, ex: e, obs });
      fechar(); mudouSacola(); toast(q + "x " + i.nome + " na sacola");
    };
    upd();
  }

  /* ---------- sacola ---------- */
  const NOTA = { pix: "Paga agora, pelo celular", cartao: "Paga agora, com crédito ou débito", dinheiro: "Paga no final, para a equipe", maquininha: "Paga no final, crédito ou débito" };
  const temPix = () => E.cfg.metodos.pix && E.pix_ok !== false;   // sem chave cadastrada, o Pix nem aparece
  const metodos = () => Object.keys(METODOS).filter(m => E.cfg.metodos[m] && (m !== "cartao" || E.cartao) && (m !== "pix" || temPix()));
  function pintaSacola() {
    if (!E.cfg) return; limpaSacola(); const c = $("#sacola");
    if (!sacola.length) { c.innerHTML = '<div class="card vazio"><b>Sua sacola está vazia</b>Escolha o que quer no cardápio e volte aqui.<button class="btn" data-ir="cardapio">Ver o cardápio</button></div>'; return ligaIr(c) }
    const beb = totBebida(), com = arred(totSacola() - beb), ms = metodos(), pode = E.aberto || E.teste; if (!ms.includes(form.metodo)) form.metodo = ms.length === 1 ? ms[0] : "";
    c.innerHTML = '<div class="card">' + sacola.map((l, n) => { const i = item(l.id), ex = detalhe(l);
      return '<div class="linha"><div class="n">' + esc(i.nome) + "<small>" + fmt(unit(l) * l.qtd) + (ex ? " · " + esc(ex) : "") + '</small></div><button class="mm" data-l="' + n + '" data-d="-1" aria-label="Tirar um">−</button><span class="qt">' + l.qtd + '</span><button class="mm" data-l="' + n + '" data-d="1" aria-label="Mais um">+</button></div>' }).join("") +
      (E.separado && beb && com ? '<div class="parte"><span>Comidas</span><b>' + fmt(com) + '</b></div><div class="parte"><span>Bebidas</span><b>' + fmt(beb) + "</b></div>" : "") + '<div class="total"><span>Total</span><span>' + fmt(totSacola()) + "</span></div>" + (E.separado && beb && com ? '<p class="aviso">Comidas e bebidas são cobradas em dois pagamentos.</p>' : "") + "</div>" +
      '<div class="card">' + (mesaQR === "avulso" ? '<label id="londe" style="margin-top:0">Você está em uma mesa?</label><div class="paga" role="radiogroup" aria-labelledby="londe"><button role="radio" aria-checked="false" data-trocam><b>Sim, estou em uma mesa</b><small>Diga qual e a gente leva até você</small></button><button role="radio" aria-checked="' + balcao + '" class="' + (balcao ? "on" : "") + '" data-balcao><b>Não, retiro no balcão</b><small>A gente chama pelo seu nome</small></button></div>' : mesaQR ? '<div class="chipmesa" style="margin:0">' + nomeMesa(mesaQR) + '</div><p class="aviso">Não é essa mesa? <button class="trocam" data-trocam>Trocar</button></p>' : '<label for="fmesa" style="margin-top:0">Em qual mesa você está?</label><select id="fmesa">' + opcoesMesa(true) + "</select>") +
      (cad ? '<div class="meucad"><span><b>' + esc(cad.nome) + "</b>" + telBonito(cad.tel) + '</span><button id="editacad">Editar</button></div>' : "") + ('<label for="fnome">' + (cad ? "Nome neste pedido" : "Seu nome") + '</label><input id="fnome" maxlength="30" required autocomplete="given-name" value="' + esc(form.nome) + '">') + (mesaQR === "avulso" ? "" : '<p class="aviso">Cada pessoa da mesa pode ter a sua comanda: é só pedir pelo próprio celular ou trocar o nome aqui.</p>') +
      '<label for="fobsp">Observação do pedido (opcional)</label><textarea id="fobsp" rows="2" maxlength="200">' + esc(form.obs) + "</textarea>" +
      '<label id="lpaga">Como você quer pagar?</label><div class="paga" role="radiogroup" aria-labelledby="lpaga">' + ms.map(m => '<button role="radio" aria-checked="' + (form.metodo === m) + '" class="' + (form.metodo === m ? "on" : "") + '" data-met="' + m + '"><b>' + METODOS[m] + "</b><small>" + NOTA[m] + "</small></button>").join("") + "</div>" +
      (pode ? "" : '<p class="faixa">O Luau está fechado agora. ' + textoHorario(E.cfg.horario) + ".</p>") +
      '<button class="btn" id="enviar"' + (pode ? "" : " disabled") + ">Enviar pedido · " + fmt(totSacola()) + '</button><button class="btn sec" data-ir="cardapio">Voltar ao cardápio</button></div>';
    c.querySelectorAll("[data-l]").forEach(b => b.onclick = () => { const l = sacola[+b.dataset.l], i = item(l.id); if (+b.dataset.d > 0 && i.resta && cabe(i) < 1) return toast(soRestam(i.resta, i.nome)); l.qtd = Math.min(30, l.qtd + +b.dataset.d); mudouSacola() });
    c.querySelectorAll("[data-met]").forEach(b => b.onclick = () => { form.metodo = b.dataset.met; gravar(":metodo", form.metodo); c.querySelectorAll("[data-met]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b) }) });
    $("#fnome").oninput = e => form.nome = e.target.value; $("#fobsp").oninput = e => form.obs = e.target.value;
    if (c.querySelector("[data-trocam]")) c.querySelector("[data-trocam]").onclick = trocaMesa;
    if (c.querySelector("[data-balcao]")) c.querySelector("[data-balcao]").onclick = () => { balcao = true; gravar(":mesa", { m: "avulso", em: Date.now(), qr: true, ok: true }); pintaSacola() };
    if ($("#fmesa")) $("#fmesa").onchange = e => { escolheMesa(e.target.value); pintaChip(); pintaGarcom() };
    $("#enviar").onclick = enviar; if ($("#editacad")) $("#editacad").onclick = () => cadastro(); ligaIr(c);
  }

  /* ---------- cadastro rapido (opcional) ---------- */
  let cad = ler(":cad", null), depois = ler(":depois", false);
  function cadastro(segue) {
    abrir('<div class="centro"><h2>' + (cad ? "Seus dados" : "Quer deixar seu contato?") + '</h2><p class="sub">' + (segue ? "Assim o Luau fala com você se precisar, e na próxima já está tudo preenchido." : "O Luau usa para falar com você sobre o pedido.") + '</p></div><label for="cnome">Seu nome</label><input id="cnome" maxlength="40" autocomplete="name" value="' + esc(cad ? cad.nome : form.nome) + '"><label for="ctel">WhatsApp com DDD</label><input id="ctel" type="tel" inputmode="numeric" maxlength="19" autocomplete="tel-national" placeholder="(81) 90000-0000" value="' + (cad ? telBonito(cad.tel) : "") + '">' +
      '<label class="aceite"><input type="checkbox" id="cok"' + (cad && cad.novidades ? " checked" : "") + '><span>Quero receber novidades e promoções do Luau no WhatsApp</span></label><p class="erro" id="cerro" role="alert"></p>' +
      '<button class="btn" data-salva>' + (segue ? "Salvar e enviar pedido" : "Salvar") + '</button><button class="btn sec" data-depois>' + (segue ? "Deixar para depois e enviar" : "Voltar") + "</button>" + (cad ? '<p class="centro"><button class="tira" id="capaga">Apagar meus dados</button></p>' : ""));
    const f = $("#folha"), t = $("#ctel"); t.oninput = () => { t.value = telBonito(t.value) };
    f.querySelector("[data-salva]").onclick = e => {
      const nome = $("#cnome").value.trim(), tel = soNum(t.value), er = !nome ? ["Escreva seu nome.", "#cnome"] : !/^[1-9]\d9?\d{8}$/.test(tel) ? ["Confira o número: DDD e telefone.", "#ctel"] : null;
      if (er) { $("#cerro").textContent = er[0]; return $(er[1]).focus() }
      comBotao(e.currentTarget, async () => {
        const nov = $("#cok").checked; await rpc("lv_cadastro", { p_dev: dev, p_nome: nome, p_tel: tel, p_nov: nov }); cad = { nome, tel, novidades: nov }; gravar(":cad", cad); form.nome = nome.slice(0, 30);
        if (segue) await segue(); else { pinta(); fechar(); toast("Dados salvos") }
      });
    };
    f.querySelector("[data-depois]").onclick = e => { if (!segue) return fechar(); depois = true; gravar(":depois", true); comBotao(e.currentTarget, segue) };
    if ($("#capaga")) $("#capaga").onclick = e => comBotao(e.currentTarget, async () => { await rpc("lv_cadastro_apagar", { p_dev: dev }); cad = null; gravar(":cad", null); pinta(); fechar(); toast("Seus dados foram apagados") });
  }
  let idPedido = "";   // o mesmo pedido reenviado por sinal ruim nao vira dois
  function enviar(e) {
    if (confereMesa()) { pintaChip(); pintaSacola(); pintaGarcom() }
    const mesa = mesaQR || form.mesa;
    if (!mesa) { $("#fmesa").focus(); return toast("Escolha sua mesa para o pedido chegar até você.") }
    if (mesaQR === "avulso" && !balcao) { $("#londe").scrollIntoView({ block: "center", behavior: "smooth" }); return toast("Diga se você está em uma mesa ou se vai retirar no balcão.") }
    if (!form.nome.trim()) { $("#fnome").focus(); return toast("Escreva seu nome para a gente te chamar.") }
    if (!form.metodo) { $("#lpaga").scrollIntoView({ block: "center", behavior: "smooth" }); return toast("Escolha como você quer pagar.") }
    if (cad || depois) comBotao(e.currentTarget, () => envia(mesa)); else cadastro(() => envia(mesa));
  }
  async function envia(mesa) {
    const itens = sacola.map(l => ({ id: l.id, qtd: l.qtd, ops: l.ops, ex: l.ex, obs: l.obs })), marca = JSON.stringify([itens, mesa]);
    if (!idPedido || idPedido.m !== marca) idPedido = { m: marca, id: uuid() };
    let p; try { p = await rpc("lv_pedir", { p_id: idPedido.id, p_dev: dev, p_itens: itens, p_mesa: mesa, p_nome: form.nome.trim(), p_obs: form.obs.trim(), p_metodo: form.metodo, p_total: totSacola() }) }
    catch (e) { if (aberta()) fechar(); throw e }
    idPedido = ""; if (cad) form.nome = cad.nome.slice(0, 30); gravar(":nome", form.nome.trim()); sacola = []; form.obs = ""; limpaSacola(); await sync().catch(() => {}); ir("pedidos");
    if (p.metodo === "pix" || p.metodo === "cartao") pagar(p.id, p.metodo, true); else obrigado("Pedido enviado!", "Pedido #" + p.cod + " · " + nomeMesa(mesa) + ". Você paga no final: " + METODOS[p.metodo].toLowerCase() + ".");
  }
  function obrigado(t, txt) { abrir('<div class="centro"><div class="okk">✓</div><h2>' + t + '</h2><p class="sub">' + txt + '</p></div><button class="btn" data-fecha>Acompanhar meu pedido</button>') }

  /* ---------- pagamento. Comidas e bebidas podem ir para contas diferentes: cada uma e uma cobranca ---------- */
  function crc16(t) { let c = 0xFFFF; for (let i = 0; i < t.length; i++) { c ^= t.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1; c &= 0xFFFF } return c.toString(16).toUpperCase().padStart(4, "0") }
  const emv = (id, v) => id + String(v.length).padStart(2, "0") + v;  const semAcento = (t, n) => String(t || "LUAU VINTAGE").normalize("NFD").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().slice(0, n);
  function codigoPix(c, cod) {
    const b = emv("00", "01") + emv("26", emv("00", "br.gov.bcb.pix") + emv("01", c.chave)) + emv("52", "0000") + emv("53", "986") + emv("54", c.valor.toFixed(2)) + emv("58", "BR") + emv("59", semAcento(c.titular, 25)) + emv("60", "PAULISTA") + emv("62", emv("05", ("LUAU" + cod + c.grupo[0]).toUpperCase())) + "6304";
    return b + crc16(b);
  }
  const doPed = id => E.pedidos.find(x => x.id === id), deve = p => p.cobr.filter(c => c.st === "aberta");
  let vez = 0;
  async function pagar(id, metodo, novo) {
    const p = doPed(id); if (!p) return; const c = deve(p)[0], eu = ++vez;
    if (!c) return obrigado(p.cobr.every(x => x.st === "paga") ? "Tudo pago!" : "Obrigado!", p.cobr.every(x => x.st === "paga") ? "Pagamento confirmado. Agora é só acompanhar." : "O Luau confere seu Pix e segue com o pedido.");
    const n = p.cobr.length > 1 ? '<div class="partes">' + p.cobr.map(x => '<span class="' + (x === c ? "on" : x.st !== "aberta" ? "ok" : "") + '">' + GRUPOS[x.grupo] + "<b>" + fmt(x.valor) + "</b></span>").join("") + "</div>" : "";
    const topo = '<div class="centro"><h2>' + (novo ? "Pedido enviado!" : "Pagar o pedido") + '</h2><p class="sub">Pedido #' + p.cod + " · " + (p.cobr.length > 1 ? "pague primeiro " + (GRUPOS[c.grupo] || "").toLowerCase() + ": " : "") + '<b style="color:var(--ambar)">' + fmt(c.valor) + "</b></p></div>" + n;
    const fim = '<button class="btn sec" data-fecha>Pagar depois</button>', passa = () => { if (eu === vez && aberta()) pagar(id, metodo) };
    let relogio; const vigia = () => { relogio = setInterval(async () => { if (document.hidden) return; try { const r = await servidor({ acao: "conferir", dev, cobr: c.id }); if (r.paga) { clearInterval(relogio); await sync(); passa() } } catch (e) {} }, 6000) };
    if (metodo === "cartao") {
      if (!c.auto) { abrir(topo + '<p class="aviso centro">O cartão pelo celular não está disponível para ' + (GRUPOS[c.grupo] || "").toLowerCase() + ". Use o Pix ou pague no final.</p>" + (temPix() ? '<button class="btn" data-pix>Pagar com Pix</button>' : "") + fim); if ($("#folha [data-pix]")) $("#folha [data-pix]").onclick = () => pagar(id, "pix"); return }
      abrir(topo + '<p class="aviso centro">Você digita o cartão na página segura do Mercado Pago e volta para cá.</p><button class="btn" data-vai>Ir para o pagamento</button>' + fim); aoFechar = () => clearInterval(relogio); vigia();
      $("#folha [data-vai]").onclick = e => comBotao(e.currentTarget, async () => { const r = await servidor({ acao: "pagar", metodo: "cartao", dev, cobr: c.id, volta: location.origin + location.pathname + "#pedidos" }); location.href = r.link }); return;
    }
    let cod = c.pix;
    if (c.auto && !cod) { abrir(topo + '<p class="aviso centro">Gerando seu Pix...</p>' + fim); try { cod = (await servidor({ acao: "pagar", metodo: "pix", dev, cobr: c.id })).pix } catch (e) { if (eu !== vez || !aberta()) return; if (!c.chave) { abrir(topo + '<p class="aviso centro">' + msgErro(e) + '</p><button class="btn" data-de>Tentar de novo</button>' + fim); $("#folha [data-de]").onclick = () => pagar(id, metodo); return } } if (eu !== vez || !aberta()) return }
    const auto = c.auto && !!cod; if (!cod && c.chave) cod = codigoPix(c, p.cod);
    if (!cod) return abrir(topo + '<p class="aviso centro">O Pix de ' + (GRUPOS[c.grupo] || "").toLowerCase() + ' ainda não está cadastrado. Você pode pagar no final, direto com a equipe.</p><button class="btn" data-fecha>Entendi</button>');
    abrir(topo + '<div class="pixqr">' + svgQR(cod) + '</div><button class="btn" data-copiar>Copiar código Pix</button><p class="aviso centro">Abra o app do seu banco, escolha <b>Pix copia e cola</b> e cole o código.</p><div class="copia">' + esc(cod) + "</div>" +
      (auto ? '<p class="faixa">Assim que o pagamento cair, esta tela avisa sozinha.</p>' : (p.teste ? '<p class="faixa">Teste: a chave é falsa, não pague.</p>' : '<p class="aviso centro">Vai para: <b>' + esc(c.titular || c.conta) + "</b></p>") + '<button class="btn sec" data-paguei>Já paguei' + (deve(p).length > 1 ? ", ir para o próximo" : "") + "</button>") + fim);
    $("#folha [data-copiar]").onclick = e => { const b = e.currentTarget, ok = () => { b.textContent = "Código copiado ✓" }; navigator.clipboard ? navigator.clipboard.writeText(cod).then(ok, () => toast("Segure o código para copiar")) : toast("Segure o código para copiar") };
    if (auto) { aoFechar = () => clearInterval(relogio); vigia() } else $("#folha [data-paguei]").onclick = e => comBotao(e.currentTarget, async () => { await rpc("lv_informar", { p_dev: dev, p_cobr: c.id }); await sync(); passa() });
  }

  /* ---------- pedidos do cliente ---------- */
  const lista = p => { const parcial = p.st < 3 && p.itens.some(i => i.foi);
    return "<ul>" + p.itens.map(i => "<li" + (i.foi && p.st < 4 ? ' class="foi"' : "") + "><span>" + i.qtd + "× " + esc(i.nome) + (parcial && i.foi ? " <em>" + (p.mesa === "avulso" ? "já entregue" : "já na mesa") + "</em>" : "") + (i.ex ? "<small>" + esc(i.ex) + "</small>" : "") + "</span></li>").join("") + "</ul>" + (p.obs ? '<p class="nota">Obs.: ' + esc(p.obs) + "</p>" : "") };
  const rasc = {};
  function lugarFila(p) { if (p.st > 2) return ""; const antes = p.fila - 1;
    return '<div class="lugar"><b>' + p.fila + "º</b><span><strong>" + (antes ? "Na fila, com " + antes + (antes === 1 ? " pedido" : " pedidos") + " antes do seu" : p.st ? "Seu pedido é o da vez" : "Você é o próximo da fila") + "</strong>Bebida e pão de alho saem mais rápido e podem chegar antes.</span></div>" }
  function avalia(p) {
    if (p.nota) return '<p class="aviso">Sua avaliação: <span class="est">' + estrelas(p.nota) + "</span> Obrigado!</p>";
    const x = rasc[p.id] || { n: 0, c: "" };
    return '<div class="avalia"><b>Como foi?</b><div class="stars" role="group" aria-label="Nota de 1 a 5">' + [1, 2, 3, 4, 5].map(n => '<button data-est="' + p.id + "|" + n + '" aria-label="' + n + (n > 1 ? " estrelas" : " estrela") + '" class="' + (n <= x.n ? "on" : "") + '">★</button>').join("") + "</div>" +
      (x.n ? '<textarea rows="2" maxlength="200" data-com="' + p.id + '" aria-label="Comentário" placeholder="Quer contar mais? (opcional)">' + esc(x.c) + '</textarea><button class="mini" data-avaliar="' + p.id + '">Enviar avaliação</button>' : "") + "</div>";
  }
  const STC = { aberta: ["Falta pagar", ""], informada: ["Pix enviado, aguardando o Luau", "i"], paga: ["Pago ✓", "c"], devolver: ["O Luau vai devolver", "i"], devolvida: ["Devolvido", ""] };
  function contaPed(p) {
    if (p.st === 4) return '<p class="aviso">' + (p.quem === "cliente" ? "Você cancelou este pedido.</p>" : p.motivo ? "Cancelado pelo Luau.</p>" + '<p class="motivo"><small>Motivo</small>' + esc(p.motivo) + "</p>" : "Cancelado pelo Luau. Fale com a equipe.</p>") + p.cobr.filter(c => /^devol/.test(c.st)).map(c => '<div class="parte"><span>' + GRUPOS[c.grupo] + " · " + fmt(c.valor) + '</span><span class="pg ' + STC[c.st][1] + '">' + STC[c.st][0] + "</span></div>").join("");
    const falta = deve(p), t = falta.reduce((a, c) => a + c.valor, 0);
    return p.cobr.map(c => '<div class="parte"><span>' + (p.cobr.length > 1 ? GRUPOS[c.grupo] : "Total") + " · " + fmt(c.valor) + '</span><span class="pg ' + STC[c.st][1] + '">' + (c.st === "aberta" && !/pix|cartao/.test(p.metodo) ? METODOS[p.metodo] + ", no final" : STC[c.st][0]) + "</span></div>").join("") +
      (falta.length ? '<div class="pagabt">' + (temPix() ? '<button class="mini" data-pagar="' + p.id + '|pix">Pagar com Pix · ' + fmt(t) + "</button>" : "") + (E.cartao && E.cfg.metodos.cartao ? '<button class="mini sec" data-pagar="' + p.id + '|cartao">Cartão pelo celular</button>' : "") + "</div>" : "");
  }
  function cancela(id) {
    const p = doPed(id); if (!p) return; if (p.st !== 0) return toast("O pedido já entrou em produção.");
    abrir("<h2>Cancelar o pedido?</h2><p class='sub'>Pedido #" + p.cod + " · " + fmt(p.total) + "." + (p.cobr.some(c => c.st !== "aberta") ? " O Luau combina a devolução do que você já pagou." : "") + '</p><button class="btn" data-fecha>Não, quero manter</button><button class="btn sec" style="color:#ffb4ae" data-sim>Sim, cancelar</button>');
    $("#folha [data-sim]").onclick = e => comBotao(e.currentTarget, async () => { try { await rpc("lv_cancelar", { p_dev: dev, p_id: id }); toast("Pedido cancelado") } finally { await sync().catch(() => {}); fechar() } });
  }
  function pintaPedidos() {
    const c = $("#pedidos"), l = E.pedidos; if (!E.cfg || c.contains(document.activeElement) && document.activeElement.tagName === "TEXTAREA") return;
    c.innerHTML = (l.length ? l.map(p => '<div class="ped"><div class="top"><b>Pedido #' + p.cod + '</b><span class="st s' + p.st + '">' + ST[p.st] + '</span></div><p class="meta">' + nomeMesa(p.mesa) + " · " + hora(p.em) + " · " + fmt(p.total) + "</p>" +
      (p.st < 4 ? '<div class="passos">' + [0, 1, 3].map(n => '<span class="' + (n <= p.st ? "on" : "") + (n === p.st && n < 3 ? " agora" : "") + '"><i></i>' + ST[n] + "</span>").join("") + "</div>" + lugarFila(p) : "") + lista(p) + contaPed(p) + (p.st === 3 ? avalia(p) : "") +
      (p.st === 0 ? '<div class="desistir"><button data-cancela="' + p.id + '">Cancelar pedido</button><span>Só até entrar em produção</span></div>' : p.st === 1 && p.mesa !== "avulso" ? '<p class="aviso">Já está sendo preparado, não dá mais para cancelar. Precisa de algo? <button class="lnk" data-ir="garcom">Chame o garçom</button></p>' : "") + "</div>").join("")
      : '<div class="card vazio"><b>Nenhum pedido ainda</b>Quando você pedir, o andamento aparece aqui.</div>') +
      (l.some(p => p.st < 3) ? cartaoAviso() : "") + (avisoLigado() || "Notification" in window && Notification.permission === "granted" ? '<p class="aviso centro">Avisos ' + (avisoLigado() ? "ligados" : "desligados") + ' neste celular. <button class="trocam" id="trocaav">' + (avisoLigado() ? "Desligar" : "Ligar") + "</button></p>" : "") + (l.length && !cad ? '<button class="btn sec" id="fazcad">Deixar meu nome e WhatsApp</button>' : "") + '<button class="btn sec" data-ir="cardapio">Voltar ao cardápio</button>' + (l.length ? btnInsta : "");
    ligaIr(c); c.querySelectorAll("[data-pagar]").forEach(b => b.onclick = () => pagar(...b.dataset.pagar.split("|"))); c.querySelectorAll("[data-cancela]").forEach(b => b.onclick = () => cancela(b.dataset.cancela));
    c.querySelectorAll("[data-est]").forEach(b => b.onclick = () => { const [id, n] = b.dataset.est.split("|"); rasc[id] = { n: +n, c: (rasc[id] || {}).c || "" }; pintaPedidos() });
    c.querySelectorAll("[data-com]").forEach(t => t.oninput = () => rasc[t.dataset.com].c = t.value);
    c.querySelectorAll("[data-avaliar]").forEach(b => b.onclick = () => comBotao(b, async () => { const id = b.dataset.avaliar, x = rasc[id]; await rpc("lv_avaliar", { p_dev: dev, p_id: id, p_nota: x.n, p_coment: x.c.trim() }); delete rasc[id]; await sync(); toast("Obrigado pela avaliação!") }));
    if ($("#fazcad")) $("#fazcad").onclick = () => cadastro(); if ($("#instalar")) $("#instalar").onclick = () => instalar("Luau"); if ($("#trocaav")) $("#trocaav").onclick = async () => { await trocaAviso(); pintaPedidos() }; if ($("#avisar")) $("#avisar").onclick = async () => { await pedeAviso(); pintaPedidos() };
  }
  function cartaoAviso() {
    const pode = !instalado() && !jaInstalou() && !IOS; if (!pode && !podeAvisar()) return "";   // no iPhone o app instalado abre zerado, sem o pedido em andamento
    return '<div class="card convite"><img src="../comum/icone-app-192.png" alt=""><div><b>Tenha o Luau na tela inicial</b><p>' + (podeAvisar() ? "Com o aviso ligado, a gente te chama enquanto o app estiver aberto." : "Na próxima vez, é só tocar no ícone.") + "</p></div>" + (pode ? '<button class="mini" id="instalar">Instalar no celular</button>' : "") + (podeAvisar() ? '<button class="mini sec" id="avisar">Ativar aviso</button>' : "") + "</div>";
  }

  /* ---------- chamar o garcom ---------- */
  const MOTIVOS = [["Fechar a conta", "M7 3h10v18l-2.5-1.7L12 21l-2.5-1.7L7 21zM10 8h4M10 12h4"], ["Fazer uma pergunta", "M9 9a3 3 0 1 1 4 2.8c-.8.4-1 1-1 1.7M12 17.5v.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"], ["Talher ou guardanapo", "M7 3v7a2 2 0 0 0 4 0V3M9 12v9M16 3c-2 2-2 6 0 8v10"], ["Limpar a mesa", "M4 20h16M7 16l9-9 3 3-6 6zM14 5l5 5"]];  function pintaGarcom() {
    if (!E.cfg) return; const c = $("#garcom"), ab = E.chamado, noBalcao = mesaQR === "avulso";
    if (ab) {
      c.innerHTML = '<div class="card centro chamando' + (ab.ok ? " vem" : "") + '"><div class="onda"><img src="../comum/agua-viva.png" alt=""></div><h2>' + (ab.ok ? "O garçom está a caminho" : "Chamado enviado") + '</h2><p class="sub">' + (ab.ok ? "O Luau viu seu chamado e já está indo até você." : "O Luau recebeu e responde aqui.") + "<br>" + nomeMesa(ab.mesa) + " · " + esc(ab.motivo) + " · " + hora(ab.em) + '</p><button class="btn sec" id="desiste">' + (ab.ok ? "Já fui atendido" : "Não preciso mais") + "</button></div>";
      $("#desiste").onclick = e => comBotao(e.currentTarget, async () => { await rpc("lv_chamado_fim", { p_dev: dev }); await sync(); toast(ab.ok ? "Que bom! Se precisar, é só chamar." : "Chamado cancelado") }); return;
    }
    if (noBalcao) { c.innerHTML = '<div class="card vazio"><b>Você está no balcão</b>Fale direto com a equipe. Se sentou em uma mesa, <button class="trocam" data-trocam>escolha qual</button></div>'; c.querySelector("[data-trocam]").onclick = trocaMesa; return }
    c.innerHTML = (mesaQR ? '<p class="aviso centro">Você está na <b>' + nomeMesa(mesaQR) + '</b>. <button class="trocam" data-trocam>Trocar</button></p>' : '<label for="gmesa">Em qual mesa você está?</label><select id="gmesa">' + opcoesMesa(false) + "</select>") +
      '<div class="motivos">' + MOTIVOS.map(([t, d]) => '<button data-mot="' + t + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>' + t + "</button>").join("") + "</div>";
    if (c.querySelector("[data-trocam]")) c.querySelector("[data-trocam]").onclick = trocaMesa;
    if ($("#gmesa")) $("#gmesa").onchange = e => { escolheMesa(e.target.value); pintaChip(); pintaSacola() };
    c.querySelectorAll("[data-mot]").forEach(b => b.onclick = () => { const mesa = mesaQR || form.mesa; if (!mesa || mesa === "avulso") { $("#gmesa").focus(); return toast("Escolha sua mesa para o garçom te achar.") }
      comBotao(b, async () => { await rpc("lv_chamar", { p_dev: dev, p_mesa: mesa, p_motivo: b.dataset.mot }); await sync() }) });
  }

  /* ---------- conversa com o banco ---------- */
  const AVISO = { 1: "Seu pedido está sendo preparado", 3: "Seu pedido chegou. Bom apetite!", 4: "Seu pedido foi cancelado" };
  function novidades(antes, chAntes) {
    E.pedidos.forEach(p => { const a = antes.find(x => x.id === p.id); if (!a) return;
      if (a.st !== p.st && p.st > a.st && AVISO[p.st] && !(p.st === 4 && p.quem === "cliente")) { const t = p.st === 3 && p.mesa === "avulso" ? "Seu pedido está pronto no balcão" : AVISO[p.st] + (p.st === 4 && p.motivo ? ". Motivo: " + p.motivo : ""); toast(t); notifica(t, "Pedido #" + p.cod + " · " + textoMesa(p.mesa)); try { navigator.vibrate && navigator.vibrate(150) } catch (e) {} }
      else if (p.st === 1) p.itens.forEach((i, n) => { if (i.foi && !a.itens[n].foi) toast(i.nome + " chegou. O resto vem já já.") }) });
    if (E.chamado && E.chamado.ok && chAntes && !chAntes.ok) { toast("O garçom já está indo até você."); notifica("O garçom está a caminho", textoMesa(E.chamado.mesa)) }
  }
  let ultimo = "", primeira = true;
  const ritmo = () => E.chamado || E.pedidos.some(p => p.st < 3) ? 5000 : 20000;
  async function sync() {
    const r = await rpc("lv_estado", { p_dev: dev, p_ver: E.cfg ? E.ver : 0 }), antes = E.pedidos, ch = E.chamado, cara = JSON.stringify([r.ver, r.aberto, r.pedidos, r.chamado]);
    if (r.cardapio) { Object.assign(E, r.cardapio, { ver: r.ver }); const { pedidos, chamado, aberto, ...g } = E; gravar(":cardapio", g) }
    E.aberto = r.aberto; veio = true; E.pedidos = r.pedidos; E.chamado = r.chamado; $("#semrede").hidden = true;
    const mudou = E.pedidos.find(p => p.st < 3 && antes.some(a => a.id === p.id && a.mesa !== p.mesa)); if (mudou) { gravar(":mesa", { m: mudou.mesa, em: Date.now(), qr: false }); toast("O Luau passou seu pedido para: " + textoMesa(mudou.mesa)) } if (!olhar) { clearTimeout(prox); prox = setTimeout(gira, ritmo()) }
    if (cara === ultimo) return; ultimo = cara; if (confereMesa()) pintaChip();
    if (r.cardapio) mudouSacola(); pinta(!!r.cardapio); if (!primeira) novidades(antes, ch); primeira = false;
  }
  /* rapido com pedido aberto, devagar quando a pessoa so olha, parado com a tela apagada */
  let prox; async function gira() { clearTimeout(prox); let v = 6000; if (!document.hidden && !olhar) { try { return await sync() } catch (e) { $("#semrede").hidden = !(e.message === "REDE" || !E.cfg); v = 8000 } } clearTimeout(prox); prox = setTimeout(gira, v) }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { if (confereMesa()) { pintaChip(); pintaSacola(); pintaGarcom() } if (!olhar) gira() } });
  window.depoisDoErro = () => sync().catch(() => {});

  /* ---------- navegacao ---------- */
  window.ir = t => { mostra(t); historico() };
  window.mostra = t => { if (buscando) { buscando = false; $("#busca").classList.remove("on") } tela = t; $$(".tela").forEach(x => x.classList.toggle("on", x.id === "t-" + t)); $("#topo").hidden = t !== "cardapio"; pintaNav(); scrollTo(0, 0) };
  let qAntes = 0;
  function pintaNav() {
    const q = E.cfg ? qtdSacola() : 0, ativos = E.pedidos.filter(p => p.st < 3).length, b = (el, n) => { el.querySelector(".badge").textContent = n; el.querySelector(".badge").hidden = !n };
    $$("nav [data-ir]").forEach(x => x.classList.toggle("on", x.dataset.ir === tela)); b($("#nSac"), q); b($("#nPed"), ativos);
    $("#nSac").classList.toggle("cheia", q > 0 && tela !== "sacola"); $("#nSac span").textContent = q ? fmt(totSacola()) : "Sacola";
    if (q > qAntes) { const s = $("#nSac svg"); s.classList.remove("pula"); void s.getBoundingClientRect(); s.classList.add("pula") } qAntes = q; moveBarra();
  }
  /* instalar: linha discreta no rodape sempre, e um convite no topo depois de um tempo de uso, sem atrapalhar pedido aberto */
  const pintaInstala = window.mudouInstala = () => { const v = !instalado() && !jaInstalou() && !olhar; $("#instapp").hidden = $("#instbr").hidden = !v; if (!v) $("#convapp").classList.remove("on"); pintaPedidos() };
  let uso = 0;
  const podeConvidar = () => { const g = ler(":convapp", { n: 0, em: 0 }); return CELULAR && !DENTRO && !instalado() && !jaInstalou() && (convite || IOS) && g.n < 3 && Date.now() - g.em > 14 * 864e5 };
  function convida() {
    if (olhar || aberta() || buscando || tela === "sacola" || E.pedidos.some(p => p.st < 3) || E.chamado || qtdSacola() || !podeConvidar()) return;
    gravar(":convapp", { n: ler(":convapp", { n: 0 }).n + 1, em: Date.now() }); $("#convapp").classList.add("on");
  }
  setInterval(() => { if (!document.hidden && ++uso >= 9) convida() }, 5000);   // 45 segundos de tela ligada
  $("#instapp").onclick = () => instalar("Luau"); $("#convapp .x").onclick = () => $("#convapp").classList.remove("on"); $("#convapp .vai").onclick = () => { $("#convapp").classList.remove("on"); instalar("Luau") };
  /* casa fechada e opcao ligada no painel: some o adicionar e a sacola. Pedidos e garcom continuam, para quem ainda esta na mesa */
  let veio = false;
  function trava() {
    const t = veio && !olhar && !E.aberto && !E.teste && !!E.cfg.olhar, b = document.body; $("#sofechado").textContent = t ? "O Luau está fechado para pedidos agora. " + textoHorario(E.cfg.horario) + ". Fique à vontade para ver o cardápio." : "";
    if (b.classList.contains("trava") === t) return; b.classList.toggle("trava", t);
    if (t && tela === "sacola") { ir("cardapio"); toast("O Luau fechou para pedidos agora.") }
  }
  function status() {
    if (!E.cfg) return; trava(); const h = E.cfg.horario, d = new Date(), abre = h.dias.includes(d.getDay()) && d.getHours() < h.abre;
    $("#dot").classList.toggle("off", !E.aberto); $("#aberto").textContent = E.aberto ? "Aberto agora" : "Fechado" + (E.cfg.aberto === "nao" ? " no momento" : abre ? " · abre hoje às " + h.abre + "h" : ""); $("#teste").hidden = !E.teste; $("#capa").src = E.cfg.capa || IMG + "capa-3.jpg";
  }
  $("#info").onclick = $("#nomeInfo").onclick = () => abrir("<h2>Luau Vintage Espetaria</h2><dl class='info'><dt>Funcionamento</dt><dd>" + (E.cfg ? textoHorario(E.cfg.horario) : "") + "</dd><dt>Onde fica</dt><dd>" + LUGAR.endereco + "</dd><dt>Bom saber</dt><dd>" + LUGAR.recado + "</dd></dl>" +
    '<div class="dois"><a class="btn sec" target="_blank" rel="noopener" href="' + LUGAR.rota.waze + '">Ir pelo Waze</a><a class="btn sec" target="_blank" rel="noopener" href="' + LUGAR.rota.maps + '">Google Maps</a></div><a class="btn sec" target="_blank" rel="noopener" href="https://wa.me/' + LUGAR.whats + '">Falar no WhatsApp</a><button class="btn" data-fecha>Fechar</button>');
  function pintaChip() { const m = mesaQR || form.mesa; $("#mesa").hidden = !m; $("#mesa").textContent = m ? textoMesa(m) : "" }
  const digitando = () => { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && $("#t-sacola").contains(a) };
  function pinta(tudo) { status(); if (tudo && !digitando()) pintaSacola(); else if ($("#enviar") && !digitando()) pintaSacola(); pintaPedidos(); pintaGarcom(); pintaNav() }

  history.replaceState({ luau: 0 }, ""); ligaIr(document.querySelector("nav")); $("#semrede button").onclick = gira;
  pintaInstala(); pintaCardapio(); pintaChip(); pinta(true); const tv = telaDeVolta(); ir(location.hash === "#pedidos" ? "pedidos" : ["pedidos", "garcom"].includes(tv) ? tv : "cardapio");
  AT.liga = !olhar; AT.livre = () => tela !== "sacola" && !form.obs.trim() && !Object.keys(rasc).length;   // a sacola, a mesa e o nome ficam guardados no celular if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
  if (olhar) sync().catch(() => { $("#semrede").hidden = !!E.cfg }); else gira();
})();
