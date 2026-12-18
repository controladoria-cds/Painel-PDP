# Painel de Prevenção de Perdas · CDMI Itajaí

- Site estático no GitHub Pages. Sem servidor, sem login.
- **Usar:** abra o site, clique em *Importar planilhas* (ou solte os arquivos) e escolha a competência.
- **Privacidade:** as planilhas são lidas no seu navegador e guardadas nele (IndexedDB). Nada é enviado. CPF e contatos não são guardados. Macros não são executadas.
- **Demonstração:** *Ver com dados fictícios* mostra o painel sem planilha.
- **Fontes do marco 1 (.xlsx/.xlsm):** Expedido Mês, Check List Auditoria, Check List Erros, Pré-frio, LFTG0171. Cada arquivo é reconhecido pelo cabeçalho.
- **Teste local:** `node --test tests/` (Node 22+). Rodar o site: `python -m http.server 8123` na raiz e abrir `http://127.0.0.1:8123`.
- **Publicar:** push na `main` roda os testes e publica (Settings → Pages → Source: GitHub Actions).
- **Regras e pendências:** `REGRAS.md`. **Contexto:** `PRODUCT.md`, `DESIGN.md`.
- **Fora do marco 1:** abas Produtividade, Anomalias, Devoluções, Aderência, Pré-frio e amostragem; CSVs WYMS (461 MB); reconciliação com o Excel.
- Biblioteca: SheetJS 0.20.3 em `js/vendor/` (Apache-2.0).
