# Moaric — app v0.4.17 (publicação automática pelo GitHub)

**Ele ajuda. Você aprova.**

Nesta versão, atualização ganha **notificação visual** no padrão do
Bola no Chão: selo no menu Configurações e em Atualizações quando há
versão nova, cartão no topo com as novidades em tópicos e botão
**Atualizar agora**; quando está tudo em dia, selo verde e aviso
**“✓ Tudo atualizado”** com a versão. A tela de Atualizações busca os
dados frescos (tela, rodando e disco sempre coerentes) e, depois de
atualizar, a tela se recarrega sozinha quando ele não está digitando
nem gerando nada.

Nesta versão, o Criar ganha **Melhorar descrição** (o cérebro local
traduz e detalha; o prompt final aparece editável para aprovar antes
de gerar, sem inventar identidade de personagem) e presets
**Rascunho rápido / Qualidade / Máxima qualidade**. O FLUX.2 Klein
destilado usa sempre 4 passos; os presets mudam a resolução de
verdade (0,75× / 1× de sempre / 1,5×), com tempo estimado honesto
na tela. Sem download de modelo novo; Modo live/jogo intacto.

O Moaric é o agente de IA pessoal do Marcio, rodando 100% no PC dele,
sem custo por uso. Moaric é o nick dele: as mesmas letras de MARCIO,
com o C mudo. Nesta versão ele ganha nome, frase, símbolo novo (M com
nós e núcleo), paleta padrão **azul MGM** (azul/ciano, laranja só no
núcleo) e ícone novo de um clique. As paletas e o modo claro/escuro de
Configurações → Aparência continuam funcionando; a Rota Aprovada
carmim/areia segue disponível como paleta.

Também entra a **atualização pelo próprio app**: com o canal ligado
(GitHub, repositório próprio do Moaric, separado do Bola no Chão), o
app confere se há versão nova, mostra aviso discreto e só atualiza com
clique em **Atualizar agora** — salvo se o Marcio ligar o automático em
Configurações → Atualizações. Baixa o pacote, confere tamanho e
SHA-256, guarda cópia da versão atual, aplica preservando `dados.json`
e `config.json`, reinicia sozinho e mostra o que mudou; se falhar,
volta para a versão anterior e avisa. **O canal nasce desligado**
(`atualizacaoUrl` vazio no `config.json`) até o Marcio aprovar e criar
o repositório; sem canal, vale o caminho manual de sempre.

Tudo o resto continua igual: conversa, Criar, Programação, Pesquisar,
Tarefas, Aprovações, Configurações, Modo live/jogo, motores invisíveis
e abertura de um clique — agora no atalho **Moaric** (rode
`instalar-atalho.bat` uma vez para trocar nome e ícone do atalho; o
atalho antigo Agente é removido para não confundir).


O seu agente de IA pessoal, rodando 100% no seu PC, sem custo por uso.
Ele conversa com o cérebro local (Ollama + Qwen3 14B), **cria imagens**
na aba **Criar** (ComfyUI + FLUX.2 Klein 4B) e, nesta versão, ganha a aba
**Programação**: você pede em português e ele trabalha nos arquivos de
uma pasta autorizada, **sempre pedindo sua aprovação** antes de escrever
arquivo, salvar no git, enviar (push), abrir programa ou fazer backup.

Tudo que já existia continua igual: conversa, Criar, Programação,
Tarefas, Aprovações, Configurações, Modo live/jogo e a abertura de **um
clique no atalho Agente**, sem janela preta. A v0.3.3 mantém a
**identidade visual própria
do agente**: carmim `#D61C4E` + areia luminosa `#FFD166`, símbolo
**Rota Aprovada** (ele traça a rota, você aprova o destino), ícone
novo no atalho, menu lateral no PC e barra inferior no celular.
Na tela ele continua se chamando só **Agente** — o nome de trabalho
da identidade (VETOR) é provisório e não está travado no app.

Na conversa, criação e programação, nada sai do seu computador. Na aba Pesquisar, sai só a pergunta digitada, quando você pedir. Não precisa instalar Python nem nada novo:
é o mesmo Node que já está no seu PC.

## Seletor de formato compacto (v0.4.4)

