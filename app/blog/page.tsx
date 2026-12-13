import type { Metadata } from 'next'
import BlogIndex from '@/components/BlogIndex'
import { BLOG_POSTS, toBlogCard } from '@/lib/blog'

const SITE_URL = 'https://mapltours.com'
const BLOG_URL = `${SITE_URL}/blog`

export const metadata: Metadata = {
  title: 'The MAPL Journal | Jamaica Travel Guides',
  description:
    'Guides to Jamaica beyond the resort: resorts, beaches, towns, money and how to get around, from the people who drive it every week.',
  alternates: { canonical: BLOG_URL },
  openGraph: {
    title: 'The MAPL Tours Journal, Jamaica Travel Stories & Guides',
    description: 'Stories, guides, and dispatches from the real Jamaica.',
    type: 'website',
    url: BLOG_URL,
    images: [{ url: `${SITE_URL}/opengraph-image?v=2`, width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'The MAPL Tours Journal, Jamaica Travel Stories & Guides',
    description: 'Stories, guides, and dispatches from the real Jamaica.',
  },
}

export default function BlogPage() {
  const sorted = [...BLOG_POSTS].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  )

  const blogLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    '@id': BLOG_URL,
    url: BLOG_URL,
    name: 'The MAPL Tours Journal',
    description:
      'Guides to Jamaica beyond the resort, written by MAPL Tours Jamaica.',
    inLanguage: 'en-US',
    publisher: {
      '@type': 'Organization',
      name: 'MAPL Tours Jamaica',
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/brand/mapl-icon-1024.png` },
    },
    blogPost: sorted.map((p) => ({
      '@type': 'BlogPosting',
      headline: p.title,
      description: p.excerpt,
      url: `${SITE_URL}/blog/${p.slug}`,
      image: p.image,
      datePublished: p.publishedAt,
      articleSection: p.category,
      author: { '@type': 'Organization', name: 'MAPL Tours Jamaica' },
    })),
  }

  const breadcrumbsLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'The MAPL Tours Journal', item: BLOG_URL },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbsLd) }}
      />
      <BlogIndex posts={sorted.map(toBlogCard)} renderedAt={new Date().toISOString()} />
    </>
  )
}
