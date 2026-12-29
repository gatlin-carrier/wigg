import { describe, it, expectTypeOf } from 'vitest';
import type { CreateWiggPointInput, WiggPoint, WiggPointFormInput } from '../index';

// These are checked by `tsc`: vitest strips types, so they can't fail at runtime.
describe('Data Layer Types', () => {
  it('only allows positions the database can store', () => {
    expectTypeOf<WiggPoint['pos_kind']>().toEqualTypeOf<'sec' | 'page' | 'percent'>();
  });

  it('names the spoiler column the way the database does', () => {
    expectTypeOf<CreateWiggPointInput>().toHaveProperty('spoiler');
    expectTypeOf<CreateWiggPointInput>().not.toHaveProperty('spoiler_level');
  });

  it('leaves the user and the title out of what a form provides', () => {
    expectTypeOf<WiggPointFormInput>().not.toHaveProperty('user_id');
    expectTypeOf<WiggPointFormInput>().not.toHaveProperty('media_id');
  });
});
