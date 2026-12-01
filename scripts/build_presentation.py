"""
Gera a apresentação do NutriFit (PPTX) com as capturas de tela reais do sistema.
Uso: python scripts/build_presentation.py [saida.pptx]
Requer: pip install python-pptx pillow e as imagens em docs/screenshots (scripts/capture_screenshots.py).
"""
import json
import sys
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt, Emu

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "docs" / "screenshots"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent / "NutriFit_Apresentacao.pptx"
STATS_FILE = ROOT / "docs" / "build-stats.json"

GREEN = RGBColor(0x16, 0xA3, 0x4A)
GREEN_DARK = RGBColor(0x0F, 0x5F, 0x3A)
TEAL = RGBColor(0x0F, 0x76, 0x6E)
INK = RGBColor(0x0F, 0x17, 0x2A)
MUTED = RGBColor(0x64, 0x74, 0x8B)
LIGHT = RGBColor(0xF1, 0xF5, 0xF9)
MINT = RGBColor(0xDC, 0xFC, 0xE7)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
AMBER = RGBColor(0xF5, 0x9E, 0x0B)
BLUE = RGBColor(0x3B, 0x82, 0xF6)
VIOLET = RGBColor(0x8B, 0x5C, 0xF6)
RED = RGBColor(0xEF, 0x44, 0x44)

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]
SW, SH = prs.slide_width, prs.slide_height
counter = {"n": 0}


def rect(slide, x, y, w, h, fill, shape=MSO_SHAPE.RECTANGLE, line=None):
    s = slide.shapes.add_shape(shape, x, y, w, h)
    s.fill.solid()
    s.fill.fore_color.rgb = fill
    if line:
        s.line.color.rgb = line
        s.line.width = Pt(1)
    else:
        s.line.fill.background()
    s.shadow.inherit = False
    if shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        s.adjustments[0] = 0.08
    return s


def text(slide, x, y, w, h, content, size=16, color=INK, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, font="Segoe UI"):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = Inches(0.05)
    lines = content if isinstance(content, list) else [content]
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        r = p.add_run()
        r.text = line
        r.font.size = Pt(size)
        r.font.bold = bold
        r.font.color.rgb = color
        r.font.name = font
    return tb


def bullets(slide, x, y, w, h, items, size=16, color=INK, gap=6):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.space_after = Pt(gap)
        if isinstance(item, tuple):
            head, rest = item
            r = p.add_run()
            r.text = "● "
            r.font.color.rgb = GREEN
            r.font.size = Pt(size - 4)
            r = p.add_run()
            r.text = head
            r.font.bold = True
            r.font.size = Pt(size)
            r.font.color.rgb = color
            r.font.name = "Segoe UI"
            r = p.add_run()
            r.text = f" — {rest}" if rest else ""
            r.font.size = Pt(size)
            r.font.color.rgb = MUTED if color == INK else color
            r.font.name = "Segoe UI"
        else:
            r = p.add_run()
            r.text = "● "
            r.font.color.rgb = GREEN
            r.font.size = Pt(size - 4)
            r = p.add_run()
            r.text = item
            r.font.size = Pt(size)
            r.font.color.rgb = color
            r.font.name = "Segoe UI"
    return tb


