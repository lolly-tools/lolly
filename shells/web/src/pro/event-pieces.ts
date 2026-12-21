// SPDX-License-Identifier: MPL-2.0
/** New documents share the event title and look. Personal details and uploads stay in the brief. */
export function eventPieces(available: ReadonlyMap<string, unknown>, look: 'signal' | 'orbit', title: string) {
  const pieces: [string, string, Record<string, string>][] = [
    ['agenda', 'Agenda', { style: look, title }],
    ['event-name-badge', 'Badges', { eventLook: look, eventName: title }],
    ['wayfinding-signage', 'Signage', { signLook: look, heading: title }],
    ['booth-studio', 'Booth', { eventLook: look, eventName: title }],
    ['countdown-timer', 'Countdown', { eventLook: look, eventName: title }],
    ['gradient', 'Backdrop', { eventLook: look, mode: 'field', effect: 'silk-flow' }],
    ['diagram-builder', 'Diagrams', { look, title }],
    ['chart', 'Chart', { chartStyle: look, heading: title }],
  ];
  return pieces.filter(([id]) => available.has(id)).map(([id, name, fields]) => ({
    id, name, url: `#/tool/${id}?${new URLSearchParams(fields)}`,
  }));
}