Na aba **Criar**, os cards grandes de formato viraram uma janelinha limpa:
um botão compacto mostra miniatura proporcional, nome e proporção do formato
escolhido. Ao clicar, abre a lista com os 8 formatos e, quando houver foto de
referência, **Sua foto**. Fecha ao escolher, clicar fora ou apertar Esc;
setas, Home, End e Enter funcionam pelo teclado. Dimensões, geração e galeria
continuam exatamente iguais. A aba Criar como um todo ficou mais minimalista:
respiro, hierarquia clara e controles compactos, mantendo os quadradinhos de
proporção.

## Pesquisar com fontes (v0.4.3)

Nova aba **Pesquisar**: você pergunta em português e o Agente busca na
internet, lê as páginas encontradas, cruza as fontes e responde com
**citações clicáveis**, data de acesso, divergências explícitas e nível
de confiança. Sem fonte utilizável, ele diz que **não confirmou** — nunca
inventa fonte nem fato.

- **Privacidade:** só busca quando você clicar em Pesquisar e mostra a
  consulta feita. Sai do PC apenas a pergunta digitada — nunca memória,
  conversa ou dado pessoal. Histórico apagável, item a item ou tudo.
- **Busca sem chave paga:** se houver busca local (SearXNG) no PC, usa
  ela; senão, usa busca pública sem chave. Serviço público pode limitar
  ou bloquear consultas repetidas — nesse caso ele avisa e não inventa.
- **Aprendizado resumido:** o botão **Guardar resumo na memória** só grava
  com a sua aprovação, e guarda resumo + fontes + data, nunca a página
  inteira. Dá para apagar depois em Configurações, em Privacidade e memória.
- **Busca inteligente embutida:** pesquisas anteriores e memórias
  aprovadas são encontradas por semelhança dentro do próprio app, sem
  servidor extra e sem encher o disco (histórico limitado a 50).
- **Modo live/jogo:** a síntese pesada no cérebro local pausa para
  liberar a placa; ele mostra os trechos das fontes com citações.

Voz, conversa, Criar, Programação, Tarefas, Aprovações, um
clique, atualização segura e Modo live/jogo continuam como na v0.4.2.

## Ligação robusta (v0.4.2)

Correção depois do teste real do Marcio em 27/12/2026:

- O Agente **sabe que está numa ligação**: ele ouve pelo microfone e
  responde falando, e não diz mais que "só gera texto" ou que não tem voz.
- Na tela de ligação, o botão **Voz** abre a escolha da **voz** (as vozes
  em português do navegador) e da **velocidade** (mais devagar, normal,
  mais rápido), com botão de teste. A escolha fica salva neste aparelho.
- Antes de ouvir, o app **confere a permissão do microfone**. Silêncio ou
  escuta interrompida não vira mais erro vermelho repetido: ele tenta de
  novo com calma, mostra um aviso só e, depois de algumas falhas seguidas,
  pausa e explica o caminho (permitir o microfone, testar o ditado ou
  digitar). Enquanto o Agente fala, ele **não ouve a própria voz**.
- Um diagnóstico discreto na tela mostra o estado do microfone
  (permitido, ouvindo, pausado), sem jargão.

Se o microfone estiver negado no Edge: clique no cadeado ao lado do
endereço `127.0.0.1:3210`, em **Permissões deste site** libere o
**Microfone** (ou Configurações → Cookies e permissões de site →
Microfone → permitir `127.0.0.1`), volte ao Agente e ligue de novo.

## Atualização segura (v0.4.1)

Nunca mais tela nova com motor antigo. Antes, extrair uma atualização com
o Agente aberto fazia a tela nova abrir sobre o servidor antigo, e funções
novas falhavam com um erro cru. Agora:

- O Agente **vigia a versão em disco**: se você extrair uma atualização por
  cima com ele aberto, ele percebe sozinho e, estando livre (sem conversa,
  imagem, programação ou ligação em andamento), **se reinicia sozinho**
  para aplicar. Se estiver ocupado, espera ficar livre. Registro em
  `atualizacao.log`, na pasta do app.
- Se a tela e o servidor estiverem em versões diferentes, aparece um
  aviso no topo — **“Atualização pronta — reinicie o Agente para aplicar”**
  — com botão **Reiniciar agora**. Seus dados ficam salvos.
- Erro de função ainda não aplicada nunca aparece cru: a tela explica e
  aponta o botão de reiniciar.

