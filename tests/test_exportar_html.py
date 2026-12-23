from pathlib import Path
from tempfile import TemporaryDirectory
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from exportar_html import exportar


class ExportacaoHTML(unittest.TestCase):
    def test_prototipos_avulsos(self):
        with TemporaryDirectory() as temp:
            destino = Path(temp) / "html"
            self.assertEqual(exportar(ROOT, destino), 9)
            for origem in (ROOT / "design").glob("*.html"):
                with self.subTest(nome=origem.name):
                    html = (destino / origem.name).read_text(encoding="utf-8")
                    self.assertNotIn("./desktop-header.js", html)
                    self.assertNotIn(' src="./tailwind.config.js"', html)
                    self.assertIn("<header ", html)
                    self.assertIn('id="theme-toggle"', html)
                    fonte = origem.read_text(encoding="utf-8")
                    if './desktop-header.js' in fonte:
                        pagina = fonte.split('data-page="', 1)[1].split('"', 1)[0]
                        nav = html.split('<nav ', 1)[1].split('</nav>', 1)[0]
                        self.assertEqual(nav.count('aria-current="page"'), 1)
                        self.assertRegex(nav, rf'href="[.][.]/{pagina}/[^"]+" aria-current="page"')
                    for campo in ("tpl-search", "imp-search", "rev-search"):
                        if f'data-search-id="{campo}"' in fonte:
                            self.assertIn(f'id="{campo}" type="search"', html)
                    if "tpl-search" in fonte:
                        cabecalho = html.split("</header>", 1)[0]
                        self.assertIn('href="../editor-checklist/EditorChecklist.html"', cabecalho)
            with self.assertRaises(FileExistsError):
                exportar(ROOT, destino)


if __name__ == "__main__":
    unittest.main()
