"use strict";

const $ = (s) => document.querySelector(s);
const VERSAO_TELA = "0.4.17";

// Erro nunca aparece cru: rota que o servidor antigo não conhece (tela nova,
// motor antigo) vira orientação clara + aviso de atualização.
function erroAmigavel(status, j, padrao) {
  const bruto = String(j?.erro || "");
  if (j?.codigo === "rota-nao-encontrada" || /rota n[aã]o encontrada/i.test(bruto)) {
    mostrarAvisoAtualizacao();
    return "Isso é da atualização nova e o Moaric ainda está rodando a versão anterior. " +
      "Clique em \u201cReiniciar agora\u201d no aviso no topo para aplicar — seus dados ficam salvos.";
  }
  return bruto || padrao || ("Algo não deu certo agora (código " + status + "). Tente de novo.");
}
const RESPONSAVEIS = ["Luna", "Agente", "Aguardando Marcio"];
let estado = { modoLive: false, conversa: [], memoria: [], tarefas: [], aprovacoes: [], imagens: [], referencia: null, programacao: null, pesquisas: [] };
let gerando = null; // AbortController da geração atual

function escapar(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

async function api(caminho, opcoes = {}) {
  const r = await fetch(caminho, {
    headers: { "Content-Type": "application/json" },
    ...opcoes,
    body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(erroAmigavel(r.status, j));
  return j;
}

// ---------- rolagem (v0.4.17) ----------
// Enter/enviar e resposta nova: a conversa rola sozinha até o fim, com a
// última mensagem totalmente visível ACIMA da barra de digitação, igual à
// Luna. Só não puxa se ele rolou para cima para reler o histórico; aí fica
// o botão "Voltar ao fim". Vale para Conversa e Programação.
const relendoHistorico = new Map();
function pertoDoFim(caixa) {
  return caixa.scrollHeight - caixa.scrollTop - caixa.clientHeight < 140;
}
function rolarAoFim(caixa, forcar = false) {
  if (!caixa) return;
  if (forcar) relendoHistorico.set(caixa.id, false);
  if (forcar || !relendoHistorico.get(caixa.id)) {
    const ir = () => {
      caixa.scrollTop = caixa.scrollHeight;
      atualizarBotaoFim(caixa);
    };
    // Agora, no próximo quadro e depois do layout assentar (fonte, anexo,
    // prévia abrindo): a última mensagem nunca fica atrás do composer.
    ir();
    requestAnimationFrame(() => requestAnimationFrame(ir));
    setTimeout(ir, 60);
    setTimeout(ir, 320);
  }
  atualizarBotaoFim(caixa);
}
function atualizarBotaoFim(caixa) {
  const btn = caixa?.id === "mensagens" ? $("#btn-chat-fim")
    : caixa?.id === "prog-log" ? $("#btn-prog-fim") : null;
  if (btn) btn.hidden = pertoDoFim(caixa) && !relendoHistorico.get(caixa.id);
}
for (const [caixaSel, btnSel] of [["#mensagens", "#btn-chat-fim"], ["#prog-log", "#btn-prog-fim"]]) {
  const caixa = $(caixaSel), btn = $(btnSel);
  caixa?.addEventListener("scroll", () => {
    relendoHistorico.set(caixa.id, !pertoDoFim(caixa));
    atualizarBotaoFim(caixa);
  }, { passive: true });
  btn?.addEventListener("click", () => rolarAoFim(caixa, true));
}

// ---------- abas ----------
document.querySelectorAll(".aba").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".aba").forEach((b) => b.classList.toggle("ativa", b === btn));
    document.querySelectorAll(".painel").forEach((p) =>
      p.classList.toggle("ativa", p.id === "painel-" + btn.dataset.aba));
    if (btn.dataset.aba === "criar") atualizarStatusComfy();
  });
});

// ---------- status do cérebro ----------
async function atualizarStatus() {
  const el = $("#status-cerebro");
  try {
    const s = await api("/api/cerebro");
    if (!s.online) {
      el.className = "status offline";
      el.innerHTML = '<span class="ponto"></span>Cérebro fechado';
    } else if (s.carregado) {
      el.className = "status carregado";
      el.innerHTML = `<span class="ponto"></span>Cérebro acordado · ${escapar(s.processador || "")}` +
        (s.tamanhoGB ? ` · ${s.tamanhoGB} GB` : "");
    } else {
      el.className = "status dormindo";
      el.innerHTML = '<span class="ponto"></span>Cérebro dormindo (placa livre)';
    }
  } catch {
    el.className = "status offline";
    el.innerHTML = '<span class="ponto"></span>Cérebro: sem resposta';
  }
}

// ---------- modo live/jogo ----------
function desenharModoLive() {
  const btn = $("#btn-live");
  btn.textContent = estado.modoLive ? "Modo live/jogo: LIGADO" : "Modo live/jogo: desligado";
  btn.classList.toggle("ligado", estado.modoLive);
  btn.setAttribute("aria-pressed", String(estado.modoLive));
  $("#aviso-live").hidden = !estado.modoLive;
}
$("#btn-live").addEventListener("click", async () => {
  const ligar = !estado.modoLive;
  if (ligar && gerando) gerando.abort();
  try {
    const r = await api("/api/modo-live", { method: "POST", body: { ativo: ligar } });
    estado.modoLive = r.modoLive;
    desenharModoLive();
    setTimeout(atualizarStatus, 600);
  } catch (e) { alert(e.message); }
});

// ---------- conversa ----------
function balao(papel, texto, classeExtra = "") {
  const div = document.createElement("div");
  div.className = "msg " + papel + (classeExtra ? " " + classeExtra : "");
  const quem = papel === "user" ? "Você" : papel === "assistant" ? "Moaric" : "";
  div.innerHTML = (quem ? `<span class="quem">${quem}</span>` : "") +
    `<span class="corpo">${escapar(texto)}</span>`;
  $("#mensagens").appendChild(div);
  rolarAoFim($("#mensagens"), papel === "user");
  return div.querySelector(".corpo");
}

function desenharConversa() {
  const caixa = $("#mensagens");
  caixa.innerHTML = "";
  if (!estado.conversa.length) {
    caixa.innerHTML = '<div class="vazio">Olá, Marcio. Eu sou o Moaric, rodando no seu PC.<br>' +
      "Escreva qualquer coisa abaixo para começar — por exemplo: “me ajude a montar um roteiro curto para a live de hoje”.</div>";
    return;
  }
  for (const m of estado.conversa) balao(m.papel, m.texto);
}

$("#entrada").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    $("#form-chat").requestSubmit();
  }
});

$("#form-chat").addEventListener("submit", async (e) => {
  e.preventDefault();
  const entrada = $("#entrada");
  const texto = entrada.value.trim();
  if (!texto || gerando) return;
  if (estado.modoLive) {
    balao("erro", "Modo live/jogo ligado: o cérebro está pausado para liberar a placa de vídeo. Desligue o modo no botão do topo para conversar.", "erro");
    return;
  }
  entrada.value = "";
  const vazio = $("#mensagens .vazio");
  if (vazio) vazio.remove();
  balao("user", texto);
  estado.conversa.push({ papel: "user", texto });
  const corpo = balao("assistant", "Pensando…");
  let resposta = "";

  gerando = new AbortController();
  $("#btn-enviar").hidden = true;
  $("#btn-parar").hidden = false;
  try {
    const r = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensagem: texto, anexo: anexoParaEnviar("chat") }),
      signal: gerando.signal,
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      throw new Error(erroAmigavel(r.status, j));
    }
    const leitor = r.body.getReader();
    const decod = new TextDecoder();
    let resto = "";
    while (true) {
      const { done, value } = await leitor.read();
      if (done) break;
      resto += decod.decode(value, { stream: true });
      const linhas = resto.split("\n");
      resto = linhas.pop();
      for (const linha of linhas) {
        if (!linha.trim()) continue;
        const parte = JSON.parse(linha);
        if (parte.tipo === "trecho") {
          resposta += parte.texto;
          corpo.textContent = resposta;
          rolarAoFim($("#mensagens")); // respeita reler histórico
        } else if (parte.tipo === "erro") {
          corpo.closest(".msg").className = "msg erro";
          corpo.textContent = parte.mensagem;
          resposta = "";
        }
      }
    }
    if (resposta) {
      estado.conversa.push({ papel: "assistant", texto: resposta });
      if ($("#voz-chat").checked) falarTexto(resposta);
    }
    if (!resposta && corpo.textContent === "Pensando…") corpo.textContent = "(sem resposta)";
    rolarAoFim($("#mensagens"));
  } catch (err) {
    if (err.name === "AbortError") {
      corpo.textContent = (resposta || "") + "\n\n[resposta interrompida por você]";
      if (resposta) estado.conversa.push({ papel: "assistant", texto: resposta });
    } else {
      corpo.closest(".msg").className = "msg erro";
      corpo.textContent = err.message;
    }
  } finally {
    gerando = null;
    $("#btn-enviar").hidden = false;
    $("#btn-parar").hidden = true;
    entrada.focus();
    atualizarStatus();
  }
});

$("#btn-parar").addEventListener("click", () => { if (gerando) gerando.abort(); });

$("#btn-limpar").addEventListener("click", async () => {
  if (!confirm("Apagar o histórico desta conversa? A memória continua guardada.")) return;
  await api("/api/conversa/limpar", { method: "POST", body: {} });
  estado.conversa = [];
  desenharConversa();
});

// ---------- criar imagem ----------
let criando = false;
const ROTULO_FORMATO = { quadrado: "Quadrado 1:1", feed: "Feed 4:5", retrato34: "Retrato 3:4", stories: "Stories/Reels 9:16", foto: "Foto 3:2", tela: "Tela 4:3", video: "Vídeo 16:9", cinema: "Cinema 21:9", original: "Proporção da foto", retrato: "Retrato", paisagem: "Paisagem" };

let criacaoProntaAgora = false;
function mostrarEstadoCriar(classe, texto) {
  const caixa = $("#status-criar");
  const rotulo = $("#status-criar-texto");
  if (caixa) caixa.className = "status-criar" + (classe ? " " + classe : "");
  if (rotulo) rotulo.textContent = texto;
}
async function atualizarStatusCriar() {
  const btnPreparar = $("#btn-preparar-criar");
  const btnOcultar = $("#btn-ocultar-janela");
  const btnEncerrar = $("#btn-encerrar-criacao");
  try {
    const s = await api("/api/comfy");
    criacaoProntaAgora = !!s.online;
    if (s.online && s.motor === "invisivel") {
      mostrarEstadoCriar("pronto", "Pronto para criar");
      if (btnPreparar) btnPreparar.hidden = true;
      if (btnOcultar) btnOcultar.hidden = true;
      if (btnEncerrar) btnEncerrar.hidden = false;
    } else if (s.online) {
      mostrarEstadoCriar("pronto", "Pronto para criar");
      if (btnPreparar) btnPreparar.hidden = true;
      if (btnOcultar) btnOcultar.hidden = false;
      if (btnEncerrar) btnEncerrar.hidden = true;
    } else if (s.abrindo) {
      mostrarEstadoCriar("preparando", "Preparando…");
      if (btnPreparar) { btnPreparar.hidden = false; btnPreparar.disabled = true; btnPreparar.textContent = "Preparando…"; }
      if (btnOcultar) btnOcultar.hidden = true;
      if (btnEncerrar) btnEncerrar.hidden = true;
    } else {
      mostrarEstadoCriar("", "Pronto quando você quiser");
      if (btnPreparar) { btnPreparar.hidden = false; btnPreparar.disabled = false; btnPreparar.textContent = "Preparar agora"; }
      if (btnOcultar) btnOcultar.hidden = true;
      if (btnEncerrar) btnEncerrar.hidden = true;
    }
  } catch { mostrarEstadoCriar("", "Pronto quando você quiser"); }
}
// Nome antigo mantido para as chamadas existentes nas outras abas.
const atualizarStatusComfy = atualizarStatusCriar;

$("#btn-preparar-criar")?.addEventListener("click", async () => {
  const btn = $("#btn-preparar-criar");
  btn.disabled = true; btn.textContent = "Preparando…";
  mostrarEstadoCriar("preparando", "Preparando…");
  try {
    await fetch("/api/comfy/abrir", { method: "POST", headers: { "Content-Type": "application/json", "x-agente-local": "1" }, body: "{}" });
  } catch { /* o estado abaixo conta a verdade */ }
  atualizarStatusCriar();
});

async function acaoCriacao(rota, textoAndando) {
  mostrarEstadoCriar("preparando", textoAndando);
  try {
    await fetch(rota, { method: "POST", headers: { "Content-Type": "application/json", "x-agente-local": "1" }, body: "{}" });
  } catch { /* o estado abaixo conta a verdade */ }
  setTimeout(atualizarStatusCriar, 1200);
}
$("#btn-ocultar-janela")?.addEventListener("click", () => acaoCriacao("/api/comfy/esconder", "Ocultando…"));
$("#btn-encerrar-criacao")?.addEventListener("click", () => acaoCriacao("/api/comfy/encerrar-motor", "Encerrando…"));

function desenharGaleria() {
  const galeria = $("#galeria");
  const btnGaleria = $("#btn-galeria");
  if (btnGaleria) {
    const total = estado.imagens.length;
    btnGaleria.textContent = total ? `Suas imagens (${total})` : "Suas imagens";
  }
  if (!estado.imagens.length) {
    galeria.innerHTML = '<p class="sem-itens">Nenhuma imagem ainda. Descreva a primeira acima.</p>';
    return;
  }
  galeria.innerHTML = "";
  for (const img of estado.imagens) {
    const cartao = document.createElement("div");
    cartao.className = "cartao-imagem";
    const quando = new Date(img.em).toLocaleString("pt-BR");
    cartao.innerHTML = `
      <button class="abrir" title="Abrir grande"><img src="/imagens/${encodeURIComponent(img.arquivo)}" alt=""></button>
      <div class="legenda">${escapar(img.descricao)}
        <span class="meta">${ROTULO_FORMATO[img.formato] || img.formato}${img.comReferencia ? " · a partir da sua foto" : ""}${img.qualidade && img.qualidade !== "qualidade" ? " · " + (img.qualidade === "maxima" ? "Máxima qualidade" : "Rascunho rápido") : ""} · ${quando}</span></div>`;
    cartao.querySelector(".abrir").addEventListener("click", () => {
      $("#visor-img").src = "/imagens/" + encodeURIComponent(img.arquivo);
      $("#visor-descricao").textContent = img.descricao;
      $("#visor-baixar").href = "/imagens/" + encodeURIComponent(img.arquivo) + "?baixar=1";
      $("#visor").hidden = false;
    });
    galeria.appendChild(cartao);
  }
}
$("#visor-fechar").addEventListener("click", () => { $("#visor").hidden = true; });
$("#visor").addEventListener("click", (e) => { if (e.target.id === "visor") $("#visor").hidden = true; });