def image(slide, name, x, y, w, h, border=True):
    path = SHOTS / f"{name}.png"
    if not path.exists():
        rect(slide, x, y, w, h, LIGHT, MSO_SHAPE.ROUNDED_RECTANGLE)
        text(slide, x, y, w, h, f"[{name}]", 14, MUTED, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
        return
    with Image.open(path) as im:
        iw, ih = im.size
    scale = min(w / iw, h / ih)
    pw, ph = int(iw * scale), int(ih * scale)
    px, py = x + (w - pw) // 2, y + (h - ph) // 2
    if border:
        shadow = rect(slide, px + Emu(38100), py + Emu(38100), pw, ph, RGBColor(0xCB, 0xD5, 0xE1), MSO_SHAPE.RECTANGLE)
        shadow.fill.transparency = 0.3
    pic = slide.shapes.add_picture(str(path), px, py, pw, ph)
    if border:
        pic.line.color.rgb = RGBColor(0xE2, 0xE8, 0xF0)
        pic.line.width = Pt(0.75)
    return pic


def new_slide(title=None, kicker=None, dark=False):
    counter["n"] += 1
    s = prs.slides.add_slide(BLANK)
    rect(s, 0, 0, SW, SH, INK if dark else WHITE)
    if title:
        rect(s, Inches(0.6), Inches(0.55), Inches(0.12), Inches(0.75), GREEN)
        if kicker:
            text(s, Inches(0.85), Inches(0.42), Inches(10), Inches(0.4), kicker.upper(), 12, GREEN, True)
        text(s, Inches(0.85), Inches(0.68), Inches(11.8), Inches(0.8), title, 30, WHITE if dark else INK, True)
    # rodapé
    text(s, Inches(0.6), Inches(7.05), Inches(6), Inches(0.3), "NutriFit · TG — Fatec Carapicuíba · 2026", 10, MUTED)
    text(s, Inches(11.9), Inches(7.05), Inches(0.9), Inches(0.3), str(counter["n"]), 10, MUTED, align=PP_ALIGN.RIGHT)
    return s


def card(slide, x, y, w, h, title, body, accent=GREEN, title_size=16, body_size=12, fill=LIGHT):
    rect(slide, x, y, w, h, fill, MSO_SHAPE.ROUNDED_RECTANGLE)
    rect(slide, x, y + Inches(0.15), Inches(0.07), h - Inches(0.3), accent)
    text(slide, x + Inches(0.2), y + Inches(0.12), w - Inches(0.3), Inches(0.45), title, title_size, INK, True)
    text(slide, x + Inches(0.2), y + Inches(0.55), w - Inches(0.3), h - Inches(0.6), body, body_size, MUTED)


def stat(slide, x, y, w, value, label, color=GREEN):
    text(slide, x, y, w, Inches(0.9), value, 40, color, True)
    text(slide, x, y + Inches(0.85), w, Inches(0.9), label, 12, MUTED)


def table(slide, x, y, w, rows, col_widths, header_fill=GREEN_DARK, size=11, row_h=0.38):
    shape = slide.shapes.add_table(len(rows), len(rows[0]), x, y, w, Inches(row_h * len(rows)))
    tbl = shape.table
    for i, cw in enumerate(col_widths):
        tbl.columns[i].width = Inches(cw)
    for r, row in enumerate(rows):
        for c, val in enumerate(row):
            cell = tbl.cell(r, c)
            cell.text = ""
            p = cell.text_frame.paragraphs[0]
            run = p.add_run()
            run.text = val
            run.font.size = Pt(size)
            run.font.name = "Segoe UI"
            run.font.bold = r == 0
            run.font.color.rgb = WHITE if r == 0 else INK
            cell.fill.solid()
            cell.fill.fore_color.rgb = header_fill if r == 0 else (LIGHT if r % 2 else WHITE)
            cell.margin_left = cell.margin_right = Inches(0.08)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
    return tbl


def box_label(slide, x, y, w, h, title, lines, fill, fg=WHITE):
    rect(slide, x, y, w, h, fill, MSO_SHAPE.ROUNDED_RECTANGLE)
    text(slide, x + Inches(0.15), y + Inches(0.1), w - Inches(0.3), Inches(0.45), title, 15, fg, True)
    text(slide, x + Inches(0.15), y + Inches(0.55), w - Inches(0.3), h - Inches(0.6), lines, 11, fg)


def arrow(slide, x1, y1, x2, y2, color=MUTED):
    c = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, x1, y1, x2, y2)
    c.line.color.rgb = color
    c.line.width = Pt(2)
    ln = c.line._get_or_add_ln()
    tail = ln.makeelement("{http://schemas.openxmlformats.org/drawingml/2006/main}tailEnd", {"type": "triangle"})
    ln.append(tail)


stats = json.loads(STATS_FILE.read_text(encoding="utf-8")) if STATS_FILE.exists() else {}

