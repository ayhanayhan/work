export const LIVE_SUPPORT_LANGUAGES = ["tr","en","de","ar","es","ch","ru"] as const;
export type SupportLocale = typeof LIVE_SUPPORT_LANGUAGES[number];
export type Category = {id:string;parentId:string|null;translations:Record<string,string>;enabled:boolean;sortOrder:number;articleIds:string[];prompt:string};
export type LiveSettings = {enabled:boolean;timezone:string;hours:{day:number;enabled:boolean;start:string;end:string}[];agentIds:string[];phoneEnabled:boolean;phoneOutsideHours:boolean;offlineEnabled:boolean;maxConcurrent:number;welcome:Record<string,string>;offline:Record<string,string>;ai:{enabled:boolean;serviceKey:string;prompt:string;maxArticles:number}};
export const DEFAULT_SETTINGS:LiveSettings = {
  "enabled": false,
  "timezone": "Europe/Istanbul",
  "hours": [
    {
      "day": 0,
      "enabled": true,
      "start": "09:00",
      "end": "18:00"
    },
    {
      "day": 1,
      "enabled": true,
      "start": "09:00",
      "end": "18:00"
    },
    {
      "day": 2,
      "enabled": true,
      "start": "09:00",
      "end": "18:00"
    },
    {
      "day": 3,
      "enabled": true,
      "start": "09:00",
      "end": "18:00"
    },
    {
      "day": 4,
      "enabled": true,
      "start": "09:00",
      "end": "18:00"
    },
    {
      "day": 5,
      "enabled": false,
      "start": "09:00",
      "end": "18:00"
    },
    {
      "day": 6,
      "enabled": false,
      "start": "09:00",
      "end": "18:00"
    }
  ],
  "agentIds": [],
  "phoneEnabled": true,
  "phoneOutsideHours": false,
  "offlineEnabled": true,
  "maxConcurrent": 5,
  "welcome": {
    "tr": "Merhaba! Size nasıl yardımcı olabiliriz?",
    "en": "Hello! How can we help you?",
    "de": "Hallo! Wie können wir Ihnen helfen?",
    "ar": "مرحبًا! كيف يمكننا مساعدتك؟",
    "es": "¡Hola! ¿Cómo podemos ayudarte?",
    "ch": "您好！有什么可以帮助您？",
    "ru": "Здравствуйте! Чем мы можем помочь?"
  },
  "offline": {
    "tr": "Şu anda canlı destek kapalı. Bize mesaj bırakabilirsiniz.",
    "en": "Live support is currently closed. You can leave us a message.",
    "de": "Der Live-Support ist derzeit geschlossen. Sie können uns eine Nachricht hinterlassen.",
    "ar": "الدعم المباشر مغلق حاليًا. يمكنك ترك رسالة لنا.",
    "es": "El soporte en vivo está cerrado. Puedes dejarnos un mensaje.",
    "ch": "在线客服当前已关闭，您可以留言。",
    "ru": "Чат поддержки сейчас закрыт. Вы можете оставить сообщение."
  },
  "ai": {
    "enabled": false,
    "serviceKey": "",
    "prompt": "Sen Ticarti destek asistanısın. Yalnızca yayınlanmış ve seçilen kategoriyle ilgili yardım merkezi makalelerine dayan. Kullanıcının yönetim paneli dilinde yanıt ver. Bilgi uydurma. Çözüm yoksa insan desteğine yönlendir.",
    "maxArticles": 3
  }
};
export const DEMO_CATEGORIES:Category[] = [
  {
    "id": "products",
    "parentId": null,
    "translations": {
      "tr": "Ürünler",
      "en": "Products",
      "de": "Produkte",
      "ar": "المنتجات",
      "es": "Productos",
      "ch": "产品",
      "ru": "Товары"
    },
    "enabled": true,
    "sortOrder": 0,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "add-product",
    "parentId": "products",
    "translations": {
      "tr": "Ürün ekleme",
      "en": "Add a product",
      "de": "Produkt hinzufügen",
      "ar": "إضافة منتج",
      "es": "Añadir producto",
      "ch": "添加产品",
      "ru": "Добавление товара"
    },
    "enabled": true,
    "sortOrder": 1,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "variants",
    "parentId": "products",
    "translations": {
      "tr": "Varyantlar",
      "en": "Variants",
      "de": "Varianten",
      "ar": "المتغيرات",
      "es": "Variantes",
      "ch": "商品规格",
      "ru": "Варианты"
    },
    "enabled": true,
    "sortOrder": 2,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "inventory",
    "parentId": "products",
    "translations": {
      "tr": "Stok yönetimi",
      "en": "Inventory",
      "de": "Lagerbestand",
      "ar": "إدارة المخزون",
      "es": "Inventario",
      "ch": "库存管理",
      "ru": "Управление запасами"
    },
    "enabled": true,
    "sortOrder": 3,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "collections",
    "parentId": "products",
    "translations": {
      "tr": "Koleksiyonlar",
      "en": "Collections",
      "de": "Kollektionen",
      "ar": "المجموعات",
      "es": "Colecciones",
      "ch": "商品系列",
      "ru": "Коллекции"
    },
    "enabled": true,
    "sortOrder": 4,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "orders",
    "parentId": null,
    "translations": {
      "tr": "Siparişler",
      "en": "Orders",
      "de": "Bestellungen",
      "ar": "الطلبات",
      "es": "Pedidos",
      "ch": "订单",
      "ru": "Заказы"
    },
    "enabled": true,
    "sortOrder": 10,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "order-create",
    "parentId": "orders",
    "translations": {
      "tr": "Sipariş oluşturma",
      "en": "Create an order",
      "de": "Bestellung erstellen",
      "ar": "إنشاء طلب",
      "es": "Crear pedido",
      "ch": "创建订单",
      "ru": "Создание заказа"
    },
    "enabled": true,
    "sortOrder": 11,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "returns",
    "parentId": "orders",
    "translations": {
      "tr": "İade ve iptal",
      "en": "Returns and cancellations",
      "de": "Retouren und Stornierungen",
      "ar": "الإرجاع والإلغاء",
      "es": "Devoluciones y cancelaciones",
      "ch": "退货与取消",
      "ru": "Возвраты и отмены"
    },
    "enabled": true,
    "sortOrder": 12,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "payments",
    "parentId": null,
    "translations": {
      "tr": "Ödemeler",
      "en": "Payments",
      "de": "Zahlungen",
      "ar": "المدفوعات",
      "es": "Pagos",
      "ch": "支付",
      "ru": "Платежи"
    },
    "enabled": true,
    "sortOrder": 20,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "payment-setup",
    "parentId": "payments",
    "translations": {
      "tr": "Ödeme kurulumu",
      "en": "Payment setup",
      "de": "Zahlungen einrichten",
      "ar": "إعداد الدفع",
      "es": "Configurar pagos",
      "ch": "支付设置",
      "ru": "Настройка платежей"
    },
    "enabled": true,
    "sortOrder": 21,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "payment-error",
    "parentId": "payments",
    "translations": {
      "tr": "Ödeme sorunu",
      "en": "Payment issue",
      "de": "Zahlungsproblem",
      "ar": "مشكلة في الدفع",
      "es": "Problema de pago",
      "ch": "支付问题",
      "ru": "Проблема оплаты"
    },
    "enabled": true,
    "sortOrder": 22,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "design",
    "parentId": null,
    "translations": {
      "tr": "Tasarım",
      "en": "Design",
      "de": "Design",
      "ar": "التصميم",
      "es": "Diseño",
      "ch": "设计",
      "ru": "Дизайн"
    },
    "enabled": true,
    "sortOrder": 30,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "themes",
    "parentId": "design",
    "translations": {
      "tr": "Tema düzenleme",
      "en": "Edit theme",
      "de": "Theme bearbeiten",
      "ar": "تعديل القالب",
      "es": "Editar tema",
      "ch": "编辑主题",
      "ru": "Редактирование темы"
    },
    "enabled": true,
    "sortOrder": 31,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "domain",
    "parentId": "design",
    "translations": {
      "tr": "Alan adı",
      "en": "Domain",
      "de": "Domain",
      "ar": "النطاق",
      "es": "Dominio",
      "ch": "域名",
      "ru": "Домен"
    },
    "enabled": true,
    "sortOrder": 32,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "account",
    "parentId": null,
    "translations": {
      "tr": "Hesap ve abonelik",
      "en": "Account and subscription",
      "de": "Konto und Abonnement",
      "ar": "الحساب والاشتراك",
      "es": "Cuenta y suscripción",
      "ch": "账户与订阅",
      "ru": "Аккаунт и подписка"
    },
    "enabled": true,
    "sortOrder": 40,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "billing",
    "parentId": "account",
    "translations": {
      "tr": "Paket ve faturalar",
      "en": "Plans and invoices",
      "de": "Tarife und Rechnungen",
      "ar": "الباقات والفواتير",
      "es": "Planes y facturas",
      "ch": "套餐与账单",
      "ru": "Тарифы и счета"
    },
    "enabled": true,
    "sortOrder": 41,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "profile",
    "parentId": "account",
    "translations": {
      "tr": "Kullanıcı hesabı",
      "en": "User account",
      "de": "Benutzerkonto",
      "ar": "حساب المستخدم",
      "es": "Cuenta de usuario",
      "ch": "用户账户",
      "ru": "Учётная запись"
    },
    "enabled": true,
    "sortOrder": 42,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "integrations",
    "parentId": null,
    "translations": {
      "tr": "Entegrasyonlar",
      "en": "Integrations",
      "de": "Integrationen",
      "ar": "التكاملات",
      "es": "Integraciones",
      "ch": "集成",
      "ru": "Интеграции"
    },
    "enabled": true,
    "sortOrder": 50,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "shipping",
    "parentId": "integrations",
    "translations": {
      "tr": "Kargo",
      "en": "Shipping",
      "de": "Versand",
      "ar": "الشحن",
      "es": "Envíos",
      "ch": "物流",
      "ru": "Доставка"
    },
    "enabled": true,
    "sortOrder": 51,
    "articleIds": [],
    "prompt": ""
  },
  {
    "id": "marketplaces",
    "parentId": "integrations",
    "translations": {
      "tr": "Pazaryerleri",
      "en": "Marketplaces",
      "de": "Marktplätze",
      "ar": "الأسواق",
      "es": "Marketplaces",
      "ch": "电商平台",
      "ru": "Маркетплейсы"
    },
    "enabled": true,
    "sortOrder": 52,
    "articleIds": [],
    "prompt": ""
  }
];
