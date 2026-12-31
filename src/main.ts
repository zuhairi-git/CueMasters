import { hideCueLoader, holdLoader, showCueLoader } from './loading-screen';
import { t } from './i18n';
import { avatarMarkup, onAvatarChange, playerAvatar, renderAvatarChoices, rivalAvatar, robotAvatar } from './player-avatars';
import { celebrate, stopCelebration } from './celebration';
import { CupShow } from './cup-show';
import { cueArtwork } from './svg-cue';
import { ballBadge, ballColor } from './svg-ball';
import { coinCount, rollKeyframes, shouldAnimate, trayOwner, turnRing } from './match-fx';
import { coinBurst } from './coin-burst';
import { gameAudio } from './audio';
import { createFrameGovernor, resolveGraphics } from './graphics-quality';
import { countUp, keepScreenAwake, setGraphicsFeel } from './feel';
import { firstFinger, haptic, pullDistance, pullZone } from './touch-feel';
import { art, icon, star } from './icons';
import { openAppSettings, saveSoundPreference, soundPreference, tvPreference } from './app-settings';
import { installSettingsTabs, setSwitch } from './settings-tabs';
import { RemoteShot, remoteKey, remotePlacement } from './tv-controls';
import { powerColors, StageTable } from './stage';
import { calledPocketBorderWidth, calledPocketColor } from './table-state';
import { navigateTvControls, navigateTvDialog } from './tv-dialogs';
import { installFullscreenControl } from './fullscreen';
import { hudLayout, onLayoutChange } from './layout';
import { sideRailMiddle } from './stage-view';
import { installScreenChoice } from './orientation';
import { isNative } from './platform';
import { cueLength, cuePose } from './cue-geometry';
import { directionToBall, evenPath, traceShot } from './aim-guide';
import { OnlineGame } from './online';
import { cities, isGame, onlineMedalName, resultMessage, type Game } from './circuit';
import { awardCoins, careerReward, careerCityStatus, careerCue, careerCues, careerDifficulty, careerGoal, careerOpening, careerProgress, careerRank, careerStage, careerStages, careerStageStatus, finishCareerStage, worldCoins } from './career';
import { careerTable, challengeTable, championshipInlays, cityFinishes, mix, railSights, seasonCloth, tableFinish, type CareerTable, type Motif } from './table-finishes';
import { challengeLayout, challengeStars, completeChallenge, getChallenge, ratingFor, starReward } from './challenges';
import { clearSession, gameLabel, labelGame, launch, saveSession } from './home';
import { isWorldGateOpen, openWorldGate } from './world-gate';
import { savedPage, savePage, savePagePanel } from './page-state';
import { experience, worldKey } from './experience';
import { world } from './worlds';
import { difficulties, type Difficulty } from './difficulty';
import { buildMatchSummary, cloneMatchStats, closeVisit, createMatchStats, currentVisit, lossLine, potPercent, recordShot, snookersNeeded, type Seat } from './match-stats';
import { profileSnapshot, recordMatch, type MatchSummary } from './progression';
import { dailyFor, dailyState, recordDaily, shareText } from './daily';
import { dayAt } from './result-progress';
import { installCoach } from './coach-mark';
import { canEaseUp, easedDifficulty, recordStageResult, stageKey, stageLosses } from './ease-up';
import { showProgression, type Progression } from './result-card';
import { groupOf, nineBallTargets, poolTargets, resolveNineBallShot, resolvePoolShot, snookerRemainingPoints, type Groups } from './pool-rules';
import { validGame, type SavedGame } from './saved-game';
import { armPower, bombBlast, bossHand, bossOpen, bossRules, bossSpecs, canArm, createShowdown, fullEnergy, heatMultiplier, lastStand, playShowdownShot, potDamage, powerEffect, readLadder, recordShowdown, showdownBalls, showdownCoins, showdownStars, shotPowers, specialOn, type ShotPower, type ShowdownState } from './showdown';
import { ballWorth, createPowerBar, createSpecialMarks, healthBar, lastStandMark, powerNames, quietWorld, specialMark, specialNames, specialText, specialsLeft } from './showdown-hud';
import { rivalFrame } from './showdown-art';
import { peopleAtTable } from './people/page';
import { createRush, rushLives, scorePlace, scoreShot, type RushState } from './pocket-rush';
import { constrainOrbit } from './camera-bounds';
import {
  ArcRotateCamera, Camera, Color3, Color4, DirectionalLight, DynamicTexture, Engine, FresnelParameters, NullEngine,
  HemisphericLight, ImageProcessingConfiguration, ShadowGenerator, Matrix, Mesh, VertexData, MeshBuilder, Quaternion, Scene, StandardMaterial, Texture, Vector3, VertexBuffer,
} from './babylon';
import { furnishRoom, mirror, tableReflections, tile, type TableReflections } from './room';
import { paintContact } from './room-light';
import { paintBrushed, paintLeather, paintWeave, paintWood } from './surface-texture';
import { boardScale, buildPocket, buildStraightRail, railBase, railDepth, railTop, surfaceUVs } from './table-trim';
import { paintCloth } from './cloth-texture';
import { cushionOutline } from './pocket-outline';
import { pocketDropDuration, pocketDropImpact, pocketDropPose, startPocketDrop } from './pocket-drop';
import { planShot } from './opponent';
import { createForecast, seekPot, type ForecastPath, type Stroke } from './forecast';
import { thinkInSlices } from './think';
import { runMatchLoop } from './match-loop';
import { canCast, castSpell, cloneMagic, createMagic, inSweetSpot, settleMagic, type MagicState, type Spell } from './magic';
import { createMagicWand } from './magic-hud';
import { requestCloudSave } from './cloud-save';
import { ShotHighlights, ShotRecording, type ShotHighlight } from './shot-highlights';
import { blast, breakPlacement, configureTable, cushions, cornerOpening, isMoving, length, nineBallRack, noseInset, pocketMouthRadius, pockets, poolMarks, rack, radius, shotSpeed, sideOpening, snookerMarks, step, strikeBall, tableGame, tableSpecs, width } from './physics';

// Pocket and cushion geometry differs per game, so settle it before any table is built.
configureTable((launch.state?.snooker ?? ('game' in launch.mode && launch.mode.game === 'snooker')) ? 'snooker' : 'pool');

const canvas = document.querySelector<HTMLCanvasElement>('#table')!;
const tvCanvas = document.querySelector<HTMLCanvasElement>('#tvTable')!;
let overhead = true;
let viewMode = false;
/** The table seen from above: the everyday view, TV mode, and the only one on a device without WebGL. */
let stage: StageTable | undefined;
const replayMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const statusText = document.querySelector<HTMLElement>('#statusText')!;
const statusMessage = statusText.querySelector<HTMLElement>('.toast-message')!;
const tableHelp = document.querySelector<HTMLDetailsElement>('#tableHelp')!;
function setStatus(message = '') {
  if (statusMessage.textContent !== message) statusMessage.textContent = message;
  statusText.hidden = !message;
}
document.getElementById('dismissStatusToast')!.onclick = () => setStatus();
const shotHighlightBanner = document.querySelector<HTMLElement>('#shotHighlight')!;
const shotHighlightTitle = document.querySelector<HTMLElement>('#shotHighlightTitle')!;
const shotHighlightDetail = document.querySelector<HTMLElement>('#shotHighlightDetail')!;
const skipShotReplay = document.querySelector<HTMLButtonElement>('#skipShotReplay')!;
document.getElementById('dismissShotHighlight')!.onclick = () => clearShotHighlight();
const quality = document.querySelector<HTMLSelectElement>('#quality')!;
// On Auto the level starts from what the device looks capable of and follows the frame rate from there.
let graphicsLevel = resolveGraphics(quality.value);
let frameGovernor = quality.value === 'Auto' ? createFrameGovernor(graphicsLevel) : undefined;
setGraphicsFeel(graphicsLevel);
const mobileMenu = document.querySelector<HTMLButtonElement>('#mobileMenu')!;
const tableActions = document.querySelector<HTMLElement>('#tableActions')!;
const hudHeader = document.querySelector<HTMLElement>('header')!;
const menuDialog = document.querySelector<HTMLDialogElement>('#mobileGameMenu')!;
const menuActions = document.querySelector<HTMLElement>('#gameMenuActions')!;
const tvEnabled = tvPreference() === 'on';
const remote = new RemoteShot();
let tvContext = '';
let tvPresentation = '';
// English sources, translated when written, so a language change mid-match can write them again.
const actionDescriptions: Record<string, string> = {
  fullscreen: 'Hide browser navigation while you play',
  viewMode: 'Look around the table',
  camera: 'Switch between top-down and 3D',
  reset: 'Set up a fresh game',
  openOnline: 'Your profile, QR code & online play',
  openSettings: 'Game, controls, sound & display',
  endGame: 'Return to game modes',
};
const menuDescriptions = [...tableActions.querySelectorAll<HTMLButtonElement>('button')].map(button => {
  const description = document.createElement('span');
  description.className = 'menu-description';
  button.append(description);
  return { description, source: actionDescriptions[button.id] };
});
function writeMenuDescriptions() {
  for (const { description, source } of menuDescriptions) description.textContent = source ? t(source) : '';
}
writeMenuDescriptions();
installFullscreenControl(document.querySelector<HTMLButtonElement>('#fullscreen')!, document.querySelector<HTMLElement>('#fullscreenNotice')!);
function setMobileMenu(open: boolean, restoreFocus = false) {
  // Phones in either orientation fold the table keys into the game menu.
  open = open && (hudLayout() !== 'wide' || tvEnabled);
  if (open && !menuDialog.open) {
    menuActions.append(tableActions);
    menuDialog.showModal();
  } else if (!open) {
    if (menuDialog.open) menuDialog.close();
    menuDialog.classList.remove('modal-parent');
    delete menuDialog.dataset.activeChild;
    if (tableActions.parentElement !== hudHeader) hudHeader.append(tableActions);
  }
  hudHeader.dataset.menuOpen = String(open);
  mobileMenu.setAttribute('aria-expanded', String(open));
  mobileMenu.setAttribute('aria-label', t(open ? 'Close game menu' : 'Open game menu'));
  if (restoreFocus && !document.querySelector('dialog[open]')) mobileMenu.focus();
}
mobileMenu.onclick = () => setMobileMenu(!menuDialog.open);
tableActions.addEventListener('click', event => {
  const button = (event.target as Element).closest('button');
  if (!menuDialog.open || !button || button.disabled) return;
  const childId = button.id === 'endGame' ? 'endGameConfirm' : button.id === 'openSettings' ? 'settings' : button.id === 'openOnline' ? 'online' : button.id === 'reset' && needsRerackConfirmation() ? 'rerackConfirm' : undefined;
  if (childId) {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      button.animate([
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(2px) scale(.985)', offset: 0.35 },
        { transform: 'translateY(0) scale(1)' },
      ], { duration: 180, easing: 'ease-out' });
    }
    menuDialog.dataset.activeChild = childId;
    menuDialog.classList.add('modal-parent');
    document.getElementById(childId)!.classList.add('modal-child');
  } else setMobileMenu(false);
}, true);
for (const child of document.querySelectorAll<HTMLDialogElement>('#settings, #online, #rerackConfirm, #endGameConfirm')) {
  child.addEventListener('close', () => {
    child.classList.remove('modal-child');
    if (menuDialog.dataset.activeChild !== child.id) return;
    menuDialog.classList.remove('modal-parent');
    delete menuDialog.dataset.activeChild;
    if (child.id === 'settings' && child.returnValue === 'start' || child.id === 'rerackConfirm' && child.returnValue === 'rerack') setMobileMenu(false);
  });
}
document.querySelector<HTMLButtonElement>('#closeGameMenu')!.onclick = () => setMobileMenu(false, true);
menuDialog.addEventListener('cancel', event => {
  event.preventDefault();
  setMobileMenu(false, true);
});
menuDialog.addEventListener('close', () => {
  if (!menuDialog.open) setMobileMenu(false);
});
const zoomSlider = document.querySelector<HTMLInputElement>('#cameraZoom')!;
const zoomFit = document.querySelector<HTMLButtonElement>('#zoomFit')!;
const panButton = document.querySelector<HTMLButtonElement>('#panTable')!;
let cameraZoom = 1;
let panToggled = false;
let panKeyHeld = false;
let panDrag: { canvas: HTMLCanvasElement; id: number; x: number; y: number } | undefined;
// Start fitted; zoom remains adjustable during this visit.
function zoomFov() { return 2 * Math.atan(Math.tan(1.1 / 2) / cameraZoom); }
// From above, a phone's table never gets smaller than the fit: that only wastes the screen, and a stray pinch
// would leave the table shrunk for the rest of the match.
function smallestZoom() { return overhead && !viewMode && hudLayout() !== 'wide' ? 1 : 0.65; }
function clampZoom(value: number) { return Math.max(smallestZoom(), Math.min(2.5, Math.round(value * 20) / 20)); }
function showZoom() {
  zoomSlider.min = String(smallestZoom());
  zoomSlider.value = String(cameraZoom);
  const zoom = cameraZoom.toLocaleString(document.documentElement.lang || 'en', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  zoomSlider.setAttribute('aria-valuetext', t('{zoom} times zoom', { zoom }));
  zoomFit.textContent = cameraZoom.toFixed(1) + '×';
}
/** The view or the way the phone is held has changed, and the smallest zoom with it. The caller refits the table. */
function reclampZoom() {
  cameraZoom = clampZoom(cameraZoom);
  showZoom();
}
function setCameraZoom(value: number) {
  if (!Number.isFinite(value)) return;
  cameraZoom = clampZoom(value);
  showZoom();
  if (cameraZoom <= 1) stage?.resetPan();
  syncPanControls();
  if (overhead && !viewMode) fitOverheadCamera();
  else {
    camera.fov = zoomFov();
    panPerspectiveBy(0, 0);
  }
  try { localStorage.setItem('billiard-camera-zoom', String(cameraZoom)); } catch {}
}
zoomSlider.oninput = () => setCameraZoom(Number(zoomSlider.value));
document.querySelector<HTMLButtonElement>('#zoomIn')!.onclick = () => setCameraZoom(cameraZoom + 0.1);
document.querySelector<HTMLButtonElement>('#zoomOut')!.onclick = () => setCameraZoom(cameraZoom - 0.1);
zoomFit.onclick = () => setCameraZoom(1);
showZoom();
const guidesToggle = document.querySelector<HTMLButtonElement>('#guidesToggle')!;
let guidesEnabled = true;
try { guidesEnabled = localStorage.getItem('billiard-guides') !== 'off'; } catch {}
function updateGuides() {
  setSwitch(guidesToggle, guidesEnabled);
}
guidesToggle.onclick = () => {
  guidesEnabled = !guidesEnabled;
  try { localStorage.setItem('billiard-guides', guidesEnabled ? 'on' : 'off'); } catch {}
  updateGuides();
};
updateGuides();
const ballOnToggle = document.querySelector<HTMLButtonElement>('#ballOnToggle')!;
let ballOnEnabled = true;
// The old key stored both the Settings preference and in-game dismissals.
const ballOnPreferenceKey = 'billiard-ball-on-preference';
try { ballOnEnabled = localStorage.getItem(ballOnPreferenceKey) !== 'off'; } catch {}
function updateBallOnSetting() {
  setSwitch(ballOnToggle, ballOnEnabled);
}
function setBallOnEnabled(enabled: boolean) {
  ballOnEnabled = enabled;
  try { localStorage.setItem(ballOnPreferenceKey, enabled ? 'on' : 'off'); } catch {}
  updateBallOnSetting();
  showScore();
}
ballOnToggle.onclick = () => setBallOnEnabled(!ballOnEnabled);
updateBallOnSetting();
const shotReplayToggle = document.querySelector<HTMLButtonElement>('#shotReplayToggle')!;
let shotReplaysEnabled = true;
try { shotReplaysEnabled = localStorage.getItem('billiard-shot-replay') !== 'off'; } catch {}
function updateReplaySetting() {
  setSwitch(shotReplayToggle, shotReplaysEnabled);
}
shotReplayToggle.onclick = () => {
  shotReplaysEnabled = !shotReplaysEnabled;
  try { localStorage.setItem('billiard-shot-replay', shotReplaysEnabled ? 'on' : 'off'); } catch {}
  updateReplaySetting();
  if (!shotReplaysEnabled) {
    shotRecording = undefined;
    stopShotReplay();
  }
};
updateReplaySetting();
const sound = gameAudio;
sound.configure(soundPreference.enabled, soundPreference.volume);
sound.setStyle(soundPreference.style);
// The same choice is offered at the table, where a change can be heard on the next shot.
const gameSoundStyle = document.querySelector<HTMLSelectElement>('#gameSoundStyle')!;
gameSoundStyle.value = soundPreference.style;
gameSoundStyle.onchange = () => {
  soundPreference.style = gameSoundStyle.value === 'classic' ? 'classic' : 'studio';
  document.querySelector<HTMLSelectElement>('#soundStyle')!.value = soundPreference.style;
  saveSoundPreference();
  sound.setStyle(soundPreference.style);
  sound.queue('cue', 2);
};
document.addEventListener('pointerdown', () => { void sound.unlock(); });
document.addEventListener('keydown', () => { void sound.unlock(); });
let webglUnavailable = false;
const engine = (() => {
  // Retain the existing scene's state objects without creating a GPU context on TV.
  const headless = () => new NullEngine({ renderWidth: 1280, renderHeight: 720, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 4 });
  if (tvEnabled) return headless();
  try { return new Engine(canvas, true); }
  catch {
    webglUnavailable = true;
    return headless();
  }
})();
const headlessGraphics = engine instanceof NullEngine;
function usesStageZoom() { return !tvEnabled && overhead && !viewMode; }
function uses2dTable() { return tvEnabled || headlessGraphics || usesStageZoom(); }
function syncTableSurface() {
  tvCanvas.hidden = !uses2dTable();
  canvas.hidden = uses2dTable();
  if (uses2dTable()) dressStage(stage ??= new StageTable(tvCanvas));
}
let stageQuality = '';
/** Graphics level, reduced motion, and the theme colours the room round the table wears. */
function dressStage(table: StageTable) {
  const level = tvEnabled ? 'TV' : graphicsLevel;
  if (stageQuality !== level) table.setQuality(level);
  stageQuality = level;
  table.calm = replayMotion.matches;
  const page = getComputedStyle(document.documentElement);
  table.tones = { page: page.getPropertyValue('--page').trim(), glow: page.getPropertyValue('--page-glow').trim() };
}
function activeTableCanvas() { return uses2dTable() ? tvCanvas : canvas; }
const scene = new Scene(engine);
// Beyond the room: the club keeps its night sky; every other world paints its own.
scene.clearColor = world.id === 'premium' ? new Color4(0.025, 0.045, 0.09, 1) : Color4.FromColor3(Color3.FromHexString(world.paint.stage), 1);
const camera = new ArcRotateCamera('camera', -Math.PI / 2, 0.025, 2.5, Vector3.Zero(), scene);
camera.lowerRadiusLimit = 0.7;
camera.lowerBetaLimit = 0.025;
camera.upperBetaLimit = 1.28;
camera.allowUpsideDown = false;
camera.panningSensibility = 0;
camera.minZ = 0.03;
camera.fov = zoomFov();
camera.onAfterCheckInputsObservable.add(() => {
  const safe = constrainOrbit(camera.alpha, camera.beta, camera.radius);
  if (safe.radius !== camera.radius) camera.inertialRadiusOffset = 0;
  if (safe.beta !== camera.beta) camera.inertialBetaOffset = 0;
  camera.radius = safe.radius;
  camera.beta = safe.beta;
});
camera.upperRadiusLimit = 6;
camera.wheelDeltaPercentage = 0.035;


// The two flat worlds are drawings: they keep plain paint, without grain, relief or a film's response to light.
const { paint } = world;
const lifelike = paint.style === 'realistic';
if (lifelike) {
  // Highlights roll off instead of clipping and darks keep their depth. The exposure is set so that a cloth of middling
  // brightness comes out as bright as it went in (see room-light.test.mjs).
  const film = scene.imageProcessingConfiguration;
  film.toneMappingEnabled = true;
  film.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  film.exposure = 1.5;
  film.vignetteEnabled = true;
  film.vignetteWeight = 1.1;
  // The dim walls fade over many pixels, which would show as steps.
  film.ditheringEnabled = true;
}
const ambient = new HemisphericLight('room fill', Vector3.Up(), scene);
ambient.intensity = 0.60;
ambient.diffuse = Color3.FromHexString('#e8f0ff');
ambient.groundColor = Color3.FromHexString('#848086');
const lamp = new DirectionalLight('table light', new Vector3(-0.16, -1, 0), scene);
lamp.intensity = 0.62;
lamp.position.set(0.42, 2.62, 0);
lamp.diffuse = Color3.FromHexString('#fff1dd');
// The shadow map covers the table and nothing else, in height too: over the camera's whole range the depths
// of a ball and the cloth under it are the same number, and the table falls into its own shadow.
lamp.autoUpdateExtends = false;
lamp.shadowOrthoScale = 0;
lamp.orthoLeft = -1.44;
lamp.orthoRight = 1.44;
lamp.orthoBottom = -0.84;
lamp.orthoTop = 0.84;
lamp.shadowMinZ = 2.1;
lamp.shadowMaxZ = 2.95;
const shadows = new ShadowGenerator(1024, lamp);
// Soft-edged at any map size, and Babylon itself falls back to scattered samples where WebGL 1 lacks the filter.
shadows.usePercentageCloserFiltering = true;
shadows.darkness = 0.22;
shadows.bias = 0.002;
shadows.normalBias = 0.002;

function material(name: string, hex: string, shine = 0.03) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.specularColor = new Color3(shine, shine, shine);
  m.specularPower = 80;
  return m;
}
const wood = material('graphite satin rails', '#182b43', 0.34);
wood.specularPower = 48;
const cloth = material('azure tournament cloth', '#258bd0', 0);
const rubber = material('cushion', '#125283', 0);
const leather = material('pocket leather', '#353037', 0.14);
leather.specularPower = 36;
const dark = material('pocket liner', '#0c1016', 0.015);
const brass = material('champagne metal', '#dfc48d', 0.65);
const railAccent = material('venue rail inlay', '#dfc48d', 0.55);
const championshipGold = material('championship gold', '#f3ca75', 0.65);
championshipGold.emissiveColor = Color3.FromHexString('#42331a');
const pocketCallMaterial = material('called pocket marker', '#e8bd72');
pocketCallMaterial.disableLighting = true;
pocketCallMaterial.emissiveColor = Color3.FromHexString('#e8bd72');
const pearl = material('mother of pearl sights', '#e8dfc9', 0.4);
const trim = material('frame accents', '#0a1220', 0.3);

function box(name: string, x: number, y: number, z: number, w: number, h: number, d: number, m: StandardMaterial) {
  const mesh = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
  mesh.position.set(x, y, z);
  mesh.material = m;
  mesh.isPickable = false;
  mesh.receiveShadows = true;
  shadows.addShadowCaster(mesh);
  return mesh;
}

function weave() {
  const texWidth = 1024, texHeight = 2048;
  const texture = new DynamicTexture('cloth weave', { width: texWidth, height: texHeight }, scene, true);
  paintCloth(texture.getContext() as CanvasRenderingContext2D, texWidth, texHeight);
  texture.hasAlpha = true;
  texture.anisotropicFilteringLevel = 8;
  texture.update();
  return texture;
}
/** What the polished parts mirror, once dressScene has painted it. */
let reflections: TableReflections | undefined;
const grey = (value: number) => new Color3(value, value, value);
/** Metal has little colour of its own: it tints what it mirrors. The flat worlds paint it, a shade down so that the lamp does not bleach it. */
function gild(metal: StandardMaterial, hex: string) {
  const tint = Color3.FromHexString(hex), shine = metal.reflectionFresnelParameters;
  metal.diffuseColor = tint.scale(shine ? 0.62 : 0.8);
  if (!shine) return;
  shine.rightColor = tint.scale(0.8);
  shine.leftColor = Color3.Lerp(tint, Color3.White(), 0.35);
}
const cabinetTop = railBase + 0.001;
surfaceUVs(box('cabinet', 0, (cabinetTop - 0.30) / 2, 0, width + 0.24, cabinetTop + 0.30, length + 0.24, wood), boardScale, 'z', 0.4);
box('lower frame', 0, -0.305, 0, width + 0.20, 0.035, length + 0.18, trim);
for (const side of [-1, 1]) {
  box('apron brass inlay', side * (width / 2 + 0.122), -0.16, 0, 0.003, 0.007, length + 0.12, brass);
  box('end apron inlay', 0, -0.16, side * (length / 2 + 0.112), width + 0.20, 0.007, 0.003, brass);
  box('apron inset', side * (width / 2 + 0.123), -0.245, 0, 0.006, 0.035, length - 0.32, trim);
}
for (const x of [-0.54, 0.54]) {
  for (const z of [-0.94, 0.94]) {
    const leg = MeshBuilder.CreateCylinder('leg', { height: 0.43, diameterTop: 0.24, diameterBottom: 0.16, tessellation: 4 }, scene);
    leg.position.set(x, -0.53, z);
    leg.rotation.y = Math.PI / 4;
    leg.convertToFlatShadedMesh();
    surfaceUVs(leg, boardScale, 'y', x + z);
    leg.material = wood;
    leg.isPickable = false;
    shadows.addShadowCaster(leg);
    box('leg collar', x, -0.34, z, 0.174, 0.045, 0.174, trim);
    box('leg brass band', x, -0.70, z, 0.12, 0.012, 0.12, brass);
    box('foot', x, -0.75, z, 0.17, 0.05, 0.18, brass);
  }
}
cloth.transparencyMode = 1;
const bed = MeshBuilder.CreateGround('playing surface', { width, height: length }, scene);
bed.material = cloth;
bed.receiveShadows = true;
bed.isPickable = true;
// Rails, cushions and pockets follow the active game's pocket openings and are
// rebuilt when a match switches between pool and snooker.
let tableGeometry: Mesh[] = [];
function buildRails() {
 for (const side of [-1, 1]) {
  for (const end of [-1, 1]) {
    const railCenter = end * (sideOpening + length / 2 - cornerOpening) / 2;
    const railLength = length / 2 - cornerOpening - sideOpening;
    buildStraightRail(scene, wood, side, end, true);
    box('rail edge inlay', side * (width / 2 + railDepth - 0.011), railTop, railCenter, 0.0025, 0.001, railLength - 0.025, railAccent);
  }
  buildStraightRail(scene, wood, side, side, false);
  box('end edge inlay', 0, railTop, side * (length / 2 + railDepth - 0.011), width - 2 * cornerOpening - 0.025, 0.001, 0.0025, railAccent);
 }
}
// Rail sights follow the venue's motif and are rebuilt when it changes.
let sightMeshes: Mesh[] = [];
let sightMotif: Motif | undefined;
function buildSights(motif: Motif = 'diamond') {
  if (motif === sightMotif) return;
  sightMotif = motif;
  for (const mesh of sightMeshes) {
    shadows.removeShadowCaster(mesh);
    mesh.dispose();
  }
  sightMeshes = railSights(motif, width / 2 + 0.078, length / 2 + 0.078).map(({ x, z, width: w, depth, diamond, round }) => {
    if (round) {
      const disc = MeshBuilder.CreateCylinder('rail sight', { height: 0.002, diameter: w, tessellation: 24 }, scene);
      disc.position.set(x, 0.064, z);
      disc.material = pearl;
      disc.isPickable = false;
      return disc;
    }
    const sight = box('rail sight', x, 0.064, z, w, 0.002, depth, pearl);
    if (diamond) sight.rotation.y = Math.PI / 4;
    return sight;
  });
}
const championshipTrim = championshipInlays.map(({ x, z, width, depth, diamond }) => {
  const mesh = box('championship gold inlay', x, railTop + 0.001, z, width, 0.002, depth, championshipGold);
  if (diamond) mesh.rotation.y = Math.PI / 4;
  mesh.setEnabled(false);
  return mesh;
});
const pocketSelectors = pockets.map((pocket, index) => {
  const disc = MeshBuilder.CreateDisc('call pocket ' + index, {radius: 0.09, tessellation: 32, sideOrientation: 2}, scene);
  disc.rotation.x = Math.PI / 2;
  disc.position.set(pocket.x, 0.07, pocket.z);
  disc.visibility = 0;
  disc.isPickable = true;
  disc.setEnabled(false);
  return disc;
});
const pocketCallRings = pockets.map(pocket => {
  const ring = MeshBuilder.CreateTorus('pocket call selection', {diameter: 0.16, thickness: 0.003, tessellation: 48}, scene);
  ring.position.set(pocket.x, 0.035, pocket.z);
  ring.material = pocketCallMaterial;
  ring.isPickable = false;
  ring.isVisible = false;
  ring.visibility = 0.35;
  return ring;
});
const calledPocketRingRadius = 0.088;
const calledPocketRing = MeshBuilder.CreateTorus('called pocket highlight', {
  diameter: 2 * calledPocketRingRadius, thickness: calledPocketBorderWidth, tessellation: 48,
}, scene);
const calledPocketMaterial = material('called pocket highlight', calledPocketColor);
calledPocketMaterial.disableLighting = true;
calledPocketMaterial.emissiveColor = Color3.FromHexString(calledPocketColor);
calledPocketRing.material = calledPocketMaterial;
calledPocketRing.isPickable = false;
calledPocketRing.isVisible = false;
const shadowCasterNames = ['cabinet', 'leg', 'side rail', 'end rail', 'solid pocket surround', 'continuous beveled cushion', 'cue'];
function syncShadowList() {
  shadows.getShadowMap()!.renderList = scene.meshes.filter(mesh => mesh.name.startsWith('ball ') || shadowCasterNames.includes(mesh.name));
}
function buildTableGeometry() {
 for (const mesh of tableGeometry) {
  shadows.removeShadowCaster(mesh);
  mesh.dispose();
 }
 const existing = new Set(scene.meshes);
 buildRails();
 pockets.forEach((pocket, index) => {
  pocketSelectors[index].position.set(pocket.x, 0.07, pocket.z);
  pocketCallRings[index].position.set(pocket.x, 0.035, pocket.z);
  const ringScale = (pocketMouthRadius(pocket) - 0.005) / 0.08;
  pocketCallRings[index].scaling.set(ringScale, 1, ringScale);
 });
 for (const pocket of pockets) buildPocket(scene, pocket, wood, brass, leather, dark);
 // One continuous beveled cushion per rail, with mitered pocket approaches.
 for (const c of cushions.filter(c => !c.jaw)) {
  // Nose at ball height, rising to the rail; the facings follow the jaws to the pocket lip.
  const outline = cushionOutline(c, 0.055, 0.008).map(({ x, z, behind }) => [x, 0.028 + 0.035 * behind / 0.055, z]);
  const count = outline.length;
  const positions = [...outline.flat(), ...outline.flatMap(([x, , z]) => [x, 0.005, z])];
  const indices: number[] = [];
  for (let i = 1; i < count - 1; i++) indices.push(0, i, i + 1);
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    indices.push(i, i + count, next + count, i, next + count, next);
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  if (normals[1] < 0) {
    for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
    VertexData.ComputeNormals(positions, indices, normals);
  }
  const data = new VertexData();
  data.positions = positions; data.indices = indices; data.normals = normals;
  // The same threads run on from the bed.
  data.uvs = positions.flatMap((value, i) => i % 3 === 1 ? [] : i % 3 ? [value / length + 0.5] : [value / width + 0.5]);
  const mesh = new Mesh('continuous beveled cushion', scene);
  data.applyToMesh(mesh);
  mesh.material = rubber;
  mesh.isPickable = false;
  mesh.receiveShadows = true;
  shadows.addShadowCaster(mesh);
 }
 tableGeometry = scene.meshes.filter(mesh => !existing.has(mesh)) as Mesh[];
 // The cut-outs in the cloth follow the pockets.
 if (reflections) {
  cloth.diffuseTexture?.dispose();
  cloth.diffuseTexture = weave();
 }
 syncShadowList();
}
buildTableGeometry();
rubber.backFaceCulling = false;

const palette = ['#ffcb24', '#246fe5', '#ed354e', '#9552d8', '#ff8624', '#20ac77', '#a53657', '#101522'];
const resins: StandardMaterial[] = [];
function resin(name: string, color: string) {
  const finish = material(name, color, 0.24);
  finish.specularPower = 200;
  resins.push(finish);
  return finish;
}
const ballTextureRotation = Quaternion.RotationAxis(Vector3.Right(), Math.PI / 2);
const ballRotation = Quaternion.Identity();
const ballMeshes = rack(true).map((_, index) => {
  const mesh = MeshBuilder.CreateSphere('ball ' + index, { diameter: 2 * radius, segments: 48 }, scene);
  shadows.addShadowCaster(mesh);
  mesh.isPickable = false;
  mesh.rotationQuaternion = ballTextureRotation.clone();
  mesh.isVisible = index < 16;
  if (index > 15) return mesh;
  mesh.material = resin('polished resin ' + index, '#ffffff');
  return mesh;
});
const poolFinishes = ballMeshes.map(mesh => mesh.material);
const redFinish = resin("snooker red", "#ef3348");
const colourFinishes = ["#e5bb25", "#26754d", "#754735", "#275d9e", "#e885a3", "#18191c"]
  .map((hex, index) => resin("snooker colour " + index, hex));

// The soft shade under each ball, out to this many radii.
const contactReach = 2.8;
const shadow = material('contact shadow', '#ffffff', 0);
shadow.disableLighting = true;
const contacts = ballMeshes.map(() => {
  const mesh = MeshBuilder.CreateGround('contact', { width: radius * contactReach * 2, height: radius * contactReach * 2 }, scene);
  mesh.material = shadow;
  mesh.isVisible = false;
  mesh.isPickable = false;
  return mesh;
});

