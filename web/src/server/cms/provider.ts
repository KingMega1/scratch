import 'server-only';
import { showDrafts } from '@/lib/deploy-env';
import type { Locale } from '@/lib/i18n/config';

/* CMS boundary for editorial content ONLY: News, Guides, Insights.
   Never in CMS: vehicle facts (GitHub registry), recommendation rules (P1), customer identity (identity service).
   S1: in-repo stub provider (STUB_CONTENT). S2: headless CMS adapter implementing the same interface,
   with editorial workflow, scheduled publish and preview tokens (server-only CMS_API_TOKEN). */

export type ContentType = 'news' | 'guide' | 'insight';
export interface EditorialTable { caption: string; headers: string[]; rows: string[][]; nowrapColumn?: number; }
export interface EditorialImage { src: string; alt: Record<Locale, string>; width?: number; height?: number;
  press?: { credit: string; sourceUrl: string; termsUrl: string; scope: Record<Locale, string>; changes: Record<Locale, string>; originalSha256: string; servedSha256: string }; }
export interface ContentItem {
  slug: string;
  type: ContentType;
  status: 'published' | 'draft';
  publishedAt: string | null;
  updatedAt?: string; // dateModified for Article JSON-LD; defaults to publishedAt
  seo?: { title: Record<Locale, string>; description: Record<Locale, string> }; // optional search title/description, else title/summary
  title: Record<Locale, string>;
  summary: Record<Locale, string>;
  body: Record<Locale, string[]>;
  comparisonTable?: Record<Locale, EditorialTable>; // optional structured, localized editorial evidence table
  relatedModelIds: string[]; // references into the vehicle registry by stable ID; no vehicle facts copied in
  tags: string[];
  images?: EditorialImage[]; // first image is the card/cover image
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
    "slug": "sentra-vs-hyundai-elantra-commute-transmission-guide",
    "type": "guide",
    "status": "published",
    "publishedAt": "2027-01-02",
    "relatedModelIds": [
      "nissan-sentra",
      "hyundai-elantra"
    ],
    "tags": [
      "egypt",
      "sedans",
      "test-drive",
      "transmission",
      "nissan",
      "hyundai",
      "buyer-guide"
    ],
    "title": {
      "ar": "Nissan Sentra ولا Hyundai Elantra AD؟ جرّب الفتيسين في نفس المشوار",
      "en": "Nissan Sentra vs Hyundai Elantra AD: test both transmissions on the same commute"
    },
    "summary": {
      "ar": "لو أغلب مشاويرك في الزحمة، Nissan Sentra Premium فيها Xtronic CVT، ومواصفات الفئة Hyundai Elantra AD Baseline موديل 2027 بتحدد أوتوماتيك 6 نقلات. قبل ما تختار، جرّب العربيتين في نفس ظروف يومك.",
      "en": "The Nissan Sentra Premium has Xtronic CVT; an Egyptian dealer specification identifies the Hyundai Elantra AD Baseline MY2027 as six-speed automatic. Before choosing, compare both on a route that represents your everyday driving."
    },
    "seo": {
      "title": {
        "ar": "Nissan Sentra ولا Hyundai Elantra AD؟ دليل تجربة الفتيس",
        "en": "Nissan Sentra vs Hyundai Elantra AD: test-drive guide"
      },
      "description": {
        "ar": "قارن Nissan Sentra Premium CVT وHyundai Elantra AD Baseline 2027 أوتوماتيك 6 نقلات، واختبر إحساس السواقة في مشوارك اليومي بقائمة عملية وآمنة.",
        "en": "Sentra Premium Xtronic CVT vs Elantra AD Baseline 2027 six-speed automatic: a safe commute test-drive checklist to help buyers in Egypt decide."
      }
    },
    "body": {
      "ar": [
        "## الفرق اللي يستاهل تجربته",
        "مواصفات Nissan Egypt بتحدد Xtronic CVT لفئة Nissan Sentra Premium. صفحة مواصفات الموزع المحلي Ellaithy Auto Group لفئة Hyundai Elantra AD 1.6 AT Baseline موديل 2027 بتحدد أوتوماتيك 6 نقلات، ومراجعة إخبارية محلية بتاريخ 6 نوفمبر 2026 بتدعم مواصفة الفتيس لموديل AD المذكور. راجعنا المصدرين في 1 يناير 2027. المعلومة التانية تخص Baseline موديل 2027 بالضبط، ومش بنعممها على باقي الفئات أو على CN7.",
        "الـ CVT هو نوع أوتوماتيك بيغير نسبة النقل بشكل متصل؛ وناقل الحركة ذو 6 نقلات بيستخدم نسب نقل ثابتة. طريقة الاستجابة بتعتمد على نظام العربية بالكامل وطريقة السواقة. المواصفات مش دليل كافي على مين أريح أو أوفر أو أسرع. إحنا ما عملناش اختبار قيادة مقارن للعربيتين.",
        "## 1. جرّب مشوار شبه يومك",
        "اتفق مع المعرضين على تجربة قيادة بطريق آمن ومسموح، قريب من استخدامك: شوارع فيها وقوف وحركة، تقاطع، وجزء من طريق أسرع لو متاح بأمان. حاول تجرّب في ظروف متقاربة، بنفس السائق وعدد الركاب واستخدام التكييف العادي. لو واحدة اتجربت في طريق فاضي والتانية في الزحمة، سجّل الاختلاف وما تعتبرش المقارنة عادلة.",
        "## 2. ركّز على 3 مواقف",
        "[[comparison-table]]",
        "لو تقدر، خلي شخص معاك يلاحظ راحته في الكرسي الخلفي. ممكن العربية تكون مريحة للسائق بس إحساس العيلة مختلف. ما تعملش تسارع مفاجئ أو اندماج غير آمن عشان تختبرها. التزم بالسرعة ومسافات الأمان وتعليمات المعرض. سجل كل حاجة بعد ما تركن في مكان آمن.",
        "## 3. سجّل اللي يهمك قبل ما تنسى",
        "ادي كل موقف تقييم شخصي من 1 لـ5 لكل عربية: 1 يعني غير مريح بالنسبالك، 3 يعني مقبول، و5 يعني مريح جداً. حدد أهم موقفين بالنسبة لك قبل التجربة، واعطيهم وزن أكبر في قرارك. جنب التقييم اكتب سبب قصير، زي «في الزحمة كنت مرتاح في بداية الحركة». لو موقف ما حصلش، اكتب «لم يتم التقييم» بدل ما تخمّن. ده تقييم لراحتك الشخصية، مش قياس للأداء.",
        "## 4. لو عربية التجربة مش نفس الفئة",
        "اطلب من المعرض تأكيد اسم الفئة وسنة الموديل ونوع الفتيس وفرق التجهيزات في عرض مكتوب. ما تعتمدش على تجربة فئة مختلفة أو كتالوج قديم في تحديد مواصفات العربية اللي هتشتريها. لو فرق التجهيز أو الفتيس ممكن يغيّر إحساسك، اطلب تجربة للفئة المقصودة أو تأكيد المواصفة.",
        "## القرار",
        "لو معظم استخدامك في الزحمة، خلي سهولة التحكم وراحة بداية الحركة والوقوف والتحرك أهم من اسم الفتيس. لو معظم مشاويرك فيها طريق أسرع، اهتم بالتحكم في الاندماج الطبيعي الآمن. لو الفرق بالنسبة لك بسيط، خلّي باقي احتياجاتك والميزانية والتجهيزات وشروط الضمان المكتوبة تحسم الاختيار.",
        "شوف تفاصيل [Nissan Sentra](/ar/cars/nissan-sentra) و[Hyundai Elantra](/ar/cars/hyundai-elantra)، واعمل [مقارنة بين العربيتين](/ar/compare?ids=nissan-sentra,hyundai-elantra). ولو لسه محتار، جرب [رشّحلي عربية](/ar/find-my-car) وقولنا ميزانيتك واستخدامك اليومي عشان تضيق الاختيارات على اللي يناسبك.",
        "## أسئلة شائعة",
        "هل Nissan Sentra Premium فيها CVT؟ أيوه، مواصفات Nissan Egypt للفئة Premium بتذكر Automatic Xtronic CVT.",
        "هل Hyundai Elantra AD Baseline موديل 2027 فيها 6 نقلات؟ صفحة مواصفات الموزع المحلي لنفس الفئة والسنة بتذكر أوتوماتيك 6 نقلات. اتأكد من مواصفات العربية نفسها في عرض مكتوب قبل الحجز.",
        "هل CVT أريح أو أوفر في الزحمة؟ مش بالضرورة. النوع لوحده ما يكفيش نحكم على إحساس السواقة أو استهلاك البنزين. التجربة دي مش قياس لاستهلاك الوقود أو الاعتمادية.",
        "هل التقييم بيحدد أحسن عربية للجميع؟ لأ. هو طريقة تقارن بيها راحتك على استخدامك الشخصي؛ مش اختبار أداء أو حكم عام."
      ],
      "en": [
        "## The difference worth testing",
        "Nissan Egypt specifies Xtronic CVT for the Nissan Sentra Premium. The Egyptian dealer Ellaithy Auto Group's specification for Hyundai Elantra AD 1.6 AT Baseline MY2027 identifies a six-speed automatic, corroborated at model-range level by Egyptian motoring reporting dated 6 November 2026. Both sources were checked on 1 January 2027. The six-speed fact is bound to MY2027 Baseline only; it is not extended to other grades or the CN7.",
        "A CVT is an automatic transmission that varies its ratio continuously; a six-speed automatic uses six fixed forward ratios. How either car feels depends on the whole powertrain and the driver's inputs. The labels cannot establish which car is smoother, quicker or more economical. We have not road-tested these two cars against each other.",
        "## 1. Choose a route that resembles your day",
        "Ask both dealers for a safe, approved route that reflects your routine: a street with repeated stops, an ordinary junction and a faster section if one is available safely. Keep the driver, passenger load and normal air-conditioning use similar if possible. If one car is tested on an empty road and the other in heavy traffic, note that difference rather than treating them as equivalent trials.",
        "## 2. Observe three everyday situations",
        "[[comparison-table]]",
        "If possible, take someone who usually travels with you and ask them how the back seat feels. Your own driving comfort may be different from your passengers' experience. Do not force a merge or accelerate abruptly for the sake of this checklist. Follow speed limits, safe distances, traffic rules and dealer instructions. Record your notes only when parked safely.",
        "## 3. Keep a simple scorecard",
        "Give each car a personal comfort score from 1 to 5 for each situation: 1 means uncomfortable, 3 acceptable and 5 very comfortable. Decide which two situations matter most before the drives, and give them greater weight when choosing. Add one sentence explaining each score, such as 'pulling away in traffic felt easy to control'. Mark any situation you could not observe as 'not assessed', rather than guessing. These are personal comfort ratings, not measured performance.",
        "## 4. Confirm the exact car on offer",
        "Ask the dealer to identify the model year, grade, transmission and relevant equipment in the written offer. A drive in another grade or an older brochure does not automatically establish the specification of the car you plan to buy. If the demonstrator differs in a way that matters, request the matching grade or written specification confirmation.",
        "## Make your decision",
        "If your weekday routine is mostly stop-go traffic, give ease of control and repeated stops and starts the most weight. If you frequently join a faster road, prioritise how comfortable ordinary, lawful merging feels. If neither feels meaningfully different for you, let your other needs, budget, equipment and written warranty terms decide.",
        "See the [Nissan Sentra](/en/cars/nissan-sentra) and [Hyundai Elantra](/en/cars/hyundai-elantra) details, then [compare both cars](/en/compare?ids=nissan-sentra,hyundai-elantra). If you still have not settled on a shortlist, use [Find My Car](/en/find-my-car) with your actual budget and driving needs to narrow the options.",
        "## Frequently asked questions",
        "Does the Nissan Sentra Premium have a CVT? Yes. Nissan Egypt specifies Automatic Xtronic CVT for Premium.",
        "Does the Hyundai Elantra AD Baseline MY2027 have six gears? The exact-grade Egyptian dealer specification lists a six-speed automatic. Confirm the specification of the actual vehicle in writing before committing.",
        "Is a CVT always smoother or more economical in traffic? Not necessarily. Transmission type alone is not evidence of driving comfort or fuel use. This checklist does not measure fuel economy or reliability.",
        "Does the scorecard prove which car is best for everybody? No. It helps you compare your comfort against your own driving routine; it is not a performance test or general verdict."
      ]
    },
    "comparisonTable": {
      "ar": {
        "caption": "قائمة تجربة قيادة عملية: سجل النتيجة بعد الوقوف",
        "headers": [
          "الموقف",
          "إيه اللي تلاحظه؟",
          "سؤال لنفسك"
        ],
        "rows": [
          [
            "التحرك من الوقوف بهدوء",
            "الاستجابة لدعسة طبيعية وسهولة التحكم",
            "هل قدرت أتحرك بالراحة اللي تناسبني؟"
          ],
          [
            "الوقوف والتحرك المتكرر",
            "إحساس الانتقال بين الوقوف والحركة",
            "هل اتحركت بسهولة بشكل مريح ومناسب لي؟"
          ],
          [
            "الدخول لطريق أسرع بأمان",
            "استجابة العربية في موقف عادي وآمن",
            "هل حسيت بالراحة والتحكم في المناورة الطبيعية؟"
          ]
        ]
      },
      "en": {
        "caption": "Practical test-drive checklist: record observations after parking",
        "headers": [
          "Situation",
          "What to notice",
          "Ask yourself"
        ],
        "rows": [
          [
            "Pull away gently from a stop",
            "Response to ordinary throttle input and ease of control",
            "Was setting off comfortable for me?"
          ],
          [
            "Repeated stops and starts",
            "How it feels transitioning between moving and stopping",
            "Was the behaviour easy to live with?"
          ],
          [
            "Safe merge onto a faster road",
            "Response in an ordinary, lawful manoeuvre with enough space",
            "Did I feel comfortable and in control?"
          ]
        ]
      }
    }
  },
  {
    "slug": "bmw-mini-january-2027-ga-edition-prices-egypt",
    "type": "news",
    "status": "published",
    "publishedAt": "2027-01-01",
    "updatedAt": "2027-01-02",
    "relatedModelIds": [
      "mini-countryman",
      "bmw-x1",
      "bmw-x2"
    ],
    "tags": [
      "bmw",
      "mini",
      "prices",
      "price-list",
      "ga-edition"
    ],
    "title": {
      "ar": "عروض BMW وMINI في مصر: خصومات تصل إلى 25%، وأنهي GA Edition تناسبك؟",
      "en": "BMW and MINI GA Edition Egypt: up to 25% off for a limited period, and what to compare"
    },
    "summary": {
      "ar": "Global Auto أعلنت عروض GA Edition على فئات مختارة من BMW X1 وX2 وMINI Countryman من 1 يناير 2027 لفترة محدودة. الأسعار المعلنة تبدأ من 1,990,000 جنيه، ومعاها باقة صيانة دورية وضمان. التخفيضات تصل إلى 25%، مش نفس الخصم لكل فئة.",
      "en": "Global Auto announced limited-period GA Edition offers starting 1 January 2027 on selected BMW X1, X2 and MINI Countryman grades. Listed prices start at EGP 1,990,000, with announced periodic maintenance and warranty coverage. Discounts are up to 25%, not uniform across the grades."
    },
    "seo": {
      "title": {
        "ar": "عروض BMW وMINI في مصر يناير 2027 | خصومات تصل إلى 25% على GA Edition",
        "en": "BMW & MINI GA Edition Egypt January 2027 | up to 25% off"
      },
      "description": {
        "ar": "قارن 7 أسعار GA Edition من 1,990,000 جنيه، والصيانة الدورية 3 سنين/60,000 كم والضمان 5 سنين/200,000 كم، وحدد الفئة اللي تناسبك. العرض لفترة محدودة.",
        "en": "Limited GA Edition offers from EGP 1,990,000: seven exact prices, 3-year/60,000 km periodic maintenance, 5-year/200,000 km warranty and a practical shortlist."
      }
    },
    "body": {
      "ar": [
        "## إيه الجديد في عرض GA Edition؟",
        "احتفالًا بمرور 5 سنين على نشاطها في مصر، أعلنت Global Auto، الوكيل الرسمي للعلامتين، إصدارات GA Edition مختارة بأسعار خاصة من 1 يناير 2027 لفترة محدودة، حسب الإعلان المنقول بتاريخ 31 ديسمبر و1 يناير. التخفيضات تصل إلى 25%، ودي أقصى نسبة معلنة، مش خصم ثابت لكل فئة. ما عندناش تاريخ انتهاء مؤكد أو سعر سابق رسمي بنفس نطاق كل فئة نحسب منه خصمها.",
        "## الأسعار: MINI Countryman وBMW X1 وBMW X2",
        "[[comparison-table]]",
        "المصدر: قائمة أسعار التجزئة GA Edition من BMW Egypt المطبوعة 1 يناير 2027؛ الأسعار للسيارات المستوردة بالكامل (CBU) بلون ميتاليك، مش لكل فئات BMW وMINI. أكواد U25 وU11 وU10 أكواد أجيال، مش سنة الموديل. القائمة نفسها ما بتحددش سنة الموديل أو تاريخ تطبيق السعر؛ إعلان بداية العرض منفصل عن التاريخ المطبوع. اطلب عرض مكتوب لتأكيد السعر النهائي وتوافر الفئة.",
        "## الصيانة والضمان: إيه اللي تستفيد منه؟",
        "بحسب إعلان Global Auto، الباقة تشمل تكاليف الصيانة الدورية لمدة 3 سنين أو 60,000 كم وضمان 5 سنين أو 200,000 كم، أيهما أقرب في الحالتين. لو استخدامك 20,000 كم كل سنة، هتوصل لحد الصيانة في حوالي 3 سنين؛ لو بتسوق أكتر، هتبلغ حد المسافة قبلها. اطلب من المعرض تفاصيل الصيانة المشمولة والاستثناءات وشروط التغطية للفئة اللي هتشتريها. مش كل مصاريف التشغيل بالضرورة مشمولة.",
        "## أنهي فئة تناسب ميزانيتك واستخدامك؟",
        "- سقف ميزانيتك 2 مليون؟ MINI Countryman C - Classic بـ1,990,000 جنيه هو الاختيار الوحيد تحت السقف في القائمة، قبل أي تكاليف إضافية. اتأكد من الإجمالي قبل الحجز.",
        "- لو بتقارن Countryman C - Favoured بـ2,290,000 جنيه وC - JCW بـ2,390,000 جنيه مع BMW X1 xLine بـ2,490,000 جنيه، ركز على المساحة والتجهيزات اللي هتستخدمها. الفرق بين Countryman C - Classic وX1 xLine هو 500,000 جنيه في سعر الشراء، مش خصم ولا توفير مؤكد في التكلفة الإجمالية.",
        "- BMW X1 M Sport بـ2,690,000 جنيه أغلى من xLine بـ200,000 جنيه. BMW X2 M Sport بـ2,790,000 جنيه أغلى من X1 M Sport بـ100,000 جنيه. القائمة بتذكر سعة 1,499 سي سي و156 حصان للفئات الست غير ALL4، وده مش ضمان إن التجهيزات أو تجربة السواقة متطابقة. جرّب وضع الجلوس والركوب والتحميل، وشوف هل شكل X2 يستاهل فرق السعر بالنسبالك.",
        "- MINI Countryman JCW ALL4 بـ3,990,000 جنيه، بمحرك 1,998 سي سي و300 حصان حسب القائمة. دي فئة مختلفة عن C - JCW؛ اسأل نفسك إذا كانت القوة الأعلى مهمة لاستخدامك، وقارن التجهيزات بعرض مكتوب.",
        "## لو هتوسع القائمة القصيرة",
        "Volkswagen Tiguan وAudi Q3 ممكن تضيفهم للمقارنة. هل العربية عملية للركاب والشنط؟ هل التجهيزات والصيانة والضمان تناسب استخدامك؟ مفيش مقارنة سعر حالية مؤكدة لنفس الفئة والسنة هنا؛ اطلب عروض مكتوبة عشان تقارن تكلفة الشراء الفعلية. الأسماء دي بدائل للمراجعة، مش ترشيح مؤكد بنفس السعر.",
        "قرار كار إندكسد: ابدأ من استخدامك وسقف ميزانيتك. شوف تفاصيل [MINI Countryman](/ar/cars/mini-countryman) و[BMW X1](/ar/cars/bmw-x1) و[BMW X2](/ar/cars/bmw-x2)، أو [قارن العربيات التلاتة](/ar/compare?ids=mini-countryman,bmw-x1,bmw-x2). لو لسه محتار، [رشّحلي عربية](/ar/find-my-car) حسب احتياجك الفعلي.",
        "## أسئلة سريعة",
        "هل التخفيض نفسه لكل الفئات؟ لأ. التخفيضات تصل إلى 25% على إصدارات مختارة، من غير نسبة مؤكدة لكل فئة أو مقارنة رسمية سابقة بنفس النطاق.",
        "هل الصيانة والضمان بيستمروا للمدة كاملة؟ كل تغطية مرتبطة بحد زمني وحد مسافة، وتنتهي عند أيهما أقرب. راجع تفاصيل الشروط المكتوبة.",
        "هل فرق سعر X1 وX2 دليل على تجهيزات أغنى؟ لأ. القائمة بتذكر سعر وقدرة المحرك، مش كل تجهيزات كل فئة أو نتيجة تجربة قيادة. اتأكد من التجهيزات وسنة الموديل والسعر النهائي والتوافر قبل القرار."
      ],
      "en": [
        "## What actually changed with GA Edition?",
        "Marking five years of operations in Egypt, Global Auto, the official distributor of both brands, announced special prices on selected GA Edition grades for a limited period beginning 1 January 2027, as reported on 31 December and 1 January. Discounts are up to 25%, not a uniform reduction across all grades. No verified end date or comparable previous official price for every exact GA grade is available to establish its individual discount.",
        "## MINI Countryman, BMW X1 and BMW X2 prices",
        "[[comparison-table]]",
        "Source: BMW Egypt GA Edition retail list printed 1 January 2027. It covers fully imported (CBU), metallic-paint vehicles, not the entire BMW and MINI range. U25, U11 and U10 are generation codes, not model years. The price list itself specifies neither model year nor an effective date; the announced offer launch is separate from the printed date. Get the final payable price and availability in a written dealer quote.",
        "## What does the ownership package add?",
        "Global Auto announced coverage of periodic maintenance costs for 3 years or 60,000 km and a warranty for 5 years or 200,000 km, whichever comes first in each case. If you drive 20,000 km annually, you would reach the maintenance mileage limit in about three years; more annual mileage reaches it earlier. Ask which service items and exclusions apply to your exact vehicle. The package does not establish every running cost.",
        "## Which grade fits your budget and routine?",
        "- EGP 2 million ceiling? MINI Countryman C - Classic at EGP 1,990,000 is the only grade below that ceiling in this list, before additional costs. Confirm the final amount before booking.",
        "- MINI Countryman C - Favoured at EGP 2,290,000 and C - JCW at EGP 2,390,000 sit below BMW X1 xLine at EGP 2,490,000. The Countryman C - Classic and X1 xLine are EGP 500,000 apart in listed purchase price, not a discount or verified ownership-cost saving. Compare usable space and the equipment you actually need.",
        "- BMW X1 M Sport at EGP 2,690,000 is EGP 200,000 above xLine. BMW X2 M Sport at EGP 2,790,000 is EGP 100,000 above X1 M Sport. The six non-ALL4 grades list the same engine capacity and rating, 1,499 cc and 156 hp; that does not establish identical equipment or driving experience. Check seating position, passenger access and cargo loading, then decide whether the X2 silhouette is worth that difference to you.",
        "- MINI Countryman JCW ALL4 at EGP 3,990,000 lists 1,998 cc and 300 hp. It is a distinct grade from C - JCW. Consider whether the higher rated power is relevant to your routine, and verify the actual equipment in a written offer.",
        "## What else belongs on your shortlist?",
        "Volkswagen Tiguan and Audi Q3 are useful additional models to consider. Which has the passenger access and cargo space you need? Which exact grade includes the equipment and ownership package you value? We do not have a verified current like-for-like grade price comparison here; obtain written current quotes. These are shortlist names, not confirmed same-price alternatives.",
        "CarIndexed take: start with your routine and budget ceiling. See [MINI Countryman](/en/cars/mini-countryman), [BMW X1](/en/cars/bmw-x1) and [BMW X2](/en/cars/bmw-x2), or [compare all three](/en/compare?ids=mini-countryman,bmw-x1,bmw-x2). Use [Find My Car](/en/find-my-car) to narrow your options around your actual needs.",
        "## Frequently asked questions",
        "Is the discount the same for every grade? No. Discounts are up to 25% on selected editions, without a confirmed per-grade discount or earlier comparable official price.",
        "Does maintenance or warranty automatically last the full term? Each has a time and mileage limit, whichever comes first. Confirm written coverage and exclusions.",
        "Does the X1-to-X2 price difference guarantee more equipment? No. The list states price and engine rating, not every grade feature or a road-test result. Confirm equipment, model year, final payable price and availability before choosing."
      ]
    },
    "images": [
      {
        "src": "/media/news/ga-20270101-p90479890.webp",
        "alt": {
          "en": "BMW X1 U11 sDrive18d moving front three-quarter view, international press image",
          "ar": "بي إم دبليو X1 U11 sDrive18d أثناء السير من زاوية أمامية جانبية، صورة صحفية عالمية"
        },
        "width": 1800,
        "height": 1201,
        "press": {
          "credit": "Wolfgang Groeger-Meier / BMW Group Newsroom",
          "sourceUrl": "https://newsroom.bmwgroup.com/global/asset/866463a1-2061-44f1-8859-a196562ba11b/P90479890_highRes_bmw-x1-sdrive-18d-09",
          "termsUrl": "https://newsroom.bmwgroup.com/global/legal-notice/",
          "scope": {
            "en": "International model press illustration; not Egypt-market trim",
            "ar": "صورة صحفية للطراز خارج مصر، وليست للفئة المحلية"
          },
          "changes": {
            "en": "Resized and converted to WebP; no crop or vehicle modification.",
            "ar": "تغيير الحجم وتحويل الصورة إلى WebP دون اقتطاع أو تعديل السيارة."
          },
          "originalSha256": "350ef5761aeb5938687f4b7001161af49282ea53fc51335815b652797643ab80",
          "servedSha256": "02309398404c9889e6b629e11160a642f0078472cd329911280af067773da9bb"
        }
      },
      {
        "src": "/media/news/ga-20270101-p90535112.webp",
        "alt": {
          "en": "MINI Countryman C U25 front three-quarter, international press image",
          "ar": "ميني كانتريمان C U25 من زاوية أمامية جانبية، صورة صحفية عالمية"
        },
        "width": 1200,
        "height": 1800,
        "press": {
          "credit": "Bernhard Filser / BMW Group Newsroom",
          "sourceUrl": "https://newsroom.bmwgroup.com/global/asset/ee692b3c-e09f-45b3-a84a-2bde4068513e/P90535112_highRes_mini-countryman-c-12",
          "termsUrl": "https://newsroom.bmwgroup.com/global/legal-notice/",
          "scope": {
            "en": "International model press illustration; not Egypt-market trim",
            "ar": "صورة صحفية للطراز خارج مصر، وليست للفئة المحلية"
          },
          "changes": {
            "en": "Resized and converted to WebP; no crop or vehicle modification.",
            "ar": "تغيير الحجم وتحويل الصورة إلى WebP دون اقتطاع أو تعديل السيارة."
          },
          "originalSha256": "7f657658dbde99b4225bdf2d55be30de39e2a0492f8343fc36301fde0bf61173",
          "servedSha256": "789f0b0b65f33425c22a2a062bffc81f4bd9f6a174f30fc96617880a85b0477b"
        }
      },
      {
        "src": "/media/news/ga-20270101-p90479851.webp",
        "alt": {
          "en": "BMW X1 U11 sDrive18d front view, international press image",
          "ar": "بي إم دبليو X1 U11 sDrive18d من الأمام، صورة صحفية عالمية"
        },
        "width": 1800,
        "height": 1200,
        "press": {
          "credit": "Wolfgang Groeger-Meier / BMW Group Newsroom",
          "sourceUrl": "https://newsroom.bmwgroup.com/global/asset/a302eedc-7b42-4b62-ab62-afe52ca5b10e/P90479851_highRes_bmw-x1-sdrive-18d-09",
          "termsUrl": "https://newsroom.bmwgroup.com/global/legal-notice/",
          "scope": {
            "en": "International model press illustration; not Egypt-market trim",
            "ar": "صورة صحفية للطراز خارج مصر، وليست للفئة المحلية"
          },
          "changes": {
            "en": "Resized and converted to WebP; no crop or vehicle modification.",
            "ar": "تغيير الحجم وتحويل الصورة إلى WebP دون اقتطاع أو تعديل السيارة."
          },
          "originalSha256": "12d7830e05ca9a970f86ed6aba160773d99421b15f817bc213d1ed6420550404",
          "servedSha256": "08b14f2415e68cbc11ee9db81eafaadd52d3cd253fa7b8e4be117af45a3d0999"
        }
      },
      {
        "src": "/media/news/ga-20270101-p90535114.webp",
        "alt": {
          "en": "MINI Countryman C U25 rear view, international press image",
          "ar": "ميني كانتريمان C U25 من الخلف، صورة صحفية عالمية"
        },
        "width": 1200,
        "height": 1800,
        "press": {
          "credit": "Bernhard Filser / BMW Group Newsroom",
          "sourceUrl": "https://newsroom.bmwgroup.com/global/asset/06c4a5e7-0329-49fe-aa02-bc3bd543cee2/P90535114_highRes_mini-countryman-c-12",
          "termsUrl": "https://newsroom.bmwgroup.com/global/legal-notice/",
          "scope": {
            "en": "International model press illustration; not Egypt-market trim",
            "ar": "صورة صحفية للطراز خارج مصر، وليست للفئة المحلية"
          },
          "changes": {
            "en": "Resized and converted to WebP; no crop or vehicle modification.",
            "ar": "تغيير الحجم وتحويل الصورة إلى WebP دون اقتطاع أو تعديل السيارة."
          },
          "originalSha256": "62728734bdc671f68e2e4bd76f3845308067e31e195cca9b82718cffe1ed77b7",
          "servedSha256": "65f65de0321a49d4432525ac5aeaa4e345209450909b9c81983a88eb263c89e1"
        }
      },
      {
        "src": "/media/news/ga-20270101-p90479884.webp",
        "alt": {
          "en": "BMW X1 U11 sDrive18d left-hand-drive cabin, international press image",
          "ar": "مقصورة بي إم دبليو X1 U11 sDrive18d بمقود يسار، صورة صحفية عالمية"
        },
        "width": 1800,
        "height": 1201,
        "press": {
          "credit": "BMW Group Newsroom (no photographer named in supplied original)",
          "sourceUrl": "https://newsroom.bmwgroup.com/global/asset/d27f9fee-937e-486e-bc77-12505c138060/P90479884_highRes_bmw-x1-sdrive-18d-09",
          "termsUrl": "https://newsroom.bmwgroup.com/global/legal-notice/",
          "scope": {
            "en": "International model press illustration; not Egypt-market trim",
            "ar": "صورة صحفية للطراز خارج مصر، وليست للفئة المحلية"
          },
          "changes": {
            "en": "Resized and converted to WebP; no crop or vehicle modification.",
            "ar": "تغيير الحجم وتحويل الصورة إلى WebP دون اقتطاع أو تعديل السيارة."
          },
          "originalSha256": "33e21f97c357cbcb5fdd34101dbd9af550973a28f2b12983effe36e37ada3a8b",
          "servedSha256": "ac5f33c4a6c65fe96cd72a614088f4591da29b5ad45022462f4c1b33eef7bb0c"
        }
      },
      {
        "src": "/media/news/ga-20270101-p90535121.webp",
        "alt": {
          "en": "MINI Countryman C U25 rear three-quarter moving view, international press image",
          "ar": "ميني كانتريمان C U25 أثناء السير من زاوية خلفية جانبية، صورة صحفية عالمية"
        },
        "width": 1200,
        "height": 1800,
        "press": {
          "credit": "Bernhard Filser / BMW Group Newsroom",
          "sourceUrl": "https://newsroom.bmwgroup.com/global/asset/e4fa12f8-35f6-4a5d-a013-ae6e958c0307/P90535121_highRes_mini-countryman-c-12",
          "termsUrl": "https://newsroom.bmwgroup.com/global/legal-notice/",
          "scope": {
            "en": "International model press illustration; not Egypt-market trim",
            "ar": "صورة صحفية للطراز خارج مصر، وليست للفئة المحلية"
          },
          "changes": {
            "en": "Resized and converted to WebP; no crop or vehicle modification.",
            "ar": "تغيير الحجم وتحويل الصورة إلى WebP دون اقتطاع أو تعديل السيارة."
          },
          "originalSha256": "af72b1e29301f3783cec5c3e2d8f9bb701465316bf729687b4c1ab5b29eb6bbd",
          "servedSha256": "21f2b3c93fac3bba8eb9ea6451414d6a9370a3f1ef5362b33fd2085fc2a352db"
        }
      },
      {
        "src": "/media/news/ga-20270101-p90479854.webp",
        "alt": {
          "en": "BMW X1 U11 green side profile, foreign-market model illustration",
          "ar": "بي إم دبليو X1 خضراء من الجيل U11 من الجانب، صورة توضيحية للموديل من سوق آخر"
        },
        "width": 1800,
        "height": 1201,
        "press": {
          "credit": "Wolfgang Groeger-Meier / BMW Group Newsroom",
          "sourceUrl": "https://newsroom.bmwgroup.com/emea/pt-pt/asset/6a209530-b877-4fb2-829c-b68b42a62c8b/P90479854_highRes_bmw-x1-sdrive-18d-09",
          "termsUrl": "https://newsroom.bmwgroup.com/emea/pt-pt/aviso-legal-pt/",
          "scope": {
            "en": "International model press illustration; not Egypt-market trim. Foreign diesel model pictured; not proof of GA engine.",
            "ar": "صورة صحفية للطراز خارج مصر وليست للفئة المحلية؛ السيارة المصورة بمحرك ديزل ولا تثبت محرك GA في مصر."
          },
          "changes": {
            "en": "Resized proportionally and converted to WebP; no crop or vehicle modification. Press-purpose editorial use only.",
            "ar": "تغيير الحجم بالتناسب وتحويل الصورة إلى WebP دون اقتطاع أو تعديل السيارة. للاستخدام الصحفي التحريري فقط."
          },
          "originalSha256": "d10b53751d76cab5d3b309a73e04a63a3718240bb3785e6016bde7570b60442b",
          "servedSha256": "fdd39bceebeef34d80410fc18eb6e2c50827470fe9324a70d2477114624a5f17"
        }
      },
      {
        "src": "/media/news/ga-20270101-p90535119.webp",
        "alt": {
          "en": "MINI Countryman U25 grey side profile, foreign-market model illustration",
          "ar": "ميني كانتريمان رمادية من الجيل U25 من الجانب، صورة توضيحية للموديل من سوق آخر"
        },
        "width": 1800,
        "height": 1200,
        "press": {
          "credit": "Bernhard Filser / BMW Group Newsroom",
          "sourceUrl": "https://newsroom.bmwgroup.com/global/asset/f92dc948-76cb-4554-82bd-44599ee7c671/P90535119_highRes_mini-countryman-c-12",
          "termsUrl": "https://newsroom.bmwgroup.com/global/legal-notice/",
          "scope": {
            "en": "International model press illustration; not Egypt-market trim.",
            "ar": "صورة صحفية للطراز خارج مصر، وليست للفئة المحلية."
          },
          "changes": {
            "en": "Resized proportionally and converted to WebP; no crop or vehicle modification. Press-purpose editorial use only.",
            "ar": "تغيير الحجم بالتناسب وتحويل الصورة إلى WebP دون اقتطاع أو تعديل السيارة. للاستخدام الصحفي التحريري فقط."
          },
          "originalSha256": "57e771b49d60df8c9db3dee62c00692ce2608a86cfe099c1da97809e361f35c2",
          "servedSha256": "061c304b92a4061ab488a7e681c71ad6313ce8750f1a0b17aa51380b34b54f7e"
        }
      }
    ],
    "comparisonTable": {
      "ar": {
        "caption": "أسعار التجزئة بالجنيه المصري — GA Edition · استيراد كامل (CBU) · لون ميتاليك · قائمة مطبوعة 1 يناير 2027",
        "headers": [
          "الموديل",
          "كود الجيل",
          "السعر (جنيه)",
          "الفئة كما وردت بالقائمة"
        ],
        "rows": [
          [
            "MINI Countryman",
            "U25",
            "1,990,000",
            "C - Classic"
          ],
          [
            "MINI Countryman",
            "U25",
            "2,290,000",
            "C - Favoured"
          ],
          [
            "MINI Countryman",
            "U25",
            "2,390,000",
            "C - JCW"
          ],
          [
            "MINI Countryman",
            "U25",
            "3,990,000",
            "JCW ALL4"
          ],
          [
            "BMW X1",
            "U11",
            "2,490,000",
            "X1 sDrive18i - xLine"
          ],
          [
            "BMW X1",
            "U11",
            "2,690,000",
            "X1 sDrive18i - M Sport"
          ],
          [
            "BMW X2",
            "U10",
            "2,790,000",
            "X2 sDrive18i - M Sport"
          ]
        ],
        "nowrapColumn": 2
      },
      "en": {
        "caption": "Retail prices in EGP — GA Edition · CBU Metallic · list printed 1 January 2027",
        "headers": [
          "Model",
          "Generation code",
          "Price (EGP)",
          "Exact listed grade"
        ],
        "rows": [
          [
            "MINI Countryman",
            "U25",
            "1,990,000",
            "C - Classic"
          ],
          [
            "MINI Countryman",
            "U25",
            "2,290,000",
            "C - Favoured"
          ],
          [
            "MINI Countryman",
            "U25",
            "2,390,000",
            "C - JCW"
          ],
          [
            "MINI Countryman",
            "U25",
            "3,990,000",
            "JCW ALL4"
          ],
          [
            "BMW X1",
            "U11",
            "2,490,000",
            "X1 sDrive18i - xLine"
          ],
          [
            "BMW X1",
            "U11",
            "2,690,000",
            "X1 sDrive18i - M Sport"
          ],
          [
            "BMW X2",
            "U10",
            "2,790,000",
            "X2 sDrive18i - M Sport"
          ]
        ],
        "nowrapColumn": 2
      }
    }
  },
  {
    slug: "january-car-prices-when-to-change-your-shortlist", type: 'guide', status: 'published', publishedAt: '2027-01-01', relatedModelIds: ["xpeng-x9", "xpeng-g9", "mg-zs"], tags: ["buyer-guide", "budget", "evidence"],
    title: {
      "ar": "أسعار أول السنة: إمتى تعيد ترتيب اختياراتك؟",
      "en": "January car prices: when should your shortlist change?"
    },
    summary: {
      "ar": "الخلاصة: غيّر قائمة اختياراتك لما تتأكد من سعر مكتوب وحديث لنفس الفئة ويكون فوق سقف ميزانيتك، أو لما العربية ما تحققش احتياج أساسي عندك. رقم قديم لوحده مش سبب إنك تزود الميزانية أو تستعجل تدفع مقدم. اعرف الأول إذا الرقم رصد سوق ولا قائمة أسعار مؤرخة، وبعدها اطلب عرض مكتوب من الوكيل.",
      "en": "The answer: Change your shortlist only when a comparable, current quote for the exact trim falls outside your real budget or no longer meets a non-negotiable need. A number posted months ago is not a reason on its own to raise your budget or rush a deposit. First distinguish historical market observations from dated official price lists, then ask for a written quote."
    },
    seo: {
      "title": {
        "ar": "أسعار السيارات أول السنة: إمتى تغيّر اختياراتك؟",
        "en": "January car prices in Egypt: when to change your shortlist"
      },
      "description": {
        "ar": "اعرف إمتى تغيّر قائمة اختياراتك، وافرق بين رصد السوق وقائمة السعر المكتوبة مع أمثلة مؤرخة من XPENG وMG.",
        "en": "Learn when a dated price should change your car shortlist, with source-type comparisons and hard-budget examples for XPENG X9, G9 and MG ZS."
      }
    },
    body: {
      "ar": [
        "## 1. رقم قريب من سقف ميزانيتك ممكن يغيّر ترتيب اختياراتك",
        "ناخد XPENG X9 Flagship مثال. كار إندكسد سجّل رقم 3,599,000 جنيه في رصد السوق من 10 لـ13 سبتمبر 2026 (مصدر واحد)، وفي قائمة أسعار XPENG لديسمبر 2026، نفس اسم الفئة موجود بـ3,649,000 جنيه. الفرق بين الرقمين 50,000 جنيه. لكن دي مقارنة بين نوعين مختلفين من الأدلة، مش مقارنة بين قائمتين رسميتين.",
        "لو سقف ميزانيتك الافتراضي 3,600,000 جنيه، رقم سبتمبر أقل منه بـ1,000 جنيه، ورقم ديسمبر أعلى منه بـ49,000 جنيه. سبب كافي إنك تتأكد من السعر الحالي المكتوب قبل الحجز. مش دليل إن سعر يناير هيقل أو يزيد.",
        "[[comparison-table]]",
        "## 2. حتى لو الرقم متساوي، لازم تتأكد من العرض الحالي",
        "بالنسبة لـG9 AWD Performance، رصد السوق في سبتمبر من مصدرين وقائمة XPENG في ديسمبر سجّلوا نفس الرقم: 3,150,000 جنيه لنفس اسم الفئة. ده مش معناه إن السعر الرسمي فضل ثابت من سبتمبر لديسمبر. ومش ضمان إن التجهيزات وشروط العرض والتسليم النهارده نفسها.",
        "وأنت بتقارن عرضين، اكتب اسم الموديل والفئة زي ما هو في كل مصدر، تاريخ السعر، ونوع الدليل (قائمة رسمية، رصد سوق، أو عرض مكتوب من الوكيل) والتجهيزات وشروط التسليم. لو الفئة أو نوع الدليل مش متطابق، ما تحسبش زيادة رسمية من الرقمين.",
        "## 3. «لحد مليون» مش زي «في حدود مليون»",
        "افترض إنك محتاج SUV ومعاك سقف مليون جنيه. حسب قائمة 17 ديسمبر 2026، MG ZS COM بـ1,050,000 جنيه، يعني فوق السقف الافتراضي بـ50,000. الحساب واضح، لكن ده مثال تاريخي، مش عرض حالي أو نتيجة فعلية من أداة كار إندكسد. اتأكد من آخر سعر مكتوب الأول.",
        "لو السقف ثابت، خليه ثابت وإنت بتدوّر وقارن البدائل. لو عندك مرونة، اسأل الزيادة في الميزانية هتقدّم قيمة إيه فعلاً لاستخدامك، مش لمجرد إن اسم الفئة أعلى. واطلب من الوكيل يوضح التكلفة اللي يشملها العرض.",
        "## 4. أربعة قرارات واضحة لقائمة اختياراتك",
        "- خليها: لو السعر المكتوب مناسب والاحتياجات الأساسية متوفرة.",
        "- راجعها: لو السعر قديم، نوع الدليل مختلف، أو شروط العرض والفئة مش متطابقة.",
        "- شيلها أو أجّلها: لو سعر حديث ومقارن لنفس الفئة فعلاً فوق سقفك الثابت، أو العربية ناقصها احتياج أساسي.",
        "- دوّر تاني: لو احتياجاتك أو ميزانيتك اتغيرت بقرار منك، اكتب التغيير بوضوح في [رشّحلي عربية](/ar/find-my-car)، وبعدها [قارن](/ar/compare) البدائل اللي تناسبك. النتيجة حسب طلبك، مش نتيجة افتراضية بنقولها قبل ما تستعمل الأداة.",
        "## أسئلة متكررة",
        "فرق سعر X9 يخليني أتوقع سعر يناير؟ لأ. الأرقام من رصد سوق في سبتمبر وقائمة في ديسمبر 2026 لنفس اسم الفئة. ما نقدرش نتوقع سعر يناير منها.",
        "نفس رقم G9 دليل إن السعر الرسمي ثابت؟ لأ. نوع الدليل مختلف في الشهرين، حتى لو الرقم متساوي.",
        "لو عربية فوق سقفي بـ50,000 أشيلها؟ لو عندك سعر حالي مكتوب لنفس الفئة، فعلاً فوق سقف ثابت، قارن البدائل في الميزانية. لو ممكن تزودها، حدّد القيمة اللي عايزها مقابل الفرق. مثال MG ZS تاريخي وحسابي، مش نتيجة ترشيح.",
        "أراجع الأسعار فين؟ شوف [مقارنة XPENG من سبتمبر لديسمبر](/ar/news/xpeng-september-vs-december-2026-prices) و[فئات وأسعار MG ZS](/ar/cars/mg-zs). الرابطين والأرقام المقصودة اتراجعوا مباشرة على الموقع وقت تجهيز الدليل. اطلب سعر حديث مكتوب قبل الحجز.",
        "الخلاصة: جودة الدليل ووضوح سقف الميزانية أهم من عنوان بيقول إن السعر اتحرك. [رشّحلي عربية](/ar/find-my-car) بيبدأ من احتياجاتك."
      ],
      "en": [
        "## 1. A figure near your ceiling can alter your shortlist",
        "Take XPENG X9 Flagship. CarIndexed collected a September market observation (10–13 September 2026, one source) of EGP 3,599,000. The December 2026 XPENG list for the same named grade recorded EGP 3,649,000. The numerical difference is EGP 50,000. The comparison is between different evidence types, not a change demonstrated by two official lists.",
        "If EGP 3,600,000 is your hypothetical hard ceiling, the first observation is EGP 1,000 under and the second is EGP 49,000 over. That is enough reason to verify the written price before placing the car on your final shortlist. It is not evidence that January will be cheaper or more expensive.",
        "[[comparison-table]]",
        "## 2. An equal figure still needs a fresh check",
        "For G9 AWD Performance, the two September market observations and the December XPENG list both show EGP 3,150,000 for the same named grade. That does not establish that the official price remained unchanged between September and December. It also does not establish the same dealer terms, availability or equipment package today.",
        "When comparing quotes, write down the model and grade exactly as quoted; the date; whether the number is an official list, a market observation or a dealer's written offer; and the equipment and delivery obligations included. Compare like with like. If the grade or evidence cannot be matched, do not calculate a price increase from those two figures.",
        "## 3. A hard ceiling is not an average",
        "Suppose your budget is no more than EGP 1,000,000 and you need an SUV. The MG ZS COM at EGP 1,050,000 on the 17 December 2026 list is EGP 50,000 above that hypothetical ceiling. The arithmetic is clear. But it is a dated example, not a current offer or an actual CarIndexed tool result. Verify the latest written quote first.",
        "If your ceiling is fixed, keep it fixed in the search and compare alternatives rather than silently increasing it. If your budget is flexible, ask what extra value the additional money delivers for your actual use, not merely for a higher trim. Remember that purchase costs and the amount you can spend are personal; ask the dealer to itemize what the quote includes.",
        "## 4. Decide what deserves a place in the shortlist",
        "- Keep it: the written quote fits your ceiling and the car meets your must-haves.",
        "- Review it: the figure is historical, the source is not comparable, or the trim and terms differ.",
        "- Remove or defer it: a current, comparable written quote exceeds your hard ceiling or the car misses a necessary requirement.",
        "- Re-run your search: if your needs or budget genuinely changed, enter those changes explicitly on [Find My Car](/en/find-my-car). Use [Compare](/en/compare) to examine the shortlisted alternatives; do not infer a particular result before actually using the tool.",
        "## FAQ",
        "Does the X9 difference predict January prices? No. It compares two historical figures for the same named variant, one market observation and one official list. A forecast cannot be inferred from this comparison.",
        "Does the G9 matching number prove its official price was stable? No. September is market observations; December is an official list. Equal values do not make the source types equal.",
        "Should I remove a car EGP 50,000 over my ceiling? If a current comparable written price genuinely exceeds a hard ceiling, consider alternatives within the ceiling. If you have flexibility, deliberately adjust the budget after deciding what additional value is important. The MG ZS example above is historical arithmetic, not a live recommendation.",
        "Where can I find the underlying prices? See the [XPENG September–December source comparison](/en/news/xpeng-september-vs-december-2026-prices) and the [MG ZS versions and prices](/en/cars/mg-zs). Both routes and the cited figures were directly read in the current public site at preparation. Ask the dealer for a written current quote before booking.",
        "Bottom line: Better evidence and a clear budget improve your decision more than a headline about a price move. [Find My Car](/en/find-my-car) starts with your actual needs."
      ]
    },
    comparisonTable: {
      "ar": {
        "caption": "أمثلة من مصادر مؤرخة، وليست عروض حجز حالية",
        "nowrapColumn": 1,
        "headers": [
          "المثال وتاريخه",
          "السعر بالجنيه",
          "نوع الدليل",
          "الرقم يفيدنا بإيه؟"
        ],
        "rows": [
          [
            "XPENG X9 Flagship، 10–13 سبتمبر 2026",
            "3,599,000",
            "رصد سوق، مصدر واحد",
            "رقم تاريخي مرصود، مش قائمة رسمية"
          ],
          [
            "XPENG X9 Flagship، ديسمبر 2026",
            "3,649,000",
            "قائمة أسعار XPENG مؤرخة",
            "رقم قائمة ديسمبر، مش عرض حالي مكتوب"
          ],
          [
            "XPENG G9 AWD Performance، 10–13 سبتمبر 2026",
            "3,150,000",
            "رصد سوق، مصدران",
            "مصدران في سبتمبر سجّلوا نفس الرقم"
          ],
          [
            "XPENG G9 AWD Performance، ديسمبر 2026",
            "3,150,000",
            "قائمة أسعار XPENG مؤرخة",
            "نفس الرقم، لكن نوع الدليل مختلف"
          ],
          [
            "MG ZS COM، 17 ديسمبر 2026",
            "1,050,000",
            "قائمة Al Mansour / MG Egypt",
            "سعر الفئة المذكورة في ديسمبر"
          ]
        ]
      },
      "en": {
        "caption": "Historical source examples, not current offers",
        "nowrapColumn": 1,
        "headers": [
          "Dated example",
          "Figure (EGP)",
          "Evidence type",
          "What the number establishes"
        ],
        "rows": [
          [
            "XPENG X9 Flagship, 10–13 Sep 2026",
            "3,599,000",
            "Market observation, 1 source",
            "A historical observed figure, not an official list"
          ],
          [
            "XPENG X9 Flagship, Dec 2026",
            "3,649,000",
            "XPENG dated price list",
            "December's list figure, not a current written quote"
          ],
          [
            "XPENG G9 AWD Performance, 10–13 Sep 2026",
            "3,150,000",
            "Market observations, 2 sources",
            "Two September sources report the same figure"
          ],
          [
            "XPENG G9 AWD Performance, Dec 2026",
            "3,150,000",
            "XPENG dated price list",
            "Same numeric figure, different evidence type"
          ],
          [
            "MG ZS COM, 17 Dec 2026",
            "1,050,000",
            "Al Mansour / MG Egypt dated list",
            "The named version's recorded December price"
          ]
        ]
      }
    },
    images: [],
  },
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
    title: { ar: "XPENG من سبتمبر لديسمبر: مقارنة رصد السوق وقائمة الأسعار", en: "XPENG September to December: market observations versus list prices" },
    summary: { ar: "قارنّا رصد سوق سبتمبر وقائمة أسعار ديسمبر 2026 لفئتين من XPENG. الفرق بين رقمي X9 Flagship هو 50,000 جنيه، ورقما G9 AWD Performance متساويان؛ مش دليل على تغير أو ثبات السعر الرسمي.", en: "We compared September market observations with the December 2026 XPENG list for two matching grades. The X9 Flagship figures differ by EGP 50,000; the G9 AWD Performance figures match. Neither establishes an official price change or stability." },
    body: {
      ar: ["## الأرقام بتقول إيه؟", "رصد سوق X9 Flagship في سبتمبر سجّل 3,599,000 جنيه، وقائمة ديسمبر الرسمية سجّلت 3,649,000 جنيه: الفرق بين الرقمين 50,000 جنيه. رصد السوق في سبتمبر وقائمة ديسمبر سجّلوا نفس الرقم لـG9 AWD Performance: 3,150,000 جنيه. المقارنة مش بين قائمتين رسميتين.", "## إزاي قارنّا؟", "سعر ديسمبر من قائمة أسعار XPENG. سعر سبتمبر من صفحات السوق اللي جمعناها بين 10 و13 سبتمبر 2026، وده مش سعر رسمي من الشركة. سعر X9 في سبتمبر جه من مصدر سوق واحد، وسعر G9 اتأكد من مصدرين. قارنّا سعر بسعر لما اسم الفئة يتطابق في المصدرين، وبس.", "## إيه اللي ما قارنّاهوش؟", "باقي موديلات القائمة ما قارنّاهاش. مصدر سبتمبر ما حدّدش الفئة في GX وG7 وL03، وأسماء الفئات مختلفة في M03 وP7 وG6. المقارنة بين فئتين مش متطابقتين بتدّي رقم غلط.", "## يعني اشتري ولا استنى؟", "الأرقام دي من مصادر تاريخية مختلفة؛ مش توقع لسعر مستقبلي. قبل ما تشتري، اطلب من الوكيل سعر الفئة والتجهيزات مكتوبين."],
      en: ["## What do the figures show?", "The September market observation for X9 Flagship was EGP 3,599,000, and the official December list recorded EGP 3,649,000: a numerical difference of EGP 50,000. September market observations and the December list both recorded EGP 3,150,000 for G9 AWD Performance. These are not two official lists.", "## How we compared", "The December price comes from the XPENG price list. The September price comes from market pages we collected between 10 and 13 September 2026, which is not an official company price. The September X9 price came from one market source, and the G9 price was confirmed by two. We compared price to price only when the version name matches in both sources.", "## What we did not compare", "We did not compare the rest of the list. The September source does not state the version for the GX, G7 and L03, and version names differ for the M03, P7 and G6. Comparing two versions that do not match gives a wrong number.", "## So, buy or wait?", "These historical figures come from different source types; they do not predict future prices. Before you buy, ask the dealer for the version price and equipment in writing."],
    },
    images: [{"src": "/media/news/xpeng-sd-1.jpg", "alt": {"ar": "اشتري ولا استنى؟ XPENG من سبتمبر لديسمبر", "en": "Buy or wait? XPENG from September to December"}}, {"src": "/media/news/xpeng-sd-2.jpg", "alt": {"ar": "X9 زاد 50,000 جنيه", "en": "X9 up EGP 50,000"}}, {"src": "/media/news/xpeng-sd-3.jpg", "alt": {"ar": "G9 ثابت على سعره", "en": "G9 price unchanged"}}, {"src": "/media/news/xpeng-sd-4.jpg", "alt": {"ar": "ليه موديلين بس؟", "en": "Why only two models?"}}],
  },
  {
    slug: 'citroen-c5-aircross-advanced-vs-emeraude-egypt', type: 'news', status: 'published', publishedAt: '2026-12-29', relatedModelIds: [], tags: ["citroen", "c5-aircross", "comparison", "safety"],
    title: { ar: "سيتروين C5 AIRCROSS في مصر: إيه اللي ناقص الفئة الأساسية ADVANCED مقارنة بـ ÉMERAUDE؟", en: "Citroën C5 AIRCROSS in Egypt: what the base ADVANCED trim lacks versus ÉMERAUDE" },
    summary: { ar: "6 مساعدات سواقة مش موجودة في الفئة الأساسية ADVANCED، حسب كتالوج الموزع في مصر صفحتي 15 و16.", en: "Six driver assists are missing on the base ADVANCED trim, per the Egypt distributor brochure, pages 15 and 16." },
    body: {
      ar: [
        "لو بتفكر تشتري سيتروين C5 AIRCROSS الجديدة في مصر، السؤال الأهم مش بس السعر: الفئة الأساسية ADVANCED ناقصها إيه عن ÉMERAUDE؟ الإجابة هنا من كتالوج الموزع في مصر صفحتي 15 و16. المقال ده مش بيذكر أسعار، وسعر ÉMERAUDE الحالي لسه ما اتأكدش منه.",
        "## 6 مساعدات سواقة مش موجودة في ADVANCED",
        "مساعد تغيير المسار. مساعد التمركز في الحارة. كشف النقطة العمياء الموسّع. تنبيه المرور الخلفي. ضبط السرعة في المنحنيات. ضبط ذكي للسرعة حسب الطريق قدامك.",
        "كلها موجودة في ÉMERAUDE، وكمان في ULTIMATE بحسب الكتالوج.",
        "اللي موجود في ADVANCED: 6 إيرباج، ومثبت السرعة التكيّفي (Adaptive Cruise Control)، وفرامل طوارئ نشطة (Active Safety Brake)، ومساعد حفظ المسار (Active Lane Keeping Assist).",
        "4 حاجات راحة ناقصة كمان: السقف البانوراما، والشنطة الكهربا بخاصية الفتح بدون لمس (Hands-free Access)، وتدفئة المقود، وتدفئة الكراسي الأمامية.",
        "## رأي تحريري: مين يختار إيه؟",
        "ده رأي كار إندكسد التحريري، مش من الكتالوج: لو مشاويرك مدينة في الأغلب، الأساسية ممكن تكفيك. لو بتسافر كتير على الطرق السريعة، المساعدات الستة هي سبب مقنع تبدأ من ÉMERAUDE.",
        "## ملاحظات المصدر",
        "كل المعلومات في المقال من كتالوج الموزع في مصر، صفحتي 15 و16. للمقارنة بين اختياراتك زور كار إندكسد.",
      ],
      en: [
        "If you are considering the new Citroën C5 AIRCROSS in Egypt, price is not the only question: what does the base ADVANCED trim lack compared with ÉMERAUDE? The answer below comes from the Egypt distributor brochure, pages 15 and 16. This article does not quote prices; ÉMERAUDE's current price is not yet confirmed.",
        "## Six driver assists missing on ADVANCED",
        "Lane change assist, lane positioning assist, extended blind spot detection, rear cross traffic alert, curve speed adaptation, and anticipated speed adaptation for the road ahead.",
        "ÉMERAUDE has all six, and so does ULTIMATE, per the brochure.",
        "What ADVANCED keeps: 6 airbags, adaptive cruise control, Active Safety Brake and Active Lane Keeping Assist.",
        "Four comfort items are also missing: panoramic roof, power tailgate with hands-free access, heated steering wheel and heated front seats.",
        "## Editorial judgment: who should step up?",
        "This is CarIndexed's editorial judgment, not a brochure claim: if most trips are in the city, the base trim may be enough. If you drive long highway trips often, the six assists are a solid reason to start from ÉMERAUDE.",
        "## Source notes",
        "All facts in this article come from the Egypt distributor brochure, pages 15 and 16. Compare your options on CarIndexed.",
      ],
    },
    images: [],
  },
  {
    slug: "sedans-under-900k-egypt-december-2026", type: "guide", status: 'published', publishedAt: '2026-12-30', updatedAt: '2026-12-30', relatedModelIds: [], tags: ["budget", "sedans", "buyer-guide"],
    title: { ar: "ميزانيتك 900 ألف جنيه؟ 5 سيدان تقارن بينهم قبل الحجز", en: "EGP 900,000 budget? Five sedans to compare before booking" },
    summary: { ar: "قارن 5 موديلات سيدان بفئات مانيوال وأوتوماتيك وأسعار قوائم نوفمبر وديسمبر 2026، واعرف إزاي تختار حسب ميزانيتك.", en: "Compare five selected sedans, manual and automatic grades, and dated Nov–Dec 2026 list prices before booking in Egypt." },
    seo: { title: { ar: "5 سيدان تحت 900 ألف جنيه في مصر | ديسمبر 2026", en: "5 Sedans Under EGP 900K in Egypt | Dec 2026" }, description: { ar: "قارن 5 موديلات سيدان بفئات مانيوال وأوتوماتيك وأسعار قوائم نوفمبر وديسمبر 2026، واعرف إزاي تختار حسب ميزانيتك.", en: "Compare five selected sedans, manual and automatic grades, and dated Nov–Dec 2026 list prices before booking in Egypt." } },
    body: {
      ar: ["معاك 900 ألف جنيه وبتدور على سيدان جديدة؟ أول قرار مش اسم الماركة، لكنه نوع الفتيس. لأن أرخص فئة في القائمة دي مانيوال، وده ممكن يوفّر جزء من الميزانية لو استخدامك يسمح. أما لو مشاويرك اليومية في الزحمة ومحتاج أوتوماتيك، فالمقارنة الصح تبدأ من الفئات الأوتوماتيك المناسبة ليك، مش أقل سعر مكتوب على كل موديل.", "## الاختيارات من قوائم الأسعار المؤرخة في نوفمبر وديسمبر 2026", "[[comparison-table]]", "## السعر وحده مش المقارنة", "أريزو 5 مثال مفيد: الفرق بين Basic مانيوال وBasic CVT هو 45,000 جنيه في نفس القائمة. لو الأوتوماتيك شرط عندك، يبقى 760,000 هو الرقم اللي تحسب عليه للفئة دي. صني AT Base أغلى منها بـ60,000 جنيه في القوائم المذكورة؛ قارن تجهيزات الفئتين، مش اسم الموديل بس. أما MG 5 Comfort فتبعد 10 جنيه عن سقف 900 ألف على القائمة، وبالتالي أي مصاريف إضافية ممكن تعدّي ميزانيتك الكلية. الأسعار دي مش عروض حجز حالية أو تكلفة نهائية على الطريق.", "## قبل ما تدفع مقدم", "حدد سقف الشراء شامل مصاريف الترخيص والتأمين اللي تخصّك. اطلب عرض مكتوب للفئة وسنة الموديل ونوع الفتيس والتجهيزات وميعاد التسليم. جرّب العربية في طريق يشبه استخدامك، وشوف مكان الجلوس والشنطة بنفسك. لو معلومة مش متاحة، متفترضش إنها موجودة في الفئة الأرخص.", "## أسئلة سريعة", "هل الخمسة تحت 900 ألف دلوقتي؟ الأرقام دي من قوائم مؤرخة في نوفمبر وديسمبر 2026، مش تأكيد لسعر الحجز النهارده. راجع الوكيل.", "هل كل الفئات أوتوماتيك؟ لأ. أريزو 5 Basic MT وبايك U5 Plus Manual مانيوال؛ أريزو Basic CVT وصني AT Base أمثلة واضحة للأوتوماتيك. اتأكد من مواصفات الفئة اللي هتحجزها.", "هل دي كل السيدان الموجودة تحت 900 ألف؟ لأ، دي 5 اختيارات محددة، مش حصر شامل للسوق.", "قارن اختياراتك على كار إندكسد: [https://carindexed.com/ar/compare](/ar/compare). وبدل ما تحصر نفسك في القائمة دي، قولّنا ميزانيتك ونوع الفتيس واستخدامك على رشّحلي عربية: [https://carindexed.com/ar/find-my-car](/ar/find-my-car).", "روابط الموديلات والبيانات: [https://carindexed.com/ar/cars/chery-arrizo-5](/ar/cars/chery-arrizo-5) | [https://carindexed.com/ar/cars/baic-u5-plus](/ar/cars/baic-u5-plus) | [https://carindexed.com/ar/cars/chevrolet-optra](/ar/cars/chevrolet-optra) | [https://carindexed.com/ar/cars/nissan-sunny](/ar/cars/nissan-sunny) | [https://carindexed.com/ar/cars/mg-5](/ar/cars/mg-5)"],
      en: ["Start with the gearbox, not the badge. The least expensive version in this shortlist is a manual. That can make sense if you are comfortable driving one, but comparing its price directly against an automatic obscures an important buying decision. If an automatic is essential for your commute, shortlist cars using the price of the exact automatic version.", "## Five models, six dated price observations", "[[comparison-table]]", "## What the price difference buys you", "The Arrizo 5 Basic CVT is EGP 45,000 above the Basic manual in the same dated list. The Sunny AT Base is EGP 60,000 above that CVT figure in the respective dated lists. Neither difference tells you which car has better equipment. Compare the exact grades and ask for a written quote. At EGP 899,990, MG 5 Comfort has only EGP 10 of headroom against a vehicle-price budget of EGP 900,000; your all-in budget may need to allow for further costs.", "## Before booking", "Set your full budget including the registration and insurance costs applicable to you. Ask for the exact model year, gearbox, equipment, availability and written price. Test the car on a route that resembles your daily use. Sit in the back and check whether the boot fits your usual luggage; do not assume unverified specifications or equipment carry over between trims.", "## FAQ", "Are all five under EGP 900,000 today? These figures are from November–December 2026 lists, not current booking guarantees. Confirm a written quote.", "Are all automatic? No. The Arrizo Basic MT and BAIC Manual are manuals; Arrizo Basic CVT and Sunny AT Base are explicit automatic alternatives. Confirm the exact grade of any car you book.", "Is this the entire market? No. It is a selected five-model shortlist.", "Compare up to three cars at [https://carindexed.com/en/compare](/en/compare) or tell Find My Car your budget, gearbox preference and routine: [https://carindexed.com/en/find-my-car](/en/find-my-car).", "Model pages and source records: [https://carindexed.com/en/cars/chery-arrizo-5](/en/cars/chery-arrizo-5) | [https://carindexed.com/en/cars/baic-u5-plus](/en/cars/baic-u5-plus) | [https://carindexed.com/en/cars/chevrolet-optra](/en/cars/chevrolet-optra) | [https://carindexed.com/en/cars/nissan-sunny](/en/cars/nissan-sunny) | [https://carindexed.com/en/cars/mg-5](/en/cars/mg-5)"],
    },
    comparisonTable: {
      "ar": {
        "caption": "أسعار القوائم المؤرخة في نوفمبر وديسمبر 2026، وليست عروض حجز حالية",
        "headers": [
          "الموديل والفئة",
          "السنة",
          "السعر (جنيه)",
          "المصدر والتاريخ"
        ],
        "rows": [
          [
            "شيري أريزو 5 Basic 1.5 MT",
            "2027",
            "715,000",
            "GB Auto — 8 نوفمبر 2026"
          ],
          [
            "شيري أريزو 5 Basic 1.5 CVT",
            "2027",
            "760,000",
            "GB Auto — 8 نوفمبر 2026"
          ],
          [
            "بايك U5 Plus Manual",
            "2027",
            "750,000",
            "Alkan — 2 نوفمبر 2026"
          ],
          [
            "شيفروليه أوبترا LS",
            "2027",
            "784,900",
            "Mansour Chevrolet — 2 نوفمبر 2026"
          ],
          [
            "نيسان صني AT Base",
            "2027",
            "820,000",
            "Nissan Egypt — 4 نوفمبر 2026"
          ],
          [
            "MG 5 Comfort",
            "غير مثبتة",
            "899,990",
            "Al Mansour MG — 17 ديسمبر 2026"
          ]
        ]
      },
      "en": {
        "caption": "Dated November–December 2026 list prices, not current booking offers",
        "headers": [
          "Model and grade",
          "Model year",
          "Price (EGP)",
          "Source and date"
        ],
        "rows": [
          [
            "Chery Arrizo 5 Basic 1.5 MT",
            "2027",
            "715,000",
            "GB Auto — 8 November 2026"
          ],
          [
            "Chery Arrizo 5 Basic 1.5 CVT",
            "2027",
            "760,000",
            "GB Auto — 8 November 2026"
          ],
          [
            "BAIC U5 Plus Manual",
            "2027",
            "750,000",
            "Alkan — 2 November 2026"
          ],
          [
            "Chevrolet Optra LS",
            "2027",
            "784,900",
            "Mansour Chevrolet — 2 November 2026"
          ],
          [
            "Nissan Sunny AT Base",
            "2027",
            "820,000",
            "Nissan Egypt — 4 November 2026"
          ],
          [
            "MG 5 Comfort",
            "Not established",
            "899,990",
            "Al Mansour MG — 17 December 2026"
          ]
        ]
      }
    },
    images: [],
  },
  {
    slug: "car-warranty-egypt-5-or-6-years", type: "guide", status: 'draft', publishedAt: null, updatedAt: '2026-12-30', relatedModelIds: [], tags: ["warranty", "buyer-guide"],
    title: { ar: "ضمان العربية 5 سنين ولا 6؟ اسأل عن الكيلومترات قبل المدة", en: "Five or six years of car warranty? Check the kilometres before the years" },
    summary: { ar: "5 فئات بحد معلن 150,000 كم ومدد مختلفة. مثال 30,000 كم في السنة وأسئلة للوكيل قبل الحجز.", en: "Five cars, a stated 150,000 km limit and different advertised periods. See a 30,000 km/year example and what to ask the dealer." },
    seo: { title: { ar: "ضمان السيارات في مصر: 5 سنين ولا 6؟", en: "Egypt Car Warranty Guide | 5 or 6 Years?" }, description: { ar: "5 فئات بحد معلن 150,000 كم ومدد مختلفة. مثال 30,000 كم في السنة وأسئلة للوكيل قبل الحجز.", en: "Five cars, a stated 150,000 km limit and different advertised periods. See a 30,000 km/year example and what to ask the dealer." } },
    body: {
      ar: ["في التوكيل ممكن تسمع رقم 6 سنين وتحس إنك أخدت ضمان أحسن من عربية ضمانها 5 سنين. بس لو بتسافر كتير، الحد بالكيلومتر ممكن يبقى أهم من فرق السنة. جمعنا البيانات المتاحة لـ5 عربيات في مصر لحد 30 ديسمبر 2026: المدد مختلفة، والحد المعلن للمسافة 150,000 كم لكل واحدة. ده مش معناه إن التغطية أو الاستثناءات واحدة.", "## الأرقام للفئات الخمسة بحسب بيانات كار إندكسد المتاحة، ويُراجع الوكيل", "[[comparison-table]]", "## مثال يحوّل الرقم لحاجة مفهومة", "لو متوسط مشاويرك 30,000 كم في السنة، بعد 5 سنين هتكون مشيت 150,000 كم. حساب بسيط، لكنه مش وعد إن الضمان هيفضل ساري لحد الوقت ده أو إن السنة السادسة ملهاش قيمة. راجع الحدين وشروط الوكيل المكتوبة، وتأكد إزاي بيتطبقوا على عربيتك.", "## 4 أسئلة اسألها قبل ما تحجز", "إيه اللي الضمان بيغطيه وإيه المستثنى منه؟ إمتى بيبدأ؟ إيه شروط الصيانة والمواعيد والإثباتات المطلوبة؟ وهل فيه ضمان منفصل للمحرك أو أجزاء تانية، وإيه شروطه؟ اطلب الإجابات مكتوبة للفئة اللي هتشتريها؛ متحسبش ضمان المحرك والضمان العام حاجة واحدة.", "## أسئلة سريعة", "هل 6 سنين أحسن دايمًا؟ لأ، المدة لوحدها متقولش التغطية أو الاستثناءات.", "هل حد 150,000 كم معناه كل العربيات بنفس الضمان؟ لأ، دي قيمة مسافة معلنة مشتركة، مش شروط متطابقة.", "لو بمشي 30,000 كم في السنة هوصل للحد إمتى؟ حسابيًا بعد 5 سنين؛ تطبيق الضمان نفسه حسب الشروط المكتوبة.", "قارن العربيات حسب احتياجاتك، مش رقم الضمان بس: [https://carindexed.com/ar/compare](/ar/compare). وممكن تقولّنا عدد مشاويرك وميزانيتك على رشّحلي عربية: [https://carindexed.com/ar/find-my-car](/ar/find-my-car).", "روابط الموديلات: [https://carindexed.com/ar/cars/chevrolet-optra](/ar/cars/chevrolet-optra) | [https://carindexed.com/ar/cars/nissan-sunny](/ar/cars/nissan-sunny) | [https://carindexed.com/ar/cars/soueast-s-05](/ar/cars/soueast-s-05) | [https://carindexed.com/ar/cars/jetour-x70](/ar/cars/jetour-x70) | [https://carindexed.com/ar/cars/mg-gt](/ar/cars/mg-gt)"],
      en: ["A six-year headline looks reassuring. But for a driver who travels frequently, the stated distance limit may deserve just as much attention. Available warranty information checked on 30 December 2026 for the following five Egypt-market cars gives each a stated 150,000 km limit, alongside two different time periods. It does not establish identical coverage.", "## Stated figures for five grades as listed in CarIndexed’s available records; confirm with the dealer", "[[comparison-table]]", "## Put the numbers into your own routine", "At an illustrative 30,000 km per year, you reach 150,000 km in five years. That is arithmetic, not a promise about warranty validity or proof that the extra year is worthless. Check both limits and their operation in the issuer’s written terms. If you drive less, the time period may be more relevant; how the limits operate still depends on the contract.", "## Four questions before you book", "What components are covered, and what is excluded? When does coverage begin? What servicing requirements and documentation apply? Is there separate engine or component coverage, and what are its conditions? Get answers for the exact grade in writing before comparing headline lengths.", "## FAQ", "Does six years always mean better cover? No: duration does not establish the components, exclusions or service conditions.", "Does the shared 150,000 km figure make the warranties equivalent? No; it only establishes the stated distance figure.", "When would 30,000 km per year reach 150,000 km? In five years mathematically; actual coverage remains subject to written terms.", "Compare more than a warranty headline at [https://carindexed.com/en/compare](/en/compare). Tell Find My Car about your budget and use: [https://carindexed.com/en/find-my-car](/en/find-my-car).", "Model pages: [https://carindexed.com/en/cars/chevrolet-optra](/en/cars/chevrolet-optra) | [https://carindexed.com/en/cars/nissan-sunny](/en/cars/nissan-sunny) | [https://carindexed.com/en/cars/soueast-s-05](/en/cars/soueast-s-05) | [https://carindexed.com/en/cars/jetour-x70](/en/cars/jetour-x70) | [https://carindexed.com/en/cars/mg-gt](/en/cars/mg-gt)"],
    },
    comparisonTable: {
      "ar": {
        "caption": "بيانات كار إندكسد المتاحة حتى 30 ديسمبر 2026 — راجع الوكيل وشروطه",
        "headers": [
          "الموديل والفئة",
          "المدة المعلنة",
          "المسافة المعلنة"
        ],
        "rows": [
          [
            "شيفروليه أوبترا LS",
            "5 سنين",
            "150,000 كم"
          ],
          [
            "نيسان صني AT Base",
            "5 سنين",
            "150,000 كم"
          ],
          [
            "سوايست S05 Highline",
            "6 سنين",
            "150,000 كم"
          ],
          [
            "جيتور X70 FL Comfort",
            "6 سنين",
            "150,000 كم"
          ],
          [
            "MG GT Luxury",
            "6 سنين",
            "150,000 كم"
          ]
        ]
      },
      "en": {
        "caption": "CarIndexed available records checked 30 December 2026 — confirm written terms with dealer",
        "headers": [
          "Model and grade",
          "Stated period",
          "Stated distance"
        ],
        "rows": [
          [
            "Chevrolet Optra LS",
            "5 years",
            "150,000 km"
          ],
          [
            "Nissan Sunny AT Base",
            "5 years",
            "150,000 km"
          ],
          [
            "Soueast S05 Highline",
            "6 years",
            "150,000 km"
          ],
          [
            "Jetour X70 FL Comfort",
            "6 years",
            "150,000 km"
          ],
          [
            "MG GT Luxury",
            "6 years",
            "150,000 km"
          ]
        ]
      }
    },
    images: [],
  },
  {
    slug: "egypt-first-registrations-selected-models-sep2025-aug2026", type: "insight", status: 'draft', publishedAt: null, updatedAt: '2026-12-30', relatedModelIds: [], tags: ["registrations", "market-data"],
    title: { ar: "18,124 ترخيص للصني مقابل 8,672 للإلنترا: هل ده يحدد عربيتك؟", en: "18,124 Sunny vs 8,672 Elantra first registrations: should that decide your next car?" },
    summary: { ar: "أرقام أول ترخيص من سبتمبر 2025 لأغسطس 2026 لـ10 موديلات مختارة، والفرق بين الانتشار والاختيار المناسب ليك.", en: "Compare ten selected Egypt first-registration totals, Sep 2025–Aug 2026. Registrations are not sales or a national ranking." },
    seo: { title: { ar: "أول ترخيص لـ10 موديلات مختارة في مصر | 2025–2026", en: "Egypt First Registrations: 10 Selected Models, 2025–26" }, description: { ar: "أرقام أول ترخيص من سبتمبر 2025 لأغسطس 2026 لـ10 موديلات مختارة، والفرق بين الانتشار والاختيار المناسب ليك.", en: "Compare ten selected Egypt first-registration totals, Sep 2025–Aug 2026. Registrations are not sales or a national ranking." } },
    body: {
      ar: ["بتشوف عربية في الشارع كتير، فتفكر إنها أكيد الاختيار الأفضل؟ انتشار الموديل ممكن يخلّيك مهتم تعرف عنه أكتر، لكنه مش بديل عن مقارنة احتياجاتك. بصّينا على بيانات أول ترخيص المتاحة لكار إندكسد لـ10 موديلات مختارة في مصر من سبتمبر 2025 لحد أغسطس 2026. الأرقام تسجيلات، مش مبيعات، ومش ترتيب كل عربيات السوق.", "## أول ترخيص لـ10 موديلات مختارة | سبتمبر 2025–أغسطس 2026", "[[comparison-table]]", "## الأرقام بتقول إيه، ومبتقولش إيه؟", "أول ترخيص الصني في الفترة دي حوالي 2.09 مرة الإلنترا. وفي الاختيارات العشرة، 6 موديلات سيدان و4 SUV. ده وصف للمجموعة المختارة بس؛ مش حصة السيدان من السوق، ومش دليل على الاعتمادية أو سعر إعادة البيع. الأرقام مش بتقول أي فئة أنسب ليك أو إذا كانت أسعار موديل النهارده زي أسعار وقت التسجيل.", "## حوّل الأرقام لقرار يناسبك", "استخدمها كنقطة بداية للاختيارات، وبعدين استبعد أي عربية مش مناسبة لميزانيتك أو مشاويرك. بعد كده قارن الفئات بالضبط حسب احتياجاتك: عدد الركاب، مساحة التحميل، نوع الفتيس، وتجهيزات الأمان اللي تهمك. لو قلقان من تكلفة الصيانة أو إعادة البيع، دور على بيانات خاصة بالنقطتين دول بدل ما تستنتجهم من التسجيلات.", "## أسئلة سريعة", "هل دي أعلى 10 عربيات مبيعًا؟ لأ، دي أرقام أول ترخيص لـ10 موديلات مختارة في الفترة المذكورة، مش مبيعات ولا ترتيب وطني شامل.", "هل الترخيص الأعلى يضمن اعتمادية أحسن؟ لأ، الرقم لوحده مش دليل على الاعتمادية أو إعادة البيع.", "هل الأرقام بتشمل ديسمبر 2026؟ لأ، الفترة بتنتهي في أغسطس 2026.", "ابدأ بميزانيتك واستخدامك على رشّحلي عربية: [https://carindexed.com/ar/find-my-car](/ar/find-my-car). وبعد ما تختار، قارن لحد 3 عربيات على [https://carindexed.com/ar/compare](/ar/compare).", "المصدر: بيانات أول ترخيص المتاحة لكار إندكسد للفترة المحددة. طريقة الشغل: [https://carindexed.com/ar/methodology](/ar/methodology).", "روابط الموديلات: [https://carindexed.com/ar/cars/nissan-sunny](/ar/cars/nissan-sunny) | [https://carindexed.com/ar/cars/hyundai-elantra](/ar/cars/hyundai-elantra) | [https://carindexed.com/ar/cars/mg-zs](/ar/cars/mg-zs) | [https://carindexed.com/ar/cars/chevrolet-optra](/ar/cars/chevrolet-optra) | [https://carindexed.com/ar/cars/kia-sportage](/ar/cars/kia-sportage) | [https://carindexed.com/ar/cars/toyota-corolla](/ar/cars/toyota-corolla) | [https://carindexed.com/ar/cars/hyundai-tucson](/ar/cars/hyundai-tucson) | [https://carindexed.com/ar/cars/mg-5](/ar/cars/mg-5) | [https://carindexed.com/ar/cars/chery-arrizo-5](/ar/cars/chery-arrizo-5) | [https://carindexed.com/ar/cars/soueast-s-05](/ar/cars/soueast-s-05)"],
      en: ["Seeing a car often can be a reason to investigate it, not a substitute for making your own buying decision. We compared ten selected models in CarIndexed’s available Egyptian first-registration records from September 2025 to August 2026. These counts are registrations, not sales, and the selection is not a national market ranking.", "## Ten selected models | First registrations, Sep 2025–Aug 2026", "[[comparison-table]]", "## What can you learn from the numbers?", "Sunny’s first-registration count is approximately 2.09 times Elantra’s over the stated period. Six of the selected models are sedans and four are SUVs; that describes this selection, not the body-style share of the market. These figures alone do not establish reliability, resale value, the best trim for you, or current prices.", "## Make the shortlist yours", "Use the data to identify cars worth investigating, then remove those outside your budget or everyday needs. Compare the specific grades using passenger space, luggage needs, transmission preference and safety equipment. If maintenance costs or resale matter to you, look for evidence that directly measures those factors rather than inferring them from registration totals.", "## FAQ", "Are these Egypt’s top ten best sellers? No. These are ten selected first-registration counts from a fixed period, not sales or a verified national ranking.", "Does a higher count prove reliability? No, and it does not prove resale value either.", "Do the figures include December 2026? No. The period ends in August 2026.", "Start with your budget and daily needs at [https://carindexed.com/en/find-my-car](/en/find-my-car), then compare up to three cars at [https://carindexed.com/en/compare](/en/compare).", "Source: CarIndexed’s available first-registration records for the stated period. Methodology: [https://carindexed.com/en/methodology](/en/methodology).", "Models: [https://carindexed.com/en/cars/nissan-sunny](/en/cars/nissan-sunny) | [https://carindexed.com/en/cars/hyundai-elantra](/en/cars/hyundai-elantra) | [https://carindexed.com/en/cars/mg-zs](/en/cars/mg-zs) | [https://carindexed.com/en/cars/chevrolet-optra](/en/cars/chevrolet-optra) | [https://carindexed.com/en/cars/kia-sportage](/en/cars/kia-sportage) | [https://carindexed.com/en/cars/toyota-corolla](/en/cars/toyota-corolla) | [https://carindexed.com/en/cars/hyundai-tucson](/en/cars/hyundai-tucson) | [https://carindexed.com/en/cars/mg-5](/en/cars/mg-5) | [https://carindexed.com/en/cars/chery-arrizo-5](/en/cars/chery-arrizo-5) | [https://carindexed.com/en/cars/soueast-s-05](/en/cars/soueast-s-05)"],
    },
    comparisonTable: {
      "ar": {
        "caption": "أول ترخيص لـ10 موديلات مختارة في مصر، سبتمبر 2025–أغسطس 2026 — مش مبيعات أو ترتيب السوق",
        "headers": [
          "الموديل",
          "عدد تسجيلات أول ترخيص"
        ],
        "rows": [
          [
            "نيسان صني",
            "18,124"
          ],
          [
            "هيونداي إلنترا",
            "8,672"
          ],
          [
            "MG ZS",
            "6,861"
          ],
          [
            "شيفروليه أوبترا",
            "6,427"
          ],
          [
            "كيا سبورتاج",
            "6,345"
          ],
          [
            "تويوتا كورولا",
            "5,598"
          ],
          [
            "هيونداي توسان",
            "5,212"
          ],
          [
            "MG 5",
            "4,472"
          ],
          [
            "شيري أريزو 5",
            "4,438"
          ],
          [
            "سوايست S05",
            "4,369"
          ]
        ]
      },
      "en": {
        "caption": "Egypt first registrations, 10 selected models, Sep 2025–Aug 2026 — not sales or a national ranking",
        "headers": [
          "Model",
          "First-registration count"
        ],
        "rows": [
          [
            "Nissan Sunny",
            "18,124"
          ],
          [
            "Hyundai Elantra",
            "8,672"
          ],
          [
            "MG ZS",
            "6,861"
          ],
          [
            "Chevrolet Optra",
            "6,427"
          ],
          [
            "Kia Sportage",
            "6,345"
          ],
          [
            "Toyota Corolla",
            "5,598"
          ],
          [
            "Hyundai Tucson",
            "5,212"
          ],
          [
            "MG 5",
            "4,472"
          ],
          [
            "Chery Arrizo 5",
            "4,438"
          ],
          [
            "Soueast S05",
            "4,369"
          ]
        ]
      }
    },
    images: [],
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
