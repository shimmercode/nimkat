import type { Metadata, Viewport } from 'next';
import {siteUrl} from '../server/seo';
import JsonLd from '../components/JsonLd';
import Providers from './providers';
import '../styles/tailwind.css';
import '../styles/fonts.css';
import '../styles/global.css';
import '../styles/interactions.css';
import '../styles/support.css';
import '../styles/journal.css';
import '../styles/community.css';
import '../styles/loyalty.css';
import '../styles/onboarding.css';
import '../styles/home-addons.css';
import '../styles/responsive.css';

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content' };

const canonicalSite=siteUrl();
export const metadata: Metadata = {
 ...(canonicalSite?{metadataBase:new URL(canonicalSite)}:{robots:{index:false,follow:false}}),
 alternates:{types:{'application/rss+xml':'/rss.xml'}},
 openGraph:{locale:'fa_IR',siteName:'نیمکت',type:'website'},
 twitter:{card:'summary_large_image'},
  title: { default: 'نیمکت | رزرو کلاس با استاد دلخواه', template: '%s | نیمکت' },
  description: 'جستجو و رزرو کلاس آنلاین و حضوری با استاد دلخواه در نیمکت.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="fa" dir="rtl">
    <head>
      {/* فونت بدنه از سرور خودمان — preload برای کاهش LCP (بخش ۲۹ چک‌لیست ممیزی نهایی) */}
      <link rel="preload" href="/fonts/YekanBakhFaNum-Regular.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      {/* M33 (CLS): وزن‌های پرکاربرد متن بالای صفحه باید قبل از اولین رندر برسند تا
          پنجرهٔ font-display:swap باعث جابه‌جایی متن نشود. fetchpriority=low تا
          در لینک کند (Slow3G) با HTML/CSS/JS رقابت نکنند. */}
      <link rel="preload" href="/fonts/YekanBakhFaNum-SemiBold.woff2" as="font" type="font/woff2" crossOrigin="anonymous" fetchPriority="low" />
      <link rel="preload" href="/fonts/YekanBakhFaNum-Bold.woff2" as="font" type="font/woff2" crossOrigin="anonymous" fetchPriority="low" />
      <link rel="preload" href="/fonts/YekanBakhFaNum-ExtraBold.woff2" as="font" type="font/woff2" crossOrigin="anonymous" fetchPriority="low" />
      <link rel="preload" href="/fonts/YekanBakhFaNum-Black.woff2" as="font" type="font/woff2" crossOrigin="anonymous" fetchPriority="low" />
    </head>
    <body>{canonicalSite&&<JsonLd data={{'@context':'https://schema.org','@type':'Organization',name:'نیمکت',url:canonicalSite}}/>}<Providers>{children}</Providers></body></html>;
}
