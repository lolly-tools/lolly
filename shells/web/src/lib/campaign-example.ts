// SPDX-License-Identifier: MPL-2.0
import type { CampaignBomV1 } from '@lolly-tools/core/campaign-bom-v1';

// Keep the landing bundle free of the render engine. The engine test checks every
// destination against its expanded cell, including the tracking parameters.
export function festivalPlan(venues: number, placements: number, base = 'https://example.org/form/') {
  const stops = Array.from({ length: venues }, (_, i) => ({
    id: 'venue-' + (i + 1),
    values: { destination: base + (i + 1) },
  }));
  const slots = Array.from({ length: placements }, (_, i) => ({
    id: 'slot-' + (i + 1),
    channel: 'slot-' + (i + 1),
  }));
  const bom: CampaignBomV1 = {
    schema: 'lolly/campaign-bom-v1',
    version: 1,
    id: 'form-tour',
    name: 'Form festival passes',
    fields: [{ id: 'destination', type: 'url', label: 'Venue page' }],
    matrix: {
      axes: [
        { id: 'venue', kind: 'custom', entries: stops },
        { id: 'placement', kind: 'custom', entries: slots },
      ],
    },
    steps: [
      {
        id: 'code',
        role: 'deliverable',
        name: 'Festival QR',
        toolId: 'qr-code',
        format: 'svg',
        bindings: [{ input: 'url', from: { $utm: { field: 'destination', medium: 'qr', content: 'form' } } }],
      },
    ],
  };
  const paths = stops.flatMap((stop) =>
    slots.map((slot) => {
      const url = new URL(stop.values.destination);
      url.search = new URLSearchParams({
        utm_source: slot.channel,
        utm_medium: 'qr',
        utm_campaign: bom.id,
        utm_content: 'form',
      }).toString();
      return '/render/qr-code.svg?' + new URLSearchParams({ url: url.href });
    }),
  );
  return { bom, paths };
}

export function downloadText(filename: string, body: string, type = 'text/plain') {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([body], { type: type + ';charset=utf-8' }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function mountCampaign(root: HTMLElement) {
  const demo = root.querySelector<HTMLElement>('.ed-plan');
  if (!demo) return;
  const inputs = demo.querySelectorAll<HTMLInputElement>('input[type=range]');
  const [venues, placements, demand] = inputs;
  if (!venues || !placements || !demand) return;
  const address = demo.querySelector<HTMLInputElement>('[data-address]')!;
  const makePlan = () =>
    festivalPlan(
      venues.valueAsNumber,
      placements.valueAsNumber,
      new URL(address.value).href.replace(/\/?$/, '/'),
    );
  function validateAddress() {
    let valid = false;
    try {
      const url = new URL(address.value);
      valid = url.protocol === 'https:' && !url.username && !url.password && !/[?#]/.test(address.value);
    } catch {
      /* Incomplete address while typing. */
    }
    address.setAttribute('aria-invalid', String(!valid));
    demo!.querySelector<HTMLElement>('[data-address-error]')!.hidden = valid;
    for (const button of demo!.querySelectorAll('button')) button.disabled = !valid;
  }
  address.oninput = validateAddress;
  validateAddress();
  const grid = demo.querySelector<HTMLElement>('.ed-grid')!;
  function refresh() {
    const total = venues!.valueAsNumber * placements!.valueAsNumber;
    demand!.max = String(total);
    const requested = Math.min(total, demand!.valueAsNumber);
    demand!.value = String(requested);
    inputs.forEach((input) => {
      input.parentElement!.querySelector('b')!.textContent = input.value;
    });
    grid.style.gridTemplateColumns = 'repeat(' + placements!.value + ',1fr)';
    grid.style.gridTemplateRows = 'repeat(' + venues!.value + ',1fr)';
    const cells = Array.from({ length: total }, (_, i) => {
      const cell = document.createElement('i');
      // Distribute demand over the run so successive requests light up new slots.
      if (Math.floor(((i + 1) * requested) / total) > Math.floor((i * requested) / total))
        cell.className = 'printed';
      return cell;
    });
    grid.replaceChildren(...cells);
    const status = demo!.querySelector<HTMLElement>('[role=status]')!;
    const { plan, request, defer } = status.dataset;
    status.textContent = [
      total + ' ' + plan,
      requested + ' ' + request,
      total - requested + ' ' + defer,
    ].join(' · ');
  }
  for (const input of inputs) input.oninput = refresh;
  demo.querySelector<HTMLButtonElement>('[data-bom]')!.onclick = () =>
    downloadText('form-tour.bom.json', JSON.stringify(makePlan().bom, null, 2) + '\n', 'application/json');
  demo.querySelector<HTMLButtonElement>('[data-paths]')!.onclick = () =>
    downloadText('form-work-paths.txt', makePlan().paths.join('\n') + '\n');
  refresh();
  demo.hidden = false;
}