// ---------- foto de referência no composer (v0.3.8) ----------
// Uma foto por vez, guardada só neste PC. Enviar/trocar/remover fala com o
// servidor local; a prévia vem dele. Sem foto, criar do zero como antes.
function desenharReferencia() {
  const ref = estado.referencia;
  const chip = $("#referencia-chip");
  const dica = $("#composer-dica");
  const rotulo = $("#criar-descricao-rotulo");
  const campo = $("#criar-descricao");
  const formatoOriginal = $("#formato-original");
  const btnAnexar = $("#btn-anexar-criar");
  if (ref) {
    if (chip) chip.hidden = false;
    const previa = $("#referencia-previa");
    if (previa) previa.src = "/api/referencia/imagem?v=" + encodeURIComponent(ref.id);
    const detalhe = $("#referencia-detalhe");
    if (detalhe) detalhe.textContent = `Foto de ${ref.largura}×${ref.altura} — descreva o que mudar ou criar a partir dela.`;
    if (dica) dica.textContent = "Foto anexada — toque em + para trocar";
    if (btnAnexar) { btnAnexar.setAttribute("aria-label", "Trocar foto de referência"); btnAnexar.title = "Trocar foto de referência"; }
    if (rotulo) rotulo.textContent = "O que você quer mudar ou criar a partir da foto?";
    if (campo) campo.placeholder = "Ex.: coloque óculos escuros e um fundo neon, mantendo meu rosto e a pose";
    if (formatoOriginal) formatoOriginal.disabled = false;
  } else {
    if (chip) chip.hidden = true;
    if (dica) dica.textContent = "Anexe uma foto para criar a partir dela";
    if (btnAnexar) { btnAnexar.setAttribute("aria-label", "Anexar foto de referência"); btnAnexar.title = "Anexar foto de referência"; }
    if (rotulo) rotulo.textContent = "O que você quer ver?";
    if (campo) campo.placeholder = "Descreva a imagem que você quer ver…";
    if (formatoOriginal) {
      if (formatoOriginal.checked) {
        const quadrado = document.querySelector('input[name="criar-formato"][value="quadrado"]');
        if (quadrado) quadrado.checked = true;
      }
      formatoOriginal.disabled = true;
    }
  }
}

