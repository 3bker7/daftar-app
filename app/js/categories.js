/* ============ kinds and categories ============ */
/* Three kinds of record: money out, money in, and money moved between his own pockets.
   Transfers are not spending and not income, so they stay out of every total.
   The words below are the ones people actually say; nothing formal. */
const Categories = (() => {
  /* Ahmed's own words, and only his words, wherever a type is shown. */
  const KINDS = [
    { id: 'expense', label: 'هيخرج من محفظتي' },
    { id: 'income', label: 'هيدخل محفظتي' }
  ];

  /* Old records only ever said payment or installment, and both are money out. */
  const kindOf = (entry) => {
    const t = String((entry && entry.type) || '').toLowerCase();
    if (t === 'income') return 'income';
    if (t === 'transfer') return 'transfer';
    return 'expense';
  };

  /* النقل بين المحافظ مش دخل ومش مصروف، وليه اسمه لوحده في أي مكان بيتكتب فيه
     النوع (تصدير CSV، تفاصيل السجل). القوائم اللي بيختار منها في الشيت لسه
     الاتنين بس، لأن النقل بيتعمل من شاشة النقل. */
  const KIND_LABEL = {
    expense: 'هيخرج من محفظتي',
    income: 'هيدخل محفظتي',
    transfer: 'نقل بين محافظي'
  };
  const kindLabel = (kind) => KIND_LABEL[kind] || KINDS[0].label;

  /* For matching a category to a folder name he already made:
     drop the hamza shapes, treat ة as ه, ى as ي, and ignore a leading ال. */
  const norm = (s) => String(s || '')
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىي]/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();

  const bare = (s) => norm(s).replace(/^ال/, '');

  /* icon is a name for the redesign's icon set, not a picture. */
  const LIST = [
    { id: 'food', name: 'أكل', icon: 'food', kind: 'expense', match: ['أكل', 'طعام', 'مطعم', 'فطار', 'غدا', 'عشا'] },
    { id: 'bills', name: 'فواتير', icon: 'card', kind: 'expense', match: ['فواتير', 'فاتورة'] },
    { id: 'groceries', name: 'بقالة', icon: 'cart', kind: 'expense', match: ['بقالة', 'سوبر ماركت', 'خضار', 'فاكهة'] },
    { id: 'coffee', name: 'قهوة', icon: 'cup', kind: 'expense', match: ['قهوة', 'كافيه', 'كوفي'] },
    { id: 'drinks', name: 'مشروبات', icon: 'bottle', kind: 'expense', match: ['مشروبات', 'عصير'] },
    { id: 'transport', name: 'مواصلات', icon: 'bus', kind: 'expense', match: ['مواصلات', 'نقل', 'أتوبيس', 'مترو', 'تاكسي', 'أوبر'] },
    { id: 'fuel', name: 'بنزين', icon: 'fuel', kind: 'expense', match: ['بنزين', 'وقود'] },
    { id: 'electricity', name: 'فواتير الكهربا', icon: 'bolt', kind: 'expense', match: ['كهربا', 'كهرباء'] },
    { id: 'water', name: 'فواتير الميه', icon: 'drop', kind: 'expense', match: ['ميه', 'مياه', 'ماء'] },
    { id: 'gas', name: 'الغاز', icon: 'flame', kind: 'expense', match: ['غاز', 'أنبوبة'] },
    { id: 'internet', name: 'النت', icon: 'wifi', kind: 'expense', match: ['نت', 'إنترنت', 'انترنت', 'واي فاي'] },
    { id: 'phone', name: 'الموبايل', icon: 'phone', kind: 'expense', match: ['موبايل', 'تليفون', 'شحن', 'خط'] },
    { id: 'rent', name: 'إيجار', icon: 'home', kind: 'expense', match: ['إيجار', 'ايجار', 'سكن', 'شقة'] },
    { id: 'house', name: 'مصاريف البيت', icon: 'sofa', kind: 'expense', match: ['بيت', 'منزل', 'مستلزمات'] },
    { id: 'health', name: 'صحة', icon: 'heart', kind: 'expense', match: ['صحة', 'دكتور', 'دوا', 'علاج', 'مستشفى', 'صيدلية'] },
    { id: 'education', name: 'تعليم', icon: 'book', kind: 'expense', match: ['تعليم', 'مدرسة', 'دروس', 'كورس', 'جامعة'] },
    { id: 'clothes', name: 'لبس', icon: 'shirt', kind: 'expense', match: ['لبس', 'ملابس', 'هدوم', 'جزمة'] },
    { id: 'fun', name: 'ترفيه', icon: 'gamepad', kind: 'expense', match: ['ترفيه', 'خروجات', 'سينما', 'لعبة'] },
    { id: 'gifts', name: 'هدايا', icon: 'gift', kind: 'expense', match: ['هدايا', 'هدية'] },
    { id: 'gameya', name: 'جمعية', icon: 'users', kind: 'expense', match: ['جمعية', 'جمعيات'] },
    { id: 'installment', name: 'قسط', icon: 'card', kind: 'expense', match: ['قسط', 'أقساط', 'اقساط'] },
    { id: 'repairs', name: 'إصلاحات', icon: 'wrench', kind: 'expense', match: ['إصلاح', 'اصلاح', 'صيانة', 'تصليح'] },
    { id: 'car', name: 'العربية', icon: 'car', kind: 'expense', match: ['عربية', 'سيارة', 'سياره'] },
    { id: 'travel', name: 'سفر', icon: 'plane', kind: 'expense', match: ['سفر', 'تذاكر', 'طيران', 'فندق'] },
    { id: 'sport', name: 'رياضة', icon: 'dumbbell', kind: 'expense', match: ['رياضة', 'جيم', 'نادي'] },
    { id: 'electronics', name: 'إلكترونيات', icon: 'monitor', kind: 'expense', match: ['إلكترونيات', 'الكترونيات', 'لابتوب', 'كمبيوتر', 'شاشة'] },
    { id: 'kids', name: 'مصاريف الولاد', icon: 'baby', kind: 'expense', match: ['ولاد', 'أطفال', 'اطفال', 'بيبي'] },
    { id: 'pets', name: 'الحيوانات', icon: 'paw', kind: 'expense', match: ['حيوانات', 'قطة', 'كلب'] },
    { id: 'charity', name: 'تبرعات', icon: 'hand-heart', kind: 'expense', match: ['تبرع', 'تبرعات', 'صدقة'] },
    { id: 'cigarettes', name: 'سجاير', icon: 'cigarette', kind: 'expense', match: ['سجاير', 'دخان'] },
    { id: 'other', name: 'حاجة تانية', icon: 'dots', kind: 'expense', match: [] },

    /* where money comes in from — never transport, never groceries */
    { id: 'salary', name: 'الراتب', icon: 'wallet', kind: 'income', match: ['مرتب', 'راتب'] },
    { id: 'parttime', name: 'دوام جزئي', icon: 'laptop', kind: 'income', match: ['دوام', 'شغل حر', 'فريلانس', 'بارت'] },
    { id: 'invest', name: 'استثمارات', icon: 'monitor', kind: 'income', match: ['استثمار', 'أرباح', 'اسهم'] },
    { id: 'bonus', name: 'مكافآت', icon: 'star', kind: 'income', match: ['مكافأة', 'مكافاه', 'بونس'] },
    { id: 'income_gift', name: 'هدايا', icon: 'gift', kind: 'income', match: [] },
    { id: 'sales', name: 'مبيعات', icon: 'tag', kind: 'income', match: ['مبيعات', 'فاتورة'] },
    { id: 'sold', name: 'بيع حاجة', icon: 'tag', kind: 'income', match: ['بيع', 'بعت'] },
    { id: 'debt_back', name: 'دين رجعلي', icon: 'swap', kind: 'income', match: ['دين', 'سلفة رجعت'] },
    { id: 'income_other', name: 'أخرى', icon: 'dots', kind: 'income', match: [] },

  ];

  const byId = (id) => LIST.filter((c) => c.id === id)[0] || null;

  const forKind = (kind) => LIST.filter((c) => c.kind === kind);

  /* Which of his folders belongs to this category, if any. */
  const folderFor = (cat, folders) => {
    if (!cat || !cat.match || !cat.match.length) return null;
    const words = cat.match.map(bare);
    const hit = (folders || []).filter((f) => {
      const name = bare(f && f.name);
      return words.some((w) => w && name.indexOf(w) > -1);
    })[0];
    return hit || null;
  };

  /* The other way round: what each folder he already made counts as. */
  const forFolders = (folders) => (folders || []).map((f) => {
    const name = bare(f && f.name);
    const cat = LIST.filter((c) => c.kind === 'expense' && c.match.some((w) => {
      const b = bare(w);
      return b && name.indexOf(b) > -1;
    }))[0];
    return { folderId: f.id, name: f.name, category: cat ? cat.id : 'other', icon: cat ? cat.icon : 'dots' };
  });

  return { KINDS, LIST, kindOf, kindLabel, byId, forKind, folderFor, forFolders, norm };
})();