Na v0.4.1 foi preciso encerrar uma última vez antes de extrair, porque a
versão anterior não tinha a vigia. Da v0.4.2 em diante, pode extrair por
cima com ele aberto: ele se resolve sozinho ou com um botão.

## Modo ligação por voz (v0.4.0)

Na aba **Conversa**, o botão carmim **Ligar** abre a tela de ligação:
você fala, o Agente ouve, pensa e **responde falando**, com legendas
do que você disse e do que ele respondeu. O símbolo muda com o estado
— pulsando quando ouve, desenhando a rota quando pensa, anel vibrando
quando fala. Botões grandes: **Mudo**, **Interromper** (para a fala
dele na hora), **Legendas** e **Encerrar** (desliga microfone e fala
imediatamente). A conversa da ligação entra no histórico normal, sem
duplicar, e ele responde curto, do jeito de quem está falando.

Privacidade honesta: na primeira ligação aparece um aviso curto. O
microfone só liga durante a ligação, com a sua permissão. O
reconhecimento e a voz são os do navegador (Edge/Chrome) e **podem
usar um serviço externo do próprio navegador**; o cérebro e o
histórico continuam no seu PC. Voz 100% local é uma fase seguinte.
Modo live/jogo ligado bloqueia a ligação, como bloqueia a conversa.

## Caixa de criação premium (v0.3.8)

Na aba **Criar**, tudo mora numa caixa só, como nos produtos de
referência: você escreve a descrição e, na barra de baixo dela, tem o
botão **+ Foto** para anexar uma foto de referência, o botão **Voz**
para ditar a descrição (opcional, desligado por padrão — o
reconhecimento do navegador pode enviar o áudio a um serviço externo)
e o botão areia **Criar** para enviar. Ao anexar, a miniatura da foto
aparece dentro da caixa, com botão de remover; arrastar-e-soltar a foto
na caixa também funciona. Sem foto, a caixa lembra: "Anexe uma foto
para criar a partir dela".

Aviso honesto que aparece na tela: **nome de personagem pode não ser
reconhecido sozinho** — o modelo local não conhece todo personagem
pelo nome. Anexe uma foto de referência ou descreva a aparência dele
(roupa, cores, cabelo, estilo) para o Agente acertar.

## Criar a partir da sua foto (v0.3.7)

Sim: mandando uma foto sua ou de referência, o Agente cria a partir
dela. Na aba **Criar**, a área **Foto de referência** (opcional) aceita
clique ou arrastar-e-soltar, PNG/JPG/WebP até 12 MB, com prévia,
**Trocar foto** e **Remover**. Com a foto na tela, a descrição vira o
que você quer mudar ou criar a partir dela — ex.: "coloque óculos
escuros e um fundo neon, mantendo meu rosto e a pose". Dá para gerar
em qualquer formato padrão ou no cartão **Sua foto**, que mantém a
mesma proporção da foto enviada. Sem foto, criar do zero continua
igualzinho.

Privacidade: **a foto fica só no seu PC** — nada sai da máquina. Fica
uma cópia local em `D:\AgenteMarcio\referencias`; **Remover apaga
essa cópia**, e trocar a foto apaga a anterior. A galeria registra só
que a imagem foi feita "a partir da sua foto", sem caminho nem nome do
arquivo. Aviso honesto: o resultado pode mudar traços e detalhes —
confira antes de usar ou publicar. Nesta versão é uma foto de
referência por vez.

## Aba Criar premium (v0.3.6)

A aba **Criar** foi refinada para parecer o produto final: título e
subtítulo simples, estado discreto (**Pronto para criar** /
**Preparando…**), cartões de formato limpos em grade — retângulo
proporcional, nome, proporção e uso, com o escolhido marcado em
carmim e ✓ — e, durante a geração, uma área elegante com o símbolo
**Rota Aprovada** se desenhando até o anel, **“Criando sua
imagem…”** e o tempo decorrido, sem porcentagem falsa. Nenhum nome de
programa auxiliar aparece na tela: para você, quem cria é o Agente.
Erros também falam simples, com o próximo passo. A tela, o estilo e o
script agora são sempre servidos frescos, para uma atualização nunca
mostrar a interface antiga guardada pelo navegador.

## Motor de imagem invisível (v0.3.5)