async function enviarReferencia(arquivo) {
  const status = $("#referencia-status");
  if (!arquivo) return;
  if (arquivo.size > 12 * 1024 * 1024) {
    status.className = "criar-status erro";
    status.textContent = "Essa foto é grande demais (máximo 12 MB). Escolha uma versão menor dela.";
    return;
  }
  status.className = "criar-status";
  status.textContent = "Guardando sua foto aqui no PC…";
  try {
    const r = await fetch("/api/referencia", {
      method: "POST",
      headers: { "Content-Type": arquivo.type || "application/octet-stream", "x-agente-local": "1" },
      body: arquivo,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(erroAmigavel(r.status, j, "Não consegui guardar essa foto. Tente de novo."));
    estado.referencia = j;
    desenharReferencia();
  preencherConfiguracoes();
    status.textContent = "Foto pronta. Agora descreva o que você quer criar a partir dela.";
  } catch (err) {
    status.className = "criar-status erro";
    status.textContent = err.message;
  }
}

const composer = $("#composer");
const arquivoReferencia = $("#referencia-arquivo");
$("#btn-anexar-criar")?.addEventListener("click", () => arquivoReferencia?.click());
arquivoReferencia?.addEventListener("change", () => {
  enviarReferencia(arquivoReferencia.files?.[0]);
  arquivoReferencia.value = "";
});
for (const evento of ["dragenter", "dragover"]) {
  composer?.addEventListener(evento, (e) => { e.preventDefault(); composer.classList.add("arrastando"); });
}
for (const evento of ["dragleave", "drop"]) {
  composer?.addEventListener(evento, (e) => { e.preventDefault(); composer.classList.remove("arrastando"); });
}
composer?.addEventListener("drop", (e) => enviarReferencia(e.dataTransfer?.files?.[0]));
$("#btn-referencia-remover")?.addEventListener("click", async () => {
  const status = $("#referencia-status");
  try {
    const r = await fetch("/api/referencia", { method: "DELETE", headers: { "x-agente-local": "1" } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(erroAmigavel(r.status, j, "Não consegui remover a foto agora."));
    estado.referencia = null;
    desenharReferencia();
    status.className = "criar-status";
    status.textContent = j.texto || "Foto removida.";
  } catch (err) {
    status.className = "criar-status erro";
    status.textContent = err.message;
  }
});

// Melhorador de descrição (v0.4.12): mostra o prompt final editável;
// criar usa o aprovado. Sem melhorar (ou descartando), fluxo de sempre.
let melhorandoDescricaoTela = false;
function esconderPromptFinal() {
  const caixa = $("#prompt-final-caixa"); if (caixa) caixa.hidden = true;
  const campo = $("#criar-prompt-final"); if (campo) campo.value = "";
}
$("#btn-descartar-prompt")?.addEventListener("click", () => {
  esconderPromptFinal();
  const status = $("#criar-status");
  if (status) { status.className = "criar-status"; status.textContent = "Pronto: ao criar, vale a sua descrição original."; }
});
$("#criar-descricao")?.addEventListener("input", () => {
  // Mudou a descrição original: a melhorada antiga não vale mais.
  if (!$("#prompt-final-caixa")?.hidden) esconderPromptFinal();
});
$("#btn-melhorar-descricao")?.addEventListener("click", async () => {
  if (melhorandoDescricaoTela || criando) return;
  const descricao = $("#criar-descricao").value.trim();
  const status = $("#criar-status");
  status.className = "criar-status";
  if (!descricao) { status.textContent = "Escreva uma descrição primeiro para eu melhorar."; return; }
  if (estado.modoLive) {
    status.className = "criar-status erro";
    status.textContent = "Modo live/jogo ligado: a placa está livre para a sua live ou jogo. Desligue o modo no topo para melhorar a descrição.";
    return;
  }
  melhorandoDescricaoTela = true;
  const btn = $("#btn-melhorar-descricao"); btn.disabled = true;
  const rotulo = $("#btn-melhorar-rotulo"); if (rotulo) rotulo.textContent = "Melhorando…";
  status.textContent = "Melhorando a descrição no seu PC… pode levar alguns segundos.";
  try {
    const j = await fetch("/api/imagens/melhorar-descricao", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-agente-local": "1" },
      body: JSON.stringify({ descricao, usarReferencia: !!estado.referencia }),
    }).then(async (r) => { const jj = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(erroAmigavel(r.status, jj)); return jj; });
    $("#criar-prompt-final").value = j.promptFinal || "";
    $("#prompt-final-caixa").hidden = false;
    status.textContent = "Confira a descrição melhorada abaixo: edite se quiser e clique em Criar.";
    $("#criar-prompt-final").focus();
  } catch (err) {
    status.className = "criar-status erro";
    status.textContent = err.message;
  } finally {
    melhorandoDescricaoTela = false;
    btn.disabled = false;
    if (rotulo) rotulo.textContent = "Melhorar descrição";
  }
});

$("#form-criar").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (criando) return;
  const promptAprovado = !$("#prompt-final-caixa")?.hidden
    ? $("#criar-prompt-final").value.trim() : "";
  const descricao = promptAprovado || $("#criar-descricao").value.trim();
  const status = $("#criar-status");
  status.className = "criar-status";
  if (!descricao) { status.textContent = "Escreva uma descrição primeiro."; return; }
  if (estado.modoLive) {
    status.className = "criar-status erro";
    status.textContent = "Modo live/jogo ligado: a placa está livre para a sua live ou jogo. Desligue o modo no topo para criar.";
    return;
  }
  criando = true;
  const btnCriar = $("#btn-criar");
  btnCriar.disabled = true;
  const rotuloCriar = $("#btn-criar-texto"); if (rotuloCriar) rotuloCriar.textContent = "Criando…";
  const caixaCriando = $("#criando");
  const tempoCriando = $("#criando-tempo");
  if (caixaCriando) caixaCriando.hidden = false;
  status.textContent = "";
  const inicio = Date.now();
  const mostrarTempo = () => {
    const seg = Math.floor((Date.now() - inicio) / 1000);
    const texto = seg < 60 ? `${seg}s` : `${Math.floor(seg / 60)}min ${String(seg % 60).padStart(2, "0")}s`;
    if (tempoCriando) tempoCriando.textContent = texto;
  };
  mostrarTempo();
  const relogio = setInterval(mostrarTempo, 500);
  try {
    const img = await api("/api/imagens", {
      method: "POST",
      body: {
        descricao,
        formato: document.querySelector('input[name="criar-formato"]:checked')?.value || "quadrado",
        qualidade: document.querySelector('input[name="criar-qualidade"]:checked')?.value || "qualidade",
        usarReferencia: !!estado.referencia,
      },
    });
    estado.imagens.unshift(img);
    desenharGaleria();
    abrirGaleria(true);
  desenharProgramacao();
    esconderPromptFinal();
    status.textContent = "Pronta! Ela está destacada abaixo e salva na pasta de imagens do Moaric.";
  } catch (err) {
    status.className = "criar-status erro";
    status.textContent = err.message;
  } finally {
    clearInterval(relogio);
    if (caixaCriando) caixaCriando.hidden = true;
    criando = false;
    btnCriar.disabled = false;
    const rotuloCriar = $("#btn-criar-texto"); if (rotuloCriar) rotuloCriar.textContent = "Criar";
    atualizarStatusComfy();
    atualizarStatus();
  }
});

// ---------- tarefas ----------
function desenharTarefas() {
  const colunas = { "Luna": $("#col-Luna"), "Agente": $("#col-Agente"), "Aguardando Marcio": $("#col-Aguardando") };
  for (const ul of Object.values(colunas)) ul.innerHTML = "";
  const contagem = { "Luna": 0, "Agente": 0, "Aguardando Marcio": 0 };
  for (const t of estado.tarefas) {
    contagem[t.responsavel] = (contagem[t.responsavel] || 0) + 1;
    const li = document.createElement("li");
    li.className = "item" + (t.concluida ? " concluida" : "");
    li.innerHTML = `
      <span class="texto">${escapar(t.titulo)}</span>
      <div class="acoes">
        <label class="feita"><input type="checkbox" ${t.concluida ? "checked" : ""}> feita</label>
        <select aria-label="Responsável">${RESPONSAVEIS.map((r) =>
          `<option value="${r}" ${r === t.responsavel ? "selected" : ""}>${r === "Agente" ? "Moaric" : r}</option>`).join("")}</select>
        <button class="btn-mini apagar">Apagar</button>
      </div>`;
    li.querySelector("input[type=checkbox]").addEventListener("change", async (e) => {
      const item = await api("/api/tarefas/" + t.id, { method: "PUT", body: { concluida: e.target.checked } });
      Object.assign(t, item); desenharTarefas();
    });
    li.querySelector("select").addEventListener("change", async (e) => {
      const item = await api("/api/tarefas/" + t.id, { method: "PUT", body: { responsavel: e.target.value } });
      Object.assign(t, item); desenharTarefas();
    });
    li.querySelector(".apagar").addEventListener("click", async () => {
      if (!confirm("Apagar esta tarefa?")) return;
      await api("/api/tarefas/" + t.id, { method: "DELETE" });
      estado.tarefas = estado.tarefas.filter((x) => x.id !== t.id);
      desenharTarefas();
    });
    (colunas[t.responsavel] || colunas["Agente"]).appendChild(li);
  }
  for (const [resp, ul] of Object.entries(colunas)) {
    if (!contagem[resp]) ul.innerHTML = '<li class="sem-itens">Nenhuma tarefa aqui.</li>';
  }
}

$("#form-tarefa").addEventListener("submit", async (e) => {
  e.preventDefault();
  const titulo = $("#tarefa-titulo").value.trim();
  if (!titulo) return;
  const item = await api("/api/tarefas", {
    method: "POST",
    body: { titulo, responsavel: $("#tarefa-responsavel").value },
  });
  estado.tarefas.push(item);
  $("#tarefa-titulo").value = "";
  desenharTarefas();
});

// ---------- memória ----------
function desenharMemoria() {
  const ul = $("#lista-memoria");
  ul.innerHTML = estado.memoria.length ? "" : '<li class="sem-itens">Nada guardado ainda.</li>';
  for (const m of estado.memoria) {
    const li = document.createElement("li");
    li.className = "item";
    li.innerHTML = `<span class="texto">${escapar(m.texto)}</span>
      <button class="btn-mini editar">Editar</button>
      <button class="btn-mini apagar">Apagar</button>`;
    li.querySelector(".editar").addEventListener("click", async () => {
      const novo = prompt("Corrigir esta memória:", m.texto);
      if (novo === null || !novo.trim()) return;
      const item = await api("/api/memoria/" + m.id, { method: "PUT", body: { texto: novo.trim() } });
      Object.assign(m, item); desenharMemoria();
    });
    li.querySelector(".apagar").addEventListener("click", async () => {
      if (!confirm("Apagar esta memória? O Moaric vai esquecer isso.")) return;
      await api("/api/memoria/" + m.id, { method: "DELETE" });
      estado.memoria = estado.memoria.filter((x) => x.id !== m.id);
      desenharMemoria();
  desenharPesquisas();
    });
    ul.appendChild(li);
  }
}

$("#form-memoria").addEventListener("submit", async (e) => {
  e.preventDefault();
  const texto = $("#memoria-texto").value.trim();
  if (!texto) return;
  const item = await api("/api/memoria", { method: "POST", body: { texto } });
  estado.memoria.push(item);
  $("#memoria-texto").value = "";
  desenharMemoria();
});

// ---------- pesquisar com fontes (v0.4.3) ----------
let pesquisaAtual = null;
function respostaComCitacoes(texto, fontes) {
  return escapar(texto).replace(/\[(\d+)\]/g, (m, n) => {
    const f = (fontes || []).find((x) => x.numero === Number(n));
    return f ? `<a class="citacao" href="${escapar(f.url)}" target="_blank" rel="noopener noreferrer" title="${escapar(f.titulo)}">[${n}]</a>` : m;
  });
}
function desenharResultadoPesquisa(p) {
  pesquisaAtual = p;
  const caixa = $("#pesquisa-resultado");
  if (!p) { caixa.hidden = true; caixa.innerHTML = ""; return; }
  const data = new Date(p.acessadoEm).toLocaleString("pt-BR");
  const fontes = (p.fontes || []).map((f) => `
    <li><span class="fonte-numero">[${f.numero}]</span>
      <a href="${escapar(f.url)}" target="_blank" rel="noopener noreferrer">${escapar(f.titulo)}</a>
      <small>${escapar(f.dominio)}${f.leuPagina ? " · página lida" : " · resumo da busca"}</small>
      ${f.resumo ? `<span class="fonte-resumo">${escapar(f.resumo)}</span>` : ""}</li>`).join("");
  const relacionadas = (p.relacionadas || []).length ? `
    <div class="pesquisa-relacionadas"><strong>Já tinha aqui:</strong>
    ${p.relacionadas.map((r) => `<span>${escapar(r.tipo)} — ${escapar(r.titulo)}</span>`).join("")}</div>` : "";
  caixa.innerHTML = `
    <p class="pesquisa-meta">Busquei por: <strong>${escapar(p.consulta)}</strong> · acessado em ${escapar(data)}${p.rotaBusca ? " · " + escapar(p.rotaBusca) : ""}</p>
    <div class="pesquisa-resposta">${respostaComCitacoes(p.resposta, p.fontes)}</div>
    <div class="pesquisa-divergencias"><strong>Divergências e limites</strong><p>${escapar(p.divergencias || "")}</p>
    <small>Confiança: ${escapar(p.confianca || "")}. ${escapar(p.sintese || "")}</small></div>
    ${relacionadas}
    ${fontes ? `<h3 class="pesquisa-fontes-titulo">Fontes</h3><ol class="pesquisa-fontes">${fontes}</ol>` : ""}
    ${p.fontes?.length ? `<button type="button" id="btn-pesquisa-guardar" class="btn-primario">Guardar resumo na memória</button>
    <p class="criar-ajuda">Guarda só o resumo com as fontes e a data — nunca a página inteira. Você pode apagar depois em Configurações, em Privacidade e memória.</p>` : ""}`;
  caixa.hidden = false;
  $("#btn-pesquisa-guardar")?.addEventListener("click", async (e) => {
    if (!confirm("Guardar este resumo na memória do Moaric?\n\nFica o resumo com as fontes e a data. Você pode apagar depois em Configurações, em Privacidade e memória.")) return;
    e.currentTarget.disabled = true;
    try {
      const item = await fetch("/api/pesquisar/" + p.id + "/guardar", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-agente-local": "1" },
        body: JSON.stringify({ aprovado: true }),
      }).then(async (r) => { const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(erroAmigavel(r.status, j)); return j; });
      estado.memoria.push(item); desenharMemoria();
      e.currentTarget.textContent = "✓ Resumo guardado na memória";
    } catch (err) { alert(err.message); e.currentTarget.disabled = false; }
  });
}
function desenharPesquisas() {
  const ul = $("#lista-pesquisas");
  if (!ul) return;
  const lista = estado.pesquisas || [];
  ul.innerHTML = lista.length ? "" : '<li class="sem-itens">Nenhuma pesquisa ainda.</li>';
  for (const p of lista) {
    const li = document.createElement("li");
    li.className = "item";
    li.innerHTML = `<span class="texto">${escapar(p.pergunta)}
      <span class="meta">${escapar(new Date(p.acessadoEm).toLocaleString("pt-BR"))} · ${(p.fontes || []).length} fonte(s)</span></span>
      <button class="btn-mini abrir">Abrir</button><button class="btn-mini apagar">Apagar</button>`;
    li.querySelector(".abrir").addEventListener("click", () => {
      desenharResultadoPesquisa(p);
      $("#pesquisa-resultado").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    li.querySelector(".apagar").addEventListener("click", async () => {
      if (!confirm("Apagar esta pesquisa do histórico?")) return;
      await fetch("/api/pesquisar/" + p.id, { method: "DELETE", headers: { "x-agente-local": "1" } });
      estado.pesquisas = estado.pesquisas.filter((x) => x.id !== p.id);
      if (pesquisaAtual?.id === p.id) desenharResultadoPesquisa(null);
      desenharPesquisas();
    });
    ul.appendChild(li);
  }
}
$("#form-pesquisar")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pergunta = $("#pesquisa-pergunta").value.trim();
  if (!pergunta) return;
  const btn = $("#btn-pesquisar"); const status = $("#pesquisa-status");
  btn.disabled = true; btn.textContent = "Pesquisando…";
  status.textContent = "Buscando e lendo as fontes. Só a sua pergunta sai do PC.";
  try {
    const r = await fetch("/api/pesquisar", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-agente-local": "1" },
      body: JSON.stringify({ pergunta, anexo: anexoParaEnviar("pesquisa") }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(erroAmigavel(r.status, j));
    estado.pesquisas = [j, ...(estado.pesquisas || []).filter((x) => x.id !== j.id)];
    desenharResultadoPesquisa(j); desenharPesquisas();
    status.textContent = j.fontes?.length
      ? `Pronto: ${j.fontes.length} fonte(s) cruzadas, com citações abaixo.`
      : "Não confirmei sem fonte — veja a explicação abaixo.";
  } catch (err) { status.textContent = err.message; }
  finally { btn.disabled = false; btn.textContent = "Pesquisar"; }
});
$("#btn-pesquisa-limpar")?.addEventListener("click", async () => {
  if (!(estado.pesquisas || []).length) return;
  if (!confirm("Apagar todo o histórico de pesquisas?")) return;
  await fetch("/api/pesquisar/historico", { method: "DELETE", headers: { "x-agente-local": "1" } });
  estado.pesquisas = []; desenharResultadoPesquisa(null); desenharPesquisas();
});

// ---------- aprovações ----------
function desenharAprovacoes() {
  const ul = $("#lista-aprovacoes");
  const pendentes = estado.aprovacoes.filter((a) => a.status === "pendente").length;
  const badge = $("#badge-aprovacoes");
  badge.hidden = pendentes === 0;
  badge.textContent = pendentes;
  ul.innerHTML = estado.aprovacoes.length ? "" : '<li class="sem-itens">Nenhum pedido ainda.</li>';
  const rotulo = { pendente: "Aguardando você", confirmado: "Confirmado", cancelado: "Cancelado" };
  for (const a of estado.aprovacoes) {
    const li = document.createElement("li");
    li.className = "item";
    const quando = a.resolvidoEm
      ? "Resolvido em " + new Date(a.resolvidoEm).toLocaleString("pt-BR")
      : "Criado em " + new Date(a.em).toLocaleString("pt-BR");
    li.innerHTML = `
      <span class="texto"><strong>${escapar(a.titulo)}</strong>
        ${a.descricao ? `<span class="meta">${escapar(a.descricao)}</span>` : ""}
        <span class="meta">${quando}</span></span>
      <span class="selo ${a.status}">${rotulo[a.status]}</span>
      ${a.status === "pendente" ? `
        <button class="btn-mini confirmar">Confirmar</button>
        <button class="btn-mini editar">Editar</button>
        <button class="btn-mini cancelar">Cancelar</button>` : ""}`;
    if (a.status === "pendente") {
      const resolver = async (acao) => {
        const item = await api("/api/aprovacoes/" + a.id, { method: "PUT", body: { acao } });
        Object.assign(a, item); desenharAprovacoes();
      };
      li.querySelector(".confirmar").addEventListener("click", () => resolver("confirmar"));
      li.querySelector(".cancelar").addEventListener("click", () => resolver("cancelar"));
      li.querySelector(".editar").addEventListener("click", async () => {
        const titulo = prompt("Título do pedido:", a.titulo);
        if (titulo === null || !titulo.trim()) return;
        const descricao = prompt("Descrição:", a.descricao || "");
        if (descricao === null) return;
        const item = await api("/api/aprovacoes/" + a.id, {
          method: "PUT", body: { titulo: titulo.trim(), descricao: descricao.trim() },
        });
        Object.assign(a, item); desenharAprovacoes();
      });
    }
    ul.appendChild(li);
  }
}

$("#form-aprovacao").addEventListener("submit", async (e) => {
  e.preventDefault();
  const titulo = $("#aprovacao-titulo").value.trim();
  if (!titulo) return;
  const item = await api("/api/aprovacoes", {
    method: "POST",
    body: { titulo, descricao: $("#aprovacao-descricao").value.trim() },
  });
  estado.aprovacoes.unshift(item);
  $("#aprovacao-titulo").value = "";
  $("#aprovacao-descricao").value = "";
  desenharAprovacoes();
});



// ---------- voz opcional do navegador (desligada por padrão) ----------
// v0.4.17: o reconhecimento é do navegador (Edge/Chrome) e pode enviar o
// áudio ao serviço dele para virar texto — não é o Moaric enviando, e não
// há reconhecimento local instalado neste PC. Por isso o microfone só liga
// depois do "Permitir" dele, guardado neste navegador, explicado em
// linguagem simples. Sem permissão, botão nenhum fica só dando erro:
// ele escolhe permitir ou digitar. Permissão do microfone conferida antes
// de ouvir, erro nunca empilhado, sem código cru na tela.
let ditando = false;
let recAtual = null;
const VOZ_CONSENTIMENTO_CHAVE = "moaric-voz-navegador-permitida";
function vozConsentida() {
  try { return localStorage.getItem(VOZ_CONSENTIMENTO_CHAVE) === "sim"; }
  catch { return false; }
}
function textoConsentimentoVoz() {
  return "Para transformar sua fala em texto, quem ouve é o navegador (Edge/Chrome), " +
    "e ele pode enviar o áudio ao serviço dele. O Moaric não grava nem guarda esse áudio, " +
    "e o microfone só liga quando você tocar nele. Se permitir, fica guardado neste navegador " +
    "e você pode voltar a digitar quando quiser. Sem permitir, é só digitar o pedido.";
}
function pedirConsentimentoVoz() {
  if (vozConsentida()) return Promise.resolve(true);
  return new Promise((resolve) => {
    document.querySelectorAll(".consentimento-voz").forEach((el) => el.remove());
    const caixa = document.createElement("div");
    caixa.className = "consentimento-voz";
    caixa.setAttribute("role", "dialog");
    caixa.setAttribute("aria-label", "Permitir comando de voz do navegador");
    caixa.innerHTML = `<strong>Comando de voz</strong><p>${escapar(textoConsentimentoVoz())}</p>
      <div class="consentimento-voz-acoes">
        <button type="button" class="btn-primario" data-voz="sim">Permitir e falar</button>
        <button type="button" class="btn-fantasma" data-voz="nao">Agora não, vou digitar</button>
      </div>`;
    document.body.appendChild(caixa);
    const fechar = (sim) => {
      caixa.remove();
      if (sim) { try { localStorage.setItem(VOZ_CONSENTIMENTO_CHAVE, "sim"); } catch { /* segue */ } }
      resolve(sim);
    };
    caixa.querySelector('[data-voz="sim"]').addEventListener("click", () => fechar(true));
    caixa.querySelector('[data-voz="nao"]').addEventListener("click", () => fechar(false));
    caixa.querySelector('[data-voz="sim"]').focus();
  });
}

function mensagemErroVoz(codigo) {
  switch (codigo) {
    case "not-allowed":
      return "O microfone está sem permissão para esta página. No Edge, clique no cadeado ao lado do endereço, " +
        "libere o Microfone em Permissões deste site e tente de novo — ou digite o pedido.";
    case "service-not-allowed":
      return "O serviço de voz do navegador não deixou ouvir agora. Isso é do Edge/Chrome, não do seu microfone: " +
        "confira se o microfone está liberado no cadeado ao lado do endereço e tente de novo. " +
        "Se continuar, digite o pedido que o Moaric executa do mesmo jeito.";
    case "no-mic":
      return "Não encontrei um microfone neste PC. Conecte um microfone ou digite o pedido.";
    case "mic-ocupado":
      return "O microfone parece ocupado por outro programa. Feche o que estiver usando ele e tente de novo, ou digite.";
    case "network":
      return "O serviço de voz do navegador não respondeu (ele depende da internet do Edge/Chrome). " +
        "Confira a conexão e tente de novo, ou digite o pedido que o Moaric executa do mesmo jeito.";
    case "audio-capture":
      return "Não consegui captar som do microfone. Confira se ele é o microfone certo do PC e tente de novo, ou digite.";
    case "no-speech":
    case "aborted":
      return "Não ouvi nada agora. Pode falar de novo, um pouco mais perto do microfone, ou digitar.";
    default:
      return "Não consegui ouvir agora. Tente de novo ou digite o pedido.";
  }
}

// Confere a permissão antes de iniciar o reconhecimento e libera o
// microfone na hora (quem ouve é o reconhecimento, não esta checagem).
async function garantirMicrofone() {
  if (!navigator.mediaDevices?.getUserMedia) return { ok: true, semChecagem: true };
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((tr) => { try { tr.stop(); } catch { /* já liberado */ } });
    return { ok: true };
  } catch (e) {
    const nome = e?.name || "";
    if (nome === "NotAllowedError" || nome === "SecurityError") return { ok: false, codigo: "not-allowed" };
    if (nome === "NotFoundError" || nome === "OverconstrainedError") return { ok: false, codigo: "no-mic" };
    if (nome === "NotReadableError" || nome === "AbortError") return { ok: false, codigo: "mic-ocupado" };
    return { ok: false, codigo: "desconhecido" };
  }
}

// Um aviso de voz só: o novo substitui o anterior, nunca empilha.
function avisoVozUnico(container, texto) {
  const caixa = $(container);
  if (!caixa) return;
  caixa.querySelectorAll(".aviso-voz").forEach((el) => el.remove());
  const div = document.createElement("div");
  div.className = "msg erro aviso-voz";
  div.innerHTML = `<span class="corpo">${escapar(texto)}</span>`;
  caixa.appendChild(div);
  rolarAoFim(caixa, true);
}

function falarTexto(texto) {
  try {
    const u = new SpeechSynthesisUtterance(String(texto).slice(0, 2000));
    u.lang = "pt-BR";
    const voz = typeof ligVozEscolhida === "function" ? ligVozEscolhida() : null;
    if (voz) u.voice = voz;
    u.rate = typeof ligVelocidade === "function" ? ligVelocidade() : 1.02;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch { /* sem síntese: segue em texto */ }
}

async function ouvirPara(campo, aoErrar, aoMudarEstado) {
  if (ditando) { // tocar de novo para de ouvir, sem erro
    try { recAtual?.stop(); } catch { /* já parou */ }
    return;
  }
  if (!(await pedirConsentimentoVoz())) {
    aoErrar("Tudo bem, sem voz do navegador. Digite o pedido aqui que o Moaric executa do mesmo jeito. " +
      "Quando quiser falar, toque no microfone e em Permitir e falar.");
    campo.focus();
    return;
  }
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) {
    aoErrar("Este navegador não tem reconhecimento de voz. Use o Edge ou o Chrome, ou digite o pedido.");
    return;
  }
  ditando = true;
  const permissao = await garantirMicrofone();
  if (!permissao.ok) {
    ditando = false;
    aoMudarEstado?.(false);
    aoErrar(mensagemErroVoz(permissao.codigo));
    return;
  }
  const rec = new R();
  recAtual = rec;
  rec.lang = "pt-BR";
  rec.interimResults = true; // fala vira texto na caixa enquanto ele fala
  const base = campo.value ? campo.value.replace(/\s+$/, "") + " " : "";
  let terminou = false;
  const fechar = () => { if (!terminou) { terminou = true; ditando = false; recAtual = null; aoMudarEstado?.(false); } };
  rec.onstart = () => aoMudarEstado?.(true);
  rec.onend = fechar;
  rec.onresult = (e) => {
    let final = "", parcial = "";
    for (const r of e.results) {
      if (r.isFinal) final += r[0].transcript; else parcial += r[0].transcript;
    }
    campo.value = base + (final || parcial);
    campo.focus();
  };
  rec.onerror = (e) => { fechar(); aoErrar(mensagemErroVoz(e.error)); };
  try { rec.start(); } catch { fechar(); aoErrar(mensagemErroVoz("aborted")); }
}
function estadoBotaoMic(btn, ouvindo) {
  btn.classList.toggle("ouvindo", ouvindo);
  btn.setAttribute("aria-pressed", ouvindo ? "true" : "false");
  btn.title = ouvindo ? "Ouvindo… fale agora" : "Falar por voz";
}
for (const [btnSel, campoSel, logSel] of [
  ["#btn-falar-chat", "#entrada", "#mensagens"],
  ["#btn-falar-prog", "#prog-entrada", "#prog-log"],
]) {
  $(btnSel)?.addEventListener("click", () => {
    const btn = $(btnSel);
    ouvirPara($(campoSel), (m) => avisoVozUnico(logSel, m), (ouvindo) => {
      estadoBotaoMic(btn, ouvindo);
      if (ouvindo) avisoVozUnico(logSel,
        "Ouvindo… fale agora, sua fala vira texto na caixa. Toque no microfone de novo para parar.");
    });
  });
}
$("#btn-falar-criar")?.addEventListener("click", () => {
  const btn = $("#btn-falar-criar");
  const rotulo = $("#btn-falar-criar-rotulo");
  const status = $("#referencia-status");
  ouvirPara($("#criar-descricao"), (m) => {
    if (status) { status.className = "criar-status erro"; status.textContent = m; }
  }, (ouvindo) => {
    btn.classList.toggle("ouvindo", ouvindo);
    btn.setAttribute("aria-pressed", ouvindo ? "true" : "false");
    if (rotulo) rotulo.textContent = ouvindo ? "Ouvindo…" : "Voz";
    if (ouvindo && status) {
      status.className = "criar-status";
      status.textContent = "Ouvindo… fale a descrição, ela vira texto na caixa. Toque em Voz de novo para parar.";
    }
  });
});

// ---------- programação ----------
let progTrabalhando = false;

function progBalao(papel, texto) {
  const div = document.createElement("div");
  div.className = "msg " + (papel === "erro" ? "erro" : papel);
  const quem = papel === "user" ? "Você" : papel === "assistant" ? "Moaric" : "";
  div.innerHTML = (quem ? `<span class="quem">${quem}</span>` : "") +
    `<span class="corpo">${escapar(texto)}</span>`;
  $("#prog-log").appendChild(div);
  rolarAoFim($("#prog-log"), papel === "user");
  return div;
}

function desenharProgramacao() {
  const info = estado.programacao || {};
  $("#prog-pasta").textContent = info.pastaProjetos || "pasta de projetos";
  // Medidor só aparece com provedor externo ligado (nunca no modo local).
  $("#prog-uso").textContent = info.usoExterno
    ? `Provedor externo: ${info.usoExterno.pedidos}/${info.usoExterno.limite} pedidos na semana.`
    : "";
  const ul = $("#prog-historico");
  const hist = info.historicoAcoes || [];
  ul.innerHTML = hist.length ? "" : '<li class="sem-itens">Nenhuma ação ainda.</li>';
  for (const a of hist) {
    const li = document.createElement("li");
    li.className = "item";
    li.innerHTML = `<span class="texto"><strong>${escapar(a.acao)}</strong> — ${escapar(a.detalhe)}
      <span class="meta">${new Date(a.em).toLocaleString("pt-BR")} · ${escapar(a.status)}</span></span>`;
    ul.appendChild(li);
  }
}

async function recarregarHistoricoProg() {
  try {
    const e = await api("/api/estado");
    estado.programacao = e.programacao;
    desenharProgramacao();
  } catch { /* mantém o que está na tela */ }
}

function mostrarAprovacaoProg(aprovacao) {
  const div = document.createElement("div");
  div.className = "msg aprovacao-prog";
  div.innerHTML = `
    <span class="quem">Precisa da sua aprovação</span>
    <strong>${escapar(aprovacao.titulo)}</strong>
    <span class="corpo">${escapar(aprovacao.descricao)}</span>
    ${aprovacao.diff ? `<pre class="diff">${escapar(aprovacao.diff)}</pre>` : ""}
    <div class="prog-acoes">
      <button class="btn-mini confirmar">Aprovar</button>
      <button class="btn-mini cancelar">Recusar</button>
    </div>`;
  $("#prog-log").appendChild(div);
  rolarAoFim($("#prog-log"), true);
  const botoes = div.querySelectorAll("button");
  const responder = async (sim) => {
    botoes.forEach((b) => { b.disabled = true; });
    div.querySelector(".prog-acoes").innerHTML =
      `<span class="meta">${sim ? "Aprovado por você. Executando…" : "Recusado por você."}</span>`;
    await progContinuar(() => api("/api/programacao/aprovar", {
      method: "POST", body: { id: aprovacao.id, sim },
    }));
  };
  div.querySelector(".confirmar").addEventListener("click", () => responder(true));
  div.querySelector(".cancelar").addEventListener("click", () => responder(false));
}

// Cartão de resultado + prévia em painel dividido (v0.4.13, ideia A).
let previaArquivo = null;
function abrirPrevia(arquivo) {
  previaArquivo = arquivo;
  const painel = $("#prog-previa"), layout = $("#prog-layout");
  if (!painel || !arquivo) return;
  painel.hidden = false;
  layout?.classList.add("com-previa");
  $("#previa-nome").textContent = arquivo.nome;
  const url = arquivo.urlPrevia + (arquivo.urlPrevia.includes("?") ? "&" : "?") + "t=" + Date.now();
  $("#previa-iframe").src = url;
  $("#previa-navegador").href = arquivo.urlPrevia;
  $("#previa-baixar").href = arquivo.urlBaixar;
  $("#previa-baixar").textContent = arquivo.ehHtml ? "Baixar HTML" : "Baixar arquivo";
  $("#previa-status").textContent = "";
}
function fecharPrevia() {
  $("#prog-previa").hidden = true;
  $("#prog-layout")?.classList.remove("com-previa");
  $("#previa-iframe").src = "about:blank";
}
function mostrarResultadoProg(arquivos) {
  for (const arquivo of arquivos || []) {
    const div = document.createElement("div");
    div.className = "msg resultado-prog";
    const testes = (arquivo.testes || []).map((t) => `<li>${escapar(t)}</li>`).join("");
    div.innerHTML = `
      <span class="quem">Pronto</span>
      <strong>${escapar(arquivo.nome)}</strong>
      ${testes ? `<ul class="resultado-testes">${testes}</ul>` : ""}
      <div class="prog-acoes">
        ${arquivo.ehHtml ? '<button type="button" class="btn-mini confirmar" data-acao="previa">Abrir prévia</button>' : ""}
        <a class="btn-mini" href="${escapar(arquivo.urlPrevia)}" target="_blank" rel="noopener">Abrir no navegador</a>
        <a class="btn-mini" href="${escapar(arquivo.urlBaixar)}" download>${arquivo.ehHtml ? "Baixar HTML" : "Baixar arquivo"}</a>
        <button type="button" class="btn-mini" data-acao="pasta">Abrir pasta</button>
        <button type="button" class="btn-mini" data-acao="copiar">Copiar caminho</button>
        <span class="meta" aria-live="polite"></span>
      </div>`;
    $("#prog-log").appendChild(div);
    rolarAoFim($("#prog-log"));
    div.querySelector('[data-acao="previa"]')?.addEventListener("click", () => abrirPrevia(arquivo));
    div.querySelector('[data-acao="pasta"]')?.addEventListener("click", () =>
      abrirPastaArquivo(arquivo, div.querySelector(".meta")));
    div.querySelector('[data-acao="copiar"]')?.addEventListener("click", () =>
      copiarCaminho(arquivo, div.querySelector(".meta")));
    if (arquivo.ehHtml) abrirPrevia(arquivo);
  }
}
async function abrirPastaArquivo(arquivo, status) {
  try {
    const r = await fetch("/api/projetos/abrir-pasta", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-agente-local": "1" },
      body: JSON.stringify({ nome: arquivo.nome }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(erroAmigavel(r.status, j));
    if (status) status.textContent = j.texto || "Pasta aberta.";
  } catch (e) { if (status) status.textContent = e.message; }
}
async function copiarCaminho(arquivo, status) {
  try {
    await navigator.clipboard.writeText(arquivo.caminho || arquivo.nome);
    if (status) status.textContent = "Caminho copiado.";
  } catch {
    if (status) status.textContent = arquivo.caminho || arquivo.nome;
  }
}
$("#btn-previa-fechar")?.addEventListener("click", fecharPrevia);
$("#btn-previa-recarregar")?.addEventListener("click", () => { if (previaArquivo) abrirPrevia(previaArquivo); });
$("#btn-previa-pasta")?.addEventListener("click", () => {
  if (previaArquivo) abrirPastaArquivo(previaArquivo, $("#previa-status"));
});
$("#btn-previa-copiar")?.addEventListener("click", () => {
  if (previaArquivo) copiarCaminho(previaArquivo, $("#previa-status"));
});
for (const [btnSel, celular] of [["#btn-previa-pc", false], ["#btn-previa-celular", true]]) {
  $(btnSel)?.addEventListener("click", () => {
    $("#previa-moldura")?.classList.toggle("celular", celular);
    $("#btn-previa-pc").setAttribute("aria-pressed", String(!celular));
    $("#btn-previa-celular").setAttribute("aria-pressed", String(celular));
  });
}

async function progContinuar(chamada) {
  progTrabalhando = true;
  $("#btn-prog-enviar").disabled = true;
  $("#btn-prog-parar").hidden = false;
  const pensando = progBalao("assistant", "Trabalhando… (pode demorar um pouco, o cérebro é local)");
  try {
    const r = await chamada();
    pensando.remove();
    if (r.tipo === "aprovacao") {
      mostrarAprovacaoProg(r.aprovacao);
    } else {
      progBalao("assistant", r.texto || "(sem resposta)");
      mostrarResultadoProg(r.arquivos);
      if ($("#voz-prog").checked && r.texto) falarTexto(r.texto);
    }
  } catch (err) {
    pensando.remove();
    progBalao("erro", err.message);
  } finally {
    progTrabalhando = false;
    $("#btn-prog-enviar").disabled = false;
    $("#btn-prog-parar").hidden = true;
    recarregarHistoricoProg();
    atualizarStatus();
  }
}

$("#prog-entrada").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    $("#form-prog").requestSubmit();
  }
});

