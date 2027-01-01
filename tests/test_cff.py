# Testes automáticos do CFF (rodam no GitHub antes de gerar o APK e o site).
# Rodar no PC: pip install pytest playwright && playwright install chromium && pytest tests
import json
from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

URL = (Path(__file__).resolve().parent.parent / "www" / "index.html").as_uri()


@pytest.fixture(scope="module")
def navegador():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture()
def pg(navegador):
    ctx = navegador.new_context(viewport={"width": 390, "height": 1400}, accept_downloads=True)
    page = ctx.new_page()
    page.erros = []
    page.on("pageerror", lambda e: page.erros.append(str(e)))
    page.add_init_script("navigator.clipboard.writeText=async t=>{window.__txt=t}")
    page.goto(URL)
    page.wait_for_timeout(300)
    yield page
    assert page.erros == [], page.erros
    ctx.close()


def T(pg, sel):
    return pg.inner_text(sel).replace("\xa0", " ").strip()


def lanca(pg, dia, *itens):
    pg.click(f'[data-d="{dia}"]')
    for k in itens:
        pg.click(f'[data-p="{k}"]')


def despesa(pg, valor, reemb=False):
    pg.click("#despNova")
    pg.keyboard.type(valor)
    if reemb:
        pg.locator("#despRows .dRow").last.locator('[data-f="reemb"]').check()


def test_abre_sem_erro_e_mostra_versao(pg):
    assert T(pg, "#verN") == "teste"
    assert T(pg, "#kT") == "R$ 0,00"
    assert not pg.is_visible("#avisoSalvar") and not pg.is_visible("#cobrar")


def test_total_despesa_lucro_e_reembolso(pg):
    lanca(pg, "4", "e", "a")  # 150 + 25
    despesa(pg, "35,50")
    despesa(pg, "20", reemb=True)
    assert T(pg, "#kT") == "R$ 195,00"  # 175 + 20 de reembolso
    assert T(pg, "#totD") == "R$ 55,50"
    assert T(pg, "#totL") == "R$ 139,50"
    pg.click("#perMes")
    pg.click("#copia")
    pg.wait_for_timeout(300)
    txt = pg.evaluate("window.__txt").replace("\xa0", " ")
    assert "Reembolso de despesas: R$ 20,00" in txt and "*Total: R$ 195,00*" in txt


def test_exportar_pergunta_antes_de_cobrar_e_parcial(pg):
    lanca(pg, "4", "e")
    pg.click("#perMes")
    pg.click("#copia")
    pg.wait_for_timeout(300)
    assert T(pg, "#recV") == "R$ 0,00"  # não registra sozinho
    assert pg.is_visible("#cobrar")
    pg.click("#cobrar")
    assert T(pg, "#recV") == "R$ 150,00"
    pg.click("[data-pa]")
    pg.fill(".recI .parc input", "100")
    pg.click("[data-ps]")
    assert T(pg, "#recV") == "R$ 50,00"
    pg.click("[data-pg]")
    assert T(pg, "#recV") == "R$ 0,00"


def test_anexo_por_cliente(pg):
    pg.evaluate("localStorage.setItem('cff-anexo-c1',JSON.stringify({src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',num:'77',tipo:'nf'}))")
    pg.reload()
    pg.wait_for_timeout(400)
    assert pg.is_visible("#nfBox") and pg.input_value("#nfNum") == "77"
    pg.click("#cliNovo")
    pg.fill("#cliNome", "Banda X")
    pg.click("#cliOk")
    pg.wait_for_timeout(200)
    assert not pg.is_visible("#nfBox")
    pg.select_option("#cli", label="Cliente principal")
    pg.wait_for_timeout(300)
    assert pg.input_value("#nfNum") == "77"


def test_varios_dias_com_despesa(pg):
    pg.click("#modo")
    pg.click('[data-d="10"]')
    pg.click('[data-d="11"]')
    pg.click('[data-mp="e"]')
    pg.fill("#mdVal", "30")
    pg.click("#aplica")
    assert T(pg, "#kT") == "R$ 300,00"
    assert T(pg, "#totD") == "R$ 60,00"


def test_despesas_do_mes_e_copiar(pg):
    lanca(pg, "4", "e")
    pg.click("#gerNova")
    pg.keyboard.type("80")
    assert T(pg, "#totD") == "R$ 80,00"
    assert T(pg, "#kM") == "R$ 70,00"
    pg.click("#next")
    pg.click("#gerCopia")
    assert T(pg, "#totD") == "R$ 80,00"


