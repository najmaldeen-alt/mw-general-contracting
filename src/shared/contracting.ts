export const SERVICES = [
  'المقاولات العامة والبناء المتكامل',
  'الأعمال الإنشائية والخرسانة',
  'التشطيبات الداخلية والخارجية',
  'أعمال الترميم والتدعيم',
  'الأعمال الكهروميكانيكية والتكييف (MEP)',
  'أعمال البنية التحتية والشبكات',
  'الهياكل المعدنية والمستودعات',
  'إدارة المشاريع والإشراف الهندسي',
] as const;

export type ServiceType = (typeof SERVICES)[number];

export interface ServiceDetail {
  id: string;
  number: string;
  title: ServiceType;
  summary: string;
  scope: string;
}

export const SERVICE_DETAILS: ServiceDetail[] = [
  {
    id: 'general-contracting',
    number: '01',
    title: 'المقاولات العامة والبناء المتكامل',
    summary: 'تنفيذ المشاريع السكنية والتجارية بنظام تسليم المفتاح وفق المخططات الهندسية المعتمدة.',
    scope: 'تنفيذ متكامل من الحفر حتى التسليم النهائي',
  },
  {
    id: 'structural-concrete',
    number: '02',
    title: 'الأعمال الإنشائية والخرسانة',
    summary: 'أعمال القواعد، الأعمدة، الأسقف، والعزل الأساسي وفق المواصفات الفنية ومعايير السلامة.',
    scope: 'عظم وخرسانة مسلحة واختبارات جودة',
  },
  {
    id: 'finishing-works',
    number: '03',
    title: 'التشطيبات الداخلية والخارجية',
    summary: 'تشطيب الواجهات، الأرضيات، الأسقف المستعارة، الدهانات، والأعمال المعمارية الدقيقة.',
    scope: 'واجهات حجرية ودهانات وديكورات معمارية',
  },
  {
    id: 'renovation-strengthening',
    number: '04',
    title: 'أعمال الترميم والتدعيم',
    summary: 'إعادة تأهيل المباني القائمة ومعالجة التشققات وتحديث المرافق السكنية والتجارية.',
    scope: 'معالجة إنشائية وتحديث واجهات ومرافق',
  },
  {
    id: 'mep-hvac',
    number: '05',
    title: 'الأعمال الكهروميكانيكية والتكييف (MEP)',
    summary: 'تأسيس وتمديد شبكات الكهرباء، السباكة، التكييف المركزي، وأنظمة السلامة ومكافحة الحريق.',
    scope: 'تمديدات كهربائية وميكانيكية متكاملة',
  },
  {
    id: 'infrastructure-networks',
    number: '06',
    title: 'أعمال البنية التحتية والشبكات',
    summary: 'تهيئة المواقع، شبكات التصريف والمياه، الأرصفة، وأعمال الطرق الداخلية والساحات.',
    scope: 'تجهيز مواقع وشبكات خدمات أرضية',
  },
  {
    id: 'steel-warehouses',
    number: '07',
    title: 'الهياكل المعدنية والمستودعات',
    summary: 'تصميم وتنفيذ الهناجر الصناعية والمستودعات التجارية والمنشآت الحديدية.',
    scope: 'مستودعات لوجستية وهناجر صناعية',
  },
  {
    id: 'project-management',
    number: '08',
    title: 'إدارة المشاريع والإشراف الهندسي',
    summary: 'جدولة الأعمال، متابعة المقاولين الفرعيين، ضبط الجودة، وإعداد التقارير الدورية للمشروع.',
    scope: 'تخطيط زمني ومراقبة جودة وتكاليف',
  },
];