$("#form-prog").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (progTrabalhando) return;
  const campo = $("#prog-entrada");
  const pedido = campo.value.trim();
  if (!pedido) return;
  if (estado.modoLive) {
    progBalao("erro", "Modo live/jogo ligado: o cérebro está pausado para liberar a placa de vídeo. Desligue o modo no topo para programar.");
    return;
  }
  campo.value = "";
  progBalao("user", pedido);
  await progContinuar(() => api("/api/programacao", { method: "POST", body: { pedido, anexo: anexoParaEnviar("prog") } }));
});

$("#btn-prog-parar").addEventListener("click", async () => {
  try {
    const r = await api("/api/programacao/parar", { method: "POST", body: {} });
    progBalao("assistant", r.texto || "Parei.");
    document.querySelectorAll(".aprovacao-prog button").forEach((b) => { b.disabled = true; });
  } catch (err) { progBalao("erro", err.message); }
  recarregarHistoricoProg();
});

$("#btn-prog-limpar-historico").addEventListener("click", async () => {
  if (!confirm("Apagar o histórico de ações da aba Programação?")) return;
  await api("/api/programacao/historico", { method: "DELETE" });
  if (estado.programacao) estado.programacao.historicoAcoes = [];
  desenharProgramacao();
});


// ---------- Modo ligação por voz (v0.4.0; robusto na v0.4.2) ----------
// Ele fala, o Moaric ouve, pensa e responde falando. Reconhecimento e voz
// são os do navegador (podem usar serviço externo dele); o cérebro e o
// histórico continuam locais, pelo mesmo /api/chat da conversa escrita.
// v0.4.2: permissão conferida antes, silêncio/interrupção sem erro
// vermelho repetido, retry com espera crescente e limite, pausa com
// caminho claro, não ouve a própria voz e escolha de voz/velocidade.
const lig = {
  ativa: false, estado: "aviso", mudo: false, legendas: true,
  rec: null, ouvindo: false, textoFinal: "", timerPausa: null,
  timerRelogio: null, inicio: 0, abort: null, filaFala: [], falando: false,
  falhasSeguidas: 0, timerRetry: null, escutaPausada: false,
  permissao: null, geracaoEscuta: 0, reiniciosRecentes: [],
};
const LIG_AVISO_CHAVE = "agente-ligacao-aviso-v1";
const LIG_VOZ_CHAVE = "agente-ligacao-voz-v1";
const LIG_VELOCIDADE_CHAVE = "agente-ligacao-velocidade-v1";
const LIG_MAX_FALHAS = 5;
const LIG_ESPERAS = [600, 1200, 2500, 4000, 6000];

