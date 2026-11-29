import { daysBetween, START } from './plan.ts'

// The perks of the next job, for the Why page (why.ts) and the Today page's daily reason.
// Kept apart from why.ts so the Today page doesn't load the animation library just to show one.

export interface Perk {
  icon: string
  title: string
  /** The picture: what that day looks like. */
  scene: string
  /** A worked number, when there is one. */
  number?: string
}

export const PERKS: Perk[] = [
  {
    icon: '🌅',
    title: 'Weekends that are yours',
    scene: 'A five-day week. Friday evening is the start of something: a trip, a lazy morning, time for your own projects without stealing it from sleep.',
    number: 'Moving from a six-day week to five gives you 52 more free days a year.',
  },
  {
    icon: '☕',
    title: 'Hybrid: no commute most days',
    scene: 'Wake up, make coffee, start. Go to the office for the days that matter, and keep the hours the road used to take.',
    number: 'An hour each way, 3 home days a week, 50 weeks: about 300 hours a year back.',
  },
  {
    icon: '📈',
    title: 'A real jump in pay',
    scene: 'The flat you actually want. Booking the trip without checking the price twice. Savings that grow every month instead of just surviving it.',
  },
  {
    icon: '🌍',
    title: 'Systems at real scale',
    scene: 'The designs you draw in Structura, for real: millions of users, queues, caches and on-call dashboards, and your code in the middle of it.',
  },
  {
    icon: '🧠',
    title: 'People sharper than you',
    scene: 'Code reviews that teach you something every week. Design discussions where you learn more in an hour than in a month alone.',
  },
  {
    icon: '🚀',
    title: 'A CV recruiters stop scrolling for',
    scene: 'A product company, a stronger title, and work you can explain proudly. The next switch after this one gets easier.',
  },
  {
    icon: '🎯',
    title: 'Choosing, not settling',
    scene: 'Walking into interviews prepared, getting more than one offer, and picking the one you want.',
  },
]

/** One perk a day, in turn, for the Today page. */
export const perkOfDay = (date: string) => PERKS[((daysBetween(START, date) % PERKS.length) + PERKS.length) % PERKS.length]


/**
 * The companies on the owner's list, with what their employees report about where and when they
 * work, and the perks they mention most. From AmbitionBox (employee reviews, all roles together,
 * so engineering can differ) and official posts, checked on the date below. Policies change:
 * confirm in the HR round. Sorted by how well they fit a 5-day week with hybrid work.
 */
export interface Company {
  name: string
  city: string
  careers: string
  /** Share of employees reporting each way of working (AmbitionBox, last 6 months), when shown. */
  work?: { office: number; hybrid: number; remote: number; reviews: number }
  /** "Mon–Fri" or "Mon–Sat", and the share of employees reporting it. */
  week?: { days: 'Mon–Fri' | 'Mon–Sat'; share: number }
  /** What stands out, in a few words: the pull. */
  highlight: string
  /** Perks employees mention most, most first. */
  perks: string[]
  /** Anything worth knowing before you get excited. */
  note?: string
  sources: { label: string; url: string }[]
}

export const COMPANIES_CHECKED = '29 Nov 2026'

