from veu import lines
from pathlib import Path
import numpy as np
import wave, subprocess, os

rate = 44100


def audio(path):
    data = subprocess.check_output(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-i",
            str(path),
            "-ar",
            str(rate),
            "-ac",
            "2",
            "-f",
            "f32le",
            "-",
        ]
    )
    return np.frombuffer(data, "<f4").reshape(-1, 2)


def stamp(t):
    ms = round(t * 1000)
    return f"00:00:{ms//1000:02},{ms%1000:03}"


def mix():
    t = np.arange(60 * rate) / rate
    music = audio(Path(__file__).with_name("piano.mp3"))[: len(t)]
    duck = np.ones(len(t))
    voice = np.zeros_like(music)
    subtitles = []
    for i, (start, line) in enumerate(lines):
        stop = lines[i + 1][0] - 0.12 if i < len(lines) - 1 else 59.8
        if os.getenv("VEU") != "cap":
            a = audio(f"out/{i}.wav")
            j = int(rate * start)
            if len(a) > int((stop - start) * rate):
                tempo = len(a) / ((stop - start) * rate) + 0.025
                a = np.frombuffer(
                    subprocess.check_output(
                        [
                            "ffmpeg",
                            "-v",
                            "error",
                            "-i",
                            f"out/{i}.wav",
                            "-af",
                            f"atempo={tempo}",
                            "-ar",
                            str(rate),
                            "-ac",
                            "2",
                            "-f",
                            "f32le",
                            "-",
                        ]
                    ),
                    "<f4",
                ).reshape(-1, 2)
            a = a * min(0.13 / np.sqrt((a * a).mean() + 1e-8), 0.88 / np.max(np.abs(a)))
            voice[j : j + len(a)] += a
            end = start + len(a) / rate
            duck = np.minimum(duck, np.clip(np.maximum(start - t, t - end) * 3, 0, 1))
            stop = min(stop, end + 0.48)
        subtitles.append(f"{i+1}\n{stamp(start)} --> {stamp(stop)}\n{line}\n\n")
    Path("out/RemiCrack.srt").write_text("".join(subtitles))
    mix = (
        music * ((0.25 + 0.32 * duck) * np.clip((60 - t) / 1.65, 0, 1))[:, None] + voice
    )

    def tone(start, f, d=0.4, vol=0.09):
        j = int(start * rate)
        x = np.arange(int(d * rate)) / rate
        y = (
            np.sin(2 * np.pi * f * x)
            * np.exp(-5 * x / d)
            * np.minimum(1, x * 300)
            * vol
        )
        mix[j : j + len(y)] += y[:, None]

    for moment in (
        1.65,
        8.52,
        10.05,
        14.45,
        20.2,
        27.1,
        31.35,
        37.7,
        42.85,
        44.55,
        46.6,
        49.75,
    ):
        tone(moment, 710, 0.09)
        tone(moment + 0.04, 1065, 0.11)
    for moment in (2.1, 3.3, 14.95, 20.8, 31.5, 38, 47, 51, 53.1, 55.8):
        for i, f in enumerate((523, 659, 784, 1046)):
            tone(moment + i * 0.115, f, 0.65, 0.085)
    with wave.open("out/mix.wav", "w") as w:
        w.setparams((2, 2, rate, 0, "NONE", "NONE"))
        w.writeframes((np.clip(mix, -0.98, 0.98) * 32767).astype("<i2").tobytes())


if __name__ == "__main__":
    mix()