function ligEl(id) { return document.querySelector(id); }
function ligLog(evento) {
  // Diagnóstico local sem conteúdo da fala: só o tipo do evento.
  try { console.info("[ligacao]", evento); } catch { /* sem console */ }
}
function ligEstado(estado, texto) {
  lig.estado = estado;
  const caixa = ligEl("#ligacao");
  if (caixa) caixa.dataset.estado = estado;
  const rotulo = ligEl("#ligacao-estado");
  if (rotulo && texto) rotulo.textContent = texto;
  const interromper = ligEl("#btn-ligacao-interromper");
  if (interromper) interromper.hidden = estado !== "falando";
}
function ligErro(texto) {
  // Um aviso só: substitui o anterior, nunca empilha.
  const el = ligEl("#ligacao-erro");
  if (!el) return;
  el.hidden = !texto;
  el.textContent = texto || "";
}
function ligDiag(texto) {
  const el = ligEl("#ligacao-microfone");
  if (!el) return;
  el.hidden = !texto;
  el.textContent = texto || "";
}
function ligLegenda(quem, texto) {
  const caixa = ligEl(quem === "voce" ? "#legenda-voce" : "#legenda-agente");
  const corpo = ligEl(quem === "voce" ? "#legenda-voce-texto" : "#legenda-agente-texto");
  if (!caixa || !corpo) return;
  caixa.hidden = !texto;
  corpo.textContent = texto || "";
}
function ligRelogio() {
  const s = Math.floor((Date.now() - lig.inicio) / 1000);
  const el = ligEl("#ligacao-tempo");
  if (el) el.textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

// ----- escolha de voz e velocidade (salva neste aparelho, sem segredo) -----
function ligVozesDisponiveis() {
  try {
    const vozes = speechSynthesis.getVoices() || [];
    const ptBR = vozes.filter((v) => /^pt[-_]BR/i.test(v.lang || ""));
    if (ptBR.length) return ptBR;
    const pt = vozes.filter((v) => /^pt/i.test(v.lang || ""));
    return pt.length ? pt : vozes;
  } catch { return []; }
}
function ligMelhorVoz() {
  const lista = ligVozesDisponiveis();
  return lista.find((v) => /natural|neural|online/i.test(v.name || "")) || lista[0] || null;
}
function ligNomeVozSalva() {
  try { return localStorage.getItem(LIG_VOZ_CHAVE) || ""; } catch { return ""; }
}
function ligVozEscolhida() {
  const lista = ligVozesDisponiveis();
  const salva = ligNomeVozSalva();
  return lista.find((v) => v.name === salva) || ligMelhorVoz();
}
function ligVelocidade() {
  let v = 1.02;
  try { v = parseFloat(localStorage.getItem(LIG_VELOCIDADE_CHAVE)) || 1.02; } catch { /* padrão */ }
  return Math.min(1.4, Math.max(0.6, v));
}
function ligPreencherVozes() {
  const lista = ligVozesDisponiveis();
  const escolhida = ligVozEscolhida();
  for (const selVel of [ligEl("#ligacao-velocidade"), document.querySelector("#cfg-velocidade")]) {
    if (selVel) selVel.value = String(ligVelocidade());
  }
  for (const sel of [ligEl("#ligacao-voz"), document.querySelector("#cfg-voz-select")]) {
    if (!sel) continue;
    sel.innerHTML = "";
    if (!lista.length) {
      const op = document.createElement("option");
      op.value = ""; op.textContent = "Voz padrão do navegador";
      sel.appendChild(op);
      continue;
    }
    for (const v of lista) {
      const op = document.createElement("option");
      op.value = v.name;
      op.textContent = v.name + (v.lang ? " (" + v.lang + ")" : "");
      if (escolhida && v.name === escolhida.name) op.selected = true;
      sel.appendChild(op);
    }
  }
}
try { speechSynthesis.onvoiceschanged = () => ligPreencherVozes(); } catch { /* sem síntese */ }

// ----- escuta robusta -----
function ligPararReconhecimento() {
  clearTimeout(lig.timerPausa); lig.timerPausa = null;
  clearTimeout(lig.timerRetry); lig.timerRetry = null;
  lig.geracaoEscuta++;
  if (lig.rec) {
    const rec = lig.rec; lig.rec = null; lig.ouvindo = false;
    rec.onresult = rec.onerror = rec.onend = rec.onstart = null;
    try { rec.stop(); } catch { /* já parado */ }
  }
}
function ligPausarEscuta(mensagem) {
  lig.escutaPausada = true;
  ligPararReconhecimento();
  ligEstado("erro", "Escuta pausada");
  ligDiag("Microfone: escuta pausada depois de algumas tentativas.");
  ligErro(mensagem || "");
  const ajuda = ligEl("#ligacao-ajuda");
  if (ajuda) ajuda.hidden = false;
  ligLog("escuta-pausada");
}
function ligAgendarRetry(motivo) {
  if (!lig.ativa || lig.mudo || lig.escutaPausada) return;
  if (lig.estado === "pensando" || lig.estado === "falando") return;
  lig.falhasSeguidas++;
  ligLog("retry-" + motivo + "-" + lig.falhasSeguidas);
  if (lig.falhasSeguidas >= LIG_MAX_FALHAS) {
    ligPausarEscuta(motivo === "network"
      ? "O reconhecimento de voz do navegador falhou algumas vezes seguidas. Confira a internet dele e tente de novo, ou encerre e digite — o Moaric continua no seu PC."
      : "");
    return;
  }
  const espera = LIG_ESPERAS[Math.min(lig.falhasSeguidas - 1, LIG_ESPERAS.length - 1)];
  ligEstado("ouvindo", lig.falhasSeguidas >= 2 ? "Não ouvi, pode repetir?" : "Ouvindo… pode falar");
  ligDiag("Microfone: permitido, tentando ouvir de novo…");
  clearTimeout(lig.timerRetry);
  lig.timerRetry = setTimeout(() => { lig.timerRetry = null; ligOuvir(); }, espera);
}
async function ligOuvir() {
  if (!lig.ativa || lig.mudo || lig.escutaPausada) return;
  if (lig.estado === "pensando" || lig.estado === "falando" || lig.falando) return;
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) {
    ligEstado("erro", "Sem reconhecimento de voz aqui");
    ligDiag("Microfone: este navegador não reconhece voz.");
    ligErro("Este navegador não tem reconhecimento de voz. Use o Edge ou o Chrome para ligar, ou converse por texto.");
    return;
  }
  if (lig.permissao !== "permitido") {
    ligDiag("Microfone: conferindo a permissão…");
    const geracao = lig.geracaoEscuta;
    const permissao = await garantirMicrofone();
    if (!lig.ativa || lig.mudo || geracao !== lig.geracaoEscuta) return;
    if (!permissao.ok) {
      lig.permissao = "negado";
      ligEstado("erro", "Microfone sem permissão");
      ligDiag("Microfone: sem permissão para esta página.");
      ligErro(mensagemErroVoz(permissao.codigo));
      const ajuda = ligEl("#ligacao-ajuda");
      if (ajuda) ajuda.hidden = false;
      ligLog("permissao-" + permissao.codigo);
      return;
    }
    lig.permissao = "permitido";
  }
  ligPararReconhecimento();
  const rec = new R();
  lig.rec = rec;
  rec.lang = "pt-BR";
  rec.continuous = true;
  rec.interimResults = true;
  rec.onstart = () => {
    lig.ouvindo = true;
    if (lig.ativa && !lig.mudo && !lig.escutaPausada) {
      ligEstado("ouvindo", "Ouvindo… pode falar");
      ligDiag("Microfone: permitido e ouvindo.");
      ligErro("");
    }
  };
  rec.onresult = (e) => {
    lig.falhasSeguidas = 0; // ouviu de verdade: zera as tentativas
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const trecho = e.results[i][0].transcript;
      if (e.results[i].isFinal) lig.textoFinal = (lig.textoFinal + " " + trecho).trim();
      else interim += trecho;
    }
    const parcial = (lig.textoFinal + " " + interim).trim();
    if (parcial) ligLegenda("voce", parcial);
    clearTimeout(lig.timerPausa);
    if (lig.textoFinal) {
      // Pausa na fala = fim do turno.
      lig.timerPausa = setTimeout(() => {
        const texto = lig.textoFinal.trim();
        lig.textoFinal = "";
        if (texto && lig.ativa) ligEnviarTurno(texto);
      }, 1400);
    }
  };
  rec.onerror = (e) => {
    lig.ouvindo = false;
    if (!lig.ativa || lig.rec !== rec) return;
    lig.rec = null;
    const codigo = e.error || "desconhecido";
    ligLog("erro-" + codigo);
    if (codigo === "not-allowed" || codigo === "service-not-allowed") {
      lig.permissao = "negado";
      ligEstado("erro", "Microfone sem permissão");
      ligDiag("Microfone: sem permissão para esta página.");
      ligErro(mensagemErroVoz(codigo));
      const ajuda = ligEl("#ligacao-ajuda");
      if (ajuda) ajuda.hidden = false;
    } else if (codigo === "no-speech" || codigo === "aborted" || codigo === "audio-capture") {
      // Silêncio ou escuta interrompida não é erro vermelho: tenta de novo
      // com espera crescente, um aviso só, e pausa depois do limite.
      ligAgendarRetry(codigo);
    } else if (codigo === "network") {
      ligAgendarRetry(codigo);
    } else {
      ligEstado("erro", "Não consegui ouvir agora");
      ligDiag("Microfone: permitido, mas a escuta falhou agora.");
      ligErro(mensagemErroVoz(codigo));
      ligAgendarRetry(codigo);
    }
  };
  rec.onend = () => {
    lig.ouvindo = false;
    if (!lig.ativa || lig.mudo || lig.escutaPausada || lig.rec !== rec) return;
    if (lig.estado !== "ouvindo") return;
    lig.rec = null;
    // Reinício rápido demais em sequência também conta como falha,
    // para nunca entrar em loop de ligar/desligar a escuta.
    const agora = Date.now();
    lig.reiniciosRecentes = lig.reiniciosRecentes.filter((t) => agora - t < 10000);
    lig.reiniciosRecentes.push(agora);
    if (lig.reiniciosRecentes.length > 6) { ligAgendarRetry("reinicios"); return; }
    clearTimeout(lig.timerRetry);
    lig.timerRetry = setTimeout(() => { lig.timerRetry = null; ligOuvir(); }, 350);
  };
  try { rec.start(); } catch { lig.rec = null; ligAgendarRetry("aborted"); }
}
async function ligEnviarTurno(texto) {
  if (!lig.ativa) return;
  ligPararReconhecimento();
  ligEstado("pensando", "Pensando…");
  ligDiag("Microfone: pausado enquanto o Moaric pensa e fala.");
  ligErro("");
  ligLegenda("voce", texto);
  ligLegenda("agente", "");
  const vazio = document.querySelector("#mensagens .vazio");
  if (vazio) vazio.remove();
  balao("user", texto);
  estado.conversa.push({ papel: "user", texto });
  const corpo = balao("assistant", "Pensando…");
  let resposta = "";
  lig.abort = new AbortController();
  try {
    const r = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensagem: texto, ligacao: true }),
      signal: lig.abort.signal,
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      throw new Error(erroAmigavel(r.status, j));
    }
    const leitor = r.body.getReader();
    const decod = new TextDecoder();
    let resto = "";
    while (true) {
      const { done, value } = await leitor.read();
      if (done) break;
      resto += decod.decode(value, { stream: true });
      const linhas = resto.split("\n");
      resto = linhas.pop();
      for (const linha of linhas) {
        if (!linha.trim()) continue;
        const parte = JSON.parse(linha);
        if (parte.tipo === "trecho") {
          resposta += parte.texto;
          corpo.textContent = resposta;
          ligLegenda("agente", resposta);
        } else if (parte.tipo === "erro") {
          throw new Error(parte.mensagem);
        }
      }
    }
    if (!lig.ativa) return;
    if (resposta.trim()) {
      estado.conversa.push({ papel: "assistant", texto: resposta });
      ligFalar(resposta);
    } else {
      corpo.textContent = "(sem resposta)";
      ligEstado("ouvindo", "Ouvindo… pode falar");
      ligOuvir();
    }
  } catch (err) {
    if (!lig.ativa) return;
    if (err.name === "AbortError") {
      corpo.textContent = (resposta || "") + "\n\n[resposta interrompida]";
      if (resposta.trim()) estado.conversa.push({ papel: "assistant", texto: resposta });
      ligEstado("ouvindo", "Ouvindo… pode falar");
      ligOuvir();
    } else {
      corpo.closest(".msg").className = "msg erro";
      corpo.textContent = err.message;
      ligEstado("erro", "Não consegui responder agora");
      ligErro(err.message + " Você pode tentar falar de novo ou encerrar a ligação.");
      setTimeout(() => { if (lig.ativa && lig.estado === "erro" && !lig.escutaPausada) { ligEstado("ouvindo", "Ouvindo… pode falar"); ligOuvir(); } }, 2500);
    }
  } finally {
    lig.abort = null;
    atualizarStatus();
  }
}
function ligFalar(texto) {
  // Não ouve a própria voz: escuta desligada enquanto ele fala.
  ligPararReconhecimento();
  const limpo = String(texto).replace(/[*_#>`]/g, "").slice(0, 2000);
  const frases = limpo.match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) || [limpo];
  lig.filaFala = frases.map((f) => f.trim()).filter(Boolean);
  ligEstado("falando", "Falando…");
  ligDiag("Microfone: pausado enquanto o Moaric fala.");
  ligProximaFrase();
}
function ligProximaFrase() {
  if (!lig.ativa) return;
  const frase = lig.filaFala.shift();
  if (!frase) {
    lig.falando = false;
    ligEstado(lig.mudo ? "mudo" : "ouvindo", lig.mudo ? "Microfone silenciado" : "Ouvindo… pode falar");
    ligOuvir();
    return;
  }
  try {
    const u = new SpeechSynthesisUtterance(frase);
    u.lang = "pt-BR";
    const voz = ligVozEscolhida();
    if (voz) u.voice = voz;
    u.rate = ligVelocidade();
    lig.falando = true;
    u.onend = () => { if (lig.ativa && lig.estado === "falando") ligProximaFrase(); };
    u.onerror = () => { if (lig.ativa && lig.estado === "falando") ligProximaFrase(); };
    speechSynthesis.speak(u);
  } catch {
    lig.filaFala = [];
    lig.falando = false;
    ligEstado("ouvindo", "Ouvindo… pode falar");
    ligOuvir();
  }
}
function ligInterromperFala() {
  lig.filaFala = [];
  lig.falando = false;
  try { speechSynthesis.cancel(); } catch { /* sem síntese */ }
  if (lig.ativa) {
    ligEstado(lig.mudo ? "mudo" : "ouvindo", lig.mudo ? "Microfone silenciado" : "Ouvindo… pode falar");
    ligOuvir();
  }
}
function ligComecar() {
  lig.ativa = true;
  lig.mudo = false;
  lig.textoFinal = "";
  lig.falhasSeguidas = 0;
  lig.escutaPausada = false;
  lig.permissao = null;
  lig.reiniciosRecentes = [];
  lig.inicio = Date.now();
  ligEl("#ligacao-aviso").hidden = true;
  ligEl("#ligacao-controles").hidden = false;
  ligEl("#ligacao-tempo").hidden = false;
  const ajuda = ligEl("#ligacao-ajuda"); if (ajuda) ajuda.hidden = true;
  const opcoes = ligEl("#ligacao-voz-opcoes"); if (opcoes) opcoes.hidden = true;
  ligErro("");
  ligDiag("Microfone: conferindo a permissão…");
  ligLegenda("voce", "");
  ligLegenda("agente", "");
  ligRelogio();
  clearInterval(lig.timerRelogio);
  lig.timerRelogio = setInterval(ligRelogio, 1000);
  try { speechSynthesis.getVoices(); } catch { /* vozes carregam depois */ }
  ligPreencherVozes();
  ligEstado("ouvindo", "Ouvindo… pode falar");
  ligOuvir();
  ligEl("#btn-ligacao-encerrar")?.focus();
}
function ligAbrir() {
  if (estado.modoLive) {
    balao("erro", "Modo live/jogo ligado: o cérebro está pausado para liberar a placa de vídeo. Desligue o modo no botão do topo para ligar.", "erro");
    return;
  }
  if (gerando) {
    balao("erro", "O Moaric já está respondendo por texto. Espere terminar ou aperte Parar para ligar.", "erro");
    return;
  }
  const caixa = ligEl("#ligacao");
  caixa.hidden = false;
  document.body.classList.add("ligacao-aberta");
  let jaViuAviso = false;
  try { jaViuAviso = localStorage.getItem(LIG_AVISO_CHAVE) === "1"; } catch { /* sem armazenamento */ }
  if (jaViuAviso) {
    ligComecar();
  } else {
    lig.ativa = false;
    ligEstado("aviso", "Ligação por voz");
    ligEl("#ligacao-aviso").hidden = false;
    ligEl("#ligacao-controles").hidden = true;
    ligEl("#ligacao-tempo").hidden = true;
    ligErro("");
    ligDiag("");
    ligEl("#btn-ligacao-comecar")?.focus();
  }
}
function ligEncerrar() {
  lig.ativa = false;
  ligPararReconhecimento();
  lig.filaFala = [];
  lig.falando = false;
  lig.escutaPausada = false;
  lig.falhasSeguidas = 0;
  try { speechSynthesis.cancel(); } catch { /* sem síntese */ }
  if (lig.abort) { try { lig.abort.abort(); } catch { /* já encerrado */ } lig.abort = null; }
  clearInterval(lig.timerRelogio); lig.timerRelogio = null;
  clearTimeout(lig.timerPausa); lig.timerPausa = null;
  clearTimeout(lig.timerRetry); lig.timerRetry = null;
  lig.textoFinal = "";
  lig.mudo = false;
  const mudo = ligEl("#btn-ligacao-mudo");
  if (mudo) { mudo.setAttribute("aria-pressed", "false"); mudo.classList.remove("ativo"); }
  const rotulo = ligEl("#btn-ligacao-mudo-rotulo");
  if (rotulo) rotulo.textContent = "Mudo";
  const ajuda = ligEl("#ligacao-ajuda"); if (ajuda) ajuda.hidden = true;
  const opcoes = ligEl("#ligacao-voz-opcoes"); if (opcoes) opcoes.hidden = true;
  ligErro("");
  ligDiag("");
  ligEl("#ligacao").hidden = true;
  document.body.classList.remove("ligacao-aberta");
  ligEstado("aviso", "Ligação por voz");
  atualizarStatus();
  ligEl("#btn-ligar")?.focus();
}
ligEl("#btn-ligar")?.addEventListener("click", ligAbrir);
ligEl("#btn-ligacao-comecar")?.addEventListener("click", () => {
  try { localStorage.setItem(LIG_AVISO_CHAVE, "1"); } catch { /* segue sem guardar */ }
  ligComecar();
});
ligEl("#btn-ligacao-agora-nao")?.addEventListener("click", ligEncerrar);
ligEl("#btn-ligacao-encerrar")?.addEventListener("click", ligEncerrar);
ligEl("#btn-ligacao-interromper")?.addEventListener("click", ligInterromperFala);
ligEl("#btn-ligacao-tentar")?.addEventListener("click", () => {
  lig.falhasSeguidas = 0;
  lig.escutaPausada = false;
  lig.permissao = null; // confere a permissão de novo
  lig.reiniciosRecentes = [];
  const ajuda = ligEl("#ligacao-ajuda"); if (ajuda) ajuda.hidden = true;
  ligErro("");
  ligEstado("ouvindo", "Ouvindo… pode falar");
  ligOuvir();
});
ligEl("#btn-ligacao-voz")?.addEventListener("click", () => {
  const opcoes = ligEl("#ligacao-voz-opcoes");
  if (!opcoes) return;
  opcoes.hidden = !opcoes.hidden;
  ligEl("#btn-ligacao-voz").setAttribute("aria-pressed", String(!opcoes.hidden));
  if (!opcoes.hidden) ligPreencherVozes();
});
ligEl("#ligacao-voz")?.addEventListener("change", (e) => {
  try { localStorage.setItem(LIG_VOZ_CHAVE, e.target.value); } catch { /* segue sem guardar */ }
});
ligEl("#ligacao-velocidade")?.addEventListener("change", (e) => {
  try { localStorage.setItem(LIG_VELOCIDADE_CHAVE, e.target.value); } catch { /* segue sem guardar */ }
});
ligEl("#btn-ligacao-voz-testar")?.addEventListener("click", () => {
  if (!lig.ativa) return;
  ligFalar("Oi, Marcio. Esta é a voz escolhida para a nossa ligação.");
});
ligEl("#btn-ligacao-mudo")?.addEventListener("click", () => {
  if (lig.estado === "falando") { ligInterromperFala(); return; }
  lig.mudo = !lig.mudo;
  const btn = ligEl("#btn-ligacao-mudo");
  btn.setAttribute("aria-pressed", String(lig.mudo));
  btn.classList.toggle("ativo", lig.mudo);
  btn.setAttribute("aria-label", lig.mudo ? "Ligar o microfone" : "Silenciar microfone");
  ligEl("#btn-ligacao-mudo-rotulo").textContent = lig.mudo ? "Desmutar" : "Mudo";
  if (lig.mudo) {
    lig.textoFinal = "";
    ligPararReconhecimento();
    ligDiag("Microfone: silenciado por você.");
    if (lig.estado !== "pensando") ligEstado("mudo", "Microfone silenciado");
  } else if (lig.estado !== "pensando" && !lig.escutaPausada) {
    ligEstado("ouvindo", "Ouvindo… pode falar");
    ligOuvir();
  }
});
ligEl("#btn-ligacao-legendas")?.addEventListener("click", () => {
  lig.legendas = !lig.legendas;
  ligEl("#ligacao-legendas").hidden = !lig.legendas;
  const btn = ligEl("#btn-ligacao-legendas");
  btn.setAttribute("aria-pressed", String(lig.legendas));
  btn.classList.toggle("inativo", !lig.legendas);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !ligEl("#ligacao").hidden) ligEncerrar();
});


