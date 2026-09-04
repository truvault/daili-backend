import React from 'react';
import { useParams, Link } from 'react-router-dom';

// Vite asset imports for blog cover images
import humanNeedsImg from '../../assets/images/human-needs.jpg';
import whoWeAreImg from '../../assets/images/who-we-are.jpg';
import bannerImg from '../../assets/images/banner.jpg';
import blogJobsCoverImg from '../../assets/images/blog-jobs-cover.jpg';
import blogWellnessCoverImg from '../../assets/images/blog-wellness-cover.jpg';
import blogSmeCoverImg from '../../assets/images/blog-sme-cover.jpg';
import blogStudentCoverImg from '../../assets/images/blog-student-cover.jpg';

const blogPostsData: Record<string, {
  category: string;
  title: string;
  coverImage: string;
  coverAlt: string;
  content: React.ReactNode;
}> = {
  'credit-tracking': {
    category: 'Business Management',
    title: '5 Signs Your Business Needs a Credit Tracker',
    coverImage: humanNeedsImg,
    coverAlt: 'Barber using Daili in his shop',
    content: (
      <>
        <p>You're at your shop. A regular customer — let's call her Mama Ngozi — picks up three cartons of milk and a bag of rice. "Put it on my tab, I'll pay Friday," she says. You nod, maybe scribble it in a notebook, maybe just remember it. Friday comes. Mama Ngozi doesn't show up. Two weeks later, she's back, buying more. You're not sure if she paid the last one. You don't want to embarrass her, so you stay quiet. The debt grows.</p>
        <p>This scene plays out daily across Nigerian markets. And it's quietly expensive.</p>
        <h2>The Hidden Cost of Informal Credit</h2>
        <p>Most traders don't think of customer credit as a "system." It's just how business works. But without a system, three things happen:</p>
        <ul>
          <li><strong>Money gets stuck.</strong> Capital that could buy new stock sits in someone else's pocket.</li>
          <li><strong>Relationships sour.</strong> Awkward conversations about unpaid debts damage customer loyalty.</li>
          <li><strong>Growth stalls.</strong> You can't scale what you can't measure.</li>
        </ul>
        <h2>5 Signs You Need a Credit Tracker</h2>
        <ol>
          <li><strong>You've forgotten who owes you.</strong> If you've ever had to ask a customer "Did you pay for that last time?" — you need a tracker.</li>
          <li><strong>You're afraid to ask for payment.</strong> Good business relationships should withstand a polite reminder.</li>
          <li><strong>Your notebook is a mess.</strong> Crossed-out names, smudged numbers, pages torn out. It's not a record; it's a puzzle.</li>
          <li><strong>You've lost money to "ghost debts."</strong> Customers who moved away, changed numbers, or simply never came back — and you had no record to follow up.</li>
          <li><strong>You can't answer "How much are you owed right now?"</strong> If you don't know your receivables total in 10 seconds, you're flying blind.</li>
        </ol>
        <h2>How Daili Regista Helps</h2>
        <p>Daili Regista's Credit Book feature was built for exactly this reality. It lets you:</p>
        <ul>
          <li>Record credit sales in seconds — customer name, amount, due date.</li>
          <li>Send automated WhatsApp/SMS reminders before and on due dates.</li>
          <li>See your total receivables at a glance on the dashboard.</li>
          <li>Mark payments received and keep a clean history per customer.</li>
          <li>Generate levy and sales reports for your records.</li>
        </ul>
        <p>No accounting degree needed. Just a phone and a few taps.</p>
        <div className="post__cta">
          <p><strong>Ready to stop guessing?</strong> Open Daili Regista and start your Credit Book today. Your future self (and your cash flow) will thank you.</p>
          <Link to="/register" className="btn btn--green">Get Started Free</Link>
        </div>
      </>
    ),
  },
  'non-custodial-safety': {
    category: 'How Daili Works',
    title: 'Non-Custodial, Explained: How Daili Keeps Your Money Safe',
    coverImage: whoWeAreImg,
    coverAlt: 'Daili Technologies office',
    content: (
      <>
        <p>When people hear "non-custodial," they often think: "So where does my money actually go?" It's a fair question. And the answer is simpler than the jargon suggests.</p>
        <h2>What "Custodial" Means</h2>
        <p>Traditional banks and many fintechs are custodial. When you deposit money, they hold it. They control the ledger. They decide when you can withdraw, how much, and sometimes whether you can access it at all. Your money becomes their liability.</p>
        <h2>What "Non-Custodial" Means at Daili</h2>
        <p>At Daili, we don't hold your money. Ever.</p>
        <ul>
          <li>Your savings sit in a virtual account issued by our regulated banking partners (like Wema Bank, Providus Bank, etc.).</li>
          <li>The account is in <strong>your name</strong>, with your BVN attached.</li>
          <li>We build the software layer — the app, the goals, the automation, the insights.</li>
          <li>But the actual funds? They stay in the banking system, under your name.</li>
        </ul>
        <h2>Why This Matters</h2>
        <ul>
          <li><strong>Regulatory protection.</strong> Your funds are covered by NDIC deposit insurance (up to ₦500,000).</li>
          <li><strong>No single point of failure.</strong> If Daili the company disappeared tomorrow, your money stays exactly where it is — in your bank account.</li>
          <li><strong>Transparency.</strong> You can walk into the partner bank and verify your balance independently.</li>
        </ul>
        <h2>The Trade-off</h2>
        <p>Non-custodial means we can't do certain things — like instant internal transfers between Daili users without going through the banking rails. But we think that's a feature, not a bug. It keeps the system honest.</p>
        <p>Your money. Your name. Your control. We just make it easier to grow.</p>
        <div className="post__cta">
          <p><strong>Want to see how it works?</strong> Create a free Daili account and open your first savings goal in minutes.</p>
          <Link to="/register" className="btn btn--green">Start Saving</Link>
        </div>
      </>
    ),
  },
  'savings-habits': {
    category: 'Money Habits',
    title: 'Small Money, Big Goals: A Simple Way to Start Saving',
    coverImage: bannerImg,
    coverAlt: 'Market trader saving with Daili',
    content: (
      <>
        <p>There's a myth that saving is for people with "extra" money. The truth? Saving is how you get extra money.</p>
        <h2>The Framework: Save What You Can, When You Can</h2>
        <p>Daili Savings is built on a simple idea: consistency beats intensity. Here's a realistic approach:</p>
        <ol>
          <li><strong>Pick a goal.</strong> Not "save money." Something specific: "₦50,000 for rent by December" or "₦15,000 for a new phone."</li>
          <li><strong>Choose a rhythm.</strong> Daily, weekly, or monthly. Match it to your income flow.</li>
          <li><strong>Start small.</strong> ₦500 daily = ₦15,000 monthly = ₦180,000 yearly. It compounds.</li>
          <li><strong>Automate it.</strong> Set up auto-save so you don't have to remember.</li>
          <li><strong>Track, don't obsess.</strong> Check progress weekly. Celebrate milestones.</li>
        </ol>
        <h2>Why This Works</h2>
        <p>Behavioral science shows that small, automatic commitments bypass the "pain of paying." You adjust your spending to what's left after saving — not the other way around.</p>
        <p>Daili adds a few superpowers:</p>
        <ul>
          <li>AI-powered spending insights that show where your money actually goes.</li>
          <li>Streak tracking that gamifies consistency.</li>
          <li>Goal-based views so every naira has a purpose.</li>
          <li>Pidgin language support — because money talk shouldn't be in Queen's English.</li>
        </ul>
        <div className="post__cta">
          <p><strong>Start your first goal today.</strong> Takes 2 minutes. Costs nothing to open.</p>
          <Link to="/register" className="btn btn--green">Create Free Account</Link>
        </div>
      </>
    ),
  },
  'dsode-jobs': {
    category: 'Education & Careers',
    title: 'Finding Jobs the Right Way with Dailibly School of Digital Engineering',
    coverImage: blogJobsCoverImg,
    coverAlt: 'Group of young people smiling together while looking at a phone with the Daili app',
    content: (
      <>
        <p>The job market has changed. Degrees alone don't cut it anymore. Employers want proof of skills — portfolios, projects, real-world problem solving.</p>
        <h2>What Is Dailibly?</h2>
        <p>Dailibly School of Digital Engineering is our answer to the skills gap. It's a practical, project-based learning platform focused on:</p>
        <ul>
          <li>Software Engineering (Frontend, Backend, Full Stack)</li>
          <li>Product Design (UI/UX, Research, Systems)</li>
          <li>Data Analysis & Visualization</li>
          <li>DevOps & Cloud Fundamentals</li>
        </ul>
        <h2>How It Works</h2>
        <ol>
          <li><strong>Learn by building.</strong> Every module ends with a real project you can show employers.</li>
          <li><strong>Mentor-guided.</strong> Industry professionals review your work and give feedback.</li>
          <li><strong>Peer community.</strong> Learn alongside others, not in isolation.</li>
          <li><strong>Career support.</strong> CV reviews, mock interviews, job referrals for top performers.</li>
        </ol>
        <h2>Internship Pipeline</h2>
        <p>We're building partnerships with companies that need junior talent. High-performing Dailibly graduates get first access to internship placements — paid, remote-friendly, and designed to convert to full-time roles.</p>
        <p>The goal isn't just a certificate. It's a career.</p>
        <div className="post__cta">
          <p><strong>Curious about the curriculum?</strong> Visit the school page to see current cohorts and application dates.</p>
          <Link to="/school" className="btn btn--green">Explore Dailibly</Link>
        </div>
      </>
    ),
  },
  'digital-wellness': {
    category: 'How Daili Works',
    title: 'Daili Realities into the Digital Wellness of Everyday Africans',
    coverImage: blogWellnessCoverImg,
    coverAlt: 'Confident young woman representing digital wellness',
    content: (
      <>
        <p>Digital wellness isn't about screen time limits or meditation apps. For everyday Africans, it's about: Can I access my money when I need it? Is my data safe? Does this app respect my time and intelligence?</p>
        <h2>What We Mean by Digital Wellness</h2>
        <ul>
          <li><strong>Financial autonomy.</strong> Tools that help you control your money, not the other way around.</li>
          <li><strong>Data dignity.</strong> Your data belongs to you. We don't sell it. We use it only to improve your experience.</li>
          <li><strong>Cognitive respect.</strong> No dark patterns. No endless notifications. No confusing jargon.</li>
          <li><strong>Inclusive design.</strong> Works on low-end phones. Supports Pidgin, Yoruba, Igbo, Hausa. Works offline-first where possible.</li>
        </ul>
        <h2>How Daili Embodies This</h2>
        <p>Every feature decision goes through a "wellness filter":</p>
        <ul>
          <li>Does this reduce financial anxiety? (Yes → build it. No → rethink.)</li>
          <li>Does this respect the user's agency? (Yes → build it. No → rethink.)</li>
          <li>Does this work for a market trader in Onitsha with a ₦15k phone? (Yes → build it. No → rethink.)</li>
        </ul>
        <p>It's not a marketing tagline. It's a product discipline.</p>
        <div className="post__cta">
          <p><strong>Experience it yourself.</strong> Download Daili and see what financial software feels like when it's built for you.</p>
          <Link to="/register" className="btn btn--green">Try Daili Free</Link>
        </div>
      </>
    ),
  },
  'sme-asset-management': {
    category: 'Business Management',
    title: 'Why SMEs Must Rethink Asset Management',
    coverImage: blogSmeCoverImg,
    coverAlt: 'Market trader using Daili Regista to manage her business',
    content: (
      <>
        <p>Ask a small business owner "What are your assets?" and they'll list: shop, generator, fridge, maybe a delivery bike. Ask "Where's the record of each asset's value, condition, and location?" and you'll often get silence.</p>
        <h2>The Visibility Problem</h2>
        <p>Most SMEs don't have an asset management problem. They have an asset <strong>visibility</strong> problem. The assets exist — they're just not tracked.</p>
        <p>This leads to:</p>
        <ul>
          <li><strong>Duplicate purchases.</strong> Buying a new printer when the old one just needed ink.</li>
          <li><strong>Insurance gaps.</strong> Can't claim what you can't prove you owned.</li>
          <li><strong>Tax missed deductions.</strong> Depreciation you didn't record = money left on the table.</li>
          <li><strong>Theft/loss with no trail.</strong> Items disappear and nobody notices for months.</li>
        </ul>
        <h2>Daili AssetPady (Coming Soon)</h2>
        <p>We're building AssetPady specifically for this. Simple asset registers for small teams:</p>
        <ul>
          <li>Photo + serial + purchase date + value + location per asset.</li>
          <li>QR code tags for physical tracking.</li>
          <li>Depreciation schedules auto-generated for tax.</li>
          <li>Maintenance logs and reminders.</li>
          <li>Team access — your accountant sees what they need, your staff sees what they need.</li>
        </ul>
        <p>No enterprise complexity. Just clarity.</p>
        <div className="post__cta">
          <p><strong>Want early access?</strong> Join the waitlist and be the first to know when AssetPady launches.</p>
          <Link to="/register" className="btn btn--green">Join Waitlist</Link>
        </div>
      </>
    ),
  },
  'student-life': {
    category: 'Money Habits',
    title: 'Why You Need Daili as a Student',
    coverImage: blogStudentCoverImg,
    coverAlt: 'Young woman holding up her phone with the Daili app',
    content: (
      <>
        <p>Student money is chaotic. Allowance comes in lumps. Side hustle income is irregular. Expenses are unpredictable (textbooks, data, transport, that one friend's birthday). Most budgeting apps assume a salary. Daili doesn't.</p>
        <h2>Built for Irregular Income</h2>
        <ul>
          <li><strong>Save when you can.</strong> No minimum deposits. Put in ₦200 today, ₦5,000 next week.</li>
          <li><strong>Goals for student realities.</strong> "Next semester fees," "New laptop," "NYSC kit," "Data for the month."</li>
          <li><strong>Expense tracking that gets it.</strong> Categorize spending in a way that makes sense: Food, Transport, Data, School, Fun.</li>
        </ul>
        <h2>Skills That Pay</h2>
        <p>Daili isn't just an app. Through Dailibly School of Digital Engineering, students get access to:</p>
        <ul>
          <li>Subsidized tech courses (design, coding, data).</li>
          <li>Portfolio projects with mentor feedback.</li>
          <li>Internship pipeline to real companies.</li>
        </ul>
        <p>The money habits you build now compound. The skills you learn now pay rent later.</p>
        <div className="post__cta">
          <p><strong>Start building both.</strong> Free account. Student-friendly. No hidden fees.</p>
          <Link to="/register" className="btn btn--green">Get Started</Link>
        </div>
      </>
    ),
  },
};

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const post = slug ? blogPostsData[slug] : null;

  if (!post) {
    return (
      <div className="container" style={{ padding: '60px 24px', textAlign: 'center', maxWidth: '400px', margin: '0 auto' }}>
        <h1 style={{ fontSize: '28px', marginBottom: '16px', color: 'var(--ink-900)' }}>Post Not Found</h1>
        <p style={{ color: 'var(--ink-500)', marginBottom: '24px' }}>The blog post you're looking for doesn't exist.</p>
        <Link to="/blog" className="btn btn--green">Back to Blog</Link>
      </div>
    );
  }

  return (
    <>
      <section className="post">
        <div className="post__hero">
          <div className="container post__hero-inner">
            <span className="legal__eyebrow" style={{ color: 'var(--green-400)' }}>{post.category}</span>
            <h1 className="post__title">{post.title}</h1>
          </div>
          <img src={post.coverImage} alt={post.coverAlt} className="post__cover" />
        </div>
        <div className="post__body">
          {post.content}
        </div>
      </section>
    </>
  );
}