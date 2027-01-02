"""Modeli Python'da yeniden kurar, tarayıcıdaki hesapla karşılaştırır ve iki sınama yapar:
firmalar geleceği görseydi ne değişirdi, sonuçlar parametrelere ne kadar bağlı?"""
import json, pathlib, subprocess
import numpy as np

here = pathlib.Path(__file__).resolve().parent
MODEL = (here.parents[1] / "viz/beceri-uyumsuzlugu/model.js").as_uri()
BASE = dict(share=.31, u0=.093, find=.095, career=40, b=.6, beta=.5, r=.05 / 12, eps=1)


def js(cases):
    code = (f"import {{simulate}} from '{MODEL}';"
            f"console.log(JSON.stringify({json.dumps(cases)}.map(c=>simulate({{...c,learn:c.learn??Infinity}}))))")
    return json.loads(subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, check=True).stdout)


def prices(w, nA, nB, eps):
    if eps == 1:
        Y = (nA / w) ** w * (nB / (1 - w)) ** (1 - w)
        return w * Y / nA, (1 - w) * Y / nB
    k = (eps - 1) / eps
    Y = (w ** (1 / eps) * nA ** k + (1 - w) ** (1 / eps) * nB ** k) ** (1 / k)
    return (w * Y / nA) ** (1 / eps), ((1 - w) * Y / nB) ** (1 / eps)


def simulate(shift, speed, learn, years=30, foresight=False, over=None):
    P = {**BASE, **(over or {})}
    d = 1 / (12 * P["career"])
    s = (P["find"] * P["u0"] - d * (1 - P["u0"])) / (1 - P["u0"])
    b, be, r, m = P["b"], P["beta"], P["r"], P["find"]
    learn = learn or np.inf
    T = 12 * years + 1
    x = np.clip(np.arange(T) / 12 / speed, 0, 1)
    w = P["share"] - shift * x * x * (3 - 2 * x)
    keep, disc = 1 - s - d, 1 / (1 + r)
    if foresight:                      # S: işin toplam artığı, ileriye bakarak
        S0 = (1 - b) / (1 - disc * (keep - be * m))
        c = m * (1 - be) * disc * S0
        S = np.full((T + 1, 2), S0)
    else:
        R = r + s + d
        c = (1 - be) * (1 - b) / (be + R / m)

    def path(S):
        nA, nB = P["share"] * (1 - P["u0"]), (1 - P["share"]) * (1 - P["u0"])
        uA, uB = P["share"] * P["u0"], (1 - P["share"]) * P["u0"]
        U, prc, fnd, out = np.zeros(T), np.zeros((T, 2)), np.zeros((T, 2)), 0
        for t in range(T):
            floor = b
            if foresight:
                fut = disc * np.maximum(S[t + 1], 0)
                f = m * (m * (1 - be) * fut / c)          # q=mθ^-.5, f=mθ^.5
                floor = b - (keep - be * f[0]) * fut[0]
            if prices(w[t], nA, nB, P["eps"])[0] < floor:
                lo, hi = 0.0, nA
                for _ in range(50):
                    mid = (lo + hi) / 2
                    lo, hi = (lo, mid) if prices(w[t], mid, nB, P["eps"])[0] < floor else (mid, hi)
                out, uA, nA = out + nA - lo, uA + nA - lo, lo
            p = np.array(prices(w[t], nA, nB, P["eps"]))
            if not foresight:                             # iş yaratma koşulu, sayısal çözüm
                f = np.zeros(2)
                for j in range(2):
                    gain = (1 - be) * (p[j] - b)
                    if gain > 1e-13:
                        lo, hi = 0.0, 50.0                # √θ
                        for _ in range(80):
                            mid = (lo + hi) / 2
                            lo, hi = (mid, hi) if be * c * mid ** 2 + R * c * mid / m < gain else (lo, mid)
                        f[j] = m * lo
            U[t], prc[t], fnd[t] = uA + uB, p, f
            gap = max(0, 1 - f[0] / f[1])
            tr = uA * gap / (12 * learn)
            enterA = d * (nA + uA) * min(1, f[0] / f[1])
            hA, hB = f[0] * uA, f[1] * uB
            uA, uB = uA + s * nA + enterA - hA - d * uA - tr, uB + s * nB + d - enterA - hB - d * uB + tr
            nA, nB = nA + hA - (s + d) * nA, nB + hB - (s + d) * nB
        return U, prc, fnd, out

    U, prc, fnd, out = path(S if foresight else None)
    if foresight:
        step, last = .1, np.inf
        for it in range(6000):
            new = np.full_like(S, S0)
            for t in range(T - 1, -1, -1):
                new[t] = np.maximum(0, prc[t] - b + disc * (keep - be * fnd[t]) * new[t + 1])
            err = np.abs(new - S).max() / S0
            if err < 2e-3:
                break
            if it % 100 == 99:                            # takılırsa adımı küçült
                step, last = (step / 2 if err > .7 * last else step), err
            S = S + step * (new - S)
            U, prc, fnd, out = path(S)
        else:
            raise RuntimeError(f"yakınsamadı, {err:.2g}")
    return U, 100 * out / (1 - P["u0"])          # işsizlik yolu; işten çıkarılanlar, çalışanların yüzdesi


