import { afterEach, expect, it, vi } from 'vitest';
import { submitLevels } from './firebase';

type Saved = { reached?: Record<string, unknown> } | undefined;
const server = vi.hoisted(() => ({ saved: undefined as Saved, write: vi.fn() }));

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/auth', () => ({ getAuth: () => ({}) }));
vi.mock('firebase/firestore/lite', () => ({
  getFirestore: () => ({}),
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  serverTimestamp: () => 'ara',
  runTransaction: (_db: unknown, run: (tx: unknown) => unknown) =>
    run({ get: async () => ({ data: () => server.saved }), set: server.write }),
}));
afterEach(() => server.write.mockClear());

const written = (reached: Record<string, number>) => ['nivells/laia', { reached, at: 'ara' }, { merge: true }];

it('no trepitja el nivell més alt que un altre dispositiu ha pujat mentrestant', async () => {
  server.saved = { reached: { remivent: 12, togans: 3 } };
  await submitLevels('laia', { remivent: 11, togans: 4 });
  expect(server.write).toHaveBeenCalledExactlyOnceWith(...written({ togans: 4 }));
});

it('si el compte ja ho té tot, no escriu res', async () => {
  server.saved = { reached: { remivent: 12 } };
  await submitLevels('laia', { remivent: 12 });
  expect(server.write).not.toHaveBeenCalled();
});

it('crea el document i arregla un valor que no és cap número', async () => {
  server.saved = undefined;
  await submitLevels('laia', { remivent: 1 });
  server.saved = { reached: { remivent: 'molts' } };
  await submitLevels('laia', { remivent: 2 });
  expect(server.write.mock.calls).toEqual([written({ remivent: 1 }), written({ remivent: 2 })]);
});