Ao criar imagem, o Agente liga o motor (ComfyUI) **sozinho e escondido**:
ele sobe direto o servidor da instalação que já existe no PC
(`D:\AgenteMarcio\comfyui`), sem abrir a janela do Comfy Desktop — nada
aparece na área de trabalho nem na barra de tarefas, só o Agente fica
aberto. Se essa rota não funcionar, ele abre o Comfy Desktop e esconde a
janela dele. Se o Comfy já estiver aberto na mão, o Agente não fecha nem
esconde nada sem você pedir: na aba **Criar** aparece o botão discreto
**Esconder motor**. O status continua honesto: motor desligado / ligando
escondido / ligado e escondido / ligado com janela visível. O botão
**Encerrar motor escondido** desliga só o motor que o Agente subiu;
**Encerrar agente** não mata o Comfy. No **Modo live/jogo**, além de
bloquear a criação, o Agente libera a memória da placa do motor.
Registros em `comfy-abertura.log` e `comfy-motor.log`, na pasta do app.

## Formatos de imagem (v0.3.4)

Na aba **Criar**, o formato agora é um seletor visual com as
proporções padrão mais usadas nas outras IAs de imagem, cada uma com
retângulo proporcional, nome e uso: **Quadrado 1:1** (feed/perfil),
**Feed 4:5** (post alto), **Retrato 3:4**, **Stories/Reels 9:16**,
**Foto 3:2**, **Tela 4:3**, **Vídeo 16:9** (YouTube/TV) e
**Cinema 21:9** (banner largo). Todas geram em torno de 1 megapixel
no FLUX.2 Klein local, para não pesar na placa nem demorar demais.
Imagens antigas nos formatos Retrato/Paisagem continuam na galeria.
As proporções são as mesmas das outras IAs; a qualidade continua sendo
a do modelo local do seu PC, sem custo por uso.

## Atualizar para a v0.3.8 (por cima, sem perder nada)

1. Encerre o Agente aberto pelo botão **Encerrar agente** no topo
   (importante: sem encerrar, o motor antigo continua rodando).
2. Extraia o **pacote de atualização** `AgenteMarcio-atualizacao-v0.3.8.zip`
   **dentro de `D:\AgenteMarcio\app`**, aceitando **substituir**.
   Dados, configuração, imagens e projetos ficam intactos.
3. Clique no atalho **Agente**, entre na aba **Criar**, envie uma foto
   na área **Foto de referência**, descreva o que quer e crie.

> Reverter: extraia o pacote de atualização da v0.3.6 por cima.

## Criar imagem sem abrir o ComfyUI na mão (v0.3.3)

Você **não precisa abrir o Comfy** para gerar imagem. Na aba **Criar**:

- O status do ComfyUI atualiza sozinho a cada poucos segundos e ao
  entrar na aba: **aberto ✓**, **abrindo…** ou **fechado agora**.
- Com ele fechado aparece o botão **Abrir ComfyUI** — e, mesmo sem
  clicar nele, ao apertar **Criar imagem** o Agente tenta abrir o
  ComfyUI local sozinho uma vez, espera ele ficar pronto (até cerca
  de 2 minutos) e então gera a imagem.
- O Agente procura o Comfy Desktop nos lugares padrão do Windows e
  nos atalhos **Comfy** da área de trabalho/menu Iniciar. Se o seu
  estiver num lugar diferente, dá para apontar o caminho em
  `config.json` no campo `comfyExe` (veja `config.exemplo.json`).
- Nunca abre Comfy Cloud, nunca pede login, nunca baixa nem instala
  nada, e não abre duas cópias: se já estiver aberto ou abrindo, ele
  só espera.
- Se não conseguir abrir, ele avisa em português com o passo manual
  (atalho Comfy → cartão ComfyUI local) e registra o que tentou em
  `comfy-abertura.log`, na pasta do app.

## Atualizar da v0.3.2 para a v0.3.3 (por cima, sem perder nada)

1. Encerre o Agente aberto pelo botão **Encerrar agente** no topo.
2. Extraia o **pacote de atualização** `AgenteMarcio-atualizacao-v0.3.3.zip`
   **dentro de `D:\AgenteMarcio\app`**, aceitando **substituir**.
   O pacote não contém `dados.json` nem `config.json`: dados e
   configuração ficam intactos. Não apague `dados.json`,
   `config.json` (se existir), nem `projetos`, `imagens` e `backups`.
