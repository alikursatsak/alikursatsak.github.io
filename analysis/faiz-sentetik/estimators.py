"""Tek işlem gören birim için sentetik kontrol tahmincileri.

y  : (T,)   işlem gören birimin sonucu
Y  : (T, J) donörlerin sonuçları
T0 : işlem öncesi dönem sayısı (y[:T0] öncesi, y[T0:] sonrası)

Her tahminci, bütün dönemler için sentetik seriyi ve donör ağırlıklarını döndürür.
Aynı algoritmalar viz/faiz-sentetik/estimators.js içinde de var; test.py ikisini karşılaştırır.
"""
import numpy as np


def project_simplex(v):
    u = np.sort(v)[::-1]
    css = np.cumsum(u) - 1
    k = np.nonzero(u - css / np.arange(1, len(v) + 1) > 0)[0][-1]
    return np.maximum(v - css[k] / (k + 1), 0)


def simplex_ls(A, b, ridge=0.0, iters=20000, tol=1e-12):
    """min_w ||A w - b||^2 + ridge ||w||^2,  w >= 0, sum w = 1 (yeniden başlatmalı FISTA)."""
    J = A.shape[1]
    G = A.T @ A + ridge * np.eye(J)
    c = A.T @ b
    L = max(np.linalg.eigvalsh(G)[-1], 1e-12)
    w = np.full(J, 1 / J)
    z, t = w.copy(), 1.0
    for _ in range(iters):
        w_new = project_simplex(z - (G @ z - c) / L)
        if (z - w_new) @ (w_new - w) > 0:
            t = 1.0
        t_new = (1 + np.sqrt(1 + 4 * t * t)) / 2
        z = w_new + (t - 1) / t_new * (w_new - w)
        done = np.abs(w_new - w).max() < tol
        w, t = w_new, t_new
        if done:
            break
    return w


def sc(y, Y, T0):
    """Klasik sentetik kontrol (Abadie, Diamond ve Hainmueller 2010)."""
    w = simplex_ls(Y[:T0], y[:T0])
    return Y @ w, w


def dsc(y, Y, T0):
    """Ortalamadan arındırılmış sentetik kontrol (Ferman ve Pinto 2021)."""
    my, mY = y[:T0].mean(), Y[:T0].mean(0)
    w = simplex_ls(Y[:T0] - mY, y[:T0] - my)
    return my + (Y - mY) @ w, w


def _ridge_adjust(target, X0, w, lam):
    # target: (K,), X0: (J, K). Ağırlıklara ridge düzeltmesi ekler.
    J = X0.shape[0]
    return w + (target - w @ X0) @ X0.T @ np.linalg.inv(X0 @ X0.T + lam * np.eye(J))


LAMBDA_GRID = np.logspace(0, -4, 13)


def ascm(y, Y, T0, lam=None):
    """Ridge ile genişletilmiş sentetik kontrol (Ben-Michael, Feller ve Rothstein 2021).

    lam verilmezse, işlem öncesi dönemleri birer birer dışarıda bırakarak seçilir.
    """
    m = Y.mean(1)
    X0 = (Y - m[:, None])[:T0].T
    x1 = (y - m)[:T0]
    s2 = np.linalg.eigvalsh(X0 @ X0.T)[-1]
    w = simplex_ls(X0.T, x1)
    if lam is None:
        step = max(1, T0 // 20)
        folds = [np.arange(T0) // step == k for k in range((T0 - 1) // step + 1)]
        errs = []
        for l in LAMBDA_GRID:
            e = 0.0
            for f in folds:
                wa = _ridge_adjust(x1[~f], X0[:, ~f], w, l * s2)
                e += ((x1[f] - wa @ X0[:, f]) ** 2).sum()
            errs.append(e)
        lam = LAMBDA_GRID[int(np.argmin(errs))]
    wa = _ridge_adjust(x1, X0, w, lam * s2)
    return Y @ wa + m * (1 - wa.sum()), wa


def sdid(y, Y, T0):
    """Sentetik farkların farkı (Arkhangelsky vd. 2021). Üçüncü çıktı dönem ağırlıkları."""
    T, J = Y.shape
    sigma = np.diff(Y[:T0], axis=0).std(ddof=1)
    zeta = (T - T0) ** 0.25 * sigma
    A = Y[:T0] - Y[:T0].mean(0)
    w = simplex_ls(A, y[:T0] - y[:T0].mean(), ridge=zeta**2 * T0)
    B = Y[:T0].T - Y[:T0].mean(1)
    post = Y[T0:].mean(0)
    lam = simplex_ls(B, post - post.mean(), ridge=1e-4 * sigma**2 * J)
    syn = Y @ w
    return syn + lam @ (y[:T0] - syn[:T0]), w, lam


METHODS = {"sc": sc, "dsc": dsc, "ascm": ascm, "sdid": sdid}


def fit(method, y, Y, T0):
    out = METHODS[method](y, Y, T0)
    return out[0], out[1]
