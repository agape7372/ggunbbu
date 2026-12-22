// 딸려 온 것 소리(12판) — 하나도 빠짐없이 제 소리가 있고, 모르는 것은 조용하다
import { describe, it, expect } from 'vitest';
import { GUEST } from '../src/config';
import { mapEvent } from '../src/audio/consume';
import { SFX_PRESETS } from '../src/audio/sfx';
import type { GameState, JuiceEvent } from '../src/core/types';

const s = { mode: 'act1', act2Phase: null, weapon: 'sword', boss: null, player: { pose: 'idle' } } as unknown as GameState;

describe('딸려 온 것 소리', () => {
  it('도감에 있는 것마다 실제 프리셋이 하나씩 난다', () => {
    for (const guest of GUEST.ORDER) {
      const names = mapEvent({ kind: 'guest', guest } as JuiceEvent, s, new Set(['guest']));
      expect(names, guest).toHaveLength(1);
      expect(typeof SFX_PRESETS[names![0]], guest).toBe('function');
    }
  });
  it('무엇인지 안 실린 사건은 소리가 없다', () => {
    expect(mapEvent({ kind: 'guest' } as JuiceEvent, s, new Set(['guest']))).toBeNull();
  });
});
