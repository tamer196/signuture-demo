import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CLAUSES, LAYOUT } from './sign-document.layout';
import { formatLongDate, previewDescription, referenceNumber } from './sign-document.logic';

const mm = (value: number): string => `calc(${value} * var(--mm))`;
const pt = (value: number): string => `calc(${value} * var(--pt))`;

/**
 * HTML preview of the signed A4 page. Same layout source as the PDF (sign-document.layout.ts):
 * `--mm` is 1/210 of the page width, set from container units.
 */
@Component({
  selector: 'app-sign-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sign-preview.html',
  styleUrl: './sign-preview.scss',
})
export class SignPreview {
  /** Full name as typed. */
  readonly name = input.required<string>();
  /** yyyy-MM-dd */
  readonly date = input.required<string>();
  /** Trimmed signature PNG data URL. */
  readonly signature = input.required<string>();

  protected readonly L = LAYOUT;
  protected readonly clauses = CLAUSES;
  protected readonly mm = mm;
  protected readonly pt = pt;
  protected readonly longDate = computed(() => formatLongDate(this.date()));
  protected readonly reference = computed(() => referenceNumber(this.date()));
  protected readonly description = computed(() => previewDescription(this.name(), this.longDate()));
}