3. Clique no atalho **Agente**, entre na aba **Criar** e crie uma
   imagem com o Comfy fechado para provar a abertura automática.
   Não precisa rodar `instalar-atalho.bat` de novo nesta versão.

> Reverter: extraia o pacote de atualização da v0.3.2 por cima, do
> mesmo jeito. Nenhum dado é tocado.

## Atualizar da v0.3.1 para a v0.3.2 (por cima, sem perder nada)

1. Encerre o Agente aberto pelo botão **Encerrar agente** no topo.
2. Extraia o **pacote de atualização** `AgenteMarcio-atualizacao-v0.3.2.zip`
   **dentro de `D:\AgenteMarcio\app`**, aceitando **substituir** os
   arquivos quando o Windows perguntar. O pacote não contém
   `dados.json` nem `config.json`, então **seus dados e sua
   configuração ficam intactos**. Não apague `dados.json`,
   `config.json` (se existir), nem as pastas `projetos`, `imagens` e
   `backups` da casa do agente.
3. Dentro de `D:\AgenteMarcio\app`, dê **dois cliques em
   `instalar-atalho.bat`** de novo — só para o atalho **Agente**
   pegar o ícone novo (o Windows guarda o ícone antigo em cache).
   Se o ícone demorar a trocar na barra de tarefas, desafixe e
   fixe de novo.
4. Para fixar na barra de tarefas: botão direito no atalho Agente da
   área de trabalho → **Fixar na barra de tarefas** (no Windows 11
   pode estar em "Mostrar mais opções").

Pronto. Daí em diante é só clicar no atalho **Agente**.

> Instalação do zero: extraia o pacote completo
> `AgenteMarcio-v0.3.3.zip`, mova o conteúdo da pasta
> `agente-app-v0.3.3` para `D:\AgenteMarcio\app`, copie um
> `dados.json` antigo se tiver, e rode `instalar-atalho.bat`.

## Identidade visual (v0.3.2)

- **Cor-assinatura:** carmim `#D61C4E` — decisão e direção, cor que
  quase nenhum assistente usa. **Areia luminosa** `#FFD166` é o
  acento raro: destino aprovado, foco e aviso de Modo live/jogo.
- **Símbolo Rota Aprovada:** a rota que o agente traça, terminando
  no anel areia do destino que você aprova.
- **Carmim não é erro:** erro usa vermelho escuro de alerta, sempre
  com ⚠ e texto. Aprovado é verde com ✓ e texto. Aprovação pendente
  é amarela e legível. Estado nunca é só cor.
- Tema escuro é o padrão; se o Windows estiver em tema claro, o app
  acompanha com a mesma identidade. Status do cérebro e Modo
  live/jogo continuam sempre visíveis no topo.
- Para **reverter** só o visual: extraia o pacote de atualização da
  v0.3.1 por cima e rode `instalar-atalho.bat` de novo. Dados e
  configuração não são tocados em nenhum dos sentidos.

## Um clique — como funciona

Ao clicar no atalho **Agente**:

- Se o Agente **já estiver aberto**, ele não sobe outra cópia: só
  acorda o cérebro se preciso e abre a janela.
- Se estiver fechado, o servidor sobe **escondido** (sem janela
  preta), o **Ollama é acordado sozinho** se estiver fechado, e a
  tela abre numa **janela própria de aplicativo** (Edge sem barra de
  endereço). Nada é baixado nem instalado sozinho.
- Se a porta 3210 estiver ocupada por **outro programa**, ele avisa
  em português e não mexe no programa alheio.
- Se o Ollama não acordar, o Agente abre mesmo assim e avisa: abra o
  Ollama pelo menu Iniciar que o status no topo muda sozinho.
- A aba **Criar** continua precisando do **ComfyUI aberto** (ele é
  pesado; abrir só quando for criar imagem é o caminho certo por
  enquanto). A mensagem na aba já orienta.
- Registro da abertura em `abertura.log` e do servidor em
  `servidor.log`, dentro de `D:\AgenteMarcio\app` — para diagnóstico,
  mande print ou o conteúdo deles para a Luna. Sem segredos nos logs.

**Fechar a janela não encerra o Agente** — ele continua ligado em
segundo plano, pronto para o próximo clique abrir a janela na hora
(igual aplicativo de verdade). Para encerrar de verdade, use o botão
**Encerrar agente** no topo da tela, com confirmação. Tudo fica
salvo; para abrir de novo, clique no atalho.

