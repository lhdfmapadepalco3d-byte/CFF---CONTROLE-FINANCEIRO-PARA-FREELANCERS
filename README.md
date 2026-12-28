
CFF controle financeiro para freelancer 

## Versão, testes e backup (dez/2026)

- **Versão única:** `1.1.N`, onde N é o número de commits. A mesma versão sai no APK, no instalador do Windows e no site, e aparece no rodapé do app e no PDF do relatório.
- **Testes automáticos:** `tests/test_cff.py` roda no GitHub antes de gerar o APK e o site. Se algum teste falhar, nada é publicado. No PC: `pip install pytest playwright`, `playwright install chromium`, `pytest tests`.
- **Backup automático:** a cada 7 dias de uso, o Windows salva em `Documentos\CFF\Backups` e o Android em `Documentos/CFF`, guardando os 8 mais novos. No iPhone aparece um lembrete para usar "Salvar projeto".
- **Código:** `www/index.html` (tela), `www/app.css` (visual) e `www/app.js` (lógica).
