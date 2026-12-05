import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { CONCERNS, SERVICES, SITE } from '../data/content';

export interface PageSeo {
  title: string; // page title (site name is appended except on home)
  description: string;
  path: string; // e.g. 'about-us/' ('' for home)
  crumbs?: [string, string][]; // [name, path] after Home
  schema?: object[];
  home?: boolean;
  noindex?: boolean;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);

  set(p: PageSeo): void {
    const full = p.home ? p.title : `${p.title} | Room to Breathe`;
    const url = `${SITE.url}/${p.path}`;
    this.title.setTitle(full);
    this.meta.updateTag({ name: 'description', content: p.description });
    this.meta.updateTag({
      name: 'robots',
      content: p.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large',
    });
    this.meta.updateTag({ property: 'og:title', content: full });
    this.meta.updateTag({ property: 'og:description', content: p.description });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.setCanonical(url);
    const schemas: object[] = [];
    if (p.home) schemas.push(this.organization());
    if (p.crumbs?.length) schemas.push(this.breadcrumbs([['Home', ''], ...p.crumbs]));
    if (p.schema) schemas.push(...p.schema);
    this.setJsonLd(schemas);
  }

  private setCanonical(url: string): void {
    let link = this.doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private setJsonLd(items: object[]): void {
    this.doc.head.querySelectorAll('script[data-seo]').forEach((s) => s.remove());
    for (const item of items) {
      const s = this.doc.createElement('script');
      s.setAttribute('type', 'application/ld+json');
      s.setAttribute('data-seo', '');
      s.textContent = JSON.stringify(item);
      this.doc.head.appendChild(s);
    }
  }

  private breadcrumbs(crumbs: [string, string][]) {
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([name, path], i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name,
        item: `${SITE.url}/${path}`,
      })),
    };
  }

  organization() {
    const socials = Object.values(SITE.social).filter(Boolean);
    return {
      '@context': 'https://schema.org',
      '@type': 'ProfessionalService',
      '@id': `${SITE.url}/#practice`,
      name: SITE.name,
      url: `${SITE.url}/`,
      email: SITE.email,
      logo: `${SITE.url}/assets/img/logo.png`,
      image: `${SITE.url}/assets/img/og-image.png`,
      description:
        'Confidential online psychological therapy and counselling from Chennai: individual, couple and child & adolescent support.',
      priceRange: '₹1,500 – ₹3,000',
      currenciesAccepted: 'INR',
      address: {
        '@type': 'PostalAddress',
        addressLocality: SITE.city,
        addressRegion: SITE.region,
        addressCountry: 'IN',
      },
      areaServed: [
        { '@type': 'City', name: 'Chennai' },
        { '@type': 'Country', name: 'India' },
      ],
      knowsAbout: CONCERNS.map((c) => c.name),
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Therapy services',
        itemListElement: SERVICES.map((s) => ({
          '@type': 'Offer',
          price: s.price,
          priceCurrency: 'INR',
          itemOffered: { '@type': 'Service', name: s.name },
        })),
      },
      ...(SITE.phone ? { telephone: SITE.phone } : {}),
      ...(socials.length ? { sameAs: socials } : {}),
    };
  }
}