const settings = document.querySelector<HTMLDialogElement>('#settings')!;
const select = (id: string) => document.querySelector<HTMLSelectElement>('#' + id)!;
const score = document.querySelector<HTMLElement>('#score')!;
let lastRingKey = '';
// The online shot clock (see online.ts): the turn ring drains over it.
const onlineTurnMs = 30000;
const offlinePlayerTwoNameInput = document.querySelector<HTMLInputElement>('#offlinePlayerTwoName')!;
const offlinePlayerTwoNameRow = document.querySelector<HTMLElement>('#offlinePlayerTwoNameRow')!;
const offlinePlayerNameInput = document.querySelector<HTMLInputElement>('#offlinePlayerName')!;
const offlinePlayerNameRow = document.querySelector<HTMLElement>('#offlinePlayerNameRow')!;
let offlinePlayerOneName = '';
let offlinePlayerTwoName = 'Player 2';
try {
  offlinePlayerOneName = localStorage.getItem('billiard-player-one-name')?.trim().slice(0, 24) || '';
  offlinePlayerTwoName = localStorage.getItem('billiard-player-two-name')?.trim().slice(0, 24) || offlinePlayerTwoName;
} catch {}
offlinePlayerTwoNameInput.value = offlinePlayerTwoName;
function syncOfflinePlayerNameVisibility() {
  const computer = select('opponent').value === 'computer';
  offlinePlayerTwoNameRow.hidden = computer;
  // Difficulty only means something against the computer.
  document.querySelector<HTMLElement>('#difficultyRow')!.hidden = !computer;
}
select('opponent').onchange = syncOfflinePlayerNameVisibility;
let snooker = launch.state?.snooker ?? ('game' in launch.mode && launch.mode.game === 'snooker');
// Nine-ball shares the pool table and ball set; only the rack and the rules differ.
let nineBall = launch.state ? Boolean(launch.state.nineBall) : 'game' in launch.mode && launch.mode.game === 'nineball';
const hudToggle = document.querySelector<HTMLButtonElement>('#toggleHud')!;
const cameraZoomEl = document.querySelector<HTMLElement>('.camera-zoom');
cameraZoomEl?.addEventListener('click', event => {
  // Keep Space available after a pointer click while retaining keyboard focus.
  if (event.detail > 0 && event.target instanceof Element) event.target.closest<HTMLButtonElement>('.zoom-button')?.blur();
});
const footerEl = document.querySelector<HTMLElement>('footer')!;
const controlLayout = document.querySelector<HTMLSelectElement>('#controlLayout')!;
const controlSide = document.querySelector<HTMLSelectElement>('#controlSide')!;
try {
  controlLayout.value = localStorage.getItem('billiard-control-layout') === 'horizontal' ? 'horizontal' : 'vertical';
} catch {}
try {
  controlSide.value = localStorage.getItem('billiard-control-side') === 'left' ? 'left' : 'right';
} catch {}
// A phone held sideways has no room for a bottom console, so it always docks the shot controls as a side
// rail; the chosen side still decides which hand gets it.
function syncControlClasses() {
  document.body.classList.toggle('vertical-controls', controlLayout.value === 'vertical' || hudLayout() === 'phone-landscape' && !tvEnabled);
  document.body.classList.toggle('vertical-controls-left', controlSide.value === 'left');
}
syncControlClasses();
controlLayout.onchange = () => {
  syncControlClasses();
  try { localStorage.setItem('billiard-control-layout', controlLayout.value); } catch {}
  updateStrokeDirection();
  requestAnimationFrame(fitOverheadCamera);
};
controlSide.onchange = () => {
  syncControlClasses();
  try { localStorage.setItem('billiard-control-side', controlSide.value); } catch {}
  requestAnimationFrame(fitOverheadCamera);
};
// The pictures in Settings write through the two selects above, which stay the source of truth.
const sidePicker = [...document.querySelectorAll<HTMLButtonElement>('[data-control-side]')];
const layoutPicker = [...document.querySelectorAll<HTMLButtonElement>('[data-control-layout]')];
function syncControlPickers() {
  // A phone held sideways always docks the controls on a side (see syncControlClasses), so it says so.
  const sideways = hudLayout() === 'phone-landscape' && !tvEnabled;
  for (const button of sidePicker) button.setAttribute('aria-pressed', String(button.dataset.controlSide === controlSide.value));
  for (const button of layoutPicker) {
    button.setAttribute('aria-pressed', String(button.dataset.controlLayout === (sideways ? 'vertical' : controlLayout.value)));
    button.disabled = sideways;
  }
  document.querySelector<HTMLElement>('#controlLayoutNote')!.hidden = !sideways;
}
for (const button of sidePicker) button.onclick = () => {
  controlSide.value = button.dataset.controlSide!;
  controlSide.onchange?.(new Event('change'));
  syncControlPickers();
};
for (const button of layoutPicker) button.onclick = () => {
  controlLayout.value = button.dataset.controlLayout!;
  controlLayout.onchange?.(new Event('change'));
  syncControlPickers();
};
syncControlPickers();
onLayoutChange(syncControlPickers);
function syncZoomPlacement() {
  if (!cameraZoomEl || !hudToggle || !footerEl) return;
  // Upright phones fold zoom and fine aim into the bottom console; every other layout docks them on a side.
  if (hudLayout() === 'phone-portrait') {
    if (cameraZoomEl.parentElement !== footerEl) {
      hudToggle.after(cameraZoomEl);
    }
  } else {
    if (cameraZoomEl.parentElement === footerEl) {
      footerEl.before(cameraZoomEl);
    }
  }
}
syncZoomPlacement();
document.body.classList.add('compact-hud');
function setCompactHud(compact: boolean) {
  document.body.classList.toggle('compact-hud', compact);
  hudToggle.setAttribute('aria-expanded', String(!compact));
  hudToggle.setAttribute('aria-label', t(compact ? 'Expand game details' : 'Collapse game details'));
  const label = document.createElement('span');
  label.textContent = t(compact ? 'Details' : 'Hide');
  hudToggle.innerHTML = icon(compact ? 'up' : 'down');
  hudToggle.append(label);
}
hudToggle.onclick = () => {
  setCompactHud(!document.body.classList.contains('compact-hud'));
  requestAnimationFrame(fitOverheadCamera);
};
const baulkPoints = [-1, 1].map(side => new Vector3(side * (width / 2 - noseInset), 0.002, snookerMarks.baulk));
const dPoints = Array.from({ length: 65 }, (_, i) => {
  const a = i * Math.PI / 64;
  return new Vector3(Math.cos(a) * snookerMarks.d, 0.002, snookerMarks.baulk - Math.sin(a) * snookerMarks.d);
});
// A short cross marks each of the six colour spots.
const spotPoints = snookerMarks.spots.flatMap(([x, z]) => [
  [new Vector3(x - 0.006, 0.002, z), new Vector3(x + 0.006, 0.002, z)],
  [new Vector3(x, 0.002, z - 0.006), new Vector3(x, 0.002, z + 0.006)],
]);
const snookerLines = MeshBuilder.CreateLineSystem('snooker baulk and D', { lines: [baulkPoints, dPoints, ...spotPoints] }, scene);
snookerLines.color = Color3.FromHexString('#e7b5b0');
snookerLines.alpha = 0.55;
snookerLines.isPickable = false;
snookerLines.setEnabled(false);
let mode = launch.mode;
let venue: CareerTable | undefined;
/** Challenges and the Daily Table play by the same rules: a set layout, attempts or a clock, and stars. */
const challengeMode = () => mode.kind === 'challenge' || mode.kind === 'daily';
// Pocket Rush plays by fixed arcade rules too: no settings that change the game, no re-rack, one player.
const rushMode = () => mode.kind === 'rush';
// Showdown: a duel with a champion on the pool table, each side with health to lose (showdown.ts).
const duelMode = () => mode.kind === 'showdown';
const isTournament = () => 'city' in mode || challengeMode() || rushMode() || duelMode();
// The Daily Table is the challenge of its date, laid out in that day's mirror image. A stored date
// that is not today still plays its own table: a session saved before midnight resumes as that day's.
let dailyCache: { date: string; table: ReturnType<typeof dailyFor>; challenge: NonNullable<ReturnType<typeof getChallenge>> } | undefined;
function dailyTable() {
  if (mode.kind !== 'daily') return;
  if (dailyCache?.date !== mode.date) {
    const table = dailyFor(dayAt(mode.date) ?? new Date());
    const base = getChallenge(table.game, table.challengeId);
    dailyCache = base && { date: mode.date, table, challenge: { ...base, layout: table.layout } };
  }
  return dailyCache;
}
const activeChallenge = () => mode.kind === 'challenge' ? getChallenge(mode.game, mode.challenge) : dailyTable()?.challenge;
const currentGame = (): Game => snooker ? 'snooker' : nineBall ? 'nineball' : 'pool';
const tableKind = () => snooker ? 'snooker' : 'pool';
let difficulty: Difficulty = mode.kind === 'computer' ? easedDifficulty(careerDifficulty(mode.city, mode.stage), mode.relaxed) : mode.kind === 'training' ? mode.difficulty
  : mode.kind === 'showdown' ? bossSpecs[mode.boss].difficulty : 'Medium';
const equippedCareerCue = mode.kind === 'computer' || mode.kind === 'showdown' ? careerCue(mode.game) : undefined;
let careerAttempts = 0;
let careerBanked = false;
let careerClean = true;
let careerRacks: [number, number] = [0, 0];
let versusComputer = mode.kind === 'computer' || mode.kind === 'showdown' || mode.kind === 'training' && mode.opponent === 'computer';
// Snooker and nine-ball training have no invites, but their online matches connect like any other: a reload must rejoin them.
const online = new OnlineGame(mode.kind !== 'online' && mode.kind !== 'casual' && (mode.kind === 'computer' || challengeMode() || rushMode() || duelMode() || snooker || nineBall));
let onlineMode = mode.kind === 'online';
let awaitingOnline = onlineMode && (!launch.state || launch.awaitingOnline === true);
let circuitMessage = '';
online.setCircuit(mode.kind === 'online' ? mode.city : undefined);
online.currentGame = currentGame;
let wonByForfeit = false;
let returningHome = false;
let leavingMatch = false;
let groups: Groups = [null, null];
let winner: number | undefined;
let breaking = true;
let shotWasBreak = false;
let calledPocket: number | undefined;
let turn = 0;
let scores = [0, 0];
let colourAfterRed = false;
let finished = false;
let firstContact: number | undefined;
let shotTargets: number[] = [];
let previouslyPocketed: boolean[] = [];
let cpuWait = 0;
/** The online autopilot has started its think for the current visit to the table. */
let autopilotWaiting = false;
// The computer turns its cue onto the chosen line before it strikes; a restore simply plans again.
let cpuSweep: { from: number; swing: number; time: number; duration: number; shot: PlannedShot } | undefined;
type PlannedShot = { angle: number; power: number; pocket?: number };
/** The computer thinking its shot over, a few milliseconds a frame: in one go, a crowded table stopped the game for seconds on a phone. */
let cpuPlan: ReturnType<typeof thinkInSlices<PlannedShot | undefined>> | undefined;
/** How long, in milliseconds of work, a shot may be thought over before the best one found so far is played. */
const longestThought = 1200;
/** What thinking may take of one frame: half of it, so a slow phone still draws in between and still gets an answer in good time. */
const thinkingTime = (dt: number) => Math.min(24, Math.max(8, dt * 500));
// One id per match: a career series of racks and a challenge's attempts are one match each.
const mintMatchId = () => mode.kind === 'computer' ? mode.matchId
  : crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
let matchId = mintMatchId();
let matchStats = createMatchStats(snooker ? 'snooker' : nineBall ? 'nineball' : 'pool');
let finishedMatchId: string | undefined;
// Object balls that reached the bottom of a pocket this shot: each one steps the pot chime up.
let shotPotCount = 0;
// Pocket Rush: the score, lives, rack, run and pocket multipliers, and the object balls this shot dropped, in order, with their pockets.
let rush: RushState | undefined = mode.kind === 'rush' ? createRush() : undefined;
let rushPots: { ball: number; pocket: number }[] = [];
// Showdown: both sides' health, energy and heat, and the marked balls. What the shot in play has set off already.
let duel: ShowdownState | undefined = mode.kind === 'showdown' ? createShowdown(mode.boss) : undefined;
/** Sparks and spells; read only where magicMode() says the match has any. */
let magic: MagicState = createMagic();
let duelShown: [number, number] = duel ? [...duel.health] : [0, 0];
let duelStruckBomb = false, duelBlasted = false;
/** The city whose champion this duel is against; its championship table is the ring. */
const duelCity = () => cities[mode.kind === 'showdown' ? mode.boss : 0];
const bossName = () => world.finals[duelCity().id].champion;
let balls = rack(false, Math.random);
const pocketDrops = new Map<number, ReturnType<typeof startPocketDrop>>();
const highlightLabels: Record<ShotHighlight, string> = {
  bank: 'Bank shot',
  kick: 'Kick shot',
  combo: 'Combination pot',
  long: 'Long pot',
  double: 'Two balls potted',
  triple: 'Three or more balls potted',
  break: 'Three or more balls on the break',
};
let shotHighlights: ShotHighlights | undefined;
let shotRecording: ShotRecording | undefined;
let shotReplay: ReturnType<ShotRecording['replay']>;
let highlightTimer: number | undefined;
let onlineHighlight: SavedGame['highlight'];
let seenOnlineHighlight: number | undefined;
// The shot that just settled, kept for "So close!" after recognizeShot lets it go.
let settledShot: ShotHighlights | undefined;

function clearShotHighlight() {
  window.clearTimeout(highlightTimer);
  shotHighlightBanner.hidden = true;
  skipShotReplay.hidden = true;
  shotReplay = undefined;
}

function stopShotReplay() {
  if (!shotReplay) return;
  clearShotHighlight();
  showReadyStatus();
}
skipShotReplay.onclick = stopShotReplay;
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !shotReplay || document.querySelector('dialog[open]')) return;
  event.preventDefault();
  stopShotReplay();
});

function showShotHighlight(kind: ShotHighlight, player: number, replay?: typeof shotReplay) {
  clearShotHighlight();
  shotReplay = replay;
  shotHighlightBanner.hidden = false;
  shotHighlightTitle.textContent = t('Incredible shot!');
  shotHighlightDetail.textContent = t(replay ? '{player} · {shot} · Replay' : '{player} · {shot}', {
    player: playerName(player), shot: t(highlightLabels[kind]),
  });
  skipShotReplay.hidden = !replay;
  if (!replay) highlightTimer = window.setTimeout(clearShotHighlight, 3200);
}

function recognizeShot(potted: readonly number[], legal: boolean) {
  const kind = shotHighlights?.classify(potted, legal, shotWasBreak && !snooker);
  settledShot = shotHighlights;
  const replay = kind && !onlineMode && shotReplaysEnabled && !replayMotion.matches && !document.querySelector('dialog[open]')
    ? shotRecording?.replay() : undefined;
  shotHighlights = shotRecording = undefined;
  if (!kind) return;
  if (onlineMode) onlineHighlight = [Math.floor(performance.timeOrigin + performance.now()), kind, turn];
  showShotHighlight(kind, turn, replay);
  return kind;
}

function shotSound(kind: Parameters<typeof sound.queue>[0], strength: number, ball?: typeof balls[number]) {
  if (kind === 'pocket' && ball) {
    const index = balls.indexOf(ball);
    const drop = startPocketDrop(ball, strength);
    pocketDrops.set(index, drop);
    if (index > 0) shotRecording?.markPot();
    // Pocket Rush scores each ball by the pocket it fell in, in the order they fell.
    if (index > 0 && rush) rushPots.push({ ball: index, pocket: pockets.indexOf(drop.pocket) });
  } else sound.queue(kind, strength);
}

function pocketPoses() {
  return new Map(Array.from(pocketDrops, ([index, drop]) => [index, pocketDropPose(drop)] as const));
}

function updatePocketDrops(dt: number) {
  for (const [index, drop] of pocketDrops) {
    const previous = drop.elapsed;
    drop.elapsed += dt;
    if (previous < pocketDropImpact && drop.elapsed >= pocketDropImpact) {
      sound.queue('pocket', drop.strength);
      // The cue ball drops in silence otherwise: no chime, no number and no buzz for a scratch.
      if (index > 0) {
        sound.potChime((currentVisit(matchStats, turn)?.balls ?? 0) + shotPotCount++);
        if (humanSeat(turn)) haptic('pot');
        // Pocket Rush shows what each ball earned once the shot settles: a scratch can still void it.
        if (!rush && !duel) {
          showPocketPopup(index, drop.pocket);
          rollBehindPlayer(index);
        }
      }
    }
    if (drop.elapsed >= pocketDropDuration) pocketDrops.delete(index);
  }
}
const snookerColours = ['#ef3348', '#e5bb25', '#26754d', '#754735', '#275d9e', '#e885a3', '#18191c'];
/**
 * "+1" (pool) or the ball's value (snooker) rising out of the pocket. Legality is only known once the
 * balls stop, so every object ball shows; the score settles it. Nothing under reduced motion.
 */
function showPocketPopup(index: number, pocket: { x: number; z: number }, text?: string) {
  if (replayMotion.matches || document.hidden) return;
  const point = tableScreenPoint(pocket.x, pocket.z, radius);
  if (!point) return;
  const popup = document.createElement('span');
  popup.className = 'pocket-pop';
  popup.setAttribute('aria-hidden', 'true');
  popup.textContent = text ?? '+' + (snooker ? index <= 15 ? 1 : index - 14 : 1);
  if (snooker && text === undefined) {
    // The number keeps its readable ink on the chip; the ball's colour is the swatch beside it.
    const swatch = document.createElement('i');
    swatch.style.setProperty('--ball', snookerColours[index <= 15 ? 0 : index - 15]);
    popup.prepend(swatch);
  }
  popup.style.left = point.x + 'px';
  popup.style.top = point.y + 'px';
  document.body.append(popup);
  const remove = () => popup.remove();
  popup.addEventListener('animationend', remove, { once: true });
  window.setTimeout(remove, 900);
}
/**
 * The potted ball drops into the top of its owner's plate and rolls along it, left or right, until it is
 * gone behind the player's portrait. Decoration only: the plates already state ownership. Not in snooker,
 * Pocket Rush, Neon Arcade (which adds no animation of its own), reduced motion, Low effects, a hidden
 * page or on the TV.
 */
