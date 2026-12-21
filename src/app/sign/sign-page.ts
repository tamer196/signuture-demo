import { DOCUMENT } from '@angular/common';
import {
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  WritableSignal,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { SignatureStore } from '../core/signature.store';
import { ToastService } from '../core/toast.service';
import { TYPED_NAME_MAX_LENGTH } from '../signature-pad/pen-options';
import { SignaturePadComponent } from '../signature-pad/signature-pad';
import { PdfService } from './pdf.service';
import { SignatureImage } from './pdf-writer';
import { CLAUSES } from './sign-document.layout';
import {
  FieldError,
  PDF_FILE_NAME,
  summaryHeading,
  todayIso,
  validateDetails,
  validateSign,
} from './sign-document.logic';
import { SignPreview } from './sign-preview';
import { trimSignature } from './signature-image';

export type Step = 1 | 2 | 3;

const STEP_TITLES: Record<Step, string> = { 1: 'Your details', 2: 'Sign', 3: 'Download' };
const PAGE_TITLE = 'Sign a sample document · Signature Demo';

/**
 * "Sign a sample document" (UX Spec §4): details → sign + agree → preview and PDF download.
 * The step is component state, not a route; nothing is stored, so a refresh starts at step 1.
 */
@Component({
  selector: 'app-sign-page',
  imports: [SignPreview, SignaturePadComponent],
  templateUrl: './sign-page.html',
  styleUrl: './sign-page.scss',
})
export class SignPage {
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly store = inject(SignatureStore);
  private readonly toasts = inject(ToastService);
  private readonly pdf = inject(PdfService);
  private readonly pad = viewChild(SignaturePadComponent);

  protected readonly steps = ([1, 2, 3] as const).map((n) => ({ n, label: STEP_TITLES[n] }));
  protected readonly clauses = CLAUSES;
  protected readonly pdfFileName = PDF_FILE_NAME;
  protected readonly summaryHeading = summaryHeading;

  protected readonly step = signal<Step>(1);
  protected readonly name = signal('');
  protected readonly date = signal(todayIso());
  protected readonly agreed = signal(false);

  /** Set once the user has tried to continue, so inline errors only show after a submit. */
  private readonly tried1 = signal(false);
  private readonly tried2 = signal(false);
  /** The summary lists the errors found at submit time. */
  protected readonly summary1 = signal<FieldError[]>([]);
  protected readonly summary2 = signal<FieldError[]>([]);

  /** Inline errors follow the current values, so each one clears as soon as its field is valid. */
  private readonly errors1 = computed(() =>
    this.tried1() ? validateDetails({ name: this.name(), date: this.date() }) : [],
  );
  private readonly errors2 = computed(() =>
    this.tried2()
      ? validateSign({ hasSignature: this.store.hasSignature(), agreed: this.agreed() })
      : [],
  );
  /** The summary shows the submit-time errors that are still unresolved, so it clears as the user fixes them. */
  protected readonly shown1 = computed(() => this.unresolved(this.summary1(), this.errors1()));
  protected readonly shown2 = computed(() => this.unresolved(this.summary2(), this.errors2()));
  protected readonly nameError = computed(() => this.message(this.errors1(), 'full-name'));
  protected readonly dateError = computed(() => this.message(this.errors1(), 'sign-date'));
  protected readonly signatureError = computed(() => this.message(this.errors2(), 'signature'));
  protected readonly agreeError = computed(() => this.message(this.errors2(), 'agree'));

  protected readonly signed = signal<SignatureImage | null>(null);
  protected readonly preparing = signal(false);

  protected onText(target: WritableSignal<string>, event: Event): void {
    target.set((event.target as HTMLInputElement).value);
  }

  protected onAgree(event: Event): void {
    this.agreed.set((event.target as HTMLInputElement).checked);
  }

  protected submitDetails(event: Event): void {
    event.preventDefault();
    this.tried1.set(true);
    const errors = validateDetails({ name: this.name(), date: this.date() });
    this.summary1.set(errors);
    if (errors.length > 0) {
      this.focusAfterRender('#s1-errors');
      return;
    }
    this.prefillTypedName();
    this.go(2);
  }

  protected async submitSign(event: Event): Promise<void> {
    event.preventDefault();
    this.tried2.set(true);
    const errors = validateSign({
      hasSignature: this.store.hasSignature(),
      agreed: this.agreed(),
    });
    this.summary2.set(errors);
    if (errors.length > 0) {
      this.focusAfterRender('#s2-errors');
      return;
    }
    const dataUrl = await this.pad()?.toDataUrl();
    if (!dataUrl) {
      return;
    }
    try {
      this.signed.set(await trimSignature(dataUrl));
    } catch {
      this.toasts.error('Couldn’t read your signature. Clear the pad and sign again.');
      return;
    }
    this.go(3);
  }

  protected go(step: Step): void {
    this.step.set(step);
    this.title.setTitle(`${STEP_TITLES[step]} · ${PAGE_TITLE}`);
    this.focusAfterRender(`#s${step}-title`);
  }

  /** Moves focus to a field from an error-summary link. (A plain `#id` link would hit `<base href>`.) */
  protected focusField(event: Event, target: string): void {
    event.preventDefault();
    if (target === 'signature') {
      this.pad()?.focusPad();
      return;
    }
    this.document.getElementById(target)?.focus();
  }

  protected async downloadPdf(): Promise<void> {
    const signature = this.signed();
    if (!signature || this.preparing()) {
      return;
    }
    this.preparing.set(true);
    try {
      await this.pdf.download({ name: this.name().trim(), date: this.date(), signature });
      this.toasts.success(`Downloaded ${PDF_FILE_NAME}`);
    } catch {
      this.toasts.error('Couldn’t create the PDF. Try again.');
    } finally {
      this.preparing.set(false);
    }
  }

  /** The typed signature starts from the full name, unless the user already typed one on the pad. */
  private prefillTypedName(): void {
    if (this.store.typedName().trim() === '') {
      this.store.typedName.set(this.name().trim().slice(0, TYPED_NAME_MAX_LENGTH));
    }
  }

  protected startOver(): void {
    this.pad()?.clearPad();
    this.name.set('');
    this.date.set(todayIso());
    this.agreed.set(false);
    this.tried1.set(false);
    this.tried2.set(false);
    this.summary1.set([]);
    this.summary2.set([]);
    this.signed.set(null);
    this.go(1);
  }

  private unresolved(summary: FieldError[], current: FieldError[]): FieldError[] {
    return summary.filter((e) => current.some((c) => c.target === e.target));
  }

  private message(errors: FieldError[], target: string): string | null {
    return errors.find((e) => e.target === target)?.message ?? null;
  }

  private focusAfterRender(selector: string): void {
    afterNextRender(() => this.document.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
