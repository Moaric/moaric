# Moaric

**Ele ajuda. Você aprova.**

Agente de IA pessoal que roda no computador da pessoa: privado, sem custo por uso. Conversa, cria imagens, ajuda a programar com aprovação, pesquisa com fontes e lembra do que importa — nada sensível sem o ok do dono.

Este repositório guarda só o código do aplicativo (pasta `app/`), as notas da versão (`notas.json`) e o manifesto de atualização (`atualizacao.json`). Nenhum dado pessoal, senha ou segredo entra aqui.

## Atualização automática

Publicar é automático: ao subir código novo em `app/` com a versão nova, o GitHub Actions (`.github/workflows/publicar.yml`) gera o ZIP de atualização, cria a Release com o pacote e atualiza `atualizacao.json` com tamanho e SHA-256 corretos. Ninguém baixa ZIP nem sobe arquivo na mão.

O Moaric confere `atualizacao.json`, avisa quando há versão nova e só atualiza com um clique do dono. Antes de aplicar, confere o tamanho e o SHA-256 do pacote, guarda backup da versão atual e preserva os dados e as configurações.