# 1. Capa ------------------------------------------------------------------
counter["n"] += 1
s = prs.slides.add_slide(BLANK)
rect(s, 0, 0, SW, SH, GREEN_DARK)
band = rect(s, 0, 0, Inches(7.4), SH, GREEN)
deco = rect(s, Inches(5.6), Inches(-1.5), Inches(4), Inches(4), RGBColor(0x22, 0xC5, 0x5E), MSO_SHAPE.OVAL)
deco.fill.transparency = 0.6
text(s, Inches(0.8), Inches(0.8), Inches(6), Inches(0.4), "FATEC CARAPICUÍBA · ANÁLISE E DESENVOLVIMENTO DE SISTEMAS", 12, MINT, True)
text(s, Inches(0.8), Inches(1.6), Inches(6.4), Inches(1.2), "NutriFit", 72, WHITE, True)
text(s, Inches(0.8), Inches(2.9), Inches(6.3), Inches(1.6), "Sistema web de acompanhamento nutricional com dashboards e insights apoiados por inteligência artificial", 22, WHITE)
text(
    s,
    Inches(0.8),
    Inches(4.75),
    Inches(6.3),
    Inches(1.7),
    [
        "Albert Vinicios de Oliveira Macedo · Alexandre Kendee Fushimi Junior",
        "Arthur Davi Holanda Fernandes · Gustavo Ribeiro Borges",
        "Vinicius Fonseca Moura",
        "",
        "Orientador: Prof. Luiz Sergio de Souza · 2026",
    ],
    13,
    MINT,
)
image(s, "22-mobile-inicio-light", Inches(7.9), Inches(0.45), Inches(2.4), Inches(6.6), border=False)
image(s, "23-mobile-painel-dark", Inches(10.45), Inches(0.45), Inches(2.4), Inches(6.6), border=False)

# 2. Problema --------------------------------------------------------------
s = new_slide("Por que as pessoas desistem de acompanhar a alimentação?", "O problema")
stat(s, Inches(0.85), Inches(1.75), Inches(2.9), "24,3%", "adultos com obesidade nas capitais em 2023 (11,8% em 2006) — Vigitel", RED)
stat(s, Inches(3.95), Inches(1.75), Inches(2.9), "44,5%", "abandonaram apps de saúde pelo tempo gasto para inserir dados — Krebs e Duncan (2015)", AMBER)
stat(s, Inches(7.05), Inches(1.75), Inches(2.9), "86,4%", "desistiram de um app de fotos após 1 ou nenhuma foto — Helander et al. (2014)", BLUE)
stat(s, Inches(10.15), Inches(1.75), Inches(2.6), "~70%", "mediana de abandono de apps de estilo de vida em 100 dias — Kidman et al. (2024)", VIOLET)
rect(s, Inches(0.85), Inches(4.25), Inches(11.65), Inches(2.45), LIGHT, MSO_SHAPE.ROUNDED_RECTANGLE)
text(s, Inches(1.1), Inches(4.4), Inches(11), Inches(0.5), "Três causas de desistência — e a resposta do NutriFit", 18, INK, True)
card(s, Inches(1.1), Inches(5.0), Inches(3.6), Inches(1.5), "Esforço de registrar", "Foto do prato com IA + busca na base TACO com cálculo automático por porção.", GREEN, fill=WHITE)
card(s, Inches(4.9), Inches(5.0), Inches(3.6), Inches(1.5), "Falta de retorno útil", "Painel com metas, tendências, comparação semanal e insights em linguagem simples.", BLUE, fill=WHITE)
card(s, Inches(8.7), Inches(5.0), Inches(3.6), Inches(1.5), "Dificuldade de manter a rotina", "Assistente conversacional 24h, lembretes no horário do usuário e conquistas.", VIOLET, fill=WHITE)

