/* Luau Vintage · base usada pelo cardapio, pelo painel e pelo link da bio */
const URL_SB = "https://rlaysksxoxwyrwsbihrw.supabase.co", KEY_SB = "sb_publishable_83n2_h9Vnfbia0Zk3bx7dw_WPJpMB2t";   // chave publica: pode ficar no navegador
const LUGAR = { instagram: "luauvintageespetaria", whats: "5581998255906", ponto: [-7.944234, -34.824468], nome: "Orla do Janga, Paulista, PE", endereco: "Faixa de areia da Orla do Janga, Paulista, PE", recado: "Pode trazer seu vinho" };
(function () {
  const c = LUGAR.ponto.join(","), e = encodeURIComponent;
  LUGAR.rota = { waze: "https://waze.com/ul?ll=" + c + "&navigate=yes", maps: "https://www.google.com/maps/dir/?api=1&destination=" + c,
    uber: "https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff%5Blatitude%5D=" + LUGAR.ponto[0] + "&dropoff%5Blongitude%5D=" + LUGAR.ponto[1] + "&dropoff%5Bnickname%5D=" + e("Luau Vintage") + "&dropoff%5Bformatted_address%5D=" + e(LUGAR.nome) };
})();
const IMG = "../comum/img/", ICONES = { Espetinhos: "cat-espeto.svg", Caldinhos: "cat-caldinho.svg", Bebidas: "cat-bebida.svg" };
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const fmt = n => "R$ " + Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(",00", "");
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const ST = ["Recebido", "Em produção", "", "Entregue", "Cancelado"], METODOS = { pix: "Pix", cartao: "Cartão pelo celular", dinheiro: "Dinheiro", maquininha: "Cartão na maquininha" }, GRUPOS = { comida: "Comidas", bebida: "Bebidas", tudo: "Pedido" };
const foto = i => /^https:/.test(i.foto || "") ? i.foto : IMG + (i.foto || ICONES[i.cat] || "cat-espeto.svg");
const hora = t => new Date(t).toTimeString().slice(0, 5);
const textoMesa = m => m === "avulso" ? "Balcão" : /^\d+$/.test(m) ? "Mesa " + m.padStart(2, "0") : m, nomeMesa = m => esc(textoMesa(m));
const estrelas = n => "★★★★★☆☆☆☆☆".slice(5 - n, 10 - n);
const soNum = t => String(t).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11);
const telBonito = t => { t = soNum(t); return t.length < 3 ? t : "(" + t.slice(0, 2) + ") " + (t.length > 10 ? t.slice(2, 7) + "-" + t.slice(7) : t.length > 6 ? t.slice(2, 6) + "-" + t.slice(6) : t.slice(2)) };
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
function textoHorario(h) {   // [5,6,0] vira "sexta, sábado e domingo"
  const d = h.dias.slice().sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(x => DIAS[x]), l = d.length === 7 ? "todos os dias" : d.length > 1 ? d.slice(0, -1).join(", ") + " e " + d[d.length - 1] : d[0] || "sem dia definido";
  return l[0].toUpperCase() + l.slice(1) + ", das " + h.abre + "h às " + h.fecha + "h";
}
const ERROS = { FECHADO: "O Luau está fechado agora.", PRECO: "Um preço mudou. Confira a sacola e envie de novo.", SUMIU: "Algo da sacola saiu do cardápio. Confira e envie de novo.", MESA: "Essa mesa não existe mais. Escolha outra.", METODO: "Essa forma de pagamento não está disponível agora.", MUITOS: "Muitos pedidos seguidos. Chame a equipe do Luau.", TARDE: "O pedido já entrou em produção.", MUDOU: "Isso mudou em outro aparelho. Já atualizei a tela.", SEM_PERMISSAO: "Seu acesso não inclui isso.", SEM_ACESSO: "Seu acesso foi desativado.", PLANO: "Esse recurso não está no seu plano.", UM_METODO: "Deixe pelo menos uma forma de pagamento ligada.", EM_USO: "Essa conta está recebendo agora. Troque antes de remover.", FALTA_PIX: "Falta a chave Pix de uma das contas. Cadastre ou desligue o Pix.", USUARIO: "Use de 3 a 20 letras minúsculas ou números, sem espaço.", USUARIO_EXISTE: "Esse usuário já existe.", MP_TOKEN: "O Mercado Pago não aceitou esse código. Copie o Access Token de novo.", MP: "O Mercado Pago não respondeu. Tente de novo.", CONVITE: "Esse link já foi usado ou venceu.", SENHA: "Escolha outra senha, com 8 letras ou números ou mais.", FOTO: "Não consegui enviar a foto. Tente outra.", REDE: "Sem internet. Tente de novo.", DADOS: "Confira os dados preenchidos." };
const soRestam = (n, nome) => n > 0 ? (n === 1 ? "Só resta 1 " : "Só restam " + n + " ") + nome + "." : nome + " acabou.";
const msgErro = e => { const c = String(e && e.message || e); return c.startsWith("ESGOTOU:") ? c.slice(8) + " acabou de esgotar." : c.startsWith("RESTAM:") ? soRestam(+c.split(":")[1], c.split(":").slice(2).join(":")) : ERROS[c] || "Não deu certo. Tente de novo." };
async function pede(cam, op) {
  let r; try { r = await fetch(URL_SB + cam, op) } catch (e) { throw new Error("REDE") }
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null } catch (e) {}
  if (!r.ok) { const e = new Error(j && (j.erro || j.message || j.msg) || "FALHA"); e.status = r.status; e.codigo = j && (j.error_code || j.code); throw e } return j;
}
let token = async () => null;   // o painel troca isto pela sessao de quem entrou
async function cab() { const t = await token(); return Object.assign({ apikey: KEY_SB, "content-type": "application/json" }, t ? { authorization: "Bearer " + t } : {}) }
const rpc = async (f, a) => pede("/rest/v1/rpc/" + f, { method: "POST", headers: await cab(), body: JSON.stringify(a || {}) });
const servidor = async d => pede("/functions/v1/luau", { method: "POST", headers: await cab(), body: JSON.stringify(d) });
/* diminui a foto no proprio celular antes de enviar */
async function enviaFoto(arq, lado, extra) {
  const u = URL.createObjectURL(arq), im = new Image(); im.src = u; try { await im.decode() } catch (e) { throw new Error("FOTO") }
  const k = Math.min(1, lado / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); return (await servidor(Object.assign({ acao: "foto", jpg: c.toDataURL("image/jpeg", .84).split(",")[1] }, extra))).url;
}

