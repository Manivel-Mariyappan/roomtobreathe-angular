import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'admin-ui-only-note',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="alert alert-light border d-flex align-items-start gap-2 py-2 small mb-3"
      role="note"
    >
      <span aria-hidden="true">ⓘ</span>
      <span>
        <strong>Preview screen.</strong> Data is saved only in this browser for now (JSON + local
        storage). It will be stored in the database once the <code>{{ api() }}</code> endpoint of
        the backend API is connected.
      </span>
    </div>
  `,
})
export class UiOnlyNote {
  readonly api = input.required<string>();
}
