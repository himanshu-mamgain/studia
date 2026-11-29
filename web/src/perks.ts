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