# 3. Objetivo e pilares ----------------------------------------------------
s = new_slide("Objetivo e pilares da solução", "Proposta")
text(
    s,
    Inches(0.85),
    Inches(1.6),
    Inches(11.6),
    Inches(1.2),
    "Reduzir o esforço de registro com IA e transformar dados de alimentação e atividade física em informação útil — painéis, alertas personalizados e assistente — com os dados tratados de forma segura e de acordo com a LGPD.",
    18,
    MUTED,
)
pillars = [
    ("Propósito", "Comer melhor no dia a dia, sem exigir conhecimento de nutrição.", GREEN),
    ("IA como diferencial", "Foto do prato, sugestões, análise do dia e chat com contexto.", VIOLET),
    ("Aplicação leve", "SPA com divisão de código, PWA instalável e tema escuro.", BLUE),
    ("Análise de dados (BI)", "Fatos × dimensões, KPIs e regras determinísticas de insight.", AMBER),
    ("Privacidade (LGPD)", "Consentimento específico, isolamento por usuário e direitos do titular.", TEAL),
]
for i, (t, b, c) in enumerate(pillars):
    x = Inches(0.85 + i * 2.37)
    rect(s, x, Inches(3.0), Inches(2.2), Inches(3.6), LIGHT, MSO_SHAPE.ROUNDED_RECTANGLE)
    rect(s, x, Inches(3.0), Inches(2.2), Inches(0.18), c)
    text(s, x + Inches(0.15), Inches(3.35), Inches(1.9), Inches(0.5), f"0{i + 1}", 30, c, True)
    text(s, x + Inches(0.15), Inches(4.15), Inches(1.9), Inches(0.8), t, 16, INK, True)
    text(s, x + Inches(0.15), Inches(4.95), Inches(1.9), Inches(1.6), b, 12, MUTED)

# 4. Antes x Agora ---------------------------------------------------------
s = new_slide("Do protótipo (TG1) à versão 2.0", "Evolução do sistema")
rows = [
    ["Aspecto", "Protótipo TG1", "NutriFit 2.0 (esta entrega)"],
    ["Autenticação", "Tela sem integração (login fictício)", "Cadastro/login com JWT, senha com scrypt, idade ≥ 18 anos"],
    ["Persistência", "Estado em memória (perdido ao recarregar)", "API REST + banco SQLite, dados entre dispositivos"],
    ["Base de alimentos", "13 itens fixos no código", "≈120 alimentos TACO + medidas caseiras + 10 receitas calculadas"],
    ["Registro por foto", "Planejado", "IA identifica itens, porções e confiança; usuário revisa (EXIF removido)"],
    ["Assistente", "2 botões (sugestões/análise)", "Chat com contexto + guardrails + sugestões registráveis em 1 clique"],
    ["Alertas", "Opções sem efeito", "Motor de regras (Quadro 9), silêncio, limite diário, notificações PWA"],
    ["Relatórios", "—", "Semanal/mensal/personalizado, PDF, CSV e compartilhamento"],
    ["LGPD", "RLS planejada", "Consentimentos revogáveis, exportação, exclusão de conta, auditoria"],
    ["Qualidade", "Sem testes · bundle único de 797 kB", f"{stats.get('tests', 28)} testes automatizados · código dividido por página"],
]
table(s, Inches(0.85), Inches(1.65), Inches(11.65), rows, [2.2, 3.9, 5.55], size=12, row_h=0.5)

# 5. Arquitetura -----------------------------------------------------------
s = new_slide("Arquitetura em camadas", "Arquitetura")
box_label(
    s, Inches(0.85), Inches(1.7), Inches(3.6), Inches(4.7), "Navegador (SPA)",
    ["React 18 + TypeScript + Vite", "Tailwind + shadcn/ui (Radix)", "Módulo analítico (funções puras)", "Validação Zod compartilhada", "Recharts (pacote separado)", "PWA: manifest + service worker", "Imagem reduzida e sem EXIF"], GREEN,
)
box_label(
    s, Inches(4.9), Inches(1.7), Inches(3.6), Inches(4.7), "API NutriFit (Node.js)",
    ["Express 5 · Helmet · CORS restrito", "JWT + scrypt · rate limiting", "Rotas REST validadas por Zod", "Motor de alertas agendado (1 h)", "Camada de IA com guardrails", "Auditoria e retenção (90 dias)", "Mesmo módulo analítico do front"], TEAL,
)
box_label(s, Inches(8.95), Inches(1.7), Inches(3.55), Inches(2.15), "Banco de dados", ["SQLite (node:sqlite) — 10 tabelas", "Toda consulta filtrada por user_id", "Migração Supabase/PostgreSQL + RLS"], INK)
box_label(s, Inches(8.95), Inches(4.25), Inches(3.55), Inches(2.15), "Provedor de IA (opcional)", ["Google Gemini (texto e visão)", "Chave apenas no servidor", "Sem chave: motor local determinístico"], VIOLET)
arrow(s, Inches(4.45), Inches(4.05), Inches(4.9), Inches(4.05))
arrow(s, Inches(8.5), Inches(2.8), Inches(8.95), Inches(2.8))
arrow(s, Inches(8.5), Inches(5.3), Inches(8.95), Inches(5.3))
text(s, Inches(0.85), Inches(6.5), Inches(11.6), Inches(0.5), "Critério: no cliente o que precisa responder rápido (indicadores, RNF03); no servidor o que precisa ficar protegido (chave da IA, regras de acesso, alertas).", 13, MUTED)

