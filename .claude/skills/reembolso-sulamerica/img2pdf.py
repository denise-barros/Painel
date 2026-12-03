"""Converte imagens (JPEG/PNG) em PDF, uma imagem por página.

Uso: python3 -I img2pdf.py <saida.pdf> <imagem> [<imagem> ...]
A SulAmérica pede os documentos em PDF; os comprovantes de Pix costumam vir como JPEG.
"""
import sys
from PIL import Image


def main():
    if len(sys.argv) < 3:
        sys.exit("uso: img2pdf.py <saida.pdf> <imagem> [<imagem> ...]")
    out, srcs = sys.argv[1], sys.argv[2:]
    pages = [Image.open(p).convert("RGB") for p in srcs]
    pages[0].save(out, "PDF", resolution=150, save_all=True, append_images=pages[1:])
    print(out)


if __name__ == "__main__":
    main()
