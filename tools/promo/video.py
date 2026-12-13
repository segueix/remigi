from PIL import Image, ImageDraw, ImageFont, ImageFilter
from pathlib import Path
from functools import lru_cache
import json, subprocess, math, os
from veu import lines

D = Path("out")
W, H, P = 1080, 1920, 1570
gold = "#ffda78"


def read(key):
    return json.loads((D / (key + ".json")).read_text())


@lru_cache(12)
def load(key):
    return Image.open(D / (key + ".jpg")).convert("RGB")


@lru_cache(32)
def font(size):
    return ImageFont.truetype(
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", size
    )


def text(im, x, y, msg, size, color="white"):
    d = ImageDraw.Draw(im)
    while d.textlength(msg, font=font(size)) > 980:
        size -= 1
    d.text((x, y), msg, font=font(size), anchor="mm", fill=color)


def smooth(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def hand(im, x, y, t):
    if not -1.1 < t < 0.45:
        return
    alpha = smooth((t + 1.1) / 0.32) * smooth((0.45 - t) / 0.33)
    x += round(86 * (1 - smooth((t + 1.1) / 0.92)))
    y += round(141 * (1 - smooth((t + 1.1) / 0.92)))
    w = Image.new("RGBA", (380, 420))
    d = ImageDraw.Draw(w)
    if t >= 0:
        r = round(34 + 90 * t / 0.45)
        d.ellipse(
            (140 - r, 140 - r, 140 + r, 140 + r), outline=(255, 217, 93, 230), width=8
        )
    d.ellipse((106, 106, 174, 174), fill=(255, 219, 95, 90), outline="white", width=5)
    pts = [
        (146, 235),
        (123, 164),
        (123, 148),
        (130, 137),
        (142, 133),
        (154, 138),
        (160, 147),
        (183, 212),
        (193, 199),
        (207, 196),
        (220, 204),
        (230, 194),
        (246, 194),
        (258, 205),
        (269, 199),
        (286, 204),
        (296, 221),
        (314, 280),
        (309, 320),
        (315, 343),
        (213, 379),
        (196, 353),
        (145, 324),
        (93, 273),
        (90, 259),
        (96, 247),
        (111, 243),
        (126, 251),
        (153, 270),
    ]
    d.polygon(pts, fill=(16, 34, 59, 160))
    d.line(pts + [pts[0]], fill="white", width=8, joint="curve")
    w.putalpha(w.getchannel("A").point(lambda v: v * alpha))
    im.paste(w, (int(x) - 140, int(y) - 140), w)


# Inici, escena, primer toc, segon toc, títol.
plan = [
    (0, "start", 0.84, 1.65, "UNA SOLA JUGADA"),
    (4.8, "map", 8.52, None, "REMICRACK"),
    (8.65, "go", 10.05, None, "EL PRIMER NIVELL"),
    (10.25, "trio", 13.35, 14.45, "EL TRIO"),
    (17.2, "escala", 19.35, 20.2, "L’ESCALA"),
    (23.3, "rack", 27.1, 31.35, "EL FARISTOL"),
    (35.1, "joker", 36.65, 37.7, "EL COMODÍ"),
    (42, "gel", 42.42, 42.85, "EL GEL"),
    (43.8, "cadena", 44.14, 44.55, "LES CADENES"),
    (45.55, "teranyina", 46, 46.6, "LES TERANYINES"),
    (48.7, "win", 49.2, 49.75, "LA JUGADA FINAL"),
    (55.55, "end", 0, None, "REMICRACK"),
]
endcard = (
    load("map" + str(min(6, len(read("map-times")) - 1)))
    .resize((W, P))
    .filter(ImageFilter.GaussianBlur(24))
)
endcard = Image.blend(endcard, Image.new("RGB", (W, P), "#082636"), 0.64)
icon = Image.open("apps/web/public/remicrack/icona-512.png").convert("RGBA")


def frame(t):
    ix = max(i for i, row in enumerate(plan) if row[0] <= t)
    start, key, first, last, title = plan[ix]
    im = Image.new("RGB", (W, H), "#0c2434")
    if key == "end":
        im.paste(endcard)
        dim = round(395 + 35 * smooth((t - start) / 0.65) + 6 * math.sin(3 * t))
        logo = icon.resize((dim, dim))
        im.paste(logo, ((W - dim) // 2, 505 - dim // 2), logo)
        text(im, 540, 853, "RemiCrack", 145)
        text(im, 540, 1005, "El camí de les fitxes", 61, gold)
        text(im, 540, 1260, "eltauler.cat/remigi/remicrack/", 50)
        title = "JUGA-HI ARA"
    else:
        end = plan[ix + 1][0]
        pts = read(key)
        times = read(key + "-times")
        if last and t < last:
            src = load(key + ("a" if t < first else "b"))
        else:
            u = (t - (last or start)) / (end - (last or start))
            if key in ("trio", "escala", "rack"):
                hold = 1.05 if key != "rack" else 0.68
                u = max(0, (t - last - hold) / (end - last - hold))
                if key == "rack":
                    u = 0.05 + 0.95 * u
                if key == "trio":
                    u = 0.018 + 0.982 * u
            if key == "win":
                u = min(1, u * 1.32)
            if key == "map":
                u = min(1, u * 1.17)
            src = load(key + str(round((len(times) - 1) * u)))
        z = 1
        cx, cy = 195, 377
        if key in ["map", "go"]:
            cy = 370
            z = 0.766 + (0.15 * (1 - smooth((t - start) / 2)) if key == "map" else 0.04)
        elif key in ["rack", "joker"]:
            focus = smooth((t - start) / 1.4) * (1 - smooth((t - first) / 1.2))
            if key == "joker":
                focus += smooth((t - last - 1.6) / 1.7)
            z = 1 + 0.44 * focus
            cy = 411 + 134 * focus
            cx = 195 + 72 * focus
        else:
            focus = smooth((t - start) / min(1.7, first - start)) * (
                1 - smooth((t - last - 1.08) / 1.2)
            )
            z = 1 + (0.52 if key in ("trio", "escala") else 0.24) * focus
            cx = lerp(cx, pts[1][0] + 35, focus)
            cy = lerp(cy, pts[1][1] + 34, focus)
            if key == "win":
                z += 0.18 * smooth((t - 52) / 2)
        scale = W / 390 * z
        cw, ch = W / scale, P / scale
        left = min(max(cx - cw / 2, 0), max(0, 390 - cw))
        top = min(max(cy - ch / 2, 0), 740 - ch)
        if z < 1:
            im.paste(src.resize((W, P)).filter(ImageFilter.GaussianBlur(22)))
            left = (390 - cw) / 2
            im.paste(
                src.resize((round(390 * scale), round(740 * scale))),
                (round(-left * scale), round(-top * scale)),
            )
        else:
            k = src.width / 390
            box = (
                k * left,
                k * top,
                min(src.width, k * (left + cw)),
                min(src.height, k * (top + ch)),
            )
            im.paste(src.resize((W, P), Image.Resampling.BILINEAR, box))
        if key in ("trio", "escala") and last + 0.2 < t < last + 1.05:
            x, y = pts[1]
            ImageDraw.Draw(im).rounded_rectangle(
                (
                    (x - 23 - left) * scale,
                    (y - 24 - top) * scale,
                    (x + 114 - left) * scale,
                    (y + 23 - top) * scale,
                ),
                radius=29,
                outline=gold,
                width=8,
            )
        for pos, tap in zip(pts, [first, last]):
            if (
                tap is not None
                and (tap != last or t >= first + 0.2)
                and (tap == last or last is None or t < last - 0.58)
            ):
                hand(im, (pos[0] - left) * scale, (pos[1] - top) * scale, t - tap)
    d = ImageDraw.Draw(im)
    d.rectangle((0, P, W, H), fill="#0c2434")
    d.rectangle((0, P, W, P + 6), fill="#335464")
    d.rectangle((0, P, W * t / 60, P + 6), fill=gold)
    text(im, 540, 1631, title, 40, gold)
    if os.getenv("SUBTITOLS") != "no":
        i = max((i for i, (ts, _) in enumerate(lines) if ts <= t), default=-1)
        if i >= 0:
            msg = lines[i][1]
            if font(61).getlength(msg) > 980:
                split = min(
                    (j for j, c in enumerate(msg) if c == " "),
                    key=lambda j: abs(j - len(msg) * 0.5),
                )
                text(im, 540, 1732, msg[:split], 61)
                text(im, 540, 1809, msg[split + 1 :], 61)
            else:
                text(im, 540, 1768, msg, 62)
    return im


if __name__ == "__main__":
    fps = 24
    ff = subprocess.Popen(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            "1080x1920",
            "-r",
            str(fps),
            "-i",
            "-",
            "-i",
            "out/mix.wav",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "17",
            "-threads",
            "5",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            "out/RemiCrack.mp4",
        ],
        stdin=subprocess.PIPE,
    )
    for i in range(fps * 60):
        if i % 120 == 0:
            print(i / fps, flush=True)
        ff.stdin.write(frame(i / fps).tobytes())
    ff.stdin.close()
    assert ff.wait() == 0
