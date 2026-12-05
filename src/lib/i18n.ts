import type { AppLanguage } from "@/types";

export const LANGUAGE_OPTIONS: {
  code: AppLanguage;
  label: string;
  nativeLabel: string;
}[] = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
  { code: "mr", label: "Marathi", nativeLabel: "मराठी" },
];

export interface UiCopy {
  city: string;
  sosLabel: string;
  whereGoing: string;
  searchPlaceholder: string;
  nav: {
    home: string;
    journey: string;
    copilot: string;
    profile: string;
  };
  quickActions: {
    safeHavens: string;
    askAi: string;
    reportHazard: string;
    pinkNetwork: string;
  };
  demoNotice: string;
  noSafetyGuarantee: string;
}

export const UI_COPY: Record<AppLanguage, UiCopy> = {
  en: {
    city: "Pune",
    sosLabel: "SOS",
    whereGoing: "Where are you going?",
    searchPlaceholder: "Search destination in Pune...",
    nav: {
      home: "Home",
      journey: "Journey",
      copilot: "Copilot",
      profile: "Profile",
    },
    quickActions: {
      safeHavens: "Safe Havens",
      askAi: "Ask AI",
      reportHazard: "Report Hazard",
      pinkNetwork: "Pink Network",
    },
    demoNotice:
      "Live: OpenStreetMap + OSRM routing, Gemini AI, and Supabase PostGIS. Safe Havens and sample hazard notices use seeded Pune demo records.",
    noSafetyGuarantee:
      "No route is guaranteed safe. Always verify your surroundings and dial 112 in an emergency.",
  },
  hi: {
    city: "पुणे",
    sosLabel: "SOS",
    whereGoing: "आप कहाँ जा रही हैं?",
    searchPlaceholder: "पुणे में गंतव्य खोजें...",
    nav: {
      home: "होम",
      journey: "यात्रा",
      copilot: "कोपायलट",
      profile: "प्रोफ़ाइल",
    },
    quickActions: {
      safeHavens: "सुरक्षित स्थान",
      askAi: "AI से पूछें",
      reportHazard: "खतरा दर्ज",
      pinkNetwork: "पिंक नेटवर्क",
    },
    demoNotice:
      "लाइव: OpenStreetMap + OSRM रूटिंग, Gemini AI और Supabase PostGIS। Safe Havens और सैंपल खतरे की सूचनाएं पुणे डेमो डेटा पर आधारित हैं।",
    noSafetyGuarantee:
      "कोई भी मार्ग सुरक्षित होने की गारंटी नहीं है। हमेशा स्थिति जांचें और आपातकाल में 112 पर कॉल करें।",
  },
  mr: {
    city: "पुणे",
    sosLabel: "SOS",
    whereGoing: "तुम्ही कुठे जात आहात?",
    searchPlaceholder: "पुण्यातील ठिकाण शोधा...",
    nav: {
      home: "होम",
      journey: "प्रवास",
      copilot: "कोपायलट",
      profile: "प्रोफाइल",
    },
    quickActions: {
      safeHavens: "सुरक्षित ठिकाणे",
      askAi: "AI ला विचारा",
      reportHazard: "धोका नोंदवा",
      pinkNetwork: "पिंक नेटवर्क",
    },
    demoNotice:
      "लाइव्ह: OpenStreetMap + OSRM रूटिंग, Gemini AI आणि Supabase PostGIS. Safe Havens आणि नमुना धोका नोंदी पुणे डेमो डेटावर आधारित आहेत.",
    noSafetyGuarantee:
      "कोणताही मार्ग सुरक्षित असल्याची हमी नाही. नेहमी परिस्थिती तपासा आणि आणीबाणीत 112 वर संपर्क साधा.",
  },
};
