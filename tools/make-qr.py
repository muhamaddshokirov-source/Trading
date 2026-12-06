#!/usr/bin/env python3
"""Generate QR cards that point at the live Render deployment."""
import qrcode
from qrcode.image.styledpil import StyledPilImage
from qrcode.image.styles.moduledrawers.pil import RoundedModuleDrawer
from PIL import Image, ImageDraw, ImageFont

RENDER = "https://xauusd-terminal-aycq.onrender.com/"
SINGLE = "https://xauusd-terminal-aycq.onrender.com/xauusd-terminal.html"

BG = (10, 12, 18)
CARD = (16, 19, 28)
FG = (234, 240, 247)
MUTED = (139, 148, 167)
GREEN = (20, 240, 164)
GOLD = (255, 181, 69)


def font(size, bold=False):
    paths = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for p in paths:
        try:
            return ImageFont.truetype(p, size)
        except Exception:
            continue
    return ImageFont.load_default()


def qr_image(url, box):
    q = qrcode.QRCode(version=None, error_correction=qrcode.constants.ERROR_CORRECT_M,
                      box_size=10, border=2)
    q.add_data(url)
    q.make(fit=True)
    img = q.make_image(image_factory=StyledPilImage,
                       module_drawer=RoundedModuleDrawer(radius_ratio=0.55),
                       fill_color="#0a0c12", back_color="#eaf0f7").convert("RGB")
    # crisp integer scaling to the target box
    return img.resize((box, box), Image.NEAREST), q.version


def card(url, title, subtitle, foot, out, box=430):
    W = box + 120
    H = box + 250
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)

    # card panel
    d.rounded_rectangle([18, 18, W - 18, H - 18], radius=26, fill=CARD,
                        outline=(40, 46, 60), width=1)
    # accent bar
    d.rounded_rectangle([18, 18, W - 18, 24], radius=3, fill=GOLD)

    d.text((44, 46), "◆ XAUUSD", font=font(19, True), fill=GOLD)
    d.text((132, 46), "TERMINAL", font=font(19, True), fill=FG)

    qr, ver = qr_image(url, box)
    img.paste(qr, (60, 92))

    y = 92 + box + 22
    d.text((60, y), title, font=font(17, True), fill=FG)
    y += 26
    d.text((60, y), subtitle, font=font(12), fill=MUTED)
    y += 22
    d.text((60, y), foot, font=font(11), fill=GREEN)

    img.save(out, "PNG", optimize=True)
    print(f"{out}  {W}x{H}  v{ver}  {url}")
    return ver


if __name__ == "__main__":
    card(RENDER,
         "Telefonda ochish",
         "Kamerani QR kodga tuting — brauzer o'zi ochiladi",
         "xauusd-terminal-aycq.onrender.com",
         "assets/qr-mobile.png")
    card(SINGLE,
         "Bitta fayl (offline)",
         "Internetsiz ishlaydigan to'liq versiya",
         "…/xauusd-terminal.html",
         "assets/qr-single.png", box=380)