/* ---------- folha, aviso e botao de voltar ---------- */
let tela = "", inicio = "", buscando = false, aoFechar = null;
function abrir(html) { if (aoFechar) { aoFechar(); aoFechar = null } $("#toast").classList.remove("on"); $("#folha").innerHTML = html; $("#modal").classList.add("on"); $("#folha").scrollTop = 0; historico(); $$("#folha [data-fecha]").forEach(b => b.onclick = fechar) }
function fechar() { $("#modal").classList.remove("on"); if (aoFechar) { aoFechar(); aoFechar = null } historico() }
const aberta = () => $("#modal").classList.contains("on");
const nivel = () => (tela !== inicio ? 1 : 0) + (buscando ? 1 : 0) + (aberta() ? 1 : 0);
const passo = () => (history.state && history.state.luau) || 0;
let esperando = false, th;
function historico() { clearTimeout(th); th = setTimeout(acerta, 0) }
function acerta() {
  if (esperando) return;
  let p = passo(); const n = nivel();
  if (n > p) while (p < n) history.pushState({ luau: ++p }, "");
  else if (n < p) { esperando = true; history.go(n - p) }
}
addEventListener("popstate", () => {
  if (esperando) { esperando = false; return acerta() }
  while (nivel() > passo()) { if (aberta()) { $("#modal").classList.remove("on"); if (aoFechar) { aoFechar(); aoFechar = null } } else if (buscando) { buscando = false; $("#busca").classList.remove("on") } else mostra(inicio) }
  if (nivel() < passo()) historico();
});
addEventListener("keydown", e => { if (e.key === "Escape") aberta() ? fechar() : typeof fechaBusca === "function" && fechaBusca() });
let tt;
function toast(txt, desfazer) {
  const t = $("#toast"); t.innerHTML = "<span>" + esc(txt) + "</span>" + (desfazer ? "<button>Desfazer</button>" : "");
  if (desfazer) t.querySelector("button").onclick = () => { t.classList.remove("on"); desfazer() };
  t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), desfazer ? 6000 : 3200);
}
function ligaIr(el) { el.querySelectorAll("[data-ir]").forEach(b => b.onclick = () => ir(b.dataset.ir)) }
/* trava o botao enquanto o servidor responde, para nao mandar duas vezes */
async function comBotao(b, f) { if (b.disabled) return; const h = b.innerHTML; b.disabled = true; b.classList.add("indo"); try { return await f() } catch (e) { toast(msgErro(e)); if (typeof depoisDoErro === "function") depoisDoErro(e) } finally { b.disabled = false; b.classList.remove("indo"); if (!b.innerHTML) b.innerHTML = h } }
function svgQR(t) { const q = qrcode(0, "M"); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) }
let swReg = null, convite = null;
/* o navegador de dentro do Instagram, do Facebook e do TikTok nao instala nada: precisa abrir no navegador do celular */
const UA = navigator.userAgent, IOS = /iphone|ipad|ipod/i.test(UA), CELULAR = IOS || /android/i.test(UA), DENTRO = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok/i.test(UA);
const instalado = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
if ("serviceWorker" in navigator && document.querySelector("link[rel=manifest]")) navigator.serviceWorker.register("sw.js").then(x => swReg = x).catch(() => {});
addEventListener("beforeinstallprompt", e => { e.preventDefault(); convite = e; if (typeof mudouInstala === "function") mudouInstala() });
addEventListener("appinstalled", () => { convite = null; try { localStorage.setItem("luau:inst" + location.pathname, "1") } catch (e) {} toast("Pronto! O ícone já está na tela inicial."); if (typeof mudouInstala === "function") mudouInstala() });
const jaInstalou = () => { try { return !convite && !!localStorage.getItem("luau:inst" + location.pathname) } catch (e) { return false } };
async function instalar(nome) {
  if (DENTRO) {
    let m = null; try { m = JSON.parse(localStorage.getItem("luau:mesa")) } catch (e) {}
    const cam = location.host + location.pathname + (m && m.qr && Date.now() - m.em < 432e5 ? "?mesa=" + encodeURIComponent(m.m) : "");
    return abrir('<div class="centro"><img class="icoapp" src="' + ICOAPP + '" alt=""><h2>Abra no navegador do celular</h2><p class="sub">Você está dentro de outro aplicativo, e por aqui não dá para instalar.</p></div>' + (IOS ? "<ol class='guia'><li><span>Toque nos <b>três pontinhos</b> no canto da tela</span></li><li><span>Escolha <b>Abrir no navegador externo</b></span></li><li><span>Lá, toque de novo em <b>Instalar o app</b></span></li></ol>" : '<a class="btn" href="intent://' + esc(cam) + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent("https://" + cam) + ';end">Abrir no Chrome</a>') + '<button class="btn sec" data-fecha>Voltar</button>');
  }
  if (convite) { convite.prompt(); await convite.userChoice.catch(() => {}); convite = null; return }
  const ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua), cel = ios || /android/i.test(ua), fox = /firefox|fxios/i.test(ua);
  const passos = ios ? ["Toque em <b>Compartilhar</b> (o quadrado com a seta para cima)", "Escolha <b>Adicionar à Tela de Início</b>", "Abra pelo ícone novo"]
    : cel ? ["Toque nos <b>três pontinhos</b> no canto do navegador", "Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>", "Confirme"]
    : fox ? ["O Firefox do computador não instala sites", "Abra este endereço no <b>Chrome</b>, no <b>Edge</b> ou no celular"]
    : ["Clique no ícone de <b>instalar</b> na barra de endereço, do lado direito", "Confirme em <b>Instalar</b>"];
  abrir('<div class="centro"><img class="icoapp" src="' + ICOAPP + '" alt=""><h2>' + nome + " na tela inicial</h2></div><ol class='guia'>" + passos.map(p => "<li><span>" + p + "</span></li>").join("") + '</ol><button class="btn" data-fecha>Entendi</button>');
}
const ICOAPP = document.querySelector("link[rel=manifest]") && /\/painel\//.test(location.pathname) ? "../comum/icone-painel-192.png" : "../comum/icone-app-192.png";   // painel e cardapio com icones diferentes
const podeAvisar = () => "Notification" in window && Notification.permission === "default";
const avisoLigado = () => { let n = null; try { n = localStorage.getItem("luau:aviso") } catch (e) {} return "Notification" in window && Notification.permission === "granted" && n !== "nao" };
/* liga e desliga os avisos deste aparelho. A permissao do navegador continua dada, o app so para de avisar */
async function trocaAviso() {
  const poe = v => { try { v ? localStorage.setItem("luau:aviso", v) : localStorage.removeItem("luau:aviso") } catch (e) {} };
  if (avisoLigado()) { poe("nao"); return toast("Avisos desligados neste aparelho") }
  if (Notification.permission === "granted") { poe(""); return toast("Avisos ligados neste aparelho") }
  if (Notification.permission === "denied") return abrir('<h2>Avisos bloqueados</h2><p class="sub">Este navegador está bloqueando os avisos. Para liberar, toque no cadeado ao lado do endereço (ou nas informações do app), abra <b>Notificações</b> e escolha <b>Permitir</b>. Depois volte aqui.</p><button class="btn" data-fecha>Entendi</button>');
  poe(""); await pedeAviso();
}
async function pedeAviso() { const ok = await Notification.requestPermission().catch(() => "denied"); toast(ok === "granted" ? "Aviso ativado" : "O navegador não liberou os avisos."); return ok === "granted" }
function notifica(t, corpo) {
  if (!avisoLigado()) return;
  const o = { body: corpo, icon: ICOAPP, tag: "luau", renotify: true, vibrate: [200, 100, 200] };
  if (swReg && swReg.active) swReg.showNotification(t, o).catch(() => {}); else try { new Notification(t, o) } catch (e) {}
}
addEventListener("DOMContentLoaded", () => { if ($("#modal")) $("#modal").onclick = e => { if (e.target.id === "modal") fechar() } });

