export type LiveSettings = {enabled:boolean;timezone:string;hours:{day:number;enabled:boolean;start:string;end:string}[];agentIds:string[];phoneEnabled:boolean;phoneOutsideHours:boolean;offlineEnabled:boolean;maxConcurrent:number;customerWaitMinutes:number;welcome:Record<string,string>;offline:Record<string,string>;ai:{enabled:boolean;serviceKey:string;prompt:string;maxArticles:number;provider:string;model:string;baseUrl:string;apiKeyRef:string;maxTokens:number}};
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
  "customerWaitMinutes": 5,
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
    "maxArticles": 3,
    "provider": "",
    "model": "",
    "baseUrl": "",
    "apiKeyRef": "",
    "maxTokens": 1024
  }
};