export const COMPANIES: Company[] = [
  {
    name: 'Swiggy',
    city: 'Bengaluru',
    careers: 'https://careers.swiggy.in/explore-jobs?q=',
    work: { office: 44, hybrid: 40, remote: 16, reviews: 379 },
    week: { days: 'Mon–Fri', share: 42 },
    highlight: 'Tech teams work from anywhere, and meet for one week a quarter',
    perks: ['Work from anywhere', 'Health insurance', 'Free meals', 'Cafeteria', 'Office cab', 'Degree assistance'],
    note: 'The remote policy is from July 2022, for corporate and tech teams; the review figures include every role.',
    sources: [
      { label: 'Swiggy blog: permanent work from anywhere (2022)', url: 'https://blog.swiggy.com/2022/07/29/swiggy-announces-permanent-work-from-anywhere-policy/' },
      { label: 'AmbitionBox: Swiggy', url: 'https://ambitionbox.com/overview/swiggy-overview' },
    ],
  },
  {
    name: 'GoKwik',
    city: 'Delhi NCR',
    careers: 'https://gokwik.keka.com/careers/',
    week: { days: 'Mon–Fri', share: 100 },
    highlight: 'Monday to Friday for everyone who reviewed it, and engineers report working from home',
    perks: ['5-day week', 'Remote (engineering reviews)', 'Flexible timing'],
    note: 'Engineers\' reviews (2023–2024) are mixed on hours: some say long days and late deployments.',
    sources: [
      { label: 'AmbitionBox: GoKwik', url: 'https://ambitionbox.com/overview/gokwik-overview' },
      { label: 'AmbitionBox: GoKwik SDE reviews', url: 'https://ambitionbox.com/reviews/gokwik-reviews/sde1' },
    ],
  },
  {
    name: 'Razorpay',
    city: 'Bengaluru',
    careers: 'https://job-boards.greenhouse.io/razorpaysoftwareprivatelimited',
    work: { office: 70, hybrid: 25, remote: 5, reviews: 55 },
    week: { days: 'Mon–Fri', share: 84 },
    highlight: 'Free meals, flexible hours, and a Monday-to-Friday week for most',
    perks: ['Free meals', 'Cafeteria', 'Health insurance', 'Flexible timing', 'Training'],
    sources: [
      { label: 'AmbitionBox: Razorpay', url: 'https://ambitionbox.com/overview/razorpay-overview' },
      { label: 'AmbitionBox: Razorpay benefits', url: 'https://ambitionbox.com/benefits/razorpay-benefits' },
    ],
  },
  {
    name: 'PhonePe',
    city: 'Bengaluru',
    careers: 'https://www.phonepe.com/careers/job-openings/',
    work: { office: 60, hybrid: 31, remote: 9, reviews: 339 },
    week: { days: 'Mon–Sat', share: 61 },
    highlight: 'Free meals, office cabs and childcare, with hybrid for about a third',
    perks: ['Training', 'Health insurance', 'Degree assistance', 'Office cab', 'Free meals', 'Child care'],
    note: 'Most reviewers report Monday to Saturday (all roles), and a June 2026 engineering review says five days in office.',
    sources: [
      { label: 'AmbitionBox: PhonePe', url: 'https://ambitionbox.com/overview/phonepe-overview' },
      { label: 'AmbitionBox: PhonePe benefits', url: 'https://ambitionbox.com/benefits/phonepe-benefits' },
      { label: 'Glassdoor review, June 2026', url: 'https://www.glassdoor.com/Reviews/Employee-Review-PhonePe-E2289138-RVW104288480.htm' },
    ],
  },
  {
    name: 'DotPe',
    city: 'Delhi NCR',
    careers: 'https://dotpe.in/careers.html',
    work: { office: 60, hybrid: 36, remote: 4, reviews: 72 },
    week: { days: 'Mon–Sat', share: 65 },
    highlight: 'More than a third report hybrid work',
    perks: ['Hybrid for many', 'Training', 'Health insurance', 'Flexible timing'],
    note: 'Most reviewers report a Monday-to-Saturday week.',
    sources: [{ label: 'AmbitionBox: DotPe', url: 'https://ambitionbox.com/overview/dotpe-overview' }],
  },
  {
    name: 'Zee (ZEE5)',
    city: 'Mumbai',
    careers: 'https://zee.sensehq.com/careers',
    work: { office: 79, hybrid: 16, remote: 5, reviews: 75 },
    week: { days: 'Mon–Fri', share: 76 },
    highlight: 'A Monday-to-Friday day job, building a streaming app millions watch',
    perks: ['5-day week', 'Flexible timing', 'Cafeteria', 'Health insurance', 'Office cab'],
    sources: [{ label: 'AmbitionBox: Zee Entertainment', url: 'https://ambitionbox.com/overview/zee-entertainment-enterprises-overview' }],
  },
  {
    name: 'slice',
    city: 'Bengaluru',
    careers: 'https://slice.bank.in/careers/open-positions',
    work: { office: 80, hybrid: 16, remote: 4, reviews: 43 },
    week: { days: 'Mon–Fri', share: 41 },
    highlight: 'Free meals and an office gym',
    perks: ['Health insurance', 'Free meals', 'Office gym', 'Training'],
    sources: [{ label: 'AmbitionBox: slice', url: 'https://ambitionbox.com/overview/slice-overview' }],
  },
  {
    name: 'Cars24',
    city: 'Delhi NCR',
    careers: 'https://careers.cars24.com/',
    work: { office: 81, hybrid: 15, remote: 4, reviews: 436 },
    highlight: 'Strong on learning, with chances to work abroad',
    perks: ['Training', 'Health insurance', 'Office cab', 'International exposure', 'Cafeteria'],
    note: 'Mostly in office.',
    sources: [
      { label: 'AmbitionBox: Cars24', url: 'https://ambitionbox.com/overview/cars24-dot-com-overview' },
      { label: 'AmbitionBox: Cars24 benefits', url: 'https://ambitionbox.com/benefits/cars24-dot-com-benefits' },
    ],
  },
  {
    name: 'Paytm',
    city: 'Delhi NCR',
    careers: 'https://jobs.lever.co/paytm',
    highlight: 'A big campus feel: cafeteria, cabs, childcare',
    perks: ['Health insurance', 'Training', 'Cafeteria', 'Office cab', 'Child care'],
    note: 'Only about half of reviewers report working from the office; the split for tech teams isn\'t shown.',
    sources: [
      { label: 'AmbitionBox: Paytm', url: 'https://ambitionbox.com/overview/paytm-overview' },
      { label: 'AmbitionBox: Paytm benefits', url: 'https://ambitionbox.com/benefits/paytm-benefits' },
    ],
  },
  {
    name: 'IndiGo',
    city: 'Gurugram',
    careers: 'https://www.goindigo.in/careers/job-search.html',
    work: { office: 89, hybrid: 5, remote: 6, reviews: 265 },
    highlight: 'Tech for India\'s biggest airline; some reviewers mention staff travel for family',
    perks: ['Training', 'Health insurance', 'Office cab', 'Cafeteria', 'Free meals'],
    note: 'Mostly in office, and the figures include airport and flight crew.',
    sources: [
      { label: 'AmbitionBox: InterGlobe Aviation', url: 'https://ambitionbox.com/overview/indigo-overview' },
      { label: 'AmbitionBox: IndiGo benefits', url: 'https://ambitionbox.com/benefits/indigo-benefits' },
    ],
  },
]
