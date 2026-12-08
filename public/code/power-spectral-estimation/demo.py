"""Reproducible synthetic PSD examples; no measured sound or participant data.

Run: python demo.py --output output
Dependencies tested: numpy 1.26.4, scipy 1.17.1, matplotlib 3.8.0.
All inputs are assigned Pa as a teaching convention, not calibrated recordings.
"""
from pathlib import Path
import argparse
import json
import numpy as np
import scipy
from scipy import signal, stats
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt


def periodogram(x, fs, window, nfft=None):
    nfft = len(x) if nfft is None else nfft
    assert nfft >= len(x)
    p = abs(np.fft.rfft(x * window, nfft)) ** 2 / (fs * np.sum(window ** 2))
    p[1:-1 if nfft % 2 == 0 else None] *= 2
    return np.fft.rfftfreq(nfft, 1 / fs), p


def multitaper(x, fs, nw=4, k=7):
    # Exact finite-length orthogonal DPSS; not periodic-extension tapers.
    tapers, ratios = signal.windows.dpss(len(x), nw, Kmax=k, sym=True,
                                        norm=2, return_ratios=True)
    assert np.allclose(tapers @ tapers.T, np.eye(k), atol=1e-10)
    spectra = np.array([periodogram(x, fs, w)[1] for w in tapers])
    return np.fft.rfftfreq(len(x), 1 / fs), spectra.mean(axis=0), ratios


def effective_dof(w, hop, segments):
    correction = 1.0
    for m in range(1, segments):
        shift = m * hop
        if shift >= len(w):
            break
        rho = np.dot(w[:-shift], w[shift:]) / np.dot(w, w)
        correction += 2 * (1 - m / segments) * rho ** 2
    return 2 * segments / correction