if __name__ == "__main__":
    cases = [dict(shift=a, speed=T, learn=L) for a in (.10, .15, .20) for T in (5, 10, 20) for L in (.5, 2, None)]
    gap = max(np.abs(np.array(o["u"]) - simulate(**c)[0]).max() for c, o in zip(cases, js(cases)))
    print(f"JS ile en büyük fark: {100 * gap:.1e} puan")
    assert gap < 1e-8
    print("\nen yüksek işsizlik, %: grafikteki firmalar / geleceği gören firmalar")
    for c in ((.15, 3, 2), (.15, 5, 2), (.15, 10, 2), (.2, 3, 5), (.2, 20, 5)):
        print(c, "{:.1f} / {:.1f}".format(*(100 * simulate(*c, foresight=z)[0].max() for z in (False, True))))
    print("\nduyarlılık (en yüksek işsizlik, %): açılış, hızlı otomasyon, aynı dönüşüm 20 yılda")
    for o in ({}, dict(eps=.5), dict(eps=2), dict(b=.4), dict(b=.75), dict(share=.25), dict(share=.4), dict(find=.07), dict(find=.15)):
        print(o, *(f"{100 * simulate(*c, over=o)[0].max():.1f}" for c in ((.15, 5, 2), (.2, 3, 5), (.2, 20, 5))))
    print("\nkapanma eşiği, açılış senaryosu: zirve / işten çıkarılanlar, % (grafikteki firmalar | geleceği gören firmalar)")
    for b in (.4, .55, .6, .65, .71):
        print(b, *("{:.1f} / {:.2f}".format(100 * U.max(), out) for U, out in
                   (simulate(.15, 5, 2, foresight=z, over=dict(b=b)) for z in (False, True))), sep="  |  ")
    print("eşik 0,65 ve 6 yıllık geçiş: işten çıkarılanlar {:.2f}".format(simulate(.15, 6, 2, over=dict(b=.65))[1]))
    left = (1 - .095 * .093 / .907) ** 12                 # bir yıl sonra dolu kalan işlerin payı
    print(f"\nyıllık boşalma %{100 * (1 - left):.1f}")
    R = .05 / 12 + .095 * .093 / .907                     # ücret = (b + p + c·θ) / 2, başlangıçta p = θ = 1
    cost = .5 * .4 / (.5 + R / .095)
    wage = lambda p, f: (.6 + p + cost * (f / .095) ** 2) / 2
    for c in (dict(shift=.15, speed=5, learn=2), dict(shift=.2, speed=3, learn=5)):
        o, y = js([c])[0], c["speed"]
        print(c, f"100 işte ihtiyaç {100 * o['w'][12 * y]:.1f}; işe alım olmasa {31 * left ** y:.1f}; "
                 f"çalışan {100 * (o['lA'][12 * y] - o['uA'][12 * y]) / .907:.1f}; "
                 f"en düşük değer {min(o['pA']):.3f}; ücret en çok %{100 * (1 - min(map(wage, o['pA'], o['fA'])) / wage(1, .095)):.0f} düşer; işten çıkarılan {100 * o['laidOff']:.1f}")