# 6. Tecnologias e dados ---------------------------------------------------
s = new_slide("Tecnologias e modelo de dados", "Arquitetura")
rows = [
    ["Camada", "Tecnologia", "Papel"],
    ["Interface", "React 18, TypeScript 5, Vite 5", "SPA com carregamento sob demanda"],
    ["Estilo", "Tailwind 3, shadcn/ui, lucide", "Interface responsiva, acessível, tema escuro"],
    ["Gráficos/dados", "Recharts, date-fns, Zod", "Painéis, datas em pt-BR, validação"],
    ["Back-end", "Node.js 22+, Express 5, node:sqlite", "API REST, persistência, agendamento"],
    ["Segurança", "JWT, scrypt, Helmet, rate-limit", "Sessões, senhas, cabeçalhos, cotas"],
    ["IA", "Gemini 2.0 Flash / motor local", "Sugestões, análise, chat, visão"],
    ["Qualidade", "Vitest, Supertest, Playwright", "Testes unitários, API e capturas"],
]
table(s, Inches(0.85), Inches(1.65), Inches(6.9), rows, [1.5, 2.6, 2.8], size=11, row_h=0.55)
tables = [
    ("users", "perfil, metas (JSON)"), ("consents", "histórico de consentimentos"), ("daily_logs", "água, peso, notas — único por dia"),
    ("meals", "refeições: macros, porção, origem"), ("activity_logs", "tipo, duração, MET, kcal"), ("food_items", "base TACO + medidas caseiras"),
    ("chat_messages", "conversas (retenção 90 dias)"), ("notification_settings", "lembretes, silêncio, limite"), ("alert_events", "alertas enviados (sem repetição)"),
    ("meal_recognitions", "resultado da foto + correções"), ("audit_log", "registro de operações (LGPD)"),
]
text(s, Inches(8.1), Inches(1.6), Inches(4.4), Inches(0.4), "Modelo de dados", 16, INK, True)
for i, (t, d) in enumerate(tables):
    y = Inches(2.05 + i * 0.43)
    rect(s, Inches(8.1), y, Inches(4.4), Inches(0.38), LIGHT if i % 2 == 0 else WHITE, MSO_SHAPE.ROUNDED_RECTANGLE)
    text(s, Inches(8.2), y + Inches(0.02), Inches(1.9), Inches(0.35), t, 11, GREEN_DARK, True, font="Consolas")
    text(s, Inches(10.05), y + Inches(0.03), Inches(2.45), Inches(0.35), d, 10, MUTED)


def screen_slide(title, kicker, shot, points):
    s = new_slide(title, kicker)
    image(s, shot, Inches(0.6), Inches(1.6), Inches(8.1), Inches(5.3))
    bullets(s, Inches(9.0), Inches(1.75), Inches(3.75), Inches(5.2), points, 14)
    return s


