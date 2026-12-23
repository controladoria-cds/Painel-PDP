# Painel de Prevenção de Perdas · CDMI Itajaí

- Site estático no GitHub Pages. Sem servidor, sem login.
- **Usar:** abra o site, clique em *Importar planilhas* (ou solte os arquivos) e escolha a competência.
- **Privacidade:** as planilhas são lidas no seu navegador e guardadas nele (IndexedDB). Nada é enviado. CPF e contatos não são guardados. Macros não são executadas.
- **Demonstração:** *Ver com dados fictícios* mostra o painel sem planilha.
- **Menu lateral:** Visão geral (resumo de todos os processos), Auditorias e produtividade, Anomalias de expedição, Devoluções, Testes de aderência, Pré-frio e amostragem, Importação (inclui o cadastro de usuários WYMS 0102001W: só login e nome).
- **Fontes (.xlsx/.xlsm):** Expedido Mês, Check List Auditoria/Erros/Teste de Aderência, Amostragem, Pré-frio, LFTG0171, LEMG0148, Base Itens, Custo Item, Frete viagem Placa OE. CSV do WYMS (qualquer tamanho): 0406119W, 0406132W, 0406120W, 0403035W, 0501107W, 0406107W. Reconhecidas pelo cabeçalho.
- **Teste local:** `node --test` (Node 22+). Rodar o site: `python -m http.server 8123` na raiz e abrir `http://127.0.0.1:8123`.
- **Publicar:** push na `main` roda os testes e publica (Settings → Pages → Source: GitHub Actions).
- **Regras e pendências:** `REGRAS.md`. **Contexto:** `PRODUCT.md`, `DESIGN.md`.
- **Fora desta versão:** devolução de carga completa/TSP, rondas, HashData × WYMS, reconciliação com o Excel.
- Biblioteca: SheetJS 0.20.3 em `js/vendor/` (Apache-2.0).