// ---------- início ----------
(async () => {
  try {
    estado = await api("/api/estado");
  } catch {
    balao("erro", "Não consegui carregar os dados do app. Feche esta janela e abra de novo pelo atalho Moaric.", "erro");
  }
  desenharModoLive();
  desenharConversa();
  desenharTarefas();
  desenharMemoria();
  desenharAprovacoes();
  desenharGaleria();
  desenharReferencia();
  atualizarStatus();
  atualizarStatusComfy();
  setInterval(atualizarStatus, 15000);
  setInterval(atualizarStatusComfy, 4000);
})();

// ---------- v0.3.1: encerrar limpo pelo botão ----------
document.querySelector("#btn-encerrar")?.addEventListener("click", async () => {
  if (!confirm("Encerrar o Moaric agora?\n\nSuas conversas, memória, tarefas e imagens ficam salvas. Para abrir de novo, clique no atalho Moaric.")) return;
  try {
    await fetch("/api/encerrar", { method: "POST", headers: { "Content-Type": "application/json", "x-agente-local": "1" }, body: "{}" });
  } catch { /* o servidor pode fechar antes de responder; é o esperado */ }
  const tela = document.createElement("div");
  tela.className = "tela-encerrado";
  tela.innerHTML = '<div class="caixa"><h2>Moaric encerrado</h2><p>Tudo salvo. Pode fechar esta janela.</p><p>Para abrir de novo, clique no atalho <strong>Moaric</strong> na área de trabalho.</p></div>';
  document.body.append(tela);
});

// ---------- atualização segura (v0.4.1): nunca tela nova com motor antigo ----------
// v0.4.15 — notificação visual no padrão Bola no Chão (regra de 02/01/2027):
// selo no menu quando há versão nova, cartão com novidades e botão Atualizar,
// selo verde "tudo atualizado" quando está em dia, e tela/rodando/disco sempre
// coerentes. Depois de atualizar por baixo, a tela se recarrega sozinha
// (se ele estiver digitando ou gerando, espera e mostra o botão).
let versaoServidor = null;
let otaConferido = false;
let recarregarTimer = null;
function compararVersoesTela(a, b) {
  const pa = String(a).split(".").map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}
function mostrarAvisoAtualizacao() {
  const aviso = $("#aviso-atualizacao");
  if (aviso) aviso.hidden = false;
}
// estadoVisual: "nova" (selo laranja 1), "ok" (selo verde ✓) ou "neutro".
function mostrarSeloAtualizacao(estadoVisual, versao) {
  for (const [badgeSel, seloSel] of [["#badge-atualizacao", "#selo-atualizado"],
                                     ["#badge-cfg-atualizacao", "#selo-cfg-atualizado"]]) {
    const badge = $(badgeSel), selo = $(seloSel);
    if (badge) {
      badge.hidden = estadoVisual !== "nova";
      if (versao) badge.title = "Atualização disponível: v" + versao;
    }
    if (selo) {
      selo.hidden = estadoVisual !== "ok";
      if (versao) selo.title = "Tudo atualizado — v" + versao;
    }
  }
}
function mostrarPilulaAtualizacao(classe, texto) {
  const pilula = $("#cfg-atualizacao-pilula");
  if (!pilula) return;
  pilula.className = "cfg-pilula-atualizacao" + (classe ? " " + classe : "");
  pilula.textContent = texto;
}
function telaOcupadaParaRecarregar() {
  if (gerando) return true;
  return [...document.querySelectorAll("textarea, input[type='text'], input[type='search']")]
    .some((el) => el.value && el.value.trim());
}
// Tabela de Atualizações sempre com dados frescos e coerentes entre si.
function sincronizarVersoesNaTela(rodando, disco) {
  if (rodando) estado.versao = rodando;
  if (disco) estado.versaoDisco = disco;
  const por = (id, valor) => { const el = $(id); if (el && valor) el.textContent = valor; };
  por("#cfg-versao-tela", "v" + VERSAO_TELA);
  por("#cfg-versao-servidor", estado.versao ? "v" + estado.versao : "");
  por("#cfg-versao-disco", estado.versaoDisco ? "v" + estado.versaoDisco : "");
  por("#cfg-sobre-versao", "v" + (estado.versao || VERSAO_TELA));
  const estadoEl = $("#cfg-atualizacao-estado");
  if (estadoEl) {
    if (estado.versaoDisco && compararVersoesTela(estado.versaoDisco, estado.versao || VERSAO_TELA) > 0) {
      estadoEl.textContent = "Atualização pronta — aplica sozinha quando ficar livre, ou pelo Reiniciar agora no topo.";
    } else if (estado.versao && compararVersoesTela(estado.versao, VERSAO_TELA) > 0) {
      estadoEl.textContent = "Atualizou para a v" + estado.versao + " — recarregando a tela para acompanhar.";
    } else if (estado.versao && compararVersoesTela(estado.versao, VERSAO_TELA) < 0) {
      estadoEl.textContent = "A tela é mais nova que o motor rodando — reinicie o Moaric para aplicar.";
    } else {
      estadoEl.textContent = "Tudo atualizado.";
    }
  }
}
function agendarRecarregarTela(versaoNova) {
  const aviso = $("#aviso-atualizacao");
  const texto = $("#aviso-atualizacao-texto");
  const btn = $("#btn-reiniciar-agora");
  if (aviso) aviso.hidden = false;
  if (telaOcupadaParaRecarregar()) {
    if (texto) texto.textContent = "O Moaric atualizou para a v" + versaoNova +
      ". Termine o que está escrevendo e toque em Atualizar tela — nada se perde.";
    if (btn) { btn.hidden = false; btn.disabled = false; btn.textContent = "Atualizar tela"; btn.dataset.acao = "recarregar"; }
    return;
  }
  if (texto) texto.textContent = "O Moaric atualizou para a v" + versaoNova + " — recarregando a tela sozinho…";
  if (btn) btn.hidden = true;
  if (recarregarTimer) return;
  recarregarTimer = setTimeout(() => {
    recarregarTimer = null;
    if (telaOcupadaParaRecarregar()) { agendarRecarregarTela(versaoNova); return; }
    location.reload();
  }, 1800);
}
async function conferirVersao() {
  try {
    const r = await fetch("/api/saude", { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json().catch(() => ({}));
    versaoServidor = j.versao || null;
    const aviso = $("#aviso-atualizacao");
    const texto = $("#aviso-atualizacao-texto");
    const btn = $("#btn-reiniciar-agora");
    if (!aviso || !versaoServidor) return;
    sincronizarVersoesNaTela(j.versao, j.versaoDisco);
    if (compararVersoesTela(versaoServidor, VERSAO_TELA) > 0) {
      // Atualizou por baixo (automático): a tela acompanha sozinha.
      mostrarSeloAtualizacao("ok", versaoServidor);
      agendarRecarregarTela(versaoServidor);
    } else if (compararVersoesTela(versaoServidor, VERSAO_TELA) < 0 || j.atualizacaoPendente) {
      if (texto) texto.textContent = j.ocupado
        ? "Atualização pronta — ela se aplica sozinha quando o Moaric ficar livre, ou reinicie agora."
        : "Atualização pronta — reinicie o Moaric para aplicar. Seus dados ficam salvos.";
      if (btn) { btn.hidden = false; btn.disabled = false; btn.textContent = "Reiniciar agora"; btn.dataset.acao = "reiniciar"; }
      aviso.hidden = false;
      mostrarSeloAtualizacao("nova", j.versaoDisco || VERSAO_TELA);
    } else {
      aviso.hidden = true;
      if (btn) btn.hidden = false;
      // Selo verde só depois de conferir o canal (senão é chute).
      if (otaConferido && !otaInfo?.disponivel && !otaInfo?.erro) {
        mostrarSeloAtualizacao("ok", versaoServidor);
      }
    }
  } catch { /* servidor reiniciando; a próxima conferência resolve */ }
}
async function esperarVoltarERecarregar(versaoAlvo = null) {
  for (let i = 0; i < 60; i++) {
    await new Promise((res) => setTimeout(res, 1000));
    try {
      const r = await fetch("/api/saude", { cache: "no-store" });
      if (r.ok) {
        const j = await r.json().catch(() => ({}));
        if (j.versao && (versaoAlvo ? j.versao === versaoAlvo : compararVersoesTela(j.versao, VERSAO_TELA) >= 0)) {
          location.reload();
          return;
        }
      }
    } catch { /* ainda subindo */ }
  }
}
document.querySelector("#btn-reiniciar-agora")?.addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  if (btn.dataset.acao === "recarregar") { location.reload(); return; }
  btn.disabled = true;
  btn.textContent = "Reiniciando…";
  const texto = $("#aviso-atualizacao-texto");
  try {
    const r = await fetch("/api/reiniciar", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-agente-local": "1" },
      body: "{}",
    });
    if (r.ok) {
      if (texto) texto.textContent = "Reiniciando o Moaric para aplicar a atualização…";
      esperarVoltarERecarregar();
      return;
    }
    const j = await r.json().catch(() => ({}));
    if (r.status === 409) {
      if (texto) texto.textContent = erroAmigavel(r.status, j);
      btn.disabled = false; btn.textContent = "Reiniciar agora";
      return;
    }
    throw new Error("sem-rota-reiniciar");
  } catch {
    // Servidor anterior à v0.4.1: não conhece /api/reiniciar. Encerra pelo
    // caminho que ele conhece e pede um clique no atalho, sem jargão.
    try {
      await fetch("/api/encerrar", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-agente-local": "1" },
        body: "{}",
      });
    } catch { /* pode fechar antes de responder; é o esperado */ }
    if (texto) texto.textContent =
      "Pronto, encerrei a versão anterior. Clique no atalho Moaric na área de trabalho para abrir já atualizado — esta tela se recarrega sozinha quando ele voltar.";
    btn.textContent = "Aguardando…";
    esperarVoltarERecarregar();
  }
});
conferirVersao();
setInterval(conferirVersao, 10000);
window.addEventListener("focus", conferirVersao);

