// The doors to the 3D cities. Every city and the engine that draws them are downloads of their own,
// fetched when a city is opened and not before.
import { defaults } from './defaults.js';

const city = (load, name) => () => load().then(module => ({ ...defaults, ...module[name]() }));

/** Builds a city by its id: the ids are those of the career in every world. */
export const cityModels = {
  helsinki: city(() => import('./helsinki.js'), 'helsinki'),
  stockholm: city(() => import('./stockholm.js'), 'stockholm'),
  copenhagen: city(() => import('./copenhagen.js'), 'copenhagen'),
  berlin: city(() => import('./berlin.js'), 'berlin'),
  london: city(() => import('./london.js'), 'london'),
  sheffield: city(() => import('./sheffield.js'), 'sheffield'),
  manila: city(() => import('./manila.js'), 'manila'),
  doha: city(() => import('./doha.js'), 'doha'),
  shanghai: city(() => import('./shanghai.js'), 'shanghai'),
  vegas: city(() => import('./vegas.js'), 'vegas'),
  sunnybay: city(() => import('./sunnybay.js'), 'sunnybay'),
  jungle: city(() => import('./jungle.js'), 'jungle'),
  canyon: city(() => import('./canyon.js'), 'canyon'),
  summit: city(() => import('./summit.js'), 'summit'),
  rocket: city(() => import('./rocket.js'), 'rocket'),
  pier: city(() => import('./pier.js'), 'pier'),
  cassette: city(() => import('./cassette.js'), 'cassette'),
  lanes: city(() => import('./lanes.js'), 'lanes'),
  heights: city(() => import('./heights.js'), 'heights'),
  mainframe: city(() => import('./mainframe.js'), 'mainframe'),
};
export const loadEngine = () => import('./engine.js');
