import assert from 'node:assert/strict';
import test from 'node:test';
import { ACCENT_PRESETS, DEFAULT_ACCENT, applyAccent, contrastRatio, normalizeHexColor, hexToHsv, hsvToHex } from './accent-colors.js';
import { palettes } from './theme-palettes.js';

test('all RGB colors can be entered precisely, with short hex expanded and invalid values rejected', () => {
  assert.equal(normalizeHexColor(' #aBc '), '#AABBCC');
  assert.equal(normalizeHexColor('012aEF'), '#012AEF');
  for (const invalid of ['', '#12', '#12345', '#gggggg', '#12345678', null, 0]) assert.equal(normalizeHexColor(invalid), null);
});

test('preset and extreme custom accents keep text, selections and controls readable in both schemes', () => {
  const colors = new Set(ACCENT_PRESETS.map(({ color }) => color));
  for (let red = 0; red <= 255; red += 51) for (let green = 0; green <= 255; green += 51) for (let blue = 0; blue <= 255; blue += 51) colors.add(`#${[red, green, blue].map((value) => value.toString(16).padStart(2, '0')).join('')}`);
  for (const base of Object.values(palettes)) for (const color of colors) {
    const palette = applyAccent(base, color);
    for (const [foreground, background] of [['onPrimary', 'primary'], ['onSelected', 'selected'], ['onAccent', 'lime'], ['onBrand', 'brandSurface'], ['brandMuted', 'brandSurface'], ['green', 'softGreen']]) {
      assert.ok(contrastRatio(palette[foreground], palette[background]) >= 4.5, `${color}: ${foreground}/${background}`);
    }
    for (const background of ['background', 'surface', 'subtle']) assert.ok(contrastRatio(palette.green, palette[background]) >= 4.5, `${color}: accent text/${background}`);
    if (color !== DEFAULT_ACCENT) assert.ok(contrastRatio(palette.primary, palette.background) >= 3, `${color}: control boundary`);
    assert.equal(palette.background, base.background);
    assert.equal(palette.orange, base.orange, 'the brand orange is not changed by accents');
  }
});

test('the default accent preserves the original Offbeat palettes', () => {
  for (const base of Object.values(palettes)) assert.equal(applyAccent(base, DEFAULT_ACCENT), base);
});

test('visual hue and shade selections round-trip through precise RGB colors', () => {
  for (const color of ['#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF', ...ACCENT_PRESETS.map(({ color }) => color)]) {
    const { hue, saturation, value } = hexToHsv(color);
    assert.equal(hsvToHex(hue, saturation, value), color);
  }
  assert.equal(hsvToHex(360, 1, 1), '#FF0000');
});
