import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { DataStore } from '../core/data-store';
import { Enquiry, EnquiryStatus } from '../data/models';
import { ENQUIRY_STATUS } from './admin-ui';

@Component({
  selector: 'app-admin-enquiries',
  template: `
    <div class="admin-head">
      <div><h1>Enquiries</h1><p class="text-muted-rtb m-0">Messages from the contact form.</p></div>
    </div>
    <div class="btn-group mb-3 flex-wrap" role="group" aria-label="Filter by status">
      @for (f of filters; track f.key) {
        <button type="button" class="btn" [class.btn-primary]="filter() === f.key" [class.btn-light]="filter() !== f.key" (click)="filter.set(f.key)" [attr.aria-pressed]="filter() === f.key">
          {{ f.label }} <span class="badge text-bg-light ms-1">{{ count(f.key) }}</span></button>
      }
    </div>
    @if (!rows().length) { <div class="admin-card"><p class="text-muted-rtb m-0">Nothing here.</p></div> }
    <div class="d-grid gap-3">
      @for (e of rows(); track e.id) {
        <article class="admin-card enq" [class.enq-new]="e.status === 'new'" [id]="e.id">
          <header class="d-flex flex-wrap gap-2 justify-content-between align-items-start">
            <div><h2 class="h6 m-0">{{ e.subject }}</h2>
              <p class="small text-muted-rtb m-0">{{ e.name }} · <a [href]="'mailto:' + e.email">{{ e.email }}</a>@if (e.phone) { · {{ e.phone }} } · prefers {{ e.replyBy.toLowerCase() }}</p></div>
            <div class="d-flex align-items-center gap-2"><span class="st-badge {{ es[e.status].cls }}">{{ es[e.status].label }}</span><small class="text-muted-rtb">{{ date(e.createdAt) }}</small></div>
          </header>
          <p class="my-3 enq-msg">{{ e.message }}</p>
          <div class="d-flex flex-wrap gap-2">
            <a class="btn btn-sm btn-primary" [href]="reply(e)" (click)="set(e, 'replied')">Reply by email</a>
            @if (e.status !== 'replied') { <button class="btn btn-sm btn-light" type="button" (click)="set(e, 'replied')">Mark replied</button> }
            @if (e.status !== 'archived') { <button class="btn btn-sm btn-light" type="button" (click)="set(e, 'archived')">Archive</button> }
            @else { <button class="btn btn-sm btn-light" type="button" (click)="set(e, 'new')">Move to inbox</button> }
            @if (confirmId() === e.id) {
              <button class="btn btn-sm btn-danger" type="button" (click)="remove(e)">Confirm delete</button>
              <button class="btn btn-sm btn-light" type="button" (click)="confirmId.set('')">Cancel</button>
            } @else { <button class="btn btn-sm btn-link text-danger" type="button" (click)="confirmId.set(e.id)">Delete</button> }
          </div>
        </article>
      }
    </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminEnquiries {
  private readonly store = inject(DataStore);
  protected readonly es = ENQUIRY_STATUS;
  protected readonly filters: { key: 'open' | EnquiryStatus | 'all'; label: string }[] = [
    { key: 'open', label: 'Inbox' }, { key: 'new', label: 'New' }, { key: 'replied', label: 'Replied' }, { key: 'archived', label: 'Archived' }, { key: 'all', label: 'All' }];
  protected readonly filter = signal<'open' | EnquiryStatus | 'all'>('open');
  protected readonly confirmId = signal('');
  protected readonly rows = computed(() => this.store.enquiries().filter((e) => this.match(e, this.filter())));

  constructor() {
    const id = inject(ActivatedRoute).snapshot.queryParamMap.get('id');
    if (id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'center' }));
  }

  private match(e: Enquiry, f: string) { return f === 'all' || (f === 'open' ? e.status !== 'archived' : e.status === f); }
  protected count(f: string) { return this.store.enquiries().filter((e) => this.match(e, f)).length; }
  protected set(e: Enquiry, status: EnquiryStatus) { this.store.updateEnquiry(e.id, { status }); }
  protected remove(e: Enquiry) { this.store.deleteEnquiry(e.id); this.confirmId.set(''); }
  protected date(iso: string) { return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); }
  protected reply(e: Enquiry) {
    const body = `Dear ${e.name.split(' ')[0]},\n\nThank you for getting in touch with Room to Breathe.\n\n\n\nWarm regards,\nRoom to Breathe\n\n> ${e.message.replace(/\n/g, '\n> ')}`;
    return `mailto:${e.email}?subject=${encodeURIComponent('Re: ' + e.subject)}&body=${encodeURIComponent(body)}`;
  }
}
