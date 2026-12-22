import { describe, expect, it } from 'vitest';
import { consumesOnPlace, modeSaveSuffix, parseGameMode } from './gameMode';

describe('gameMode', () => {
  it('parst Creative und fällt sonst auf Story zurück', () => {
    expect(parseGameMode('creative')).toBe('creative');
    expect(parseGameMode('story')).toBe('story');
    expect(parseGameMode(null)).toBe('story');
    expect(parseGameMode('quatsch')).toBe('story');
  });

  it('Creative verbraucht keine Blöcke, Story schon', () => {
    expect(consumesOnPlace('creative')).toBe(false);
    expect(consumesOnPlace('story')).toBe(true);
  });

  it('Story behält den alten Speicherschlüssel, Creative ist getrennt', () => {
    expect(modeSaveSuffix('story')).toBe('');
    expect(modeSaveSuffix('creative')).not.toBe('');
  });
});
