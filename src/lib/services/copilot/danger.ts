import type { AppLanguage } from "@/types";

const IMMEDIATE_DANGER_PATTERNS: RegExp[] = [
  /\b(following me|stalking|stalker|chasing me|in danger|help me now|unsafe right now|attack|assault|kidnap|harassing me|threatening me|grabbed me|locked inside|trapped)\b/i,
  /\b(sos|emergency|call police|112)\b/i,
  /(पीछा कर|खतरा|मदद करो|बचाओ|असुरक्षित)/,
  /(पाठलाग|धोका|मदत करा|वाचवा|असुरक्षित)/,
];

export function detectImmediateDanger(message: string): boolean {
  const trimmed = message.trim();
  if (!trimmed) return false;
  return IMMEDIATE_DANGER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export const IMMEDIATE_DANGER_GUIDANCE: Record<AppLanguage, string> = {
  en: "If you are in immediate danger, dial 112 (India Emergency) or 1091 (Women Helpline) directly on your phone. Move toward a staffed, well-lit public place if safe to do so, and use the SOS / Emergency screen for manual SMS or WhatsApp check-in.",
  hi: "यदि आप तत्काल खतरे में हैं, तो तुरंत अपने फ़ोन से 112 (आपातकालीन सेवा) या 1091 (महिला हेल्पलाइन) डायल करें। यदि संभव हो तो रोशनी वाले और भीड़-भाड़ वाले सुरक्षित स्थान पर जाएं, और मैनुअल SMS/WhatsApp के लिए SOS स्क्रीन का उपयोग करें।",
  mr: "जर तुम्ही तात्काळ धोक्यात असाल, तर लगेच तुमच्या फोनवरून 112 (आणीबाणी) किंवा 1091 (महिला हेल्पलाइन) डायल करा. शक्य असल्यास प्रकाशाच्या व गर्दीच्या सार्वजनिक ठिकाणी जा आणि मॅन्युअल SMS/WhatsApp साठी SOS स्क्रीन वापरा.",
};