def main(out):
    out.mkdir(parents=True, exist_ok=True)
    plt.rcParams.update({'font.family': ['Microsoft YaHei', 'DejaVu Sans'],
                         'axes.unicode_minus': False, 'svg.fonttype': 'path',
                         'font.size': 12})
    colors = ['#326da8', '#cc6538', '#278474', '#777777']
    fs = 4096
    seed = 20261208
    rng = np.random.default_rng(seed)
    result = {'nature': 'synthetic teaching examples, not calibrated recordings',
              'seed': seed, 'fs_hz': fs, 'numpy': np.__version__,
              'scipy': scipy.__version__, 'matplotlib': matplotlib.__version__}

    def save(fig, name):
        fig.tight_layout(pad=1.5)
        svg_path = out / (name + '.svg')
        fig.savefig(svg_path)
        svg_path.write_text('\n'.join(line.rstrip() for line in
                            svg_path.read_text(encoding='utf-8').splitlines()) + '\n',
                            encoding='utf-8')
        fig.savefig(out / (name + '.png'), dpi=150)
        plt.close(fig)

    # Figure 1: Zero padding samples the same broad spectral window more densely.
    fig, axes = plt.subplots(1, 2, figsize=(14, 5))
    for ax, n, panel in zip(axes, [512, 4096], ['a', 'b']):
        t = np.arange(n) / fs
        x = .2 * np.sin(2*np.pi*1000*t) + .06 * np.sin(2*np.pi*1012*t)
        w = signal.windows.hann(n, sym=False)
        f, p = periodogram(x, fs, w)
        fp, pp = periodogram(x, fs, w, n*8)
        ax.plot(fp, 10*np.log10(np.maximum(pp, 1e-14)), color=colors[0], label='8 倍零填充')
        use = (f >= 970) & (f <= 1040)
        ax.plot(f[use], 10*np.log10(np.maximum(p[use], 1e-14)), 'o', ms=4,
                color=colors[1], label='原始 DFT 频点')
        for freq in [1000, 1012]:
            ax.axvline(freq, color='#555555', ls=':', lw=1)
        ax.set(xlim=(970, 1040), ylim=(-90, -10), xlabel='频率（Hz）',
               ylabel='PSD（dB re 1 Pa²/Hz）', title=f'（{panel}）记录 {n/fs:g} s，Hann 窗')
        ax.legend(fontsize=10)
        ax.grid(alpha=.18)
    save(fig, '01-duration-and-padding')

    # Figure 2: All methods use the identical eight-second record.
    n = fs * 8
    t = np.arange(n) / fs
    noise_psd = 2e-6
    x = (.2*np.sin(2*np.pi*500*t) + .06*np.sin(2*np.pi*506*t)
         + rng.normal(0, np.sqrt(noise_psd*fs/2), n))
    f, raw = periodogram(x, fs, np.ones(n))
    assert np.isclose(raw.sum()*fs/n, np.mean(x*x), rtol=1e-12)
    curves = [(f, raw, '整段矩形窗周期图', colors[3], '-', .35)]
    records = []
    for length, color, style in [(512, colors[1], '--'), (4096, colors[0], '-')]:
        w = signal.windows.hann(length, sym=False)
        fw, pw = signal.welch(x, fs=fs, window=w, nperseg=length,
                              noverlap=length//2, nfft=length,
                              detrend=False, scaling='density', average='mean')
        hop = length//2
        starts = range(0, n-length+1, hop)
        manual = np.mean([periodogram(x[i:i+length], fs, w)[1] for i in starts], axis=0)
        weighted_ms = np.mean([np.sum(x[i:i+length]**2*w**2)/np.sum(w*w) for i in starts])
        assert np.allclose(pw, manual, rtol=1e-12, atol=1e-18)
        assert np.isclose(pw.sum()*fs/length, weighted_ms, rtol=1e-12)
        curves.append((fw, pw, f'Welch：段长 {length/fs:g} s', color, style, 1))
        records.append({'segment_samples': length, 'segments': len(starts),
                        'grid_hz': fs/length, 'enbw_hz': fs*np.sum(w*w)/np.sum(w)**2,
                        'effective_dof': effective_dof(w, hop, len(starts)),
                        'integrated_psd_pa2': float(pw.sum()*fs/length),
                        'weighted_segment_mean_square_pa2': float(weighted_ms)})
    fm, pm, ratios = multitaper(x, fs)
    curves.append((fm, pm, '整段多窗：NW=4，K=7', colors[2], '-.', 1))
    fig, axes = plt.subplots(1, 2, figsize=(14, 5))
    for ax, limits, title in zip(axes, [(480, 530), (700, 1300)],
                                ['（a）相距 6 Hz 的两条谱线', '（b）同一记录的噪声背景']):
        for freq, power, label, color, style, alpha in curves:
            ax.plot(freq, 10*np.log10(np.maximum(power, 1e-14)), label=label,
                    color=color, ls=style, alpha=alpha, lw=1.4)
        ax.axhline(10*np.log10(noise_psd), color='black', ls=':', lw=1, label='设定白噪声密度')
        ax.set(xlim=limits, ylim=(-90, -4) if limits[0] == 480 else (-85, -43),
               xlabel='频率（Hz）', ylabel='PSD（dB re 1 Pa²/Hz）', title=title)
        ax.grid(alpha=.18)
    axes[0].legend(fontsize=9, loc='lower left')
    save(fig, '02-estimator-comparison')
    result['eight_second_example'] = {'sample_mean_square_pa2': float(np.mean(x*x)),
        'expected_mean_square_pa2': .2**2/2+.06**2/2+noise_psd*fs/2,
        'noise_psd_pa2_per_hz': noise_psd, 'welch': records,
        'multitaper_half_bandwidth_hz': 4/8, 'multitaper_concentration': ratios.tolist()}

    # Figure 3: repeated independent white-noise records, one interior frequency.
    n, length, repeats = 4096, 512, 1000
    w = signal.windows.hann(length, sym=False)
    tapers = signal.windows.dpss(n, 3.5, Kmax=6, sym=True, norm=2)
    # 512 Hz is well away from DC/Nyquist and an exact DFT bin for both lengths.
    target = 512
    full_exp = np.exp(-2j*np.pi*target*np.arange(n)/fs)
    seg_exp = np.exp(-2j*np.pi*target*np.arange(length)/fs)
    starts = np.arange(0, n-length+1, length//2)
    samples = np.empty((3, repeats))
    for i in range(repeats):
        z = rng.normal(size=n)  # true one-sided PSD = 2/fs Pa²/Hz
        samples[0, i] = abs(z @ full_exp)**2/n
        segments = z[starts[:, None] + np.arange(length)]
        samples[1, i] = np.mean(abs((segments*w) @ seg_exp)**2)/np.sum(w*w)
        samples[2, i] = np.mean(abs((tapers*z) @ full_exp)**2)
    nu = effective_dof(w, length//2, len(starts))
    dofs = [2, nu, 12]
    labels = ['（a）单个周期图', '（b）Welch：15 段，50% 重叠', '（c）多窗：NW=3.5，K=6']
    fig, axes = plt.subplots(1, 3, figsize=(15, 5))
    mc = []
    for ax, values, df, title, color in zip(axes, samples, dofs, labels, colors):
        bins = np.linspace(0, 4.5, 46)
        # Retain the full-sample normalization despite the truncated plot range.
        weights = np.full(values.size, 1 / (values.size * (bins[1] - bins[0])))
        ax.hist(values, bins=bins, weights=weights, alpha=.35, color=color)
        xx = np.linspace(.001, 4.5, 500)
        ax.plot(xx, stats.chi2.pdf(xx*df, df)*df, color=color, label='卡方近似')
        ax.axvline(1, color='black', ls=':', label='真实密度')
        ax.set(xlim=(0, 4.5), xlabel='估计 PSD / 真实 PSD', ylabel='概率密度', title=title)
        ax.legend(fontsize=10)
        lower = df*values/stats.chi2.ppf(.975, df)
        upper = df*values/stats.chi2.ppf(.025, df)
        coverage = np.mean((lower <= 1) & (upper >= 1))
        mc.append({'dof': df, 'relative_variance': float(np.var(values, ddof=1)),
                   'predicted_relative_variance': 2/df, 'coverage_95': float(coverage)})
    save(fig, '03-variance-and-uncertainty')
    result['monte_carlo'] = {'records': repeats, 'record_seconds': n/fs,
                            'frequency_hz': target, 'methods_in_figure_order': mc}
    (out/'results.json').write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(json.dumps(result, ensure_ascii=True, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, default=Path('psd-estimation-output'))
    main(parser.parse_args().output)