# 7+. Telas ---------------------------------------------------------------
screen_slide(
    "Cadastro com consentimento LGPD", "Conta e privacidade", "02-cadastro-lgpd",
    [("Idade mínima de 18 anos", "validada no cliente e no servidor"), ("Consentimento específico", "dados de saúde (art. 11, I) separado dos termos"), ("IA opcional", "autorização revogável a qualquer momento"), ("Política de privacidade", "acessível já no cadastro"), ("Conta demo", "para explorar o sistema")],
)
screen_slide(
    "Início: o dia em um olhar", "Experiência", "03-inicio",
    [("Anel de progresso", "consumo × meta calórica e saldo do dia"), ("Sequência de dias", "gamificação para manter a rotina"), ("Ações rápidas", "foto, busca, atividade e IA"), ("Água e peso", "registro em 1 toque, atualização otimista"), ("Insights automáticos", "regras do Quadro 4")],
)
screen_slide(
    "Painel inteligente", "Análise de dados", "04-painel",
    [("KPIs do Quadro 5", "consumo, progresso, saldo, gasto, macros"), ("Cálculo no navegador", "atualiza sem nova requisição (RNF03)"), ("Janelas de 7, 14 e 30 dias", "evolução de calorias e peso"), ("Comparação semanal", "variação % entre janelas"), ("Insights determinísticos", "mesmo dado → mesmo alerta")],
)
screen_slide(
    "Evolução, comparação e conquistas", "Análise de dados", "07-painel-evolucao-conquistas",
    [("Tendência de 30 dias", "com linha de meta"), ("Semana atual × anterior", "calorias e macronutrientes"), ("Conquistas", "sequência, proteína, hidratação, semana ativa, consistência"), ("Engajamento sem cobrança", "reforço positivo, não punição")],
)
screen_slide(
    "Registro na base TACO com cálculo automático", "Registro de refeições", "10-porcao-calculo",
    [("≈120 alimentos TACO", "valores por 100 g e fonte de cada item"), ("Busca sem acentos", "similaridade por trigramas (como pg_trgm)"), ("Medidas caseiras", "½, 1, 2 porções ou gramas"), ("Receitas calculadas", "nutrientes somados pelo sistema"), ("Editar e excluir", "com recálculo imediato")],
)
screen_slide(
    "Registro por foto com revisão do usuário", "Diferencial de IA", "11-foto-revisao",
    [("IA identifica alimentos", "porção estimada e grau de confiança"), ("Nutrientes pela TACO", "não pelo modelo (evita alucinação)"), ("Baixa confiança destacada", "trocar item, ajustar gramas, remover"), ("Privacidade (RNF11)", "imagem reduzida, sem EXIF, não armazenada"), ("Métricas p/ avaliação", "% de itens corrigidos e tempo")],
)
screen_slide(
    "Assistente de IA no painel", "Diferencial de IA", "05-painel-sugestoes-ia",
    [("3 sugestões estruturadas", "JSON validado com Zod"), ("Ajustadas ao saldo do dia", "calorias e proteína restantes"), ("Registrar em 1 clique", "backlog B30"), ("Análise do dia", "pontos positivos, melhorias e dica"), ("Contexto mínimo", "sem nome, e-mail ou nascimento")],
)
screen_slide(
    "Assistente conversacional", "Diferencial de IA", "13-assistente-chat",
    [("Responde com dados reais", "metas, totais do dia e da semana"), ("Histórico persistido", "retenção de 90 dias e opção de apagar"), ("Atalhos de perguntas", "doce, jantar, semana, água"), ("Limite diário", "protege a cota do provedor de IA"), ("Funciona sem chave", "motor local determinístico")],
)
screen_slide(
    "Guardrails: segurança do assistente (RNF12)", "IA responsável", "14-assistente-guardrail",
    [("Sinais de risco", "acolhimento + CVV 188 e SAMU 192"), ("Perguntas clínicas", "não diagnostica, não prescreve, indica profissional"), ("Fora do escopo", "recusa educada com sugestões"), ("Auditoria", "eventos de guardrail registrados"), ("Aviso de IA", "caráter informativo sempre visível")],
)
screen_slide(
    "Atividades físicas", "Registro", "12-atividades",
    [("14 atividades", "Compêndio de Atividades Físicas"), ("Gasto por MET", "MET × peso × duração"), ("Intensidade e duração", "controles interativos"), ("Meta semanal", "minutos e gráfico por dia")],
)
screen_slide(
    "Alertas inteligentes", "Engajamento", "17-alertas",
    [("Regras do Quadro 9", "água, refeição, proteína, retomada, resumo"), ("Horário habitual", "mediana dos últimos 14 dias"), ("Limites", "máx. por dia, silêncio 22h–7h, por tipo"), ("Tarefa agendada", "avaliação a cada hora no servidor"), ("PWA", "notificação do sistema + sino no app")],
)
screen_slide(
    "Relatório para o nutricionista (RF17)", "Relatórios", "15-relatorio",
    [("Semanal, mensal ou personalizado", ""), ("Aderência às metas", "calorias, proteína, água"), ("Peso, exercício e top alimentos", ""), ("Imprimir/PDF, CSV e compartilhar", "leva à consulta"), ("Comparação com período anterior", "")],
)
screen_slide(
    "Privacidade e direitos do titular", "LGPD", "18-privacidade-lgpd",
    [("Consentimentos e histórico", "revogação da IA a qualquer momento"), ("Exportação (portabilidade)", "todos os dados em JSON"), ("Exclusão definitiva", "confirmada por senha, em cascata"), ("Resumo dos dados", "transparência do que é guardado"), ("Política em linguagem simples", "")],
)

