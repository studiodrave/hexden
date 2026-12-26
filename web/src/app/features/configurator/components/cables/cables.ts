import { Component, computed, input, output } from '@angular/core';

import { type CablePlan, KIND_NAME } from '../../models/cables';

const len = (m: number) => (m < 1 ? `${Math.round(m * 100)} cm` : `${m} m`);

/** The cable plan in the Print step: what to buy, which port goes where, a flag for each cord. */
@Component({
  selector: 'app-cables',
  host: { class: 'cables' },
  template: `
    @for (n of plan().notes; track $index) {
      <p class="hint warn-note">{{ n }}</p>
    }
    @if (plan().cords.length) {
      <ul class="buy" aria-label="Patch cords to buy">
        @for (b of plan().buy; track b.m) {
          <li>
            <strong>{{ b.count }} ×</strong> {{ len(b.m) }} patch cord{{ b.count > 1 ? 's' : '' }}
          </li>
        }
        <li><strong>1 ×</strong> uplink to your router, as long as the run to it</li>
      </ul>
      <p class="hint">Cat 6, snagless. Lengths include bend room and a little slack.</p>

      <div class="table-wrap">
        <table class="portmap">
          <caption>
            Port map
          </caption>
          <thead>
            <tr>
              <th scope="col">Host</th>
              <th scope="col">U</th>
              <th scope="col">Keystone</th>
              <th scope="col">Switch</th>
            </tr>
          </thead>
          <tbody>
            @for (r of plan().map; track r.host) {
              <tr>
                <th scope="row">{{ r.host }}</th>
                <td>U{{ r.u }}</td>
                <td>{{ r.keystone ? 'K' + r.keystone : '–' }}</td>
                <td>{{ r.port }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <details class="fine">
        <summary>Every cord ({{ plan().cords.length }})</summary>
        <ul class="cords">
          @for (c of plan().cords; track $index) {
            <li>
              <span>{{ c.from }} → {{ c.to }}</span>
              <span class="meta">{{ c.buy ? len(c.buy) : 'your length' }}</span>
              <small>{{ kindName[c.kind] }}{{ c.mm ? ' · ' + c.mm + ' mm measured' : '' }}</small>
            </li>
          }
        </ul>
      </details>

      <div id="cable-labels" class="flags" aria-label="Cable labels">
        @for (f of flags(); track $index) {
          <span class="flag">{{ f }}</span>
        }
      </div>
      <button id="print-labels" type="button" class="btn" (click)="printLabels.emit()">
        Print the cable labels
      </button>
      <p class="hint">One flag for each end of each cord: fold it round the cable near the plug.</p>
    }
  `,
})
export class CablesComponent {
  protected readonly kindName = KIND_NAME;
  protected readonly len = len;
  /** Each cord's label twice, one per end. */
  protected readonly flags = computed(() => this.plan().cords.flatMap((c) => [c.label, c.label]));
  readonly plan = input.required<CablePlan>();
  readonly printLabels = output<void>();
}
