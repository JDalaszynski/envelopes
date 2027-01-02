import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ConfigureLink } from '@/components/home/ConfigureLink';
import { BlogCoverImage } from '@/components/blog/BlogCoverImage';
import { ShareButtons } from '@/components/blog/ShareButtons';
import { LogoShotGrid } from '@/components/ui/LogoShotGrid';
import { StickyCta } from '@/components/ui/StickyCta';
import { JsonLd } from '@/components/seo/JsonLd';
import { getAllPosts, getPost, getRelatedPosts } from '@/lib/blog';
import { logoShotByFile } from '@/lib/logo-shots';
import { formatDate } from '@/lib/pricing';
import {
  articleId,
  articleJsonLd,
  breadcrumbJsonLd,
  faqJsonLd,
  ogImage,
  webPageJsonLd,
} from '@/lib/seo';

/** Generowanie statyczne wszystkich wpisów (SSG) — pkt 8.3. */
export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

/** Odświeżanie treści bez przebudowy całego serwisu (ISR). */
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return { title: 'Nie znaleziono wpisu' };

  /* Wpis bez własnego kadru dziedziczy zbiorczy obraz bloga — karta nigdy
     nie wychodzi pusta, nawet zanim powstanie dedykowana grafika. */
  const image = ogImage(post.ogImageSlug ?? 'blog', post.ogImageAlt ?? post.title);

  return {
    title: post.title,
    description: post.lead,
    keywords: post.keywords,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: 'article',
      title: post.title,
      description: post.lead,
      url: `/blog/${post.slug}`,
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      section: post.category,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.lead,
      images: [image.url],
    },
  };
}

