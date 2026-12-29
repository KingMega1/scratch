import 'server-only';
import { showDrafts } from '@/lib/deploy-env';
import type { Locale } from '@/lib/i18n/config';

/* CMS boundary for editorial content ONLY: News, Guides, Insights.
   Never in CMS: vehicle facts (GitHub registry), recommendation rules (P1), customer identity (identity service).
   S1: in-repo stub provider (STUB_CONTENT). S2: headless CMS adapter implementing the same interface,
   with editorial workflow, scheduled publish and preview tokens (server-only CMS_API_TOKEN). */

export type ContentType = 'news' | 'guide' | 'insight';
export interface ContentItem {
  slug: string;
  type: ContentType;
  status: 'published' | 'draft';
  publishedAt: string | null;
  title: Record<Locale, string>;
  summary: Record<Locale, string>;
  body: Record<Locale, string[]>;
  relatedModelIds: string[]; // references into the vehicle registry by stable ID; no vehicle facts copied in
  tags: string[];
  images?: { src: string; alt: Record<Locale, string> }[]; // first image is the card/cover image
}

export interface ContentProvider {
  list(opts?: { type?: ContentType; includeDrafts?: boolean }): Promise<ContentItem[]>;
  get(slug: string): Promise<ContentItem | null>;
  relatedTo(modelId: string): Promise<ContentItem[]>;
}

/* Placeholder editorial items for layout review. status 'draft': rendered with a visible "Draft" tag,
   excluded from sitemap, noindex. They state no vehicle prices or specs. */