// ---------- seletor de formato compacto (v0.4.4) ----------
(() => {
  const raiz = document.querySelector("#seletor-formato");
  const botao = document.querySelector("#formato-botao");
  const lista = document.querySelector("#formato-lista");
  if (!raiz || !botao || !lista) return;
  const itens = [...lista.querySelectorAll(".formato-item")];
  const radios = itens.map((item) => item.querySelector('input[name="criar-formato"]'));
  const nome = document.querySelector("#formato-escolhido-nome");
  const prop = document.querySelector("#formato-escolhido-proporcao");
  const ret = document.querySelector("#formato-escolhido-retangulo");
  const visiveis = () => itens.filter((item) => !item.hidden && !item.querySelector("input").disabled);
  function sincronizar() {
    const original = document.querySelector("#formato-original");
    const itemOriginal = lista.querySelector('[data-formato-item="original"]');
    if (original && itemOriginal) itemOriginal.hidden = original.disabled;
    const marcado = radios.find((radio) => radio.checked && !radio.disabled) || radios[0];
    if (marcado && !marcado.checked) marcado.checked = true;
    itens.forEach((item) => item.setAttribute("aria-selected", String(item.querySelector("input") === marcado)));
    const item = marcado?.closest(".formato-item");
    if (!item) return;
    nome.textContent = item.querySelector(".formato-nome").textContent;
    prop.textContent = item.querySelector(".formato-proporcao").textContent;
    const mini = item.querySelector(".formato-retangulo");
    ret.style.width = mini.style.width || "22px";
    ret.style.height = mini.style.height || "22px";
    ret.style.maxWidth = "28px"; ret.style.maxHeight = "28px";
  }
  function fechar(devolverFoco = false) {
    lista.hidden = true;
    botao.setAttribute("aria-expanded", "false");
    if (devolverFoco) botao.focus();
  }
  function abrir(focoNoMarcado = true) {
    sincronizar();
    lista.hidden = false;
    botao.setAttribute("aria-expanded", "true");
    if (focoNoMarcado) {
      const alvo = visiveis().find((item) => item.querySelector("input").checked) || visiveis()[0];
      alvo?.focus();
    }
  }
  function escolher(item) {
    const radio = item?.querySelector("input");
    if (!radio || radio.disabled) return;
    radio.checked = true;
    radio.dispatchEvent(new Event("change", { bubbles: true }));
    sincronizar();
    fechar(true);
  }
  botao.addEventListener("click", () => lista.hidden ? abrir() : fechar());
  botao.addEventListener("keydown", (e) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); abrir(); }
  });
  itens.forEach((item) => {
    item.addEventListener("click", (e) => { e.preventDefault(); escolher(item); });
    item.addEventListener("keydown", (e) => {
      const listaVisivel = visiveis(); const i = listaVisivel.indexOf(item);
      if (e.key === "Escape") { e.preventDefault(); fechar(true); }
      else if (e.key === "Tab") fechar();
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolher(item); }
      else if (e.key === "ArrowDown") { e.preventDefault(); listaVisivel[(i + 1) % listaVisivel.length]?.focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); listaVisivel[(i - 1 + listaVisivel.length) % listaVisivel.length]?.focus(); }
      else if (e.key === "Home") { e.preventDefault(); listaVisivel[0]?.focus(); }
      else if (e.key === "End") { e.preventDefault(); listaVisivel.at(-1)?.focus(); }
    });
  });
  radios.forEach((radio) => radio.addEventListener("change", sincronizar));
  document.addEventListener("click", (e) => { if (!lista.hidden && !raiz.contains(e.target)) fechar(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lista.hidden) fechar(true); });
  const original = document.querySelector("#formato-original");
  if (original) new MutationObserver(sincronizar).observe(original, { attributes: true, attributeFilter: ["disabled", "checked"] });
  sincronizar();
})();



// ---------- anexo padronizado (v0.4.6) ----------
const anexos = { chat: null, prog: null, pesquisa: null };
function anexoParaEnviar(ctx) {
  const a = anexos[ctx]; if (!a) return undefined;
  const envio = { nome: a.nome, ...(a.texto ? { texto: a.texto } : {}), ...(a.imagemBase64 ? { imagemBase64: a.imagemBase64 } : {}) };
  anexos[ctx] = null; desenharAnexo(ctx);
  return envio;
}
function desenharAnexo(ctx) {
  const chip = $("#anexo-chip-" + ctx); if (!chip) return;
  const a = anexos[ctx];
  chip.hidden = !a; chip.innerHTML = "";
  if (!a) return;
  if (a.previa) { const img = document.createElement("img"); img.src = a.previa; img.alt = "Prévia do anexo"; chip.appendChild(img); }
  const txt = document.createElement("span"); txt.className = "anexo-chip-texto";
  txt.innerHTML = `<strong>${escapar(a.nome)}</strong><small>${a.tipo === "imagem" ? "Imagem anexada" : "Arquivo de texto anexado"} · fica no seu PC</small>`;
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "composer-remover";
  btn.setAttribute("aria-label", "Remover anexo"); btn.title = "Remover anexo"; btn.textContent = "×";
  btn.addEventListener("click", () => { anexos[ctx] = null; desenharAnexo(ctx); });
  chip.append(txt, btn);
}
async function lerAnexo(ctx, arquivo) {
  if (!arquivo) return;
  const nome = arquivo.name.split(/[\\/]/).pop();
  if (/(^|\.)env($|\.)|secret|token|credential|\.(key|pem|pfx)$/i.test(nome)) { alert("Arquivo sensível bloqueado: senha, chave ou token nunca é anexado."); return; }
  if (arquivo.size > 4_500_000) { alert("Arquivo grande demais (máximo cerca de 4 MB)."); return; }
  if (/^image\/(png|jpeg|webp)$/.test(arquivo.type)) {
    const dataUrl = await new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = erro; r.readAsDataURL(arquivo); });
    anexos[ctx] = { nome, tipo: "imagem", previa: dataUrl, imagemBase64: String(dataUrl).split(",")[1] || "" };
  } else if (/\.(txt|md|csv|json|js|mjs|ts|html|css|py|ps1|log|xml|yml|yaml)$/i.test(nome)) {
    anexos[ctx] = { nome, tipo: "texto", texto: (await arquivo.text()).slice(0, 60000) };
  } else { alert("Tipo não aceito. Anexe imagem (PNG/JPG/WebP) ou arquivo de texto/código."); return; }
  desenharAnexo(ctx);
}
for (const [ctx, btn] of [["chat","#btn-anexar-chat"],["prog","#btn-anexar-prog"],["pesquisa","#btn-anexar-pesquisa"]]) {
  const input = $("#anexo-arquivo-" + ctx);
  $(btn)?.addEventListener("click", () => input?.click());
  input?.addEventListener("change", () => { lerAnexo(ctx, input.files[0]); input.value = ""; });
}
// Galeria recolhida por padrão (v0.4.10): abre no botãozinho; imagem nova
// abre a seção e destaca a recém-criada, sem poluir a tela de Criar.
function abrirGaleria(destacarNova) {
  const caixa = $("#galeria-caixa"); const btn = $("#btn-galeria");
  if (!caixa || !btn) return;
  caixa.hidden = false; btn.setAttribute("aria-expanded", "true");
  if (destacarNova) {
    const primeira = caixa.querySelector(".cartao-imagem");
    if (primeira) {
      primeira.classList.add("nova");
      primeira.scrollIntoView({ block: "nearest" });
      setTimeout(() => primeira.classList.remove("nova"), 4000);
    }
  }
}
$("#btn-galeria")?.addEventListener("click", () => {
  const caixa = $("#galeria-caixa"); const btn = $("#btn-galeria");
  const abrir = caixa.hidden;
  caixa.hidden = !abrir; btn.setAttribute("aria-expanded", String(abrir));
  if (abrir) caixa.scrollIntoView({ block: "nearest" });
});

// Histórico oculto por padrão: só abre no botãozinho discreto.
for (const [btn, caixa] of [["#btn-prog-historico","#prog-historico-caixa"],["#btn-pesquisa-historico","#pesquisa-historico-caixa"]]) {
  $(btn)?.addEventListener("click", () => {
    const el = $(caixa); const abrir = el.hidden;
    el.hidden = !abrir; $(btn).setAttribute("aria-expanded", String(abrir));
    if (abrir) el.scrollIntoView({ block: "nearest" });
  });
}

