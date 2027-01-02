// SPDX-License-Identifier: MPL-2.0
/**
 * Buttons for a tool whose picture is a view a person moves: a map that pans and zooms.
 *
 * The tool says what each button does (`ViewVerbs`), and the stage kit draws them at
 * screen size beside the picture, at the foot of a phone within reach of a thumb. A
 * dragged map needs these as well as fingers: not everyone can drag or pinch.
 *
 * Location is read here and not in the tool. It is asked for only when the button is
 * pressed, and the tool is handed a rounded position, because a tool keeps its place in
 * an input, and inputs travel in saved work and links.
 */
import { t } from '../i18n.ts';
import type { StageKitGroup, StageKitPort } from './stage-kit.ts';

/** What the tool can do. A verb it leaves out draws no button. */
export interface ViewVerbs {
  /** Multiply the zoom about the middle of the view. */
  zoom(factor: number): void;
  /** Move the view by a share of its own size: (0.25, 0) looks a quarter further right. */
  pan(x: number, y: number): void;
  reset(): void;
  /** Replay a moving view at the saved framing. */
  playMotion?(): void;
  /** Go to a place, in degrees rounded to `PLACE_DECIMALS`. */
  goTo?(latitude: number, longitude: number): void;
}

export interface ViewControlsOptions {
  /** The phone's settings panel, when there is one to fold away. */
  sheet?: { folded(): boolean; fold(folded: boolean): void } | null;
  geolocation?: Pick<Geolocation, 'getCurrentPosition'> | null;
}

/** Three decimals of a degree: a place within about 100 m, not a front door. */
export const PLACE_DECIMALS = 3;
const ZOOM_STEP = 1.6;
const PAN_STEP = 0.25;

const rounded = (degrees: number): number => Number(degrees.toFixed(PLACE_DECIMALS));

/**
 * The browser's location service, or null where asking cannot work: no service, a server
 * whose headers turn it off (Chromium says so up front), or the native apps, which do not
 * declare the permission.
 */
export function placeService(win: Window & typeof globalThis = window): Geolocation | null {
  const policy = (win.document as Document & { featurePolicy?: { allowsFeature(name: string): boolean } }).featurePolicy;
  if (!win.isSecureContext || '__TAURI_INTERNALS__' in win || policy?.allowsFeature('geolocation') === false) return null;
  return win.navigator.geolocation ?? null;
}

/** Draw the buttons for `verbs`. Call again with new verbs: the buttons stay in place. */
export function showViewControls(kit: StageKitPort, verbs: ViewVerbs, opts: ViewControlsOptions = {}): void {
  const { sheet = null, geolocation = placeService() } = opts;
  const press = (run: () => void) => (): void => { kit.setStatus(''); run(); };

  function locate(button: HTMLButtonElement): void {
    if (!geolocation || !verbs.goTo || button.getAttribute('aria-busy') === 'true') return;
    button.setAttribute('aria-busy', 'true');
    kit.setStatus(t('Finding your location…'));
    geolocation.getCurrentPosition(
      ({ coords }) => {
        button.removeAttribute('aria-busy');
        verbs.goTo?.(rounded(coords.latitude), rounded(coords.longitude));
        kit.setStatus(t('This is your location to within about 100 m. It is kept in the settings, so links and saved copies include this place.'));
      },
      (error) => {
        button.removeAttribute('aria-busy');
        kit.setStatus(error.code === error.PERMISSION_DENIED
          ? t('Location is turned off for this site. Allow it in your browser or device settings, then try again.')
          : t('Your location could not be found. Try again, or type a place.'));
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  const folded = sheet?.folded() ?? false;
  const groups: StageKitGroup[] = [
    {
      id: 'panel', label: t('Settings'), hidden: !sheet,
      items: [{
        id: 'view-panel', icon: folded ? 'collapse' : 'expand',
        label: folded ? t('Show settings') : t('Larger view'),
        onPress: () => {
          sheet?.fold(!folded);
          showViewControls(kit, verbs, opts);
        },
      }],
    },
    {
      id: 'motion', label: t('Motion'), hidden: !verbs.playMotion, icons: true,
      items: [{ id: 'view-play', icon: 'play', label: t('Play'), onPress: press(() => verbs.playMotion?.()) }],
    },
    {
      id: 'zoom', label: t('Zoom'), collapse: 2,
      items: [
        { id: 'view-zoom-out', icon: 'zoomOut', label: t('Zoom out'), onPress: press(() => verbs.zoom(1 / ZOOM_STEP)) },
        { id: 'view-zoom-in', icon: 'zoomIn', label: t('Zoom in'), onPress: press(() => verbs.zoom(ZOOM_STEP)) },
      ],
    },
    {
      id: 'place', label: t('Location'), collapse: 3,
      items: [
        { id: 'view-locate', icon: 'locate', label: t('My location'), hidden: !geolocation || !verbs.goTo, onPress: locate },
        { id: 'view-reset', icon: 'home', label: t('Reset'), onPress: press(() => verbs.reset()) },
      ],
    },
    {
      id: 'pan', label: t('Pan'), collapse: 1, icons: true,
      items: [
        { id: 'view-left', icon: 'arrowLeft', label: t('Pan left'), onPress: press(() => verbs.pan(-PAN_STEP, 0)) },
        { id: 'view-right', icon: 'arrowRight', label: t('Pan right'), onPress: press(() => verbs.pan(PAN_STEP, 0)) },
        { id: 'view-up', icon: 'arrowUp', label: t('Pan up'), onPress: press(() => verbs.pan(0, -PAN_STEP)) },
        { id: 'view-down', icon: 'arrowDown', label: t('Pan down'), onPress: press(() => verbs.pan(0, PAN_STEP)) },
      ],
    },
  ];
  kit.setBar(groups);
}
