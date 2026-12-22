# Cyber Study Hub

Aplicativo local para estudar cibersegurança no Windows. Inclui uma trilha de 50 atividades, aulas guiadas, laboratórios sintéticos, projetos de portfólio, revisão espaçada, glossário e registro de progresso.

## Como estudar

Na Academia, abra uma das 50 aulas e leia a situação inicial. Em **Ver exemplos resolvidos**, tente prever a conclusão antes de conferir o raciocínio. A aba **Prática** guarda a resposta curta, a escolha e a explicação escrita. As duas primeiras recebem correção automática. A terceira tem um modelo para autoavaliação. Há soluções para a prática independente e o desafio.

Em **Laboratórios**, filtre por **Interativos** para resolver tabelas dentro do painel. A aba **Cenário** permite baixar a amostra original. Escolha as linhas na aba **Prática**, confira os motivos e use **Recomeçar** para tentar de novo. O laboratório de Python inclui um programa opcional para conferir o CSV. Nos 61 laboratórios há três dicas e uma solução comentada.

O treino não altera a nota. Para aprovar a aula, acerte ao menos 3 das 4 questões. Nos laboratórios também é preciso registrar as etapas realizadas e escrever pelo menos 20 caracteres de evidência. As respostas e seleções acompanham o backup local.

## Dados e privacidade

O aplicativo não usa login, API ou sincronização remota. Conteúdo do curso, tema, notas, sessões, histórico, avaliações e progresso ficam no armazenamento local do perfil do app. Exporte o backup JSON para transferir seus estudos. O backup não é criptografado; não inclua senhas nem tokens nas notas.

A interface e os dados do curso são servidos pelo app em loopback no próprio PC. Alguns materiais de referência e atividades opcionais abrem sites externos quando selecionados; o progresso do usuário não é enviado a esses sites.

## Arquivos

- `dist/index.html` — telas de estudo, leitor por etapas e interações.
- `dist/hub.css` e `dist/workspace.js` — visual, navegação, painel e busca geral por Ctrl+K.
- `dist/practice.js` e `dist/practice.css` — exemplos comentados, treino, tabelas e correções.
- `dist/samples/` — amostras fictícias e programa opcional de análise do CSV.
- `dist/assets/` — fontes, ícones, marca e ilustração locais com as licenças das dependências.
- `app/CyberStudyHub.ico` — ícone multirresolução do Windows, já incluído. Para recriá-lo opcionalmente, instale `@resvg/resvg-js` como dependência de desenvolvimento e execute `node app/make-icon.mjs`.
- `dist/tasks.json` — 50 atividades com instruções e critérios de conclusão.
- `dist/course.json` — aulas guiadas e pré-requisitos.
- `dist/labs.json` — laboratórios locais com dados sintéticos.
- `dist/projects.json` — projetos de portfólio em etapas.
- `dist/study-tools.json` — flashcards, glossário e biblioteca de referência.
- `docs/PLATFORM-ROADMAP.md` — visão geral e limites.

## Executar

Execute `app/install-start-menu.ps1` uma vez para criar o atalho do Menu Iniciar. O launcher oculto abre o app com ícone e servidor integrado sem mostrar janela de terminal. WebView2 é necessário. O progresso continua neste perfil entre inicializações; use a função de backup para movê-lo a outro computador.

## Verificações

`node --test tests/*.test.cjs`

