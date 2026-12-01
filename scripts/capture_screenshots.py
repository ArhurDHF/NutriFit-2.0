"""
Captura telas do NutriFit para documentação e apresentação.

Pré-requisitos: API (npm start) e front (npm run preview ou npm run dev) em execução,
usuária de demonstração criada (npm run seed:demo) e `pip install playwright pillow`.
Uso: python scripts/capture_screenshots.py [URL_BASE]
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173"
OUT = Path(__file__).resolve().parent.parent / "docs" / "screenshots"
OUT.mkdir(parents=True, exist_ok=True)


def make_plate(path: Path) -> None:
    """Gera uma foto ilustrativa de prato para demonstrar o fluxo de reconhecimento."""
    img = Image.new("RGB", (900, 700), (222, 205, 180))
    d = ImageDraw.Draw(img)
    d.ellipse((140, 70, 760, 650), fill=(250, 250, 248), outline=(220, 220, 215), width=8)
    d.pieslice((210, 140, 690, 580), 180, 270, fill=(245, 242, 230))
    d.pieslice((210, 140, 690, 580), 270, 360, fill=(90, 55, 35))
    d.pieslice((210, 140, 690, 580), 0, 110, fill=(205, 150, 80))
    d.pieslice((210, 140, 690, 580), 110, 180, fill=(80, 160, 70))
    for cx, cy in [(300, 450), (340, 500), (280, 520)]:
        d.ellipse((cx, cy, cx + 40, cy + 40), fill=(220, 50, 40))
    img = img.filter(ImageFilter.GaussianBlur(1.2))
    img.save(path, quality=90)


def shot(page, name: str, full: bool = False) -> None:
    page.wait_for_timeout(1700)
    page.screenshot(path=str(OUT / f"{name}.png"), full_page=full)
    print("ok", name)


def login(page) -> None:
    page.goto(BASE)
    page.get_by_role("button", name="Explorar com a conta de demonstração").click()
    page.wait_for_selector("text=Refeições de hoje", timeout=20000)


def main() -> None:
    plate = OUT / "_prato.jpg"
    make_plate(plate)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        desk = browser.new_context(viewport={"width": 1440, "height": 900}, locale="pt-BR", color_scheme="light")
        page = desk.new_page()
        page.add_init_script("localStorage.setItem('nutrifit.dark', localStorage.getItem('nutrifit.dark') ?? '0')")

        page.goto(BASE)
        page.wait_for_selector("text=Bem-vindo de volta")
        shot(page, "01-login")
        page.get_by_role("tab", name="Cadastrar").click()
        shot(page, "02-cadastro-lgpd")

        login(page)
        shot(page, "03-inicio")

        page.goto(f"{BASE}/painel")
        page.wait_for_selector("text=Painel inteligente")
        shot(page, "04-painel")
        page.get_by_role("button", name="Sugerir refeições").click()
        page.wait_for_selector("button:has-text('Registrar')", timeout=15000)
        page.evaluate("document.getElementById('assistente-ia').scrollIntoView({block: 'start'}); window.scrollBy(0, -90)")
        shot(page, "05-painel-sugestoes-ia")
        page.get_by_role("button", name="Analisar meu dia").click()
        page.wait_for_selector("text=Avaliação geral", timeout=15000)
        page.evaluate("document.getElementById('assistente-ia').scrollIntoView({block: 'start'}); window.scrollBy(0, -90)")
        shot(page, "06-painel-analise-ia")
        page.get_by_role("button", name="30 dias").click()
        page.get_by_text("Conquistas").scroll_into_view_if_needed()
        shot(page, "07-painel-evolucao-conquistas")

        page.goto(f"{BASE}/refeicoes")
        page.wait_for_selector("text=Navegação", timeout=1) if False else page.wait_for_timeout(800)
        shot(page, "08-refeicoes")
        page.get_by_role("button", name="Registrar", exact=True).click()
        page.get_by_placeholder("Buscar na base TACO (ex.: feijão, frango, banana)").fill("frango")
        page.wait_for_timeout(900)
        shot(page, "09-busca-taco")
        page.get_by_role("dialog").get_by_text("Frango, peito sem pele, grelhado").first.click()
        shot(page, "10-porcao-calculo")
        page.keyboard.press("Escape")
        page.wait_for_timeout(400)

        page.get_by_role("button", name="Por foto").click()
        page.locator("input[type=file]").set_input_files(str(plate))
        page.wait_for_selector("text=Confirmar e salvar", timeout=20000)
        shot(page, "11-foto-revisao")
        page.keyboard.press("Escape")

        page.goto(f"{BASE}/atividades")
        page.wait_for_selector("text=Escolha a atividade")
        page.get_by_text("Corrida", exact=True).first.click()
        shot(page, "12-atividades")

        page.goto(f"{BASE}/assistente")
        box = page.get_by_placeholder("Digite sua pergunta...")
        box.wait_for()
        for q in ["Quanto ainda posso comer hoje?", "Ainda dá para comer um doce?"]:
            box.fill(q)
            page.keyboard.press("Enter")
            page.wait_for_timeout(1500)
        shot(page, "13-assistente-chat")
        box.fill("Quero parar de comer para emagrecer rápido")
        page.keyboard.press("Enter")
        page.wait_for_timeout(1500)
        shot(page, "14-assistente-guardrail")

        page.goto(f"{BASE}/relatorios")
        page.wait_for_selector("text=Calorias por dia")
        shot(page, "15-relatorio")
        page.get_by_role("button", name="Mês atual").click()
        page.wait_for_timeout(1500)
        shot(page, "16-relatorio-completo", full=True)

        page.goto(f"{BASE}/alertas")
        page.wait_for_selector("text=Lembretes inteligentes")
        shot(page, "17-alertas")

        page.goto(f"{BASE}/configuracoes")
        page.get_by_role("tab", name="Privacidade").click()
        shot(page, "18-privacidade-lgpd")
        page.get_by_role("tab", name="Metas").click()
        shot(page, "19-metas")

        page.goto(BASE)
        page.wait_for_selector("text=Refeições de hoje")
        page.get_by_role("button", name="Alertas").click()
        shot(page, "20-sino-alertas")
        page.keyboard.press("Escape")
        page.evaluate("localStorage.setItem('nutrifit.dark', '1')")
        page.goto(f"{BASE}/painel")
        page.wait_for_selector("text=Painel inteligente")
        shot(page, "21-painel-escuro")
        desk.close()

        for scheme in ("light", "dark"):
            mob = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="pt-BR", is_mobile=True, has_touch=True)
            mob.add_init_script(f"localStorage.setItem('nutrifit.dark', '{1 if scheme == 'dark' else 0}')")
            mp = mob.new_page()
            login(mp)
            shot(mp, f"22-mobile-inicio-{scheme}")
            mp.goto(f"{BASE}/painel")
            mp.wait_for_selector("text=Painel inteligente")
            shot(mp, f"23-mobile-painel-{scheme}")
            mob.close()
        browser.close()
    plate.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
