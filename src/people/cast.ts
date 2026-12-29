// The cast: every person there is a sculpture of. Only the worker imports this file, so that the art never weighs on
// the page. Whoever joins the cast is also named in roster.ts; tests/people-delivery.test.mjs compares the two.
import type { DrawPerson } from './contract';
import { drawn } from './roster';

export const has = (key: string): boolean => drawn(key);

export const portrait: DrawPerson = key => { throw new Error('No sculpture of ' + key); };