function rollBehindPlayer(index: number) {
  if (snooker || rush || document.documentElement.dataset.experience === 'neon') return;
  if (!shouldAnimate({ reduced: replayMotion.matches, fx: document.documentElement.dataset.fx, hidden: document.hidden, tv: tvEnabled })) return;
  const plate = score.querySelector<HTMLElement>('.player-score[data-seat="' + trayOwner(index, { nineBall, groups, groupOf, turn }) + '"]');
  const box = plate?.getBoundingClientRect();
  const portrait = plate?.querySelector('.player-ring')?.getBoundingClientRect();
  if (!plate || !box?.width || !portrait?.width || typeof document.body.animate !== 'function') return;
  // The lane lies over the plate, outside it because the plates are redrawn mid-roll. It clips the ball to
  // the plate, and a hole cut where the portrait is puts the ball behind the player.
  const lane = document.createElement('span');
  lane.className = 'pot-lane';
  lane.setAttribute('aria-hidden', 'true');
  const to = { x: portrait.left + portrait.width / 2 - box.left, y: portrait.top + portrait.height / 2 - box.top };
  const size = Math.min(22, portrait.width * .7);
  lane.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;border-radius:${getComputedStyle(plate).borderRadius};`
    + `--portrait-x:${to.x}px;--portrait-y:${to.y}px;--portrait-r:${portrait.width / 2}px;--pot-size:${size}px`;
  const ball = ballBadge(index);
  ball.className = 'pot-roll svg-ball-badge';
  lane.append(ball);
  // Balls potted together follow one another instead of rolling on top of each other.
  const delay = document.querySelectorAll('.pot-lane').length * 180;
  document.body.append(lane);
  const done = () => lane.remove();
  ball.animate(rollKeyframes(box.width, to, size) as Keyframe[],
    { duration: 800, delay, easing: 'cubic-bezier(.3, .2, .5, 1)', fill: 'both' }).finished.then(done, done);
}
function canControl() {
  if (shotReplay) return false;
  return onlineMode ? online.active && turn === online.seat && online.remainingMs() > 0 : !versusComputer || turn === 0;
}
function playerName(seat: number) {
  if (seat === 1 && mode.kind === 'computer') {
    const champion = careerStage(mode.city, mode.stage, mode.game).champion;
    if (champion) return champion;
  }
  if (seat === 1 && duel) return bossName();
  return onlineMode ? seat === online.seat ? online.name : online.peerName : seat === 0 ? offlinePlayerOneName || online.name : versusComputer ? t('Computer') : offlinePlayerTwoName;
}
const colourNames = ['yellow', 'green', 'brown', 'blue', 'pink', 'black'];
/** The portrait shown for a seat: the player's pick, the robot, or a stand-in for an online peer. */
function seatAvatar(seat: number) {
  const local = playerAvatar(0);
  if (onlineMode) {
    // The opponent's own portrait when they shared one; otherwise a face of their own that follows their name.
    const peer = online.peerAvatar && online.peerAvatar !== local ? online.peerAvatar : rivalAvatar(online.peerName || 'Player', local);
    return seat === (online.seat === 0 ? 0 : 1) ? local : peer;
  }
  return seat === 1 && versusComputer ? robotAvatar : playerAvatar(seat);
}

// Both seats keep the art they sit down in until the match is over (src/people).
peopleAtTable(true);
const bossFaces = new Map<string, string>();
/** The champion in the second seat, by city: one face, in a duel and in the final of their career city. */
function seatBoss() {
  if (mode.kind === 'showdown') return mode.boss;
  const city = mode.kind === 'computer' && careerStage(mode.city, mode.stage, mode.game).champion ? mode.city.id : undefined;
  return cities.findIndex(({ id }) => id === city);
}
/** The portrait drawn for a seat; a champion brings a face of their own. `place` keeps the ids of two drawings apart. */
function seatMarkup(seat: number, place: 'plate' | 'details' | 'intro' | 'result') {
  const use = place === 'plate' || place === 'details' ? 'face' : 'avatar';
  const boss = seat ? seatBoss() : -1, key = place + boss;
  if (boss < 0) return avatarMarkup(seatAvatar(seat), use);
  if (!bossFaces.has(key)) bossFaces.set(key, '<span class="avatar-illustration boss-face">' + rivalFrame(experience, boss, place, use) + '</span>');
  return bossFaces.get(key)!;
}

function legalTargets() {
  const active = balls.flatMap((ball, index) => index && !ball.pocketed ? [index] : []);
  // Pocket Rush and Showdown have no groups and no order: every ball on the table is fair game.
  if (rush || duel) return active;
  if (nineBall) return nineBallTargets(balls.map(ball => ball.pocketed));
  if (!snooker) return poolTargets(balls.map(ball => ball.pocketed), groups[turn]);
  const reds = active.filter(index => index <= 15);
  const colours = active.filter(index => index > 15);
  if (colourAfterRed) return colours;
  return reds.length ? reds : colours.slice(0, 1);
}
// Only eight-ball asks for a called pocket, and only for the black.
function needsCalledPocket() {
  return !snooker && !nineBall && !rush && !duel && legalTargets().includes(8);
}

const playerDetails = document.querySelector<HTMLDialogElement>('#playerDetails')!;
const ballOnDialog = document.querySelector<HTMLDialogElement>('#ballOnDialog')!;
let detailsSeat = 0;
document.getElementById('closePlayerDetails')!.onclick = () => playerDetails.close();
document.getElementById('closeBallOnDialog')!.onclick = () => ballOnDialog.close();
document.getElementById('openProfileFromDetails')?.addEventListener('click', () => {
  playerDetails.close();
  online.open();
});
const playerDetailsPicker = renderAvatarChoices(document.getElementById('playerDetailsAvatars')!, () => detailsSeat);
renderAvatarChoices(document.getElementById('onlineAvatarChoices')!, () => 0);
const gameMenuAvatar = document.getElementById('gameMenuAvatar');
const onlineHeaderAvatar = document.getElementById('onlineHeaderAvatar');
function syncModalAvatars() {
  const primary = avatarMarkup(playerAvatar(0), 'face');
  if (gameMenuAvatar) gameMenuAvatar.innerHTML = primary;
  if (onlineHeaderAvatar) onlineHeaderAvatar.innerHTML = primary;
  if (playerDetails.open) document.getElementById('playerDetailsAvatar')!.innerHTML = seatMarkup(detailsSeat, 'details');
}
if (gameMenuAvatar) {
  gameMenuAvatar.onclick = () => {
    setMobileMenu(false);
    detailsSeat = 0;
    renderPlayerDetails();
    playerDetails.showModal();
  };
}
onAvatarChange(() => {
  syncModalAvatars();
  showScore();
  online.shareAvatar();
});
syncModalAvatars();
function renderPlayerDetails() {
  document.getElementById('playerDetailsTitle')!.textContent = playerName(detailsSeat);
  document.getElementById('playerDetailsAvatar')!.innerHTML = seatMarkup(detailsSeat, 'details');
  const canPickAvatar = !onlineMode && !(detailsSeat === 1 && versusComputer);
  document.getElementById('playerDetailsAvatarPicker')!.hidden = !canPickAvatar;
  if (canPickAvatar) playerDetailsPicker.syncPressed();
  offlinePlayerNameRow.hidden = onlineMode;
  offlinePlayerNameInput.value = playerName(detailsSeat);
  const current = finished ? winner === detailsSeat ? t('Winner') : t('Game finished') : turn === detailsSeat ? t('At the table now') : t('Waiting for their turn');
  const group = groups[detailsSeat];
  let summaryText = current + ' · ' + (duel ? t('{health} health', { health: duel.health[detailsSeat] }) + ' · ' + t('Energy {percent}%', { percent: duel.energy[detailsSeat] }) + ' · ' + (detailsSeat === 1 && !finished && lastStand(duel) ? t('Last stand') + ' · ' : '') + t('Every ball counts for both players.')
    : snooker ? t('Score: {score}. Balls below are shared table totals.', { score: scores[detailsSeat] })
    : nineBall ? t('Nine-ball · Balls potted: {count}', { count: scores[detailsSeat] })
    : group ? t('{group} group', { group: t(group) }) : t('Open table · Groups unassigned. Showing all object balls.'));
  if (online.playerId && detailsSeat === (online.seat ?? 0)) {
    summaryText += ' · ID: ' + online.playerId;
  }
  const ladderRank = onlineMode ? detailsSeat === online.seat ? online.rank : online.peerRank : undefined;
  if (ladderRank) summaryText += ' · ' + t('{tier} · {rating}', { tier: t(ladderRank.tier), rating: ladderRank.rating }) + ' · #' + ladderRank.rank;
  document.getElementById('playerDetailsSummary')!.textContent = summaryText;
  const container = document.getElementById('playerDetailsBalls')!;
  container.replaceChildren();
  const indices = balls.flatMap((_, i) => i > 0 && (nineBall || duel ? i <= 9 : snooker || !group || groupOf(i) === group) ? [i] : []);
  for (const potted of [true, false]) {
    const numbers = indices.filter(i => balls[i].pocketed === potted);
    const section = document.createElement('section');
    section.className = 'player-ball-section';
    const heading = document.createElement('h3');
    heading.textContent = (potted ? t('Balls in') : t('Remaining')) + ' · ' + numbers.length;
    const tray = document.createElement('div');
    tray.className = 'player-detail-tray';
    for (const i of numbers) {
      const badge = ballBadge(i, snooker);
      const label = snooker ? t(i <= 15 ? 'Red' : colourNames[i - 16]) : duel ? ballWorth(duel, i) : t('Ball {number}', { number: i });
      badge.title = label;
      badge.setAttribute('aria-label', label);
      tray.append(badge);
    }
    if (!numbers.length) { const empty = document.createElement('small'); empty.textContent = potted ? t('No balls pocketed yet') : t('All cleared'); tray.append(empty); }
    section.append(heading, tray); container.append(section);
  }
  if (!snooker && group) {
    const eight = document.createElement('p');
    eight.textContent = balls[8].pocketed ? t('Black 8 · Pocketed') : t('Black 8') + ' · ' + t(indices.every(i => balls[i].pocketed) ? 'Clear to play — call a pocket' : 'Clear your group first');
    container.append(eight);
  }
}
// Snooker and nine-ball: always show which ball is on, so the next one is never a guess.
const ballOn = document.querySelector<HTMLElement>('#ballOn')!;
const mobileBallOn = document.createElement('button');
mobileBallOn.type = 'button';
mobileBallOn.id = 'mobileBallOn';
mobileBallOn.className = 'mobile-ball-on';
mobileBallOn.setAttribute('aria-haspopup', 'dialog');
mobileBallOn.setAttribute('aria-controls', 'ballOnDialog');
// Eight-ball has no ball-on dialog: its chip opens the details of the player at the table, which list their balls.
mobileBallOn.onclick = () => {
  if (!(snooker || nineBall || duel)) { detailsSeat = turn; renderPlayerDetails(); playerDetails.showModal(); return; }
  renderBallOnDialog(); ballOnDialog.showModal();
};

function describeBallOnState() {
  const targets = legalTargets();
  if (duel) {
    const marked = specialsLeft(duel, ball => !balls[ball].pocketed);
    return {
      eyebrow: t('Showdown'),
      currentLabel: t('Any ball'),
      currentDetail: t('Every ball counts for both players.'),
      currentIcons: targets.map(index => ballBadge(index)),
      nextLabel: t('Special balls'),
      nextDetail: marked.map(({ ball, kind }) => t('Ball {number}', { number: ball }) + ': ' + specialText(kind)).join(' ') || t('No marked balls left in this rack.'),
      nextIcons: marked.map(({ ball }) => ballBadge(ball)),
      rule: t('Pot any ball, in any order, to hurt your rival. You stay at the table while you pot.'),
    };
  }
  if (nineBall) {
    const current = targets[0];
    const following = current ? balls.findIndex((ball, index) => index > current && index <= 9 && !ball.pocketed) : -1;
    return {
      eyebrow: t('9-Ball'),
      currentLabel: current ? t('Ball {number}', { number: current }) : '',
      currentDetail: current === 9 ? t('Pot the 9-ball to win the rack') : t('Lowest-numbered ball on the table'),
      currentIcons: targets.map(index => ballBadge(index)),
      nextLabel: following > 0 ? t('Ball {number}', { number: following }) : t('Rack complete'),
      nextDetail: following > 0 ? t('Play next after potting ball {number}', { number: current }) : t('No balls after the 9-ball'),
      nextIcons: following > 0 ? [ballBadge(following)] : [],
      rule: t('Always strike the lowest-numbered ball first. Potting the 9-ball legally wins the game.'),
    };
  }
  const reds = targets.some(index => index <= 15);
  const sequence = !reds && !colourAfterRed;
  const redsLeft = balls.some((ball, index) => index >= 1 && index <= 15 && !ball.pocketed);
  const currentLabel = reds ? t('Red') : colourAfterRed ? t('Any colour') : targets.length ? t(colourNames[targets[0] - 16]) : '';
  const value = reds ? 1 : colourAfterRed ? 0 : targets.length ? targets[0] - 14 : 0;
  const currentDetail = colourAfterRed ? t('2–7 points') : t(value === 1 ? '{points} point' : '{points} points', { points: value });
  const currentIcons = (reds ? [1] : colourAfterRed ? targets : targets.slice(0, 1)).map(index => ballBadge(index, true));
  let nextLabel = '';
  let nextDetail = '';
  let nextIcons: HTMLElement[] = [];
  if (sequence && targets.length) {
    const following = balls.findIndex((ball, index) => index > targets[0] && !ball.pocketed);
    if (following > 0) {
      nextLabel = t(colourNames[following - 16]);
      nextDetail = t('{points} points', { points: following - 14 });
      nextIcons = [ballBadge(following, true)];
    } else {
      nextLabel = t('Frame ball');
      nextDetail = t('Final ball on the table');
    }
  } else if (reds) {
    nextLabel = t('Any colour');
    nextDetail = t('2–7 points');
    nextIcons = balls.flatMap((ball, index) => index > 15 && !ball.pocketed ? [ballBadge(index, true)] : []);
  } else if (colourAfterRed) {
    if (redsLeft) {
      nextLabel = t('Red');
      nextDetail = t('1 point');
      nextIcons = [ballBadge(1, true)];
    } else {
      nextLabel = t('Yellow');
      nextDetail = t('{points} points', { points: 2 });
      nextIcons = [ballBadge(16, true)];
    }
  }
  return {
    eyebrow: t('Snooker'),
    currentLabel,
    currentDetail,
    currentIcons,
    nextLabel,
    nextDetail,
    nextIcons,
    rule: t('Alternate between reds and colours until all reds are potted, then clear the colours from yellow to black.'),
  };
}

function renderBallOnDialog() {
  if (!(snooker || nineBall || duel)) return;
  const state = describeBallOnState();
  document.getElementById('ballOnDialogEyebrow')!.textContent = state.eyebrow;
  document.getElementById('ballOnDialogTitle')!.textContent = t('Ball on');
  const content = document.getElementById('ballOnDialogContent')!;
  const makeRow = (heading: string, label: string, detail: string, icons: HTMLElement[]) => {
    const card = document.createElement('section');
    card.className = 'ball-on-detail-card';
    const eyebrow = document.createElement('span');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = heading;
    const title = document.createElement('strong');
    title.textContent = label;
    const sub = document.createElement('small');
    sub.textContent = detail;
    const row = document.createElement('div');
    row.className = 'ball-on-detail-icons';
    for (const icon of icons) {
      icon.classList.add('ball-on-detail-badge');
      row.append(icon);
    }
    card.append(eyebrow, title, sub);
    if (icons.length) card.append(row);
    return card;
  };
  const note = document.createElement('p');
  note.className = 'settings-note';
  note.textContent = state.rule;
  content.replaceChildren(
    makeRow(t('Ball on'), state.currentLabel, state.currentDetail, state.currentIcons),
    makeRow(t('Next'), state.nextLabel, state.nextDetail, state.nextIcons),
    note,
  );
}

// The balls the player at the table may hit first, refreshed with every state change for the 2D aim guide's
// wrong-ball cross (never worked out per frame).
let aimLegal: number[] = [];
/** The phone chip in eight-ball: both group icons on an open table, the player's group then the 8, or the 8 once it is theirs. */
function showEightBallOn() {
  const group = groups[turn];
  const targets = legalTargets();
  if (!group) {
    mobileBallOn.replaceChildren(ballBadge(1), ballBadge(9));
    mobileBallOn.setAttribute('aria-label', t('Ball on') + ': ' + t('Open table') + ', ' + t('any ball except the 8'));
  } else if (targets.length === 1 && targets[0] === 8) {
    mobileBallOn.replaceChildren(ballBadge(8));
    mobileBallOn.setAttribute('aria-label', t('Ball on') + ': ' + t('Ball {number}', { number: 8 }));
  } else {
    const pill = document.createElement('span');
    pill.className = 'mobile-ball-pill';
    pill.textContent = String(targets.length);
    const arrow = document.createElement('span');
    arrow.className = 'mobile-ball-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.innerHTML = icon('next');
    mobileBallOn.replaceChildren(ballBadge(group === 'Solids' ? 1 : 9), pill, arrow, ballBadge(8));
    mobileBallOn.setAttribute('aria-label', t('Ball on') + ': ' + t('{group} · {count} left', { group: t(group), count: targets.length })
      + ', ' + t('then') + ' ' + t('Ball {number}', { number: 8 }));
  }
}
/** Showdown's chip: any ball may be hit, and the marked balls still up are shown with what they do. */
function showDuelBallOn(state: ShowdownState) {
  const marked = specialsLeft(state, ball => !balls[ball].pocketed);
  const label = t('Any ball');
  const spoken = [t('Ball on') + ': ' + label, ...marked.map(({ ball, kind }) => t('Ball {number}', { number: ball }) + ': ' + t(specialNames[kind]))].join(', ');
  const title = document.createElement('span');
  title.className = 'ball-on-title';
  title.textContent = t('Ball on');
  const name = document.createElement('strong');
  name.textContent = label;
  const pairs = (place: string) => marked.map(({ ball, kind }) => {
    const pair = document.createElement('span');
    pair.className = 'duel-marked';
    pair.append(ballBadge(ball), specialMark(kind, place));
    return pair;
  });
  ballOn.replaceChildren(title, name, ...pairs('chip'));
  ballOn.setAttribute('aria-label', spoken);
  const any = document.createElement('span');
  any.className = 'mobile-ball-pill duel-any';
  any.textContent = label;
  mobileBallOn.replaceChildren(any, ...pairs('strip'));
  mobileBallOn.setAttribute('aria-label', spoken);
  if (ballOnDialog.open) renderBallOnDialog();
}
function showBallOn() {
  aimLegal = legalTargets();
  tableHelp.hidden = !(snooker || nineBall || duel) || finished;
  // The setting only restyles the chip: off keeps the balls and drops the wording around them.
  tableHelp.classList.toggle('ball-on-compact', !ballOnEnabled);
  // Eight-ball's next ball rides on the phone strip; wide screens show it on the plates and their trays.
  const eightBall = !snooker && !nineBall && !rush && !duel;
  mobileBallOn.setAttribute('aria-controls', eightBall ? 'playerDetails' : 'ballOnDialog');
  mobileBallOn.hidden = tableHelp.hidden && !(eightBall && !finished);
  if (eightBall && !finished) {
    if (ballOnDialog.open) ballOnDialog.close();
    showEightBallOn();
    return;
  }
  if (tableHelp.hidden) {
    if (ballOnDialog.open) ballOnDialog.close();
    return;
  }
  if (duel) { showDuelBallOn(duel); return; }
  const targets = legalTargets();
  if (nineBall) {
    const title = document.createElement('span');
    title.className = 'ball-on-title';
    title.textContent = t('Ball on');
    const label = targets.length ? t('Ball {number}', { number: targets[0] }) : '';
    const name = document.createElement('strong');
    name.textContent = label;
    const icons = targets.map(index => {
      const badge = ballBadge(index);
      badge.classList.add('ball-on-icon');
      return badge;
    });
    ballOn.replaceChildren(title, ...icons, name);
    const following = balls.findIndex((ball, index) => index > (targets[0] ?? 9) && index <= 9 && !ball.pocketed);
    if (following > 0) {
      const next = document.createElement('span');
      next.className = 'ball-on-next';
      next.append(t('then') + ' ', ballBadge(following));
      ballOn.append(next);
    }
    ballOn.setAttribute('aria-label', t('Ball on') + ': ' + label);
    mobileBallOn.replaceChildren(...targets.map(index => ballBadge(index)));
    if (following > 0) {
      const arrow = document.createElement('span');
      arrow.className = 'mobile-ball-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.innerHTML = icon('next');
      mobileBallOn.append(arrow, ballBadge(following));
    }
    mobileBallOn.setAttribute('aria-label', t('Ball on') + ': ' + label + (following > 0 ? ', ' + t('then') + ' ' + t('Ball {number}', { number: following }) : ''));
    if (ballOnDialog.open) renderBallOnDialog();
    return;
  }
  const reds = targets.some(index => index <= 15);
  const sequence = !reds && !colourAfterRed;
  const label = reds ? t('Red') : colourAfterRed ? t('Any colour') : targets.length ? t(colourNames[targets[0] - 16]) : '';
  const icons = (reds ? [1] : colourAfterRed ? targets : targets.slice(0, 1)).map(index => {
    const badge = ballBadge(index, true);
    badge.classList.add('ball-on-icon');
    return badge;
  });
  const title = document.createElement('span');
  title.className = 'ball-on-title';
  title.textContent = t('Ball on');
  const name = document.createElement('strong');
  name.textContent = label;
  const points = document.createElement('small');
  const value = reds ? 1 : colourAfterRed ? 0 : targets.length ? targets[0] - 14 : 0;
  points.textContent = colourAfterRed ? t('2–7 points') : t(value === 1 ? '{points} point' : '{points} points', { points: value });
  ballOn.replaceChildren(title, ...icons, name, points);
  // During the final colour sequence, preview the colour that follows.
  let mobileFollowing = -1;
  if (sequence && targets.length) {
    const following = balls.findIndex((ball, index) => index > targets[0] && !ball.pocketed);
    mobileFollowing = following;
    if (following > 0) {
      const next = document.createElement('span');
      next.className = 'ball-on-next';
      next.append(t('then') + ' ', ballBadge(following, true), ' ' + t(colourNames[following - 16]));
      ballOn.append(next);
    }
  } else if (reds) {
    const next = document.createElement('span');
    next.className = 'ball-on-next';
    next.textContent = t('then any colour');
    ballOn.append(next);
  } else if (colourAfterRed) {
    const next = document.createElement('span');
    next.className = 'ball-on-next';
    next.textContent = t(balls.some((ball, index) => index >= 1 && index <= 15 && !ball.pocketed) ? 'then a red' : 'then yellow');
    ballOn.append(next);
  }
  ballOn.setAttribute('aria-label', t('Ball on') + ': ' + label);
  const mobileCurrent = document.createElement('span');
  mobileCurrent.className = 'mobile-ball-current';
  if (colourAfterRed) {
    const pill = document.createElement('span');
    pill.className = 'mobile-ball-pill';
    pill.textContent = '2–7';
    mobileCurrent.append(pill);
  } else if (targets.length) {
    mobileCurrent.append(ballBadge(reds ? 1 : targets[0], true));
  }
  mobileBallOn.replaceChildren(mobileCurrent);
  const arrow = document.createElement('span');
  arrow.className = 'mobile-ball-arrow';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.innerHTML = icon('next');
  if (reds) {
    const nextPill = document.createElement('span');
    nextPill.className = 'mobile-ball-pill';
    nextPill.textContent = '2–7';
    mobileBallOn.append(arrow, nextPill);
  } else if (colourAfterRed) {
    const redsLeft = balls.some((ball, index) => index >= 1 && index <= 15 && !ball.pocketed);
    mobileBallOn.append(arrow, ballBadge(redsLeft ? 1 : 16, true));
  } else if (mobileFollowing > 0) {
    mobileBallOn.append(arrow, ballBadge(mobileFollowing, true));
  }
  mobileBallOn.setAttribute('aria-label', t('Ball on') + ': ' + label);
  if (ballOnDialog.open) renderBallOnDialog();
}
/**
 * The visit in progress, on a tab under the plate of the player at the table: "Run 3" in pool from
 * the second ball, "Break 34" in snooker from the first point, and the snookers a trailing player needs.
 */
function runChip(seat: number) {
  const visit = currentVisit(matchStats, seat);
  const parts: [string, string][] = [];
  if (snooker) {
    if (visit && visit.points >= 1) parts.push(['', t('Break {points}', { points: visit.points })]);
    const remaining = snookerRemainingPoints(balls.map(ball => ball.pocketed), colourAfterRed);
    const needed = snookersNeeded(scores[1 - seat] - scores[seat], remaining);
    if (needed) parts.push(['player-run-need', t('Snookers needed: {count}', { count: needed })]);
  } else if (rush) {
    // Pocket Rush's run carries over misses never, and over re-racks always.
    if (rush.run >= 2) parts.push(['', t('Run {count}', { count: rush.run })]);
  } else if (duel) {
    // The heat of a Showdown visit: what the next pot is multiplied by.
    if (duel.heat >= 1) parts.push(['', t('Next pot ×{multiplier}', { multiplier: formatScore(heatMultiplier(duel.heat + 1)) })]);
  } else if (visit && visit.balls >= 2) parts.push(['', t('Run {count}', { count: visit.balls })]);
  if (!parts.length) return;
  const chip = document.createElement('span');
  chip.className = 'player-run';
  for (const [kind, text] of parts) {
    const part = document.createElement('span');
    if (kind) part.className = kind;
    part.textContent = text;
    // Narrow plates show only the multiplier; the plate's own label keeps the whole phrase.
    if (duel) part.dataset.short = '×' + formatScore(heatMultiplier(duel.heat + 1));
    chip.append(part);
  }
  return chip;
}
const formatScore = (value: number) => value.toLocaleString(document.documentElement.lang || 'en');
/** Pocket Rush's second plate: the rack being played and the lives left, in words and as marks. */
function rushPlate(state: RushState) {
  const plate = document.createElement('div');
  plate.className = 'player-score rush-plate';
  const marker = document.createElement('span');
  marker.className = 'group-marker open svg-group-marker';
  marker.setAttribute('aria-hidden', 'true');
  marker.append(...ballBadge(8).childNodes);
  const name = document.createElement('strong');
  name.className = 'player-name';
  const label = document.createElement('span');
  label.className = 'player-name-text';
  label.textContent = t('Rack {number}', { number: state.rack });
  name.append(label);
  const detail = document.createElement('span');
  detail.className = 'player-group';
  detail.textContent = t('Lives: {count}', { count: state.lives });
  const marks = document.createElement('span');
  marks.className = 'potted-balls rush-lives';
  marks.setAttribute('aria-hidden', 'true');
  for (let life = 0; life < rushLives; life++) {
    const mark = document.createElement('i');
    mark.className = 'rush-life';
    if (life < state.lives) mark.dataset.left = '';
    marks.append(mark);
  }
  plate.append(marker, name, detail, marks);
  return plate;
}
function showScore() {
  showBallOn();
  showPowers();
  if (playerDetails.open) renderPlayerDetails();
  const seats: HTMLElement[] = [0, 1].map(seat => {
    const item = document.createElement('button');
    item.type = 'button';
    item.setAttribute('aria-haspopup', 'dialog');
    item.setAttribute('aria-controls', 'playerDetails');
    item.onclick = () => { detailsSeat = seat; renderPlayerDetails(); playerDetails.showModal(); };
    item.className = 'player-score' + (turn === seat && !finished ? ' active' : '');
    item.dataset.seat = String(seat);
    if (turn === seat) item.setAttribute('aria-current', 'true');
    const marker = document.createElement('span');
    marker.className = 'group-marker ' + (snooker || !groups[seat] ? 'open' : groups[seat]!.toLowerCase());
    marker.setAttribute('aria-hidden', 'true');
    marker.classList.add('svg-group-marker');
    const icon = ballBadge(snooker ? 1 : nineBall || duel || groups[seat] === 'Stripes' ? 9 : groups[seat] === 'Solids' ? 1 : 0, snooker);
    marker.append(...icon.childNodes);
    const left = balls.filter((ball, index) => !ball.pocketed && groupOf(index) === groups[seat]).length;
    const name = document.createElement('strong');
    name.className = 'player-name';
    const avatar = document.createElement('span');
    avatar.className = 'player-avatar';
    avatar.innerHTML = seatMarkup(seat, 'plate');
    const nameLabel = document.createElement('span');
    nameLabel.className = 'player-name-text';
    nameLabel.textContent = playerName(seat);
    // The turn ring is decoration: the "Playing" tag and the shot clock carry the same facts as text.
    const ring = document.createElement('span');
    ring.className = 'player-ring';
    ring.setAttribute('aria-hidden', 'true');
    ring.append(avatar);
    const standing = Boolean(duel) && seat === 1 && !finished && lastStand(duel!);
    if (standing) ring.append(lastStandMark());
    name.append(ring, nameLabel);
    const detail = document.createElement('span');
    detail.className = 'player-group';
    const group = groups[seat];
    // The short form the phone strip shows on the plate: snooker score, nine-ball pots, or the eight-ball group's balls left (none on an open table, where the chip between the plates shows both groups).
    if (snooker || nineBall) detail.dataset.score = String(scores[seat]);
    else if (!rush) detail.dataset.score = group ? String(left) : '';
    detail.textContent = snooker ? t('Score · {score}', { score: scores[seat] })
      : nineBall ? t('{count} potted', { count: scores[seat] })
      : group ? t('{group} · {count} left', { group: t(group), count: left }) : t('Open table');
    const tray = document.createElement('span');
    tray.className = 'potted-balls';
    if (nineBall || !snooker && groups[seat]) {
      const numbers = balls.flatMap((ball, index) => (nineBall ? index >= 1 && index <= 9 : groupOf(index) === groups[seat]) ? [{number: index, potted: ball.pocketed}] : []);
      numbers.sort((a, b) => Number(a.potted) - Number(b.potted) || a.number - b.number);
      for (const ball of numbers) {
        const badge = ballBadge(ball.number);
        badge.dataset.ball = String(ball.number);
        badge.classList.add(ball.potted ? 'achieved' : 'pending');
        badge.title = t(ball.potted ? 'Ball {number} · pocketed' : 'Ball {number} · on table', { number: ball.number });
        badge.setAttribute('aria-label', badge.title);
        tray.append(badge);
      }
    } else {
      tray.classList.add('empty');
      tray.textContent = snooker ? 'Snooker' : t('Groups unassigned');
    }
    if (rush) {
      // Pocket Rush: the score on the player's plate, the best to beat on its tray.
      detail.dataset.score = formatScore(rush.score);
      detail.textContent = t('Score · {score}', { score: formatScore(rush.score) });
      tray.className = 'potted-balls empty';
      tray.textContent = t('Best: {score}', { score: formatScore(Math.max(rush.score, profileSnapshot().records.bestRush)) });
    }
    if (duel) {
      // Showdown: the balls are shared, so the plate shows the health they take and the energy they give.
      detail.dataset.score = formatScore(duel.health[seat]);
      detail.textContent = t('{health} health', { health: formatScore(duel.health[seat]) });
      tray.className = 'potted-balls empty';
      tray.textContent = t('Energy {percent}%', { percent: duel.energy[seat] });
      item.classList.add('duel-plate');
      item.append(healthBar(duel, seat === 1 ? 1 : 0, duelShown[seat]));
    }
    item.append(marker, name, detail, tray);
    let run: HTMLElement | undefined;
    if (turn === seat && !finished) {
      const turnBadge = document.createElement('span');
      turnBadge.className = 'player-turn';
      turnBadge.textContent = t('Playing');
      turnBadge.setAttribute('aria-label', t('Current player'));
      item.append(turnBadge);
      run = runChip(seat);
      if (run) {
        item.classList.add('has-run');
        item.append(run);
      }
    }
    // The button's name replaces its content, so it speaks the plate's score, best and run as well.
    const plate = [playerName(seat), detail.textContent, rush ? tray.textContent : '', duel ? tray.textContent : '', standing ? t('Last stand') : '',
      ...[...run?.children ?? []].map(part => part.textContent)].filter(Boolean).join(' · ');
    item.setAttribute('aria-label', t('{player}, view player details', { player: plate }));
    return item;
  });
  if (duel) duelShown = [...duel.health];
  // Pocket Rush has one player: the second plate carries the rack and the lives left.
  if (rush) seats[1] = rushPlate(rush);
  if (hudLayout() !== 'wide') {
    if (challengeMode()) {
      score.replaceChildren(seats[0], mobileBallOn);
    } else {
      score.replaceChildren(seats[0], mobileBallOn, ...(duel && hudLayout() === 'phone-landscape' ? [powerBar.element] : []), seats[1]);
    }
  } else {
    score.replaceChildren(seats[0], tableHelp, seats[1]);
  }
}
offlinePlayerTwoNameInput.onchange = () => {
  offlinePlayerTwoName = offlinePlayerTwoNameInput.value.trim().slice(0, 24) || 'Player 2';
  offlinePlayerTwoNameInput.value = offlinePlayerTwoName;
  try { localStorage.setItem('billiard-player-two-name', offlinePlayerTwoName); } catch {}
  showScore();
};
offlinePlayerNameInput.onchange = () => {
  if (onlineMode) return;
  const name = offlinePlayerNameInput.value.trim().slice(0, 24) || (detailsSeat === 0 ? online.name : versusComputer ? 'Computer' : 'Player 2');
  if (detailsSeat === 0) {
    offlinePlayerOneName = name === online.name ? '' : name;
    try { localStorage.setItem('billiard-player-one-name', offlinePlayerOneName); } catch {}
  } else {
    offlinePlayerTwoName = name;
    offlinePlayerTwoNameInput.value = name;
    try { localStorage.setItem('billiard-player-two-name', name); } catch {}
  }
  offlinePlayerNameInput.value = name;
  showScore();
};

function respot(index: number) {
  // A nine pocketed on a foul goes back on the foot spot, where the one was racked.
  const spot = nineBall && index === 9 ? nineBallRack()[1] : rack(snooker)[index];
  const available = (x: number, z: number) => balls.every((ball, other) =>
    other === index || ball.pocketed || Math.hypot(ball.x - x, ball.z - z) >= 2 * radius + 0.001);
  let z = spot.z;
  if (!available(spot.x, z)) {
    for (let offset = 0.005; offset < length; offset += 0.005) {
      const candidate = [spot.z + offset, spot.z - offset].find(value =>
        Math.abs(value) < length / 2 - radius && available(spot.x, value));
      if (candidate !== undefined) {
        z = candidate;
        break;
      }
    }
  }
  Object.assign(balls[index], spot, { z });
  delete balls[index].orientation;
  ballMeshes[index].position.set(spot.x, radius, z);
}

let challengeTime = 0;
let challengeClockRunning = false;
let challengeRating = 0;
// The stars this attempt added to the player's best (the match's XP counts only those), and whether a
// Daily Table attempt was the day's official one. Both are saved with a finished match.
let starsGained = 0;
let dailyOfficial = false;
type ActiveChallenge = NonNullable<ReturnType<typeof activeChallenge>>;
const clearRating = (challenge: ActiveChallenge) => ratingFor(challenge, careerAttempts, (challenge.timeLimit ?? 0) - challengeTime);
const starLine = (rating: number) => t(rating === 3 ? 'Perfect! Three stars.' : rating === 2 ? 'Two stars. One more for a perfect clear.' : 'One star. Clear it sooner for more.');
/** The calendar day of the Daily Table being played, at local noon. */
const dailyDay = () => dayAt(dailyTable()?.table.date) ?? new Date();
function challengeResult(challenge: ActiveChallenge) {
  challengeRating = 0;
  starsGained = 0;
  if (mode.kind === 'daily') return dailyResult(challenge);
  if (winner !== 0) {
    return t(challenge.timeLimit ? 'Out of time. Try again or return to challenges.' : 'Try again or return to challenges.');
  }
  const before = challengeStars(challenge);
  challengeRating = clearRating(challenge);
  starsGained = Math.max(0, challengeRating - before);
  if (!completeChallenge(challenge, challengeRating)) return t('Challenge completed. Progress could not be saved.');
  const gained = starsGained;
  if (gained) awardCoins(gained * starReward, challenge.game);
  return starLine(challengeRating) + (gained ? ' ' + t('+{coins} coins', { coins: gained * starReward }) : '');
}
/**
 * Records a finished Daily Table attempt, once (a restored result is shown with dailyLine). The day's
 * first attempt is official; replays only raise the practice best. No coins: the reward is XP.
 */
function dailyResult(challenge: ActiveChallenge) {
  challengeRating = winner === 0 ? clearRating(challenge) : 0;
  const day = dailyDay();
  const before = dailyState(day).best;
  const result = recordDaily(day, challengeRating);
  starsGained = Math.max(0, result.best - before);
  dailyOfficial = result.official;
  return dailyLine();
}
/**
 * Ending a started Daily Table attempt that has no result yet counts it as failed, so quitting a bad
 * start and playing again cannot replace the day's official result.
 */
function abandonDaily() {
  if (mode.kind !== 'daily' || finished) return;
  const started = matchStats.seats[0].shots > 0 || careerAttempts > 0 || challengeTime > 0 || rolling || strike > 0;
  const day = dailyDay();
  if (started && !dailyState(day).played) recordDaily(day, 0);
}
const dailyLine = () => [challengeRating ? starLine(challengeRating) : '',
  // The first attempt is the official one: that only needs saying when there are no stars to show for it.
  dailyOfficial ? challengeRating ? '' : t('Official result') : t('Practice — your official result stands')].filter(Boolean).join(' ');

function failTimedChallenge() {
  const challenge = activeChallenge();
  if (!challenge || finished) return;
  closeVisit(matchStats);
  winner = 1;
  finished = true;
  circuitMessage = challengeResult(challenge);
  showScore();
  showReadyStatus();
  saveGame();
}

// Short on-table callouts keep a run of good shots feeling like a run.
const calloutElement = document.querySelector<HTMLElement>('#shotCallout')!;
let calloutTimer: number | undefined;
calloutElement.onclick = () => { window.clearTimeout(calloutTimer); calloutElement.hidden = true; };
let potStreak = 0;
// Each tone has its sound: a soft confirm, a brighter sting, a low double knock, a wooden tap for a near miss.
const calloutSounds = { good: 'confirm', great: 'sting', warn: 'foul', near: 'back' } as const;
function showCallout(text: string, tone: 'good' | 'great' | 'warn' | 'near' = 'good') {
  window.clearTimeout(calloutTimer);
  sound.feedback(calloutSounds[tone]);
  calloutElement.textContent = text;
  calloutElement.dataset.tone = tone;
  calloutElement.hidden = false;
  // Restart the entrance animation for back-to-back callouts.
  calloutElement.style.animation = 'none';
  void calloutElement.offsetWidth;
  calloutElement.style.animation = '';
  calloutTimer = window.setTimeout(() => { calloutElement.hidden = true; }, 1700);
}
function cheerShot(player: number, pots: number, legal: boolean) {
  if (onlineMode || finished) return;
  if (!legal || !pots) {
    if (!legal && player === 0 && versusComputer) showCallout(t('Foul'), 'warn');
    if (!legal && (player === 0 || !versusComputer)) haptic('foul');
    potStreak = 0;
    return;
  }
  potStreak += pots;
  if (versusComputer && player !== 0) return;
  showCallout(potStreak >= 5 ? t('Unstoppable! {count} in a row', { count: potStreak })
    : potStreak >= 3 ? t('On fire! {count} in a row', { count: potStreak })
    : pots > 1 ? t('Double pot!') : potStreak === 2 ? t('Two in a row') : t('Nice pot'),
    potStreak >= 3 || pots > 1 ? 'great' : 'good');
}

function continueCareerSeries(roundWinner?: number) {
  if (mode.kind !== 'computer') return false;
  const { racksToWin } = careerStage(mode.city, mode.stage, mode.game);
  if (racksToWin < 2) return false;
  if (roundWinner === 0 || roundWinner === 1) {
    careerRacks[roundWinner]++;
    if (careerRacks[roundWinner] >= racksToWin) return false;
  }
  resetMatch(true);
  showCallout(t(snooker ? 'Frames {player}–{computer}' : 'Racks {player}–{computer}', { player: careerRacks[0], computer: careerRacks[1] }),
    roundWinner === 0 ? 'good' : 'warn');
  saveGame();
  return true;
}

// ---- Match stats and the feel of a visit ----
/**
 * The seat an online match restored from this device's save was played from, until pairing says
 * again: online.seat is only known once the server pairs the players.
 */
let savedSeat: Seat | undefined;
const onlineSeat = () => online.seat ?? savedSeat;
/** The seat the person at this device plays: their online seat, else seat 0. */
const localSeat = (): Seat => onlineMode && onlineSeat() === 1 ? 1 : 0;
/** Whether a person at this device plays a seat (both seats in hot-seat play). */
const humanSeat = (seat: number) => onlineMode ? seat === online.seat : !versusComputer || seat === 0;
/** Balls a seat still needed before the shot that just settled, read from the table as it was. */
function neededBefore(seat: number) {
  if (!previouslyPocketed.length) return undefined;
  const onTable = (index: number) => index > 0 && !previouslyPocketed[index];
  const left = (test: (index: number) => boolean) => previouslyPocketed.filter((_, index) => onTable(index) && test(index)).length;
  if (activeChallenge()) return shotTargets.length;
  if (snooker || nineBall) return left(() => true);
  const group = groups[seat];
  // An open table: whichever group the player ends up with, plus the eight.
  return 1 + (group ? left(index => groupOf(index) === group) : Math.min(left(index => groupOf(index) === 'Solids'), left(index => groupOf(index) === 'Stripes')));
}
function recordSettledShot(seat: number, shot: Omit<Parameters<typeof recordShot>[2], 'needed' | 'breakShot'>) {
  const result = recordShot(matchStats, seat === 1 ? 1 : 0, { ...shot, needed: neededBefore(seat), breakShot: shotWasBreak });
  if (magicMode() && settleMagic(magic, seat === 1 ? 1 : 0, humanSeat(seat) && !shot.foul && shot.potted.length > 0)) haptic('tap');
  // Praise is for the people at this device, as in cheerShot: the computer's break gets no fanfare.
  if (result.milestone && !onlineMode && humanSeat(seat)) showCallout(t(result.milestone === 100 ? 'Century break!' : 'Half-century!'), 'great');
  return result;
}
/** A target that rattled in the jaws and stayed out, when nothing went down: the near miss gets a word. */
function soClose(seat: number, legalPots: number, foul: boolean, targets: readonly number[]) {
  if (onlineMode || foul || legalPots || shotWasBreak || !humanSeat(seat) || !settledShot?.nearMiss(targets)) return;
  showCallout(t('So close!'), 'near');
}

/** The pocket nearest a ball, by its index in `pockets`. */
const nearestPocket = (ball: { x: number; z: number }) => pockets.reduce((closest, pocket, index) =>
  Math.hypot(pocket.x - ball.x, pocket.z - ball.z) < Math.hypot(pockets[closest].x - ball.x, pockets[closest].z - ball.z) ? index : closest, 0);
/**
 * Pocket Rush (brief 3.7): one player, no turns, no fouls but the scratch. Each ball scores by its pocket in
 * the order it dropped; a miss or a scratch costs a life; an empty table racks again with the run carried on.
 */
function finishRushShot(state: RushState, potted: number[], scratch: boolean) {
  // Balls that dropped before a reload were not seen falling: they count by the pocket they lie nearest.
  const dropped = rushPots.filter(entry => potted.includes(entry.ball) && entry.pocket >= 0);
  for (const index of potted) if (!dropped.some(entry => entry.ball === index)) dropped.push({ ball: index, pocket: nearestPocket(balls[index]) });
  rushPots = [];
  const kind = recognizeShot(scratch ? [] : potted, !scratch);
  const result = scoreShot(state, dropped, scratch);
  recordSettledShot(0, { potted: scratch ? [] : potted, foul: scratch, highlight: kind, visitContinues: !result.lifeLost });
  // What each ball earned rises from its pocket, one after another.
  result.events.forEach((event, place) => {
    if (event.kind === 'pot') window.setTimeout(() => showPocketPopup(event.ball, pockets[event.pocket], '+' + formatScore(event.points)), place * 140);
  });
  const rerack = result.events.find(event => event.kind === 'rack');
  if (result.lifeLost) haptic('foul');
  if (!result.gameOver) {
    if (rerack && rerack.bonus > 0) showCallout(t('Rack cleared! +{points}', { points: formatScore(rerack.bonus) }), 'great');
    else if (result.lifeLost) showCallout(state.lives === 1 ? t('Last life!') : t('Life lost · {count} left', { count: state.lives }), 'warn');
    else if (result.events.some(event => event.kind === 'pot' && event.multiplier === 5)) showCallout(t('×5 pocket!'), 'great');
    else {
      potStreak = state.run - dropped.length;
      cheerShot(0, dropped.length, true);
    }
  }
  if (result.gameOver) {
    finished = true;
    winner = undefined;
    placement = undefined;
  } else if (result.cleared) {
    // A fresh rack and fresh multipliers, with the cue ball in hand behind the head string.
    resetMatch(true);
  } else {
    if (scratch) {
      respot(0);
      // respot() steps along the table when the spot is taken, which can carry the cue ball over the
      // head string: ball in hand starts behind it, so look for room on the head side instead.
      if (balls[0].z > poolMarks.headString) {
        const free = (z: number) => balls.every((ball, other) => !other || ball.pocketed || Math.hypot(ball.x - balls[0].x, ball.z - z) >= 2 * radius + 0.001);
        for (let z = poolMarks.headString; z > -length / 2 + radius; z -= 0.005) {
          if (!free(z)) continue;
          balls[0].z = z;
          ballMeshes[0].position.z = z;
          break;
        }
      }
      placement = 'break';
      if (canControl() && viewMode) viewToggle.click();
    }
    breaking = false;
  }
  potStreak = state.run;
  showScore();
  showReadyStatus();
  saveGame();
}
// ---- Showdown ----
const powerBar = createPowerBar(armDuelPower);
document.body.append(powerBar.element);
const placeSpecialMarks = createSpecialMarks();
const duelReady = () => Boolean(duel) && turn === 0 && !finished && !rolling && !strike && !shotReplay;
function showPowers() {
  // On a phone held sideways height is short, so the row sits in the strip between the plates.
  if (hudLayout() !== 'phone-landscape' && powerBar.element.parentElement !== document.body) document.body.append(powerBar.element);
  powerBar.update(finished ? undefined : duel, duelReady());
}
function armDuelPower(power: ShotPower) {
  if (!duel || !duelReady() || !canControl() || !armPower(duel, 0, power)) return;
  if (duel.armed) {
    sound.fx('charge', 0.6);
    showCallout(t('{power} armed', { power: t(powerNames[power]) }), 'great');
  }
  showPowers();
  saveGame();
}
// 1, 2 and 3 arm the powers: a keyboard, or the digits of a TV remote.
document.addEventListener('keydown', event => {
  const index = ['1', '2', '3'].indexOf(event.key);
  if (index < 0 || !duel || event.repeat || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
  if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea')) return;
  armDuelPower(shotPowers[index]);
});
/** The boss always answers with the same power, as soon as it is charged. */
function armBoss() {
  if (!duel || duel.armed || !canArm(duel, 1)) return;
  const { signature } = bossSpecs[duel.boss];
  armPower(duel, 1, signature);
  sound.fx('charge', 1);
  showCallout(t('{player} arms {power}!', { player: bossName(), power: t(powerNames[signature]) }), 'warn');
}
/** What the powers and the bomb do while the balls are running: called after every physics step with the balls just touched. */
function runDuelEffects(contact: number | undefined) {
  if (!duel) return;
  const { blast: force } = powerEffect(duel.armed);
  if (force && !duelBlasted && contact !== undefined) {
    duelBlasted = true;
    const at = balls[contact];
    blast(balls, at.x, at.z, force);
    stage?.burst('shockwave', at.x, at.z, powerColors.shockwave);
    sound.fx('shockwave');
    haptic('foul');
  }
  if (duelStruckBomb && duelBomb !== undefined) {
    const at = balls[duelBomb];
    duelBomb = undefined;
    blast(balls, at.x, at.z, bombBlast.strength, bombBlast.reach);
    stage?.burst('bomb', at.x, at.z);
    sound.fx('shockwave', 0.8);
    haptic('foul');
  }
}
/** The bomb this shot can still set off. */
let duelBomb: number | undefined;
function standingBomb() {
  return duel?.specials.find(entry => entry.kind === 'bomb' && !balls[entry.ball].pocketed)?.ball;
}
/** A number that flies off a plate, and the plate's jolt. The callout and the plate's label say the same in words. */
function showPlateBlow(seat: number, amount: number, heals = false) {
  const plate = score.querySelector<HTMLElement>('.player-score[data-seat="' + seat + '"]');
  const box = plate?.getBoundingClientRect();
  if (!plate || !box?.width || !amount || !shouldAnimate({ reduced: replayMotion.matches, fx: document.documentElement.dataset.fx, hidden: document.hidden, tv: tvEnabled })) return;
  const blow = document.createElement('span');
  blow.className = 'pocket-pop duel-blow';
  blow.dataset.kind = heals ? 'heal' : 'hurt';
  blow.setAttribute('aria-hidden', 'true');
  blow.textContent = (heals ? '+' : '−') + amount;
  blow.style.left = box.left + box.width / 2 + 'px';
  blow.style.top = box.bottom + 14 + 'px';
  document.body.append(blow);
  window.setTimeout(() => blow.remove(), 1150);
  if (heals || quietWorld || typeof plate.animate !== 'function') return;
  const reach = Math.min(9, 3 + amount / 8);
  plate.animate([0, -1, .8, -.6, .3, 0].map(share => ({ transform: 'translateX(' + share * reach + 'px)' })), { duration: 320, easing: 'ease-out' });
}
function finishDuelShot(state: ShowdownState, potted: number[], scratch: boolean) {
  const shooter = turn === 1 ? 1 : 0, rival = shooter ? 0 : 1;
  const kind = recognizeShot(scratch ? [] : potted, !scratch);
  const charged = state.energy[0] >= fullEnergy, stood = lastStand(state);
  const result = playShowdownShot(state, { seat: shooter, potted, firstContact, scratch, highlight: kind, cleared: !legalTargets().length });
  const missedAll = result.events.some(event => event.kind === 'miss-all');
  recordSettledShot(shooter, { potted: scratch ? [] : potted, foul: scratch || missedAll, highlight: kind, visitContinues: result.nextSeat === shooter && result.winner === undefined });
  // Each ball's damage rises from its pocket, one after another; the total lands on the rival's plate.
  // The pockets are read now: a cleared rack puts the balls back on the table.
  const blows = result.events.flatMap(event => event.kind === 'hit' ? [{ ...event, pocket: pockets[nearestPocket(balls[event.ball])] }] : []);
  blows.forEach(({ ball, damage, pocket }, place) => window.setTimeout(() => showPocketPopup(ball, pocket, '−' + damage), place * 140));
  const healed = result.events.reduce((sum, event) => sum + (event.kind === 'heal' ? event.amount : 0), 0);
  const gold = result.events.some(event => event.kind === 'hit' && event.special === 'gold');
  if (result.newRack) resetMatch(true);
  turn = result.nextSeat;
  if (result.winner !== undefined) {
    winner = result.winner;
    finished = true;
    placement = undefined;
    if (scratch) respot(0);
    settleDuel(state);
  } else if (!result.newRack) {
    if (scratch) respot(0);
    placement = result.ballInHand ? 'foul' : undefined;
    if (placement && canControl() && viewMode) viewToggle.click();
    breaking = false;
  } else if (result.ballInHand) placement = 'foul';
  cpuWait = (result.dealt || result.taken ? 1.5 : 0.95) * bossSpecs[state.boss].tempo;
  showScore();
  showPlateBlow(rival, result.dealt);
  showPlateBlow(shooter, result.taken);
  showPlateBlow(shooter, healed, true);
  if (result.winner !== undefined) sound.fx('ko');
  else {
    if (result.dealt && rival === 0 || result.taken && shooter === 0) { sound.fx('hurt', Math.max(result.dealt, result.taken) / 40); haptic('foul'); }
    if (gold) sound.fx('gold');
    if (healed) sound.fx('heal');
    const own = shooter === 0, digsIn = !stood && lastStand(state);
    if (digsIn || !charged && state.energy[0] >= fullEnergy) sound.fx('charge');
    if (digsIn) {
      // Said once each time the boss drops below the line; the blow itself is on the plate.
      showCallout(t('{player} makes a last stand!', { player: bossName() }), 'warn');
    } else if (scratch) showCallout(t('Scratch! −{damage} health', { damage: result.taken }), own ? 'warn' : 'good');
    else if (missedAll) showCallout(t('No ball hit! −{damage} health', { damage: result.taken }), own ? 'warn' : 'good');
    else if (result.newRack) showCallout(t('Rack cleared! {damage} damage', { damage: result.dealt }), own ? 'great' : 'warn');
    else if (gold && own) showCallout(t('Golden hit! {damage} damage', { damage: result.dealt }), 'great');
    else if (result.dealt) showCallout(own ? t('{damage} damage!', { damage: result.dealt }) : t('{player} hits you for {damage}', { player: bossName(), damage: result.dealt }),
      own ? result.dealt >= 25 ? 'great' : 'good' : 'warn');
    else if (own && !charged && state.energy[0] >= fullEnergy) showCallout(t('Power ready!'), 'great');
    else soClose(shooter, 0, false, shotTargets);
  }
  showReadyStatus();
  saveGame();
}
/** A duel is over: stars and coins for the player, once. A result restored later only shows them. */
function settleDuel(state: ShowdownState) {
  if (winner !== 0) { circuitMessage = ''; return; }
  const { firstWin } = recordShowdown(state.boss, showdownStars(state));
  awardCoins(showdownCoins(state.boss, firstWin), 'pool');
  circuitMessage = '';
}
/** The ball that would knock the rival out if it dropped now: the one closest to a pocket among those rolling into one. */
function knockoutBall(state: ShowdownState) {
  const down = balls.filter((ball, index) => index && ball.pocketed && !previouslyPocketed[index]).length;
  const left = state.health[turn === 0 ? 1 : 0] - balls.reduce((sum, ball, index) => {
    if (!index || !ball.pocketed || previouslyPocketed[index]) return sum;
    return sum + potDamage * (specialOn(state, index) === 'gold' ? 2 : 1) * heatMultiplier(state.heat + 1);
  }, 0);
  const lethal = (index: number) => left > 0 && potDamage * heatMultiplier(state.heat + down + 1) * (specialOn(state, index) === 'gold' ? 2 : 1) >= left;
  let best: number | undefined, nearest = Infinity;
  balls.forEach((ball, index) => {
    if (!index || index > showdownBalls || previouslyPocketed[index] || Math.hypot(ball.vx, ball.vz) < 0.02 && !ball.pocketed || !lethal(index)) return;
    if (ball.pocketed && !pocketDrops.has(index)) return;
    const pocket = pockets[nearestPocket(ball)], distance = Math.hypot(pocket.x - ball.x, pocket.z - ball.z);
    if (distance < nearest) { nearest = distance; best = index; }
  });
  return best;
}
/** The next boss, once this one is beaten. */
const nextBoss = () => mode.kind === 'showdown' && winner === 0 && bossOpen(readLadder(), mode.boss + 1) ? mode.boss + 1 : -1;
function restartDuel(boss: number) {
  if (mode.kind !== 'showdown' || !finished || !bossSpecs[boss]) return;
  mode = { ...mode, boss };
  difficulty = bossSpecs[boss].difficulty;
  labelGame(mode);
  circuitMessage = '';
  resetMatch();
  saveGame();
}
function finishShot() {
  const potted = balls.flatMap((ball, index) => index && ball.pocketed && !previouslyPocketed[index] ? [index] : []);
  const scratch = balls[0].pocketed;
  if (rush) { finishRushShot(rush, potted, scratch); return; }
  if (duel) { finishDuelShot(duel, potted, scratch); return; }
  if (mode.kind === 'computer' && turn === 0 && scratch) careerClean = false;
  const challenge = activeChallenge();
  if (challenge) {
    const clear = challenge.kind === 'clear';
    const legal = !scratch && (clear
      ? firstContact !== undefined && shotTargets.includes(firstContact) && potted.every(index => shotTargets.includes(index))
      : firstContact === (challenge.kind === 'combo' ? 2 : 1) && potted.every(index => index === 1));
    const needsCushion = challenge.kind === 'bank' || challenge.kind === 'kick';
    const won = legal && (clear ? legalTargets().length === 0 : challenge.kind === 'contact' ||
      potted.includes(1) && (!needsCushion || careerBanked));
    const kind = recognizeShot(potted, legal && (clear || won));
    cheerShot(0, legal ? potted.length : 0, legal || !scratch);
    if (!won) soClose(0, legal ? potted.length : 0, !legal, clear ? shotTargets : [1]);
    // Against the clock a miss only costs time, and a clear goes on while balls drop.
    const continuing = !won && (Boolean(challenge.timeLimit) || clear && legal && potted.length > 0);
    const decided = won || !continuing && careerAttempts + 1 >= challenge.attempts;
    recordSettledShot(0, { potted: legal ? potted : [], foul: scratch, highlight: kind, visitContinues: continuing && legal && potted.length > 0,
      ...(decided ? { rackWinner: won ? 0 : 1 } : {}) });
    if (challenge.timeLimit && !won) {
      // Against the clock a miss only costs time; a scratch costs five more seconds.
      if (scratch) {
        respot(0);
        challengeTime += 5;
        showCallout(t('Scratch · −5 seconds'), 'warn');
      }
      showScore();
      showReadyStatus();
      saveGame();
      return;
    }
    if (clear && legal && potted.length && !won) {
      showScore();
      showReadyStatus();
      saveGame();
      return;
    }
    careerAttempts++;
    challengeClockRunning = false;
    if (!won && careerAttempts < challenge.attempts) {
      resetMatch(true);
    } else {
      winner = won ? 0 : 1;
      finished = true;
      circuitMessage = challengeResult(challenge);
      showScore();
    }
    showReadyStatus();
    saveGame();
    return;
  }
  if (nineBall) {
    const result = resolveNineBallShot({ turn, targets: shotTargets, firstContact, potted, scratch });
    const legalPots = result.foul ? [] : potted;
    const kind = recognizeShot(legalPots, !result.foul);
    cheerShot(turn, legalPots.length, !result.foul);
    // Any ball may be potted once the lowest is struck, so every ball on the table was a target.
    soClose(turn, legalPots.length, result.foul, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    scores[turn] += legalPots.length;
    recordSettledShot(turn, { potted: legalPots, foul: result.foul, highlight: kind, visitContinues: result.turn === turn && result.winner === undefined,
      ...(result.winner !== undefined ? { rackWinner: result.winner === 1 ? 1 : 0 } : {}) });
    if (result.winner !== undefined && continueCareerSeries(result.winner)) return;
    winner = result.winner;
    finished = winner !== undefined;
    if (result.respotNine) respot(9);
    if (scratch) respot(0);
    if (!finished) turn = result.turn;
    placement = result.foul && !finished ? 'foul' : undefined;
    if (placement && canControl() && viewMode) viewToggle.click();
    breaking = false;
    cpuWait = 0.85;
    if (finished && mode.kind === 'computer') {
      recordComputerResult();
      saveGame();
    }
    showScore();
    showReadyStatus();
    return;
  }
  if (!snooker) {
    const eightPocket = balls[8].pocketed ? pockets.reduce((closest, pocket, index) =>
      Math.hypot(pocket.x - balls[8].x, pocket.z - balls[8].z) < Math.hypot(pockets[closest].x - balls[8].x, pockets[closest].z - balls[8].z) ? index : closest, 0) : undefined;
    const result = resolvePoolShot({ turn, groups, targets: shotTargets, firstContact, potted, scratch, breaking: shotWasBreak, calledPocket, eightPocket });
    const scoringPots = potted.filter(index => index === 8 ? result.winner === turn
      : shotWasBreak || groupOf(index) === result.groups[turn]);
    const kind = recognizeShot(scoringPots, !result.foul && (result.winner === undefined || result.winner === turn));
    cheerShot(turn, scoringPots.length, !result.foul);
    soClose(turn, scoringPots.length, result.foul, shotTargets);
    recordSettledShot(turn, { potted: scoringPots, foul: result.foul, highlight: kind, visitContinues: result.turn === turn && result.winner === undefined,
      ...(result.winner !== undefined ? { rackWinner: result.winner === 1 ? 1 : 0 } : {}) });
    if (result.winner !== undefined && continueCareerSeries(result.winner)) return;
    groups = result.groups;
    winner = result.winner;
    finished = winner !== undefined;
    if (result.respotEight) respot(8);
    if (scratch) respot(0);
    if (!finished) turn = result.turn;
    placement = result.foul && !finished ? 'foul' : undefined;
    if (placement && canControl() && viewMode) viewToggle.click();
    breaking = false;
    calledPocket = undefined;
    cpuWait = 0.85;
    if (finished && isTournament()) {
      if (mode.kind === 'computer') recordComputerResult();
      else if (online.active && online.seat === 0) online.send({ type: 'state', state: gameState() });
      saveGame();
    }
    showScore();
    showReadyStatus();
    return;
  }
  const foul = scratch || firstContact === undefined || !shotTargets.includes(firstContact) ||
    potted.some(index => !shotTargets.includes(index)) || (colourAfterRed && potted.length > 1);
  const kind = recognizeShot(potted, !foul);
  cheerShot(turn, potted.length, !foul);
  soClose(turn, foul ? 0 : potted.length, foul, shotTargets);
  const shooter = turn;
  const value = (index: number) => index <= 15 ? 1 : index - 14;
  if (foul) scores[1 - turn] += Math.max(4, value(shotTargets[0] ?? 0), value(firstContact ?? 0), ...potted.map(value));
  if (colourAfterRed || shotTargets[0] <= 15 || foul) {
    for (const index of potted) if (index > 15) respot(index);
  }
  colourAfterRed = !foul && potted.some(index => index <= 15);
  if (!foul) scores[turn] += potted.reduce((sum, index) => sum + value(index), 0);
  if (scratch) respot(0);
  breaking = false;
  finished = legalTargets().length === 0;
  if (finished) winner = scores[0] === scores[1] ? undefined : scores[0] > scores[1] ? 0 : 1;
  recordSettledShot(shooter, { potted: foul ? [] : potted, foul, points: foul ? 0 : potted.reduce((sum, index) => sum + value(index), 0),
    highlight: kind, visitContinues: !foul && potted.length > 0, ...(finished ? { rackWinner: winner === undefined ? null : winner === 1 ? 1 : 0 } : {}) });
  if (finished) {
    if (continueCareerSeries(winner)) return;
    if (mode.kind === 'computer') {
      recordComputerResult();
      saveGame();
    }
  } else if (foul || !potted.length) {
    turn = 1 - turn;
  }
  if (foul && !finished) {
    placement = 'foul';
    if (canControl() && viewMode) viewToggle.click();
  }
  cpuWait = 0.85;
  showScore();
  showReadyStatus();
  // Online, the match is played out (or left): one device announcing the winner would end it for both.
  if (snooker && !finished && !snookerConcessionPrompted && !onlineMode) {
    const remaining = snookerRemainingPoints(balls.map(b => b.pocketed), colourAfterRed);
    const lead = Math.abs(scores[0] - scores[1]);
    if (remaining > 0 && lead > remaining) {
      snookerConcessionPrompted = true;
      const leaderSeat = scores[0] > scores[1] ? 0 : 1;
      const trailerSeat = 1 - leaderSeat;
      snookerConcessionTitle.textContent = t('Announce winner?');
      snookerConcessionDesc.textContent = t('{leader} leads {leadScore} to {trailScore} with only {remaining} points left on the table. {trailer} needs snookers to win. Do you want to continue playing or announce the winner?', {
        leader: playerName(leaderSeat),
        trailer: playerName(trailerSeat),
        leadScore: scores[leaderSeat],
        trailScore: scores[trailerSeat],
        remaining,
      });
      if (shotReplay) pendingSnookerConcession = true;
      else snookerConcessionDialog.showModal();
    }
  }

}
balls.forEach((ball, index) => ballMeshes[index].position.set(ball.x, radius, ball.z));
let aim = new Vector3(0, 0, 1);
let rolling = false;
let cameraTarget: number | undefined;
let accumulator = 0;
const fixedStep = 1 / 300;
// Match-ball slow motion: while the deciding ball closes on a pocket the clock that feeds the fixed
// physics steps (and the pocket drops) runs at 0.35x. Every step is still 1/300 s, so the outcome is
// the one real time would give. Offline only: an online host and guest must keep the same pace.
const slowScale = 0.35, slowRamp = 0.15, slowCap = 2.5;
let slowMotion = { scale: 1, elapsed: 0 };
/** The ball whose pot would end the match on this shot, if there is one. */
function decidingBall() {
  if (activeChallenge() || rush) return;
  if (duel) return knockoutBall(duel);
  if (mode.kind === 'computer') {
    // In a series only the rack that can win it counts.
    const { racksToWin } = careerStage(mode.city, mode.stage, mode.game);
    if (racksToWin >= 2 && careerRacks.every(won => won + 1 < racksToWin)) return;
  }
  if (snooker) return shotTargets.length === 1 && shotTargets[0] === 21 ? 21 : undefined;
  if (nineBall) return 9;
  return shotTargets.includes(8) ? 8 : undefined;
}
function slowMotionTarget() {
  if (onlineMode || tvEnabled || replayMotion.matches || !rolling || slowMotion.elapsed >= slowCap) return 1;
  const index = decidingBall();
  const ball = index === undefined ? undefined : balls[index];
  if (!ball) return 1;
  // Already slowed: stay slow until the ball lands in the pocket.
  if (ball.pocketed) return slowMotion.scale < 1 && (pocketDrops.get(index!)?.elapsed ?? Infinity) < pocketDropImpact ? slowScale : 1;
  const speed = Math.hypot(ball.vx, ball.vz);
  if (speed < 0.02) return 1;
  // Within about two ball diameters of a pocket mouth and heading into it.
  return pockets.some(pocket => {
    const dx = pocket.x - ball.x, dz = pocket.z - ball.z;
    const distance = Math.hypot(dx, dz);
    return distance < 1e-6 || distance < pocketMouthRadius(pocket) + 4 * radius && (dx * ball.vx + dz * ball.vz) / (distance * speed) > 0.6;
  }) ? slowScale : 1;
}
/** Eases the time scale towards its target over about 150 ms and returns it. */
function updateSlowMotion(dt: number) {
  const target = slowMotionTarget();
  const change = (1 - slowScale) / slowRamp * dt;
  slowMotion.scale = target < slowMotion.scale ? Math.max(target, slowMotion.scale - change) : Math.min(target, slowMotion.scale + change);
  if (slowMotion.scale < 1) slowMotion.elapsed += dt;
  return slowMotion.scale;
}
/** The line is updated in place, so it always has this many points: enough for the curve that side spin gives it. */
const aimLinePoints = 24;
const aimLine = MeshBuilder.CreateLines('aim guide', {
  points: Array.from({ length: aimLinePoints }, (_, i) => new Vector3(0, 0, i)), updatable: true,
}, scene);
aimLine.color = Color3.FromHexString('#f0e6ba');
aimLine.isPickable = false;
const objectGuide = MeshBuilder.CreateDashedLines('object ball path', { points: [Vector3.Zero(), Vector3.Forward()], dashNb: 36, updatable: true }, scene);
objectGuide.color = Color3.FromHexString('#83ded0');
objectGuide.isPickable = false;
const ghostBall = MeshBuilder.CreateTorus('predicted cue ball contact', {diameter: 2 * radius, thickness: 0.002, tessellation: 40}, scene);
ghostBall.material = material('contact guide', '#83ded0');
ghostBall.isPickable = false;
// Ball meshes are built for the game the table opened with and scaled when it changes.
const builtBallRadius = radius;
function sizeBalls() {
  const scale = radius / builtBallRadius;
  for (const mesh of ballMeshes) mesh.scaling.setAll(scale);
  for (const mesh of contacts) mesh.scaling.setAll(scale);
  ghostBall.scaling.setAll(scale);
}
const pocketGuide = MeshBuilder.CreateTorus('lined up pocket', {diameter: 0.16, thickness: 0.004, tessellation: 48}, scene);
pocketGuide.material = ghostBall.material;
pocketGuide.isPickable = false;
// The crystal ball in the 3D view: each ball's way as a line of its colour, with a ring where the ball stops.
let forecastLines: ReturnType<typeof MeshBuilder.CreateLineSystem> | undefined;
let forecastDrawn: ForecastPath[] | undefined;
function drawForecast(paths: ForecastPath[] | undefined) {
  if (paths === forecastDrawn) return;
  forecastDrawn = paths;
  forecastLines?.dispose();
  forecastLines = undefined;
  if (!paths?.length) return;
  const height = 0.006;
  const lines: Vector3[][] = [], colors: Color4[][] = [];
  for (const { ball, points, potted, bad } of paths) {
    const end = points[points.length - 1], reach = potted ? radius * 1.3 : radius;
    const ring = Array.from({ length: 25 }, (_, i) => new Vector3(end.x + Math.cos(i * Math.PI / 12) * reach, height, end.z + Math.sin(i * Math.PI / 12) * reach));
    const way = points.map(point => new Vector3(point.x, height, point.z));
    for (const [line, color] of [[way, ball ? ballColor(ball, snooker) : '#ffffff'], [ring, bad ? '#ff7a66' : potted ? '#ffd84a' : '#ffffff']] as const) {
      const paint = Color4.FromColor3(Color3.FromHexString(color), 1);
      lines.push(line);
      colors.push(line.map(() => paint));
    }
  }
  forecastLines = MeshBuilder.CreateLineSystem('crystal ball', { lines, colors }, scene);
  forecastLines.isPickable = false;
}
const ballHand = document.querySelector<HTMLElement>('#ballHand')!;
const cue = MeshBuilder.CreateCylinder('cue', { height: cueLength, diameterTop: 0.011, diameterBottom: 0.027, tessellation: 32 }, scene);
cue.material = material('cue maple', '#cb9358', 0.26);
cue.isPickable = false;
const cueButt = material('cue butt', '#673925', 0.28);
if (!headlessGraphics) {
  /** Runs the grain along a turned piece that starts this far up the cue. */
  function turnGrain(mesh: Mesh, from: number, to: number) {
    const uvs = mesh.getVerticesData(VertexBuffer.UVKind)!;
    mesh.setVerticesData(VertexBuffer.UVKind, uvs.map((_, i) => i % 2 ? uvs[i - 1] : (from + (to - from) * uvs[i + 1]) / boardScale[0]));
  }
  turnGrain(cue, 0, cueLength);
  // Coordinates run from the bumper to the tip along the cue's local Y axis.
  function cueSection(name: string, from: number, to: number, finish: StandardMaterial, thickness = 0.00035) {
    const diameter = (at: number) => 0.027 - 0.016 * at / cueLength + thickness * 2;
    const segment = MeshBuilder.CreateCylinder(name, {
      height: to - from, diameterTop: diameter(to), diameterBottom: diameter(from), tessellation: 32,
    }, scene);
    turnGrain(segment, from, to);
    segment.parent = cue;
    segment.position.y = (from + to - cueLength) / 2;
    segment.material = finish;
    segment.isPickable = false;
  }
  cueSection('rubber bumper', 0, 0.012, trim);
  cueSection('finished butt sleeve', 0.012, 0.29, cueButt);
  cueSection('butt collar', 0.023, 0.027, brass, 0.00055);
  cueSection('joint collar', 0.286, 0.294, brass, 0.00055);
  cueSection('ivory ferrule', cueLength - 0.021, cueLength - 0.005, pearl);
  cueSection('chalked leather tip', cueLength - 0.005, cueLength, material('chalked tip', '#436785'));
}
/** A round spot as it lies on a sphere, in degrees from its middle: it widens in the flat map away from the equator. */
function ballSpot(ctx: CanvasRenderingContext2D, degrees: number, color: string) {
  const reach = degrees * Math.PI / 180, unit = 256 / Math.PI;
  ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    const turn = i * Math.PI / 36;
    ctx.lineTo(128 + Math.atan2(Math.sin(reach) * Math.cos(turn), Math.cos(reach)) * unit, 128 + Math.asin(Math.sin(reach) * Math.sin(turn)) * unit);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
/** Half the turn of a ball: a number shows on both sides, so the other half repeats it. `size` is in pixels. */
function ballMarkings(index: number, size: number) {
  const texture = new DynamicTexture('ball markings ' + index, size, scene, true);
  const ctx = texture.getContext() as CanvasRenderingContext2D;
  ctx.scale(size / 256, size / 256);
  ctx.fillStyle = index === 0 || index > 8 ? '#f6eedc' : palette[(index - 1) % 8];
  ctx.fillRect(0, 0, 256, 256);
  if (index > 8) {
    ctx.fillStyle = palette[(index - 1) % 8];
    ctx.fillRect(0, 67, 256, 122);
  }
  if (index === 0) ballSpot(ctx, 4.2, '#a6342c');
  else {
    ballSpot(ctx, 27.4, '#00000026');
    ballSpot(ctx, 27, '#f6eedc');
    ctx.fillStyle = '#131719';
    ctx.font = 'bold 43px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(index), 128, 130);
    // Rolled over, a six reads as a nine.
    if (index === 6 || index === 9) ctx.fillRect(117, 149, 22, 3);
  }
  texture.update();
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.uScale = 2;
  texture.anisotropicFilteringLevel = 4;
  return texture;
}
/** Paints the relief of every surface, once a graphics level asks for it. */
let addRelief: (() => void) | undefined;
/** On Auto the level can drop during a match: relief is the first thing a slow device can do without. */
function showRelief() {
  const shown = lifelike && graphicsLevel !== 'Low';
  if (shown) addRelief?.();
  StandardMaterial.BumpTextureEnabled = cloth.detailMap.isEnabled = rubber.detailMap.isEnabled = shown;
}
/**
 * Paints everything only the 3D view shows: the room, what the table mirrors, wood, cloth and the balls' markings.
 * It takes a phone a while and most matches are played from above, so it waits until that view is first opened.
 */
function dressScene() {
  /** Phones paint every surface at half the size: that keeps the wait short, and their screens show no more. */
  const large = graphicsLevel === 'Ultra' || graphicsLevel === 'High' && !window.matchMedia('(pointer: coarse)').matches;
  const { gloss, satin } = reflections = tableReflections(scene, large ? 512 : 256);
  const board = large ? paintWood() : paintWood(512, 128);
  const hardwood = tile(scene, 'hardwood grain', board.color, board.width, board.height);
  const room = furnishRoom(scene, { board, grain: hardwood, brass, reflections }, large ? 1 : 0.5);
  // The lamp's shade keeps its light on the table. The room has its own, painted.
  lamp.excludedMeshes = room.meshes.filter(mesh => mesh.name !== 'chalk');
  cloth.diffuseTexture = weave();
  poolFinishes.forEach((finish, index) => { if (finish) (finish as StandardMaterial).diffuseTexture = ballMarkings(index, large ? 1024 : 512); });
  // Polished resin mirrors little face on and everything at its edge. The flat worlds have an even gloss.
  for (const finish of resins) mirror(finish, gloss, grey(lifelike ? 0.45 : 0.3), grey(lifelike ? 0.95 : 0.4));
  const contact = tile(scene, 'soft contact', paintContact(64, contactReach), 64, 64);
  contact.wrapU = contact.wrapV = Texture.CLAMP_ADDRESSMODE;
  contact.hasAlpha = true;
  shadow.diffuseTexture = contact;
  shadow.useAlphaFromDiffuseTexture = true;
  if (lifelike) {
    if (paint.grain) wood.diffuseTexture = hardwood;
    mirror(wood, satin, grey(0.14), grey(0.7));
    mirror(trim, satin, grey(0.12), grey(0.5));
    mirror(leather, satin, grey(0.05), grey(0.3));
    mirror(pearl, satin, grey(0.3), grey(0.8));
    for (const wool of [cloth, rubber]) {
      // The nap scatters a little plain light whatever its dye, more of it seen from low down.
      wool.emissiveColor = grey(0.035);
      wool.diffuseFresnelParameters = new FresnelParameters({ leftColor: grey(1.2), rightColor: grey(1), bias: 0, power: 1 });
    }
    for (const metal of [brass, railAccent, championshipGold]) mirror(metal, satin, grey(0.5), grey(1), 1);
    gild(championshipGold, '#f3ca75');
    // Maple is far closer grained than the oak and walnut of the room.
    const pale = paintWood(512, 64), maple = tile(scene, 'cue grain', pale.color.map(value => 255 - (255 - value) * 0.4), pale.width, pale.height);
    for (const finish of [cue.material as StandardMaterial, cueButt]) {
      finish.diffuseTexture = maple;
      mirror(finish, satin, grey(0.1), grey(0.7));
    }
    addRelief = () => {
      addRelief = undefined;
      const pores = paintLeather(), brushed = paintBrushed(), yarns = 48, threads = paintWeave(256, yarns);
      leather.bumpTexture = Object.assign(tile(scene, 'pocket hide', pores.normal!, pores.width, pores.height), { uScale: 6, vScale: 1.5 });
      room.refine(leather.bumpTexture as Texture);
      if (wood.diffuseTexture) wood.bumpTexture = tile(scene, 'rail pores', board.normal, board.width, board.height);
      brass.bumpTexture = tile(scene, 'brushed metal', brushed.normal!, brushed.width, brushed.height);
      // Twelve threads to a centimetre. A smaller piece would save phones little and repeat visibly over the bed.
      const woven = Object.assign(tile(scene, 'cloth threads', threads.color!, threads.width, threads.height), { uScale: width * 1200 / yarns, vScale: length * 1200 / yarns });
      for (const wool of [cloth, rubber]) {
        wool.detailMap.texture = woven;
        wool.detailMap.diffuseBlendLevel = 0.35;
        wool.detailMap.bumpLevel = 0.5;
      }
    };
  }
  showRelief();
  tintMetal();
}
/** Frames since the 3D view was first opened, whether the loading screen hides the table meanwhile, and what ends the wait. */
let dressing = 0, tableCovered = false, uncoverScene = () => {};
/** Whether the 3D view can be drawn. The first time it is opened, the loading screen covers the wait while it is painted. */
function sceneDressed() {
  if (reflections) return true;
  if (!dressing++) {
    const lift = holdLoader();
    tableCovered = true;
    uncoverScene = () => { tableCovered = false; lift(); };
    // Whatever goes wrong, the table comes back.
    window.setTimeout(uncoverScene, 8000);
  }
  if (dressing < 3) return false;
  try { dressScene(); }
  finally { void scene.whenReadyAsync().then(() => requestAnimationFrame(uncoverScene)); }
  return true;
}
let strike = 0;
let placement: "break" | "foul" | undefined = "break";
let shotPower = 0;
let tipX = 0, tipY = 0;
let pull = 0;
const minimumShotPower = 0.08;
let spaceCharge: number | 'locked' | undefined;
let strokePointer: number | undefined;
let strokeStart = 0;
const tip = document.querySelector<HTMLButtonElement>("#tip")!;
const mark = document.querySelector<HTMLElement>("#tipMark")!;
const spinDialog = document.querySelector<HTMLDialogElement>('#spinDialog')!;
const spinBall = document.querySelector<HTMLButtonElement>('#spinBall')!;
const spinMark = document.querySelector<HTMLElement>('#spinMark')!;
const spinValue = document.querySelector<HTMLOutputElement>('#spinValue')!;
const autoResetSpin = document.querySelector<HTMLButtonElement>('#autoResetSpin')!;
let resetSpinAfterShot = false;
try { resetSpinAfterShot = localStorage.getItem('billiard-reset-spin') === 'on'; } catch {}
autoResetSpin.setAttribute('aria-checked', String(resetSpinAfterShot));
autoResetSpin.onclick = () => {
  resetSpinAfterShot = !resetSpinAfterShot;
  autoResetSpin.setAttribute('aria-checked', String(resetSpinAfterShot));
  try { localStorage.setItem('billiard-reset-spin', resetSpinAfterShot ? 'on' : 'off'); } catch {}
};
const stroke = document.querySelector<HTMLButtonElement>("#stroke")!;
const powerValue = document.querySelector<HTMLOutputElement>("#powerValue")!;
const shotBar = document.querySelector<HTMLElement>('.shot-bar')!;
const powerStar = document.querySelector<HTMLElement>('.power-star')!;
/** Where Magic aim marked the best power on the bar, while its aim still stands. */
let starPower: number | undefined;
// Upright phones pull the cue sideways along the bottom console; a side rail pulls it down.
const strokeVertical = () => document.body.classList.contains('vertical-controls') && hudLayout() !== 'phone-portrait';
let strokeAxisVertical = false;
function updateStrokeDirection() {
  const vertical = strokeVertical();
  stroke.setAttribute('aria-label', t(vertical ? 'Pull the cue down and release to shoot' : 'Pull the cue left and release to shoot'));
  const pointerHint = t(vertical ? 'Pull down and release to shoot' : 'Pull left and release to shoot');
  document.querySelector<HTMLElement>('#strokeHint')!.textContent = pointerHint;
  const cueName = select('cueStyle').selectedOptions[0]?.text;
  stroke.title = [cueName, pointerHint, t('Hold Space to charge, release to lock, then press Space to shoot')].filter(Boolean).join(' · ');
}
/** `drawing` is true while a finger draws the cue back: too short a pull then reads as a safe let-go. */
function showPull(drawing = false) {
  const cancel = drawing && pull < minimumShotPower;
  const zone = pull > 0 && !cancel ? pullZone(pull) : 0;
  const sweet = zone > 0 && starPower !== undefined && inSweetSpot(pull, starPower);
  // The hand feels each quarter of the bar go by, and the star when the pull reaches it.
  if (drawing && (shotBar.dataset.zone !== String(zone) || sweet && !shotBar.classList.contains('is-sweet'))) haptic('tap');
  powerValue.value = cancel ? t('Release to cancel') : Math.round(pull * 100) + "%";
  shotBar.style.setProperty('--pull', pull.toFixed(3));
  shotBar.dataset.zone = String(zone);
  shotBar.classList.toggle('is-live', drawing || pull > 0);
  shotBar.classList.toggle('is-cancel', cancel);
  shotBar.classList.toggle('is-sweet', sweet);
}
let firedTimer = 0;
/** The colour runs back through the bar as the cue goes forward. */
function showStrike() {
  window.clearTimeout(firedTimer);
  shotBar.classList.remove('is-fired');
  void shotBar.offsetWidth;
  shotBar.classList.add('is-fired');
  firedTimer = window.setTimeout(() => shotBar.classList.remove('is-fired'), 340);
}
updateStrokeDirection();
function setTip(x: number, y: number) {
  const limit = Math.max(1, Math.hypot(x, y) / 0.78);
  tipX = x / limit;
  tipY = y / limit;
  mark.style.left = (50 + tipX * 50) + "%";
  mark.style.top = (50 - tipY * 50) + "%";
  spinMark.style.left = mark.style.left;
  spinMark.style.top = mark.style.top;
  const horizontal = Math.abs(tipX) < 0.02 ? '' : Math.round(Math.abs(tipX) * 100) + '% ' + t(tipX < 0 ? 'left' : 'right');
  const vertical = Math.abs(tipY) < 0.02 ? '' : Math.round(Math.abs(tipY) * 100) + '% ' + t(tipY > 0 ? 'follow' : 'draw');
  spinValue.value = [horizontal, vertical].filter(Boolean).join(' · ') || t('Center ball · No spin');
  spinBall.setAttribute('aria-label', t('{spin}. Arrow keys adjust; Home resets to center.', { spin: spinValue.value }));
  tip.title = t('Contact offset: {x}% horizontal, {y}% vertical', { x: Math.round(tipX * 100), y: Math.round(tipY * 100) });
}
setTip(0, 0);
function selectTip(event: PointerEvent) {
  const bounds = spinBall.getBoundingClientRect();
  setTip(2 * (event.clientX - bounds.left) / bounds.width - 1, 1 - 2 * (event.clientY - bounds.top) / bounds.height);
}
// The first-run coach and the one-time rule cards (coach.ts): told what the player does, and once a frame what the table looks like.
const coach = installCoach({
  element: document.querySelector<HTMLElement>('#coachMark')!, stroke, tip, footer: footerEl,
  cueBall: () => tableScreenPoint(balls[0].x, balls[0].z, radius), name: playerName,
});
tip.onclick = () => {
  if (!canControl() || rolling || strike || strokePointer !== undefined) return;
  spinDialog.showModal();
  tip.setAttribute('aria-expanded', 'true');
  coach.spinOpened();
};
spinDialog.addEventListener('close', () => {
  tip.setAttribute('aria-expanded', 'false');
  tip.focus();
});
for (const id of ['closeSpin', 'applySpin']) document.getElementById(id)!.onclick = () => spinDialog.close();
document.getElementById('resetSpin')!.onclick = () => setTip(0, 0);
spinBall.onpointerdown = event => {
  if (!canControl() || !event.isPrimary || event.button !== 0 || rolling || strike || strokePointer !== undefined) return;
  spinBall.setPointerCapture(event.pointerId);
  selectTip(event);
};
spinBall.onpointermove = event => {
  if (canControl() && !rolling && !strike && strokePointer === undefined && spinBall.hasPointerCapture(event.pointerId)) selectTip(event);
};
spinBall.onkeydown = event => {
  if (!canControl() || rolling || strike || strokePointer !== undefined) return;
  const offsets: Record<string, [number, number]> = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] };
  const offset = offsets[event.key];
  if (event.key === "Home") setTip(0, 0);
  else if (offset) setTip(tipX + offset[0], tipY + offset[1]);
  else return;
  event.preventDefault();
  event.stopPropagation();
};
function fire(strength: number) {
  if (rolling || strike || shotReplay) return;
  if (onlineMode && (!online.active || online.remainingMs() <= 0)) return;
  if (needsCalledPocket() && calledPocket === undefined) {
    if (!tvEnabled) setPocketPickerOpen(true);
    return;
  }
  if (spaceCharge !== undefined) clearStroke();
  aimLocked = false;
  tableStroke = undefined;
  // The cue kicks in the hand for the player's own shots, harder for harder strokes.
  if (onlineMode ? turn === online.seat : !versusComputer || turn === 0) {
    haptic('shot', strength);
    showStrike();
  }
  if (onlineMode && online.seat === 1) {
    online.send({ type: 'input', input: { action: 'shoot', strength, aim: [aim.x, aim.z], tip: [tipX, tipY], position: [balls[0].x, balls[0].z], calledPocket } });
    return;
  }
  clearShotHighlight();
  onlineHighlight = undefined;
  shotHighlights = new ShotHighlights(balls);
  shotRecording = !onlineMode && shotReplaysEnabled && !replayMotion.matches ? new ShotRecording() : undefined;
  shotWasBreak = breaking;
  placement = undefined;
  firstContact = undefined;
  careerBanked = false;
  shotTargets = legalTargets();
  previouslyPocketed = balls.map(ball => ball.pocketed);
  shotPotCount = 0;
  rushPots = [];
  duelStruckBomb = duelBlasted = false;
  duelBomb = standingBomb();
  slowMotion = { scale: 1, elapsed: 0 };
  shotPower = Math.max(0, Math.min(1, Number.isFinite(strength) ? strength : 0));
  if (activeChallenge()?.timeLimit) challengeClockRunning = true;
  strike = 0.19;
  showPowers();
  coach.shot(humanSeat(turn));
}
stroke.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0 || rolling || strike || !canControl() || finished) return;
  if (strokePointer !== undefined || aimPointer !== undefined) return;
  if (spaceCharge !== undefined) clearStroke();
  strokePointer = event.pointerId;
  // The axis is fixed for the whole pull, whatever the screen does meanwhile.
  strokeAxisVertical = strokeVertical();
  strokeStart = strokeAxisVertical ? event.clientY : event.clientX;
  stroke.setPointerCapture(event.pointerId);
  showPull(true);
};
function updatePull(event: PointerEvent) {
  pull = Math.min(1, Math.max(0, (strokeAxisVertical ? event.clientY - strokeStart : strokeStart - event.clientX) / pullDistance()));
  showPull(true);
}
stroke.onpointermove = event => {
  if (strokePointer === event.pointerId) updatePull(event);
};
function clearStroke() {
  spaceCharge = undefined;
  strokePointer = undefined;
  pull = 0;
  showPull();
}
stroke.onpointerup = event => {
  if (strokePointer !== event.pointerId) return;
  updatePull(event);
  const strength = pull;
  clearStroke();
  if (strength >= minimumShotPower) fire(strength);
};
stroke.onlostpointercapture = event => {
  if (strokePointer === event.pointerId) clearStroke();
};
// ---- Magic ----
// Three spells for the player's own shots, paid for with sparks (magic.ts). Only where nobody is short-changed by it:
// games against the computer and at one shared table. Online, challenges, Pocket Rush and Showdown play without.
const magicMode = () => !onlineMode && !tvEnabled && (mode.kind === 'training' || mode.kind === 'computer');
const magicReady = () => magicMode() && canControl() && !finished && !rolling && !strike;
const magicSeat = () => turn === 1 && humanSeat(1) ? 1 : 0;
const magicWand = createMagicWand(spell => castMagic(spell));
document.querySelector('.power')!.append(magicWand.wand, magicWand.tray);
/** The cue the player on turn holds, where cues play differently. */
function playerCue() {
  return (mode.kind === 'computer' || duel) && turn === 0 ? equippedCareerCue
    : mode.kind === 'training' && (turn === 0 || !versusComputer)
      ? careerCues.find(entry => entry.id === select('cueStyle').value) : undefined;
}
/** What a power or a spell does to the table while the balls run. */
const tablePower = () => powerEffect(duel?.armed).table ?? (magicMode() && magic.cast.includes('magnet') ? powerEffect('magnet').table : undefined);
/** The stroke the cue ball gets for a pull. The shot and the crystal ball both ask here, so they always agree. */
function strokeAt(power: number): Stroke {
  const held = playerCue(), effect = powerEffect(duel?.armed);
  return { x: aim.x, z: aim.z, speed: shotSpeed(power ** (held?.power ?? 1)) * effect.speed,
    tipX: tipX * (held?.spin ?? 1), tipY: tipY * (held?.spin ?? 1), limit: effect.limit, table: tablePower() };
}
type Pot = { x: number; z: number; power: number; pocket: number };
/** Magic aim at work: the search, and the table it is for. */
let potSearch: { job: ReturnType<typeof thinkInSlices<Pot | undefined>>; table: string } | undefined;
const tableNow = () => JSON.stringify([matchId, turn, balls.map(ball => ball.pocketed || [ball.x, ball.z])]);
function startSearch() {
  if (potSearch) return;
  const table = balls.map(ball => ({ ...ball })), legal = legalTargets(), nine = nineBall;
  potSearch = { job: thinkInSlices<Pot | undefined>(pace => seekPot(table, legal, nine, pace), longestThought), table: tableNow() };
}
/** Goes on with Magic aim for part of a frame. A shot, another turn or a moved cue ball calls it off, and the spark is kept. */
function searchPot(ready: boolean, dt: number) {
  if (!potSearch) return;
  if (!ready || !magicMode() || potSearch.table !== tableNow()) { potSearch = undefined; return; }
  // The cue is never turned in the middle of a pull or a drag: the answer waits for the hand to let go.
  if (!potSearch.job.advance(thinkingTime(dt)) || strokePointer !== undefined || aimPointer !== undefined || tableStroke) return;
  const pot = potSearch.job.answer;
  potSearch = undefined;
  castMagic('aim', { pot });
}
function castMagic(spell: Spell, found?: { pot?: Pot }) {
  const seat = magicSeat();
  if (!magicReady() || strokePointer !== undefined || tableStroke || !canCast(magic, seat, spell)) return;
  // The search takes a phone longer than a frame, so the wand works on it while the game goes on.
  if (spell === 'aim' && !found) { startSearch(); return; }
  if (found) {
    const { pot } = found;
    // Nothing on: the spark is kept.
    if (!pot) { showCallout(t('No clear pot from here'), 'near'); return; }
    if (spaceCharge !== undefined) clearStroke();
    aimLocked = false;
    aim.set(pot.x, 0, pot.z);
    setTip(0, 0);
    if (needsCalledPocket()) { calledPocket = pot.pocket; setPocketPickerOpen(false); }
    magic.shot = { x: pot.x, z: pot.z, power: Math.min(1, pot.power ** (1 / (playerCue()?.power ?? 1))) };
    stage?.burst('pot', pockets[pot.pocket].x, pockets[pot.pocket].z, '#ffd84a');
    coach.aimed();
  }
  castSpell(magic, seat, spell);
  sound.fx(spell === 'magnet' ? 'magnet' : 'charge', 0.6);
  haptic('tap');
  saveGame();
}
// The crystal ball: a look ahead at a time, worked out in slices between frames and started again when the shot changes.
let forecastJob: ReturnType<typeof createForecast> | undefined;
let forecastKey = '';
let forecast: ForecastPath[] | undefined;
function lookAhead(on: boolean, budget: number) {
  if (!on) {
    forecastJob = forecast = undefined;
    forecastKey = '';
    return;
  }
  if (!forecastJob) {
    const shot = strokeAt(pull >= minimumShotPower ? pull : starPower ?? 0.5);
    const key = JSON.stringify([balls[0].x, balls[0].z, shot]);
    if (key === forecastKey) return;
    forecastKey = key;
    forecastJob = createForecast(balls, shot);
  }
  if (forecastJob.advance(budget)) {
    const legal = legalTargets();
    // The cue ball, the black before its time, and in snooker any ball that is not on.
    const bad = (ball: number) => !ball || !nineBall && (snooker || ball === 8) && !legal.includes(ball);
    forecast = forecastJob.paths().map(path => path.potted && bad(path.ball) ? { ...path, bad: true } : path);
    forecastJob = undefined;
  }
}
/** Once a frame: the wand, the star on the bar and what the crystal ball sees. */
function updateMagic(dt: number) {
  const on = magicMode(), ready = magicReady();
  if (document.body.classList.contains('has-magic') !== on) document.body.classList.toggle('has-magic', on);
  searchPot(ready, dt);
  magicWand.update(on ? magic : undefined, magicSeat(), ready, Boolean(potSearch));
  const { shot } = magic;
  // The star stands only for the shot it was worked out for: turn the cue or add spin, and it goes.
  const star = ready && shot && !tipX && !tipY && aim.x * shot.x + aim.z * shot.z > 1 - 1e-9 ? shot.power : undefined;
  if (star !== starPower) {
    starPower = star;
    powerStar.hidden = star === undefined;
    if (star !== undefined) shotBar.style.setProperty('--star', star.toFixed(3));
  }
  // A slow phone gives it a quarter of its longer frames, so the answer still comes in good time.
  lookAhead(ready && magic.cast.includes('crystal') && !movingCueBall && !balls[0].pocketed, Math.min(40, Math.max(6, dt * 250)));
}
document.addEventListener('pointerdown', event => {
  if (!magicWand.isOpen() || !(event.target instanceof Element) || event.target.closest('#magicTray, #magicWand')) return;
  magicWand.open(false);
  // A tap on the table only puts the tray away; the aim stays where it was.
  if (event.target instanceof HTMLCanvasElement) { event.preventDefault(); event.stopPropagation(); }
}, true);
document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
  if (event.key === 'Escape' && magicWand.isOpen()) {
    event.preventDefault();
    event.stopPropagation();
    magicWand.open(false);
    magicWand.wand.focus();
  } else if (event.key.toLowerCase() === 'm' && magicReady()
    && !(event.target instanceof HTMLElement && event.target.closest('input:not([type="range"]), select, textarea'))) {
    magicWand.open(!magicWand.isOpen());
    if (magicWand.isOpen()) magicWand.tray.querySelector<HTMLButtonElement>('button:enabled')?.focus();
  }
}, true);
let aimPointer: number | undefined;
/** Whether that finger is on the fine-aim strip rather than on the table. */
let fineAimHeld = false;
let aimTargetPointer: number | undefined;
let movingCueBall = false;
let aimPointerCueSide = false;
let aimLocked = false;
let lastCueTap = 0;
let tableStroke: { x: number; y: number; dx: number; dy: number } | undefined;
const viewToggle = document.querySelector<HTMLButtonElement>('#viewMode')!;
const lockButton = document.querySelector<HTMLButtonElement>('#lockAim')!;
const fineAim = document.querySelector<HTMLButtonElement>('#fineAim')!;
let fineAimPosition = 0;
function canFineAim() {
  return canControl() && !finished && !rolling && !strike && !viewMode && !aimLocked && strokePointer === undefined;
}
// Upright phones lay the fine-aim strip along the bottom console; everywhere else it stands in the zoom rail.
const fineAimAcross = () => hudLayout() === 'phone-portrait';
let fineAimHorizontal = false;
function fineAimCoordinate(event: PointerEvent) {
  return fineAimHorizontal ? event.clientX : event.clientY;
}
function describeFineAim() {
  fineAim.setAttribute('aria-label', t(fineAimAcross() ? 'Aim adjustment. Drag left or right, tap the end arrows for a fine step, or use the arrow keys.' : 'Aim adjustment. Drag up or down, tap the end arrows for a fine step, or use the arrow keys.'));
}
describeFineAim();
// A smaller ball leaves less room for error, so fine steps shrink with its cross-section.
const fineAimScale = () => (radius / tableSpecs.pool.ball) ** 2;
function adjustFineAim(degrees: number) {
  const angle = Math.atan2(aim.x, aim.z) + degrees * Math.PI / 180;
  aim.set(Math.sin(angle), 0, Math.cos(angle));
  coach.aimed();
}
// The chevrons at each end of the strip are step buttons: a tap nudges the aim by one fine step and a hold
// repeats it, for precise aiming where a drag is too coarse. The zone reaches at least a full touch target in
// from each end, and a drag that starts there still turns into an ordinary drag once it travels.
const fineAimStep = 0.05;
const fineAimStepZone = 44;
const fineAimStepDelay = 380;
const fineAimStepRepeat = 70;
const fineAimDragSlop = 8;
let fineAimStepTimer: number | undefined;
let fineAimStepping: -1 | 1 | undefined;
let fineAimStart = 0;
function fineAimStepDirection(event: PointerEvent): -1 | 1 | undefined {
  const box = fineAim.getBoundingClientRect();
  const before = fineAim.querySelector('.aim-before')!.getBoundingClientRect();
  const after = fineAim.querySelector('.aim-after')!.getBoundingClientRect();
  const position = fineAimCoordinate(event);
  const [start, end] = fineAimHorizontal ? [box.left, box.right] : [box.top, box.bottom];
  const reach = Math.min((end - start) / 3, fineAimStepZone);
  const beforeEdge = Math.max(start + reach, (fineAimHorizontal ? before.right : before.bottom) + 6);
  const afterEdge = Math.min(end - reach, (fineAimHorizontal ? after.left : after.top) - 6);
  // Left nudges the aim the same way as dragging left; up nudges it the same way as dragging up.
  if (position <= beforeEdge) return fineAimHorizontal ? -1 : 1;
  if (position >= afterEdge) return fineAimHorizontal ? 1 : -1;
  return undefined;
}
function stepFineAim() {
  if (fineAimStepping === undefined || !canFineAim()) return stopFineAimStep();
  adjustFineAim(fineAimStepping * fineAimStep * fineAimScale());
}
function stopFineAimStep() {
  window.clearTimeout(fineAimStepTimer);
  window.clearInterval(fineAimStepTimer);
  fineAimStepTimer = undefined;
  fineAimStepping = undefined;
  fineAim.classList.remove('is-stepping-before', 'is-stepping-after');
}
fineAim.onpointerdown = event => {
  if (!canFineAim() || aimPointer !== undefined || !event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  aimPointer = event.pointerId;
  fineAimHeld = true;
  fineAimHorizontal = fineAimAcross();
  fineAimPosition = fineAimStart = fineAimCoordinate(event);
  fineAim.setPointerCapture(event.pointerId);
  const direction = fineAimStepDirection(event);
  if (direction === undefined) return;
  fineAimStepping = direction;
  fineAim.classList.add((direction === -1) === fineAimHorizontal ? 'is-stepping-before' : 'is-stepping-after');
  stepFineAim();
  fineAimStepTimer = window.setTimeout(() => {
    fineAimStepTimer = window.setInterval(stepFineAim, fineAimStepRepeat);
  }, fineAimStepDelay);
};
fineAim.onpointermove = event => {
  if (!fineAim.hasPointerCapture(event.pointerId) || aimPointer !== event.pointerId) return;
  const position = fineAimCoordinate(event);
  if (fineAimStepping !== undefined) {
    if (Math.abs(position - fineAimStart) < fineAimDragSlop) return;
    stopFineAimStep();
  }
  const direction = fineAimHorizontal ? 1 : -1;
  if (canFineAim()) adjustFineAim((position - fineAimPosition) * direction * 0.08 * fineAimScale());
  fineAimPosition = position;
};
function endFineAim(event: PointerEvent) {
  fineAimHeld = false;
  if (aimPointer === event.pointerId) {
    aimPointer = undefined;
    stopFineAimStep();
  }
  if (fineAim.hasPointerCapture(event.pointerId)) fineAim.releasePointerCapture(event.pointerId);
}
fineAim.onpointerup = endFineAim;
fineAim.onpointercancel = endFineAim;
fineAim.onlostpointercapture = endFineAim;
fineAim.onkeydown = event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || !canFineAim() || aimPointer !== undefined) return;
  event.preventDefault();
  adjustFineAim((event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 0.02 : 0.1) * fineAimScale());
};
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || tvEnabled || event.ctrlKey || event.altKey || event.metaKey || document.querySelector('dialog[open]')) return;
  if ((event.target as Element)?.closest('input, select, textarea, [contenteditable="true"]')) return;
  if (!canFineAim() || aimPointer !== undefined) return;
  const direction = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.key];
  if (!direction) return;
  event.preventDefault();
  const fine = event.shiftKey || event.key === 'ArrowUp' || event.key === 'ArrowDown';
  adjustFineAim(direction * (fine ? 0.1 * fineAimScale() : 1));
});
const callPocket = document.querySelector<HTMLElement>('#callPocket')!;
const pocketPicker = document.querySelector<HTMLElement>('#pocketPicker')!;
const openPocketPicker = document.querySelector<HTMLButtonElement>('#openPocketPicker')!;
const pocketChoice = document.querySelector<HTMLSelectElement>('#pocketChoice')!;
function setPocketPickerOpen(open: boolean) {
  const moveFocus = callPocket.contains(document.activeElement);
  openPocketPicker.setAttribute('aria-expanded', String(open));
  pocketPicker.hidden = !open;
  openPocketPicker.hidden = open;
  if (moveFocus) (open ? pocketChoice : openPocketPicker).focus({ preventScroll: true });
}
openPocketPicker.onclick = () => setPocketPickerOpen(true);
document.querySelector<HTMLButtonElement>('#dismissPocketPicker')!.onclick = () => setPocketPickerOpen(false);
function selectPocket(pocket: number | undefined) {
  calledPocket = pocket;
  if (pocket !== undefined) callPocket.hidden = true;
  showReadyStatus();
}
pocketChoice.onchange = () => {
  if (!canControl() || rolling || strike || !needsCalledPocket()) return;
  selectPocket(pocketChoice.value === '' ? undefined : Number(pocketChoice.value));
};
function toggleAimLock() {
  if (!canControl() || rolling || strike || finished || viewMode) return;
  aimLocked = !aimLocked;
  lastCueTap = 0;
  tableStroke = undefined;
  clearStroke();
  showReadyStatus();
}
lockButton.onclick = toggleAimLock;

function showReadyStatus() {
  const objective = document.querySelector<HTMLElement>('#careerObjective')!;
  const challenge = activeChallenge();
  objective.hidden = (mode.kind !== 'computer' && !duel && !challenge && !rush) || finished;
  if (rush && !finished) {
    // The match intro times out, so Pocket Rush keeps its rules on the HUD for the whole run.
    objective.textContent = [t('Three lives · pockets up to ×5'), t('Pockets turn clockwise after every pot'),
      t('A miss or a scratch costs a life')].join(' · ');
  } else if (duel && !finished) {
    objective.textContent = [t('Showdown'), t('Rack {number}', { number: duel.rack }), t('Pot any ball to do damage')].join(' · ');
  } else if (challenge && !finished) {
    objective.textContent = t(challenge.objective) + (challenge.timeLimit ? ''
      : ' · ' + t('Attempts left: {count}', { count: challenge.attempts - careerAttempts })
        + ' · ' + t('{count} of 3 stars', { count: ratingFor(challenge, careerAttempts + 1) }));
  } else if (mode.kind === 'computer' && !finished) {
    const stage = careerStage(mode.city, mode.stage, mode.game);
    const counter = stage.racksToWin > 1 ? t(snooker ? 'Frames won: You {player} · Computer {computer}'
      : 'Racks won: You {player} · Computer {computer}', { player: careerRacks[0], computer: careerRacks[1] }) : '';
    objective.textContent = [mode.relaxed ? t('Relaxed') : '', t(stage.objective), counter, careerClean ? t(careerGoal) : ''].filter(Boolean).join(' · ');
  }
  if (tvEnabled) { updateTvControls(); return; }
  if (shotReplay) {
    setStatus();
    return;
  }
  if (online.departureDeadline !== undefined) {
    setStatus(t('Opponent left. Waiting for their timer to expire…'));
    return;
  }
  // The result card says who won, and announces it to screen readers: no toast repeats it over the card.
  if (finished) { setStatus(); return; }
  if (awaitingOnline) { setStatus(t('Waiting for an opponent. Open Players to see matchmaking.')); return; }
  if (!canControl() && onlineMode && !online.active) {
    setStatus(t('Online game paused. Reconnect through Players or choose End game.'));
    return;
  }
  setStatus();
}

function canPanTable() {
  return cameraZoom > 1 && !tvEnabled && !viewMode && (usesStageZoom() || !uses2dTable());
}
function endPanDrag() {
  if (!panDrag) return;
  const { canvas, id } = panDrag;
  panDrag = undefined;
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  document.body.classList.remove('table-panning');
}
function syncPanControls() {
  const available = canPanTable();
  if (!available) panToggled = panKeyHeld = false;
  const active = panToggled || panKeyHeld;
  if (!active) endPanDrag();
  panButton.disabled = !available;
  panButton.setAttribute('aria-pressed', String(active));
  document.body.classList.toggle('table-pan-ready', active);
}
function panPerspectiveBy(dx: number, dy: number) {
  if (!canPanTable()) {
    camera.targetScreenOffset.set(0, 0);
    return;
  }
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const halfHeight = camera.radius * Math.tan(camera.fov / 2);
  const unitsPerPixel = halfHeight * 2 / bounds.height;
  const maxX = bounds.width * unitsPerPixel * (cameraZoom - 1) / 2;
  const maxY = halfHeight * (cameraZoom - 1);
  const offset = camera.targetScreenOffset;
  offset.set(
    Math.max(-maxX, Math.min(maxX, offset.x + dx * unitsPerPixel)),
    Math.max(-maxY, Math.min(maxY, offset.y - dy * unitsPerPixel)),
  );
}
panButton.onclick = () => {
  panToggled = !panToggled;
  syncPanControls();
};
function canUseSpaceShot() {
  return !tvEnabled && !viewMode && !awaitingOnline && !finished && !rolling && !strike && canControl()
    && !document.querySelector('dialog[open]');
}
function updateSpaceCharge(startedAt: number) {
  const strength = Math.min(1, Math.max(minimumShotPower, (performance.now() - startedAt) / 1200));
  if (strength === pull) return;
  pull = strength;
  showPull();
}
document.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || document.querySelector('dialog[open]')) return;
  if (event.target instanceof Element && event.target.closest('input:not([type="range"]), select, textarea, [contenteditable], button:focus-visible:not(#stroke), a:focus-visible')) return;
  if (event.shiftKey) {
    if (!canPanTable() || typeof spaceCharge === 'number') return;
    event.preventDefault();
    if (event.repeat) return;
    panKeyHeld = true;
    syncPanControls();
    return;
  }
  if (!canUseSpaceShot() || strokePointer !== undefined || aimPointer !== undefined || panDrag || panKeyHeld) return;
  event.preventDefault();
  if (event.repeat) return;
  if (spaceCharge === 'locked') fire(pull);
  else if (spaceCharge === undefined) {
    spaceCharge = performance.now();
    updateSpaceCharge(spaceCharge);
  }
});
document.addEventListener('keyup', event => {
  if (event.code !== 'Space') return;
  if (panKeyHeld) {
    panKeyHeld = false;
    syncPanControls();
  }
  if (typeof spaceCharge !== 'number') return;
  event.preventDefault();
  if (!canUseSpaceShot()) { clearStroke(); return; }
  updateSpaceCharge(spaceCharge);
  spaceCharge = 'locked';
});
window.addEventListener('blur', () => {
  if (spaceCharge !== undefined) clearStroke();
  tablePointers.clear();
  pinch = undefined;
  panKeyHeld = false;
  endPanDrag();
  syncPanControls();
});
syncPanControls();

viewToggle.onclick = () => {

  viewMode = !viewMode;
  reclampZoom();
  syncPanControls();
  syncTableSurface();
  viewToggle.querySelector<HTMLElement>('.hud-label')!.textContent = t(viewMode ? 'Orbit on' : 'Orbit');
  viewToggle.setAttribute('aria-pressed', String(viewMode));
  if (viewMode) {
    camera.targetScreenOffset.set(0, 0);
    camera.mode = Camera.PERSPECTIVE_CAMERA;
    camera.fov = zoomFov();
    camera.attachControl(canvas, true);
  } else {
    camera.detachControl();
    fitOverheadCamera();
  }
  if (!rolling && !strike) showReadyStatus();
};

function aimAtPointer(event: PointerEvent, starting = false) {
  if (aimLocked || viewMode || rolling || strike || !canControl() || finished || strokePointer !== undefined) return;
  const hit = tableHit(event);
  if (!hit) return;
  if (starting) {
    movingCueBall = Boolean(placement) && Math.hypot(hit.x - balls[0].x, hit.z - balls[0].z) <= 2.5 * radius;
    const pointerDirection = new Vector3(hit.x - balls[0].x, 0, hit.z - balls[0].z);
    aimPointerCueSide = pointerDirection.lengthSquared() > radius * radius && Vector3.Dot(pointerDirection, aim) < 0;
  }
  if (placement && movingCueBall) {
    if (starting) return;
    const xLimit = width / 2 - radius;
    const zLimit = length / 2 - radius;
    const free = { x: Math.max(-xLimit, Math.min(xLimit, hit.x)), z: Math.max(-zLimit, Math.min(zLimit, hit.z)) };
    const { x, z } = placement === 'break' ? breakPlacement(free.x, free.z, snooker) : free;
    if (pockets.some(pocket => Math.hypot(pocket.x - x, pocket.z - z) < 0.085)) return;
    if (balls.slice(1).some(ball => !ball.pocketed && Math.hypot(ball.x - x, ball.z - z) < 2 * radius + 0.001)) return;
    Object.assign(balls[0], { x, z });
    return;
  }
  const next = new Vector3(hit.x - balls[0].x, 0, hit.z - balls[0].z);
  if (next.lengthSquared() > radius * radius) {
    aim = (aimPointerCueSide ? next.negate() : next).normalize();
    coach.aimed();
  }
}

function tableHit(event: PointerEvent, includeRails = false) {
  const bounds = activeTableCanvas().getBoundingClientRect();
  if (uses2dTable()) return stage?.pick(event.clientX - bounds.left, event.clientY - bounds.top, includeRails);
  return scene.pick(event.clientX - bounds.left, event.clientY - bounds.top, mesh => mesh === bed)?.pickedPoint;
}
function targetBallAtPointer(event: PointerEvent, bounds: DOMRect) {
  if (uses2dTable()) {
    const hit = tableHit(event);
    if (!hit) return undefined;
    let nearest: number | undefined;
    let nearestDistance = (radius * 1.5) ** 2;
    for (let index = 1; index < balls.length; index++) {
      if (balls[index].pocketed) continue;
      const distance = (balls[index].x - hit.x) ** 2 + (balls[index].z - hit.z) ** 2;
      if (distance <= nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }
    }
    return nearest;
  }
  const picked = scene.pick(event.clientX - bounds.left, event.clientY - bounds.top, mesh => ballMeshes.some(ballMesh => ballMesh === mesh));
  if (!picked?.hit || !picked.pickedMesh) return undefined;
  const index = ballMeshes.findIndex(mesh => mesh === picked.pickedMesh);
  return index > 0 && !balls[index].pocketed ? index : undefined;
}
// Two fingers on the table zoom it, keeping the spot between them under the fingers. A pinch never aims or
// shoots: whatever the first finger had started is put back the moment the second one lands.
const tablePointers = new Map<number, { x: number; y: number }>();
let pinch: { distance: number; zoom: number; x: number; y: number; canvas: HTMLCanvasElement; anchor?: { x: number; z: number } } | undefined;
let beforeTouch: { x: number; z: number; cueX: number; cueZ: number } | undefined;
function pinchSpan() {
  const [a, b] = [...tablePointers.values()];
  return { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
function canPinch() {
  return !tvEnabled && !viewMode && strokePointer === undefined && (aimPointer === undefined || tablePointers.has(aimPointer));
}
function startPinch(controlCanvas: HTMLCanvasElement) {
  if (aimPointer !== undefined) {
    if (beforeTouch) {
      aim.set(beforeTouch.x, 0, beforeTouch.z);
      if (placement && movingCueBall) Object.assign(balls[0], { x: beforeTouch.cueX, z: beforeTouch.cueZ });
    }
    aimPointer = undefined;
    aimTargetPointer = undefined;
    movingCueBall = false;
    if (tableStroke) {
      tableStroke = undefined;
      clearStroke();
    }
  }
  endPanDrag();
  lastCueTap = 0;
  const span = pinchSpan();
  const bounds = controlCanvas.getBoundingClientRect();
  const anchor = usesStageZoom() && stage ? stage.locate(span.x - bounds.left, span.y - bounds.top) : undefined;
  pinch = { ...span, zoom: cameraZoom, canvas: controlCanvas, anchor };
}
function movePinch() {
  if (!pinch) return;
  const span = pinchSpan();
  const zoom = clampZoom(pinch.zoom * span.distance / pinch.distance);
  if (zoom !== cameraZoom) setCameraZoom(zoom);
  if (pinch.anchor && stage && usesStageZoom()) {
    const bounds = pinch.canvas.getBoundingClientRect();
    const at = stage.project(pinch.anchor.x, pinch.anchor.z);
    stage.panBy(span.x - bounds.left - at.x, span.y - bounds.top - at.y);
  } else panPerspectiveBy(span.x - pinch.x, span.y - pinch.y);
  pinch.x = span.x;
  pinch.y = span.y;
}
function releaseTablePointer(id: number) {
  tablePointers.delete(id);
  if (pinch && tablePointers.size < 2) pinch = undefined;
}
// A finger the table never captured (lifted over the HUD, say) ends elsewhere; a stale entry would turn
// every later single touch into a pinch. The canvas handlers run first, so this only mops up.
for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, event => releaseTablePointer(event.pointerId));
for (const controlCanvas of [canvas, tvCanvas]) {
  controlCanvas.addEventListener('contextmenu', event => event.preventDefault());
  controlCanvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') {
      tablePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (tablePointers.size === 2 && canPinch()) {
        event.preventDefault();
        controlCanvas.setPointerCapture(event.pointerId);
        startPinch(controlCanvas);
        return;
      }
      if (pinch || tablePointers.size > 1) return;
      beforeTouch = { x: aim.x, z: aim.z, cueX: balls[0].x, cueZ: balls[0].z };
    }
    if (panDrag || strokePointer !== undefined || aimPointer !== undefined || !event.isPrimary || event.button !== 0) return;
    if (canPanTable() && (panToggled || panKeyHeld)) {
      event.preventDefault();
      lastCueTap = 0;
      panDrag = { canvas: controlCanvas, id: event.pointerId, x: event.clientX, y: event.clientY };
      controlCanvas.setPointerCapture(event.pointerId);
      document.body.classList.add('table-panning');
      return;
    }
    if (viewMode || !canControl() || finished || rolling || strike) return;
    event.preventDefault();
    const bounds = controlCanvas.getBoundingClientRect();
    if (needsCalledPocket()) {
      if (uses2dTable()) {
        const hit = tableHit(event, true);
        const index = hit ? pockets.findIndex(p => Math.hypot(p.x - hit.x, p.z - hit.z) <= 0.09) : -1;
        if (index >= 0) { selectPocket(index); return; }
      } else {
        const selected = scene.pick(event.clientX - bounds.left, event.clientY - bounds.top, mesh => pocketSelectors.some(selector => selector === mesh));
        if (selected?.pickedMesh) {
          selectPocket(pocketSelectors.findIndex(selector => selector === selected.pickedMesh));
          return;
        }
      }
    }
    const hit = tableHit(event);
    const cueTap = hit && Math.hypot(hit.x - balls[0].x, hit.z - balls[0].z) < 2.5 * radius;
    if (cueTap && event.timeStamp - lastCueTap < 350 && lastCueTap > 0) {
      toggleAimLock();
      return;
    }
    lastCueTap = cueTap ? event.timeStamp : 0;
    aimPointer = event.pointerId;
    controlCanvas.setPointerCapture(event.pointerId);
    movingCueBall = false;
    if (aimLocked) {
      if (spaceCharge !== undefined) clearStroke();
      const viewport = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
      const origin = new Vector3(balls[0].x, radius, balls[0].z);
      const from = uses2dTable() ? stage!.project(origin.x, origin.z) : Vector3.Project(origin, Matrix.Identity(), scene.getTransformMatrix(), viewport);
      const to = uses2dTable() ? stage!.project(origin.x + aim.x, origin.z + aim.z) : Vector3.Project(origin.add(aim), Matrix.Identity(), scene.getTransformMatrix(), viewport);
      const dx = (to.x - from.x) * (uses2dTable() ? 1 : bounds.width / engine.getRenderWidth());
      const dy = (to.y - from.y) * (uses2dTable() ? 1 : bounds.height / engine.getRenderHeight());
      const magnitude = Math.max(1, Math.hypot(dx, dy));
      tableStroke = { x: event.clientX, y: event.clientY, dx: dx / magnitude, dy: dy / magnitude };
      showPull(true);
      return;
    }
    const target = targetBallAtPointer(event, bounds);
    if (target !== undefined) {
      const direction = directionToBall(balls[0], balls[target]);
      if (direction) {
        aim.set(direction.x, 0, direction.z);
        aimTargetPointer = target;
        coach.aimed();
        return;
      }
    }
    aimAtPointer(event, true);
  });
  function updateTablePull(event: PointerEvent) {
    if (!tableStroke) return;
    pull = Math.max(0, Math.min(1, -((event.clientX - tableStroke.x) * tableStroke.dx + (event.clientY - tableStroke.y) * tableStroke.dy) / pullDistance()));
    showPull(true);
  }
  controlCanvas.addEventListener('pointermove', event => {
    if (tablePointers.has(event.pointerId)) tablePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch) {
      if (tablePointers.has(event.pointerId)) movePinch();
      return;
    }
    if (panDrag?.id === event.pointerId) {
      const dx = event.clientX - panDrag.x;
      const dy = event.clientY - panDrag.y;
      panDrag.x = event.clientX;
      panDrag.y = event.clientY;
      if (stage && usesStageZoom()) stage.panBy(dx, dy);
      else panPerspectiveBy(dx, dy);
      return;
    }
    if (aimPointer !== event.pointerId) return;
    if (tableStroke) updateTablePull(event);
    else if (aimTargetPointer !== undefined) return;
    else aimAtPointer(event);
  });
  controlCanvas.addEventListener('pointercancel', event => {
    releaseTablePointer(event.pointerId);
    if (panDrag?.id === event.pointerId) endPanDrag();
  });
  controlCanvas.addEventListener('pointerup', event => {
    const pinching = pinch !== undefined;
    releaseTablePointer(event.pointerId);
    if (pinching) return;
    if (panDrag?.id === event.pointerId) {
      endPanDrag();
      return;
    }
    if (aimPointer !== event.pointerId) return;
    aimPointer = undefined;
    if (tableStroke) {
      updateTablePull(event);
      const strength = pull;
      tableStroke = undefined;
      clearStroke();
      if (strength >= minimumShotPower) fire(strength);
      return;
    }
    if (aimTargetPointer === undefined) aimAtPointer(event);
    aimTargetPointer = undefined;
    movingCueBall = false;
  });
  controlCanvas.addEventListener('lostpointercapture', event => {
    if (panDrag?.id === event.pointerId) endPanDrag();
    if (aimPointer !== event.pointerId) return;
    aimPointer = undefined;
    aimTargetPointer = undefined;
    movingCueBall = false;
    if (tableStroke) {
      tableStroke = undefined;
      clearStroke();
    }
  });
}

document.querySelector<HTMLButtonElement>('#camera')!.onclick = event => {
  endPanDrag();
  overhead = !overhead;
  reclampZoom();
  syncPanControls();
  syncTableSurface();
  cameraTarget = overhead ? 0.025 : 0.83;
  if (overhead) fitOverheadCamera();
  else {
    camera.mode = Camera.PERSPECTIVE_CAMERA;
    camera.fov = zoomFov();
  }
  const button = event.currentTarget as HTMLButtonElement;
  button.querySelector<HTMLElement>('.hud-label')!.textContent = t(overhead ? '3D view' : 'Top view');
  button.setAttribute('aria-label', t(overhead ? 'Switch to perspective view' : 'Switch to top-down view'));
};
function resetMatch(continueCareer = false) {
  if (!continueCareer) clearShotHighlight();
  shotHighlights = shotRecording = onlineHighlight = settledShot = cpuSweep = cpuPlan = undefined;
  // The next rack of a series, or a challenge's next attempt, carries on the same match.
  // Pocket Rush's next rack carries on the run as well, so its visit stays open.
  if (continueCareer) { if (!rush && !duel) closeVisit(matchStats); }
  else {
    peopleAtTable(true);
    matchId = mintMatchId();
    matchStats = createMatchStats(currentGame());
    if (rushMode()) rush = createRush();
    if (mode.kind === 'showdown') { duel = createShowdown(mode.boss); duelShown = [...duel.health]; }
  }
  if (!continueCareer) magic = createMagic();
  else {
    // The next rack keeps the sparks that are left.
    magic.cast = [];
    delete magic.shot;
  }
  shotPotCount = 0;
  rushPots = [];
  slowMotion = { scale: 1, elapsed: 0 };
  pocketDrops.clear();
  wonByForfeit = false;
  applyTableFinish();
  tvContext = '';
  if (!continueCareer) {
    careerAttempts = 0;
    careerClean = true;
    careerRacks = [0, 0];
  }
  const challenge = activeChallenge();
  const preset = challenge ? challengeLayout(challenge) : undefined;
  const opening = mode.kind === 'computer' ? careerOpening(mode.city, mode.stage, mode.game, careerRacks[0] + careerRacks[1]) : undefined;
  balls = preset ?? opening?.balls ?? (nineBall || duel ? nineBallRack(Math.random) : rack(snooker, Math.random));
  careerBanked = false;
  challengeTime = 0;
  challengeClockRunning = false;
  potStreak = 0;
  if (!continueCareer) { challengeRating = starsGained = 0; dailyOfficial = false; showMatchIntro(opening?.opener ?? 0); }
  turn = opening?.opener ?? 0;
  scores = [0, 0];
  groups = preset ? ['Solids', 'Stripes'] : [null, null];
  winner = undefined;
  breaking = !preset;
  calledPocket = undefined;
  shotWasBreak = false;
  firstContact = undefined;
  shotTargets = [];
  previouslyPocketed = [];
  shotPower = 0;
  aimLocked = false;
  lastCueTap = 0;
  tableStroke = undefined;
  finished = colourAfterRed = false;
  snookerConcessionPrompted = pendingSnookerConcession = false;
  if (snookerConcessionDialog?.open) snookerConcessionDialog.close();
  cpuWait = turn === 1 ? 0.85 : 0;
  setTip(0, 0);
  showScore();
  placement = preset ? undefined : 'break';
  aimPointer = undefined;
  aimTargetPointer = undefined;
  movingCueBall = false;
  if (viewMode) viewToggle.click();
  aim = Vector3.Forward();
  rolling = false;
  strike = accumulator = 0;
  clearStroke();
  showReadyStatus();
  ballMeshes.forEach((mesh, index) => {
    const ball = balls[index];
    mesh.isVisible = Boolean(ball) && !ball.pocketed;
    contacts[index].isVisible = Boolean(ball) && !ball.pocketed;
    if (!ball) return;
    mesh.material = snooker && index > 0 ? (index <= 15 ? redFinish : colourFinishes[index - 16]) : poolFinishes[index];
    mesh.position.set(ball.x, ball.pocketed ? -0.12 : radius, ball.z);
  });
}
// A short title card opens career matches and challenges; finals get the full billing.
const matchIntro = document.querySelector<HTMLElement>('#matchIntro')!;
let introTimer: number | undefined;
/** The rank line under a seat's name on the match bill: level for the local player, then who the opponent is. */
function introRank(seat: number, stage?: { champion?: string }) {
  if (onlineMode) {
    const rank = seat === online.seat ? online.rank : online.peerRank;
    return rank ? t('{tier} · {rating}', { tier: t(rank.tier), rating: rank.rating }) : t('Online');
  }
  if (seat === 0) return t('Level {level}', { level: profileSnapshot().level.level });
  if (stage?.champion) return t('City champion');
  if (duel) return t('{health} health', { health: duel.full[1] });
  return versusComputer ? t(difficulty) : t('Same device');
}
function showMatchIntro(opener = 0) {
  window.clearTimeout(introTimer);
  const challenge = activeChallenge();
  const stage = mode.kind === 'computer' ? careerStage(mode.city, mode.stage, mode.game) : undefined;
  // Training (against the computer or two players on one device) is billed too. Online stays off: the
  // intro would block the shot while the server's clock is already running.
  const training = mode.kind === 'training' && !onlineMode && !challenge && !rushMode() ? mode : undefined;
  document.body.classList.toggle('final-match', Boolean(stage?.final) || duelMode());
  if (!challenge && !stage && !rushMode() && !duel && !training || tvEnabled) { matchIntro.hidden = true; return; }
  const text = (selector: string, value: string) => { matchIntro.querySelector<HTMLElement>(selector)!.textContent = value; };
  matchIntro.dataset.kind = stage?.final || duel ? 'final' : challenge || rushMode() ? 'challenge' : 'match';
  // A match is billed with both players' portraits, names and ranks either side of the VS medallion.
  const bout = matchIntro.querySelector<HTMLElement>('.intro-bout')!;
  bout.hidden = !stage && !training && !duel;
  if (!bout.hidden) bout.querySelectorAll<HTMLElement>('.intro-player').forEach((player, index) => {
    player.querySelector<HTMLElement>('.intro-seat')!.innerHTML = seatMarkup(index, 'intro');
    player.querySelector<HTMLElement>('.intro-name')!.textContent = playerName(index);
    player.querySelector<HTMLElement>('.intro-rank')!.textContent = introRank(index, stage);
  });
  // Career matches show what a first win pays; a cleared stage pays nothing again, and nothing else has a stake.
  const stakes = matchIntro.querySelector<HTMLElement>('#matchIntroStakes')!;
  const paying = stage && mode.kind === 'computer' && careerStageStatus(mode.city, mode.stage, careerProgress(mode.game), mode.game) !== 'Completed';
  const newBoss = duel && !readLadder().stars[duel.boss];
  stakes.hidden = !paying && !newBoss;
  stakes.textContent = duel && newBoss ? t('Win: +{coins} coins', { coins: showdownCoins(duel.boss, true) }) : paying && mode.kind === 'computer' ? t('Win: +{coins} coins', { coins: careerReward(mode.stage).coins }) : '';
  if (stage && mode.kind === 'computer') {
    text('.intro-eyebrow', stage.final ? t('{city} · The Final', { city: t(mode.city.name) })
      : t(mode.city.name) + ' · ' + t('Game {number}', { number: mode.stage + 1 }));
    text('.intro-title', t(stage.title));
    text('.intro-versus', (stage.champion ? t('You vs {champion}', { champion: stage.champion }) : t('You vs Computer') + ' · ' + t(difficulty))
      + (mode.relaxed ? ' · ' + t('Relaxed') : ''));
    text('.intro-detail', [t(stage.objective), stage.twist ? t(stage.twist) : ''].filter(Boolean).join(' '));
  } else if (duel) {
    text('.intro-eyebrow', t('Showdown') + ' · ' + t('Boss {number} of {total}', { number: duel.boss + 1, total: bossSpecs.length }));
    text('.intro-title', t('You vs {champion}', { champion: bossName() }));
    text('.intro-versus', t('Favourite power') + ': ' + t(powerNames[bossSpecs[duel.boss].signature]));
    text('.intro-detail', t('Pot any ball to do damage. Every pot in a row hits harder, and good shots charge your powers.'));
  } else if (challenge) {
    const daily = dailyTable()?.table;
    text('.intro-eyebrow', daily ? t('Daily Table #{number}', { number: daily.number }) + ' · ' + t(daily.tier)
      : t('{tier} challenge', { tier: t(challenge.tier) }));
    text('.intro-title', t(challenge.title));
    text('.intro-versus', challenge.timeLimit ? t('{seconds} seconds on the clock', { seconds: challenge.timeLimit }) : t('First-try clear earns three stars'));
    text('.intro-detail', t(challenge.objective));
  } else if (rushMode()) {
    text('.intro-eyebrow', t('Score attack') + ' · ' + t('8-Ball table'));
    text('.intro-title', t('Pocket Rush'));
    text('.intro-versus', t('Three lives · pockets up to ×5'));
    text('.intro-detail', t('Pot balls in a row to grow your run. Pockets pay ×1 to ×5 and turn clockwise after every pot; a miss or a scratch costs a life.'));
  } else if (training) {
    text('.intro-eyebrow', t(world.name) + ' · ' + t(gameLabel(training.game)));
    text('.intro-title', t(training.quick ? 'Quick Play' : 'Training'));
    text('.intro-versus', versusComputer ? t('You vs Computer') + ' · ' + t(difficulty) : t('{one} vs {two}', { one: playerName(0), two: playerName(1) }));
    text('.intro-detail', t('{player} breaks', { player: playerName(opener) }));
  }
  matchIntro.hidden = false;
  // Pocket Rush's intro carries its rules, so it stays up long enough to read them (a tap still skips it).
  introTimer = window.setTimeout(() => { matchIntro.hidden = true; }, stage?.final ? 4200 : duel ? 6500 : rushMode() ? 9000 : training ? 2200 : 2800);
}
/**
 * Online, once the server has found an opponent: both players' portraits, names and ranks slide in
 * under "Match found!", then the title flips to the go signal. The server holds the shot clock for
 * this long (server/shot-clock.mjs), so the bill never costs anyone time on their first shot.
 */
const onlineIntroMs = 3200;
let introGoTimer: number | undefined;
function showOnlineIntro() {
  window.clearTimeout(introTimer);
  window.clearTimeout(introGoTimer);
  if (tvEnabled) return;
  const text = (selector: string, value: string) => { matchIntro.querySelector<HTMLElement>(selector)!.textContent = value; };
  matchIntro.dataset.kind = 'match';
  const bout = matchIntro.querySelector<HTMLElement>('.intro-bout')!;
  bout.hidden = false;
  // Your own seat always on the left.
  const seats = online.seat === 1 ? [1, 0] : [0, 1];
  bout.querySelectorAll<HTMLElement>('.intro-player').forEach((player, index) => {
    const seat = seats[index];
    player.querySelector<HTMLElement>('.intro-seat')!.innerHTML = avatarMarkup(seatAvatar(seat));
    player.querySelector<HTMLElement>('.intro-name')!.textContent = playerName(seat);
    player.querySelector<HTMLElement>('.intro-rank')!.textContent = introRank(seat);
  });
  matchIntro.querySelector<HTMLElement>('#matchIntroStakes')!.hidden = true;
  const title = matchIntro.querySelector<HTMLElement>('.intro-title')!;
  title.classList.remove('is-go');
  text('.intro-eyebrow', mode.kind === 'online' ? t(mode.city.name) + ' · ' + t('Online tournament') : t('Online match'));
  text('.intro-title', t('Match found!'));
  text('.intro-versus', t('{one} vs {two}', { one: playerName(seats[0]), two: playerName(seats[1]) }));
  text('.intro-detail', t('{player} breaks', { player: playerName(turn) }));
  matchIntro.hidden = false;
  introGoTimer = window.setTimeout(() => {
    text('.intro-title', turn === online.seat ? t('Your break. Game on!') : t('Start the match!'));
    title.classList.add('is-go');
    haptic('shot', 0.3);
  }, 1500);
  introTimer = window.setTimeout(() => { matchIntro.hidden = true; }, onlineIntroMs);
}
matchIntro.onclick = () => { window.clearTimeout(introTimer); window.clearTimeout(introGoTimer); matchIntro.hidden = true; };
function needsRerackConfirmation() {
  return !finished && (!breaking || rolling || strike > 0);
}
const rerackDialog = document.querySelector<HTMLDialogElement>('#rerackConfirm')!;
let pendingSettingsMatch = false;
function confirmNewGame(fromSettings: boolean) {
  pendingSettingsMatch = fromSettings;
  document.querySelector<HTMLElement>('#rerackTitle')!.textContent = t(fromSettings ? 'Start a new game?' : 'Re-rack this game?');
  document.querySelector<HTMLElement>('#rerackDescription')!.textContent = t(fromSettings
    ? 'A game is in progress. Starting a new game will discard your current progress and use your selected game and opponent settings.'
    : 'Your current progress will be lost. Re-racking starts a fresh game with both players back at the beginning.');
  rerackDialog.querySelector<HTMLButtonElement>('[value="rerack"]')!.textContent = t(fromSettings ? 'Start new game' : 'Re-rack');
  rerackDialog.returnValue = '';
  rerackDialog.showModal();
}
/**
 * A match can end on a shot whose replay is still playing, before the result card records it. Every
 * way out of the table that throws the finished match away records it first.
 */
function recordFinishedMatch() {
  try { if (finished) onMatchFinished(); }
  catch (error) { console.warn('CueMasters could not record this match.', error); }
}
async function startSettingsMatch() {
  if (leavingMatch || isTournament()) return;
  recordFinishedMatch();
  if (onlineMode) {
    leavingMatch = true;
    showCueLoader('Preparing your match…');
    try { await online.leave(!wonByForfeit); }
    catch { setStatus(t('Could not end the online game. Try again.')); return; }
    finally { leavingMatch = false; hideCueLoader(); }
    onlineMode = false;
  }
  snooker = select('game').value === 'snooker';
  nineBall = select('game').value === 'nineball';
  versusComputer = select('opponent').value === 'computer';
  difficulty = select('difficulty').value as Difficulty;
  // Quick Play stays Quick Play when its settings change, so its matches are still counted as quick.
  const quick = mode.kind === 'training' && mode.quick && versusComputer;
  mode = { kind: 'training', game: currentGame(), opponent: versusComputer ? 'computer' : 'solo', difficulty, ...(quick ? { quick } : {}) };
  labelGame(mode);
  resetMatch();
  saveGame();
  savePage({ game: currentGame(), view: 'match' });
}
document.querySelector<HTMLButtonElement>('#reset')!.onclick = () => {
  if (isTournament() || onlineMode && (online.seat !== 0 || !online.active)) return;
  if (needsRerackConfirmation()) {
    confirmNewGame(false);
  } else {
    recordFinishedMatch();
    resetMatch();
  }
};
rerackDialog.addEventListener('close', () => {
  const fromSettings = pendingSettingsMatch;
  pendingSettingsMatch = false;
  if (rerackDialog.returnValue !== 'rerack') {
    if (fromSettings) {
      settings.showModal();
      restoreGameTab();
      savePagePanel('game-settings');
    }
    return;
  }
  rerackDialog.returnValue = '';
  if (fromSettings) startSettingsMatch();
  else if (!onlineMode || online.seat === 0 && online.active) {
    recordFinishedMatch();
    resetMatch();
  }
});
document.querySelector<HTMLButtonElement>('#noticeRematch')!.onclick = () => {
  if (!isTournament() && (!onlineMode || online.active && online.seat === 0)) resetMatch();
};
const endGameDialog = document.querySelector<HTMLDialogElement>('#endGameConfirm')!;
const endGameStatus = document.querySelector<HTMLElement>('#endGameStatus')!;
const confirmEndGame = document.querySelector<HTMLButtonElement>('#confirmEndGame')!;
const snookerConcessionDialog = document.querySelector<HTMLDialogElement>('#snookerConcessionDialog')!;
const snookerConcessionTitle = document.querySelector<HTMLElement>('#snookerConcessionTitle')!;
const snookerConcessionDesc = document.querySelector<HTMLElement>('#snookerConcessionDescription')!;
const snookerAnnounceWinnerBtn = document.querySelector<HTMLButtonElement>('#snookerAnnounceWinner')!;
const snookerContinueBtn = document.querySelector<HTMLButtonElement>('#snookerContinueGame')!;
let snookerConcessionPrompted = false;
let pendingSnookerConcession = false;

function finishSnookerWithWinner() {
  closeVisit(matchStats);
  finished = true;
  winner = scores[0] === scores[1] ? undefined : scores[0] > scores[1] ? 0 : 1;
  if (continueCareerSeries(winner)) return;
  if (mode.kind === 'computer') {
    recordComputerResult();
    saveGame();
  }
  showScore();
  showReadyStatus();
}

snookerAnnounceWinnerBtn.onclick = () => {
  snookerConcessionDialog.close();
  finishSnookerWithWinner();
};
snookerContinueBtn.onclick = () => {
  snookerConcessionDialog.close();
};
const saveAndExit = document.querySelector<HTMLButtonElement>('#saveAndExit')!;
const keepPlaying = document.querySelector<HTMLButtonElement>('#keepPlaying')!;
let endGameToMain = false;
function openEndGame(mainScreen = false) {
  endGameToMain = mainScreen;
  endGameStatus.hidden = true;
  saveAndExit.hidden = onlineMode || mode.kind === 'casual' || finished;
  document.querySelector<HTMLElement>('#endGameDescription')!.textContent =
    onlineMode && !awaitingOnline && !finished && online.departureDeadline === undefined
      ? t('You’ll return to game modes. Your opponent wins when your timer runs out.')
      : t(saveAndExit.hidden ? 'You’ll return to game modes. Your current game will be cleared.' : 'Save your current game for later or end it.');
  endGameDialog.showModal();
}
document.querySelector<HTMLButtonElement>('#endGame')!.onclick = () => openEndGame();
document.querySelector<HTMLButtonElement>('#leaveOnline')!.onclick = () => openEndGame();
for (const logo of document.querySelectorAll<HTMLButtonElement>('[data-game-home]')) {
  logo.onclick = () => {
    if (onlineMode && !awaitingOnline && !finished) {
      setMobileMenu(false);
      openEndGame(true);
    } else {
      void leaveGame({ mainScreen: true, keepMatch: !onlineMode && mode.kind !== 'casual' && !finished });
    }
  };
}
endGameDialog.addEventListener('cancel', event => { if (confirmEndGame.disabled) event.preventDefault(); });
async function leaveGame({ openShop = false, keepMatch = false, mainScreen = false } = {}) {
  if (leavingMatch) return;
  recordFinishedMatch();
  clearShotHighlight();
  leavingMatch = confirmEndGame.disabled = keepPlaying.disabled = saveAndExit.disabled = true;
  showCueLoader('Returning to the main screen…');
  try {
    await online.leave(onlineMode && !awaitingOnline && !wonByForfeit);
    if (keepMatch) saveGame();
    else {
      abandonDaily();
      clearSession(currentGame());
    }
    returningHome = true;
    const home = new URL(location.href);
    home.searchParams.delete('join');
    home.searchParams.delete('table');
    home.searchParams.set('game', currentGame());
    if (!keepMatch && !mainScreen) {
      if ('city' in mode) home.searchParams.set('circuit', mode.kind);
      if (mode.kind === 'challenge') home.searchParams.set('circuit', 'challenges');
      if (mode.kind === 'showdown') home.searchParams.set('circuit', 'showdown');
      if (mode.kind === 'computer' && careerCityStatus(mode.city, careerProgress(mode.game), mode.game) !== 'Completed') home.searchParams.set('careerCity', mode.city.id);
    }
    if (openShop) home.searchParams.set('careerShop', '1');
    location.replace(home.href);
  } catch {
    hideCueLoader();
    if (!endGameDialog.open) openEndGame(mainScreen);
    endGameStatus.textContent = t('Could not reach the online game. Try again to end it.');
    endGameStatus.hidden = false;
    leavingMatch = confirmEndGame.disabled = keepPlaying.disabled = saveAndExit.disabled = false;
    confirmEndGame.focus();
  }
}
saveAndExit.onclick = () => { void leaveGame({ keepMatch: true }); };
confirmEndGame.onclick = () => { void leaveGame({ mainScreen: endGameToMain }); };
document.querySelector<HTMLButtonElement>('#noticeCircuit')!.onclick = () => { void leaveGame(); };
document.querySelector<HTMLButtonElement>('#noticeShop')!.onclick = () => { void leaveGame({ openShop: true }); };

// Switching worlds from a match: the HUD chip on wide screens and TV, and a row in the game menu on phones.
// The gate asks before leaving a match in progress; the match is then saved exactly as "Save and exit" keeps it.
const worldButtons = ['#gameWorld', '#menuSwitchWorld'].map(id => document.querySelector<HTMLButtonElement>(id)!);
/** A live online or invite match cannot wait in a save, so it has to be finished before the player can leave for another world. */
const worldSwitchLocked = () => onlineMode && !awaitingOnline && !finished;
let worldLockShown: boolean | undefined;
function refreshWorldButtons() {
  const locked = worldSwitchLocked();
  if (locked === worldLockShown) return;
  worldLockShown = locked;
  for (const button of worldButtons) {
    button.setAttribute('aria-disabled', String(locked));
    button.title = t(locked ? 'Finish the online match to switch worlds.' : 'Switch world');
  }
}
/** A match that "Save and exit" would keep waits in this world's save while the player is away. */
const keepsMatchOnSwitch = () => !onlineMode && mode.kind !== 'casual' && !finished;
/** Everything leaving the match by the logo or the menu does, minus the trip home: the world gate reloads the page itself. */
async function prepareWorldSwitch() {
  // As leaving by the logo does: the server hears the player has gone before the page reloads, so the opponent
  // is told they left and the room closes. If it cannot be reached this throws, and the gate keeps the player here.
  await online.leave(onlineMode && !awaitingOnline && !wonByForfeit);
  recordFinishedMatch();
  clearShotHighlight();
  // saveGame stands down once the page is on its way home, so the match is kept first.
  if (keepsMatchOnSwitch()) saveGame();
  else {
    abandonDaily();
    clearSession(currentGame());
  }
  returningHome = true;
}
for (const button of worldButtons) button.onclick = () => {
  if (worldSwitchLocked()) {
    // The phone menu is modal: close it first so the reason is seen and announced, not hidden behind it.
    setMobileMenu(false);
    setStatus(t('Finish the online match to switch worlds.'));
    return;
  }
  setMobileMenu(false);
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) dialog.close();
  // Only a match that is kept asks first; a finished match, or an online table still waiting for an opponent, just goes.
  void openWorldGate({ leaving: { save: prepareWorldSwitch, confirm: keepsMatchOnSwitch() }, returnFocus: button === worldButtons[0] ? button : mobileMenu });
};
refreshWorldButtons();
// Language can be changed mid-match (Game settings > Sound, display & language > Profile). The static page
// relabels itself; the text this file wrote with t() is written again here.
new MutationObserver(() => {
  writeMenuDescriptions();
  worldLockShown = undefined;
  refreshWorldButtons();
  labelGame(mode);
  showScore();
  if (!rolling && !strike) showReadyStatus();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
function nextCareerStage() {
  if (mode.kind !== 'computer' || winner !== 0) return -1;
  const city = mode.city;
  const game = mode.game;
  const progress = careerProgress(game);
  return careerStages.findIndex((_, index) => careerStageStatus(city, index, progress, game) === 'Unlocked');
}
/** Plays a career stage from the result card; `relaxed` is "Ease up". Any other restart plays the stage's own computer. */
function restartCareerStage(stage: number, relaxed = false) {
  if (mode.kind !== 'computer' || !finished || stage < 0) return;
  const { relaxed: _wasRelaxed, ...stageMode } = mode;
  mode = { ...stageMode, stage, matchId: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'), ...(relaxed ? { relaxed } : {}) };
  difficulty = easedDifficulty(careerDifficulty(mode.city, stage), relaxed);
  labelGame(mode);
  circuitMessage = '';
  resetMatch();
  saveGame();
}
document.querySelector<HTMLButtonElement>('#noticeRetry')!.onclick = () => {
  if (mode.kind === 'computer' && winner !== 0) restartCareerStage(mode.stage);
  if (challengeMode() || rushMode() || duelMode()) { circuitMessage = ''; resetMatch(); saveGame(); }
};
document.querySelector<HTMLButtonElement>('#noticeEaseUp')!.onclick = () => {
  if (mode.kind === 'computer' && winner !== 0) restartCareerStage(mode.stage, true);
};
document.querySelector<HTMLButtonElement>('#noticeNext')!.onclick = () => { if (duelMode()) restartDuel(nextBoss()); else restartCareerStage(nextCareerStage()); };
/** The spoiler-free Daily Table line with the day's official stars: the share sheet, else the clipboard. */
async function shareDaily() {
  if (mode.kind !== 'daily') return;
  const day = dailyDay();
  const text = shareText(day, dailyState(day).official, t(world.name), t);
  if (navigator.share) {
    try { await navigator.share({ text }); return; }
    // Closing the share sheet is the player's choice; any other refusal falls back to copying.
    catch (error) { if (error instanceof DOMException && error.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    setStatus(t('Result copied'));
  } catch { setStatus(t('Could not copy the result.')); }
}
document.querySelector<HTMLButtonElement>('#noticeShare')!.onclick = () => { void shareDaily(); };
document.querySelector<HTMLButtonElement>('#openSettings')!.onclick = () => {
  select('game').value = currentGame();
  select('opponent').value = versusComputer ? 'computer' : 'solo';
  select('difficulty').value = difficulty;
  for (const field of ['game', 'opponent', 'difficulty']) select(field).disabled = isTournament();
  // Say why a control is locked instead of leaving it greyed out.
  document.querySelector<HTMLElement>('#matchLockNote')!.hidden = !isTournament();
  document.querySelector<HTMLElement>('#careerEquipmentNote')!.hidden = mode.kind !== 'computer' && !duel;
  select('cueStyle').disabled = mode.kind === 'computer' || duelMode();
  document.querySelector<HTMLElement>('#tableStyleRow')!.hidden = mode.kind === 'computer' || duelMode();
  refreshCityFinishes();
  describeCue();
  document.querySelector<HTMLButtonElement>('#newMatch')!.disabled = isTournament();
  offlinePlayerTwoNameInput.value = offlinePlayerTwoName;
  syncOfflinePlayerNameVisibility();
  syncControlPickers();
  settings.showModal();
  restoreGameTab();
  savePagePanel('game-settings');
};
const restoreGameTab = installSettingsTabs(settings, 'billiard-settings-tab-game', () => tvEnabled);
// Sound, graphics, language and vibration live in Settings; the match reaches them over its own sheet.
const openAppSettingsFromGame = document.querySelector<HTMLButtonElement>('#openAppSettingsFromGame')!;
openAppSettingsFromGame.onclick = () => openAppSettings(settings, openAppSettingsFromGame);
settings.addEventListener('close', () => {
  if (!settings.open) savePagePanel(undefined);
  if (settings.returnValue !== 'start' || isTournament()) return;
  settings.returnValue = '';
  if (needsRerackConfirmation()) confirmNewGame(true);
  else startSettingsMatch();
});

const cueStyles: Record<string, [string, string]> = {
  'Classic Maple': ['#cb9358', '#673925'],
  Rosewood: ['#a95d45', '#572922'],
  'Carbon Black': ['#525762', '#171b23'],
};
function describeCue() {
  const note = document.querySelector<HTMLElement>('#trainingCueNote')!;
  note.hidden = mode.kind !== 'training';
  const style = careerCues.find(entry => entry.id === select('cueStyle').value);
  if (!style || note.hidden) return;
  const percent = new Intl.NumberFormat(document.documentElement.lang, { style: 'percent' });
  const power = percent.format(1 - shotSpeed(.5 ** style.power) / shotSpeed(.5));
  const spin = percent.format(style.spin - 1);
  const effect = style.power !== 1 ? t('{amount} less cue-ball speed at half power', { amount: power })
    : style.spin !== 1 ? t('{amount} more spin at half tip offset', { amount: spin }) : t(style.description);
  note.textContent = t('Training preview: {effect}', { effect });
}
function updateCueStyle() {
  const [shaft, butt] = cueStyles[select('cueStyle').value];
  (cue.material as StandardMaterial).diffuseColor = Color3.FromHexString(shaft);
  cueButt.diffuseColor = Color3.FromHexString(butt);
  stroke.style.setProperty('--cue-shaft', shaft);
  stroke.style.setProperty('--cue-butt', butt);
  stroke.querySelector('.cue-stick')!.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1260 -14 1265 32" preserveAspectRatio="none">' + cueArtwork(select('cueStyle').value) + '</svg>';
  updateStrokeDirection();
  describeCue();
}
select('cueStyle').onchange = updateCueStyle;
if (equippedCareerCue) select('cueStyle').value = equippedCareerCue.id;
updateCueStyle();
/** The metal in the venue's colours, and its cloth in every ball's reflection. */
function tintMetal() {
  gild(brass, venue?.trim ?? '#dfc48d');
  gild(railAccent, venue?.accent ?? '#dfc48d');
  reflections?.wear(cloth.diffuseColor);
}
function applyTableFinish() {
  if (tableGame !== tableKind()) {
    configureTable(tableKind());
    buildTableGeometry();
    sizeBalls();
  }
  const challenge = activeChallenge();
  venue = mode.kind === 'computer' ? careerTable(mode.city.id, mode.stage, snooker)
    : mode.kind === 'showdown' ? careerTable(duelCity().id, careerStages.length - 1, false)
    : challenge ? challengeTable(challenge.tier, Boolean(challenge.timeLimit), snooker) : undefined;
  buildSights(venue?.motif);
  const [felt, cushion, rail] = tableFinish(select('tableStyle').value, snooker, venue);
  pearl.diffuseColor = Color3.FromHexString(venue?.accent ?? '#e8dfc9');
  championshipTrim.forEach(mesh => mesh.setEnabled(Boolean(venue?.championship)));
  document.body.classList.toggle('snooker-game', snooker);
  document.body.classList.toggle('nineball-game', nineBall);
  document.body.classList.toggle('rush-game', rushMode());
  document.body.classList.toggle('duel-game', duelMode());
  document.body.classList.toggle('final-match', Boolean(venue?.championship));
  snookerLines.setEnabled(snooker);
  cloth.diffuseColor = Color3.FromHexString(felt);
  rubber.diffuseColor = Color3.FromHexString(mix(felt, cushion, 0.45));
  wood.diffuseColor = Color3.FromHexString(rail);
  tintMetal();
  requestAnimationFrame(fitOverheadCamera);
}
function refreshCityFinishes() {
  const field = select('tableStyle');
  const game = currentGame();
  const progress = careerProgress(game);
  for (const city of cities) {
    if (careerCityStatus(city, progress, game) !== 'Completed' || [...field.options].some(option => option.value === city.id)) continue;
    field.add(new Option(t(cityFinishes[city.id].name), city.id));
  }
  // A season lends its own cloth for as long as it runs.
  const loan = seasonCloth?.id;
  if (loan && ![...field.options].some(option => option.value === loan)) field.add(new Option(t(loan), loan));
}
refreshCityFinishes();
try {
  const savedFinish = localStorage.getItem(worldKey('billiard-table-finish'));
  if ([...select('tableStyle').options].some(option => option.value === savedFinish)) select('tableStyle').value = savedFinish!;
} catch {}
select('tableStyle').onchange = () => {
  applyTableFinish();
  try { localStorage.setItem(worldKey('billiard-table-finish'), select('tableStyle').value); } catch {}
};
function gameState(): SavedGame {
  return { version: 1, balls, snooker, ...(nineBall ? { nineBall } : {}), versusComputer, onlineMode, turn, scores, groups, winner, breaking, shotWasBreak,
    colourAfterRed, finished, firstContact, shotTargets, previouslyPocketed, rolling, placement, aim: [aim.x, aim.z],
    strike, shotPower, tip: [tipX, tipY], aimLocked, calledPocket,
    ...(onlineMode && onlineHighlight ? { highlight: onlineHighlight } : {}),
    matchId, stats: matchStats.game === currentGame() ? matchStats : createMatchStats(currentGame()),
    ...(mode.kind === 'computer' ? { careerClean, careerRacks }
      : challengeMode() ? { careerAttempts, careerBanked, challengeTime,
        ...(finished ? { newStars: starsGained } : {}), ...(finished && mode.kind === 'daily' ? { dailyOfficial } : {}) } : {}),
    ...(magicMode() ? { magic } : {}),
    ...(rush ? { rush } : {}), ...(duel ? { showdown: duel, ...((rolling || strike) && duelBomb === undefined && standingBomb() !== undefined ? { bombSpent: true } : {}) } : {}) };
}
function applyGame(s: SavedGame, preserveLocalAim = false, animatePockets = false) {
  if (!animatePockets) {
    clearShotHighlight();
    shotHighlights = shotRecording = onlineHighlight = undefined;
    seenOnlineHighlight = s.highlight?.[0];
  }
  cpuSweep = cpuPlan = undefined;
  // A new shot on the host restarts the guest's pot chime.
  if ((s.rolling || s.strike) && !rolling && !strike) shotPotCount = 0;
  // Saves from before match stats keep the id this page minted and start counting from here.
  if (s.matchId) matchId = s.matchId;
  // A match that already ended before stats existed has nothing true to report, and its minted id
  // changes on every load: mark it reported so a reload can never count it again.
  else if (s.finished) finishedMatchId = matchId;
  matchStats = s.stats ? cloneMatchStats(s.stats) : createMatchStats(s.snooker ? 'snooker' : s.nineBall ? 'nineball' : 'pool');
  // A Pocket Rush resumes exactly: score, lives, rack, run and where each multiplier stands.
  rush = !rushMode() ? undefined : s.rush ? { ...s.rush, multipliers: [...s.rush.multipliers] } : createRush();
  // A duel resumes exactly too: health, energy, heat, the marked balls and an armed power.
  if (mode.kind === 'showdown') {
    duel = s.showdown ? { ...s.showdown, health: [...s.showdown.health], full: [...s.showdown.full], energy: [...s.showdown.energy], specials: s.showdown.specials.map(entry => ({ ...entry })) }
      : createShowdown(mode.boss);
    duelShown = [...duel.health];
  }
  magic = s.magic ? cloneMagic(s.magic) : createMagic();
  if (!preserveLocalAim && spaceCharge !== undefined) clearStroke();
  if (animatePockets && (rolling || s.rolling || strike || s.strike)) {
    s.balls.forEach((ball, index) => {
      if (ball.pocketed && balls[index] && !balls[index].pocketed) {
        pocketDrops.set(index, startPocketDrop(ball, Math.max(0.6, Math.hypot(balls[index].vx, balls[index].vz))));
      }
    });
  } else if (!animatePockets) pocketDrops.clear();
  s.balls.forEach((ball, index) => { if (!ball.pocketed) pocketDrops.delete(index); });
  balls = s.balls.map(ball => ({ ...ball }));
  // A duel's shot saved on the move goes on from what it had already set off: one shockwave, one bomb.
  duelStruckBomb = false;
  duelBlasted = s.firstContact !== undefined;
  duelBomb = s.bombSpent ? undefined : standingBomb();
  const gameChanged = snooker !== s.snooker || nineBall !== Boolean(s.nineBall);
  snooker = s.snooker;
  nineBall = Boolean(s.nineBall);
  if (gameChanged) applyTableFinish();
  versusComputer = s.versusComputer;
  turn = s.turn;
  scores = [...s.scores];
  careerAttempts = s.careerAttempts ?? 0;
  challengeTime = Number.isFinite(s.challengeTime) ? Math.max(0, s.challengeTime!) : 0;
  challengeClockRunning = challengeTime > 0 && !s.finished;
  careerBanked = s.careerBanked ?? false;
  careerClean = s.careerClean ?? false;
  careerRacks = s.careerRacks ? [...s.careerRacks] : [0, 0];
  groups = [...s.groups];
  winner = s.winner;
  breaking = s.breaking;
  shotWasBreak = s.shotWasBreak;
  colourAfterRed = s.colourAfterRed;
  finished = s.finished;
  firstContact = s.firstContact;
  shotTargets = [...s.shotTargets];
  previouslyPocketed = [...s.previouslyPocketed];
  rolling = s.rolling;
  placement = s.placement;
  strike = s.strike;
  shotPower = s.shotPower;
  if (!preserveLocalAim) {
    aim.set(s.aim[0], 0, s.aim[1]).normalize();
    setTip(...s.tip);
    aimLocked = s.aimLocked;
    calledPocket = s.calledPocket;
  }
  if (rolling || strike) aimLocked = false;
  accumulator = 0;
  ballMeshes.forEach((mesh, i) => {
    mesh.isVisible = Boolean(balls[i]) && !balls[i].pocketed;
    contacts[i].isVisible = Boolean(balls[i]) && !balls[i].pocketed;
    if (!balls[i]) return;
    mesh.material = snooker && i > 0 ? i <= 15 ? redFinish : colourFinishes[i - 16] : poolFinishes[i];
    mesh.position.set(balls[i].x, balls[i].pocketed ? -0.12 : radius, balls[i].z);
  });
  showScore();
  if (!rolling && !strike) showReadyStatus();
  else setStatus();
}
function saveGame() {
  if (returningHome) return;
  const state = gameState();
  if (wonByForfeit) state.forfeit = { peerName: online.peerName, result: circuitMessage };
  // Only this device's own save says which seat it plays; the state sent to the guest never does.
  const seat = onlineSeat();
  if (onlineMode && (seat === 0 || seat === 1)) state.seat = seat;
  saveSession(mode, state, awaitingOnline);
}
function recordComputerResult() {
  if (mode.kind === 'computer') {
    circuitMessage = winner === undefined ? t('Match drawn. Try again.')
      : finishCareerStage(mode.city, mode.stage, mode.matchId, winner === 0, careerClean, mode.game);
    showCareerProfile();
  }
}
function trackShotContact(first: number, second: number) {
  shotHighlights?.contact(first, second);
  if (first === 0 && second === duelBomb || second === 0 && first === duelBomb) duelStruckBomb = true;
}
function trackShotJaw(ball: typeof balls[number]) {
  shotHighlights?.jaw(ball);
}

function trackShotRail(ball: typeof balls[number], cueContactMade: boolean) {
  shotHighlights?.rail(ball, cueContactMade || firstContact !== undefined);
  const kind = activeChallenge()?.kind;
  if (kind === 'bank' && ball === balls[1] ||
      kind === 'kick' && ball === balls[0] && firstContact === undefined && !cueContactMade) careerBanked = true;
}
online.onPaired = (resume, cityId, pairedGame) => {
  const city = cities.find(entry => entry.id === cityId);
  // The server says which game the pair plays: the queue's, or the invite host's.
  const game: Game = isGame(pairedGame) ? pairedGame : 'pool';
  mode = city ? { kind: 'online', city, game } : { kind: 'casual', game };
  labelGame(mode);
  online.setCircuit(city);
  awaitingOnline = false;
  circuitMessage = '';
  setMobileMenu(false);
  wonByForfeit = false;
  savedSeat = undefined;
  onlineMode = true;
  versusComputer = false;
  snooker = game === 'snooker';
  nineBall = game === 'nineball';
  if (validGame(resume)) applyGame(resume);
  else { resetMatch(); showOnlineIntro(); }
  saveGame();
  const url = new URL(location.href);
  url.searchParams.delete('join');
  savePage({ game: currentGame(), view: 'match', panel: savedPage()?.panel }, url);
};
online.onCircuitResult = (result, ranking) => {
  if (mode.kind === 'online' && result) {
    const won = online.seat === result.winner;
    circuitMessage = resultMessage(mode.city, won, result.firstWin);
    if (won && result.firstWin) {
      circuitMessage += ' ' + t('Online medal earned: {medal}.', { medal: onlineMedalName(mode.city) });
      void online.refreshMedals();
    }
    if (ranking) {
      circuitMessage += ' ' + t('Rating {rating} ({change}) · {tier} · +{prize} coins.', {
        rating: ranking.rating, change: (ranking.change > 0 ? '+' : '') + ranking.change, tier: t(ranking.tier), prize: ranking.prize,
      });
      if (online.rank) online.rank = { ...online.rank, rating: ranking.rating, tier: ranking.tier };
    }
  }
};
online.onCircuitSaveError = () => { circuitMessage = t('The server could not save your tournament result.'); };
online.onProfile = showScore;
online.onTimeout = expiredTurn => {
  if (!onlineMode || online.seat !== 0 || !online.active || turn !== expiredTurn || rolling || strike || finished) return;
  turn = 1 - turn;
  calledPocket = undefined;
  aimLocked = false;
  tableStroke = undefined;
  clearStroke();
  placement = 'foul';
  showScore();
  showReadyStatus();
  online.send({ type: 'state', state: gameState() });
  saveGame();
};
online.onState = value => {
  if (!onlineMode || online.seat !== 1 || !validGame(value)) return;
  const keepAim = canControl() && !value.rolling && !value.strike && turn === value.turn;
  applyGame(value, keepAim, true);
  const highlight = value.highlight;
  if (highlight && highlight[0] !== seenOnlineHighlight) {
    seenOnlineHighlight = highlight[0];
    showShotHighlight(highlight[1], highlight[2]);
  }
};
online.onInput = value => {
  if (!onlineMode || online.seat !== 0 || turn !== 1 || rolling || strike || finished || !value || typeof value !== 'object') return;
  const input = value as { action?: string; strength?: number; aim?: number[]; tip?: number[]; position?: number[]; calledPocket?: number };
  const pair = (v: unknown): v is number[] => Array.isArray(v) && v.length === 2 && v.every(n => typeof n === 'number' && Number.isFinite(n));
  if (!pair(input.aim) || !pair(input.tip) || !pair(input.position)) return;
  const direction = new Vector3(input.aim[0], 0, input.aim[1]);
  if (direction.lengthSquared() < 0.5 || direction.lengthSquared() > 1.5) return;
  aim = direction.normalize();
  setTip(input.tip[0], input.tip[1]);
  if (needsCalledPocket()) {
    calledPocket = Number.isInteger(input.calledPocket) && input.calledPocket! >= 0 && input.calledPocket! < 6 ? input.calledPocket : undefined;
  }
  if (placement) {
    const [x, z] = input.position;
    const legal = Math.abs(x) <= width / 2 - radius && Math.abs(z) <= length / 2 - radius &&
      (placement !== 'break' || Math.hypot(breakPlacement(x, z, snooker).x - x, breakPlacement(x, z, snooker).z - z) < 1e-9) &&
      !pockets.some(p => Math.hypot(p.x - x, p.z - z) < 0.085) &&
      !balls.slice(1).some(b => !b.pocketed && Math.hypot(b.x - x, b.z - z) < 2 * radius + 0.001);
    if (legal) Object.assign(balls[0], { x, z });
  }
  if (input.action === 'shoot' && typeof input.strength === 'number' && Number.isFinite(input.strength) && input.strength >= minimumShotPower && input.strength <= 1) fire(input.strength);
};
online.onDeparture = () => {
  clearShotHighlight();
  shotHighlights = shotRecording = onlineHighlight = undefined;
  rolling = false;
  strike = 0;
  showScore();
  online.onEnded();
};
online.onEnded = winningSeat => {
  if (!onlineMode) return;
  clearStroke();
  tableStroke = undefined;
  aimPointer = undefined;
  if (winningSeat === 0 || winningSeat === 1) {
    wonByForfeit = finished = true;
    winner = winningSeat;
    rolling = false;
    strike = 0;
    saveGame();
    showScore();
    showReadyStatus();
  } else if (online.seat === undefined) { onlineMode = false; resetMatch(); }
  else showReadyStatus();
};
if (launch.state) {
  onlineMode = launch.state.onlineMode || mode.kind === 'online';
  if (launch.state.seat !== undefined) savedSeat = launch.state.seat;
  if (launch.state.forfeit) {
    wonByForfeit = true;
    online.seat = launch.state.winner;
    online.peerName = launch.state.forfeit.peerName;
    circuitMessage = launch.state.forfeit.result;
  }
  applyTableFinish();
  applyGame(launch.state);
  if (mode.kind === 'computer' && finished) recordComputerResult();
  const challenge = activeChallenge();
  if (challenge && finished) {
    // A Daily Table result was recorded when it finished; recording it again would count a replay.
    if (mode.kind === 'daily') {
      challengeRating = winner === 0 ? clearRating(challenge) : 0;
      dailyOfficial = launch.state.dailyOfficial === true;
      circuitMessage = dailyLine();
    } else circuitMessage = challengeResult(challenge);
    starsGained = launch.state.newStars ?? 0;
  }
} else resetMatch();
function showCareerProfile() {
  const { points } = careerProgress(currentGame());
  const profile = document.querySelector<HTMLElement>('#careerProfile')!;
  profile.textContent = t('{rank} · {points} career points', { rank: t(careerRank(points)), points });
}
showCareerProfile();
if (!wonByForfeit && (onlineMode || mode.kind === 'casual')) online.open();
if (awaitingOnline) void online.findMatch();
const restoreSettings = launch.state && savedPage()?.panel === 'game-settings';
saveGame();
savePage({ game: currentGame(), view: 'match' });
if (restoreSettings) document.getElementById('openSettings')?.click();
window.addEventListener('pagehide', saveGame);
keepScreenAwake(() => !finished);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
if (isNative && /Android/i.test(navigator.userAgent)) {
  void import('@tauri-apps/api/app').then(({ onBackButtonPress }) => onBackButtonPress(() => {
    const dialogs = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')];
    const dialog = endGameDialog.open ? endGameDialog : dialogs.find(item => item.classList.contains('modal-child')) ?? dialogs.at(-1);
    if (dialog) {
      if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
    } else if (shotReplay) {
      stopShotReplay();
    } else {
      openEndGame();
    }
  })).catch(error => console.warn('CueMasters could not enable Android Back handling.', error));
}
showScore();
showReadyStatus();

// The notch and home indicator, as CSS sees them (hud.css maps env(safe-area-inset-*) to --safe-*).
function safeInsets() {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
  return { top: read('--safe-t'), right: read('--safe-r'), bottom: read('--safe-b'), left: read('--safe-l') };
}
function fitOverheadCamera() {
  syncTableSurface();
  const header = hudHeader.getBoundingClientRect();
  // Showdown's row of powers stands under the header. Phones have no height for it: sideways the header holds the
  // keys, and upright they lie down the lower side rail, over the wood, so the table neither shrinks nor jumps.
  const powers = powerBar.element, powerRow = !powers.hidden && hudLayout() === 'wide';
  document.documentElement.style.setProperty('--duel-rail', sideRailMiddle(window.innerWidth, window.innerHeight, header.bottom + 6, footerEl.getBoundingClientRect().top - 6) + 'px');
  document.documentElement.style.setProperty('--duel-top', header.bottom + 5 + 'px');
  const hudBottom = powerRow ? header.bottom + 5 + powers.offsetHeight : header.bottom;
  document.documentElement.style.setProperty('--notice-top', hudBottom + 8 + 'px');
  if (!overhead || viewMode) {
    if (!viewMode) panPerspectiveBy(0, 0);
    return;
  }
  camera.targetScreenOffset.set(0, 0);
  const bounds = activeTableCanvas().getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const footer = footerEl.getBoundingClientRect();
  const layout = hudLayout();
  const safe = safeInsets();
  const top = hudBottom - bounds.top + 6;
  document.documentElement.style.setProperty('--shot-controls-height', bounds.bottom - footer.top + 'px');
  // Side rails (the vertical dock, which a phone held sideways always uses) leave the table the strip between them.
  const sideDock = layout !== 'phone-portrait' && document.body.classList.contains('vertical-controls');
  let left = Math.max(0, safe.left - bounds.left);
  let right = Math.min(bounds.width, window.innerWidth - safe.right - bounds.left);
  if (sideDock) {
    for (const dock of [footerEl, cameraZoomEl]) {
      const rect = dock?.getBoundingClientRect();
      if (!rect || !rect.width || rect.height <= rect.width) continue;
      if (rect.left + rect.width / 2 < bounds.left + bounds.width / 2) left = Math.max(left, rect.right - bounds.left + 4);
      else right = Math.min(right, rect.left - bounds.left - 4);
    }
  }
  const zoomTop = layout === 'phone-portrait' && !document.body.classList.contains('compact-hud') && (!uses2dTable() || usesStageZoom()) ? (cameraZoomEl?.closest('footer') === footerEl ? footer.top : document.querySelector('.camera-zoom')!.getBoundingClientRect().top) : footer.top;
  const bottom = sideDock ? bounds.height - Math.max(6, safe.bottom) : Math.min(footer.top, zoomTop) - bounds.top - 6;
  if (uses2dTable() && stage) {
    dressStage(stage);
    stage.resize(bounds.width, bounds.height, top, bottom, usesStageZoom() ? cameraZoom : 1, left, right);
  }
  // The 3D camera starts from the same way round as the overhead table, so switching views keeps the picture.
  const availableHeight = Math.max(1, bottom - top);
  const availableWidth = Math.max(1, right - left - 16);
  // Same rule as stageViewport: a landscape screen lays the table the way it comes out larger between the rails.
  const fits = (long: boolean) => Math.min(availableWidth / ((long ? length : width) + 0.27), availableHeight / ((long ? width : length) + 0.27));
  const landscape = uses2dTable() && stage ? stage.landscape : bounds.width > bounds.height && fits(true) >= fits(false);
  const tableWidth = (landscape ? length : width) + 0.27;
  const tableHeight = (landscape ? width : length) + 0.27;
  const unitsPerPixel = Math.max(tableWidth / availableWidth, tableHeight / availableHeight) / cameraZoom;
  const centerY = (top + bottom) / 2;
  // Orthographic framing fills the usable area without perspective shrinkage.
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
  camera.alpha = landscape ? 0 : -Math.PI / 2;
  camera.beta = 0.025;
  camera.radius = 2.5;
  cameraTarget = undefined;
  camera.orthoLeft = -bounds.width * unitsPerPixel / 2;
  camera.orthoRight = bounds.width * unitsPerPixel / 2;
  camera.orthoTop = centerY * unitsPerPixel;
  camera.orthoBottom = -(bounds.height - centerY) * unitsPerPixel;
}

const graphicsPresets: Record<string, { scale: number; pixels: number; shadowSize: number }> = {
  Low: { scale: 0.65, pixels: 2_100_000, shadowSize: 0 },
  Medium: { scale: 0.9, pixels: 4_200_000, shadowSize: 1024 },
  High: { scale: 2, pixels: 10_000_000, shadowSize: 2048 },
  Ultra: { scale: 3, pixels: 16_600_000, shadowSize: 4096 },
};
syncShadowList();

function resize() {
  updateStrokeDirection();
  if (!headlessGraphics && !canvas.hidden) {
    const { width, height } = canvas.getBoundingClientRect();
    if (width > 0 && height > 0) {
      const preset = graphicsPresets[graphicsLevel];
      const dpr = window.devicePixelRatio || 1;
      const requestedScale = graphicsLevel === 'Ultra' ? Math.max(2, dpr * 1.5)
        : graphicsLevel === 'High' ? Math.max(1.25, dpr) : dpr;
      const maxSize = engine.getCaps().maxTextureSize;
      // Bound framebuffer memory on high-DPI and large desktop displays.
      const scale = Math.min(requestedScale, preset.scale, Math.sqrt(preset.pixels / (width * height)), maxSize / Math.max(width, height));
      const level = 1 / scale;
      if (engine.getHardwareScalingLevel() !== level) engine.setHardwareScalingLevel(level);
      else engine.resize();
    }
  }
  fitOverheadCamera();
}
function applyGraphicsPreset() {
  if (stage) dressStage(stage);
  if (!headlessGraphics) {
    const { shadowSize } = graphicsPresets[graphicsLevel];
    scene.shadowsEnabled = shadowSize > 0;
    if (shadowSize) shadows.mapSize = Math.min(shadowSize, engine.getCaps().maxTextureSize);
    shadows.filteringQuality = graphicsLevel === 'Medium' ? ShadowGenerator.QUALITY_MEDIUM : ShadowGenerator.QUALITY_HIGH;
    // Without shadow maps the painted shade under the balls does all the work.
    shadow.alpha = shadowSize ? 0.78 : 1;
    showRelief();
  }
  resize();
}
/** A level picked in Settings during a match shows at once. */
function pickGraphics() {
  graphicsLevel = resolveGraphics(quality.value);
  frameGovernor = quality.value === 'Auto' ? createFrameGovernor(graphicsLevel) : undefined;
  applyGraphicsPreset();
}
quality.addEventListener('change', pickGraphics);
document.querySelector('#appSettingsReset')!.addEventListener('click', pickGraphics);
window.addEventListener('resize', resize);
// Phones report the new size a beat after they finish turning, and when the browser bars slide away.
window.addEventListener('orientationchange', () => { window.setTimeout(resize, 250); });
window.visualViewport?.addEventListener('resize', resize);
new ResizeObserver(resize).observe(canvas);
new ResizeObserver(fitOverheadCamera).observe(tvCanvas);
const controlsObserver = new ResizeObserver(fitOverheadCamera);
controlsObserver.observe(document.querySelector('header')!);
controlsObserver.observe(document.querySelector('footer')!);
if (cameraZoomEl) controlsObserver.observe(cameraZoomEl);
controlsObserver.observe(powerBar.element);
applyGraphicsPreset();

// Turning the phone swaps the whole HUD. Any drag under way is dropped, since its axis may have just turned
// with the screen, and the table is refitted; the match and the current aim stay exactly as they were.
function cancelGestures() {
  if (strokePointer !== undefined && stroke.hasPointerCapture(strokePointer)) stroke.releasePointerCapture(strokePointer);
  for (const element of [canvas, tvCanvas, fineAim]) {
    if (aimPointer !== undefined && element.hasPointerCapture(aimPointer)) element.releasePointerCapture(aimPointer);
  }
  aimPointer = undefined;
  fineAimHeld = false;
  stopFineAimStep();
  aimTargetPointer = undefined;
  movingCueBall = false;
  lastCueTap = 0;
  tableStroke = undefined;
  tablePointers.clear();
  pinch = undefined;
  clearStroke();
  endPanDrag();
}
// Every control waits for the finger on another one to lift. Android can take a touch away without a word (a swipe from the edge, a
// notification, a control switched off under the finger), and then all of them would wait for good.
window.addEventListener('pointerdown', event => {
  const holding = strokePointer !== undefined || aimPointer !== undefined || panDrag || pinch || tablePointers.size > 0;
  if (holding && firstFinger(event)) cancelGestures();
}, true);
onLayoutChange(layout => {
  cancelGestures();
  stage?.resetPan();
  // The 3D view pans by screen offset; fitOverheadCamera only clamps it there, so drop it too.
  if (!viewMode) camera.targetScreenOffset.set(0, 0);
  setMobileMenu(false);
  // Sideways there is no Details drawer: the slim header is the whole HUD.
  if (layout === 'phone-landscape' && !document.body.classList.contains('compact-hud')) setCompactHud(true);
  syncControlClasses();
  syncZoomPlacement();
  showScore();
  updateStrokeDirection();
  describeFineAim();
  reclampZoom();
  fitOverheadCamera();
  requestAnimationFrame(fitOverheadCamera);
});
installScreenChoice(
  select('screenOrientation'),
  document.querySelector<HTMLElement>('#orientationHint')!,
  document.querySelector<HTMLElement>('#orientationHintText')!,
  document.querySelector<HTMLButtonElement>('#dismissOrientationHint')!,
);

const tvPanel = document.querySelector<HTMLElement>('#tvControls')!;
function updateTvControls() {
  if (!tvEnabled) return;
  const busy = rolling || strike > 0 || !canControl();
  const context = [turn, placement, busy, finished, breaking].join(':');
  if (context !== tvContext) { remote.reset(Boolean(placement)); tvContext = context; }
  const labels = {
    place: [t('Place the cue ball'), t('↑ ↓ ← → Move ball · OK Keep position · Back Menu')],
    aim: [t('Aim your shot'), t('← → Aim · ↑ ↓ Fine aim · OK Set power · Back Menu')],
    pocket: [t('Call a pocket for the 8'), t('← → Choose pocket · OK Confirm · Back Aim')],
    power: [t('Set power, then shoot'), t('↑ ↓ Power · OK Shoot · Back Aim')],
  };
  const [title, help] = labels[remote.stage];
  const stepText = shotReplay ? t('Replay') : online.departureDeadline !== undefined ? t('Opponent left. Waiting for their timer.') : finished ? t('Game finished') : busy ? rolling || strike ? t('Balls in motion') : t('Waiting for opponent') : title;
  const helpText = shotReplay ? t('Skip replay') : finished || busy ? t('Back Menu') : remote.stage === 'pocket' ? help + ' · ' + pocketChoice.options[(calledPocket ?? 0) + 1].text
    : remote.stage === 'power' && duel && canArm(duel, 0) ? help + ' · ← → ' + (duel.armed ? t(powerNames[duel.armed]) : t('Pick a power')) : help;
  const powerText = Math.round(remote.power * 100) + '%';
  const presentation = [stepText, helpText, powerText].join('|');
  if (tvPresentation === presentation) return;
  tvPresentation = presentation;
  document.querySelector<HTMLElement>('#tvStep')!.textContent = stepText;
  document.querySelector<HTMLElement>('#tvHelp')!.textContent = helpText;
  document.querySelector<HTMLOutputElement>('#tvPower')!.value = powerText;
}
function applyTvMode() {
  document.body.classList.toggle('tv-mode', tvEnabled);
  document.body.classList.toggle('compatibility-table', webglUnavailable);
  tvPanel.hidden = !tvEnabled;
  syncTableSurface();
  tvContext = '';
  if (tvEnabled) {
    if (viewMode) viewToggle.click();
    if (!overhead) document.querySelector<HTMLButtonElement>('#camera')!.click();
    aimLocked = false;
    tableStroke = undefined;
    clearStroke();
    setTip(0, 0);
    setCameraZoom(1);
    updateTvControls();
  } else if (!rolling && !strike) showReadyStatus();
  requestAnimationFrame(fitOverheadCamera);
}
document.querySelector<HTMLButtonElement>('#tvMenu')!.onclick = () => setMobileMenu(true);
document.addEventListener('keydown', event => {
  if (!tvEnabled && !webglUnavailable) return;
  const key = remoteKey(event.key, event.keyCode);
  if (!key) return;
  const dialogs = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')];
  const dialog = endGameDialog.open ? endGameDialog : dialogs.find(d => d.classList.contains('modal-child')) ?? dialogs[dialogs.length - 1];
  if (!tvEnabled && !dialog) return;
  // Text fields keep normal typing and their platform's on-screen keyboard.
  if (dialog && event.target instanceof HTMLInputElement && !['range', 'checkbox', 'button'].includes(event.target.type) && event.key !== 'Escape' && key !== 'ok' && !['up', 'down'].includes(key) && event.keyCode !== 10009 && event.keyCode !== 461) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if ((key === 'ok' || key === 'back') && event.repeat) return;
  if (dialog) { navigateTvDialog(dialog, key); return; }
  if (shotReplay) {
    if (key === 'ok' || key === 'back') stopShotReplay();
    return;
  }
  if (finished && key !== 'back') { navigateTvControls(notice, key); return; }
  updateTvControls();
  if (key === 'back' && (rolling || strike || !canControl() || finished)) { setMobileMenu(true); return; }
  if (rolling || strike || !canControl() || finished) return;
  if (strokePointer !== undefined || aimPointer !== undefined) return;
  const stage = remote.stage;
  const needsPocket = needsCalledPocket();
  if (stage === 'place' && placement && ['left', 'right', 'up', 'down'].includes(key)) {
    const position = remotePlacement(balls, placement, key, camera.alpha, snooker);
    if (position) Object.assign(balls[0], position);
  } else if (stage === 'aim' && ['left', 'right', 'up', 'down'].includes(key)) {
    const angle = Math.atan2(aim.x, aim.z) + (key === 'left' ? -1 : key === 'right' ? 1 : (key === 'up' ? -0.1 : 0.1) * fineAimScale()) * Math.PI / 180;
    aim.set(Math.sin(angle), 0, Math.cos(angle));
  } else if (stage === 'pocket' && ['left', 'right', 'up', 'down'].includes(key)) {
    calledPocket = ((calledPocket ?? 0) + (key === 'left' || key === 'up' ? 5 : 1)) % 6;
  }
  if (stage === 'power' && duel && duelReady() && canArm(duel, 0) && (key === 'left' || key === 'right')) {
    // With a power charged, left and right walk through "none" and the three powers; up and down keep the strength.
    const choices = [undefined, ...shotPowers];
    const next = choices[(choices.indexOf(duel.armed) + (key === 'right' ? 1 : choices.length - 1)) % choices.length];
    if (next) armDuelPower(next); else { armPower(duel, 0, undefined); showPowers(); saveGame(); }
    updateTvControls();
    return;
  }
  const action = remote.press(key, needsPocket);
  if (remote.stage === 'pocket') calledPocket ??= 0;
  if (action === 'menu') setMobileMenu(true);
  if (action === 'shoot') { fire(remote.power); remote.reset(Boolean(placement)); }
  updateTvControls();
}, true);
applyTvMode();

let networkElapsed = 0, saveElapsed = 0;
let noticeKey = '';
let coinsBeforeMatch = careerProgress(currentGame()).coins;
let coinsShown = 0;
let coinBurstTimer: number | undefined;
let progression: Progression | undefined;
let progressionKey = '';
const notice = document.querySelector<HTMLElement>('#gameNotice')!;
const resultBackdrop = document.querySelector<HTMLElement>('#resultBackdrop')!;
const resultPlayers = document.querySelector<HTMLElement>('#resultPlayers')!;
const confetti = document.querySelector<HTMLElement>('#victoryConfetti')!;
let celebratedWin = false;
const cupShow = new CupShow(resultBackdrop);
function celebrateWin() {
  const grand = Boolean(duel) || mode.kind === 'computer' && winner === 0 && careerStage(mode.city, mode.stage, mode.game).final;
  celebrate(confetti, grand);
  sound.fanfare();
  haptic('win');
}
function summaryMode(): MatchSummary['mode'] {
  switch (mode.kind) {
    case 'computer': return 'career';
    case 'training': return mode.quick ? 'quick' : 'training';
    case 'challenge': return 'challenge';
    case 'daily': return 'daily';
    case 'online': return 'online';
    case 'rush': return 'rush';
    case 'showdown': return 'showdown';
    default: return onlineMode ? 'online' : 'casual';
  }
}
/**
 * The finished match as the person at this device played it, for recordMatch(). Only their own seat
 * counts: seat 0 against the computer and in challenges, their seat online. Hot-seat play reports
 * seat 0 with won: null, since nobody local can win or lose against themselves.
 */
function currentMatchSummary(): MatchSummary | undefined {
  if (!finished) return;
  const seat = localSeat();
  const hotSeat = !onlineMode && !versusComputer && !challengeMode();
  const computer = versusComputer && !onlineMode;
  return buildMatchSummary(matchStats, {
    // A drawn frame (no winner) is neither a win nor a loss; challenges always have a winner.
    matchId, game: currentGame(), mode: summaryMode(), won: hotSeat || winner === undefined && !challengeMode() ? null : winner === seat, vsComputer: computer, seat,
    ...(computer ? { difficulty: difficulties.indexOf(difficulty) } : {}),
    ...(challengeMode() ? { stars: winner === 0 ? challengeRating : 0 } : {}),
    ...(rush ? { score: rush.score } : {}),
  });
}
/**
 * The one place a finished match is noticed, whatever ended it: the last ball of a career series,
 * training or a challenge, an online result or forfeit, a conceded snooker frame, a challenge clock
 * running out. Every finish sets `finished`; the result card watches for it once the balls and any
 * replay have stopped, and calls this. Runs once per matchId on this page (a restored finished match
 * runs it again after a reload: recordMatch() recognises the id).
 */
function onMatchFinished() {
  if (!finished || finishedMatchId === matchId) return;
  // An online result is counted for the seat this device played; until that is known, it waits.
  if (onlineMode && onlineSeat() === undefined) return;
  finishedMatchId = matchId;
  closeVisit(matchStats);
  // Career losses in a row on this stage (ease-up.ts): two offer "Ease up" on the result card; a win clears them.
  if (mode.kind === 'computer' && winner !== undefined) recordStageResult(stageKey(mode.game, mode.city.id, mode.stage), matchId, winner === 0);
  const summary = currentMatchSummary();
  progression = undefined;
  if (!summary) return;
  let record: ReturnType<typeof recordMatch>;
  // Challenges and the Daily Table earn star XP only for stars that raised the player's best.
  // A Daily Table counts on its own date, whenever it was finished.
  try { record = recordMatch(summary, new Date(), { ...(challengeMode() ? { newStars: starsGained } : {}), ...(mode.kind === 'daily' ? { day: mode.date } : {}) }); }
  catch (error) { console.warn('CueMasters could not record this match.', error); return; }
  // A restored match that was already counted (same matchId) pays nothing and shows no progress.
  if (record.duplicate) return;
  // A finished match is progress worth keeping: copy it to the player's Play Games saved game (Android app only).
  requestCloudSave();
  // The result card says "New high score!" when this game beat the world's best, after a reload too.
  if (rush && record.newBests.some(best => best.key === 'bestRush')) {
    rush.newBest = true;
    saveGame();
  }
  if (record.coins > 0) {
    awardCoins(record.coins, summary.game);
    // Level-up coins are announced with the level-up, not in the match's coins-won roll.
    coinsBeforeMatch += record.coins;
  }
  progression = { matchId, record, xpAfter: profileSnapshot().xp };
}
/** Balls the seat still needed to win when the match ended, where that is a fair measure. */
function ballsLeftFor(seat: number) {
  const challenge = activeChallenge();
  if (challenge) return challenge.kind === 'clear' ? legalTargets().length : undefined;
  if (snooker || nineBall || !groups[seat]) return;
  return balls.filter((ball, index) => !ball.pocketed && groupOf(index) === groups[seat]).length + 1;
}
/** Three numbers of the person at this device, in one compact row: pots, pot % (the rack, in Pocket Rush) and the best run or break. */
function showResultStats(visible: boolean) {
  const row = document.querySelector<HTMLElement>('#noticeStats')!;
  row.hidden = !visible;
  if (!visible) return;
  const own = matchStats.seats[localSeat()];
  const items: [string, string][] = [
    [t('Pots'), String(own.pots)],
    rush ? [t('Rack'), String(rush.rack)] : [t('Pot %'), own.shots ? t('{percent}%', { percent: potPercent(own) }) : '–'],
    snooker ? [t('Best break'), String(own.highestBreak)] : [t('Best run'), String(own.longestRun)],
  ];
  row.replaceChildren(...items.map(([label, value]) => {
    const item = document.createElement('div');
    const term = document.createElement('dt');
    const amount = document.createElement('dd');
    term.textContent = label;
    amount.textContent = value;
    item.append(term, amount);
    return item;
  }));
}
/** The best five Pocket Rush scores on the result card, created the first time a game ends. */
let rushScoresList: HTMLElement | undefined;
/** Pocket Rush's result card: the score big, a new high score, three numbers and the world's top five. */
function showRushResult(visible: boolean) {
  if (!rush || !visible) {
    if (rushScoresList) rushScoresList.hidden = true;
    delete notice.dataset.mode;
    return;
  }
  notice.dataset.mode = 'rush';
  notice.dataset.outcome = 'win';
  document.querySelector<HTMLElement>('#noticeTitle')!.textContent = t('Game over · {score} points', { score: formatScore(rush.score) });
  const cheer = document.querySelector<HTMLElement>('#noticeCheer')!;
  cheer.hidden = !rush.newBest;
  cheer.textContent = t('New high score!');
  document.querySelector<HTMLElement>('#noticeDetail')!.hidden = true;
  showResultStats(true);
  const circuitButton = document.querySelector<HTMLButtonElement>('#noticeCircuit')!;
  circuitButton.hidden = false;
  circuitButton.classList.remove('ui-button--primary');
  circuitButton.textContent = t('Return to games');
  const retry = document.querySelector<HTMLButtonElement>('#noticeRetry')!;
  retry.hidden = false;
  retry.classList.add('ui-button--primary');
  retry.textContent = t('Play again');
  if (!rushScoresList) {
    rushScoresList = document.createElement('div');
    rushScoresList.className = 'result-rush-best';
    document.querySelector('#noticeStats')!.after(rushScoresList);
  }
  const scores = profileSnapshot().games.pool.rushScores;
  const place = scorePlace(scores, rush.score);
  const heading = document.createElement('span');
  heading.className = 'result-rush-heading';
  heading.id = 'noticeRushHeading';
  heading.textContent = t('Top scores');
  const list = document.createElement('ol');
  list.setAttribute('aria-labelledby', heading.id);
  list.replaceChildren(...scores.map((value, index) => {
    const item = document.createElement('li');
    if (index + 1 === place) {
      item.dataset.current = '';
      item.setAttribute('aria-current', 'true');
    }
    const rank = document.createElement('span');
    rank.className = 'result-rush-place';
    rank.textContent = String(index + 1);
    const amount = document.createElement('span');
    amount.className = 'result-rush-score';
    amount.textContent = formatScore(value);
    item.append(rank, amount);
    return item;
  }));
  rushScoresList.replaceChildren(heading, list);
  rushScoresList.hidden = !scores.length;
}
/** What the result card says about a duel: what the stars were for, or how close it was. */
function duelLine(state: ShowdownState) {
  if (winner !== 0) return t('{player} had {health} health left. Charge a power and try again.', { player: bossName(), health: state.health[1] });
  const stars = showdownStars(state);
  return stars === 3 ? t('Perfect! Three stars.') : stars === 2 ? t('Pot four in one visit as well for the third star.')
    : t('Win with 50 health left for a second star.');
}
/** A career final won: the city celebrates first. True while the result card has to wait for it. */
function cupMoment() {
  if (!finished || mode.kind !== 'computer' || winner !== 0 || !careerStage(mode.city, mode.stage, mode.game).final) {
    cupShow.end();
    return false;
  }
  // A result restored after a reload has no progress to show (onMatchFinished): its city is a background only.
  if (cupShow.begin(matchId, mode.city, { level: tvEnabled ? 'Low' : graphicsLevel, auto: quality.value === 'Auto' }, Boolean(progression)) && cupShow.alone) {
    celebratedWin = true;
    celebrateWin();
  }
  return cupShow.alone;
}
function updateGameNotice() {
  if (shotReplay) return;
  if (finished) onMatchFinished();
  if (cupMoment()) return;
  const kind = finished ? 'win' : '';
  const winningPlayer = winner ?? (scores[0] === scores[1] ? undefined : scores[0] > scores[1] ? 0 : 1);
  // A loss the player takes alone: to the computer, or a failed challenge.
  const humanLost = kind === 'win' && (versusComputer && !onlineMode || challengeMode()) && winner !== undefined && winner !== 0;
  const names = [playerName(0), playerName(1)];
  const avatars = [0, 1].map(seat => duel && seat === 1 ? 'boss' + duel.boss : seatAvatar(seat));
  const key = JSON.stringify([kind, winningPlayer, wonByForfeit, onlineMode, online.active, online.seat, names, avatars, document.documentElement.lang, circuitMessage, matchId, rush?.score, rush?.newBest]);
  if (key === noticeKey) return;
  noticeKey = key;
  resultBackdrop.hidden = notice.hidden = !kind;
  document.body.classList.toggle('results-visible', Boolean(kind));
  // The progression section plays once per match; other redraws of the card leave it running.
  const progressKey = kind && progression ? progression.matchId + document.documentElement.lang : '';
  if (progressKey !== progressionKey) {
    progressionKey = progressKey;
    showProgression(progressKey ? progression : undefined);
  }
  if (kind === 'win') {
    // Pocket Rush, a challenge and the Daily Table are played alone: one portrait, nobody beaten.
    resultPlayers.replaceChildren(...(rush || challengeMode() ? names.slice(0, 1) : names).map((name, seat) => {
      const player = document.createElement('div');
      player.className = 'result-player';
      player.innerHTML = '<span class="result-portrait"><span class="result-rays"></span>' + seatMarkup(seat, 'result') + '</span>';
      const label = document.createElement('span');
      label.textContent = name;
      player.append(label);
      if (seat === winningPlayer) {
        player.classList.add('is-winner');
        player.querySelector('.result-portrait')!.insertAdjacentHTML('afterbegin',
          '<span class="result-crown">' + art('crown', '0 0 48 34') + '</span>');
      } else if (winningPlayer !== undefined) player.classList.add('is-runner-up');
      return player;
    }));
  }
  if (rush && kind === 'win') {
    // A Pocket Rush ends without a loser: the fanfare is for a new high score.
    if (!celebratedWin && rush.newBest) celebrateWin();
    celebratedWin = true;
  } else if (kind === 'win' && winningPlayer !== undefined && (!isTournament() || winningPlayer === 0) && !humanLost && !celebratedWin) {
    celebratedWin = true;
    celebrateWin();
  } else if (humanLost && !celebratedWin) {
    // The loss moment: a gentle sting and the best thing the match said about the player.
    celebratedWin = true;
    sound.lossSting();
  } else if (kind !== 'win') {
    celebratedWin = false;
    stopCelebration(confetti);
  }
  // Coins won in this match roll up on the result card; a restored result has already been paid.
  const reward = document.querySelector<HTMLElement>('#noticeReward')!;
  const coinsNow = careerProgress(currentGame()).coins;
  if (kind !== 'win') {
    coinsBeforeMatch = coinsNow;
    coinsShown = 0;
    reward.hidden = true;
    window.clearTimeout(coinBurstTimer);
  } else if (coinsNow - coinsBeforeMatch !== coinsShown) {
    coinsShown = coinsNow - coinsBeforeMatch;
    reward.hidden = coinsShown <= 0;
    window.clearTimeout(coinBurstTimer);
    if (coinsShown > 0) {
      const counter = document.querySelector<HTMLElement>('#noticeCoins')!, won = coinsShown;
      counter.textContent = '+0';
      // Let the card settle before measuring, then fly the coins in; the count (and its coin chime) starts as they land.
      coinBurstTimer = window.setTimeout(() => {
        const portrait = resultPlayers.querySelector<HTMLElement>('.result-player.is-winner .result-portrait') ?? notice;
        const lands = coinBurst(confetti, portrait.getBoundingClientRect(), counter.getBoundingClientRect(), coinCount(won, document.documentElement.dataset.fx));
        coinBurstTimer = window.setTimeout(() => countUp(counter, 0, won), lands);
      }, 260);
    }
  }
  const rematch = document.querySelector<HTMLButtonElement>('#noticeRematch')!;
  const circuitButton = document.querySelector<HTMLButtonElement>('#noticeCircuit')!;
  circuitButton.hidden = kind !== 'win' || !isTournament();
  circuitButton.textContent = t(mode.kind === 'challenge' ? 'Return to challenges' : mode.kind === 'daily' ? 'Return to games' : duel ? 'All bosses' : mode.kind === 'computer' && careerCityStatus(mode.city, careerProgress(mode.game), mode.game) !== 'Completed' ? 'Return to games' : 'Return to cities');
  const retry = document.querySelector<HTMLButtonElement>('#noticeRetry')!;
  retry.hidden = kind !== 'win' || (mode.kind !== 'computer' && !challengeMode() && !duel) || (mode.kind === 'computer' && winner === 0);
  // Another go at the Daily Table is practice: the day's first result stands.
  retry.textContent = t(mode.kind === 'daily' ? 'Play again' : (mode.kind === 'challenge' || duel) && winner === 0 ? 'Replay' : 'Try again');
  // Lost this career game twice in a row: offer the same game against a computer one step weaker.
  document.querySelector<HTMLButtonElement>('#noticeEaseUp')!.hidden = kind !== 'win' || mode.kind !== 'computer' || winner !== 1
    || !canEaseUp(stageLosses(stageKey(mode.game, mode.city.id, mode.stage)), careerDifficulty(mode.city, mode.stage));
  const share = document.querySelector<HTMLButtonElement>('#noticeShare')!;
  share.hidden = kind !== 'win' || mode.kind !== 'daily';
  share.textContent = t('Share result');
  const next = document.querySelector<HTMLButtonElement>('#noticeNext')!;
  next.hidden = kind !== 'win' || (duel ? nextBoss() : nextCareerStage()) < 0;
  next.textContent = t(duel ? 'Next boss' : 'Next game');
  const progress = kind === 'win' && mode.kind === 'computer' && winner === 0 ? careerProgress(mode.game) : undefined;
  document.querySelector<HTMLButtonElement>('#noticeShop')!.hidden = !progress ||
    !careerCues.some(cue => !progress.owned.includes(cue.id) && cue.price <= worldCoins());
  rematch.hidden = isTournament() || kind !== 'win' || wonByForfeit || onlineMode && online.seat !== 0;
  rematch.disabled = onlineMode && !online.active;
  const activeNow = activeChallenge();
  // The Daily Table shows this attempt's stars; a challenge falls back to its best once restored.
  const rating = kind === 'win' && duel && winner === 0 ? showdownStars(duel) : kind === 'win' && activeNow && winner === 0 ? challengeRating || (mode.kind === 'daily' ? 0 : challengeStars(activeNow)) : 0;
  const stars = document.querySelector<HTMLElement>('#noticeStars')!;
  stars.hidden = !rating;
  stars.innerHTML = [1, 2, 3].map(place => star(place <= rating)).join('');
  stars.setAttribute('aria-label', t('{count} of 3 stars', { count: rating }));
  const wonFinal = kind === 'win' && mode.kind === 'computer' && winner === 0 && careerStage(mode.city, mode.stage, mode.game).final;
  document.querySelector<HTMLElement>('#noticeTrophy')!.hidden = !wonFinal;
  notice.dataset.outcome = !kind ? '' : isTournament() || humanLost ? winner === 0 ? 'win' : 'loss' : 'win';
  const cheer = document.querySelector<HTMLElement>('#noticeCheer')!;
  cheer.hidden = !humanLost;
  if (humanLost) {
    const line = lossLine(matchStats.seats[localSeat()], { snooker, ballsLeft: ballsLeftFor(localSeat()) });
    cheer.textContent = t(line.message, line.values);
  }
  showResultStats(kind === 'win' && (versusComputer || onlineMode || challengeMode()));
  document.querySelector<HTMLElement>('#noticeTitle')!.textContent = mode.kind === 'daily' ? t(winner === 0 ? 'Table cleared' : 'Not this time')
    : mode.kind === 'challenge' ? t(winner === 0 ? 'Challenge completed' : 'Challenge failed')
    : duel ? winner === 0 ? t('Knockout!') : t('{champion} wins the duel', { champion: bossName() })
    : mode.kind === 'computer' ? careerStage(mode.city, mode.stage, mode.game).final && winner !== undefined
      ? winner === 0 ? t('Champion of {city}!', { city: t(mode.city.name) }) : t('{champion} keeps the title', { champion: playerName(1) })
      : t(winner === undefined ? 'Match drawn' : winner === 0 ? 'Game cleared' : 'Game failed')
    : winningPlayer === undefined ? t('Match drawn') : t('{player} wins!', { player: playerName(winningPlayer) });
  // One line at most, and only when it says something the title does not. After a loss the cheer is that line,
  // unless the result itself has news (a duel's health, a ranked match's rating).
  const detail = document.querySelector<HTMLElement>('#noticeDetail')!;
  detail.textContent = duel ? duelLine(duel)
    : isTournament() ? humanLost && mode.kind !== 'daily' ? '' : circuitMessage || (mode.kind === 'online' ? t('Saving tournament result…') : '')
    : wonByForfeit ? t('Your opponent left and their timer expired.')
    : onlineMode && online.seat !== 0 ? t('What a game! Waiting for the host to start the next round.') : '';
  detail.hidden = !detail.textContent;
  // The way forward is the one brass key: the next game once this one is won, otherwise the first key shown.
  const keys = [next, rematch, retry, circuitButton].filter(button => !button.hidden);
  for (const button of [next, rematch, retry, circuitButton]) button.classList.toggle('ui-button--primary', button === keys[0]);
  showRushResult(Boolean(kind));
}
// Pocket Rush's multipliers: a small chip on the rail beside each pocket, placed every frame like the
// ball-in-hand marker, so it follows every view, zoom, pan and the table turned for a sideways phone.
const rushPockets = document.createElement('div');
rushPockets.className = 'rush-pockets';
rushPockets.setAttribute('role', 'list');
rushPockets.hidden = true;
const rushChips = pockets.map(() => {
  const chip = document.createElement('span');
  chip.className = 'rush-pocket';
  chip.setAttribute('role', 'listitem');
  return chip;
});
rushPockets.append(...rushChips);
document.body.append(rushPockets);
const pocketNames = ['Head · left', 'Middle · left', 'Foot · left', 'Head · right', 'Middle · right', 'Foot · right'];
let rushChipsKey = '';
function updateRushPockets(hidden: boolean) {
  if (rushPockets.hidden !== hidden) rushPockets.hidden = hidden;
  if (hidden || !rush) return;
  const key = rush.multipliers.join() + document.documentElement.lang;
  if (key !== rushChipsKey) {
    rushChipsKey = key;
    rushPockets.setAttribute('aria-label', t('Pocket multipliers'));
    rushChips.forEach((chip, index) => {
      const multiplier = rush!.multipliers[index];
      chip.textContent = '×' + multiplier;
      chip.dataset.multiplier = String(multiplier);
      chip.setAttribute('aria-label', t('{pocket}: ×{multiplier}', { pocket: t(pocketNames[index]), multiplier }));
    });
  }
  // Every point is read before any chip moves, so one frame forces at most one layout, not one per chip.
  const bounds = activeTableCanvas().getBoundingClientRect();
  // A little outside the pocket, on the rail, so the chip never hides a ball dropping in.
  const points = pockets.map(pocket => tableScreenPoint(pocket.x + Math.sign(pocket.x) * 0.04, pocket.z + Math.sign(pocket.z) * 0.04, railTop, bounds));
  points.forEach((point, index) => {
    const chip = rushChips[index];
    if (chip.hidden !== !point) chip.hidden = !point;
    if (!point) return;
    const left = Math.round(point.x) + 'px', top = Math.round(point.y) + 'px';
    if (chip.style.left !== left) chip.style.left = left;
    if (chip.style.top !== top) chip.style.top = top;
  });
}
runMatchLoop(engine, (elapsed, graphics) => {
  peopleAtTable(!finished || Boolean(shotReplay));
  if (spaceCharge !== undefined) {
    if (!canUseSpaceShot()) clearStroke();
    else if (typeof spaceCharge === 'number') updateSpaceCharge(spaceCharge);
  }
  const dt = Math.min(elapsed / 1000, 0.05);
  // On Auto, ease the picture down a level when the device cannot keep up with it.
  // Frames that are partly spent on thinking, or drawn without the graphics chip or behind a cup-winning city, say nothing about it.
  const steppedLevel = !document.hidden && graphics && !cpuPlan && !potSearch && !cupShow.covers ? frameGovernor?.sample(elapsed) : undefined;
  if (steppedLevel) {
    graphicsLevel = steppedLevel;
    setGraphicsFeel(steppedLevel);
    applyGraphicsPreset();
  }
  if (shotReplay && replayMotion.matches) stopShotReplay();
  const replayFrame = shotReplay?.advance(dt);
  if (shotReplay && !replayFrame) stopShotReplay();
  if (pendingSnookerConcession && !shotReplay && !document.querySelector('dialog[open]')) {
    pendingSnookerConcession = false;
    snookerConcessionDialog.showModal();
  }
  updateTvControls();
  updateGameNotice();
  refreshWorldButtons();
  const clock = document.querySelector<HTMLElement>('#shotClock')!;
  const timed = activeChallenge()?.timeLimit;
  clock.hidden = !onlineMode && !timed;
  if (timed && !onlineMode) {
    if (challengeClockRunning && !finished && !shotReplay && !tableCovered && !document.querySelector('dialog[open]') && !isWorldGateOpen()) challengeTime += dt;
    const left = Math.max(0, timed - challengeTime);
    if (!left && !finished && !rolling && !strike) failTimedChallenge();
  }
  const departureTime = online.departureDeadline === undefined ? undefined : Math.max(0, online.departureDeadline - performance.now());
  clock.textContent = departureTime !== undefined ? Math.ceil(departureTime / 1000) + 's' : finished ? t('Finished') : !online.active ? t('Paused') : rolling || strike ? t('In motion') : Math.ceil(online.remainingMs() / 1000) + 's';
  clock.classList.toggle('urgent', departureTime !== undefined ? departureTime <= 10000 : online.active && !rolling && !strike && online.remainingMs() <= 10000);
  if (timed && !onlineMode) {
    const left = Math.max(0, timed - challengeTime);
    clock.textContent = finished ? t('Finished') : Math.ceil(left) + 's';
    clock.classList.toggle('urgent', !finished && left <= 10);
  }
  const ringClock = onlineMode && online.active && !rolling && !strike && !finished && departureTime === undefined ? { left: online.remainingMs(), total: onlineTurnMs }
    : timed && !onlineMode && !finished ? { left: Math.max(0, timed - challengeTime), total: timed } : undefined;
  const ring = turnRing(ringClock);
  if (ring.key !== lastRingKey) {
    lastRingKey = ring.key;
    score.style.setProperty('--turn-left', ring.fraction.toFixed(3));
    score.dataset.clock = ring.urgency;
  }
  const callEligible = !finished && !rolling && !strike && !shotReplay && needsCalledPocket();
  const showPocketPicker = callEligible && canControl() && !tvEnabled && calledPocket === undefined;
  if (showPocketPicker && callPocket.hidden) setPocketPickerOpen(true);
  callPocket.hidden = !showPocketPicker;
  pocketChoice.value = calledPocket === undefined ? '' : String(calledPocket);
  pocketSelectors.forEach((mesh, index) => {
    mesh.setEnabled(callEligible && canControl() && !viewMode);
    pocketCallRings[index].isVisible = callEligible && index !== calledPocket;
  });
  const selectedPocket = callEligible && calledPocket !== undefined ? pockets[calledPocket] : undefined;
  calledPocketRing.isVisible = Boolean(selectedPocket);
  if (selectedPocket) {
    const scale = (pocketMouthRadius(selectedPocket) + 0.003) / calledPocketRingRadius;
    calledPocketRing.position.set(selectedPocket.x, railTop + calledPocketBorderWidth / 2, selectedPocket.z);
    calledPocketRing.scaling.set(scale, 1, scale);
  }
  stroke.disabled = rolling || strike > 0 || !canControl() || finished;
  tip.disabled = stroke.disabled;
  updateMagic(dt);
  if (tip.disabled && spinDialog.open) spinDialog.close();
  lockButton.disabled = stroke.disabled || viewMode;
  fineAim.disabled = !canFineAim();
  // A control that is switched off never hears its finger lift.
  if (stroke.disabled && strokePointer !== undefined || fineAim.disabled && fineAimHeld) cancelGestures();
  lockButton.setAttribute('aria-label', aimLocked ? t('Unlock aim') : t('Lock aim'));
  lockButton.setAttribute('aria-pressed', String(aimLocked));
  document.querySelector<HTMLButtonElement>('#reset')!.disabled = isTournament() || onlineMode && (online.seat !== 0 || !online.active);
  const authoritative = !onlineMode || online.active && online.seat === 0;
  const cueBall = balls[0];
  // Online against a house player, this device is the host and plays their shots for them.
  const autopilot = onlineMode && online.active && online.seat === 0 ? online.autopilot : undefined;
  const cpuTurn = (versusComputer && !onlineMode || autopilot) && turn === 1 && !finished && !rolling && !strike && !shotReplay
    && (autopilot ? online.remainingMs() > 0 && matchIntro.hidden : !settings.open && !endGameDialog.open && !snookerConcessionDialog.open && !isWorldGateOpen() && matchIntro.hidden && !tableCovered);
  if (autopilot && !cpuTurn) autopilotWaiting = false;
  if (cpuTurn && autopilot && !autopilotWaiting) {
    // Each visit to the table starts with the player studying it for a moment, as long as their style does.
    autopilotWaiting = true;
    cpuSweep = cpuPlan = undefined;
    cpuWait = autopilot.tempo * (0.7 + Math.random() * 0.6);
  }
  // Sent away from the table, the computer starts thinking afresh when it is back.
  if (!cpuTurn) cpuPlan = undefined;
  if (cpuTurn) {
    cpuWait -= dt;
    if (cpuWait <= 0.7) armBoss();
    // It thinks during its pause, so most shots are ready by the time it would play them.
    if (cpuWait <= 0.7 && !cpuSweep && !cpuPlan) {
      const level = autopilot ? autopilot.difficulty as Difficulty : difficulty;
      const state = duel, table = balls.map(ball => ({ ...ball })), legal = legalTargets(), nine = nineBall;
      cpuPlan = thinkInSlices<PlannedShot | undefined>(pace => planShot(table, legal, level, Math.random, nine,
        state && bossRules(state), pace), longestThought);
    }
    if (cpuPlan?.advance(thinkingTime(dt)) && cpuWait <= 0) {
      const boss = duel && bossHand(duel);
      let shot = cpuPlan.answer;
      cpuPlan = undefined;
      if (shot && boss) {
        // Every boss has a hand of their own: how hard they hit and how steady they are, steadier in a last stand.
        shot = { ...shot, angle: shot.angle + boss.wobble * (Math.random() * 2 - 1), power: Math.min(1, Math.max(minimumShotPower, shot.power * boss.pace)) };
      }
      if (shot && autopilot) {
        // Personality: powerhouses hit harder, gamblers and rookies wobble more on the aim.
        const wobble = (autopilot.aim - 1) * 0.012 * (Math.random() * 2 - 1);
        shot = { ...shot, angle: shot.angle + wobble, power: Math.min(0.97, Math.max(minimumShotPower, shot.power * autopilot.power)) };
      }
      if (shot) {
        if (needsCalledPocket()) {
          calledPocket = shot.pocket ?? pockets.reduce((best, p, index) => Math.hypot(p.x - balls[8].x, p.z - balls[8].z) < Math.hypot(pockets[best].x - balls[8].x, pockets[best].z - balls[8].z) ? index : best, 0);
        }
        setTip(0, 0);
        const from = Math.atan2(aim.x, aim.z);
        // The shorter way round, so the cue never swings the long way past the shot.
        const swing = Math.atan2(Math.sin(shot.angle - from), Math.cos(shot.angle - from));
        // Bigger swings and harder thinking (stronger players, positional or safety play) take longer.
        const thought = difficulties.indexOf(difficulty) * 0.04 + (shot.pocket === undefined ? 0.1 : 0);
        cpuSweep = { from, swing, time: 0, duration: Math.min(1.1, 0.5 + 0.35 * Math.abs(swing) / Math.PI + thought), shot };
      }
    }
    if (cpuSweep) {
      cpuSweep.time += dt;
      const progress = Math.min(1, cpuSweep.time / cpuSweep.duration);
      const eased = progress < 0.5 ? 2 * progress * progress : 1 - (-2 * progress + 2) ** 2 / 2;
      const angle = progress >= 1 ? cpuSweep.shot.angle : cpuSweep.from + cpuSweep.swing * eased;
      aim.set(Math.sin(angle), 0, Math.cos(angle));
      if (progress >= 1) {
        const { power } = cpuSweep.shot;
        cpuSweep = undefined;
        fire(power);
      }
    }
  }
  // Once the player is on the way out the table stands still as it was saved, so a shot is finished and paid for once.
  if (strike && authoritative && !returningHome) {
    strike = Math.max(0, strike - dt);
    if (!strike) {
      const shot = strokeAt(shotPower);
      strikeBall(cueBall, shot.x, shot.z, shot.speed, shot.tipX, shot.tipY, shot.limit);
      const power = duel?.armed ?? (shot.table?.magnet ? 'magnet' : undefined);
      if (power && power !== 'shockwave') {
        stage?.burst(power, cueBall.x, cueBall.z, powerColors[power]);
        sound.fx(power);
      }
      sound.queue('cue', shot.speed);
      shotRecording?.capture(0, balls, new Map());
      if (resetSpinAfterShot) setTip(0, 0);
      rolling = true;
      setStatus();
    }
  }
  const timeScale = updateSlowMotion(dt);
  updatePocketDrops(dt * timeScale);
  if (rolling && authoritative && !returningHome) {
    accumulator += dt * timeScale;
    const power = tablePower();
    while (accumulator >= fixedStep) {
      const contact = step(balls, fixedStep, shotSound, trackShotRail, trackShotContact, trackShotJaw, power);
      firstContact ??= contact;
      if (duel) runDuelEffects(contact);
      accumulator -= fixedStep;
    }
    if (shotRecording) shotRecording.capture(dt * timeScale, balls, pocketPoses());
    if (!balls.some(isMoving) && !pocketDrops.size) {
      rolling = false;
      accumulator = 0;
      finishShot();
    }
  }
  const displayFrame = replayFrame ?? shotReplay?.advance(0);
  const displayBalls = displayFrame?.balls ?? balls;
  const displayRolling = rolling || Boolean(displayFrame);
  const dropPoses = displayFrame?.drops ?? pocketPoses();
  if (!uses2dTable() && graphics) graphics = sceneDressed();
  // Back in the top view before anything was painted: the next visit starts over.
  else if (dressing && !reflections) { dressing = 0; uncoverScene(); }
  if (!uses2dTable() && graphics) {
    displayBalls.forEach((ball, index) => {
      const mesh = ballMeshes[index];
      if (ball.orientation) {
        ballRotation.copyFromFloats(...ball.orientation);
        ballRotation.multiplyToRef(ballTextureRotation, mesh.rotationQuaternion!);
      } else mesh.rotationQuaternion!.copyFrom(ballTextureRotation);
      const drop = dropPoses.get(index);
      mesh.position.set(drop?.x ?? ball.x, drop?.y ?? radius, drop?.z ?? ball.z);
      mesh.isVisible = !ball.pocketed || Boolean(drop);
      mesh.visibility = drop?.opacity ?? 1;
      contacts[index].position.set(ball.x, 0.0008, ball.z);
      contacts[index].isVisible = !ball.pocketed;
    });
    aimLine.isVisible = guidesEnabled && !displayRolling && !strike && !movingCueBall && !finished;
    cue.setEnabled(!displayRolling && !movingCueBall && !finished);
    objectGuide.isVisible = ghostBall.isVisible = pocketGuide.isVisible = false;
    drawForecast(displayRolling ? undefined : forecast);
    if (!displayRolling) {
      const origin = new Vector3(cueBall.x, radius, cueBall.z);
      const pose = cuePose(balls, aim.x, aim.z, tipX, tipY, strike * shotPower * 0.9 + pull * 0.16);
      cue.position.set(pose.center.x, pose.center.y, pose.center.z);
      const direction = new Vector3(pose.direction.x, pose.direction.y, pose.direction.z);
      const rotationAxis = Vector3.Cross(Vector3.Up(), direction).normalize();
      cue.rotationQuaternion = Quaternion.RotationAxis(rotationAxis, Math.acos(direction.y));
      // The same stroke as the top view's guide: side spin curves the way to the first ball.
      const guide = traceShot(balls, aim.x, aim.z, tipX, pull > 0.08 ? pull : undefined);
      const start = { x: origin.x + aim.x * radius, z: origin.z + aim.z * radius };
      MeshBuilder.CreateLines('aim guide', { points: evenPath([start, ...(guide.cuePath?.slice(1) ?? [guide.impact])], aimLinePoints).map(point => new Vector3(point.x, radius, point.z)), instance: aimLine });
      if (aimLine.isVisible && guide.objectStart && guide.objectEnd) {
        ghostBall.isVisible = true;
        objectGuide.isVisible = Boolean(guide.arrow);
        ghostBall.position.set(guide.impact.x, 0.004, guide.impact.z);
        if (guide.arrow) MeshBuilder.CreateDashedLines('object ball path', {points: guide.arrow.map(point => new Vector3(point.x, radius, point.z)), instance: objectGuide});
        if (guide.pocket) {
          pocketGuide.isVisible = true;
          pocketGuide.position.set(guide.pocket.x, 0.035, guide.pocket.z);
          pocketGuide.scaling.setAll((pocketMouthRadius(guide.pocket) + 0.01) / 0.08);
        }
      }
    }
    if (cameraTarget !== undefined) {
      camera.beta += (cameraTarget - camera.beta) * Math.min(dt * 7, 1);
      if (Math.abs(cameraTarget - camera.beta) < 0.003) cameraTarget = undefined;
    }
  }
  sound.updateMotion(balls);
  sound.flush();
  updateSession(dt);
  if (uses2dTable()) stage?.draw({
    balls: displayBalls, pocketDrops: dropPoses, aim, rolling: displayRolling, finished,
    placement: Boolean(placement) && !displayFrame, guides: guidesEnabled,
    callEligible: callEligible && canControl(), calledPocket, pocketNumbers: tvEnabled, legal: guidesEnabled ? aimLegal : undefined, snooker,
    tableStyle: select('tableStyle').value, venue, cueStyle: select('cueStyle').value,
    pull: strike ? strike * shotPower * 5 : tvEnabled ? remote.stage === 'power' ? remote.power : 0 : pull, side: tipX,
    specials: duel?.specials, armed: duel?.armed ?? (tablePower()?.magnet ? 'magnet' : undefined), forecast,
  });
  else if (graphics && !cupShow.covers) scene.render();
  ballHand.hidden = !placement || finished || displayRolling || strike > 0;
  if (!ballHand.hidden) {
    const point = tableScreenPoint(balls[0].x, balls[0].z, radius * 2);
    if (!point) ballHand.hidden = true;
    else {
      ballHand.style.left = point.x + 'px';
      ballHand.style.top = point.y + 'px';
    }
  }
  updateRushPockets(!rush || finished || Boolean(displayFrame));
  powerBar.update(finished ? undefined : duel, duelReady());
  placeSpecialMarks(uses2dTable() || finished || displayFrame ? undefined : duel, ball => tableScreenPoint(balls[ball].x, balls[ball].z, radius * 2), ball => !balls[ball].pocketed);
  coach.frame({
    enabled: !tvEnabled && !onlineMode, canAct: canControl() && !finished, moving: rolling || strike > 0,
    blocked: Boolean(shotReplay) || viewMode || magicWand.isOpen() || !matchIntro.hidden || !notice.hidden || Boolean(document.querySelector('dialog[open]')) || isWorldGateOpen(),
    game: currentGame(), challenge: challengeMode() || mode.kind === 'rush' || duelMode(), versusComputer, finished,
    ballInHand: placement === 'foul', callEight: callEligible && calledPocket === undefined, cueBallPocketed: balls[0].pocketed,
    firstContact, targets: shotTargets, groups, control: spaceCharge !== undefined ? 'space' : strokeVertical() ? 'rail' : 'bar',
  });
});
/** Where a point on the table is on screen, in page pixels; nothing when it is behind the 3D camera. */
function tableScreenPoint(x: number, z: number, height: number, bounds = activeTableCanvas().getBoundingClientRect()) {
  if (uses2dTable()) {
    if (!stage) return;
    const point = stage.project(x, z);
    return { x: bounds.left + point.x, y: bounds.top + point.y };
  }
  const point = Vector3.Project(new Vector3(x, height, z), Matrix.Identity(), scene.getTransformMatrix(),
    camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()));
  if (point.z < 0 || point.z > 1) return;
  return { x: bounds.left + point.x * bounds.width / engine.getRenderWidth(), y: bounds.top + point.y * bounds.height / engine.getRenderHeight() };
}

function updateSession(dt: number) {
  networkElapsed += dt;
  saveElapsed += dt;
  if (networkElapsed >= 0.05) {
    networkElapsed = 0;
    if (onlineMode && online.active) {
      if (online.seat === 0) online.send({ type: 'state', state: gameState() });
      else if (canControl() && !rolling && !strike) online.send({ type: 'input', input: { action: 'aim', aim: [aim.x, aim.z], tip: [tipX, tipY], position: [balls[0].x, balls[0].z], calledPocket } });
    }
  }
  if (saveElapsed >= 0.5) { saveElapsed = 0; saveGame(); }
}

/** Settles when the table can be drawn: at once from above, in 3D when its shaders and textures are in. The loading screen waits for it. */
export const tableReady: Promise<void> = uses2dTable() ? Promise.resolve() : scene.whenReadyAsync();