Modo manual de diagnóstico continua existindo: `iniciar-manual.bat`
abre com a janela preta visível, como antes.

## Aba Programação — como funciona

- O Agente só enxerga a pasta **`D:\AgenteMarcio\projetos`** (criada
  sozinha se não existir). Coloque ali os projetos em que ele pode mexer.
  Fora dessa pasta, ele não lê nem escreve nada.
- **Sem aprovação:** listar arquivos, ler arquivo de texto e ver o
  estado do git (`git status`).
- **Sempre com a sua aprovação**, num cartão em português mostrando o
  que vai acontecer:
  - **Escrever/criar arquivo** — mostra a diferença (antes/depois)
    antes de salvar. Ao sobrescrever, guarda cópia do arquivo anterior
    em `D:\AgenteMarcio\backups\arquivos`.
  - **Commit** — mostra a mensagem e a lista exata de arquivos que
    entram. Só entram os arquivos aprovados (nada de "adicionar tudo"
    escondido).
  - **Push** (enviar para a internet) — aprovação **separada** do
    commit, nunca automática.
  - **Abrir programa** — só os da lista liberada (padrão: bloco de
    notas e calculadora).
  - **Backup** — compacta a pasta de projetos num ZIP em
    `D:\AgenteMarcio\backups`.
- **Arquivos sensíveis são bloqueados**: `.env`, chaves (`*.key`),
  qualquer coisa com `secret`, `token` ou `credentials` no nome nunca é
  lida, escrita, colocada em commit nem no backup. A pasta `.git`
  também é protegida. Não guarde senha nem dado de atleta na pasta de
  projetos mesmo assim — o bloqueio é uma trava extra, não um cofre.
- Botão **Parar** interrompe o pedido e cancela qualquer aprovação
  pendente (nada pendente é executado).
- O **histórico de ações** fica visível na própria aba e pode ser
  apagado. Ele guarda só o que foi feito, sem conteúdo de arquivo e
  sem segredo.
- Nesta versão ele **não roda comandos, testes nem scripts**. Se
  pedirem, ele explica isso.
- Para usar git de verdade, coloque dentro de `projetos` o conteúdo de
  um repositório já clonado (com a pasta `.git`). O git precisa estar
  instalado no PC para commit/push funcionarem.

## Voz (opcional, desligada por padrão)

Nas abas Conversa e Programação há o botão **Falar** (fala vira texto
no campo) e a caixinha **Ler respostas** (o navegador lê a resposta em
voz alta). Atenção: o **reconhecimento de voz do navegador pode enviar
o áudio a um serviço externo** (Microsoft/Google). Se não quiser isso,
é só digitar — tudo funciona igual sem voz.

## Criar imagem

1. Abra o **ComfyUI** no PC (cartão ComfyUI local, sem Comfy Cloud)
   e espere carregar. Ele precisa ficar aberto para criar.
2. Aba **Criar**: descreva, escolha o formato e clique em
   **Criar imagem**. As imagens ficam em `D:\AgenteMarcio\imagens`.

Uma coisa pesada por vez na placa: conversa, criação de imagem e
programação não rodam juntas; o app avisa se a placa estiver ocupada.

## Modo live/jogo

Antes de live ou jogo pesado, toque em **Modo live/jogo** no topo.
Ele pausa conversa, criação e programação, e descarrega o cérebro da
placa na hora. Terminou? Toque de novo para voltar.

## Provedor externo (Gemini) — desligado

Esta versão roda **só local** (`"provedor": "ollama"`). Existe apenas a
estrutura de configuração para um provedor externo futuro, desligada:
nenhuma chave é usada e nenhum dado sai do PC. Se um dia for ligado,
a chave vai só por variável de ambiente (nunca no código nem no
`config.json`), e vale o aviso: **no plano gratuito do Gemini, o
Google pode usar o conteúdo enviado** — dados de atletas e segredos
nunca vão para provedor externo. O medidor semanal de pedidos só
conta (e só aparece) com provedor externo ligado.

## Configuração opcional (config.json)

Sem `config.json`, valem os padrões. Veja `config.exemplo.json`:
endereço do ComfyUI, pastas de imagens/projetos/backups, programas
liberados e provedor. Para liberar outro programa, adicione em
`programasLiberados`, ex.: `"paint": "mspaint.exe"`.

