import os, requests, uuid, json, concurrent.futures, time
from pathlib import Path

lines = [
    (0.35, "Què hi veus, aquí?"),
    (2, "Mira què passa amb una sola jugada!"),
    (5.3, "Descobreix RemiCrack!"),
    (7.5, "Tria un nivell i comença a jugar."),
    (10.6, "Busca tres números iguals,"),
    (13, "cadascun d’un color diferent."),
    (15.7, "Ja tens un trio!"),
    (17.5, "I si són del mateix color?"),
    (20, "Un, dos, tres... Una escala!"),
    (23.6, "Ara mira el faristol."),
    (26, "Tens tres fitxes per triar."),
    (28.8, "Per sortir, suma trenta punts o més"),
    (32, "amb una sola jugada."),
    (35.4, "La fitxa que canvies va al faristol."),
    (39, "Fins i tot si és un comodí!"),
    (42.4, "Trenca el gel, desfés les cadenes"),
    (45.6, "i obre’t pas entre les teranyines."),
    (49.2, "Quantes jugades pots encadenar?"),
    (53.3, "Tres estrelles!"),
    (55.8, "RemiCrack. Juga-hi ara a El Tauler punt cat!"),
]


def voice(pair):
    i, (_, line) = pair
    f = Path(f"out/{i}.wav")
    if f.exists():
        return
    url = "https://projecte-aina-matxa-alvocat-tts-ca.hf.space/gradio_api/"
    for retry in range(3):
        try:
            h = uuid.uuid4().hex
            for fn, data in [
                (3, ["central"]),
                (
                    0,
                    [
                        line.replace("RemiCrack", "Remi Crac"),
                        "central",
                        os.getenv("VEU", "elia"),
                        0.2,
                        0.93,
                    ],
                ),
            ]:
                r = requests.post(
                    url + "queue/join",
                    json=dict(
                        fn_index=fn,
                        data=data,
                        session_hash=h,
                        event_data=None,
                        trigger_id=None,
                    ),
                    timeout=35,
                )
                r.raise_for_status()
                with requests.get(
                    url + "queue/data?session_hash=" + h, stream=True, timeout=60
                ) as s:
                    for event in s.iter_lines():
                        if event.startswith(b"data:"):
                            e = json.loads(event[5:])
                            if e.get("msg") == "process_completed":
                                if not e["success"]:
                                    raise ValueError(e["output"])
                                if fn == 0:
                                    wav = requests.get(
                                        e["output"]["data"][0]["url"], timeout=35
                                    ).content
                                    if wav[:4] != b"RIFF":
                                        raise ValueError("WAV")
                                    f.write_bytes(wav)
                                    print(i, len(wav), flush=True)
                                break
            if f.exists():
                return
        except Exception as e:
            print(i, e, flush=True)
            time.sleep(2)
    raise RuntimeError(i)


if __name__ == "__main__":
    Path("out").mkdir(exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(pool.map(voice, enumerate(lines)))
