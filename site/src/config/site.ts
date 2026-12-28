/** One place for facts about the site and its owner. Pages and the <head> read from here. */
export const site = {
  url: 'https://yezhengmarketing.com',
  name: 'Ye Zheng',
  title: 'Ye Zheng · Growth & personalization',
  description:
    'Ye Zheng works on growth and personalization at BMO in Toronto: go-to-market from test plan to launch, and the tools that make teams faster.',
  person: {
    name: 'Ye Zheng',
    jobTitle: 'Growth & personalization',
    worksFor: 'BMO',
    city: 'Toronto',
    region: 'ON',
    country: 'CA',
    /** Public profiles (LinkedIn, GitHub). Add the real URLs before launch; none are guessed here. */
    sameAs: [] as string[],
  },
  locales: {
    en: { lang: 'en', og: 'en_CA', label: 'English' },
    zh: { lang: 'zh-CN', og: 'zh_CN', label: '中文' },
  },
  themeColor: '#0b0f33',
  /** Pages that carry noindex while they are drafts. Kept out of the sitemap. */
  unlisted: ['/work/campaign-review-agent/'],
} as const;

export type Locale = keyof typeof site.locales;
