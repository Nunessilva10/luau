/* Luau Vintage · painel do dono e da equipe */
(function () {
  inicio = "fila"; tela = "fila";
  let E = { ver: 0, menu: [], extras: [], cfg: null, pedidos: [], chamados: [], contas: [], eu: null };
  const pode = p => E.eu && (E.eu.dono || (p !== "dono" && E.eu.perms.includes(p)));
  const PERMS = { pedidos: "Pedidos e venda avulsa", vendas: "Vendas", cardapio: "Cardápio e preços", clientes: "Clientes e avaliações" };

  /* ---------- sessao ---------- */
  const SK = "luau:sessao"; let sessao = null, renovando = null;
  try { sessao = JSON.parse(localStorage.getItem(SK)) } catch (e) {}
  const guarda = s => { sessao = s && { a: s.access_token, r: s.refresh_token, ate: Date.now() + (s.expires_in - 60) * 1000 }; try { s ? localStorage.setItem(SK, JSON.stringify(sessao)) : localStorage.removeItem(SK) } catch (e) {} };
  const auth = (cam, corpo, met, tk) => pede("/auth/v1" + cam, { method: met || "POST", headers: Object.assign({ apikey: KEY_SB, "content-type": "application/json" }, tk ? { authorization: "Bearer " + tk } : {}), body: corpo ? JSON.stringify(corpo) : undefined });
  token = async () => {
    if (!sessao) return null; if (Date.now() < sessao.ate) return sessao.a;
    renovando = renovando || auth("/token?grant_type=refresh_token", { refresh_token: sessao.r }).then(guarda).finally(() => renovando = null);
    try { await renovando } catch (e) { if (e.message !== "REDE") { guarda(null); entrada() } throw e } return sessao && sessao.a;
  };
  const emailDe = u => u.trim().toLowerCase() + "@luau.rendelab.com";
  const caixa = h => { document.body.classList.add("fora"); $("#entrada").innerHTML = '<div class="logo"><img src="../comum/agua-viva.png" alt=""></div><h1>Luau Vintage<br><small>Painel</small></h1>' + h };
  const erro = t => { $("#eerro").textContent = t };
  const olho = (id, rot, ac) => '<label for="' + id + '">' + rot + '</label><input id="' + id + '" type="password" autocomplete="' + ac + '" maxlength="72" required>';
  function entrada() {
    clearTimeout(prox); caixa('<form id="fe"><label for="eu">Usuário</label><input id="eu" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="20" required>' + olho("es", "Senha", "current-password") + '<p class="erro" id="eerro" role="alert"></p><button class="btn">Entrar</button><p class="aviso centro">Esqueceu a senha? Peça um link novo para um dono do painel (Ajustes, Equipe) ou para a Rendelab.</p></form>');
    $("#fe").onsubmit = e => { e.preventDefault(); erro(""); comBotao(e.submitter || $("#fe .btn"), async () => {
      try { guarda(await auth("/token?grant_type=password", { email: emailDe($("#eu").value), password: $("#es").value })) } catch (x) { return erro(x.message === "REDE" ? ERROS.REDE : x.status === 429 ? "Muitas tentativas. Espere um pouco." : "Usuário ou senha não conferem.") } await abre(); }) };
  }
  async function pedeCodigo() {
    const t = await token(), u = await auth("/user", null, "GET", t), f = (u.factors || []).find(x => x.status === "verified");
    caixa('<form id="fc"><p class="sub centro">Abra o Google Authenticator e digite o código de 6 números do Luau.</p><label for="ec">Código</label><input id="ec" class="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required><p class="erro" id="eerro" role="alert"></p><button class="btn">Entrar</button><button type="button" class="btn sec" id="volta">Sair</button></form>');
    $("#ec").focus(); $("#volta").onclick = sair;
    $("#fc").onsubmit = e => { e.preventDefault(); erro(""); comBotao($("#fc .btn"), async () => { try { guarda(await verifica(f.id, $("#ec").value)) } catch (x) { $("#ec").value = ""; return erro(x.message === "REDE" ? ERROS.REDE : "Código errado ou vencido.") } await abre() }) };
  }
  async function verifica(fator, cod) { const t = await token(), c = await auth("/factors/" + fator + "/challenge", {}, "POST", t); return auth("/factors/" + fator + "/verify", { challenge_id: c.id, code: cod.replace(/\D/g, "") }, "POST", t) }
  async function entraConvite(tk) {
    caixa('<p class="sub centro">Abrindo seu convite...</p>'); let c; try { c = await servidor({ acao: "convite_ver", token: tk }) } catch (e) { caixa('<p class="sub centro">' + msgErro(e) + '</p><button class="btn" id="voltaE">Ir para a entrada</button>'); $("#voltaE").onclick = entrada; return }
    caixa('<form id="fv"><p class="sub centro">Oi, ' + esc(c.nome) + "! Seu usuário é <b>" + esc(c.usuario) + '</b>. Crie sua senha para entrar.</p><input type="text" autocomplete="username" value="' + esc(c.usuario) + '" hidden>' + olho("n1", "Senha nova (8 ou mais)", "new-password") + olho("n2", "Repita a senha", "new-password") + '<p class="erro" id="eerro" role="alert"></p><button class="btn">Criar senha e entrar</button></form>');
    $("#fv").onsubmit = e => { e.preventDefault(); const s = $("#n1").value; if (s.length < 8) return erro("Use 8 letras ou números ou mais."); if (s !== $("#n2").value) return erro("As duas senhas estão diferentes."); erro("");
      comBotao($("#fv .btn"), async () => { try { await servidor({ acao: "convite_usar", token: tk, senha: s }); history.replaceState(history.state, "", location.pathname); guarda(await auth("/token?grant_type=password", { email: emailDe(c.usuario), password: s })) } catch (x) { return erro(msgErro(x)) } await abre() }) };
  }
  function sair() { const t = sessao && sessao.a; if (t) auth("/logout?scope=local", {}, "POST", t).catch(() => {}); guarda(null); E.eu = null; E.ver = 0; E.cfg = null; if (aberta()) fechar(); entrada() }
  async function abre() {
    try { primeira = true; await sync(); document.body.classList.remove("fora"); if (!pode("pedidos")) inicio = pode("vendas") ? "vendas" : pode("cardapio") ? "cardapio" : "ajustes"; else inicio = "fila"; ir(inicio); const tv = telaDeVolta(); if (tv && tv !== inicio && $("#t-" + tv)) ir(tv); gira(); acorda() }
    catch (e) { if (e.message === "DUAS_ETAPAS") return pedeCodigo(); if (e.message === "SEM_ACESSO" || e.status === 401) { guarda(null); entrada(); return erro(e.status === 401 ? "Entre de novo." : msgErro(e)) } caixa('<p class="sub centro">' + msgErro(e) + '</p><button class="btn" id="voltaE">Tentar de novo</button>'); $("#voltaE").onclick = abre }
  }
  /* tela acesa enquanto o painel esta aberto: pedido novo precisa ser visto e ouvido */
  let trava = null; async function acorda() { try { if (navigator.wakeLock && !document.hidden && E.eu) trava = await navigator.wakeLock.request("screen") } catch (e) {} }

  /* ---------- conversa com o banco ---------- */
  let ultimo = "", primeira = true, vistos = new Set(), prox;
  async function sync() {
    const antes = E.estoque || {};
    const r = await rpc("lv_p_estado", { p_ver: E.cfg ? E.ver : 0 }), cara = JSON.stringify([r.ver, r.aberto, r.eu, r.pedidos, r.chamados]);
    if (r.cardapio) Object.assign(E, r.cardapio, { ver: r.ver }); Object.assign(E, { aberto: r.aberto, eu: r.eu, pedidos: r.pedidos, chamados: r.chamados }); $("#semrede").hidden = true;
    const tudo = E.pedidos.filter(p => p.origem !== "avulso").concat(E.chamados), novo = tudo.find(x => !x.st && !vistos.has(x.id));
    const canc = E.pedidos.find(p => p.st === 4 && p.quem === "cliente" && vistos.has(p.id) && !vistos.has(p.id + "c")); E.pedidos.forEach(p => { if (p.st === 4) vistos.add(p.id + "c") });
    tudo.forEach(x => vistos.add(x.id));
    const zerou = r.cardapio ? E.menu.filter(i => i.esgotado && E.estoque[i.id] && E.estoque[i.id].auto && antes[i.id] && antes[i.id].q > 0) : [];
    if (cara !== ultimo) { ultimo = cara; pinta(!!r.cardapio) }
    if (!primeira) { if (novo) sino(novo); if (zerou.length) toast(zerou.map(i => i.nome).join(", ") + (zerou.length > 1 ? " esgotaram" : " esgotou") + ": já saiu do cardápio"); else if (canc && !novo) toast("#" + canc.cod + " cancelado pelo cliente · " + textoMesa(canc.mesa)) } primeira = false;
  }
  async function gira() { clearTimeout(prox); if (!E.eu) return; let v = 4000; try { await sync() } catch (e) { if (e.message === "SEM_ACESSO" || e.message === "DUAS_ETAPAS") return abre(); $("#semrede").hidden = e.message !== "REDE"; v = 6000 } prox = setTimeout(gira, document.hidden ? 15000 : v) }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && E.eu) { gira(); acorda() } });
  window.depoisDoErro = () => { if (E.eu) sync().catch(() => {}) };
  const faz = async (acao, d) => { const r = await rpc("lv_p_acao", { p_acao: acao, d: d || {} }); await sync(); return r };
  const toque = (b, acao, d, msg, volta) => comBotao(b, async () => { await faz(acao, d); if (msg) toast(msg, volta && (() => faz(...volta).catch(e => toast(msgErro(e))))) });

  let ts, som = null, sinoFila = null;
  addEventListener("pointerdown", () => { try { som = som || new (window.AudioContext || window.webkitAudioContext)(); som.resume() } catch (e) {} });   // o navegador so libera som depois de um toque
  function sino(p) {
    const t = p.motivo ? textoMesa(p.mesa) + " chama · " + p.motivo : "Pedido novo · " + textoMesa(p.mesa) + " · " + fmt(p.total);
    $("#sino").innerHTML = "<span>" + esc(t) + "</span><u>ver</u>"; $("#sino").classList.add("on"); clearTimeout(ts); ts = setTimeout(() => $("#sino").classList.remove("on"), 9000); sinoFila = p.motivo ? null : filaDe(p);
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]) } catch (e) {} if (document.hidden) notifica(t, "Toque para abrir o painel");
    try { if (som) [880, 1175, 880, 1175].forEach((f, i) => { const o = som.createOscillator(), g = som.createGain(), t = som.currentTime + i * .18; o.frequency.value = f; o.connect(g); g.connect(som.destination); g.gain.setValueAtTime(.22, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.start(t); o.stop(t + .36) }) } catch (e) {}
  }
  $("#sino").onclick = () => { $("#sino").classList.remove("on"); if (sinoFila) trocaFila(sinoFila); ir("fila") };

  /* ---------- fila ---------- */
  /* duas filas: mesa e avulso (quem pede pelo QR geral ou compra no balcao) */
  const filaDe = p => p.mesa === "avulso" ? "avulso" : "mesa", FILAS = { mesa: "Mesas", avulso: "Avulsos" }; let qual = "mesa"; try { if (localStorage.getItem("luau:fila") === "avulso") qual = "avulso" } catch (e) {}
  function trocaFila(f) { qual = f; try { localStorage.setItem("luau:fila", f) } catch (e) {} pintaFila() }
  const falta = c => c.st === "aberta" || c.st === "informada", deve = p => p.st === 3 && (p.cobr || []).some(falta), quanto = p => p.cobr.filter(falta).reduce((a, c) => a + c.valor, 0);
  const vendo = new Set(); let brasaAberta = true; const DEMORA = [15, 25];
  function pintaEspera() { $$("[data-em]").forEach(e => { const m = Math.max(0, Math.floor((Date.now() - e.dataset.em) / 6e4)); e.textContent = m < 1 ? "agora" : "há " + (m < 60 ? m + " min" : Math.floor(m / 60) + "h" + String(m % 60).padStart(2, "0")); e.className = "espera" + (m >= DEMORA[1] ? " tarde" : m >= DEMORA[0] ? " atencao" : "") }) }
  setInterval(pintaEspera, 30000);
  /* pedido novo: aviso fixo no topo, em qualquer aba, ate alguem aceitar */
  function pintaAceitar() {
    const l = E.pedidos.filter(p => !p.st).sort((a, b) => a.em - b.em || a.cod - b.cod), c = $("#aceitar"); c.hidden = !l.length || !pode("pedidos"); if (c.hidden) { c.innerHTML = ""; return }
    c.innerHTML = '<div class="ac-t">' + ALERTA + "<strong>" + (l.length === 1 ? "1 pedido para aceitar" : l.length + " pedidos para aceitar") + '</strong><span class="espera" data-em="' + l[0].em + '"></span></div><div class="ac-l">' + l.map(p => '<button data-ac="' + p.id + '">' + nomeMesa(p.mesa) + (p.nome ? " · " + esc(p.nome) : "") + "</button>").join("") + "</div>";
    c.querySelectorAll("[data-ac]").forEach(b => b.onclick = () => mostraPedido(b.dataset.ac));
  }
  function mostraPedido(id) { const p = E.pedidos.find(x => x.id === id); if (!p) return; if (aberta()) fechar(); ir("fila"); trocaFila(filaDe(p)); setTimeout(() => { const e = document.getElementById("p-" + id); if (!e) return; e.scrollIntoView({ block: "start" }); e.classList.add("achou"); setTimeout(() => e.classList.remove("achou"), 1500) }, 60) }

  /* comandas: cada pessoa da mesa tem a sua. pes separa duas pessoas com o mesmo nome */
  const comandaDe = p => (p.nome || "").trim().toLowerCase() + "|" + (p.pes || "");
  function comandas(mesa) {
    const m = new Map(); E.pedidos.filter(p => p.mesa === mesa && p.st < 4).sort((a, b) => a.em - b.em).forEach(p => { const k = comandaDe(p); if (!m.has(k)) m.set(k, { k, nome: p.nome || "Sem nome", ps: [] }); m.get(k).ps.push(p) });
    return [...m.values()].filter(c => c.ps.some(p => p.st < 3 || deve(p))).map(c => Object.assign(c, { total: c.ps.reduce((a, p) => a + p.total, 0), falta: c.ps.reduce((a, p) => a + quanto(p), 0) }));
  }
  /* tudo o que a mesma pessoa pediu nessa mesa, do primeiro ao ultimo. Cancelado nao conta */
  const daConta = p => E.pedidos.filter(x => x.st < 4 && x.mesa === p.mesa && comandaDe(x) === comandaDe(p) && (p.pes || x.id === p.id)).sort((a, b) => a.em - b.em || a.cod - b.cod);
  const emLinha = p => p.itens.map(i => i.qtd + "× " + esc(i.nome) + (i.ex ? " (" + esc(i.ex) + ")" : "")).join(", "), somaPed = l => l.reduce((a, p) => a + p.total, 0);
  function jaPediu(p) {
    const l = daConta(p), n = l.indexOf(p), dep = l.length - n - 1; if (l.length < 2 || n < 0) return "";
    return '<button class="conta" data-tudo="' + p.id + '">' + (n ? "<b>Já pediu antes</b>" + l.slice(0, n).map(x => '<span><i class="st s' + x.st + '">' + (x.st ? ST[x.st] : "Novo") + "</i>" + emLinha(x) + "</span>").join("") : "") + (dep ? "<b>Pediu mais depois</b><span>" + dep + (dep === 1 ? " pedido" : " pedidos") + " mais para o fim da fila</span>" : "") + '<strong><span>Conta toda</span><span>' + fmt(somaPed(l)) + " ›</span></strong></button>";
  }
  const nCom = n => n + (n === 1 ? " comanda" : " comandas");
  let mesasAberta = true;
  function pintaMesas() {
    const ms = qual === "mesa" ? E.cfg.mesas.concat(E.pedidos.map(p => p.mesa)).filter((m, i, l) => m !== "avulso" && l.indexOf(m) === i).map(m => [m, comandas(m)]).filter(x => x[1].length).map(([m, cs]) => { const ps = cs.flatMap(c => c.ps), conf = ps.filter(p => deve(p) || p.cobr.some(c => c.st === "informada")); return [m, cs, ps.filter(p => !p.st).length, conf.reduce((a, p) => a + p.cobr.filter(c => p.st === 3 ? falta(c) : c.st === "informada").reduce((x, c) => x + c.valor, 0), 0)] }) : [];
    ms.sort((a, b) => !!b[2] - !!a[2] || !!b[3] - !!a[3]);   // com pendencia vem primeiro: a lista rola para o lado
    const nNovos = ms.reduce((a, x) => a + x[2], 0), nConf = ms.filter(x => x[3]).length;   // no titulo, para quando estiver reduzido
    $("#mesas").innerHTML = ms.length ? '<details class="card mesas"' + (mesasAberta ? " open" : "") + '><summary><span>Contas por mesa</span><span class="resumo">' + (nNovos ? '<em class="novo">' + nNovos + " para aceitar</em>" : "") + (nConf ? "<em>" + ALERTA + nConf + " para confirmar</em>" : "") + (nNovos || nConf ? "" : "<small>" + ms.length + (ms.length === 1 ? " mesa" : " mesas") + "</small>") + "</span></summary><div>" + ms.map(([m, cs, novos, conf]) => { const t = cs.reduce((a, c) => a + c.falta, 0); return '<button data-mesa="' + esc(m) + '"' + (novos ? ' class="p-novo"' : conf ? ' class="p-conf"' : "") + ">" + (novos || conf ? ALERTA : "") + "<b>" + nomeMesa(m) + "</b><span>" + nCom(cs.length) + "</span><strong>" + (t ? fmt(t) : "pago ✓") + "</strong>" + (novos ? '<em class="novo">' + novos + " para aceitar</em>" : "") + (conf ? "<em>Confirmar " + fmt(conf) + "</em>" : "") + "</button>" }).join("") + "</div></details>" : "";
    if ($("#mesas details")) $("#mesas details").ontoggle = e => mesasAberta = e.target.open;
    $$("[data-mesa]").forEach(b => b.onclick = () => abreMesa(b.dataset.mesa));
  }
  /* confirma de uma vez tudo o que falta receber destes pedidos */
  function recebeConta(ps, quem, depois) {
    const cb = ps.flatMap(p => p.cobr.filter(falta)), t = fmt(cb.reduce((a, c) => a + c.valor, 0)), inf = cb.some(c => c.st === "informada"), marca = async v => { try { for (const c of cb) await rpc("lv_p_acao", { p_acao: "pago", d: { id: c.id, v } }) } finally { await sync(); pronto() } };
    abrir("<h2>Você já recebeu?</h2><p class='sub'>" + quem + (inf ? "<br>Tem Pix que o cliente disse que fez. Confira no app do banco." : "") + '</p><b class="valorao">' + t + '</b><button class="btn" data-sim>Sim, já recebi</button><button class="btn sec" data-nao>Ainda não</button>'); $("#folha [data-nao]").onclick = depois;
    $("#folha [data-sim]").onclick = e => comBotao(e.currentTarget, async () => { await marca(true); depois(); toast(t + (cb.length > 1 ? " confirmados" : " confirmado"), () => marca(false).catch(e => toast(msgErro(e)))) });
  }
  /* a lista unica de uma pessoa: os itens de todos os pedidos dela somados, e depois cada pedido */
  function abreConta(id) {
    const p = E.pedidos.find(x => x.id === id), l = p ? daConta(p) : []; if (!l.length) { if (aberta()) fechar(); return }
    const m = new Map(); l.forEach(x => x.itens.forEach(i => { const k = i.nome + "|" + (i.ex || "") + "|" + i.un; if (m.has(k)) m.get(k).qtd += i.qtd; else m.set(k, Object.assign({}, i)) })); const f = l.reduce((a, x) => a + quanto(x), 0);
    abrir("<h2>" + deQuem(p) + '</h2><p class="sub">' + l.length + (l.length === 1 ? " pedido" : " pedidos") + '</p><b class="sec-t">Tudo o que pediu</b><ul class="lp">' + [...m.values()].map(linhaPreco).join("") + '</ul><div class="total"><span>Total</span><span>' + fmt(somaPed(l)) + "</span></div>" + (f ? '<button class="mini falta largo" data-rt>' + ALERTA + "Já recebeu " + fmt(f) + "?</button>" : '<span class="pg c">tudo pago ✓</span>') +
      '<b class="sec-t">Pedido por pedido</b>' + l.map(x => '<button class="umped" data-um="' + x.id + '"><span>#' + x.cod + " · " + hora(x.em) + " · " + (x.st ? ST[x.st] : "Falta aceitar") + "<small>" + emLinha(x) + "</small></span><b>" + fmt(x.total) + " ›</b></button>").join("") + '<button class="btn sec" data-fecha>Fechar</button>');
    if ($("#folha [data-rt]")) $("#folha [data-rt]").onclick = () => recebeConta(l, deQuem(p), () => abreConta(id));
    $$("#folha [data-um]").forEach(b => b.onclick = () => editaPedido(E.pedidos.find(x => x.id === b.dataset.um)));
  }
  /* a conta da mesa: cada pessoa com a sua lista e o seu total. Da para receber de uma ou da mesa toda */
  function abreMesa(mesa) {
    const cs = comandas(mesa); if (!cs.length) { if (aberta()) fechar(); return }
    const total = cs.reduce((a, c) => a + c.total, 0), resta = cs.reduce((a, c) => a + c.falta, 0);
    abrir("<h2>" + nomeMesa(mesa) + '</h2><p class="sub">' + nCom(cs.length) + " · total de " + fmt(total) + "</p>" + cs.map((c, n) => '<div class="comanda"><div class="top"><b>' + esc(c.nome) + "</b><strong>" + fmt(c.total) + "</strong></div>" + c.ps.map(p => '<p class="meta">#' + p.cod + " · " + hora(p.em) + " · " + (p.st ? ST[p.st] : '<strong class="fa">Falta aceitar</strong>') + " · " + METODOS[p.metodo] + "</p>" + listaPreco(p)).join("") +
      (c.falta ? '<button class="mini falta" data-cr="' + n + '">' + ALERTA + "Já recebeu " + fmt(c.falta) + "?</button>" : '<span class="pg c">tudo pago ✓</span>') + "</div>").join("") +
      '<div class="total"><span>Falta receber da mesa</span><span>' + (resta ? fmt(resta) : "nada ✓") + "</span></div>" + (cs.filter(c => c.falta).length > 1 ? '<button class="btn" data-mtudo>Recebi da mesa toda</button>' : "") + '<button class="btn sec" data-fecha>Fechar</button>');
    const recebe = (l, quem) => recebeConta(l.flatMap(c => c.ps), quem, () => abreMesa(mesa));
    $$("#folha [data-cr]").forEach(b => b.onclick = () => { const c = cs[+b.dataset.cr]; recebe([c], nomeMesa(mesa) + " · " + esc(c.nome)) });
    if ($("#folha [data-mtudo]")) $("#folha [data-mtudo]").onclick = () => recebe(cs, nomeMesa(mesa) + ", " + nCom(cs.filter(c => c.falta).length));
  }
  const linhaPreco = i => "<li><span>" + i.qtd + "× " + esc(i.nome) + (i.ex ? "<small>" + esc(i.ex) + "</small>" : "") + "</span><b>" + fmt(i.un * i.qtd) + "</b></li>";
  const listaPreco = p => '<ul class="lp">' + p.itens.map(linhaPreco).join("") + "</ul>" + (p.obs ? '<p class="nota">Obs.: ' + esc(p.obs) + "</p>" : "");
  const lista = p => "<ul>" + p.itens.map((i, n) => "<li" + (i.foi && p.st < 4 ? ' class="foi"' : "") + ">" + (p.st === 1 && p.itens.length > 1 ? '<button class="tique" data-foi="' + p.id + "|" + n + "|" + !i.foi + '" aria-pressed="' + !!i.foi + '" aria-label="' + esc(i.nome) + ' já entregue"></button>' : "") + "<span>" + i.qtd + "× " + esc(i.nome) + (i.ex ? "<small>" + esc(i.ex) + "</small>" : "") + "</span></li>").join("") + "</ul>" + (p.obs ? '<p class="nota">Obs.: ' + esc(p.obs) + "</p>" : "");
  const ALERTA = '<i class="alerta" aria-hidden="true">!</i>';
  const dinheiro = p => p.cobr.map(c => { const q = p.cobr.length > 1 ? GRUPOS[c.grupo] + " " : "", v = fmt(c.valor), id = c.id;
    return c.st === "paga" ? '<span class="pg c">' + q + v + " pago ✓</span>" : c.st === "informada" ? '<button class="mini pix" data-pago="' + id + '">' + q + v + " · o Pix caiu?</button>" : c.st === "devolver" ? '<button class="mini sec" data-dev="' + id + '">' + q + "Devolver " + v + " · já devolvi</button>" : c.st === "devolvida" ? '<span class="pg">' + q + "devolvido</span>"
      : '<button class="mini ' + (p.st === 3 ? "falta" : "sec") + '" data-pago="' + id + '">' + (p.st === 3 ? ALERTA + "Já recebeu " : "Já pagou ") + q + v + "?</button>" }).join("");
  const deQuem = p => nomeMesa(p.mesa) + (p.nome ? '<span class="quem"> · ' + esc(p.nome) + "</span>" : "");
  const cabeca = p => '<p class="meta">#' + p.cod + (p.tel ? " · " + telBonito(p.tel) : "") + " · " + hora(p.em) + " · " + fmt(p.total) + " · " + METODOS[p.metodo];
  /* o botao abre uma pergunta: so conta como recebido depois do sim */
  function perguntaPago(id) {
    const p = E.pedidos.find(x => x.cobr.some(c => c.id === id)); if (!p) return; const c = p.cobr.find(x => x.id === id), pix = c.st === "informada";
    abrir("<h2>" + (pix ? "O Pix caiu na conta?" : "Você já recebeu?") + "</h2><p class='sub'>" + nomeMesa(p.mesa) + (p.nome ? " · " + esc(p.nome) : "") + " · #" + p.cod + " · " + METODOS[p.metodo] + (c.grupo === "tudo" ? "" : " · " + GRUPOS[c.grupo]) + (pix ? "<br>O cliente disse que pagou. Confira no app do banco." : "") + '</p><b class="valorao">' + fmt(c.valor) + '</b><button class="btn" data-sim>Sim, já recebi</button><button class="btn sec" data-fecha>Ainda não</button>');
    $("#folha [data-sim]").onclick = e => comBotao(e.currentTarget, async () => { await faz("pago", { id, v: true }); fechar(); pronto(); toast("Pagamento confirmado", () => faz("pago", { id, v: false }).then(pronto).catch(x => toast(msgErro(x)))) });
  }
  function ligaDinheiro(c) {
    c.querySelectorAll("[data-pago]").forEach(b => b.onclick = () => perguntaPago(b.dataset.pago));
    c.querySelectorAll("[data-dev]").forEach(b => b.onclick = () => toque(b, "devolvi", { id: b.dataset.dev }, "Devolução registrada"));
  }
  function pintaFila() {
    pintaAceitar(); if (!pode("pedidos")) return; pintaMesas(); const todos = E.pedidos.filter(p => p.st < 3).sort((a, b) => a.em - b.em || a.cod - b.cod), ab = todos.filter(p => filaDe(p) === qual), novos = ab.filter(p => !p.st).length;
    $("#filas").innerHTML = Object.entries(FILAS).map(([k, t]) => { const l = todos.filter(p => filaDe(p) === k); return '<button data-fila="' + k + '" aria-pressed="' + (k === qual) + '" class="' + (k === qual ? "on" : "") + (l.some(p => !p.st) ? " tem-novo" : "") + '">' + t + "<em>" + l.length + "</em></button>" }).join(""); $("#nomeFila").textContent = "Fila " + (qual === "mesa" ? "das mesas" : "dos avulsos");
    $$("[data-fila]").forEach(b => b.onclick = () => trocaFila(b.dataset.fila));
    const dev = E.pedidos.filter(deve); $("#receber").innerHTML = dev.length ? cobranca(dev, "id='verFalta'") : ""; if (dev.length) $("#verFalta").onclick = () => abreReceber(E.pedidos.filter(deve));
    $("#bNovos").textContent = novos; $("#bNovos").hidden = !novos;
    $("#chamados").innerHTML = E.chamados.map(x => '<div class="chamado"><div><b>' + nomeMesa(x.mesa) + "</b><span>" + esc(x.motivo) + " · " + hora(x.em) + '</span></div><button class="mini" data-atende="' + x.id + '">Atender</button></div>').join("");
    $$("[data-atende]").forEach(b => b.onclick = () => { const id = b.dataset.atende; toque(b, "chamado", { id, v: true }, "Cliente avisado que você está indo", ["chamado", { id, v: false }]) });
    const soma = {}; ab.forEach(p => p.itens.forEach(i => { if (!i.foi) soma[i.nome] = (soma[i.nome] || 0) + i.qtd }));
    $("#brasa").innerHTML = ab.length > 1 ? '<details class="card brasa"' + (brasaAberta ? " open" : "") + '><summary>Falta sair, tudo somado</summary><p>' + Object.entries(soma).sort((a, b) => b[1] - a[1]).map(([n, q]) => "<span><b>" + q + "×</b> " + esc(n) + "</span>").join("") + "</p></details>" : "";
    if ($("#brasa details")) $("#brasa details").ontoggle = e => brasaAberta = e.target.open;
    $("#fila").innerHTML = ab.length ? ab.map((p, n) => '<div id="p-' + p.id + '" class="ped' + (p.st ? "" : " novo") + '"><div class="top"><b><i class="ordem">' + (n + 1) + "º</i>" + deQuem(p) + '</b><span class="st s' + p.st + '">' + (p.st ? ST[p.st] : "Novo") + '</span></div><div class="top">' + cabeca(p) + '<span class="espera" data-em="' + p.em + '"></span></p><button class="mais" data-mais="' + p.id + '" aria-label="Mais opções do pedido ' + p.cod + '">⋯</button></div>' + (daConta(p).indexOf(p) > 0 ? '<span class="deNovo">' + (daConta(p).indexOf(p) + 1) + "º pedido dessa pessoa</span>" : "") + lista(p) + jaPediu(p) +
      '<button class="mini largo' + (p.st ? "" : " aceita") + '" data-av="' + p.id + '">' + (p.st ? p.mesa === "avulso" ? "✔ Entregue no balcão" : "✔ Entregue na mesa" : "✔ Aceitar e produzir") + '</button><div class="cobrs">' + dinheiro(p) + "</div></div>").join("") : '<p class="aviso">' + (qual === "mesa" ? "Nenhum pedido de mesa aberto." : "Nenhum pedido avulso aberto.") + (todos.length ? " Tem " + todos.length + " em " + FILAS[qual === "mesa" ? "avulso" : "mesa"] + "." : " Quando um cliente enviar, ele aparece aqui na hora.") + "</p>";
    $$("[data-av]").forEach(b => b.onclick = () => { const p = E.pedidos.find(x => x.id === b.dataset.av), st = p.st ? 3 : 1; if (st === 3) return comBotao(b, async () => { await faz("st", { id: p.id, st: 3, de: 1 }); entregou(p.id) }); toque(b, "st", { id: p.id, st, de: p.st }, "#" + p.cod + ": " + ST[st], ["st", { id: p.id, st: p.st, de: st }]) });
    $$("[data-foi]").forEach(b => b.onclick = () => { const [id, n, v] = b.dataset.foi.split("|"); comBotao(b, async () => { await faz("foi", { id, n: +n, v: v === "true" }); if ((E.pedidos.find(x => x.id === id) || {}).st === 3) entregou(id) }) });
    $$("[data-tudo]").forEach(b => b.onclick = () => abreConta(b.dataset.tudo));
    $$("[data-mais]").forEach(b => b.onclick = () => editaPedido(E.pedidos.find(x => x.id === b.dataset.mais)));
    const dia = E.pedidos.filter(p => p.em > Date.now() - 14 * 36e5); $("#kAb").textContent = todos.length; $("#kEn").textContent = dia.filter(p => p.st === 3).length; $("#kTo").textContent = fmt(dia.filter(p => p.st < 4).reduce((a, p) => a + p.total, 0));
    const fim = E.pedidos.filter(p => p.st >= 3 && filaDe(p) === qual), pend = fim.filter(p => p.cobr.some(c => p.st === 3 ? c.st !== "paga" && c.st !== "devolvida" : c.st === "devolver")).length;
    $("#nFim").textContent = pend; $("#nFim").hidden = !pend;
    /* quem pediu mais de uma vez vira um bloco so, com a lista de tudo. Cancelado fica no bloco, fora da soma */
    const estado = p => '<span class="st s' + p.st + '">' + (p.quem === "cliente" ? "Cliente cancelou" : ST[p.st]) + "</span>", pontos = p => '<button class="mais" data-fim="' + p.id + '" aria-label="Editar o pedido ' + p.cod + '">⋯</button>', motivo = p => p.st === 4 && p.motivo ? '<p class="nota">Motivo: ' + esc(p.motivo) + "</p>" : "", nIt = l => l.reduce((a, p) => a + p.itens.reduce((x, i) => x + i.qtd, 0), 0);
    const paga = p => p.st === 4 ? dinheiro(Object.assign({}, p, { cobr: p.cobr.filter(c => /^devol/.test(c.st)) })) : dinheiro(p);
    const blocos = new Map(); fim.forEach(p => { const k = p.pes ? p.mesa + "|" + comandaDe(p) : p.id; blocos.has(k) ? blocos.get(k).push(p) : blocos.set(k, [p]) });
    const umSo = p => '<div class="fin"><div class="top"><b>' + deQuem(p) + "</b>" + estado(p) + "</div><div class='top'>" + cabeca(p) + "</p>" + pontos(p) + "</div>" + motivo(p) + '<details class="itf" data-itf="' + p.id + '"' + (vendo.has(p.id) ? " open" : "") + "><summary>Ver o que foi pedido (" + nIt([p]) + ")</summary>" + listaPreco(p) + '</details><div class="cobrs">' + paga(p) + "</div></div>";
    const junto = l => { const ok = l.filter(p => p.st === 3), k = l[l.length - 1].id, f = ok.filter(deve), v = f.reduce((a, p) => a + quanto(p), 0), dv = l.flatMap(p => p.cobr.filter(c => c.st === "devolver")).length, na = E.pedidos.filter(p => p.st < 3 && p.mesa === l[0].mesa && comandaDe(p) === comandaDe(l[0])).length;
      return '<div class="fin grupo"><div class="top"><b>' + deQuem(l[0]) + '</b><strong>' + fmt(somaPed(ok)) + '</strong></div><p class="meta">' + l.length + " pedidos" + (ok.length < l.length ? ", " + (l.length - ok.length) + (l.length - ok.length === 1 ? " cancelado" : " cancelados") : "") + (na ? " · mais " + na + " na fila" : "") + '</p><details class="itf" data-itf="' + k + '"' + (vendo.has(k) ? " open" : "") + "><summary>Ver tudo o que foi pedido (" + nIt(ok) + ")</summary>" + l.slice().reverse().map(p => '<div class="sub1" data-sub="' + p.id + '"><div class="top">' + cabeca(p) + "</p>" + estado(p) + pontos(p) + "</div>" + motivo(p) + listaPreco(p) + '<div class="cobrs">' + paga(p) + "</div></div>").join("") + '</details><div class="cobrs">' + (v ? '<button class="mini falta" data-rj="' + k + '">' + ALERTA + "Já recebeu " + fmt(v) + "?</button>" : ok.length ? '<span class="pg c">' + fmt(somaPed(ok)) + " pago ✓</span>" : "") + (dv ? '<span class="pg">Tem dinheiro para devolver, abra a lista</span>' : "") + "</div></div>" };
    $("#fim").innerHTML = fim.length ? [...blocos.values()].map(l => l.length > 1 ? junto(l) : umSo(l[0])).join("") : '<p class="aviso">Nada finalizado ainda.</p>';
    $$("[data-rj]").forEach(b => b.onclick = () => { const l = [...blocos.values()].find(l => l[l.length - 1].id === b.dataset.rj).filter(deve); recebeConta(l, deQuem(l[0]), fechar) });
    $$("[data-itf]").forEach(d => d.ontoggle = () => d.open ? vendo.add(d.dataset.itf) : vendo.delete(d.dataset.itf));
    $$("[data-fim]").forEach(b => b.onclick = () => editaPedido(E.pedidos.find(x => x.id === b.dataset.fim)));
    /* tocar no bloco vale o mesmo que os tres pontinhos: no finalizado o bloco todo, na fila so o cabecalho, para nao abrir sem querer */
    $$("#fim .fin").forEach(b => b.onclick = e => { if (e.target.closest("button,summary")) return; if (!b.classList.contains("grupo")) return b.querySelector("[data-fim]").click(); const s = e.target.closest("[data-sub]"); s ? s.querySelector("[data-fim]").click() : b.querySelector("summary").click() });
    $$("#fila .ped>.top").forEach(b => b.onclick = e => { if (!e.target.closest("button")) b.parentNode.querySelector("[data-mais]").click() });
    ligaDinheiro($("#fila")); ligaDinheiro($("#fim")); pintaEspera(); if (!novos && !E.chamados.length) $("#sino").classList.remove("on");
  }

  /* dinheiro: ao entregar o painel pergunta se ja recebeu, e o que ficou para depois aparece no topo ate confirmar */
  const cobranca = (l, attr) => '<button class="receber" ' + attr + ">" + ALERTA + "<span><strong>Já recebeu " + fmt(l.reduce((a, p) => a + quanto(p), 0)).replace(" ", " ") + "?</strong>" + l.length + (l.length === 1 ? " pedido entregue" : " pedidos entregues") + " sem confirmar o pagamento</span><b>Conferir</b></button>";
  function entregou(id) {
    const p = E.pedidos.find(x => x.id === id); if (!p || p.st !== 3) return; const volta = () => faz("st", { id, st: 1, de: 3 }).then(() => toast("#" + p.cod + " voltou para a fila"));
    if (!deve(p)) return toast("#" + p.cod + ": Entregue", () => volta().catch(e => toast(msgErro(e))));
    const l = p.cobr.filter(falta), marca = (b, cs) => comBotao(b, async () => { for (const c of cs) await rpc("lv_p_acao", { p_acao: "pago", d: { id: c.id, v: true } }); await sync(); fechar(); pronto(); toast("Recebido: " + fmt(cs.reduce((a, c) => a + c.valor, 0))) });
    abrir("<h2>Entregue! Já recebeu?</h2><p class='sub'>" + nomeMesa(p.mesa) + (p.nome ? " · " + esc(p.nome) : "") + " · #" + p.cod + " · " + METODOS[p.metodo] + (l.some(c => c.st === "informada") ? "<br>O cliente disse que fez o Pix. Confira no app do banco." : "") + '</p><b class="valorao">' + fmt(quanto(p)) + '</b><button class="btn" data-sim>Sim, recebi</button>' + (l.length > 1 ? l.map((c, n) => '<button class="btn sec" data-parte="' + n + '">Só ' + GRUPOS[c.grupo].toLowerCase() + ", " + fmt(c.valor) + "</button>").join("") : "") + '<button class="btn sec" data-fecha>Ainda não, recebo depois</button><p class="centro"><button class="tira" data-volta>Toquei errado, voltar para a fila</button></p>');
    $("#folha [data-sim]").onclick = e => marca(e.currentTarget, l); $$("#folha [data-parte]").forEach(b => b.onclick = () => marca(b, [l[+b.dataset.parte]])); $("#folha [data-volta]").onclick = e => comBotao(e.currentTarget, async () => { fechar(); await volta() });
  }
  function abreReceber(ps) {
    const l = ps.slice().sort((a, b) => b.em - a.em).flatMap(p => p.cobr.filter(falta).map(c => ({ p, c, ok: false }))), outroDia = l.some(x => new Date(x.p.em).toDateString() !== new Date().toDateString());
    abrir('<h2>O que falta confirmar</h2><p class="sub">Estes pedidos foram entregues. Você já recebeu o dinheiro de cada um?</p><b class="valorao" id="rTot"></b><div>' + l.map((x, n) => '<div class="rec"><span>' + nomeMesa(x.p.mesa) + (x.p.nome ? " · " + esc(x.p.nome) : "") + "<small>#" + x.p.cod + " · " + (outroDia ? new Date(x.p.em).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " : "") + hora(x.p.em) + " · " + METODOS[x.p.metodo] + (x.c.grupo === "tudo" ? "" : " · " + GRUPOS[x.c.grupo]) + (x.c.st === "informada" ? " · o cliente disse que fez o Pix" : "") + '</small></span><button class="mini falta" data-rb="' + n + '"></button><div class="simnao" data-sn="' + n + '" hidden><button class="mini" data-s>Sim</button><button class="mini sec" data-n>Não</button></div></div>').join("") + '</div><button class="btn sec" id="rTodos">Já recebi de todos</button><button class="btn sec" data-fecha>Fechar</button>');
    const soma = () => l.filter(x => !x.ok).reduce((a, x) => a + x.c.valor, 0), pinta = () => { $("#rTot").textContent = soma() ? fmt(soma()) : "Tudo confirmado ✓"; $("#rTodos").hidden = l.filter(x => !x.ok).length < 2; $$("[data-rb]").forEach(b => { const x = l[+b.dataset.rb]; b.classList.toggle("ok", x.ok); b.classList.toggle("falta", !x.ok); b.innerHTML = x.ok ? "Recebido ✓" : ALERTA + fmt(x.c.valor) + "?"; b.setAttribute("aria-pressed", x.ok) }) }; pinta();
    const grava = (b, x) => comBotao(b, async () => { await faz("pago", { id: x.c.id, v: !x.ok }); x.ok = !x.ok; pinta(); pronto() });
    $$("[data-rb]").forEach(b => { const x = l[+b.dataset.rb], sn = $('[data-sn="' + b.dataset.rb + '"]'), abre = v => { sn.hidden = !v; b.hidden = v }; b.onclick = () => x.ok ? grava(b, x) : abre(true); sn.querySelector("[data-n]").onclick = () => abre(false); sn.querySelector("[data-s]").onclick = async e => { await grava(e.currentTarget, x); abre(false) } });
    $("#rTodos").onclick = () => { const r = l.filter(x => !x.ok), t = fmt(soma()), lote = async v => { try { for (const x of r) await rpc("lv_p_acao", { p_acao: "pago", d: { id: x.c.id, v } }) } finally { await sync(); pronto() } };
      confirma("Recebeu tudo mesmo?", "São " + r.length + " pagamentos, <b>" + t + "</b>. Só confirme se esse dinheiro já entrou.", "Sim, recebi " + t, async () => { await lote(true); fechar(); toast(t + " confirmados", () => lote(false).catch(e => toast(msgErro(e)))) }, "Não, conferir um por um") };
  }

  /* editar qualquer pedido: mesa, nome, forma de pagamento, o que ja foi recebido, voltar para a fila e apagar */
  const pronto = () => { dadosV = {}; if (tela === "vendas") carregaVendas() };
  function editaPedido(p) {
    const ms = E.cfg.mesas.concat("avulso"); if (!ms.includes(p.mesa)) ms.unshift(p.mesa);
    abrir("<h2>Pedido #" + p.cod + '</h2><p class="sub">' + new Date(p.em).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + ", " + hora(p.em) + (p.st === 4 ? "<br>" + (p.quem === "cliente" ? "Cancelado pelo cliente" : "Cancelado" + (p.motivo ? ". Motivo: " + esc(p.motivo) : ", sem motivo informado")) : "") + '</p><b class="sec-t">O que foi pedido</b>' + listaPreco(p) + '<div class="total"><span>Total</span><span>' + fmt(p.total) + "</span></div>" + (p.st < 4 ? '<button class="btn sec" data-ei>Editar itens</button>' : "") + (p.orig ? '<details class="itf"><summary>Editado. Ver como o cliente pediu</summary><ul class="lp">' + p.orig.map(linhaPreco).join("") + "</ul></details>" : "") + '<div class="dois"><div><label for="em">Mesa</label><select id="em">' + ms.map(m => '<option value="' + esc(m) + '"' + (m === p.mesa ? " selected" : "") + ">" + nomeMesa(m) + '</option>').join("") + '</select></div><div><label for="en">Nome</label><input id="en" maxlength="30" autocomplete="off" value="' + esc(p.nome) + '"></div></div>' +
      '<label for="ep">Forma de pagamento</label><select id="ep">' + Object.entries(METODOS).map(([k, t]) => '<option value="' + k + '"' + (k === p.metodo ? " selected" : "") + ">" + t + "</option>").join("") + "</select>" + (p.st < 3 ? '<p class="aviso">Se a pessoa tiver outros pedidos abertos nessa mesa, eles mudam juntos.</p>' : "") + '<button class="btn" data-ok>Salvar</button>' +
      (p.st < 4 ? '<b class="sec-t">Já recebeu?</b>' + p.cobr.filter(c => !/^devol/.test(c.st)).map(c => '<div class="toggle"><span>' + GRUPOS[c.grupo] + " · " + fmt(c.valor) + "<small>" + esc(c.conta || "") + (c.mp ? " · confirmado pelo Mercado Pago" : c.st === "informada" ? " · o cliente disse que fez o Pix" : "") + "</small></span>" + (c.mp ? '<span class="pg c">pago ✓</span>' : chave(c.st === "paga", 'data-rc="' + c.id + '"', "Recebido: " + GRUPOS[c.grupo])) + "</div>").join("") + p.cobr.filter(c => c.st === "devolver").map(c => '<div class="toggle"><span>Devolver ' + fmt(c.valor) + "<small>Um item já pago foi tirado</small></span>" + '<button class="mini sec" data-dv="' + c.id + '">Já devolvi</button></div>').join("") : "") +
      '<button class="btn sec" data-fecha>Voltar</button>' + (p.st >= 3 && p.mesa ? '<button class="btn sec" data-re>Voltar para a fila</button>' : "") + (p.st < 3 ? '<button class="btn sec" style="color:#ffb4ae" data-c>Cancelar este pedido</button>' : "") + (E.eu.dono && p.st >= 3 ? '<p class="centro"><button class="tira" data-del>Apagar este pedido</button></p>' : ""));
    const f = $("#folha");
    f.querySelector("[data-ok]").onclick = e => comBotao(e.currentTarget, async () => { await faz("ped_editar", { id: p.id, mesa: $("#em").value, nome: $("#en").value, metodo: $("#ep").value }); fechar(); pronto(); toast("Pedido #" + p.cod + " atualizado") });
    if (f.querySelector("[data-c]")) f.querySelector("[data-c]").onclick = () => cancelaPedido(p, p.cobr.some(c => c.st === "paga" || c.st === "informada"));
    if (f.querySelector("[data-ei]")) f.querySelector("[data-ei]").onclick = () => editaItens(p);
    f.querySelectorAll("[data-dv]").forEach(b => b.onclick = () => comBotao(b, async () => { await faz("devolvi", { id: b.dataset.dv }); fechar(); pronto(); toast("Devolução registrada") }));
    f.querySelectorAll("[data-rc]").forEach(b => b.onclick = () => { const v = !b.classList.contains("on"); comBotao(b, async () => { await faz("pago", { id: b.dataset.rc, v }); b.classList.toggle("on", v); b.setAttribute("aria-checked", v); pronto(); toast(v ? "Marcado como recebido" : "Voltou para falta receber") }) });
    if (f.querySelector("[data-re]")) f.querySelector("[data-re]").onclick = e => comBotao(e.currentTarget, async () => { await faz("st", { id: p.id, st: 1, de: p.st }); fechar(); pronto(); toast("#" + p.cod + " voltou para a fila") });
    if (f.querySelector("[data-del]")) f.querySelector("[data-del]").onclick = () => confirma("Tem certeza que deseja apagar?", "O pedido #" + p.cod + ", de " + fmt(p.total) + ", some dos finalizados e das vendas. Não dá para desfazer." + (p.cobr.some(c => c.st === "paga" || c.st === "informada") ? " Isso não devolve o dinheiro de quem já pagou." : ""), "Sim, apagar", async () => { await faz("ped_apagar", { id: p.id }); fechar(); pronto(); toast("Pedido #" + p.cod + " apagado") });
  }

  /* cancelar com ou sem motivo. O motivo aparece para o cliente do jeito que esta aqui */
  const MOTIVOS = [["acabou", "Acabou um item"], ["cliente", "O cliente pediu"], ["repetido", "Pedido repetido"], ["fechando", "Já estamos fechando"], ["outro", "Outro motivo"]];
  function cancelaPedido(p, pg) {
    let m = "", its = [], txt = ""; const nomes = [...new Set(p.itens.map(i => i.nome))]; if (nomes.length === 1) its = [nomes[0]];
    const frase = () => m === "acabou" ? its.length ? "Acabou: " + its.join(", ") : "" : m === "cliente" ? "Cancelado a pedido do cliente" : m === "repetido" ? "Pedido repetido" : m === "fechando" ? "O Luau já está fechando" : m === "outro" ? txt.trim() : "";
    abrir("<h2>Cancelar o pedido?</h2><p class='sub'>" + deQuem(p) + " · #" + p.cod + " · " + fmt(p.total) + (pg ? "<br>Já teve pagamento: devolva pelo app do banco e depois marque aqui em Finalizados." : "") + '</p><b class="sec-t">Por quê?</b><div class="ops">' + MOTIVOS.map(([k, t]) => '<button class="op" data-mo="' + k + '" aria-pressed="false">' + t + '</button>').join("") + '</div><div id="moX"></div><p class="aviso" id="moV"></p><button class="btn perigo" data-sim></button><button class="btn" data-fecha>Não, manter o pedido</button>');
    const pinta = () => { const t = frase(), falta = m && !t; $$("[data-mo]").forEach(b => { b.classList.toggle("on", b.dataset.mo === m); b.setAttribute("aria-pressed", b.dataset.mo === m) });
      $("#moV").innerHTML = t ? "O cliente vai ver: <b>" + esc(t) + "</b>" : falta ? m === "acabou" ? "Toque no item que acabou." : "Escreva o motivo." : "Sem motivo, o cliente vê só que foi cancelado."; const b = $("#folha [data-sim]"); b.textContent = m ? "Cancelar com esse motivo" : "Cancelar sem motivo"; b.disabled = !!falta };
    const extra = () => { $("#moX").innerHTML = m === "acabou" ? '<div class="ops moi">' + nomes.map((n, i) => '<button class="op' + (its.includes(n) ? " on" : "") + '" data-moi="' + i + '" aria-pressed="' + its.includes(n) + '">' + esc(n) + "</button>").join("") + "</div>" + (nomes.length > 1 ? '<button class="btn sec" id="moE">Tirar só esse item e manter o resto</button>' : "") : m === "outro" ? '<label for="moT">Qual motivo?</label><input id="moT" maxlength="100" autocomplete="off" value="' + esc(txt) + '" placeholder="Ex.: a churrasqueira apagou">' : "";
      $$("[data-moi]").forEach(b => b.onclick = () => { const n = nomes[+b.dataset.moi]; its = its.includes(n) ? its.filter(x => x !== n) : its.concat(n); extra(); pinta() });
      if ($("#moE")) $("#moE").onclick = () => editaItens(p, its); if ($("#moT")) { $("#moT").oninput = e => { txt = e.target.value; pinta() } } };
    $$("[data-mo]").forEach(b => b.onclick = () => { m = m === b.dataset.mo ? "" : b.dataset.mo; extra(); pinta(); if (m === "outro") $("#moT").focus() }); pinta();
    $("#folha [data-sim]").onclick = e => comBotao(e.currentTarget, async () => { try { await faz("st", { id: p.id, st: 4, de: p.st, motivo: frase() }) } finally { fechar() } toast("#" + p.cod + " cancelado", () => faz("st", { id: p.id, st: p.st, de: 4 }).catch(x => toast(msgErro(x)))) });
  }
  /* tirar, somar, trocar ou acrescentar itens. O que ja estava no pedido mantem o preco da hora da compra.
     Tocar no item do cardapio ja coloca no pedido: nada fica escolhido sem entrar */
  function editaItens(p, tira) {
    const l = p.itens.map((i, n) => Object.assign({}, i, { n, era: i.qtd }, tira && tira.length && tira.length < new Set(p.itens.map(x => x.nome)).size && tira.includes(i.nome) ? { qtd: 0 } : {})), pago = p.cobr.filter(c => c.st === "paga" || c.st === "informada").reduce((a, c) => a + c.valor, 0) + p.cobr.filter(c => c.st === "devolver").reduce((a, c) => a + c.valor, 0); let troca = null;
    const serve = i => E.extras.filter(e => e.on && (e.cats.includes(i.cat) || e.itens.includes(i.id))), cents = n => Math.round(n * 100) / 100, tot = () => cents(l.reduce((a, i) => a + i.un * i.qtd, 0)), doMenu = i => E.menu.find(x => i.id != null ? x.id === i.id : x.nome === i.nome), acabou = i => { const m = doMenu(i); return !!(m && m.esgotado && !(est(m.id) && est(m.id).auto)) };   // esgotou pela conta: o deste pedido ja esta separado
    abrir('<div id="eiP"><h2>Editar itens</h2><p class="sub">' + deQuem(p) + " · #" + p.cod + '</p><div id="eil"></div><button class="btn sec" id="eia">+ Acrescentar item</button><div class="total"><span>Novo total</span><span id="eit"></span></div><p class="aviso" id="eid"></p><button class="btn" id="eok">Salvar itens</button><button class="btn sec" id="eiv">Voltar sem salvar</button></div><div id="eiE" hidden></div>');
    const mostra = lista => { $("#eiP").hidden = !lista; $("#eiE").hidden = lista; $("#folha").scrollTop = 0 };
    /* preco e nome do complemento acompanham os botoes ligados no item novo */
    const veste = i => { const es = serve(i.m).filter(e => i.comps.includes(e.id)); i.un = cents(i.m.preco + es.reduce((a, e) => a + e.preco, 0)); i.ex = es.map(e => "+ " + e.nome).join(", "); return i };
    const poe = m => {
      const v = troca, qtd = v ? v.qtd || v.era || 1 : 1; let i = l.find(x => x.n == null && x.id === m.id && !x.comps.length);
      if (i) i.qtd = Math.min(30, i.qtd + qtd); else { i = veste({ id: m.id, nome: m.nome, m, qtd, comps: [] }); v ? l.splice(l.indexOf(v) + 1, 0, i) : l.push(i) }
      if (v) { v.qtd = 0; if (v.n == null && v !== i) l.splice(l.indexOf(v), 1) } troca = null; mostra(true); pinta();
      const e = $('[data-ei-l="' + l.indexOf(i) + '"]'); if (e) { e.scrollIntoView({ block: "center" }); e.classList.add("entrou") }
    };
    const escolhe = v => {
      troca = v; const ms = E.menu.filter(i => !i.esgotado && !(v && doMenu(v) === i));
      $("#eiE").innerHTML = "<h2>" + (v ? "Trocar por qual?" : "Acrescentar qual?") + '</h2><p class="sub">' + (v ? "Sai " + (v.qtd || v.era || 1) + "× " + esc(v.nome) + ". " : "") + "Toque no item e ele já entra no pedido.</p>" + E.cfg.categorias.filter(c => ms.some(i => i.cat === c)).map(c => '<h3 class="avh">' + esc(c) + '</h3><div class="avg">' + ms.filter(i => i.cat === c).map(i => '<div class="avi"><button data-poe="' + i.id + '"><span>' + esc(i.nome) + "</span><b>" + fmt(i.preco) + "</b></button></div>").join("") + "</div>").join("") + '<button class="btn sec" id="eie">Voltar</button>';
      $$("[data-poe]").forEach(b => b.onclick = () => poe(E.menu.find(i => i.id == b.dataset.poe))); $("#eie").onclick = () => { troca = null; mostra(true) }; mostra(false);
    };
    const pinta = () => {
      $("#eil").innerHTML = l.map((i, n) => { const fim = acabou(i), novo = i.n == null, cs = novo ? serve(i.m) : [];
        return '<div class="linha' + (i.qtd ? "" : " fora") + '" data-ei-l="' + n + '"><div class="n"><span>' + esc(i.nome) + "</span><small>" + (novo ? '<em class="ei-novo">Novo</em>' : "") + (i.qtd ? fmt(i.un * i.qtd) : "Vai sair do pedido") + (i.ex ? " · " + esc(i.ex) : "") + (fim ? ' · <em class="ei-fim">acabou</em>' : "") + "</small></div>" + '<button class="mm" data-ei-n="' + n + '" data-d="-1"' + (i.qtd ? "" : " disabled") + ' aria-label="Tirar um ' + esc(i.nome) + '">−</button><span class="qt">' + i.qtd + '</span><button class="mm" data-ei-n="' + n + '" data-d="1" aria-label="Mais um ' + esc(i.nome) + '">+</button>' +
          (cs.length ? '<div class="ops eix">' + cs.map(e => '<button class="op' + (i.comps.includes(e.id) ? " on" : "") + '" data-eix="' + n + "|" + e.id + '" aria-pressed="' + i.comps.includes(e.id) + '">' + esc(e.nome) + (e.preco ? " + " + fmt(e.preco) : "") + "</button>").join("") + "</div>" : "") + '<button class="trocar' + (fim && i.qtd ? " urge" : "") + '" data-tr="' + n + '" aria-label="Trocar ' + esc(i.nome) + '">⇄ Trocar por outro</button></div>' }).join("");
      $$("[data-ei-n]").forEach(b => b.onclick = () => { const i = l[+b.dataset.eiN]; i.qtd = Math.max(0, Math.min(30, i.qtd + +b.dataset.d)); if (!i.qtd && i.n == null) l.splice(l.indexOf(i), 1); pinta() });
      $$("[data-tr]").forEach(b => b.onclick = () => escolhe(l[+b.dataset.tr])); $$("[data-eix]").forEach(b => b.onclick = () => { const [n, e] = b.dataset.eix.split("|").map(Number), i = l[n]; i.comps = i.comps.includes(e) ? i.comps.filter(x => x !== e) : i.comps.concat(e); veste(i); pinta() });
      const t = tot(), d = cents(t - pago); $("#eit").textContent = fmt(t); $("#eok").disabled = !l.some(i => i.qtd);
      $("#eid").textContent = !l.some(i => i.qtd) ? "O pedido precisa ter pelo menos um item. Para tirar tudo, volte e " + (p.st < 3 ? "cancele" : "apague") + " o pedido." : pago && d < 0 ? "Já foi pago " + fmt(pago) + ". Vai ficar marcado para devolver " + fmt(-d) + "." : pago && d > 0 ? "Já foi pago " + fmt(pago) + ". Vai faltar receber " + fmt(d) + "." : p.st === 3 ? "Se um item novo ainda vai ser preparado, salve e depois toque em Voltar para a fila." : "";
    };
    $("#eia").onclick = () => escolhe(null);
    $("#eiv").onclick = () => editaPedido(p);
    $("#eok").onclick = e => comBotao(e.currentTarget, async () => {
      try { await faz("ped_itens", { id: p.id, era: p.itens, itens: l.filter(i => i.qtd).map(i => i.n != null ? { n: i.n, qtd: i.qtd } : { id: i.id, qtd: i.qtd, ex: i.comps }), acabou: tira ? l.filter(i => !i.qtd && i.id != null && tira.includes(i.nome)).map(i => i.id) : undefined }) } catch (x) { if (x.message === "MUDOU") fechar(); throw x }
      pronto(); const novo = E.pedidos.find(x => x.id === p.id); novo ? editaPedido(novo) : fechar(); toast("Itens do pedido #" + p.cod + " atualizados") });
    pinta();
  }

  /* ---------- venda avulsa: quem compra direto no balcao ---------- */
  let av = {}, avMet = "", avNome = "", avId = uuid();
  function pintaAvulso() {
    if (!pode("pedidos") || !E.cfg) return; const cats = E.cfg.categorias, ms = Object.keys(METODOS).filter(m => E.cfg.metodos[m] && m !== "cartao"); if (!ms.includes(avMet)) avMet = "";
    const tem = Object.entries(av).filter(([id, q]) => q && E.menu.some(i => i.id == id && !i.esgotado)); av = Object.fromEntries(tem);
    const tot = tem.reduce((a, [id, q]) => a + E.menu.find(i => i.id == id).preco * q, 0);
    $("#avulso").innerHTML = cats.map(c => '<h3 class="avh">' + esc(c) + '</h3><div class="avg">' + E.menu.filter(i => i.cat === c && !i.esgotado).map(i => '<div class="avi' + (av[i.id] ? " on" : "") + '"><button data-avm="' + i.id + '"><span>' + esc(i.nome) + "</span><b>" + fmt(i.preco) + "</b></button>" + (av[i.id] ? '<em>' + av[i.id] + '</em><button class="tirar" data-avt="' + i.id + '" aria-label="Tirar um ' + esc(i.nome) + '">−</button>' : "") + "</div>").join("") + "</div>").join("") +
      '<div class="card"><label for="avn" style="margin-top:0">Nome (opcional)</label><input id="avn" maxlength="30" value="' + esc(avNome) + '"><label>Como pagou?</label><div class="ops">' + ms.map(m => '<button class="op' + (avMet === m ? " on" : "") + '" data-avp="' + m + '">' + METODOS[m] + '</button>').join("") + '</div><div class="total"><span>Total</span><span>' + fmt(tot) + '</span></div><button class="btn" id="avok"' + (tem.length ? "" : " disabled") + '>Vendido e entregue</button><button class="btn sec" id="avfila"' + (tem.length ? "" : " disabled") + ">Mandar para a fila</button></div>";
    const c = $("#avulso"); c.querySelectorAll("[data-avm]").forEach(b => b.onclick = () => { const i = E.menu.find(x => x.id == b.dataset.avm); if (i.resta && (av[i.id] || 0) >= i.resta) return toast(soRestam(i.resta, i.nome)); av[b.dataset.avm] = Math.min(30, (av[b.dataset.avm] || 0) + 1); pintaAvulso() }); c.querySelectorAll("[data-avt]").forEach(b => b.onclick = () => { av[b.dataset.avt]--; pintaAvulso() });
    c.querySelectorAll("[data-avp]").forEach(b => b.onclick = () => { avMet = b.dataset.avp; pintaAvulso() }); $("#avn").oninput = e => avNome = e.target.value;
    const vai = fila => e => { if (!avMet) return toast("Escolha como a pessoa pagou."); comBotao(e.currentTarget, async () => { await faz("avulso", { id: avId, itens: Object.entries(av).map(([id, qtd]) => ({ id: +id, qtd })), nome: avNome, metodo: avMet, fila, pago: !fila }); avId = uuid(); av = {}; avNome = ""; avMet = ""; pintaAvulso(); toast(fila ? "Foi para a fila" : "Venda registrada"); scrollTo(0, 0) }) };
    $("#avok").onclick = vai(false); $("#avfila").onclick = vai(true);
  }

  /* ---------- cardapio ---------- */
  const num = s => { const v = parseFloat(String(s).replace(/\s|R\$/g, "").replace(",", ".")); return v >= 0 && v < 10000 ? Math.round(v * 100) / 100 : null }, br = n => Number(n).toFixed(2).replace(".", ",");
  const chave = (on, attr, rot) => '<button class="sw' + (on ? " on" : "") + '" role="switch" aria-checked="' + !!on + '" ' + attr + ' aria-label="' + esc(rot) + '"></button>';
  /* estoque: numero = conta e esgota sozinho; em branco = vende sem contar */
  const POUCO = 3, est = id => (E.estoque || {})[id], restam = n => n === 1 ? "Resta 1" : "Restam " + n;
  function pintaBaixo() {
    const l = pode("pedidos") && E.cfg ? E.menu.filter(i => est(i.id) && (i.esgotado || est(i.id).q <= POUCO)).sort((a, b) => a.esgotado - b.esgotado || est(a.id).q - est(b.id).q) : [], c = $("#baixo"); if (!l.length) { c.innerHTML = ""; return }
    c.innerHTML = '<button class="baixo"><b>Estoque</b><span>' + l.map(i => '<em' + (i.esgotado ? ' class="zero"' : "") + ">" + esc(i.nome) + ": " + (i.esgotado ? "esgotado" : restam(est(i.id).q).toLowerCase()) + "</em>").join("") + "</span></button>"; c.firstChild.onclick = () => abreEstoque();
  }
  function abreEstoque(foco) {
    const era = {}; E.menu.forEach(i => era[i.id] = est(i.id) ? est(i.id).q : null);
    abrir('<h2>Estoque de hoje</h2><p class="sub">Quantos tem para vender agora? Cada pedido desconta sozinho e, quando chega a zero, o item esgota no cardápio.</p><p class="aviso">Em branco: vende sem contar.</p>' + E.cfg.categorias.filter(c => E.menu.some(i => i.cat === c)).map(c => '<b class="sec-t">' + esc(c) + "</b>" + E.menu.filter(i => i.cat === c).map(i => '<div class="linha est"><div class="n">' + esc(i.nome) + (i.esgotado ? '<small class="zero">Esgotado</small>' : "") + '</div><button class="mm" data-esm="' + i.id + '" data-d="-1" aria-label="Menos um ' + esc(i.nome) + '">−</button><input data-esi="' + i.id + '" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="–" aria-label="Quantidade de ' + esc(i.nome) + '" value="' + (era[i.id] == null ? "" : era[i.id]) + '"><button class="mm" data-esm="' + i.id + '" data-d="1" aria-label="Mais um ' + esc(i.nome) + '">+</button></div>').join("")).join("") +
      '<div class="rod fixo cfix"><button class="btn sec" data-fecha>Voltar</button><button class="btn" id="esok">Salvar estoque</button></div>');
    const campo = id => $('[data-esi="' + id + '"]');
    $$("[data-esi]").forEach(c => { c.oninput = () => c.value = c.value.replace(/\D/g, ""); c.onfocus = () => c.select() });
    $$("[data-esm]").forEach(b => b.onclick = () => { const c = campo(b.dataset.esm); if (c.value === "" && b.dataset.d < 0) return; c.value = Math.min(9999, Math.max(0, (+c.value || 0) + +b.dataset.d)) });
    $("#esok").onclick = e => { const itens = $$("[data-esi]").map(c => ({ id: +c.dataset.esi, q: c.value === "" ? null : +c.value, era: era[c.dataset.esi] })).filter(x => x.q !== x.era); if (!itens.length) return fechar(); comBotao(e.currentTarget, async () => { await faz("estoque", { itens }); fechar(); toast("Estoque salvo") }) };
    if (foco && campo(foco)) { campo(foco).scrollIntoView({ block: "center" }); campo(foco).focus() }
  }
  function pintaProdutos() {
    if (!E.cfg) return; const ed = pode("cardapio");
    const conta = Object.keys(E.estoque || {}).length;
    $("#esg").innerHTML = '<button class="btn" id="abreEst">' + (conta ? "Mudar o estoque" : "Colocar o estoque de hoje") + "</button>" + E.menu.map(i => '<div class="toggle"><span>' + esc(i.nome) + (i.esgotado ? ' <span class="selo">Esgotado</span>' : est(i.id) ? "<small" + (est(i.id).q <= POUCO ? ' class="pouco"' : "") + ">" + restam(est(i.id).q) + "</small>" : "") + "</span>" + chave(!i.esgotado, 'data-esg="item|' + i.id + '"', i.nome + " disponível") + "</div>").join("") + '<b class="sec-t">Complementos</b>' + E.extras.map(e => '<div class="toggle"><span>' + esc(e.nome) + "</span>" + chave(e.on, 'data-esg="comp|' + e.id + '"', e.nome) + "</div>").join("");
    $("#abreEst").onclick = () => abreEstoque();
    $$("[data-esg]").forEach(b => b.onclick = () => { const [tipo, id] = b.dataset.esg.split("|"); if (tipo === "item" && !b.classList.contains("on") && est(id) && !est(id).q) return abreEstoque(id); toque(b, "esgotado", { tipo, id, v: b.classList.contains("on") }) });
    ["#dDest", "#dProd", "#dComp", "#dQR"].forEach(s => $(s).hidden = !ed); if (!ed) return;
    pintaDestaques();
    $("#prod").innerHTML = E.cfg.categorias.map(c => '<b class="sec-t">' + esc(c) + "</b>" + E.menu.filter(i => i.cat === c).map(i => '<button class="edit" data-item="' + i.id + '"><img src="' + esc(foto(i)) + '" alt="" loading="lazy"><span>' + esc(i.nome) + "</span><b>" + fmt(i.preco) + "</b></button>").join("")).join("");
    $$("[data-item]").forEach(b => b.onclick = () => editaItem(E.menu.find(i => i.id == b.dataset.item)));
    $("#comps").innerHTML = E.extras.map(e => '<button class="edit" data-comp="' + e.id + '"><span>' + esc(e.nome) + "<small>" + esc(e.cats.concat(e.itens.map(id => (E.menu.find(i => i.id === id) || {}).nome).filter(Boolean)).join(", ")) + "</small></span><b>" + (e.preco ? "+ " + fmt(e.preco) : "grátis") + "</b></button>").join("") || '<p class="aviso">Nenhum complemento ainda.</p>';
    $$("[data-comp]").forEach(b => b.onclick = () => editaComp(E.extras.find(e => e.id == b.dataset.comp)));
  }
  /* destaques: o Luau marca ou o sistema usa os mais vendidos (bebida nunca entra) */
  const ehBebida = c => (E.cfg.bebidas || []).includes(c);
  function pintaDestaques() {
    const auto = E.cfg.destaques === "auto", l = E.menu.filter(i => !ehBebida(i.cat)), agora = E.menu.filter(i => i.destaque).sort((a, b) => a.destaque - b.destaque);
    $("#dest").innerHTML = '<div class="ops" style="margin-top:10px">' + [["manual", "Eu escolho"], ["auto", "Mais vendidos"]].map(([k, t]) => '<button class="op' + ((k === "auto") === auto ? " on" : "") + '" aria-pressed="' + ((k === "auto") === auto) + '" data-dmodo="' + k + '">' + t + "</button>").join("") + '</div><p class="aviso">' + (auto ? "Os 4 mais vendidos dos últimos 30 dias, sem as bebidas. Muda sozinho uma vez por dia." : "Marque o que aparece no começo do cardápio. Bebidas não entram.") + '</p><p class="aviso"><b>Aparecendo agora:</b> ' + (agora.map(i => esc(i.nome)).join(", ") || "nenhum. O cardápio começa direto na lista.") + "</p>" +
      '<b class="sec-t">' + (auto ? "Reserva: entram enquanto tem pouca venda" : "Itens em destaque") + "</b>" + l.map(i => '<div class="toggle"><span>' + esc(i.nome) + "</span>" + chave(i.marcado, 'data-dit="' + i.id + '"', i.nome + " nos destaques") + "</div>").join("");
    $$("[data-dmodo]").forEach(b => b.onclick = () => { if (!b.classList.contains("on")) toque(b, "destaques", { modo: b.dataset.dmodo }, b.dataset.dmodo === "auto" ? "Destaques no automático" : "Agora é você que escolhe") });
    $$("[data-dit]").forEach(b => b.onclick = () => toque(b, "destaques", { id: +b.dataset.dit, v: !b.classList.contains("on") }));
  }
  function confirma(titulo, texto, sim, vai, nao) {
    abrir("<h2>" + esc(titulo) + '</h2><p class="sub">' + texto + '</p><button class="btn" data-fecha>' + (nao || "Não, manter") + '</button><button class="btn perigo" data-sim>' + sim + "</button>"); $("#folha [data-sim]").onclick = e => comBotao(e.currentTarget, vai);
  }
  /* foto: confere formato e tamanho, deixa ajustar o corte e so entao envia */
  const FOTO = { item: { w: 900, h: 900, minW: 500, minH: 500, t: "Quadrada, de preferência 1000 x 1000 (mínimo 500 x 500)." }, capa: { w: 1600, h: 1200, minW: 700, minH: 525, t: "Deitada, de preferência 1600 x 1200 (mínimo 700 x 525)." } };
  const dicaFoto = k => '<p class="aviso">' + FOTO[k].t + " JPG, PNG ou WebP, até 15 MB. Você ajusta o corte antes de salvar.</p>", TIPO_FOTO = "image/jpeg,image/png,image/webp";
  async function cortaFoto(arq, k) {
    const r = FOTO[k]; if (!/^image\/(jpe?g|png|webp)$/.test(arq.type)) throw toast("Use uma foto em JPG, PNG ou WebP."), new Error("PAROU"); if (arq.size > 15e6) throw toast("Foto muito pesada. O limite é 15 MB."), new Error("PAROU");
    const u = URL.createObjectURL(arq), im = new Image(); im.src = u; try { await im.decode() } catch (e) { URL.revokeObjectURL(u); throw new Error("FOTO") }
    const iw = im.naturalWidth, ih = im.naturalHeight, base = Math.max(r.w / iw, r.h / ih);
    if (iw < r.minW || ih < r.minH) { URL.revokeObjectURL(u); toast("Foto pequena: ela tem " + iw + " x " + ih + ". O mínimo é " + r.minW + " x " + r.minH + "."); throw new Error("PAROU") }
    return new Promise((ok, nao) => {
      const d = document.createElement("div"), l = Math.min(360, innerWidth - 36, (innerHeight - 290) * r.w / r.h), a = l * r.h / r.w; let z = 1, x = .5, y = .5;
      d.className = "corte"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Ajustar a foto");
      d.innerHTML = "<h2>Ajuste a foto</h2><canvas></canvas><div class='cx'><label for='cz' style='margin:0'>Aproximar</label><input id='cz' type='range' min='1' max='3' step='.01' value='1'></div><p class='aviso'>Arraste para escolher o que aparece." + (k === "capa" ? " O logo cobre um pouco do canto de baixo, à esquerda." : "") + (base > 1 ? "<br><b style='color:var(--ambar)'>Esta foto é pequena e pode ficar um pouco embaçada.</b>" : "") + "</p><div class='cx'><button class='btn' data-usa>Usar esta foto</button><button class='btn sec' data-sai>Cancelar</button></div>";
      document.body.appendChild(d); const cv = d.querySelector("canvas"), g = cv.getContext("2d"); cv.style.width = l + "px"; cv.style.height = a + "px"; cv.width = l * 2; cv.height = a * 2;
      const area = () => { const e = Math.min(iw / r.w, ih / r.h) / z, w = r.w * e, h = r.h * e; return [(iw - w) * x, (ih - h) * y, w, h] };
      const pinta = () => g.drawImage(im, ...area(), 0, 0, cv.width, cv.height); pinta();
      let p = null; cv.onpointerdown = e => { p = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId) } catch (x) {} };
      cv.onpointermove = e => { if (!p) return; const [, , w, h] = area(), lim = v => Math.min(1, Math.max(0, v)); if (iw - w > 1) x = lim(x - (e.clientX - p[0]) / l * w / (iw - w)); if (ih - h > 1) y = lim(y - (e.clientY - p[1]) / a * h / (ih - h)); p = [e.clientX, e.clientY]; pinta() };
      cv.onpointerup = cv.onpointercancel = () => p = null; d.querySelector("#cz").oninput = e => { z = +e.target.value; pinta() };
      const some = () => { removeEventListener("popstate", volta); URL.revokeObjectURL(u); d.remove() }, volta = () => { some(); nao(new Error("PAROU")) }; addEventListener("popstate", volta);
      d.querySelector("[data-sai]").onclick = volta;
      d.querySelector("[data-usa]").onclick = e => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; b.textContent = "Enviando..."; const [sx, sy, w, h] = area(), e2 = Math.min(1, w / r.w), c = document.createElement("canvas"); c.width = Math.round(r.w * e2); c.height = Math.round(r.h * e2); const q = c.getContext("2d"); q.fillStyle = "#120d0a"; q.fillRect(0, 0, c.width, c.height); q.drawImage(im, sx, sy, w, h, 0, 0, c.width, c.height);
        servidor({ acao: "foto", jpg: c.toDataURL("image/jpeg", .86).split(",")[1] }).then(s => { some(); ok(s.url) }, er => { some(); nao(er) }) };
    });
  }
  /* cancelar ou foto recusada nao e erro: o aviso certo ja apareceu */
  const comFoto = (arq, k, vai) => cortaFoto(arq, k).then(vai).catch(e => { if (e.message !== "PAROU") toast(msgErro(e)) });
  function editaItem(i) {
    const n = i || { cat: E.cfg.categorias[0], nome: "", obs: "" }; let f = n.foto || "";
    abrir("<h2>" + (i ? "Editar item" : "Novo item") + '</h2><div class="fotoed"><img id="ifoto" src="' + esc(foto(n)) + '" alt=""><label class="btn sec">Trocar foto<input id="iarq" type="file" accept="' + TIPO_FOTO + '" hidden></label></div>' + dicaFoto("item") + '<label for="inome">Nome</label><input id="inome" maxlength="50" value="' + esc(n.nome) + '"><div class="dupla"><div><label for="icat">Categoria</label><select id="icat">' + E.cfg.categorias.map(c => "<option" + (c === n.cat ? " selected" : "") + ">" + esc(c) + '</option>').join("") + '</select></div><div><label for="ipreco">Preço</label><input id="ipreco" inputmode="decimal" value="' + (n.preco ? br(n.preco) : "") + '"></div></div><label for="iobs">O que acompanha (opcional)</label><input id="iobs" maxlength="120" value="' + esc(n.obs || "") + '"><label class="aceite" id="ldest"><input type="checkbox" id="idest"' + (n.marcado ? " checked" : "") + '><span>Mostrar nos destaques</span></label><button class="btn" data-ok>Salvar</button><button class="btn sec" data-fecha>Voltar</button>' + (i ? '<p class="centro"><button class="tira" data-tira>Remover do cardápio</button></p>' : ""));
    const semDest = () => $("#ldest").style.display = ehBebida($("#icat").value) ? "none" : ""; semDest(); $("#icat").onchange = semDest;
    $("#iarq").onchange = e => { const a = e.target.files[0]; e.target.value = ""; if (a) comFoto(a, "item", u => { f = u; $("#ifoto").src = f; toast("Foto pronta. Toque em Salvar.") }) };
    $("#folha [data-ok]").onclick = e => { const preco = num($("#ipreco").value), nome = $("#inome").value.trim(); if (!nome || !preco) return toast("Preencha nome e preço."); comBotao(e.currentTarget, async () => { await faz("item", { id: i && i.id, nome, preco, cat: $("#icat").value, obs: $("#iobs").value, foto: f, destaque: $("#idest").checked && !ehBebida($("#icat").value) }); fechar(); toast("Cardápio atualizado") }) };
    if (i) $("#folha [data-tira]").onclick = () => { abrir("<h2>Remover " + esc(i.nome) + '?</h2><p class="sub">Ele some do cardápio. As vendas antigas continuam no histórico.</p><button class="btn" data-fecha>Não, manter</button><button class="btn perigo" data-sim>Sim, remover</button>'); $("#folha [data-sim]").onclick = e => comBotao(e.currentTarget, async () => { await faz("item_apagar", { id: i.id }); fechar(); toast("Item removido") }) };
  }
  /* o complemento pode valer para a categoria inteira ou so para itens escolhidos (ex.: so o pao de alho). Uma barrinha por categoria, uma aberta por vez */
  function editaComp(c) {
    const n = c || { nome: "", cats: [], itens: [] }, cs = new Set(n.cats), is = new Set(n.itens), CS = E.cfg.categorias, da = x => E.menu.filter(i => i.cat === x), marcados = x => da(x).filter(i => is.has(i.id)).length,
      curto = i => { const m = i.nome.match(new RegExp("^" + i.cat.replace(/s$/, "").replace(/\W/g, ".") + "s? (?:de )?(.+)$", "i")); return m ? m[1][0].toUpperCase() + m[1].slice(1) : i.nome };   // "Espetinho de frango" vira "Frango"
    CS.forEach(x => cs.has(x) && da(x).forEach(i => is.delete(i.id)));   // com a categoria inteira marcada, item avulso dela nao faz diferenca
    const abre = CS.find(x => cs.has(x) || marcados(x)) || CS[0];
    abrir("<h2>" + (c ? "Editar complemento" : "Novo complemento") + '</h2><div class="dupla"><div><label for="cn">Nome</label><input id="cn" maxlength="40" value="' + esc(n.nome) + '"></div><div><label for="cp">Preço</label><input id="cp" inputmode="decimal" value="' + (c ? br(n.preco) : "") + '"></div></div><p class="aviso">Preço 0 aparece como grátis.</p><label>Onde ele aparece</label>' +
      CS.map(x => '<details class="barra" data-bar="' + esc(x) + '"' + (x === abre ? " open" : "") + "><summary><span>" + esc(x) + '<small></small></span></summary><div class="ops"><button class="op" data-cc="' + esc(x) + '">Todos</button>' + da(x).map(i => '<button class="op" data-ci="' + i.id + '">' + esc(curto(i)) + "</button>").join("") + "</div></details>").join("") +
      '<div class="rod fixo cfix"><button class="btn sec" data-fecha>Voltar</button><button class="btn" data-ok>Salvar</button>' + (c ? '<button class="tira" data-tira>Apagar complemento</button>' : "") + "</div>");
    const bars = $$("#folha .barra"), pinta = () => bars.forEach(b => {
      const x = b.dataset.bar, q = marcados(x), sm = b.querySelector("small"); sm.textContent = cs.has(x) ? "Todos" : q ? q + (q > 1 ? " itens" : " item") : "Nenhum"; sm.classList.toggle("on", cs.has(x) || q > 0);
      b.querySelectorAll(".op").forEach(o => { const on = o.dataset.cc ? cs.has(x) : is.has(+o.dataset.ci); o.classList.toggle("on", on); o.setAttribute("aria-pressed", on) });
    });
    bars.forEach(b => {
      const x = b.dataset.bar; b.querySelector("summary").onclick = () => bars.forEach(o => { if (o !== b) o.open = false });
      b.querySelectorAll(".op").forEach(o => o.onclick = () => {
        if (o.dataset.cc) { if (cs.has(x)) cs.delete(x); else { cs.add(x); da(x).forEach(i => is.delete(i.id)) } }
        else { const id = +o.dataset.ci; cs.delete(x); is.has(id) ? is.delete(id) : is.add(id) }
        pinta();
      });
    }); pinta();
    $("#folha [data-ok]").onclick = e => { const nome = $("#cn").value.trim(), preco = num($("#cp").value); if (!nome || preco === null) return toast("Preencha nome e preço. Se for grátis, escreva 0."); if (!cs.size && !is.size) return toast("Escolha onde ele aparece."); comBotao(e.currentTarget, async () => { await faz("comp", { id: c && c.id, nome, preco, cats: [...cs], itens: [...is] }); fechar(); toast("Complemento salvo") }) };
    if (c) $("#folha [data-tira]").onclick = () => confirma("Apagar " + c.nome + "?", "Ele some das opções do cliente.", "Sim, apagar", async () => { await faz("comp_apagar", { id: c.id }); fechar(); toast("Complemento apagado") });
  }
  $("#nItem").onclick = () => editaItem(); $("#nComp").onclick = () => editaComp();

  /* ---------- vendas ---------- */
  let filt = { onde: "", cat: "", item: "", met: "", conta: "" }, filAberto = false; const filtrando = () => Object.values(filt).some(Boolean);
  const catDe = i => i.cat || (E.menu.find(x => i.id ? x.id === i.id : x.nome === i.nome) || {}).cat || (i.g === "bebida" ? "Bebidas" : "Outros"), grupoDe = i => i.g === "bebida" ? "bebida" : "comida";
  /* o filtro monta uma copia dos pedidos so com os itens que combinam. O pedido guardado nao muda */
  function aplicaFiltro(base) {
    if (!filtrando()) return base; const f = filt, r2 = n => Math.round(n * 100) / 100, val = l => r2(l.reduce((a, i) => a + i.un * i.qtd, 0));
    /* um grupo pode ter mais de um pagamento (item acrescentado depois): reparte pela proporcao */
    const reparte = (p, itens) => { const vivas = (p.cobr || []).filter(c => p.st === 4 || !/^devol/.test(c.st)); return vivas.map(c => { const irmas = vivas.filter(x => x.grupo === c.grupo).reduce((a, x) => a + x.valor, 0), v = val(itens.filter(i => c.grupo === "tudo" || c.grupo === grupoDe(i))); return Object.assign({}, c, { valor: irmas ? r2(v * c.valor / irmas) : 0 }) }).filter(c => c.valor) };
    return base.filter(p => !f.onde || filaDe(p) === f.onde).map(p => {
      if (!f.cat && !f.item && !f.met && !f.conta) return p; const de = i => (p.cobr || []).filter(c => c.grupo === "tudo" || c.grupo === grupoDe(i)).sort((a, b) => /^devol/.test(a.st) - /^devol/.test(b.st))[0] || {};
      const itens = p.itens.filter(i => { const c = de(i); return (!f.cat || (f.cat[0] === ":" ? grupoDe(i) === f.cat.slice(1) : catDe(i) === f.cat)) && (!f.item || i.nome === f.item) && (!f.met || (c.com || p.metodo) === f.met) && (!f.conta || (c.conta || "Sem conta") === f.conta) });
      return itens.length ? Object.assign({}, p, { itens, total: val(itens), cobr: reparte(p, itens) }) : null;
    }).filter(Boolean);
  }
  function telaFiltro(base) {
    const un = l => [...new Set(l)].filter(Boolean).sort((a, b) => a.localeCompare(b, "pt-BR")), its = base.flatMap(p => p.itens), cob = base.flatMap(p => p.cobr || []);
    const sel = (k, rot, ops) => { if (filt[k] && !ops.some(o => o[0] === filt[k])) ops.push([filt[k], filt[k]]); return '<div><label for="f-' + k + '">' + rot + '</label><select id="f-' + k + '" data-f="' + k + '"><option value="">Tudo</option>' + ops.map(([v, t]) => '<option value="' + esc(v) + '"' + (filt[k] === v ? " selected" : "") + ">" + esc(t) + "</option>").join("") + "</select></div>" };
    const cats = un(its.map(catDe)), n = Object.values(filt).filter(Boolean).length;
    return '<details class="card filtro" id="dFil"' + (filAberto ? " open" : "") + "><summary><span>Filtrar" + (n ? '<span class="badge">' + n + "</span>" : "") + '</span></summary><div class="dois">' + sel("onde", "Onde", [["mesa", "Mesas"], ["avulso", "Avulsos"]]) + sel("cat", "Tipo", [[":comida", "Comidas"], [":bebida", "Bebidas"]].concat(cats.filter(c => c !== "Bebidas").map(c => [c, c]))) + '</div><div class="dois">' + sel("item", "Item", un(its.filter(i => !filt.cat || (filt.cat[0] === ":" ? grupoDe(i) === filt.cat.slice(1) : catDe(i) === filt.cat)).map(i => i.nome)).map(x => [x, x])) + sel("met", "Pagamento", Object.entries(METODOS).filter(([k]) => base.some(p => p.metodo === k || (p.cobr || []).some(c => c.com === k)))) + "</div>" + sel("conta", "Quem recebe", un(cob.map(c => c.conta || "Sem conta")).map(x => [x, x])) + (n ? '<button class="btn sec" id="limpaF">Limpar filtro</button>' : "") + "</details>";
  }
  let pedsAberto = false, periodo = "hoje", mesRef = 0, diaSel = null, dadosV = {};
  const mesmoDia = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  function barras(cols) { const mx = Math.max(1, ...cols.map(c => c.v)); return '<div class="graf">' + cols.map(c => '<div class="' + (c.on ? "on" : "") + '"><b>' + (c.v ? Math.round(c.v) : "") + '</b><i style="height:' + Math.max(3, Math.round(c.v / mx * 100)) + 'px"></i><span>' + c.t + "</span></div>").join("") + "</div>" }
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function calendario(m0, noMes, soma) {
    const n = new Date(m0.getFullYear(), m0.getMonth() + 1, 0).getDate(), hoje = new Date(), dias = [];
    for (let d = 1; d <= n; d++) dias.push(soma(noMes.filter(p => p.st < 4 && new Date(p.em).getDate() === d)));
    const mx = Math.max(1, ...dias);
    return '<div class="card cal"><div class="calcab"><button data-mes="-1" aria-label="Mês anterior">‹</button><b>' + MESES[m0.getMonth()] + " " + m0.getFullYear() + '</b><button data-mes="1" aria-label="Próximo mês"' + (mesRef >= 0 ? " disabled" : "") + '>›</button></div><div class="dias">' + ["D", "S", "T", "Q", "Q", "S", "S"].map(x => "<span>" + x + "</span>").join("") + "<span></span>".repeat(m0.getDay()) +
      dias.map((v, i) => '<button data-dia="' + (i + 1) + '" class="' + (v ? "cv" : "") + (v > mx * .6 ? " forte" : "") + (diaSel === i + 1 ? " sel" : "") + (mesmoDia(new Date(m0.getFullYear(), m0.getMonth(), i + 1), hoje) ? " hj" : "") + '" style="--f:' + (v ? (.2 + .8 * v / mx).toFixed(2) : 0) + '"' + (v ? "" : " disabled") + ' aria-label="Dia ' + (i + 1) + (v ? ", " + fmt(v) : ", sem vendas") + '"><b>' + (i + 1) + "</b>" + (v ? "<small>" + Math.round(v) + "</small>" : "") + "</button>").join("") + '</div><p class="aviso">' + (diaSel ? "Toque no dia de novo para ver o mês inteiro." : "Toque em um dia para ver só ele. Quanto mais forte a cor, maior a venda.") + "</p></div>";
  }
  async function carregaVendas() {
    if (!pode("vendas")) return; const de = new Date(), ate = new Date(); de.setHours(0, 0, 0, 0); ate.setHours(24, 0, 0, 0);
    if (periodo === "mes") { de.setDate(1); de.setMonth(de.getMonth() + mesRef); ate.setTime(+de); ate.setMonth(ate.getMonth() + 1) } else if (periodo === "semana") de.setDate(de.getDate() - 6);
    const k = periodo + mesRef; if (!dadosV[k]) $("#vendas").innerHTML = '<p class="aviso centro">Somando as vendas...</p>'; else pintaVendas(dadosV[k]);
    try { const pega = (a, b) => rpc("lv_p_vendas", { p_de: a.toISOString(), p_ate: b.toISOString() }), m1 = new Date(); m1.setHours(0, 0, 0, 0); m1.setDate(1); const m2 = new Date(m1); m2.setMonth(m2.getMonth() + 1);
      const [r, mes] = await Promise.all([pega(de, ate), periodo === "mes" ? null : pega(m1, m2)]); if (mes) dadosV.mes0 = mes; dadosV[k] = r; if (k === periodo + mesRef && !(document.activeElement && document.activeElement.closest("#dFil select"))) pintaVendas(r) } catch (e) { if (!dadosV[k]) $("#vendas").innerHTML = '<p class="aviso centro">' + msgErro(e) + "</p>" }
  }
  function pintaVendas(tudo) {
    const base = aplicaFiltro(tudo);
    const m0 = new Date(); m0.setHours(0, 0, 0, 0); m0.setDate(1); m0.setMonth(m0.getMonth() + mesRef); const soma = a => a.reduce((t, p) => t + p.total, 0), porHora = periodo === "hoje" || (periodo === "mes" && diaSel);
    const doMes = periodo !== "mes" && dadosV.mes0 ? aplicaFiltro(dadosV.mes0).filter(p => p.st < 4) : null;
    const l = periodo === "mes" && diaSel ? base.filter(p => new Date(p.em).getDate() === diaSel) : base, v = l.filter(p => p.st < 4), canc = l.filter(p => p.st === 4), it = {}, co = {}, ct = {}, gr = {}; let pagos = 0;
    v.forEach(p => { p.itens.forEach(i => { const x = it[i.nome] = it[i.nome] || { q: 0, t: 0 }; x.q += i.qtd; x.t += i.un * i.qtd; const g = gr[i.g === "bebida" ? "Bebidas" : "Comidas"] = gr[i.g === "bebida" ? "Bebidas" : "Comidas"] || { t: 0, c: {} }, k = g.c[catDe(i)] = g.c[catDe(i)] || { q: 0, t: 0 }; g.t += i.un * i.qtd; k.q += i.qtd; k.t += i.un * i.qtd; (i.comp || []).forEach(c => co[c] = (co[c] || 0) + i.qtd) }); (p.cobr || []).forEach(c => { if (c.st === "paga") { pagos += c.valor; const k = ct[c.conta || "Sem conta"] = ct[c.conta || "Sem conta"] || { t: 0, m: {} }, f = c.com || p.metodo; k.t += c.valor; k.m[f] = (k.m[f] || 0) + c.valor } }) });
    const aRec = Math.max(0, Math.round((soma(v) - pagos) * 100) / 100), devem = tudo.filter(p => deve(p) && v.some(x => x.id === p.id)), top = Object.entries(it).sort((a, b) => b[1].q - a[1].q).slice(0, 8), mx = top.length ? top[0][1].q : 1, h = new Date().getHours(), av = v.filter(p => p.origem === "avulso");
    const cols = porHora ? [18, 19, 20, 21, 22].map(x => ({ t: x + "h", on: periodo === "hoje" && h === x, v: soma(v.filter(p => { const y = new Date(p.em).getHours(); return x === 18 ? y >= 6 && y <= 18 : x === 22 ? y >= 22 || y < 6 : y === x })) }))
      : [6, 5, 4, 3, 2, 1, 0].map(d => { const t = new Date(); t.setDate(t.getDate() - d); return { t: d ? ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][t.getDay()] : "hoje", on: !d, v: soma(v.filter(p => mesmoDia(p.em, t))) } });
    $("#vendas").innerHTML = '<div class="abas mini-abas">' + [["hoje", "Hoje"], ["semana", "7 dias"], ["mes", "Mês"]].map(([k, t]) => '<button data-per="' + k + '" class="' + (periodo === k ? "on" : "") + '">' + t + "</button>").join("") + "</div>" + telaFiltro(tudo) + (periodo === "mes" ? calendario(m0, base, soma) : "") +
      '<div class="card destaque-v"><span>' + (filtrando() ? "Total do filtro" : "Total vendido") + (periodo !== "mes" ? "" : diaSel ? " em " + diaSel + " de " + MESES[m0.getMonth()] : " em " + MESES[m0.getMonth()]) + "</span><strong>" + fmt(soma(v)) + "</strong><p>" + (v.length ? v.length + (v.length === 1 ? " pedido" : " pedidos") + " · média de " + fmt(soma(v) / v.length) + (av.length ? " · " + av.length + (av.length === 1 ? " avulso" : " avulsos") : "") : periodo === "hoje" ? "Hoje ainda não teve venda" : "Sem vendas aqui") + "</p>" + (doMes ? '<button class="mesv" data-per="mes"><span>' + MESES[m0.getMonth()][0].toUpperCase() + MESES[m0.getMonth()].slice(1) + " até agora<small>" + doMes.length + (doMes.length === 1 ? " pedido" : " pedidos") + " · ver o mês</small></span><b>" + fmt(soma(doMes)) + "</b></button>" : "") + "</div>" +
      (periodo === "mes" && !diaSel ? "" : '<div class="card"><b class="titulo">' + (porHora ? "Por horário" : "Por dia") + " <small>em R$</small></b>" + barras(cols) + "</div>") +
      '<div class="card"><b class="titulo">Caixa</b><div class="seg"><i style="flex:' + pagos + ';background:var(--ok)"></i><i style="flex:' + aRec + ';background:var(--ambar)"></i></div><div class="toggle"><span>Recebido</span><b>' + fmt(pagos) + '</b></div><div class="toggle"><span>Falta receber ou confirmar</span><b>' + fmt(aRec) + '</b></div>' + (devem.length && pode("pedidos") ? cobranca(devem, "id='vFalta'") : "") + '<div class="toggle" style="border:0"><span>Cancelados (' + canc.length + ")</span><b>" + fmt(soma(canc)) + "</b></div></div>" +
      '<div class="card"><b class="titulo">Quem recebeu <small>só o que já foi confirmado</small></b>' + (pagos ? Object.entries(ct).sort((a, b) => b[1].t - a[1].t).map(([n, x]) => '<div class="conta-r"><div><span>' + esc(n) + "</span><b>" + fmt(x.t) + "</b></div>" + Object.entries(x.m).sort((a, b) => b[1] - a[1]).map(([k, t]) => "<div><span>" + METODOS[k] + "</span><span>" + fmt(t) + "</span></div>").join("") + "</div>").join("") : '<p class="aviso">Nenhum pagamento confirmado neste período.</p>') + "</div>" +
      (v.length ? '<div class="card"><b class="titulo">Comidas e bebidas</b>' + ["Comidas", "Bebidas"].filter(g => gr[g]).map(g => '<div class="tot-g"><span>' + g + "</span><span>" + fmt(gr[g].t) + "</span></div>" + Object.entries(gr[g].c).sort((a, b) => b[1].t - a[1].t).filter((x, n, l) => l.length > 1 || x[0] !== g).map(([n, x]) => '<div class="rank sub"><div><span>' + x.q + "× " + esc(n) + "</span><b>" + fmt(x.t) + '</b></div><i style="width:' + Math.round(x.t / gr[g].t * 100) + '%"></i></div>').join("")).join("") + "</div>" : "") +
      '<div class="card"><b class="titulo">Mais vendidos</b>' + (top.length ? top.map(([n, x]) => '<div class="rank"><div><span>' + x.q + "× " + esc(n) + "</span><b>" + fmt(x.t) + '</b></div><i style="width:' + Math.round(x.q / mx * 100) + '%"></i></div>').join("") : '<p class="aviso">Ainda sem vendas neste período.</p>') + (Object.keys(co).length ? '<p class="aviso">Complementos: ' + Object.entries(co).sort((a, b) => b[1] - a[1]).map(([n, q]) => q + "× " + esc(n)).join(", ") + "</p>" : "") + "</div>" +
      (l.length ? '<details class="card" id="dPeds"' + (pedsAberto ? " open" : "") + "><summary>Pedidos do período (" + l.length + ')</summary>' + l.slice().sort((a, b) => b.em - a.em).slice(0, 200).map(p => '<button class="edit" data-vp="' + p.id + '"><span>#' + p.cod + " · " + nomeMesa(p.mesa) + (p.nome ? " · " + esc(p.nome) : "") + "<small>" + new Date(p.em).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " + hora(p.em) + " · " + (p.st === 4 ? "cancelado" : (p.cobr || []).filter(c => !/^devol/.test(c.st)).every(c => c.st === "paga") ? "pago" : "falta receber") + " · " + METODOS[p.metodo] + "</small></span><b>" + fmt(p.total) + "</b></button>").join("") + "</details>" : "");
    if ($("#vFalta")) $("#vFalta").onclick = () => abreReceber(devem); $("#dFil").ontoggle = e => filAberto = e.target.open;
    $$("[data-f]").forEach(s => s.onchange = () => { filt[s.dataset.f] = s.value; if (s.dataset.f === "cat") filt.item = ""; pintaVendas(tudo) }); if ($("#limpaF")) $("#limpaF").onclick = () => { filt = { onde: "", cat: "", item: "", met: "", conta: "" }; pintaVendas(tudo) };
    if ($("#dPeds")) $("#dPeds").ontoggle = e => pedsAberto = e.target.open;
    $$("[data-vp]").forEach(b => b.onclick = () => { if (!pode("pedidos")) return toast(ERROS.SEM_PERMISSAO); editaPedido(tudo.find(p => p.id === b.dataset.vp)) });
    $$("[data-per]").forEach(b => b.onclick = () => { periodo = b.dataset.per; diaSel = null; mesRef = 0; carregaVendas() }); $$("[data-mes]").forEach(b => b.onclick = () => { mesRef += +b.dataset.mes; diaSel = null; carregaVendas() }); $$("[data-dia]").forEach(b => b.onclick = () => { diaSel = diaSel === +b.dataset.dia ? null : +b.dataset.dia; pintaVendas(tudo) });
  }

  /* ---------- clientes ---------- */
  let grupoCli = "todos"; const dataBr = t => new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
  /* voltou = pediu em duas noites diferentes. Varios pedidos na mesma noite contam como uma vinda */
  const GCLI = { todos: ["Inscritos", () => true], leads: ["Se inscreveram e ainda não pediram", c => !c.n], uma: ["Vieram uma vez", c => c.dias === 1], volta: ["Voltaram", c => c.dias > 1] };
  const retorno = c => c.dias > 1 ? "volta a cada " + c.cada + (c.cada === 1 ? " dia" : " dias") : c.n ? "veio uma vez" : "ainda não pediu";
  async function pintaClientes() {
    if (!pode("clientes")) return; let r; try { r = await rpc("lv_p_clientes") } catch (e) { $("#clientes").innerHTML = $("#avals").innerHTML = '<p class="aviso">' + msgErro(e) + "</p>"; return }
    const tds = r.clientes, a = r.aval, m = a.length ? a.reduce((s, x) => s + x.nota, 0) / a.length : 0, l = tds.filter(GCLI[grupoCli][1]);
    $("#nCli").textContent = tds.length ? " · " + tds.length : ""; $("#nAva").textContent = a.length ? " · " + m.toFixed(1).replace(".", ",") + " ★" : "";
    $("#clientes").innerHTML = tds.length ? '<div class="leads">' + Object.entries(GCLI).map(([k, [t, f]]) => '<button data-gc="' + k + '" aria-pressed="' + (k === grupoCli) + '" class="' + (k === grupoCli ? "on" : "") + '"><b>' + tds.filter(f).length + "</b>" + t + "</button>").join("") + "</div>" +
      (l.length ? l.map((c, n) => '<div class="cli"><button class="clib" data-cli="' + n + '" aria-label="Editar ' + esc(c.nome) + '"><b>' + esc(c.nome) + "</b><span>" + telBonito(c.tel) + "</span><small>Inscrito em " + dataBr(c.desde) + "<br>" + (c.n ? c.n + (c.n === 1 ? " pedido" : " pedidos") + " · " + fmt(c.t) + " · último em " + dataBr(c.ult) + "<br>" : "") + retorno(c)[0].toUpperCase() + retorno(c).slice(1) + (c.novidades ? " · aceita novidades" : "") + ' · <u>editar</u></small></button><a class="mini sec" target="_blank" rel="noopener" href="https://wa.me/55' + c.tel + '">WhatsApp</a></div>').join("") + '<button class="btn sec" id="baixacli">Baixar ' + (grupoCli === "todos" ? "lista" : "este grupo") + '</button><p class="aviso">Promoção só para quem marcou que aceita novidades.</p>' : '<p class="aviso">Ninguém neste grupo ainda.</p>') : '<p class="aviso">Quem deixa nome e WhatsApp ao pedir aparece aqui.</p>';
    $("#avals").innerHTML = a.length ? '<p class="aviso">' + a.length + (a.length === 1 ? " avaliação" : " avaliações") + ", média " + m.toFixed(1).replace(".", ",") + "</p>" + a.map(p => '<div class="ped"><div class="top"><span class="est">' + estrelas(p.nota) + '</span><span class="meta">#' + p.cod + " · " + nomeMesa(p.mesa) + " · " + dataBr(p.em) + "</span></div>" + (p.coment ? '<p style="margin-top:8px">' + esc(p.coment) + "</p>" : "") + "</div>").join("") : '<p class="aviso">Nenhuma avaliação ainda.</p>';
    $$("[data-gc]").forEach(b => b.onclick = () => { grupoCli = b.dataset.gc; pintaClientes() }); $$("[data-cli]").forEach(b => b.onclick = () => editaCliente(l[+b.dataset.cli]));
    if ($("#baixacli")) $("#baixacli").onclick = () => { const q = s => '"' + String(s).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"'; baixa(new Blob(["\ufeffNome;WhatsApp;Inscrito em;Pedidos;Total;Último pedido;Noites que veio;Volta a cada (dias);Aceita novidades\r\n" + l.map(c => [q(c.nome), q(telBonito(c.tel)), dataBr(c.desde), c.n, br(c.t), c.ult ? dataBr(c.ult) : "", c.dias, c.cada == null ? "" : c.cada, c.novidades ? "sim" : "não"].join(";")).join("\r\n")], { type: "text/csv" }), "clientes-luau.csv") };
  }
  function editaCliente(c) {
    let nov = c.novidades;
    abrir('<h2>Editar cliente</h2><label for="xn">Nome</label><input id="xn" maxlength="40" autocomplete="off" value="' + esc(c.nome) + '"><label for="xt">WhatsApp com DDD</label><input id="xt" type="tel" inputmode="numeric" maxlength="19" autocomplete="off" value="' + telBonito(c.tel) + '">' + (c.novidades ? '<div class="toggle"><span>Aceita novidades<small>Desligue se a pessoa pedir para não receber mais</small></span>' + chave(nov, "data-nv", "Aceita novidades") + "</div>" : "") + '<button class="btn" data-ok>Salvar</button><button class="btn sec" data-fecha>Voltar</button><p class="centro"><button class="tira" data-tira>Apagar cliente</button></p>');
    $("#xt").oninput = e => e.target.value = telBonito(e.target.value); if ($("#folha [data-nv]")) $("#folha [data-nv]").onclick = e => { nov = !nov; e.currentTarget.classList.toggle("on", nov); e.currentTarget.setAttribute("aria-checked", nov) };
    $("#folha [data-ok]").onclick = e => { const nome = $("#xn").value.trim(), novo = soNum($("#xt").value); if (!nome) return toast("Escreva o nome."); if (!/^[1-9]\d9?\d{8}$/.test(novo)) return toast("Confira o número: DDD e telefone."); comBotao(e.currentTarget, async () => { await faz("cliente", { tel: c.tel, nome, novo, novidades: nov }); fechar(); pintaClientes(); toast("Cliente atualizado") }) };
    $("#folha [data-tira]").onclick = () => confirma("Tem certeza que deseja apagar?", "O nome e o WhatsApp de <b>" + esc(c.nome) + "</b> saem da lista. As vendas continuam no histórico, sem o telefone.", "Sim, apagar", async () => { await faz("cliente_apagar", { tel: c.tel }); fechar(); pintaClientes(); toast("Cliente apagado") });
  }
  function baixa(blob, nome) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }

  /* ---------- funcionamento e pagamentos ---------- */
  function pintaAjustes() {
    if (!E.cfg) return; const dono = pode("dono"); ["#dFun", "#dPag", "#dEq"].forEach(s => $(s).hidden = !dono); $("#dCli").hidden = $("#dAva").hidden = !pode("clientes"); $("#comeca").hidden = !(E.teste && dono); $("#quem").textContent = E.eu.nome + (E.eu.dono ? " · dono" : " · equipe");
    $("#abre").innerHTML = pode("pedidos") ? '<b class="titulo">' + (E.aberto ? "Aberto para pedidos" : "Fechado para pedidos") + '</b><div class="ops" style="margin-top:12px">' + [["auto", "Pelo horário"], ["sim", "Abrir agora"], ["nao", "Fechar agora"]].map(([k, t]) => '<button class="op' + (E.cfg.aberto === k ? " on" : "") + '" data-abre="' + k + '">' + t + "</button>").join("") + '</div><p class="aviso">' + { auto: "Abre e fecha sozinho: " + textoHorario(E.cfg.horario).replace(/^./, x => x.toLowerCase()) + ".", sim: "Fica aberto direto até você mudar. Para voltar a seguir o horário, toque em Pelo horário.", nao: "Fica fechado direto até você mudar, mesmo no horário de abrir. Para voltar a abrir sozinho, toque em Pelo horário." }[E.cfg.aberto] + '</p><div class="linha solha"><div class="n">Fechado, só mostrar o cardápio<small>O cliente vê os itens e os preços, mas não aparece o botão de adicionar nem a sacola.</small></div>' + chave(E.cfg.olhar, "data-solhar", "Fechado, só mostrar o cardápio") + "</div>" : ""; $("#abre").hidden = !pode("pedidos");
    $$("[data-abre]").forEach(b => b.onclick = () => toque(b, "aberto", { v: b.dataset.abre })); $$("[data-solhar]").forEach(b => b.onclick = () => toque(b, "aberto", { olhar: !E.cfg.olhar }));
    if (!dono || $("#dFun").contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return;
    const h = E.cfg.horario, horas = (a, b, s) => Array.from({ length: b - a + 1 }, (_, i) => '<option value="' + (a + i) + '"' + (a + i === s ? " selected" : "") + ">" + (a + i) + "h</option>").join("");
    $("#fun").innerHTML = '<label>Dias que abre</label><div class="ops">' + [1, 2, 3, 4, 5, 6, 0].map(d => '<button class="op' + (h.dias.includes(d) ? " on" : "") + '" data-d="' + d + '">' + DIAS[d].slice(0, 3) + '</button>').join("") + '</div><div class="dois"><div><label for="ha">Abre</label><select id="ha">' + horas(0, 23, h.abre) + '</select></div><div><label for="hf">Fecha</label><select id="hf">' + horas(1, 24, h.fecha) + '</select></div></div><button class="btn" id="hok">Salvar horário</button><label>Foto da capa</label><div class="fotoed"><img src="' + esc(E.cfg.capa || IMG + "capa-3.jpg") + '" alt=""><label class="btn sec">Trocar capa<input id="capaArq" type="file" accept="' + TIPO_FOTO + '" hidden></label></div>' + dicaFoto("capa") + (E.cfg.capa ? '<button class="btn sec" id="capaVolta">Voltar para a capa original</button>' : "");
    $$("[data-d]").forEach(b => b.onclick = () => b.classList.toggle("on"));
    $("#hok").onclick = e => { const dias = $$("[data-d].on").map(b => +b.dataset.d); if (!dias.length) return toast("Escolha pelo menos um dia."); toque(e.currentTarget, "horario", { dias, abre: +$("#ha").value, fecha: +$("#hf").value }, "Horário salvo") };
    $("#capaArq").onchange = e => { const a = e.target.files[0]; e.target.value = ""; if (a) comFoto(a, "capa", async u => { document.activeElement && document.activeElement.blur(); await faz("capa", { v: u }); toast("Capa trocada") }) };
    if ($("#capaVolta")) $("#capaVolta").onclick = e => toque(e.currentTarget, "capa", { v: "" }, "Voltou a capa original", ["capa", { v: E.cfg.capa }]);
    const m = E.cfg.metodos, DM = { pix: "O cliente paga pelo celular", cartao: "Crédito ou débito, pelo Mercado Pago", dinheiro: "Recebe no final", maquininha: "Recebe no final" }, sel = g => '<select data-rec="' + g + '" aria-label="Quem recebe ' + GRUPOS[g].toLowerCase() + '">' + E.contas.map(c => '<option value="' + c.id + '"' + (E["conta_" + g] === c.id ? " selected" : "") + ">" + esc(c.nome) + "</option>").join("") + "</select>";
    $("#pag").innerHTML = '<b class="sec-t">O que aceita hoje</b>' + Object.keys(METODOS).map(k => '<div class="toggle"><span>' + METODOS[k] + "<small>" + (k === "cartao" && m.cartao && !E.cartao ? "Falta ligar o Mercado Pago em uma conta" : k === "pix" && m.pix && E.pix_ok === false ? "Escondido do cliente até você cadastrar a chave das contas abaixo" : DM[k]) + "</small></span>" + chave(m[k], 'data-mt="' + k + '"', METODOS[k]) + "</div>").join("") +
      '<b class="sec-t">Quem recebe</b><div class="toggle"><span>Comidas</span>' + sel("comida") + '</div><div class="toggle"><span>Bebidas</span>' + sel("bebida") + '</div><p class="aviso">' + (E.separado ? "Comidas e bebidas saem em dois pagamentos." : "Tudo vai para a mesma conta, em um pagamento só.") + " A troca vale para os próximos pedidos.</p>" +
      '<b class="sec-t">Contas</b>' + E.contas.map(c => '<button class="edit" data-conta="' + c.id + '"><span>' + esc(c.nome) + "<small>" + (c.mp ? "Pix automático ligado (" + esc(c.mp) + ")" : c.chave ? "Pix: " + esc(c.chave) : "Falta cadastrar a chave Pix") + "</small></span><b>Editar</b></button>").join("") + '<button class="btn sec" id="nConta">Cadastrar outra conta</button>';
    $$("[data-mt]").forEach(b => b.onclick = () => toque(b, "metodos", Object.assign({}, m, { [b.dataset.mt]: !m[b.dataset.mt] })));
    $$("[data-rec]").forEach(s => s.onchange = () => { s.blur(); comBotao(s, async () => { await faz("recebe", { grupo: s.dataset.rec, conta: +s.value }); toast("Pronto. Vale para os próximos pedidos.") }) });
    $$("[data-conta]").forEach(b => b.onclick = () => editaConta(E.contas.find(c => c.id == b.dataset.conta))); $("#nConta").onclick = () => editaConta();
  }
  const TIPOS = { fone: ["Celular", "tel"], doc: ["CPF ou CNPJ", "numeric"], email: ["E-mail", "email"], livre: ["Chave aleatória", "text"] };
  function chavePix(tipo, v) { v = v.trim(); const n = v.replace(/\D/g, ""); if (tipo === "fone") { const t = soNum(v); return /^[1-9]\d9\d{8}$/.test(t) ? "+55" + t : null } if (tipo === "doc") return n.length === 11 || n.length === 14 ? n : null; if (tipo === "email") return /^\S+@\S+\.\S+$/.test(v) ? v.toLowerCase() : null; return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) ? v.toLowerCase() : null }
  function editaConta(c) {
    const n = c || { nome: "", chave: "", titular: "" }, k = n.chave || "", tipo = !k || k[0] === "+" ? "fone" : k.includes("@") ? "email" : /^\d+$/.test(k) ? "doc" : "livre", auto = !E.recursos || E.recursos.auto !== false;
    abrir("<h2>" + (c ? "Editar conta" : "Nova conta") + '</h2><label for="kn">Nome para você reconhecer</label><input id="kn" maxlength="30" placeholder="Ex.: Leandro, Mãe, Bebidas" value="' + esc(n.nome) + '"><div class="dois"><div><label for="kt">Tipo da chave Pix</label><select id="kt">' + Object.entries(TIPOS).map(([t, x]) => '<option value="' + t + '"' + (t === tipo ? " selected" : "") + ">" + x[0] + '</option>').join("") + '</select></div><div><label for="kc">Chave Pix</label><input id="kc" maxlength="77" autocomplete="off" value="' + esc(tipo === "fone" && k ? telBonito(k) : k) + '"></div></div><label for="ktt">Nome do titular</label><input id="ktt" maxlength="25" placeholder="Aparece para o cliente conferir" value="' + esc(n.titular || "") + '"><button class="btn" data-ok>Salvar conta</button>' +
      (c && auto ? '<div class="card"><b class="titulo">Pix que se confirma sozinho</b>' + (c.mp ? '<p class="aviso">Ligado na conta <b>' + esc(c.mp) + '</b> do Mercado Pago.</p><button class="btn sec" data-desliga>Desligar</button>' : '<p class="aviso">Precisa de uma conta no Mercado Pago. Lá, o Pix e o cartão pelo celular têm taxa. Cole aqui o Access Token de produção dessa conta. Ele fica guardado no servidor e não aparece mais.</p><label for="kmp">Access Token</label><input id="kmp" type="password" autocomplete="off" maxlength="200" placeholder="APP_USR-..."><button class="btn sec" data-liga>Ligar</button>') + "</div>" : "") + '<button class="btn sec" data-fecha>Voltar</button>' + (c && c.id !== E.conta_comida && c.id !== E.conta_bebida ? '<p class="centro"><button class="tira" data-tira>Remover conta</button></p>' : ""));
    $("#kt").onchange = () => { $("#kc").value = ""; $("#kc").inputMode = TIPOS[$("#kt").value][1] };
    $("#folha [data-ok]").onclick = e => { const nome = $("#kn").value.trim(), bruto = $("#kc").value.trim(), ch = bruto ? chavePix($("#kt").value, bruto) : ""; if (!nome) return toast("Dê um nome para a conta."); if (ch === null) return toast("Essa chave não parece " + TIPOS[$("#kt").value][0].toLowerCase() + ". Confira."); if (ch && !$("#ktt").value.trim()) return toast("Escreva o nome do titular."); comBotao(e.currentTarget, async () => { await faz("conta", { id: c && c.id, nome, chave: ch, titular: $("#ktt").value }); fechar(); toast("Conta salva") }) };
    if ($("#folha [data-liga]")) $("#folha [data-liga]").onclick = e => comBotao(e.currentTarget, async () => { const r = await servidor({ acao: "conta_ligar", conta: c.id, token: $("#kmp").value }); await sync(); fechar(); toast("Pix automático ligado: " + r.nome) });
    if ($("#folha [data-desliga]")) $("#folha [data-desliga]").onclick = e => comBotao(e.currentTarget, async () => { await faz("conta_desligar", { id: c.id }); fechar(); toast("Pix automático desligado") });
    if ($("#folha [data-tira]")) $("#folha [data-tira]").onclick = () => confirma("Remover a conta " + c.nome + "?", "A chave Pix e a ligação com o Mercado Pago dela são apagadas. As vendas antigas continuam.", "Sim, remover", async () => { await faz("conta_apagar", { id: c.id }); fechar(); toast("Conta removida") });
  }
  $("#comeca button").onclick = () => { abrir('<h2>Começar de verdade?</h2><p class="sub">Os pedidos de teste somem, as vendas começam do zero e os clientes passam a pedir só no horário de funcionamento. O cardápio e as contas continuam.</p><button class="btn" data-sim>Sim, começar</button><button class="btn sec" data-fecha>Ainda não</button>'); $("#folha [data-sim]").onclick = e => comBotao(e.currentTarget, async () => { await faz("comecar"); dadosV = {}; fechar(); toast("Pronto! Agora vale de verdade.") }) };

  /* ---------- equipe ---------- */
  async function pintaEquipe() {
    if (!pode("dono") || !$("#dEq").open) return; let l; try { l = await rpc("lv_p_equipe") } catch (e) { $("#equipe").innerHTML = '<p class="aviso">' + msgErro(e) + "</p>"; return }
    const rot = p => p.map(x => PERMS[x]).join(", ");
    $("#equipe").innerHTML = l.map((p, n) => p.dono ? '<button class="edit" data-pes="' + n + '"><span>' + esc(p.nome) + "<small>" + esc(p.usuario) + " · Dono, vê tudo" + (p.duas ? " · duas etapas ligada" : "") + "</small></span><b>Editar</b></button>" : '<button class="edit" data-pes="' + n + '"><span>' + esc(p.nome) + (p.convite ? ' <span class="pg i">' + (p.venceu ? "convite venceu" : "ainda não entrou") + "</span>" : p.ativo ? "" : ' <span class="selo">sem acesso</span>') + "<small>" + esc(p.usuario) + " · " + (p.eh_dono ? "Dono, vê tudo" : rot(p.perms)) + (p.duas ? " · duas etapas ligada" : "") + "</small></span><b>" + (p.convite ? "Ver link" : "Editar") + "</b></button>").join("") + '<button class="btn sec" id="nPes">Convidar alguém</button>';
    $$("[data-pes]").forEach(b => b.onclick = () => { const p = l[+b.dataset.pes]; p.convite ? abreConvite(p) : p.dono ? editaDono(p) : editaPessoa(p) }); $("#nPes").onclick = () => editaPessoa();
  }
  function editaDono(p) {
    const eu = p.usuario === E.eu.usuario;
    abrir("<h2>" + esc(p.nome) + '</h2><p class="sub">Usuário: ' + esc(p.usuario) + ' · dono, vê tudo</p><label for="pn">Nome</label><input id="pn" maxlength="30" autocomplete="off" value="' + esc(p.nome) + '"><button class="btn" data-ok>Salvar</button>' + (eu ? '<p class="aviso">Para trocar a sua senha, use Minha conta, no fim dos Ajustes.</p>' : '<button class="btn sec" data-senha>Esqueceu a senha? Gerar link novo</button>') + '<button class="btn sec" data-fecha>Voltar</button>');
    $("#folha [data-ok]").onclick = e => { const nome = $("#pn").value.trim(); if (!nome) return toast("Escreva o nome."); comBotao(e.currentTarget, async () => { await faz("equipe_nome", { id: p.id, nome }); fechar(); pintaEquipe(); toast("Nome atualizado") }) };
    if (!eu) $("#folha [data-senha]").onclick = () => confirma("Gerar link de senha nova para " + p.nome + "?", "Quem abrir o link escolhe uma senha nova e entra como dono. Mande só para " + esc(p.nome) + ". A senha atual vale até o link ser usado.", "Gerar link", async () => { const r = await faz("equipe_senha", { id: p.id }); mostraConvite(r.convite, p.nome) }, "Voltar");
  }
  function editaPessoa(p) {
    const ps = new Set(p ? p.perms : ["pedidos"]); let ativo = p ? p.ativo : true;
    abrir("<h2>" + (p ? esc(p.nome) : "Convidar alguém") + "</h2>" + (p ? '<p class="sub">Usuário: ' + esc(p.usuario) + '</p><label for="pn">Nome</label><input id="pn" maxlength="30" autocomplete="off" value="' + esc(p.nome) + '">' : '<label for="pn">Nome</label><input id="pn" maxlength="30" autocomplete="off"><label for="pu">Usuário para entrar</label><input id="pu" maxlength="20" autocapitalize="none" autocorrect="off" autocomplete="off" placeholder="Ex.: maria">') + "<label>O que pode ver e mexer</label>" + Object.entries(PERMS).map(([k, t]) => '<button class="comp' + (ps.has(k) ? " on" : "") + '" aria-pressed="' + ps.has(k) + '" data-pp="' + k + '"><i></i><span>' + t + "</span></button>").join("") + (p ? '<div class="toggle"><span>Pode entrar no painel</span>' + chave(ativo, "data-at", "Pode entrar") + "</div>" : "") + '<button class="btn" data-ok>' + (p ? "Salvar" : "Criar convite") + "</button>" + (p ? '<button class="btn sec" data-senha>Esqueceu a senha? Gerar link novo</button>' : "") + '<button class="btn sec" data-fecha>Voltar</button>' + (p ? '<p class="centro"><button class="tira" data-tira>Remover da equipe</button></p>' : ""));
    if (p) $("#folha [data-tira]").onclick = () => confirma("Tem certeza que deseja remover?", "<b>" + esc(p.nome) + "</b> perde o acesso ao painel na hora. O que já fez continua no histórico.", "Sim, remover", async () => { await faz("equipe_apagar", { id: p.id }); fechar(); pintaEquipe(); toast(p.nome + " saiu da equipe") });
    $$("[data-pp]").forEach(b => b.onclick = () => { const k = b.dataset.pp; ps.has(k) ? ps.delete(k) : ps.add(k); b.classList.toggle("on", ps.has(k)); b.setAttribute("aria-pressed", ps.has(k)) }); if (p) $("#folha [data-at]").onclick = e => { ativo = !ativo; e.currentTarget.classList.toggle("on", ativo); e.currentTarget.setAttribute("aria-checked", ativo) };
    $("#folha [data-ok]").onclick = e => { if (!ps.size) return toast("Marque pelo menos uma opção."); comBotao(e.currentTarget, async () => { const r = await faz("equipe", p ? { id: p.id, nome: $("#pn").value, perms: [...ps], ativo } : { nome: $("#pn").value, usuario: $("#pu").value, perms: [...ps] }); pintaEquipe(); if (r.convite) mostraConvite(r.convite, $("#pn").value, { nome: $("#pn").value.trim(), usuario: $("#pu").value.trim().toLowerCase() }); else { fechar(); toast("Acesso atualizado") } }) };
    if (p) $("#folha [data-senha]").onclick = e => comBotao(e.currentTarget, async () => { const r = await faz("equipe_senha", { id: p.id }); mostraConvite(r.convite, p.nome) });
  }
  /* convite que ja existe: abre o link de novo. So apaga pelo botao, e com confirmacao */
  function abreConvite(p) {
    if (p.link) return mostraConvite(p.link, p.nome, p);
    abrir("<h2>Convite de " + esc(p.nome) + '</h2><p class="sub">' + (p.venceu ? "O link venceu." : "Este convite é de antes de o painel guardar o link.") + " Gere um novo para enviar." + (p.venceu ? "" : " Se você já mandou o antigo, ele para de funcionar.") + '</p><button class="btn" data-novo>Gerar link novo</button><button class="btn sec" data-fecha>Voltar</button>' + botaoApaga); ligaApaga(p); ligaNovo(p);
  }
  const botaoApaga = '<p class="centro"><button class="tira" data-tira>Apagar convite</button></p>';
  const ligaNovo = p => $("#folha [data-novo]").onclick = e => comBotao(e.currentTarget, async () => { const r = await faz("convite_link", { usuario: p.usuario }); pintaEquipe(); mostraConvite(r.convite, p.nome, p) });
  const ligaApaga = p => $("#folha [data-tira]").onclick = () => confirma("Tem certeza que deseja apagar?", "O convite de <b>" + esc(p.nome) + "</b> some e o link para de funcionar.", "Sim, apagar", async () => { await faz("convite_apagar", { usuario: p.usuario }); fechar(); pintaEquipe(); toast("Convite apagado") });
  function mostraConvite(t, nome, p) {
    const link = location.origin + location.pathname + "#convite=" + t, txt = "Oi, " + nome.trim() + "! Este é o seu acesso ao painel do Luau. Abra e crie sua senha: " + link, ate = p && p.expira ? "até " + new Date(p.expira).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "por 7 dias";
    abrir('<h2>Link pronto</h2><p class="sub">Mande só para ' + esc(nome) + ". Vale " + ate + " e funciona uma vez." + (p ? " Se fechar sem enviar, ele fica guardado na Equipe." : "") + '</p><div class="copia">' + esc(link) + '</div><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(txt) + '">Enviar pelo WhatsApp</a><button class="btn sec" data-cp>Copiar link</button><button class="btn sec" data-fecha>Fechar</button>' + (p ? botaoApaga : ""));
    $("#folha [data-cp]").onclick = e => navigator.clipboard.writeText(link).then(() => e.target.textContent = "Copiado ✓", () => toast("Segure o link para copiar")); if (p) ligaApaga(p);
  }

  /* ---------- minha conta: senha e duas etapas ---------- */
  $("#mSenha").onclick = () => {
    abrir("<h2>Trocar senha</h2><form id='fs'><input type='text' autocomplete='username' value='" + esc(E.eu.usuario) + "' hidden>" + olho("s0", "Senha atual", "current-password") + olho("s1", "Senha nova (8 ou mais)", "new-password") + olho("s2", "Repita a senha nova", "new-password") + '<p class="erro" id="eerro2" role="alert"></p><button class="btn">Trocar senha</button><button type="button" class="btn sec" data-fecha>Voltar</button></form>'); const er = t => $("#eerro2").textContent = t;
    $("#fs").onsubmit = e => { e.preventDefault(); const s = $("#s1").value; if (s.length < 8) return er("Use 8 letras ou números ou mais."); if (s !== $("#s2").value) return er("As duas senhas novas estão diferentes."); er("");
      comBotao($("#fs .btn"), async () => { try { await auth("/token?grant_type=password", { email: emailDe(E.eu.usuario), password: $("#s0").value }) } catch (x) { return er(x.message === "REDE" ? ERROS.REDE : "A senha atual não confere.") } try { await auth("/user", { password: s }, "PUT", await token()) } catch (x) { return er(x.codigo === "same_password" ? "A senha nova é igual à atual." : x.message === "REDE" ? ERROS.REDE : ERROS.SENHA) } fechar(); toast("Senha trocada") }) };
  };
  $("#mDuas").onclick = e => comBotao(e.currentTarget, async () => {
    const t = await token(), u = await auth("/user", null, "GET", t), fs = u.factors || [], ok = fs.find(f => f.status === "verified");
    if (ok) { abrir('<h2>Duas etapas ligada</h2><p class="sub">Para entrar, além da senha, você digita o código do Google Authenticator.</p><button class="btn" data-fecha>Manter ligada</button><button class="btn sec" style="color:#ffb4ae" data-des>Desligar</button>'); $("#folha [data-des]").onclick = e2 => comBotao(e2.currentTarget, async () => { await auth("/factors/" + ok.id, null, "DELETE", await token()); await auth("/token?grant_type=refresh_token", { refresh_token: sessao.r }).then(guarda); fechar(); toast("Duas etapas desligada") }); return }
    for (const f of fs) await auth("/factors/" + f.id, null, "DELETE", t);
    const f = await auth("/factors", { friendly_name: "Luau " + Date.now(), factor_type: "totp", issuer: "Luau Vintage" }, "POST", t);
    abrir('<h2>Ligar duas etapas</h2><ol class="guia"><li><span>Instale o <b>Google Authenticator</b> no celular</span></li><li><span>Escaneie este código, ou copie a chave se estiver no mesmo celular</span></li><li><span>Digite aqui o número que aparecer</span></li></ol><div class="pixqr">' + svgQR(f.totp.uri) + '</div><div class="copia centro">' + esc(f.totp.secret) + '</div><button class="btn sec" data-cp>Copiar chave</button><label for="dc">Código de 6 números</label><input id="dc" class="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6"><button class="btn" data-ok>Ligar</button><button class="btn sec" data-fecha>Agora não</button><p class="aviso">Se perder o celular, a Rendelab consegue liberar seu acesso.</p>');
    $("#folha [data-cp]").onclick = x => navigator.clipboard.writeText(f.totp.secret).then(() => x.target.textContent = "Copiada ✓", () => toast("Segure a chave para copiar"));
    $("#folha [data-ok]").onclick = x => comBotao(x.currentTarget, async () => { try { guarda(await verifica(f.id, $("#dc").value)) } catch (y) { $("#dc").value = ""; return toast(y.message === "REDE" ? ERROS.REDE : "Código errado ou vencido. Tente o próximo.") } fechar(); toast("Duas etapas ligada") });
  });
  $("#mInstala").onclick = () => instalar("Painel do Luau"); $("#mAviso").onclick = async e => { if (!("Notification" in window)) return instalar("Painel do Luau"); await trocaAviso(); botoes() }; $("#mSai").onclick = sair;
  const botoes = window.mudouInstala = () => { $("#mInstala").hidden = instalado(); const on = avisoLigado(); $("#mAviso").classList.toggle("on", on); $("#mAviso").setAttribute("aria-checked", on); $("#mAvisoT").textContent = !("Notification" in window) ? "Neste aparelho, instale o painel na tela inicial para poder ligar" : on ? "Pedido novo aparece mesmo com outra tela aberta" : Notification.permission === "denied" ? "Bloqueado no navegador. Toque para ver como liberar" : "Desligado" }; botoes();

  /* ---------- QR codes ---------- */
  const linkMesa = m => new URL("../cardapio/", location.href).href + "?mesa=" + encodeURIComponent(m);
  function pintaQR() {
    if (!$("#dQR").open || !E.cfg) return; const cx = m => '<div class="qr">' + (m === "avulso" ? "Geral, sem mesa" : nomeMesa(m)) + '<a href="' + esc(linkMesa(m)) + '" target="_blank" rel="noopener" aria-label="Abrir o cardápio">' + svgQR(linkMesa(m)) + '</a><button class="baixa" data-bx="' + esc(m) + '">Baixar para imprimir</button>' + (m === "avulso" ? "" : '<button class="tira" data-tiram="' + esc(m) + '">Remover</button>') + "</div>";
    $("#qrs").innerHTML = cx("avulso") + E.cfg.mesas.map(cx).join(""); $$("[data-bx]").forEach(b => b.onclick = () => baixaQR(b.dataset.bx));
    $$("[data-tiram]").forEach(b => b.onclick = () => { const antes = E.cfg.mesas; toque(b, "mesas", { v: antes.filter(x => x !== b.dataset.tiram) }, textoMesa(b.dataset.tiram) + " removida", ["mesas", { v: antes }]) });
  }
  $("#qCria").onsubmit = e => { e.preventDefault(); let m = $("#qNome").value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24); if (!m) return $("#qNome").focus(); const n = m.match(/^(?:mesa\s*)?0*(\d+)$/i); if (n) m = n[1];
    if (E.cfg.mesas.concat("avulso").some(x => textoMesa(x).toLowerCase() === textoMesa(m).toLowerCase() || x.toLowerCase() === m.toLowerCase())) return toast(textoMesa(m) + " já tem QR code."); comBotao($("#qCria .btn"), async () => { await faz("mesas", { v: E.cfg.mesas.concat(m) }); $("#qNome").value = ""; toast("QR code criado: " + textoMesa(m)) }) };
  async function baixaQR(m) {
    try { await document.fonts.load('80px "Pirata One"'); await document.fonts.load('700 40px "DM Sans"') } catch (e) {}
    const c = document.createElement("canvas"); c.width = 1000; c.height = 1400; const x = c.getContext("2d");
    const caixa = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath() };
    x.fillStyle = "#120d0a"; x.fillRect(0, 0, 1000, 1400); x.fillStyle = "#f1e3c4"; caixa(50, 50, 900, 1300, 40); x.fill();
    x.strokeStyle = "#2b1d12"; x.lineWidth = 4; caixa(80, 80, 840, 1240, 28); x.stroke();
    try { const im = new Image(); im.src = "../comum/agua-viva.png"; await im.decode(); x.drawImage(im, 420, 105, 160, 160) } catch (e) {}
    x.textAlign = "center"; x.fillStyle = "#2b1d12"; x.font = '104px "Pirata One"'; x.fillText("Luau Vintage", 500, 365);
    const nome = m === "avulso" ? "Peça aqui" : textoMesa(m), lugar = m === "avulso" ? "Retire no balcão" : ""; let f = 58; do { x.font = "700 " + f + 'px "DM Sans"'; f -= 2 } while (x.measureText(nome).width > 700);
    const w = Math.max(380, x.measureText(nome).width + 90); x.fillStyle = "#c2471a"; caixa(500 - w / 2, 410, w, 96, 48); x.fill(); x.fillStyle = "#fff"; x.textBaseline = "middle"; x.fillText(nome, 500, 460); x.textBaseline = "alphabetic";
    x.fillStyle = "#2b1d12"; if (lugar) { x.font = '500 32px "DM Sans"'; x.fillText(lugar, 500, 552) }
    const q = qrcode(0, "M"); q.addData(linkMesa(m)); q.make(); const t = q.getModuleCount(), u = Math.floor(500 / t), o = 500 - t * u / 2;
    x.fillStyle = "#fff"; caixa(215, 580, 570, 570, 24); x.fill(); x.fillStyle = "#1c120a";
    for (let r = 0; r < t; r++) for (let k = 0; k < t; k++) if (q.isDark(r, k)) x.fillRect(o + k * u, 865 - t * u / 2 + r * u, u, u);
    x.fillStyle = "#2b1d12"; x.font = '700 46px "DM Sans"'; x.fillText("Escaneie e peça", 500, 1220); x.font = '400 30px "DM Sans"'; x.fillStyle = "#6b5236"; x.fillText("@" + LUGAR.instagram, 500, 1275);
    c.toBlob(b => baixa(b, "luau-qr-" + (m === "avulso" ? "geral" : textoMesa(m)).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase() + ".png"), "image/png");
  }

  /* ---------- navegacao ---------- */
  const ABRE = { avulso: "pedidos", fila: "pedidos", vendas: "vendas" };
  window.ir = t => { mostra(t); historico() };
  window.mostra = t => { if (ABRE[t] && !pode(ABRE[t])) t = inicio; tela = t; $$(".tela").forEach(x => x.classList.toggle("on", x.id === "t-" + t)); pintaNav(); scrollTo(0, 0); if (t === "vendas") carregaVendas(); if (t === "avulso") pintaAvulso(); if (t === "ajustes") { pintaClientes(); pintaEquipe() } };
  function pintaNav() {
    const n = E.pedidos.filter(p => p.st === 0).length + E.chamados.length, b = $("#nPai .badge"); b.textContent = n; b.hidden = !n;
    $$("nav [data-ir]").forEach(x => { x.classList.toggle("on", x.dataset.ir === tela); x.hidden = !!(ABRE[x.dataset.ir] && !pode(ABRE[x.dataset.ir])) || x.dataset.ir === "cardapio" && !pode("cardapio") && !pode("pedidos") }); document.title = (n ? "(" + n + ") " : "") + "Painel do Luau"; moveBarra();
  }
  $("#dQR").ontoggle = pintaQR; $("#dCli").ontoggle = $("#dAva").ontoggle = e => { if (e.target.open) pintaClientes() }; $("#dEq").ontoggle = pintaEquipe;
  function pinta(tudo) { $("#teste").hidden = !E.teste; pintaFila(); pintaBaixo(); if (tudo) { pintaProdutos(); pintaQR(); if (tela === "avulso" && document.activeElement !== $("#avn")) pintaAvulso() } pintaAjustes(); pintaNav(); if (tela === "vendas") carregaVendas() }

  AT.liga = AT.soVoltando = true; AT.livre = () => !E.pedidos.some(p => p.st < 3) && !E.chamados.length && !Object.values(av).some(Boolean) && (!!E.eu || !$$("#entrada input").some(i => i.value)); $("#novaver button").onclick = atualiza;
  history.replaceState({ luau: 0 }, ""); ligaIr(document.querySelector("nav")); $("#semrede button").onclick = gira;
  const cv = location.hash.match(/^#convite=(\w+)$/); cv ? entraConvite(cv[1]) : sessao ? (caixa('<p class="sub centro">Abrindo...</p>'), abre()) : entrada();
})();
