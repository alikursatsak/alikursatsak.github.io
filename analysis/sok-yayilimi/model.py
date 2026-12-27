"""Leontief fiyat modeli: bir ürünün fiyatı dışarıdan artınca maliyetler nasıl yayılır?

A[i, j]: j ürününün bir liralık üretiminde kullanılan yurt içi i girdisi
B[i, j]: aynı şey, ithal i girdisi için
"""
import numpy as np


def shock(A, B, k, s, source="all"):
    """k ürününe yüzde s'lik şok. source="all": yerli ve ithal k birlikte zamlanır
    (yerli fiyat s'de sabitlenir). source="imp": yalnızca ithal k zamlanır.
    Döndürür: uzun dönem fiyat artışları (yüzde) ve ilk turdaki doğrudan maliyet etkisi."""
    n = len(A)
    e = B[k] * s
    if source == "imp":
        return np.linalg.solve(np.eye(n) - A.T, e), e
    o = np.arange(n) != k
    p = np.full(n, float(s))
    p[o] = np.linalg.solve(np.eye(n - 1) - A[np.ix_(o, o)].T, e[o] + A[k, o] * s)
    return p, np.where(o, e + A[k] * s, s)


def rounds(A, B, k, s, source="all", n=8):
    """Tur tur yayılma: her turda üreticiler bir önceki turun girdi zamlarını fiyata yansıtır."""
    p = np.zeros(len(A))
    if source == "all":
        p[k] = s
    out = [p]
    for _ in range(n):
        p = A.T @ p + B[k] * s
        if source == "all":
            p[k] = s
        out.append(p)
    return np.array(out)


def household(p, k, s, hd, hi, source="all"):
    """Hanehalkı sepetinin maliyet artışı (yüzde) ve bunun k'yi doğrudan satın almaktan gelen kısmı.
    hd, hi: yerli ve ithal ürünlerin, vergiler dahil toplam harcamadaki payları."""
    direct = hi[k] * s + (hd[k] * p[k] if source == "all" else 0)
    return hd @ p + hi[k] * s, direct
