/* Copy for the Fully electric (EV) answer in Find My Car, EN + Egyptian Arabic. The Arabic label is fixed by the CEO: 'كهرباء بالكامل'.
   P1's own text is never replaced; these strings are added next to it (option, summary row) or shown in the site-owned empty state. */
export type BevLocale = 'en' | 'ar';
export interface BevCopy {
  option: string; optionSub: string; summary: string;
  noneH: string; noneP: string; noneOpen: string; noneKeep: string; verifiedNote: string;
}
const EN: BevCopy = {
  option: 'Fully electric (EV)',
  optionSub: 'Verified battery-electric versions only, no hybrid, plug-in or range-extender',
  summary: 'Fully electric (EV) only',
  noneH: 'No verified fully electric car fits this brief',
  noneP: 'We only show versions that our data confirms as fully electric. We have not added hybrid, plug-in, range-extender or petrol cars to fill the gap. You decide what to change.',
  noneOpen: 'Show all powertrains ({n} cars)',
  noneKeep: 'Keep fully electric only and edit my brief',
  verifiedNote: 'Fully electric only: every version shown is confirmed as battery-electric in our data.',
};
const AR: BevCopy = {
  option: 'كهرباء بالكامل',
  optionSub: 'نسخ كهرباء بالبطارية المؤكدة بس، من غير هايبرد ولا شحن إضافي ولا مدى ممتد',
  summary: 'كهرباء بالكامل بس',
  noneH: 'مفيش عربية كهرباء بالكامل مؤكدة تناسب طلبك',
  noneP: 'بنعرض بس النسخ اللي بياناتنا مأكدة إنها كهرباء بالكامل. مضفناش عربيات هايبرد أو بلج-إن أو مدى ممتد أو بنزين عشان نملا الفراغ. إنت اللي بتقرر تغيّر إيه.',
  noneOpen: 'اعرض كل أنواع الموتور ({n} عربية)',
  noneKeep: 'خليها كهرباء بالكامل وعدّل طلبي',
  verifiedNote: 'كهرباء بالكامل بس: كل نسخة معروضة مؤكدة في بياناتنا إنها بالبطارية.',
};
export const bevCopy = (l: BevLocale): BevCopy => (l === 'ar' ? AR : EN);
