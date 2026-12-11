// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { describe, expect, it } from 'vitest';
import { detectarPlataforma } from './Instalar';

const UA = {
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1',
  ipadComoMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; SM-A146M) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 13; SM-A135M) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36',
  androidFirefox: 'Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0',
  instagram: 'Mozilla/5.0 (Linux; Android 14; SM-A146M Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36 Instagram 337.0',
  webview: 'Mozilla/5.0 (Linux; Android 14; SM-A146M Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36',
  windowsEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
  windowsFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0',
};

describe('convite para instalar: identificação do navegador', () => {
  it('cada navegador recebe as instruções certas', () => {
    expect(detectarPlataforma(UA.iphoneSafari)).toBe('ios-safari');
    expect(detectarPlataforma(UA.iphoneChrome)).toBe('ios-outro');
    expect(detectarPlataforma(UA.ipadComoMac, 5)).toBe('ios-safari');
    expect(detectarPlataforma(UA.ipadComoMac, 0)).toBe('mac-safari');
    expect(detectarPlataforma(UA.androidChrome)).toBe('android-chromium');
    expect(detectarPlataforma(UA.samsung)).toBe('android-chromium');
    expect(detectarPlataforma(UA.androidFirefox)).toBe('android-firefox');
    expect(detectarPlataforma(UA.instagram)).toBe('app-interno');
    expect(detectarPlataforma(UA.webview)).toBe('app-interno');
    expect(detectarPlataforma(UA.windowsEdge)).toBe('pc-chromium');
    expect(detectarPlataforma(UA.windowsFirefox)).toBe('pc-firefox');
  });
});