function renderTextWithLinks(text: string) {
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = linkRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }
    parts.push(<Link key={match.index} href={match[2]}>{match[1]}</Link>);
    lastIndex = linkRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const related = getRelatedPosts(post);
  const showToc = post.sections.length >= 3;
  /* Zdanie o przykładowym nadruku stoi raz, pod ostatnią galerią wpisu */
  const lastShotSection = post.sections.findLast((section) => section.logoShotFiles)?.id;
  /* Pytania wpisu — opcjonalne. Wpisy bez `faq` zostawiają `FAQPage` filarowi. */
  const faq = post.faq && post.faq.items.length > 0 ? post.faq : undefined;

  return (
    <>
      <JsonLd
        data={webPageJsonLd({
          path: `/blog/${post.slug}`,
          name: post.title,
          description: post.lead,
          mainEntityId: articleId(post.slug),
          image: ogImage(post.ogImageSlug ?? 'blog', '').url,
          breadcrumb: true,
          /* Wpis niesie własne daty — rejestr `page-updated.ts` obsługuje
             wyłącznie trasy statyczne, a data publikacji stoi w treści. */
          datePublished: post.date,
          dateModified: post.updated ?? post.date,
        })}
      />
      <JsonLd data={articleJsonLd(post)} />
      {faq && <JsonLd data={faqJsonLd(faq.items)} />}
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Strona główna', url: '/' },
          { name: 'Blog', url: '/blog' },
          { name: post.title, url: `/blog/${post.slug}` },
        ])}
      />

      <article className="section">
        <div className="container container-article">
          <nav aria-label="Ścieżka nawigacji" className="small muted" style={{ marginBottom: 'var(--space-4)' }}>
            <Link href="/">Strona główna</Link> <span aria-hidden="true">›</span>{' '}
            <Link href="/blog">Blog</Link> <span aria-hidden="true">›</span> {post.category}
          </nav>

          <span className="eyebrow">{post.category}</span>
          <h1>{post.title}</h1>
          <p className="small muted" style={{ marginTop: 'var(--space-3)' }}>
            <time dateTime={post.date}>{formatDate(post.date)}</time>
            {post.updated && post.updated > post.date && (
              <>
                {' '}
                · aktualizacja <time dateTime={post.updated}>{formatDate(post.updated)}</time>
              </>
            )}{' '}
            · {post.readingMinutes} min
            czytania
          </p>

          <div style={{ margin: 'var(--space-6) 0' }}>
            {/* Kadr ze zdjęciem aranżacyjnym z folderu zastosowania,
                dopasowany do tematyki artykułu (pkt 5.6 briefu SEO). */}
            <BlogCoverImage
              post={post}
              ratio="wide"
              eager
              sizes="(max-width: 800px) calc(100vw - 48px), 760px"
            />
          </div>

          <p className="hero-lead" style={{ fontSize: 19, maxWidth: 'none' }}>
            {post.intro}
          </p>

          {/* Link w górę do filara klastra — przekazanie autorytetu (pkt 5.4 briefu SEO) */}
          {post.pillar && (
            <p className="notice notice-seal" style={{ marginBottom: 'var(--space-6)', maxWidth: 'none' }}>
              Strona oferty: <Link href={post.pillar.href}>{post.pillar.anchor}</Link> — cennik,
              specyfikacja i wejście do konfiguratora.
            </p>
          )}

          {showToc && (
            <nav className="toc" aria-label="Spis treści">
              <strong className="small">W tym artykule</strong>
              <ol>
                {post.sections.map((section) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`}>{section.heading}</a>
                  </li>
                ))}
                {faq && (
                  <li>
                    <a href="#pytania">{faq.heading}</a>
                  </li>
                )}
              </ol>
            </nav>
          )}

          <div className="prose">
            {post.sections.map((section) => (
              <section key={section.id} id={section.id}>
                <h2>{section.heading}</h2>
                {section.paragraphs.map((paragraph, index) => (
                  <p key={index}>{renderTextWithLinks(paragraph)}</p>
                ))}
                {/* Tabela faktów — najczęściej ekstrahowana struktura przez
                    modele generatywne (pkt 6.4 briefu SEO). Pierwsza kolumna
                    jest nagłówkiem wiersza, `data-label` zasila widok kartowy
                    na telefonie (`m-cards` w mobile.css). */}
                {section.table && (
                  <div className="table-wrap m-cards" style={{ margin: 'var(--space-5) 0' }}>
                    <table className="data">
                      <caption className="sr-only">{section.table.caption}</caption>
                      <thead>
                        <tr>
                          {section.table.head.map((cell) => (
                            <th scope="col" key={cell}>
                              {cell}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.table.rows.map((row) => (
                          <tr key={row[0]}>
                            {row.map((cell, cellIndex) =>
                              cellIndex === 0 ? (
                                <th scope="row" key={cellIndex}>
                                  {cell}
                                </th>
                              ) : (
                                <td key={cellIndex} data-label={section.table?.head[cellIndex]}>
                                  {cell}
                                </td>
                              )
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {section.list && (
                  <ul>
                    {section.list.map((entry, index) => (
                      <li key={index}>{entry}</li>
                    ))}
                  </ul>
                )}
                {section.logoShotFiles && (
                  <div style={{ margin: 'var(--space-5) 0' }}>
                    <LogoShotGrid
                      shots={section.logoShotFiles.map(logoShotByFile)}
                      note={section.id === lastShotSection}
                    />
                  </div>
                )}
              </section>
            ))}

            {/* Własne pytania wpisu (pkt 5.2 briefu SEO) — ten sam układ co
                FAQ na filarach: jedno pytanie, jeden H3, jedna odpowiedź.
                Treść stoi w HTML-u bez JS, a `FAQPage` wyżej jest jej lustrem. */}
            {faq && (
              <section id="pytania">
                <h2>{faq.heading}</h2>
                {faq.items.map((item) => (
                  <details className="faq-item" key={item.question}>
                    <summary>
                      <h3
                        style={{
                          display: 'inline',
                          margin: 0,
                          fontSize: 17,
                          fontFamily: 'inherit',
                        }}
                      >
                        {item.question}
                      </h3>
                    </summary>
                    <div className="faq-answer">{renderTextWithLinks(item.answer)}</div>
                  </details>
                ))}
              </section>
            )}
          </div>

          {/* Kontekstowe CTA do konfiguratora. Wpisy z polem `ctaConfigure`
              wchodzą do konfiguratora z preselekcją formatu, koloru i usługi —
              ciągłość intencji (pkt 7 briefu SEO). */}
          <div className="card card-lg" style={{ marginTop: 'var(--space-7)' }}>
            <span className="eyebrow">Konfigurator</span>
            <h2 style={{ fontSize: 24, marginBottom: 'var(--space-3)' }}>{post.cta}</h2>
            {post.ctaConfigure ? (
              <ConfigureLink
                format={post.ctaConfigure.format}
                color={post.ctaConfigure.color}
                print={post.ctaConfigure.print}
                personalization={post.ctaConfigure.personalization}
                personalizationScope={post.ctaConfigure.personalizationScope}
                className="btn"
              >
                {post.ctaConfigure.label}
              </ConfigureLink>
            ) : (
              <Link href="/#konfigurator" className="btn">
                Zamów koperty
              </Link>
            )}
          </div>

          <ShareButtons title={post.title} slug={post.slug} />

          {/* Nagłówek tylko wtedy, gdy jest co pokazać — przy jednym wpisie na
              blogu `getRelatedPosts` zwraca pustą listę (content-plan.md,
              czystka wpisów startowych z 15 sierpnia 2026). */}
          {related.length > 0 && (
          <section style={{ marginTop: 'var(--space-8)' }}>
            <h2 style={{ marginBottom: 'var(--space-5)' }}>Powiązane wpisy</h2>
            <div className="grid grid-3">
              {related.map((entry) => (
                <article className="post-card" key={entry.slug}>
                  <BlogCoverImage
                    post={entry}
                    ratio="wide"
                    size="sm"
                    sizes="(max-width: 720px) calc(100vw - 48px), (max-width: 900px) calc(50vw - 36px), 270px"
                  />
                  <div className="post-card-body">
                    <span className="badge">{entry.category}</span>
                    <h3 style={{ fontSize: 18 }}>
                      <Link href={`/blog/${entry.slug}`}>{entry.title}</Link>
                    </h3>
                    <div className="post-meta">
                      <span>{formatDate(entry.date)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
          )}
        </div>
      </article>
      <StickyCta
        format={post.ctaConfigure?.format}
        color={post.ctaConfigure?.color}
        print={post.ctaConfigure?.print}
        personalization={post.ctaConfigure?.personalization}
        personalizationScope={post.ctaConfigure?.personalizationScope}
      />
    </>
  );
}
