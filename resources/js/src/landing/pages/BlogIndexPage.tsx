import React from 'react';
import { Link } from 'react-router-dom';

// Vite asset imports for blog covers
import humanNeedsImg from '../../assets/images/human-needs.jpg';
import whoWeAreImg from '../../assets/images/who-we-are.jpg';
import bannerImg from '../../assets/images/banner.jpg';
import blogJobsCoverImg from '../../assets/images/blog-jobs-cover.jpg';
import blogWellnessCoverImg from '../../assets/images/blog-wellness-cover.jpg';
import blogSmeCoverImg from '../../assets/images/blog-sme-cover.jpg';
import blogStudentCoverImg from '../../assets/images/blog-student-cover.jpg';

const blogPosts = [
  {
    slug: 'credit-tracking',
    category: 'Business Management',
    title: '5 Signs Your Business Needs a Credit Tracker',
    excerpt: 'If you\'re still tracking customer credit in a notebook (or from memory), here\'s how that habit quietly costs small business owners money — and what to do about it.',
    image: humanNeedsImg,
    alt: 'Barber using Daili in his shop',
  },
  {
    slug: 'non-custodial-safety',
    category: 'How Daili Works',
    title: 'Non-Custodial, Explained: How Daili Keeps Your Money Safe',
    excerpt: '"Non-custodial" sounds technical, but it\'s actually simple. Here\'s exactly where your money sits when you save with Daili, and why that matters.',
    image: whoWeAreImg,
    alt: 'Daili Technologies office',
  },
  {
    slug: 'savings-habits',
    category: 'Money Habits',
    title: 'Small Money, Big Goals: A Simple Way to Start Saving',
    excerpt: 'You don\'t need a large income to build a savings habit. Here\'s a simple, realistic framework for saving consistently, even when money is tight.',
    image: bannerImg,
    alt: 'Market trader saving with Daili',
  },
  {
    slug: 'dsode-jobs',
    category: 'Education & Careers',
    title: 'Finding Jobs the Right Way with Dailibly School of Digital Engineering',
    excerpt: 'How Dailibly acts as a step-up stone toward global job relevance — plus our plans for internships for high-performing students.',
    image: blogJobsCoverImg,
    alt: 'Group of young people smiling together while looking at a phone with the Daili app',
  },
  {
    slug: 'digital-wellness',
    category: 'How Daili Works',
    title: 'Daili Realities into the Digital Wellness of Everyday Africans',
    excerpt: 'What digital wellness actually means for everyday Africans, and how Daili\'s products are built around that reality.',
    image: blogWellnessCoverImg,
    alt: 'Confident young woman representing digital wellness',
  },
  {
    slug: 'sme-asset-management',
    category: 'Business Management',
    title: 'Why SMEs Must Rethink Asset Management',
    excerpt: 'Most small businesses don\'t have an asset management problem — they have an asset visibility problem. Here\'s why that distinction matters.',
    image: blogSmeCoverImg,
    alt: 'Market trader using Daili Regista to manage her business',
  },
  {
    slug: 'student-life',
    category: 'Money Habits',
    title: 'Why You Need Daili as a Student',
    excerpt: 'From small, irregular income to building real digital skills — here\'s why Daili fits student life specifically.',
    image: blogStudentCoverImg,
    alt: 'Young woman holding up her phone with the Daili app',
  },
];

export default function BlogIndexPage() {
  return (
    <>
      <section className="blog-hero">
        <div className="container">
          <Link to="/" className="legal__back" style={{ color: 'rgba(255,255,255,0.75)', display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '20px', fontWeight: 600, fontSize: '14px' }}>
            ← Back to Daili
          </Link>
          <span className="legal__eyebrow" style={{ color: 'var(--green-400)' }}>Daili Blog</span>
          <h1>Tips, stories, and updates from Daili</h1>
          <p>Practical guidance on saving, running a small business, and building healthier money habits — written for everyday Nigerians.</p>
        </div>
      </section>

      <section className="blog-list">
        <div className="container">
          <div className="blog-grid">
            {blogPosts.map((post) => (
              <article key={post.slug} className="blog-card">
                <img src={post.image} alt={post.alt} className="blog-card__img" />
                <div className="blog-card__body">
                  <span className="blog-card__meta">{post.category}</span>
                  <h2 className="blog-card__title">{post.title}</h2>
                  <p className="blog-card__excerpt">{post.excerpt}</p>
                  <Link to={`/blog/${post.slug}`} className="blog-card__link">Read more →</Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}