## Como parar

Botão **Encerrar agente** no topo da tela (pede confirmação). Fechar
só a janela mantém o Agente ligado em segundo plano. O cérebro e o
modelo de imagem dormem sozinhos depois de alguns minutos sem uso,
liberando a placa para live e jogo.

## Se der erro

- **"O ComfyUI está fechado"** — abra o ComfyUI local e tente de novo.
- **"A porta 3210 já está sendo usada por outro programa"** — feche
  esse outro programa e clique no atalho Agente de novo. Se o Agente
  já estiver aberto, o atalho só abre a janela, sem duplicar.
- **"Cérebro: Ollama fechado"** — o atalho tenta acordar o Ollama
  sozinho; se não conseguir, abra o Ollama pelo menu Iniciar e
  espere alguns segundos. Confira `abertura.log` na pasta do app.
- **"ainda não é um repositório git"** — a pasta `projetos` não tem
  `.git`; commit/push só funcionam com um repositório clonado ali.
- **A primeira resposta demora** — normal: o modelo está carregando
  na placa de vídeo.

## Onde ficam seus dados

- `dados.json` em `D:\AgenteMarcio\app`: conversa, memória, tarefas,
  aprovações, galeria e histórico de ações. Para backup, copie ele.
- Projetos: `D:\AgenteMarcio\projetos` · Imagens:
  `D:\AgenteMarcio\imagens` · Foto de referência (cópia local,
  apagável na tela): `D:\AgenteMarcio\referencias` · Backups:
  `D:\AgenteMarcio\backups`.
- Nunca guarde senha, token ou chave na memória do Agente (Configurações → Privacidade e memória).

## O que esta versão faz — e o que ainda não faz

Faz: identidade visual própria (carmim/areia, Rota Aprovada), abertura de um clique sem janela preta, conversa em português com Parar, criar imagem do zero com
galeria, **programação com ferramentas e aprovação** (arquivos, git,
programas liberados, backup), voz opcional do navegador, status do
cérebro, Modo live/jogo, memória visível e apagável, tarefas e
pedidos de aprovação manuais.

Ainda não faz (fases seguintes, com calma): aplicativo instalável de
verdade (casca própria, abrir com o Windows, atualização pelo app),
rodar testes/scripts, várias fotos de referência de uma vez, vídeo, celular,
e-mail/agenda/drive e qualquer provedor externo ligado.

## Atualizações futuras — o caminho prático

Cada versão nova chega como **pacote de atualização pequeno** para
extrair por cima de `D:\AgenteMarcio\app`, substituindo só o código.
`dados.json`, `config.json`, `projetos`, `imagens` e `backups` nunca
entram no pacote e nunca são apagados. O atalho continua o mesmo.
Quando o Agente virar aplicativo instalável, esse passo some e a
atualização passa a ser pelo próprio app.

## Anexo padronizado e histórico oculto (v0.4.6)

Botão de anexar igual em Conversa, Criar, Programação e Pesquisar. Imagem ou arquivo de texto/código até cerca de 4 MB, com chip e remover; arquivo sensível bloqueado. Anexo fica no PC: na Pesquisar ele nunca vai para a busca, só entra como contexto local da síntese. Histórico de ações/pesquisas oculto por padrão, abre no botãozinho Histórico. Composer fixo embaixo em Conversa e Programação, rolagem só nas mensagens.

## Configurações e aparência (v0.4.7)

Nova aba **Configurações**, sem conta, nuvem ou assinatura, com seções limpas:
**Aparência** (modo claro, escuro ou seguir o sistema e 8 paletas sólidas que
conversam com a logo Rota Aprovada — padrão continua carmim/areia — com prévia
ao vivo e escolha salva neste aparelho), **Voz** (voz do navegador e
velocidade, as mesmas da ligação), **Privacidade e memória** (a memória saiu
da lateral e mora aqui, discreta: ver, editar e apagar), **Permissões e
aprovações** (resumo do que sempre pede o seu OK), **Armazenamento e backup**
(onde mora a casa do Agente e botão de backup em ZIP com dados + projetos,
sensível fora), **Atualizações** (versão da tela, rodando e em disco) e
**Sobre**. Motores e comportamento das outras abas intactos.