export const SERVICE_FORM_FIELDS: Record<ServiceType, Array<{ label: string; placeholder: string }>> = {
  'المقاولات العامة والبناء المتكامل': [
    { label: 'نوع المبنى', placeholder: 'سكني، تجاري، إداري...' },
    { label: 'نطاق التنفيذ', placeholder: 'تسليم مفتاح، عظم، أو جزء من المشروع' },
    { label: 'المساحة التقريبية', placeholder: 'مثال: 500 م²' },
    { label: 'عدد الأدوار', placeholder: 'مثال: 3 أدوار' },
  ],
  'الأعمال الإنشائية والخرسانة': [
    { label: 'العنصر الإنشائي', placeholder: 'قواعد، أعمدة، أسقف...' },
    { label: 'جاهزية المخططات', placeholder: 'متوفرة / قيد الإعداد' },
    { label: 'مسطح البناء', placeholder: 'المساحة بالمتر المربع' },
  ],
  'التشطيبات الداخلية والخارجية': [
    { label: 'نطاق التشطيب', placeholder: 'داخلي، خارجي، واجهات...' },
    { label: 'مستوى التشطيب', placeholder: 'اقتصادي، متوسط، فاخر...' },
    { label: 'المساحة التقديرية', placeholder: 'المساحة بالمتر المربع' },
  ],
  'أعمال الترميم والتدعيم': [
    { label: 'نوع العقار', placeholder: 'فيلا، عمارة، مكتب...' },
    { label: 'نوع الترميم أو التدعيم', placeholder: 'معالجة تشققات، تدعيم، تجديد...' },
    { label: 'العمر التقريبي للمبنى', placeholder: 'عدد السنوات' },
  ],
  'الأعمال الكهروميكانيكية والتكييف (MEP)': [
    { label: 'الأنظمة المطلوبة', placeholder: 'كهرباء، تكييف، سباكة، سلامة...' },
    { label: 'حالة الموقع', placeholder: 'قائم، تحت الإنشاء، جديد...' },
    { label: 'المساحة أو الحمولة التقديرية', placeholder: 'المساحة أو سعة التكييف' },
  ],
  'أعمال البنية التحتية والشبكات': [
    { label: 'نوع الشبكة', placeholder: 'مياه، صرف، كهرباء، اتصالات...' },
    { label: 'طبيعة الموقع', placeholder: 'سكني، تجاري، صناعي...' },
    { label: 'المساحة أو طول المسار', placeholder: 'بالمتر أو الكيلومتر' },
  ],
  'الهياكل المعدنية والمستودعات': [
    { label: 'نوع المنشأة', placeholder: 'هنجر، مستودع، مظلة...' },
    { label: 'الأبعاد أو المساحة', placeholder: 'الطول × العرض أو المساحة' },
    { label: 'الارتفاع الصافي', placeholder: 'الارتفاع بالمتر' },
  ],
  'إدارة المشاريع والإشراف الهندسي': [
    { label: 'نطاق الإشراف', placeholder: 'إدارة كاملة، إشراف جزئي، ضبط جودة...' },
    { label: 'المرحلة الحالية', placeholder: 'تصميم، تأسيس، تنفيذ، تشطيب...' },
    { label: 'المدة المتوقعة', placeholder: 'المدة بالأيام أو الأشهر' },
  ],
};

export const REQUEST_STATUSES = [
  'new',
  'reviewed',
  'contacted',
  'inspection_pending',
  'quotation_sent',
  'in_progress',
  'completed',
  'cancelled',
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'جديد',
  reviewed: 'تمت المراجعة',
  contacted: 'تم التواصل',
  inspection_pending: 'بانتظار المعاينة',
  quotation_sent: 'تم إرسال عرض السعر',
  in_progress: 'قيد التنفيذ',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

export const PROJECT_TYPES = [
  'سكني',
  'تجاري',
  'صناعي / مستودعات',
  'إداري / مكتبي',
  'ترميم وتطوير',
  'أخرى',
] as const;

export interface PublicSiteConfig {
  companyName: string;
  companyNameEn: string;
  headOfficeAddress?: string;
  headOfficeLat?: number | null;
  headOfficeLng?: number | null;
  headOfficePlaceId?: string;
  heroImage?: string;
  aboutImage?: string;
  phone: string;
  whatsapp: string;
  officialEmail: string;
  primaryCity: string;
  serviceScope: string;
  licenseInfo: string;
  warrantyPolicy: string;
}

export interface QuoteRequestRecord {
  id: string;
  request_number: string;
  full_name: string;
  phone: string;
  service: string;
  city: string;
  district: string;
  project_type: string | null;
  details: string | null;
  status: RequestStatus;
  admin_notes: string | null;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface RequestActivityRecord {
  id: string;
  request_id: string;
  request_number: string;
  actor_email: string;
  action_type: string;
  previous_status: string | null;
  new_status: string | null;
  notes: string | null;
  created_at: string;
}