# Mobile e tema escuro -------------------------------------------------------
s = new_slide("Responsivo, instalável e com tema escuro", "Experiência")
for i, name in enumerate(["22-mobile-inicio-light", "23-mobile-painel-light", "22-mobile-inicio-dark", "23-mobile-painel-dark"]):
    image(s, name, Inches(0.7 + i * 2.3), Inches(1.55), Inches(2.1), Inches(5.35), border=True)
bullets(
    s, Inches(9.95), Inches(1.75), Inches(2.9), Inches(5),
    [("A partir de 360 px", "RNF06"), ("Navegação inferior", "no celular"), ("Tema claro/escuro", "lembra a preferência"), ("PWA", "instalação na tela inicial"), ("Offline do app shell", "dados pessoais nunca em cache")], 13,
)

# Qualidade e desempenho -----------------------------------------------------
s = new_slide("Qualidade, segurança e desempenho", "Engenharia")
stat(s, Inches(0.85), Inches(1.65), Inches(2.8), str(stats.get("tests", 28)), "testes automatizados (analítico, alertas, API, guardrails, isolamento)", GREEN)
stat(s, Inches(3.85), Inches(1.65), Inches(2.8), "797 kB", "pacote JS único do protótipo (217 kB gzip)", RED)
stat(s, Inches(6.85), Inches(1.65), Inches(3.0), f"{stats.get('initialGzipKb', '≈130')} kB", "JS gzip na abertura (gráficos e páginas sob demanda)", BLUE)
stat(s, Inches(10.05), Inches(1.65), Inches(2.6), f"{stats.get('chunks', '40+')}", "pacotes gerados pela divisão de código", VIOLET)
card(s, Inches(0.85), Inches(3.75), Inches(3.75), Inches(2.95), "Testes", "Vitest + Supertest: semana anterior sem dados, metas indefinidas, registros perto da meia-noite, isolamento entre usuários, consentimento revogado, guardrails e exclusão de conta.", GREEN, body_size=12)
card(s, Inches(4.8), Inches(3.75), Inches(3.75), Inches(2.95), "Segurança", "Senha com scrypt e comparação em tempo constante, JWT HS256, Helmet/CSP, CORS por lista, rate limit global, de login e de IA, validação Zod em todas as rotas, SQL parametrizado.", TEAL, body_size=12)
card(s, Inches(8.75), Inches(3.75), Inches(3.75), Inches(2.95), "Desempenho", "React.lazy por página, Recharts/Radix/date-fns em pacotes próprios, atualização otimista de água/peso, imagem comprimida no cliente, timeout de 15 s na IA com indicador de progresso.", BLUE, body_size=12)