/* ---------- barra liquida: o recorte desliza e a bolinha mergulha e volta na aba tocada ---------- */
let bx = null, balvo = null, bid = 0, bl = 0;
const onda = x => "M-90 22H" + (x - 58) + "C" + (x - 34) + " 22 " + (x - 36) + " 60 " + x + " 60S" + (x + 34) + " 22 " + (x + 58) + " 22H" + (bl + 90) + "V140H-90Z";
function desenha(x, y, px) { $("#onda").setAttribute("d", onda(x)); $("#bola").style.transform = "translate(" + (px - 26) + "px," + y + "px)" }
function moveBarra(ja) {
  const n = $("#barra"), b = $("nav [data-ir].on"); if (!b || !n.offsetWidth) return;
  const novoL = n.offsetWidth, rc = b.getBoundingClientRect(), x = rc.left + rc.width / 2, icone = () => { $("#bola").innerHTML = b.querySelector("svg").outerHTML; $("#bola svg").classList.add("risca") };
  if (balvo === x && bl === novoL && !ja) return;
  bl = novoL; $("#ondaSvg").setAttribute("viewBox", "0 0 " + bl + " 100"); balvo = x; const id = ++bid;
  if (bx === null || ja || matchMedia("(prefers-reduced-motion: reduce)").matches) { bx = x; icone(); return desenha(x, 0, x) }
  const de = bx, t0 = performance.now(), T = 560; let trocou = false;
  const sua = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, salta = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
  (function q(agora) {
    if (id !== bid) return; const t = Math.min(1, Math.max(0, (agora - t0) / T)); bx = de + (x - de) * sua(Math.min(1, t / .8));
    if (t >= .45 && !trocou) { trocou = true; icone() }
    const y = t < .38 ? 76 * Math.pow(t / .38, 2) : t < .45 ? 76 : 76 * (1 - salta((t - .45) / .55));
    desenha(bx, y, t < .42 ? de : bx); if (t < 1) requestAnimationFrame(q); else bx = x;
  })(t0);
}
addEventListener("resize", () => moveBarra(true));