def test_aviso_quando_nao_consegue_salvar(pg):
    pg.evaluate("() => { Storage.prototype.setItem = function(){ throw new Error('cheio') } }")
    lanca(pg, "4", "e")
    assert pg.is_visible("#avisoSalvar")


def test_lembrete_de_backup(pg):
    lanca(pg, "4", "e")
    pg.reload()
    pg.wait_for_timeout(4600)
    assert pg.is_visible("#avisoBkp")


def test_preco_congelado(pg):
    lanca(pg, "4", "a")
    pg.fill("#pa", "40")
    assert T(pg, "#kT") == "R$ 25,00"
    lanca(pg, "5", "a")
    assert T(pg, "#kT") == "R$ 65,00"


def test_relatorio_csv(pg):
    lanca(pg, "4", "e")
    despesa(pg, "50")
    pg.click("#relAbre")
    pg.wait_for_timeout(400)
    assert "R$ 100,00" in T(pg, "#relCont .rK")
    with pg.expect_download() as d:
        pg.click("#relCsv")
    texto = Path(d.value.path()).read_text(encoding="utf-8-sig")
    assert "Despesa" in texto and "150,00" in texto


def test_backup_ida_e_volta(pg, tmp_path):
    lanca(pg, "4", "e")
    pg.click("#gerNova")
    pg.keyboard.type("10")
    with pg.expect_download() as d:
        pg.click("#projSalva")
    arq = tmp_path / "p.json"
    d.value.save_as(arq)
    dados = json.loads(arq.read_text(encoding="utf-8"))
    assert dados["app"] == "CFF" and dados["formato"] == 3
    pg.evaluate("localStorage.clear()")
    pg.reload()
    pg.wait_for_timeout(300)
    pg.set_input_files("#projArq", str(arq))
    pg.wait_for_timeout(300)
    assert T(pg, "#kT") == "R$ 150,00" and T(pg, "#totD") == "R$ 10,00"


def test_item_por_hora_e_hora_extra(pg):
    pg.click("#itEd")
    pg.click("#itNovo")
    pg.fill("#itRows .itR:last-child .nm", "Hora técnica")
    pg.select_option("#itRows .itR:last-child .tp", "hora")
    pg.click("#itExtraB")
    ks = pg.eval_on_selector_all("#tabRows input", "e=>e.map(x=>x.dataset.k)")
    hora, extra = ks[-2], ks[-1]
    pg.fill(f"#p{hora}", "40")
    assert pg.input_value(f"#p{extra}") == "60,00"
    pg.click('[data-d="6"]')
    pg.fill(f"#q{hora}", "2:30")
    assert T(pg, "#dtotV") == "R$ 100,00"
    pg.click(f'[data-p="{extra}"]')
    assert T(pg, "#dtotV") == "R$ 130,00"
    assert "2,5 h" in T(pg, "#totB")


def test_ocultar_item_usado(pg):
    lanca(pg, "4", "j")
    pg.click("#itEd")
    pg.click("#itRows .itR:nth-child(2) .rm")
    assert "Janta" not in T(pg, "#tabRows")
    assert T(pg, "#kT") == "R$ 30,00"


def test_extenso(pg):
    src = (Path(__file__).resolve().parent.parent / "www" / "app.js").read_text()
    a = src.index("function extenso(v){")
    b = src.index("// ===== PDF do fechamento")
    fn = src[a:b]
    e = lambda v: pg.evaluate(f"(()=>{{{fn}; return extenso({v})}})()")
    assert e(1) == "um real"
    assert e(150.5) == "cento e cinquenta reais e cinquenta centavos"
    assert e(1234.01) == "mil duzentos e trinta e quatro reais e um centavo"
    assert e(2000) == "dois mil reais"
    assert e(1100) == "mil e cem reais"


def test_fechamento_e_recibo_pdf(pg):
    lanca(pg, "4", "e")
    pg.fill("#pixNome", "Luis H Fonseca")
    pg.fill("#emDoc", "123.456.789-00")
    with pg.expect_download() as d:
        pg.click("#fechPdf")
    assert d.value.suggested_filename.endswith(".pdf")
    pg.click("#recReg")
    pg.click("#recLista [data-pg]")
    with pg.expect_download() as d2:
        pg.click("#recLista [data-rc]")
    assert "recibo-001" in d2.value.suggested_filename