const STUB_CONTENT: ContentItem[] = [
  {
    slug: 'xpeng-l03-egypt-launch', type: 'news', status: 'published', publishedAt: '2026-11-22', relatedModelIds: [], tags: ["xpeng", "launch", "prices"],
    title: { ar: "XPENG L03 وصلت مصر بسعر 1,750,000 جنيه", en: "XPENG L03 arrives in Egypt at EGP 1,750,000" },
    summary: { ar: "SUV كوبيه بمولّد مدى. سعر الفئة Premium والأرقام الأساسية.", en: "A range-extender coupe SUV. Premium price and key figures." },
    body: {
      ar: ["وصلت XPENG L03 مصر. هي SUV كوبيه بمولّد مدى: الموتور الكهربائي هو اللي بيحرّك العربية دايمًا، والمولّد بيشحن البطارية في المشاوير الطويلة.", "سعر الفئة Premium عند الإطلاق: 1,750,000 جنيه مصري. ده السعر المعلن من الموزّع.", "حسب كتيّب XPENG: المدى المجمّع 1,017 كم (WLTP)، والمدى بالكهربا فقط 215 كم (WLTP)، من 0 إلى 100 في 6.8 ثانية، والشحن السريع من 10 إلى 80% في 20 دقيقة أو أقل، وسعة الشنطة 539 لتر.", "أرقام الكتيّب عالمية، والمواصفات في مصر ممكن تختلف. هنأكد أي فرق ونحدّث الصفحة."],
      en: ["The XPENG L03 has arrived in Egypt. It is a coupe SUV with a range extender: the electric motor always drives the car, and the generator charges the battery on longer trips.", "Launch price for the Premium version: EGP 1,750,000, as announced by the distributor.", "Per the XPENG brochure: combined range 1,017 km (WLTP), electric-only range 215 km (WLTP), 0 to 100 km/h in 6.8 seconds, fast charging from 10 to 80% in 20 minutes or less, and a 539-litre trunk.", "The brochure figures are global, and Egyptian-market specifications may differ. We will confirm any difference and update this page."],
    },
    images: [{"src": "/media/news/xpeng-l03-1.jpg", "alt": {"ar": "XPENG L03 وصلت مصر", "en": "XPENG L03 arrives in Egypt"}}, {"src": "/media/news/xpeng-l03-2.jpg", "alt": {"ar": "سعر XPENG L03 Premium: 1,750,000 جنيه", "en": "XPENG L03 Premium price: EGP 1,750,000"}}, {"src": "/media/news/xpeng-l03-3.jpg", "alt": {"ar": "يعني إيه مولّد مدى", "en": "What a range extender means"}}, {"src": "/media/news/xpeng-l03-4.jpg", "alt": {"ar": "أرقام XPENG L03", "en": "XPENG L03 key figures"}}, {"src": "/media/news/xpeng-l03-5.jpg", "alt": {"ar": "رشّحلي عربية على CarIndexed", "en": "Find my car on CarIndexed"}}],
  },
  {
    slug: 'soueast-2027-egypt-prices', type: 'news', status: 'published', publishedAt: '2026-11-22', relatedModelIds: [], tags: ["soueast", "prices"],
    title: { ar: "أسعار Soueast في مصر 2027 وفئة S06 Highline Plus الجديدة", en: "Soueast Egypt 2027 prices and the new S06 Highline Plus" },
    summary: { ar: "كل الفئات من 1,090,000 لـ 1,849,000 جنيه، والضمان والصيانة.", en: "All versions from EGP 1,090,000 to 1,849,000, plus warranty and service." },
    body: {
      ar: ["أسعار Soueast في مصر لموديل 2027 بتبدأ من 1,090,000 جنيه لفئة S05 Highline، وبتوصل لـ 1,849,000 جنيه لفئة S08DM Intelligent الهجين.", "فئة جديدة في S06: Highline Plus بسعر 1,390,000 جنيه. أعلى من Highline (1,370,000) بـ 20,000 جنيه، وأقل من Premium (1,510,000) بـ 120,000 جنيه.", "بقية فئات البنزين: S07 Highline 1,415,000 وS07 Premium 1,555,000 وS09 Flagship 1,620,000 جنيه. الهجين القابل للشحن: S06DM Intelligent 1,689,000 وS08DM Intelligent 1,849,000 جنيه.", "الضمان: 6 سنين أو 150,000 كم للسيارة، و10 سنين أو 1,000,000 كم لموتور البنزين، و8 سنين أو 160,000 كم لبطارية الهجين. صيانة مجانية 4 سنين أو 60,000 كم لفترة محدودة. الشروط والأحكام تنطبق."],
      en: ["Soueast 2027 prices in Egypt start at EGP 1,090,000 for the S05 Highline and reach EGP 1,849,000 for the S08DM Intelligent plug-in hybrid.", "New S06 version: the Highline Plus at EGP 1,390,000. That is EGP 20,000 above the Highline (1,370,000) and EGP 120,000 below the Premium (1,510,000).", "Other petrol versions: S07 Highline 1,415,000, S07 Premium 1,555,000 and S09 Flagship 1,620,000. Plug-in hybrids: S06DM Intelligent 1,689,000 and S08DM Intelligent 1,849,000.", "Warranty: 6 years or 150,000 km for the car, 10 years or 1,000,000 km for the petrol engine, and 8 years or 160,000 km for the hybrid battery. Free service for 4 years or 60,000 km for a limited time. Terms and conditions apply."],
    },
    images: [{"src": "/media/news/soueast-2027-1.jpg", "alt": {"ar": "أسعار Soueast في مصر 2027", "en": "Soueast Egypt prices 2027"}}, {"src": "/media/news/soueast-2027-2.jpg", "alt": {"ar": "Soueast S06 Highline Plus فئة جديدة", "en": "Soueast S06 Highline Plus, new version"}}, {"src": "/media/news/soueast-2027-3.jpg", "alt": {"ar": "أسعار فئات البنزين", "en": "Petrol version prices"}}, {"src": "/media/news/soueast-2027-4.jpg", "alt": {"ar": "الهجين القابل للشحن", "en": "Plug-in hybrids"}}, {"src": "/media/news/soueast-2027-5.jpg", "alt": {"ar": "اختار حسب ميزانيتك", "en": "Choose by budget"}}, {"src": "/media/news/soueast-2027-6.jpg", "alt": {"ar": "الضمان والصيانة", "en": "Warranty and service"}}],
  },
  {
    slug: 'xtrail-vs-xpeng-g7-egypt', type: 'news', status: 'published', publishedAt: '2026-12-04', relatedModelIds: [], tags: ["nissan", "xpeng", "comparison", "prices"],
    title: { ar: "X-TRAIL ولا XPENG G7: مين يكسب؟", en: "X-TRAIL or XPENG G7: which wins?" },
    summary: { ar: "مقارنة أسعار ومواصفات X-TRAIL الجديدة وXPENG G7 في مصر، ومين المناسب ليك.", en: "Prices and specs of the new X-TRAIL and the XPENG G7 in Egypt, and which one fits you." },
    body: {
      ar: ["نيسان طرحت X-TRAIL بالشكل الجديد بفئتين: ACENTA بـ2,300,000 جنيه (دفع أمامي، 201 حصان، 5 مقاعد) وTEKNA بـ2,500,000 (دفع كلي، 211 حصان، 7 مقاعد). وفي قائمة ديسمبر، XPENG G7 RWD Flagship بقت 2,350,000 جنيه.", "الفرق في الاستخدام: X-TRAIL مالهاش فيشة. موتور البنزين بيولّد كهربا، والاستهلاك المنشور 5.7 لتر لكل 100 كم لـACENTA و6.2 لـTEKNA (طريقة القياس غير معلنة). G7 بتتشحن ومعاها مولّد بنزين، ومداها على الكهربا 430 كم حسب الشركة، وشنطتها 779 لتر قصاد 575 لتر في ACENTA. طرق القياس ممكن تختلف.", "الضمان: X-TRAIL ضمان 5 سنين أو 150,000 كم وصيانة مجانية 5 سنين أو 100,000 كم. G7 ضمان 5 سنين أو 120,000 كم، والبطارية 8 سنين أو 160,000 كم. اطلب شروط البطارية والصيانة مكتوبة قبل ما تحجز.", "التسجيل: من سبتمبر 2025 لأغسطس 2026 (من غير يونيو) اتسجل 409 X-TRAIL. الرقم بيعبّر عن تسجيلات مش مبيعات، وقبل الشكل الجديد. مفيش عدد مقاعد مؤكد لـG7 لحد دلوقتي.", "الحكم: محتاج 7 مقاعد أو دفع كلي؟ X-TRAIL TEKNA. 5 مقاعد كفاية ومفيش شاحن؟ X-TRAIL ACENTA. عندك شاحن في البيت وعايز قوة وشنطة أكبر؟ XPENG G7. أسعار X-TRAIL ومواصفاتها من معلومات الإطلاق المنشورة، ولسه ما شفناش قائمة أسعار رسمية من نيسان. هنأكد ونحدّث الصفحة."],
      en: ["Nissan launched the facelifted X-TRAIL in two versions: the ACENTA at EGP 2,300,000 (front-wheel drive, 201 hp, 5 seats) and the TEKNA at EGP 2,500,000 (all-wheel drive, 211 hp, 7 seats). On the December list, the XPENG G7 RWD Flagship is EGP 2,350,000.", "Day to day: the X-TRAIL has no plug. Its petrol engine generates electricity, and published fuel use is 5.7 L/100 km for the ACENTA and 6.2 for the TEKNA (test cycle not stated). The G7 plugs in and has a petrol generator; its electric range is 430 km per the company, and its boot is 779 litres against 575 in the ACENTA. Test methods may differ.", "Warranty: X-TRAIL 5 years or 150,000 km, plus free service for 5 years or 100,000 km. G7 5 years or 120,000 km, and the battery 8 years or 160,000 km. Ask for the battery and service terms in writing before you book.", "Registrations: from September 2025 to August 2026 (June missing), 409 X-TRAILs were registered. These are registrations, not sales, and they predate the facelift. The G7 seat count is not confirmed yet.", "Verdict: need 7 seats or all-wheel drive? X-TRAIL TEKNA. Five seats are enough and no charger? X-TRAIL ACENTA. A charger at home and you want more power and boot space? XPENG G7. X-TRAIL prices and specs come from published launch information, and we have not yet seen an official Nissan price list. We will confirm and update this page."],
    },
    images: [{"src": "/media/news/xtrail-g7-1.png", "alt": {"ar": "X-TRAIL TEKNA ولا XPENG G7", "en": "X-TRAIL TEKNA or XPENG G7"}}, {"src": "/media/news/xtrail-g7-2.png", "alt": {"ar": "مقارنة X-TRAIL وXPENG G7", "en": "X-TRAIL and XPENG G7 compared"}}, {"src": "/media/news/xtrail-g7-3.png", "alt": {"ar": "الحكم", "en": "The verdict"}}],
  },
  {
    slug: 'xpeng-december-2026-price-list-egypt', type: 'news', status: 'published', publishedAt: '2026-12-05', relatedModelIds: [], tags: ["xpeng", "prices", "price-list"],
    title: { ar: "XPENG بكام في ديسمبر 2026؟ القائمة كاملة", en: "XPENG prices in Egypt, December 2026: the full list" },
    summary: { ar: "9 موديلات من XPENG بأسعارها حسب قائمة ديسمبر 2026، من 1,430,000 لحد 3,950,000 جنيه.", en: "Nine XPENG models and their prices on the December 2026 list, from EGP 1,430,000 to EGP 3,950,000." },
    body: {
      ar: ["قائمة أسعار XPENG لشهر ديسمبر 2026 فيها 9 موديلات، من M03+ FWD بـ1,430,000 جنيه لحد GX Flagship بـ3,950,000 جنيه.", "الفئات الكهربائية (EV): M03+ FWD بـ1,430,000. P7+ RWD Flagship بـ2,199,900. G6 RWD Flagship بـ2,220,000. G9 RWD Premium بـ2,790,000. G9 RWD Flagship بـ2,890,000. NEXT P7 AWD Performance بـ2,899,900. G9 AWD Performance بـ3,150,000.", "فئات REEV وSuper REEV: L03 RWD Premium بـ1,750,000. P7+ REEV-RWD Flagship بـ2,249,900. G7 RWD Flagship بـ2,350,000. X9 Flagship بـ3,649,000. GX Flagship بـ3,950,000.", "بين 2,199,900 و2,350,000 جنيه فيه 4 اختيارات: P7+ RWD Flagship وG6 RWD Flagship وP7+ REEV-RWD Flagship وG7 RWD Flagship. الفرق بين أرخصهم وأغلاهم 150,100 جنيه. وعلى P7+، نسخة المولّد بزيادة 50,000 جنيه عن النسخة الكهربائية.", "الأسعار حسب قائمة أسعار XPENG، ديسمبر 2026. قبل ما تشتري، اطلب من الوكيل سعر الفئة والتجهيزات مكتوبين."],
      en: ["The XPENG price list for December 2026 has 9 models, from the M03+ FWD at EGP 1,430,000 to the GX Flagship at EGP 3,950,000.", "Electric (EV) versions: M03+ FWD EGP 1,430,000. P7+ RWD Flagship EGP 2,199,900. G6 RWD Flagship EGP 2,220,000. G9 RWD Premium EGP 2,790,000. G9 RWD Flagship EGP 2,890,000. NEXT P7 AWD Performance EGP 2,899,900. G9 AWD Performance EGP 3,150,000.", "REEV and Super REEV versions: L03 RWD Premium EGP 1,750,000. P7+ REEV-RWD Flagship EGP 2,249,900. G7 RWD Flagship EGP 2,350,000. X9 Flagship EGP 3,649,000. GX Flagship EGP 3,950,000.", "Between EGP 2,199,900 and EGP 2,350,000 there are four choices: the P7+ RWD Flagship, G6 RWD Flagship, P7+ REEV-RWD Flagship and G7 RWD Flagship. The gap between the cheapest and the dearest is EGP 150,100. On the P7+, the range-extender version costs EGP 50,000 more than the electric one.", "Prices follow the XPENG price list, December 2026. Before you buy, ask the dealer for the version price and equipment in writing."],
    },
    images: [{"src": "/media/news/xpeng-dec-1.jpg", "alt": {"ar": "XPENG بكام في ديسمبر", "en": "XPENG prices in December"}}, {"src": "/media/news/xpeng-dec-2.jpg", "alt": {"ar": "فئات REEV وSuper REEV", "en": "REEV and Super REEV versions"}}, {"src": "/media/news/xpeng-dec-3.jpg", "alt": {"ar": "الفئات الكهربائية", "en": "Electric versions"}}, {"src": "/media/news/xpeng-dec-4.jpg", "alt": {"ar": "4 اختيارات بفرق 150,100 جنيه", "en": "Four choices within EGP 150,100"}}],
  },
  {
    slug: 'xpeng-september-vs-december-2026-prices', type: 'news', status: 'published', publishedAt: '2026-12-06', relatedModelIds: [], tags: ["xpeng", "prices", "price-change"],
    title: { ar: "XPENG من سبتمبر لديسمبر: إيه اللي اتغير في السعر؟", en: "XPENG from September to December: what changed in price?" },
    summary: { ar: "قارنّا سعر فئتين من XPENG بين سبتمبر وديسمبر 2026: X9 Flagship زاد 50,000 جنيه، وG9 AWD Performance ثابت.", en: "We compared two XPENG versions between September and December 2026: the X9 Flagship rose EGP 50,000, and the G9 AWD Performance is unchanged." },
    body: {
      ar: ["## إيه اللي اتغير؟", "X9 Flagship كان 3,599,000 جنيه في سبتمبر، وبقى 3,649,000 جنيه في قائمة ديسمبر. يعني زيادة 50,000 جنيه. أما G9 AWD Performance فسعره 3,150,000 جنيه في الشهرين.", "## إزاي قارنّا؟", "سعر ديسمبر من قائمة أسعار XPENG. سعر سبتمبر من صفحات السوق اللي جمعناها بين 10 و13 سبتمبر 2026، وده مش سعر رسمي من الشركة. سعر X9 في سبتمبر جه من مصدر سوق واحد، وسعر G9 اتأكد من مصدرين. قارنّا سعر بسعر لما اسم الفئة يتطابق في المصدرين، وبس.", "## إيه اللي ما قارنّاهوش؟", "باقي موديلات القائمة ما قارنّاهاش. مصدر سبتمبر ما حدّدش الفئة في GX وG7 وL03، وأسماء الفئات مختلفة في M03 وP7 وG6. المقارنة بين فئتين مش متطابقتين بتدّي رقم غلط.", "## يعني اشتري ولا استنى؟", "الأرقام دي بتوصف اللي حصل، مش اللي هيحصل. قبل ما تشتري، اطلب من الوكيل سعر الفئة والتجهيزات مكتوبين."],
      en: ["## What changed?", "The X9 Flagship was EGP 3,599,000 in September and is EGP 3,649,000 on the December list: EGP 50,000 more. The G9 AWD Performance is EGP 3,150,000 in both months.", "## How we compared", "The December price comes from the XPENG price list. The September price comes from market pages we collected between 10 and 13 September 2026, which is not an official company price. The September X9 price came from one market source, and the G9 price was confirmed by two. We compared price to price only when the version name matches in both sources.", "## What we did not compare", "We did not compare the rest of the list. The September source does not state the version for the GX, G7 and L03, and version names differ for the M03, P7 and G6. Comparing two versions that do not match gives a wrong number.", "## So, buy or wait?", "These numbers describe what happened, not what will happen. Before you buy, ask the dealer for the version price and equipment in writing."],
    },
    images: [{"src": "/media/news/xpeng-sd-1.jpg", "alt": {"ar": "اشتري ولا استنى؟ XPENG من سبتمبر لديسمبر", "en": "Buy or wait? XPENG from September to December"}}, {"src": "/media/news/xpeng-sd-2.jpg", "alt": {"ar": "X9 زاد 50,000 جنيه", "en": "X9 up EGP 50,000"}}, {"src": "/media/news/xpeng-sd-3.jpg", "alt": {"ar": "G9 ثابت على سعره", "en": "G9 price unchanged"}}, {"src": "/media/news/xpeng-sd-4.jpg", "alt": {"ar": "ليه موديلين بس؟", "en": "Why only two models?"}}],
  },
  {
    slug: 'citroen-c5-aircross-advanced-vs-emeraude-egypt', type: 'news', status: 'published', publishedAt: '2026-12-29', relatedModelIds: [], tags: ["citroen", "c5-aircross", "comparison", "safety"],
    title: { ar: "سيتروين C5 AIRCROSS في مصر: إيه اللي ناقص الفئة الأساسية ADVANCED مقارنة بـ ÉMERAUDE؟", en: "Citroën C5 AIRCROSS in Egypt: what the base ADVANCED trim lacks versus ÉMERAUDE" },
    summary: { ar: "6 مساعدات سواقة مش موجودة في الفئة الأساسية ADVANCED، حسب كتالوج الموزع في مصر صفحتي 15 و16.", en: "Six driver assists are missing on the base ADVANCED trim, per the Egypt distributor brochure, pages 15 and 16." },
    body: {
      ar: [
        "لو بتفكر تشتري سيتروين C5 AIRCROSS الجديدة في مصر، السؤال الأهم مش بس السعر: الفئة الأساسية ADVANCED ناقصها إيه عن ÉMERAUDE؟ الإجابة هنا من كتالوج الموزع في مصر (كسراوي جروب) صفحتي 15 و16. المقال ده مش بيذكر أسعار، وسعر ÉMERAUDE الحالي لسه ما اتأكدش منه.",
        "## 6 مساعدات سواقة مش موجودة في ADVANCED",
        "مساعد تغيير المسار. مساعد التمركز في الحارة. كشف النقطة العمياء الموسّع. تنبيه المرور الخلفي. ضبط السرعة في المنحنيات. ضبط ذكي للسرعة حسب الطريق قدامك.",
        "كلها موجودة في ÉMERAUDE، وكمان في ULTIMATE بحسب الكتالوج.",
        "اللي موجود في ADVANCED: 6 إيرباج، مثبت سرعة تفاعلي، فرامل طوارئ نشطة (Active Safety Brake)، ومساعد حفظ المسار (Active Lane Keeping Assist).",
        "4 حاجات راحة ناقصة كمان: السقف البانوراما، شنطة كهربا بتتفتح بالقدم، تدفئة المقود، وتدفئة الكراسي الأمامية.",
        "## مين يختار إيه؟",
        "لو مشاويرك مدينة في الأغلب، الأساسية ممكن تكفيك. لو بتسافر كتير على الطرق السريعة، المساعدات الستة هي سبب مقنع تبدأ من ÉMERAUDE.",
        "## ملاحظات المصدر",
        "الصورة توضيحية من صور سيتروين مصر الرسمية ومش مربوطة بفئة معينة. المقال ده مش بيذكر أسعار، وسعر ÉMERAUDE الحالي لسه ما اتأكدش منه. للمقارنة بين اختياراتك زور كار إندكسد.",
      ],
      en: [
        "If you are considering the new Citroën C5 AIRCROSS in Egypt, price is not the only question: what does the base ADVANCED trim lack compared with ÉMERAUDE? The answer below comes from the Egypt distributor brochure (Kasrawy Group), pages 15 and 16. This article does not quote prices; ÉMERAUDE's current price is not yet confirmed.",
        "## Six driver assists missing on ADVANCED",
        "Lane change assist, lane positioning assist, extended blind spot detection, rear cross traffic alert, curve speed adaptation, and anticipated speed adaptation for the road ahead.",
        "ÉMERAUDE has all six, and so does ULTIMATE, per the brochure.",
        "What ADVANCED keeps: 6 airbags, adaptive cruise control, Active Safety Brake and Active Lane Keeping Assist.",
        "Four comfort items are also missing: panoramic roof, hands-free tailgate, heated steering wheel and heated front seats.",
        "## Who should step up?",
        "If most trips are in the city, the base trim may be enough. If you drive long highway trips often, the six assists are a solid reason to start from ÉMERAUDE.",
        "## Source notes",
        "The photo is illustrative, from Citroën Egypt official imagery, and is not tied to a specific trim. This article does not quote prices; ÉMERAUDE's current price is not yet confirmed. Compare your options on CarIndexed.",
      ],
    },
    images: [{"src": "/media/p2/models/citroen-c5-aircross.webp", "alt": {"ar": "سيتروين C5 AIRCROSS زرقاء غامقة، صورة توضيحية مش مربوطة بفئة", "en": "Dark blue Citroën C5 AIRCROSS, illustrative photo not tied to a trim"}}],
  },
  {
    slug: 'official-vs-listing-prices', type: 'insight', status: 'draft', publishedAt: null, relatedModelIds: [], tags: ['prices', 'methodology'],
    title: { ar: 'ليه سعر الوكيل غير سعر الإعلانات', en: 'Why official and listing prices differ' },
    summary: { ar: 'الفرق بين الرقمين معناه إيه بالنسبالك.', en: 'What the gap between the two numbers means for you.' },
    body: {
      ar: ['السعر الرسمي هو اللي الوكيل بينشره للفئة. سعر الإعلانات هو اللي معروض في مواقع البيع، وممكن يكون أعلى أو أقل.', 'عشان كده بنكتب حالة السعر جنب كل رقم، ومش بنخلط بين الاتنين.'],
      en: ['The official price is what the distributor publishes for a version. A listing price is what sellers advertise, and it can be higher or lower.', 'That is why every figure on CarIndexed carries its state, and we never mix the two.'],
    },
  },
  {
    slug: 'before-you-set-a-budget', type: 'guide', status: 'draft', publishedAt: null, relatedModelIds: [], tags: ['budget'],
    title: { ar: 'قبل ما تحدد ميزانيتك', en: 'Before you set a budget' },
    summary: { ar: 'أسئلة بسيطة توفّر عليك وقت في المعارض.', en: 'Simple questions that save you time at the showroom.' },
    body: {
      ar: ['حدد إذا كان الرقم ده أقصى حاجة ولا في حدوده. واسأل نفسك هتسوق فين أكتر: في المدينة ولا مشاوير طويلة.', 'وبعد كده قارن الفئات، مش بس الموديلات.'],
      en: ['Decide whether the number is a hard maximum or a target. Then ask where you will drive most: city traffic or long trips.', 'After that, compare versions, not just models.'],
    },
  },
  {
    slug: 'reading-registrations', type: 'insight', status: 'draft', publishedAt: null, relatedModelIds: [], tags: ['market'],
    title: { ar: 'التسجيلات بتقولك إيه', en: 'What registration numbers tell you' },
    summary: { ar: 'إزاي تقرا أرقام التسجيل من غير ما تتلخبط.', en: 'How to read registration numbers without being misled.' },
    body: {
      ar: ['التسجيلات بتوريك العربيات اللي الناس اشترتها فعلًا، مش اللي معروضة بس.', 'رقم عالي معناه انتشار، مش بالضرورة إن العربية تناسبك.'],
      en: ['Registrations show what people actually bought, not just what is on sale.', 'A high number means a car is common, not that it suits you.'],
    },
  },
];

class StubContentProvider implements ContentProvider {
  async list(opts: { type?: ContentType; includeDrafts?: boolean } = {}) {
    return STUB_CONTENT.filter(c => (!opts.type || c.type === opts.type) && (showDrafts() && opts.includeDrafts === true || c.status === 'published'));
  }
  async get(slug: string) { return STUB_CONTENT.find(c => c.slug === slug && (showDrafts() || c.status === 'published')) ?? null; }
  async relatedTo(modelId: string) { return STUB_CONTENT.filter(c => (showDrafts() || c.status === 'published') && (c.relatedModelIds.includes(modelId) || (c.type !== 'news' && c.tags.includes('prices')))); } // brand news appears only on the cars it names
}

let provider: ContentProvider | null = null;
export const content = (): ContentProvider => (provider ??= new StubContentProvider());