// ---------- Configurações (v0.4.8): aparência, voz, privacidade/memória,
// permissões, armazenamento/backup, atualizações e sobre ----------
// Paletas sólidas comuns em aplicativos. A padrão é a Moaric Azul (MGM);
// as demais seguem disponíveis em Aparência, como na v0.4.7.
const CFG_PALETAS = [
  { id: "moaric-azul", nome: "Moaric Azul", desc: "A oficial: azul MGM, ciano e núcleo laranja.", primaria: "#2563eb", acento: "#f97316", fundo: "#050d1f" },
  { id: "rota-aprovada", nome: "Rota Aprovada", desc: "A original: carmim e areia luminosa.", primaria: "#d61c4e", acento: "#ffd166", fundo: "#17060d" },
  { id: "carmim-profundo", nome: "Carmim Profundo", desc: "Variação da base, vinho fechado e areia suave.", primaria: "#be123c", acento: "#fde68a", fundo: "#140409" },
  { id: "coral-areia", nome: "Coral e Areia", desc: "Coral quente, alegre sem gritar.", primaria: "#c2410c", acento: "#ffd166", fundo: "#180a05" },
  { id: "dourada", nome: "Dourada", desc: "Âmbar sólido com toque carmim.", primaria: "#b45309", acento: "#fda4af", fundo: "#171006" },
  { id: "violeta-areia", nome: "Violeta e Areia", desc: "Violeta de aplicativo com areia.", primaria: "#7c3aed", acento: "#ffd166", fundo: "#12071f" },
  { id: "verde-areia", nome: "Verde e Areia", desc: "Verde sólido e calmo com areia.", primaria: "#047857", acento: "#ffd166", fundo: "#04150f" },
  { id: "azul-areia", nome: "Azul e Areia", desc: "Azul clássico de aplicativo com areia.", primaria: "#1d4ed8", acento: "#ffd166", fundo: "#050d1f" },
  { id: "grafite-areia", nome: "Grafite e Areia", desc: "Neutro sólido, só a areia acende.", primaria: "#4b5563", acento: "#ffd166", fundo: "#101114" },
];
const CFG_APARENCIA_CHAVE = "agente-aparencia-v1";
function cfgAparenciaSalva() {
  let salvo = {};
  try { salvo = JSON.parse(localStorage.getItem(CFG_APARENCIA_CHAVE) || "{}"); } catch { /* padrão */ }
  return {
    modo: ["sistema", "claro", "escuro"].includes(salvo.modo) ? salvo.modo : "sistema",
    paleta: CFG_PALETAS.some((p) => p.id === salvo.paleta) ? salvo.paleta : "moaric-azul",
  };
}
function cfgAplicarAparencia(modo, paleta, salvar = false) {
  const raiz = document.documentElement;
  const escuro = modo === "escuro" ||
    (modo === "sistema" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  raiz.dataset.modo = modo;
  raiz.dataset.paleta = paleta;
  raiz.dataset.temaResolvido = escuro ? "dark" : "light";
  const fundo = getComputedStyle(raiz).getPropertyValue("--fundo").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", fundo || "#050d1f");
  document.querySelectorAll('input[name="cfg-modo"]').forEach((r) => { r.checked = r.value === modo; });
  document.querySelectorAll(".cfg-paleta").forEach((card) => {
    card.setAttribute("aria-checked", String(card.dataset.paleta === paleta));
  });
  if (salvar) {
    try { localStorage.setItem(CFG_APARENCIA_CHAVE, JSON.stringify({ modo, paleta, moaric: 1 })); } catch { /* segue sem guardar */ }
    const nome = CFG_PALETAS.find((p) => p.id === paleta)?.nome || paleta;
    const modoTexto = modo === "sistema" ? "seguindo o sistema" : modo;
    const status = $("#cfg-aparencia-status");
    if (status) status.textContent = `✓ Salvo neste aparelho: ${nome}, modo ${modoTexto}.`;
  }
}
function cfgMontarPaletas() {
  const grade = $("#cfg-paletas");
  if (!grade) return;
  grade.innerHTML = "";
  for (const p of CFG_PALETAS) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "cfg-paleta";
    card.dataset.paleta = p.id;
    card.setAttribute("role", "radio");
    card.setAttribute("aria-checked", "false");
    card.setAttribute("aria-label", `Paleta ${p.nome}. ${p.desc}`);
    card.innerHTML = `
      <span class="cfg-paleta-amostra" style="background:${p.fundo}" aria-hidden="true">
        <span class="barra-primaria" style="background:${p.primaria}"></span>
        <span class="barra-acento" style="background:${p.acento}"></span>
        <span class="ponto-logo" style="border-color:${p.acento};background:${p.acento}"></span>
      </span>
      <span class="cfg-paleta-nome">${escapar(p.nome)}</span>
      <span class="cfg-paleta-desc">${escapar(p.desc)}</span>
      <span class="cfg-paleta-check" aria-hidden="true">✓</span>`;
    const previa = () => {
      const atual = cfgAparenciaSalva();
      cfgAplicarAparencia(atual.modo, p.id, false);
    };
    card.addEventListener("mouseenter", previa);
    card.addEventListener("focus", previa);
    card.addEventListener("click", () => {
      const atual = cfgAparenciaSalva();
      cfgAplicarAparencia(atual.modo, p.id, true);
    });
    grade.appendChild(card);
  }
  const restaurar = () => {
    const atual = cfgAparenciaSalva();
    cfgAplicarAparencia(atual.modo, atual.paleta, false);
  };
  grade.addEventListener("mouseleave", restaurar);
  grade.addEventListener("focusout", (e) => { if (!grade.contains(e.relatedTarget)) restaurar(); });
}
async function preencherConfiguracoes(buscarFresco = true) {
  const cfg = estado.configuracoes || {};
  const por = (id, valor) => { const el = $(id); if (el && valor) el.textContent = valor; };
  por("#cfg-pasta-app", cfg.pastaApp);
  por("#cfg-pasta-projetos", cfg.pastaProjetos);
  por("#cfg-pasta-imagens", cfg.pastaImagens);
  por("#cfg-pasta-backups", cfg.pastaBackups);
  sincronizarVersoesNaTela(estado.versao, estado.versaoDisco);
  if (!buscarFresco) return;
  // v0.4.15: nunca mostrar a tabela com dado velho do carregamento da página
  // (print de 02/01/2027: tabela v0.4.13 com texto dizendo v0.4.14).
  try {
    const r = await fetch("/api/saude", { cache: "no-store" });
    if (r.ok) {
      const j = await r.json().catch(() => ({}));
      sincronizarVersoesNaTela(j.versao, j.versaoDisco);
      if (j.versao && compararVersoesTela(j.versao, VERSAO_TELA) > 0) agendarRecarregarTela(j.versao);
    }
  } catch { /* sem resposta agora: fica o último dado conhecido, coerente */ }
}
// ---------- atualização pelo próprio app (v0.4.8) ----------
// Canal desligado por padrão: sem endereço configurado, nada é buscado e a
// tela explica em linguagem simples. Com canal, só atualiza com clique dele,
// salvo o automático que ele mesmo ligar aqui.
let otaInfo = null;
async function otaChamar(rota, corpo = {}) {
  const r = await fetch(rota, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-agente-local": "1" },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "Não consegui agora. Tente de novo em instantes.");
  return j;
}
function otaMostrar(info) {
  otaInfo = info;
  otaConferido = true;
  const texto = $("#cfg-ota-texto");
  const notas = $("#cfg-ota-notas");
  const btnAtualizar = $("#btn-cfg-ota-atualizar");
  const btnVoltar = $("#btn-cfg-ota-voltar");
  const auto = $("#cfg-ota-automatica");
  const banner = $("#aviso-ota");
  const bannerTexto = $("#aviso-ota-texto");
  const bannerNotas = $("#aviso-ota-notas");
  const btnBanner = $("#btn-ota-atualizar");
  if (auto) { auto.checked = !!info.automatica; auto.disabled = false; } // marca de verdade mesmo com canal desligado: a escolha fica guardada
  if (btnVoltar) {
    btnVoltar.hidden = !info.podeVoltar;
    if (info.podeVoltar) btnVoltar.textContent = `Voltar para a v${info.versaoAnterior || "anterior"}`;
  }
  // Tabela e texto nascem da mesma fonte fresca: nunca um diz uma versão e
  // o outro diz outra.
  sincronizarVersoesNaTela(info.versaoAtual, info.versaoDisco);
  const lista = (itens) => {
    for (const alvo of [notas, bannerNotas]) {
      if (!alvo) continue;
      alvo.innerHTML = "";
      for (const n of itens || []) {
        const li = document.createElement("li");
        li.textContent = n;
        alvo.appendChild(li);
      }
      alvo.hidden = !(itens && itens.length);
    }
  };
  const telaAtrasada = info.versaoAtual && compararVersoesTela(info.versaoAtual, VERSAO_TELA) > 0;
  if (telaAtrasada) agendarRecarregarTela(info.versaoAtual);
  if (!info.configurado) {
    if (texto) texto.textContent = "O canal de atualização pelo app ainda não está ligado. Por enquanto, atualização nova chega do jeito de sempre: baixar o pacote e extrair por cima da pasta do Moaric, sem encerrar — ele se reinicia sozinho e seus dados ficam intactos. Quando você aprovar o canal, ligo aqui e aí é só clicar em Atualizar.";
    if (btnAtualizar) btnAtualizar.hidden = true;
    if (banner) banner.hidden = true;
    lista(info.ultimaAtualizacao?.notas);
    if (!telaAtrasada) {
      mostrarSeloAtualizacao("ok", info.versaoAtual);
      mostrarPilulaAtualizacao("ok", "✓ Tudo atualizado — v" + info.versaoAtual);
    }
    return;
  }
  if (info.disponivel) {
    if (texto) texto.textContent = `Atualização disponível: v${info.disponivel.versao} (${info.disponivel.tamanhoKb} KB). Nada muda até você clicar em Atualizar agora.`;
    if (btnAtualizar) { btnAtualizar.hidden = false; btnAtualizar.textContent = `Atualizar para a v${info.disponivel.versao}`; }
    lista(info.disponivel.notas);
    // Notificação visual: selo no menu fica mesmo se ele tocar em Depois;
    // o cartão com as novidades aparece no topo sem bloquear o uso.
    mostrarSeloAtualizacao("nova", info.disponivel.versao);
    mostrarPilulaAtualizacao("nova", "⬆ Atualização disponível: v" + info.disponivel.versao);
    if (banner && bannerTexto && !sessionStorage.getItem("ota-depois-" + info.disponivel.versao)) {
      bannerTexto.textContent = `Atualização disponível: Moaric v${info.disponivel.versao}. O que muda:`;
      if (btnBanner) btnBanner.textContent = `Atualizar para a v${info.disponivel.versao}`;
      banner.hidden = false;
    }
  } else if (info.erro) {
    if (texto) texto.textContent = info.erro;
    if (btnAtualizar) btnAtualizar.hidden = true;
    if (banner) banner.hidden = true;
    lista(info.ultimaAtualizacao?.notas);
    mostrarSeloAtualizacao("neutro");
    mostrarPilulaAtualizacao("erro", "⚠ Não consegui conferir atualização agora — v" + info.versaoAtual + " rodando.");
  } else {
    if (texto) texto.textContent = telaAtrasada
      ? `O Moaric já atualizou para a v${info.versaoAtual}, a mais nova do canal. Recarregando a tela para acompanhar…`
      : `Tudo atualizado: você está na v${info.versaoAtual}, a mais nova do canal.`;
    if (btnAtualizar) btnAtualizar.hidden = true;
    if (banner) banner.hidden = true;
    lista(info.ultimaAtualizacao?.notas);
    if (info.ultimaAtualizacao && texto) {
      texto.textContent += " O que mudou nesta versão:";
    }
    mostrarSeloAtualizacao("ok", info.versaoAtual);
    mostrarPilulaAtualizacao("ok", "✓ Tudo atualizado — v" + info.versaoAtual);
  }
}
async function cfgConferirAtualizacoes() {
  await preencherConfiguracoes();
  const status = $("#cfg-ota-status");
  try {
    const info = estado.configuracoes?.atualizacao;
    if (info && !info.configurado) {
      otaMostrar(info);
      if (status) status.textContent = "Conferi agora (" + new Date().toLocaleTimeString("pt-BR") + "): o canal ainda não está ligado neste PC. Coloque o config.json pronto na pasta do app (D:\\AgenteMarcio\\app) e reinicie o Moaric; aí este botão passa a buscar versão nova no GitHub.";
      return;
    }
    if (status) status.textContent = "Conferindo…";
    const j = await otaChamar("/api/atualizacao/conferir");
    otaMostrar(j);
    if (status) status.textContent = "";
  } catch (e) {
    if (status) status.textContent = e.message;
  }
}
async function otaAplicarDaTela(btn) {
  const status = $("#cfg-ota-status");
  const bannerTexto = $("#aviso-ota-texto");
  if (btn) { btn.disabled = true; btn.textContent = "Atualizando…"; }
  if (status) status.textContent = "Baixando, conferindo e guardando a versão atual…";
  try {
    const j = await otaChamar("/api/atualizacao/aplicar");
    if (status) status.textContent = j.texto;
    if (bannerTexto) bannerTexto.textContent = j.texto;
    esperarVoltarERecarregar(j.versaoNova);
  } catch (e) {
    if (status) status.textContent = e.message;
    if (bannerTexto) bannerTexto.textContent = e.message;
    if (btn) { btn.disabled = false; btn.textContent = "Atualizar agora"; }
  }
}
document.querySelector("#btn-ota-atualizar")?.addEventListener("click", (e) => otaAplicarDaTela(e.currentTarget));
document.querySelector("#btn-cfg-ota-atualizar")?.addEventListener("click", (e) => otaAplicarDaTela(e.currentTarget));
document.querySelector("#btn-ota-depois")?.addEventListener("click", () => {
  const banner = $("#aviso-ota");
  if (banner) banner.hidden = true;
  if (otaInfo?.disponivel) sessionStorage.setItem("ota-depois-" + otaInfo.disponivel.versao, "1");
});
document.querySelector("#btn-cfg-ota-voltar")?.addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  const status = $("#cfg-ota-status");
  if (!confirm("Voltar para a versão anterior do Moaric?\n\nSeus dados e configurações ficam intactos. Dá para atualizar de novo depois.")) return;
  btn.disabled = true; btn.textContent = "Voltando…";
  try {
    const j = await otaChamar("/api/atualizacao/voltar");
    if (status) status.textContent = j.texto;
    esperarVoltarERecarregar(j.versaoNova);
  } catch (erro) {
    if (status) status.textContent = erro.message;
    btn.disabled = false;
  }
});
document.querySelector("#cfg-ota-automatica")?.addEventListener("change", async (e) => {
  const status = $("#cfg-ota-status");
  try {
    const j = await otaChamar("/api/atualizacao/automatica", { ativo: e.currentTarget.checked });
    if (status) status.textContent = j.texto + (otaInfo && !otaInfo.configurado
      ? " (A escolha já ficou guardada; ela passa a valer quando o canal estiver ligado.)" : "");
  } catch (erro) {
    e.currentTarget.checked = !e.currentTarget.checked;
    if (status) status.textContent = erro.message;
  }
});
// Na abertura e de tempos em tempos: confere o canal e mostra a notificação
// visual (selo no menu + cartão), sem precisar fechar e abrir o Moaric.
let otaUltimaConferenciaTela = 0;
async function conferirAtualizacaoSilencioso() {
  otaUltimaConferenciaTela = Date.now();
  try {
    const r = await fetch("/api/atualizacao", { cache: "no-store" });
    if (!r.ok) return;
    const info = await r.json();
    if (!info.configurado) { otaMostrar(info); return; }
    otaMostrar(await otaChamar("/api/atualizacao/conferir"));
  } catch { /* canal fora do ar não trava a tela */ }
}
conferirAtualizacaoSilencioso();
setInterval(conferirAtualizacaoSilencioso, 30 * 60 * 1000);
window.addEventListener("focus", () => {
  if (Date.now() - otaUltimaConferenciaTela > 5 * 60 * 1000) conferirAtualizacaoSilencioso();
});

(() => {
  cfgMontarPaletas();
  const inicial = cfgAparenciaSalva();
  cfgAplicarAparencia(inicial.modo, inicial.paleta, false);
  document.querySelectorAll('input[name="cfg-modo"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      if (radio.checked) cfgAplicarAparencia(radio.value, cfgAparenciaSalva().paleta, true);
    });
  });
  try {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      const atual = cfgAparenciaSalva();
      if (atual.modo === "sistema") cfgAplicarAparencia(atual.modo, atual.paleta, false);
    });
  } catch { /* navegador antigo: modo sistema vale na abertura */ }
  $("#btn-cfg-padrao")?.addEventListener("click", () => cfgAplicarAparencia("sistema", "moaric-azul", true));
  // Navegação das seções: uma por vez, limpa como no print de referência.
  document.querySelectorAll(".cfg-nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".cfg-nav-item").forEach((b) => {
        const ativa = b === btn;
        b.classList.toggle("ativa", ativa);
        b.setAttribute("aria-pressed", String(ativa));
      });
      document.querySelectorAll(".cfg-secao").forEach((s) => {
        const ativa = s.id === "cfg-" + btn.dataset.cfgSecao;
        s.classList.toggle("ativa", ativa);
        s.hidden = !ativa;
      });
      if (btn.dataset.cfgSecao === "atualizacoes") cfgConferirAtualizacoes();
      if (btn.dataset.cfgSecao === "voz") ligPreencherVozes();
    });
  });
  document.querySelector('[data-aba="configuracoes"]')?.addEventListener("click", preencherConfiguracoes);
  // Voz: mesma escolha salva da ligação.
  $("#cfg-voz-select")?.addEventListener("change", (e) => {
    try { localStorage.setItem(LIG_VOZ_CHAVE, e.target.value); } catch { /* segue sem guardar */ }
    ligPreencherVozes();
  });
  $("#cfg-velocidade")?.addEventListener("change", (e) => {
    try { localStorage.setItem(LIG_VELOCIDADE_CHAVE, e.target.value); } catch { /* segue sem guardar */ }
    ligPreencherVozes();
  });
  $("#btn-cfg-voz-testar")?.addEventListener("click", () =>
    falarTexto("Olá, Marcio. Eu sou o Moaric, rodando no seu PC."));
  $("#btn-cfg-ver-aprovacoes")?.addEventListener("click", () =>
    document.querySelector('[data-aba="aprovacoes"]')?.click());
  $("#btn-cfg-conferir")?.addEventListener("click", cfgConferirAtualizacoes);
  $("#btn-cfg-backup")?.addEventListener("click", async (e) => {
    if (!confirm("Fazer backup agora?\n\nGuarda um ZIP na pasta de backups com os dados do Moaric e a pasta de projetos. Arquivo sensível (senha, chave, token) fica fora.")) return;
    const btn = e.currentTarget;
    const status = $("#cfg-backup-status");
    btn.disabled = true;
    if (status) status.textContent = "Fazendo backup…";
    try {
      const r = await fetch("/api/configuracoes/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-agente-local": "1" },
        body: "{}",
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(erroAmigavel(r.status, j, "Não consegui fazer o backup agora."));
      if (status) status.textContent = "✓ " + (j.texto || "Backup salvo na pasta de backups.");
    } catch (err) {
      if (status) status.textContent = "⚠ " + err.message;
    } finally { btn.disabled = false; }
  });
  ligPreencherVozes();
})();