# Backlog ------------------------------------------------------------------
s = new_slide("Situação do Product Backlog", "Scrum")
done = "Concluído"
rows = [
    ["IDs", "Histórias", "Situação"],
    ["B01–B06", "Conta, perfil, metas, refeições, atividades, água/peso, persistência entre dispositivos", done],
    ["B07–B11", "Progresso diário, evolução semanal, alertas/conquistas, IA com refeições só do dia", done],
    ["B12–B14", "IA autenticada com limite e origem restrita, consentimento revogável, +18 anos", done],
    ["B15", "Base TACO ampla e confiável", "Concluído (≈120 itens; ampliar)"],
    ["B16–B21", "Foto com revisão, lembretes, silêncio, chat com contexto e histórico apagável", done],
    ["B22–B27", "PWA, mobile/tema escuro, testes, divisão de código, privacidade, relatório", done],
    ["B29–B30", "Tendências de períodos maiores, sugestão da IA com um clique", done],
    ["B28", "Avaliação com usuários reais (SUS ≥ 68)", "Próxima etapa"],
]
table(s, Inches(0.85), Inches(1.65), Inches(11.65), rows, [1.4, 7.5, 2.75], size=12, row_h=0.55)

# Como executar -------------------------------------------------------------
s = new_slide("Como executar", "Demonstração")
rect(s, Inches(0.85), Inches(1.65), Inches(6.6), Inches(4.9), INK, MSO_SHAPE.ROUNDED_RECTANGLE)
text(
    s, Inches(1.1), Inches(1.85), Inches(6.2), Inches(4.6),
    ["# 1. Dependências", "npm install", "", "# 2. Dados de demonstração", "npm run seed:demo", "", "# 3. API (3333) + front (8080)", "npm run dev", "", "# Opcional: IA real", "GEMINI_API_KEY=... (arquivo .env)", "", "# Testes", "npm test"],
    14, MINT, font="Consolas",
)
bullets(
    s, Inches(7.8), Inches(1.75), Inches(4.8), Inches(4.8),
    [("Conta demo", "demo@nutrifit.app / demo1234"), ("Sem chave de IA", "motor local + foto em modo demonstração"), ("Produção", "npm run build && npm start (API serve o build)"), ("Supabase", "migração TG2 incluída para implantação em nuvem"), ("Requisitos", "Node.js 22.13+")], 15,
)

# Próximos passos ------------------------------------------------------------
s = new_slide("Próximos passos (TG2)", "Roadmap")
steps = [
    ("Avaliação com usuários", "SUS, tempo de registro manual × foto, % de itens corrigidos", GREEN),
    ("Web Push com VAPID", "notificações com o navegador fechado", BLUE),
    ("TACO completa", "importar os ~600 itens com origem registrada", AMBER),
    ("Implantação em nuvem", "Supabase (RLS) + Netlify, métricas LCP/INP/CLS", VIOLET),
    ("Relatório de impacto (LGPD)", "operadores, transferência internacional, RIPD", TEAL),
]
for i, (t, b, c) in enumerate(steps):
    y = Inches(1.7 + i * 1.02)
    rect(s, Inches(0.85), y, Inches(0.75), Inches(0.75), c, MSO_SHAPE.OVAL)
    text(s, Inches(0.85), y, Inches(0.75), Inches(0.75), str(i + 1), 22, WHITE, True, PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE)
    text(s, Inches(1.85), y + Inches(0.02), Inches(10), Inches(0.4), t, 18, INK, True)
    text(s, Inches(1.85), y + Inches(0.42), Inches(10), Inches(0.4), b, 13, MUTED)

# Encerramento ---------------------------------------------------------------
counter["n"] += 1
s = prs.slides.add_slide(BLANK)
rect(s, 0, 0, SW, SH, GREEN_DARK)
image(s, "21-painel-escuro", Inches(6.6), Inches(1.0), Inches(6.2), Inches(5.5), border=False)
text(s, Inches(0.8), Inches(2.2), Inches(5.6), Inches(1.2), "Obrigado!", 60, WHITE, True)
text(s, Inches(0.8), Inches(3.5), Inches(5.6), Inches(1.4), "Perguntas?", 28, MINT)
text(s, Inches(0.8), Inches(4.6), Inches(5.6), Inches(1.4), ["NutriFit — comer melhor no dia a dia,", "com dados claros, IA responsável e privacidade."], 16, MINT)

prs.save(OUT)
print(f"Apresentação gerada: {OUT} ({counter['n']} slides)")
