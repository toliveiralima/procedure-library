"""Cria uma cópia dos protótipos com o tema e o cabeçalho embutidos."""
import argparse
from html import escape, unescape
from pathlib import Path
import re

CABECALHO = re.compile(
    r'<script src="[.]/desktop-header[.]js"( data-open-editor)?'
    r'(?: data-search-id="([^"]+)" data-label="([^"]+)" data-placeholder="([^"]+)")?'
    r'></script>'
)


def incorporar_cabecalho(html: str, modelo: str) -> str:
    def montar(m: re.Match) -> str:
        base = modelo
        if m[1]:
            base = base.replace('../modelos/Modelos.html', '../editor-checklist/EditorChecklist.html')
        if not m[2]:
            return base
        campo, rotulo, dica = (escape(unescape(valor)) for valor in m.groups()[1:])
        novo = re.sub(r'(sr-only">)[^<]*', lambda x: x[1] + rotulo, base, count=1)
        return re.sub(
            r'<input type="search" placeholder="[^"]*"',
            lambda _: f'<input id="{campo}" type="search" placeholder="{dica}"',
            novo, count=1,
        )

    resultado = CABECALHO.sub(montar, html)
    if './desktop-header.js' in resultado:
        raise ValueError("Referência de cabeçalho inválida.")
    return resultado


def exportar(origem: Path, destino: Path) -> int:
    design = origem.resolve() / "design"
    destino = destino.resolve()
    if design == destino or design in destino.parents:
        raise ValueError("Escolha uma pasta nova fora de design.")
    tema = (design / "tailwind.config.js").read_bytes()
    if b"</script" in tema.lower():
        raise ValueError("O tema contém uma tag incompatível com o HTML embutido.")
    marcador = re.compile(rb'(<script id="tailwind-config" data-stitch-original-src="[^"]+") src="./tailwind[.]config[.]js"></script>')
    script = (design / "desktop-header.js").read_bytes().decode("utf-8")
    modelo = re.search(r"`(<header\b[^`]*</header>)`", script)
    if not modelo or '${' in modelo[1] or '</script' in modelo[1].lower():
        raise ValueError("Cabeçalho estático inválido.")
    copia = {}
    for html in sorted(design.glob("*.html")):
        novo, n = marcador.subn(lambda m: m[1] + b'>' + tema + b'</script>', html.read_bytes())
        if n != 1:
            raise ValueError(f"Esperava uma configuração compartilhada em {html.name}. Verifique a versão do patch.")
        copia[html.name] = incorporar_cabecalho(novo.decode("utf-8"), modelo[1]).encode("utf-8")
    if not copia:
        raise ValueError("Nenhum protótipo encontrado.")
    destino.mkdir(parents=True, exist_ok=False)
    for nome, conteudo in copia.items():
        with (destino / nome).open("xb") as arquivo:
            arquivo.write(conteudo)
    return len(copia)

if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("repositorio", type=Path, help="Raiz do repositório com o patch aplicado")
    cli.add_argument("destino", type=Path, help="Pasta nova de saída")
    args = cli.parse_args()
    print(f"{exportar(args.repositorio, args.destino)} protótipos exportados.")