/* ---------- versao nova: a pagina descobre sozinha e recarrega sem atrapalhar ----------
   Compara os numeros ?v= da pagina aberta com os da pagina no ar. Ao publicar, basta subir o ?v= como sempre.
   livre() diz se da para recarregar agora; soVoltando = so ao abrir ou voltar para o app (painel, para nao perder o som no meio da noite) */
const versoes = h => { const o = {}; for (const m of h.matchAll(/([\w-]+\.(?:js|css))\?v=(\d+)/g)) o[m[1]] = +m[2]; return o };
const AT = { nova: "", em: 0, toque: 0, volta: Date.now(), livre: () => true, soVoltando: false, liga: false };
["pointerdown", "keydown", "touchmove", "wheel"].forEach(e => addEventListener(e, () => AT.toque = Date.now(), { passive: true }));
async function checaVersao(ja) {
  if (!AT.liga || AT.nova || !ja && Date.now() - AT.em < 60000) return tentaAtualizar(); AT.em = Date.now();
  try {
    const r = await fetch(location.pathname, { cache: "no-store" }); if (!r.ok) return;
    const la = versoes(await r.text()), aqui = versoes($$("script[src],link[href]").map(e => e.getAttribute("src") || e.getAttribute("href")).join(" ")); if (!Object.keys(la).some(k => la[k] > (aqui[k] || 0))) return;
    const sinal = JSON.stringify(la), u = JSON.parse(sessionStorage.getItem("luau:atualizou") || "null"); if (u && u.s === sinal && Date.now() - u.em < 6e5) return;   // ja tentou agora ha pouco: nao fica recarregando
    AT.nova = sinal; tentaAtualizar();
  } catch (e) {}
}
function atualiza() { try { sessionStorage.setItem("luau:atualizou", JSON.stringify({ s: AT.nova, em: Date.now() })); sessionStorage.setItem("luau:volta", tela) } catch (e) { return } location.reload() }
function tentaAtualizar() {
  if (!AT.nova) return; const a = document.activeElement, digita = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName), voltou = Date.now() - AT.volta < 20000 && AT.toque < AT.volta, parado = !AT.soVoltando && Date.now() - AT.toque > 15000;
  if (!document.hidden && !aberta() && !buscando && !digita && !$(".indo") && AT.livre() && (voltou || parado)) return atualiza();
  if ($("#novaver")) $("#novaver").hidden = false;
}
const telaDeVolta = () => { try { const t = sessionStorage.getItem("luau:volta"); sessionStorage.removeItem("luau:volta"); return t } catch (e) { return null } };
setInterval(() => { if (!document.hidden) AT.nova ? tentaAtualizar() : Date.now() - AT.em > 3e5 && checaVersao() }, 5000); setTimeout(checaVersao, 4000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { AT.volta = Date.now(); checaVersao() } });
