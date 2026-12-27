# Busca local opcional (SearXNG)

A aba Pesquisar funciona sem isto, usando busca pública sem chave.
Esta pasta é só para quem quiser a busca rodando no próprio PC,
escondida atrás do Agente, sem chave paga e sem aparecer na tela.

Caminho guiado (a Luna conduz por prints, um clique de cada vez):

1. Instalar o Docker Desktop pelo site oficial, se ainda não tiver.
2. Copiar esta pasta `pesquisa-local` para `D:\AgenteMarcio\pesquisa`.
3. Criar a pasta `searxng` dentro dela com o arquivo `settings.yml`
   desta pasta (formato JSON liberado para o Agente consultar).
4. Subir o serviço pela interface do Docker Desktop ou pelo comando
   que a Luna passar na hora — você não precisa decorar nada.
5. Abrir o Agente, aba Pesquisar, e pesquisar: ele passa a usar a
   busca local sozinho (`http://127.0.0.1:8888`).

Sem Docker, nada quebra: a busca pública sem chave continua valendo,
com o limite honesto de poder ser limitada pelo serviço público.
