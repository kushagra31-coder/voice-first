import { BLOOD_GROUPS, COMPONENTS, type BloodGroup, type Component, type Language } from "@app/shared";
import type { PromptKey } from "../types";

type CopyParams = Record<string, string | number>;
type CopyFn = (p: CopyParams) => string;

function str(p: CopyParams, key: string): string {
  const val = p[key];
  return val !== undefined ? String(val) : "";
}

function num(p: CopyParams, key: string): number {
  const val = Number(p[key]);
  return Number.isFinite(val) ? val : 0;
}

function isBloodGroup(v: unknown): v is BloodGroup {
  return typeof v === "string" && (BLOOD_GROUPS as readonly string[]).includes(v);
}

function isComponent(v: unknown): v is Component {
  return typeof v === "string" && (COMPONENTS as readonly string[]).includes(v);
}

function bg(p: CopyParams, lang: Language): string {
  const val = p.bloodGroup;
  return isBloodGroup(val) ? speakBloodGroup(val, lang) : "";
}

function comp(p: CopyParams, lang: Language): string {
  const val = p.component;
  return isComponent(val) ? speakComponent(val, lang) : "";
}

export function spellDigits(s: string): string {
  const trimmed = s.trim();
  const withoutPrefix = trimmed.startsWith("+91") ? trimmed.slice(3) : trimmed;
  const digits = withoutPrefix.replace(/\D/g, "");
  return digits.split("").join(" ");
}

const BLOOD_GROUP_LETTERS: Record<Language, Record<"A" | "B" | "AB" | "O", string>> = {
  hi: { A: "ए", B: "बी", AB: "एबी", O: "ओ" },
  mr: { A: "ए", B: "बी", AB: "एबी", O: "ओ" },
  gu: { A: "એ", B: "બી", AB: "એબી", O: "ઓ" },
  en: { A: "A", B: "B", AB: "AB", O: "O" },
};

export function speakBloodGroup(bloodGroup: BloodGroup, lang: Language): string {
  const sign = bloodGroup.endsWith("+") ? "+" : "-";
  const letter = bloodGroup.slice(0, -1) as "A" | "B" | "AB" | "O";
  const l = BLOOD_GROUP_LETTERS[lang][letter];

  switch (lang) {
    case "hi":
      return sign === "+" ? `${l}-पॉज़िटिव (${l}-प्लस)` : `${l}-नेगेटिव (${l}-माइनस)`;
    case "mr":
      return sign === "+" ? `${l}-पॉझिटिव (${l}-प्लस)` : `${l}-निगेटिव (${l}-माइनस)`;
    case "gu":
      return sign === "+" ? `${l}-પોઝિટિવ (${l}-પ્લસ)` : `${l}-નેગેટિવ (${l}-માઇનસ)`;
    case "en":
      return sign === "+" ? `${l} positive (${l} plus)` : `${l} negative (${l} minus)`;
  }
}

const COMPONENT_COPY: Record<Component, Record<Language, string>> = {
  whole_blood: {
    hi: "होल ब्लड",
    mr: "होल ब्लड",
    gu: "હોલ બ્લડ",
    en: "whole blood",
  },
  platelets: {
    hi: "प्लेटलेट्स",
    mr: "प्लेटलेट्स",
    gu: "પ્લેટલેટ્સ",
    en: "platelets",
  },
  plasma: {
    hi: "प्लाज़्मा",
    mr: "प्लाझ्मा",
    gu: "પ્લાઝમા",
    en: "plasma",
  },
};

export function speakComponent(c: Component, lang: Language): string {
  return COMPONENT_COPY[c][lang];
}

const COPY: Record<PromptKey, Record<Language, CopyFn>> = {
  welcome: {
    hi: (p) => `${str(p, "hospital")}. माइक दबाइए और ब्लड ग्रुप और यूनिट बताइए।`,
    mr: (p) => `${str(p, "hospital")}. माइक दाबा आणि ब्लड ग्रुप आणि युनिट सांगा.`,
    gu: (p) => `${str(p, "hospital")}. માઇક દબાવો અને બ્લડ ગ્રુપ અને યુનિટ જણાવો.`,
    en: (p) => `${str(p, "hospital")}. Tap the mic and say the blood group and units.`,
  },
  askHospital: {
    hi: () => "आप किस अस्पताल में हैं? अस्पताल का नाम बोलिए।",
    mr: () => "तुम्ही कोणत्या हॉस्पिटलमध्ये आहात? हॉस्पिटलचे नाव सांगा.",
    gu: () => "તમે કઈ હોસ્પિટલમાં છો? હોસ્પિટલનું નામ જણાવો.",
    en: () => "Which hospital are you in? Please say the hospital name.",
  },
  hospitalNotFound: {
    hi: () => "वह अस्पताल नहीं मिला। कृपया अस्पताल का नाम फिर से बोलिए।",
    mr: () => "ते हॉस्पिटल सापडले नाही. कृपया हॉस्पिटलचे नाव पुन्हा सांगा.",
    gu: () => "તે હોસ્પિટલ મળી નહીં. કૃપા કરીને હોસ્પિટલનું નામ ફરીથી જણાવો.",
    en: () => "I couldn't find that hospital. Please say the name again.",
  },
  noise: {
    hi: () => "यहाँ शोर ज़्यादा है। फ़ोन को मुँह के पास लाकर सिर्फ़ ब्लड ग्रुप और यूनिट बोलिए।",
    mr: () => "येथे गोंगाट जास्त आहे. फोन तोंडाजवळ आणून फक्त ब्लड ग्रुप आणि युनिट बोला.",
    gu: () => "અહીં અવાજ વધારે છે. ફોન મોઢાની નજીક લાવીને ફક્ત બ્લડ ગ્રુપ અને યુનિટ બોલો.",
    en: () => "It's too noisy here. Bring the phone close and say just the blood group and units.",
  },
  // "Heard you, but didn't understand" — re-asks the same question (never blames noise).
  notUnderstood: {
    hi: (p) => `माफ़ कीजिए, समझ नहीं आया। ${reask(p, "hi", "ब्लड ग्रुप और यूनिट दोबारा बोलिए।")}`,
    mr: (p) => `माफ करा, समजले नाही. ${reask(p, "mr", "ब्लड ग्रुप आणि युनिट पुन्हा सांगा.")}`,
    gu: (p) => `માફ કરશો, સમજાયું નહીં. ${reask(p, "gu", "બ્લડ ગ્રુપ અને યુનિટ ફરીથી બોલો.")}`,
    en: (p) => `Sorry, I didn't catch that. ${reask(p, "en", "Please say the blood group and units again.")}`,
  },
  micDenied: {
    hi: () => "माइक की अनुमति बंद है। कृपया नीचे दिए गए बटन इस्तेमाल कीजिए।",
    mr: () => "माइकची परवानगी बंद आहे. कृपया खालील बटणे वापरा.",
    gu: () => "માઇકની પરવાનગી બંધ છે. કૃપા કરીને નીચેના બટનોનો ઉપયોગ કરો.",
    en: () => "Mic permission is off. Please use the buttons below.",
  },
  ask_bloodGroup: {
    hi: () => "कौन सा ब्लड ग्रुप चाहिए — पॉज़िटिव या नेगेटिव?",
    mr: () => "कोणता ब्लड ग्रुप हवा आहे — पॉझिटिव की निगेटिव?",
    gu: () => "કયું બ્લડ ગ્રુપ જોઈએ છે — પોઝિટિવ કે નેગેટિવ?",
    en: () => "Which blood group do you need — positive or negative?",
  },
  ask_units: {
    hi: () => "कितने यूनिट चाहिए?",
    mr: () => "किती युनिट हवे आहेत?",
    gu: () => "કેટલા યુનિટ જોઈએ છે?",
    en: () => "How many units do you need?",
  },
  ask_component: {
    hi: () => "होल ब्लड, प्लेटलेट्स या प्लाज़्मा — क्या चाहिए?",
    mr: () => "होल ब्लड, प्लेटलेट्स की प्लाझ्मा — काय हवे आहे?",
    gu: () => "હોલ બ્લડ, પ્લેટલેટ્સ કે પ્લાઝમા — શું જોઈએ છે?",
    en: () => "Do you need whole blood, platelets, or plasma?",
  },
  ask_slipId: {
    hi: () => "ब्लड बैंक की स्लिप नंबर क्या है?",
    mr: () => "ब्लड बँकेचा स्लिप नंबर काय आहे?",
    gu: () => "બ્લડ બેંકનો સ્લિપ નંબર શું છે?",
    en: () => "What is the blood bank slip number?",
  },
  confirm: {
    hi: (p) =>
      `कन्फ़र्म कीजिए: ${str(p, "hospital")} के लिए ${num(p, "units")} यूनिट ${bg(p, "hi")}, ${comp(p, "hi")}, स्लिप नंबर ${spellDigits(str(p, "slipId"))}। सही है तो 'हाँ' बोलिए, बदलना है तो 'नहीं'।`,
    mr: (p) =>
      `कन्फर्म करा: ${str(p, "hospital")} साठी ${num(p, "units")} युनिट ${bg(p, "mr")}, ${comp(p, "mr")}, स्लिप नंबर ${spellDigits(str(p, "slipId"))}. बरोबर असेल तर 'होय' बोला, बदलायचे असेल तर 'नाही'.`,
    gu: (p) =>
      `કન્ફર્મ કરો: ${str(p, "hospital")} માટે ${num(p, "units")} યુનિટ ${bg(p, "gu")}, ${comp(p, "gu")}, સ્લિપ નંબર ${spellDigits(str(p, "slipId"))}. સાચું હોય તો 'હા' બોલો, બદલવું હોય તો 'ના'.`,
    en: (p) => {
      const u = num(p, "units");
      return `Please confirm: ${u} ${u === 1 ? "unit" : "units"} of ${bg(p, "en")}, ${comp(p, "en")}, for ${str(p, "hospital")}, slip number ${spellDigits(str(p, "slipId"))}. Say 'yes' if correct, or 'no' to change.`;
    },
  },
  sayYesNo: {
    hi: () => "कृपया 'हाँ' या 'नहीं' बोलिए।",
    mr: () => "कृपया 'होय' किंवा 'नाही' बोला.",
    gu: () => "કૃપા કરીને 'હા' અથવા 'ના' બોલો.",
    en: () => "Please say 'yes' or 'no'.",
  },
  whatToChange: {
    hi: () => "क्या बदलना है — ब्लड ग्रुप, यूनिट, कंपोनेंट या स्लिप नंबर?",
    mr: () => "काय बदलायचे आहे — ब्लड ग्रुप, युनिट, कंपोनेंट की स्लिप नंबर?",
    gu: () => "શું બદલવું છે — બ્લડ ગ્રુપ, યુનિટ, કમ્પોનેન્ટ કે સ્લિપ નંબર?",
    en: () => "What would you like to change — blood group, units, component, or slip number?",
  },
  alerting: {
    hi: (p) => {
      const n = num(p, "alerted");
      return n === 0
        ? "आस-पास कोई डोनर नहीं मिला, इसलिए ब्लड बैंक की बैकअप लिस्ट से संपर्क किया जा रहा है। डोनर आपको कॉल कर सकें, इसके लिए अपना मोबाइल नंबर बताइए।"
        : `आस-पास के ${n} डोनर को अलर्ट भेज दिया गया है। डोनर आपको कॉल कर सकें, इसके लिए अपना मोबाइल नंबर बताइए।`;
    },
    mr: (p) => {
      const n = num(p, "alerted");
      return n === 0
        ? "जवळपास कोणीही डोनर सापडला नाही, त्यामुळे ब्लड बँकेच्या बॅकअप यादीचा वापर केला जात आहे. डोनर तुम्हाला कॉल करू शकतील यासाठी तुमचा मोबाईल नंबर सांगा."
        : `जवळच्या ${n} डोनरना अलर्ट पाठवला आहे. डोनर तुम्हाला कॉल करू शकतील यासाठी तुमचा मोबाईल नंबर सांगा.`;
    },
    gu: (p) => {
      const n = num(p, "alerted");
      return n === 0
        ? "નજીકમાં કોઈ ડોનર મળ્યો નથી, તેથી બ્લડ બેંકની બેકઅપ યાદીનો ઉપયોગ થઈ રહ્યો છે. ડોનર તમને કોલ કરી શકે તે માટે તમારો મોબાઇલ નંબર જણાવો."
        : `નજીકના ${n} ડોનરને એલર્ટ મોકલી દેવામાં આવ્યું છે. ડોનર તમને કોલ કરી શકે તે માટે તમારો મોબાઇલ નંબર જણાવો.`;
    },
    en: (p) => {
      const n = num(p, "alerted");
      return n === 0
        ? "No donors were found nearby, so the blood bank's backup list is being used. So donors can call you, please say your mobile number."
        : `${n} nearby ${n === 1 ? "donor has" : "donors have"} been alerted. So donors can call you, please say your mobile number.`;
    },
  },
  dispatchFailed: {
    hi: () => "रिक्वेस्ट नहीं भेजी जा सकी। कृपया फिर से कोशिश कीजिए।",
    mr: () => "रिक्वेस्ट पाठवता आली नाही. कृपया पुन्हा प्रयत्न करा.",
    gu: () => "રિક્વેસ્ટ મોકલી શકાઈ નહીં. કૃપા કરીને ફરીથી પ્રયાસ કરો.",
    en: () => "Couldn't send the request. Please try again.",
  },
  askPhone: {
    hi: () => "अपना 10 अंकों का मोबाइल नंबर बोलिए, या छोड़ने के लिए 'नहीं' बोलिए।",
    mr: () => "तुमचा 10 अंकी मोबाईल नंबर सांगा, किंवा वगळण्यासाठी 'नाही' बोला.",
    gu: () => "તમારો 10 અંકનો મોબાઇલ નંબર બોલો, અથવા છોડવા માટે 'ના' બોલો.",
    en: () => "Please say your 10-digit mobile number, or say 'no' to skip.",
  },
  confirmPhone: {
    hi: (p) => `आपका नंबर है ${spellDigits(str(p, "phone"))}। क्या यह सही है?`,
    mr: (p) => `तुमचा नंबर आहे ${spellDigits(str(p, "phone"))}. हा बरोबर आहे का?`,
    gu: (p) => `તમારો નંબર છે ${spellDigits(str(p, "phone"))}. શું આ સાચો છે?`,
    en: (p) => `Your number is ${spellDigits(str(p, "phone"))}. Is that correct?`,
  },
  phoneSaved: {
    hi: () => "आपका नंबर डोनर के साथ शेयर कर दिया गया है।",
    mr: () => "तुमचा नंबर डोनरसोबत शेअर केला आहे.",
    gu: () => "તમારો નંબર ડોનર સાથે શેર કરી દેવામાં આવ્યો છે.",
    en: () => "Your number has been shared with the donors.",
  },
  phoneSkipped: {
    hi: () => "ठीक है, डोनर ब्लड बैंक में कॉल करेंगे।",
    mr: () => "ठीक आहे, डोनर ब्लड बँकेत कॉल करतील.",
    gu: () => "ઠીક છે, ડોનર બ્લડ બેંકમાં કોલ કરશે.",
    en: () => "Okay, donors will call the blood bank.",
  },
  donorAccepted: {
    hi: (p) => `एक डोनर कन्फ़र्म हो गए हैं — ${str(p, "name")}, ${num(p, "eta")} मिनट में पहुँच रहे हैं।`,
    mr: (p) => `एक डोनर कन्फर्म झाले आहेत — ${str(p, "name")}, ${num(p, "eta")} मिनिटांत पोहोचत आहेत.`,
    gu: (p) => `એક ડોનર કન્ફર્મ થઈ ગયા છે — ${str(p, "name")}, ${num(p, "eta")} મિનિટમાં પહોંચી રહ્યા છે.`,
    en: (p) => {
      const eta = num(p, "eta");
      return `A donor has confirmed — ${str(p, "name")}, arriving in ${eta} ${eta === 1 ? "minute" : "minutes"}.`;
    },
  },
  closed: {
    hi: () => "सभी डोनर कन्फ़र्म हो गए हैं। अलर्ट बंद कर दिया गया है।",
    mr: () => "सर्व डोनर कन्फर्म झाले आहेत. अलर्ट बंद केला आहे.",
    gu: () => "બધા ડોનર કન્ફર્મ થઈ ગયા છે. એલર્ટ બંધ કરી દેવામાં આવ્યું છે.",
    en: () => "All donors have confirmed. The alert has been closed.",
  },
};

/** Re-ask the field we were asking for (params.field), or a generic line. */
function reask(p: CopyParams, lang: Language, generic: string): string {
  const f = typeof p.field === "string" ? p.field : "";
  const key = (`ask_${f}`) as PromptKey;
  return f && key in COPY ? COPY[key][lang](p) : generic;
}

export function getCopy(key: PromptKey, lang: Language, params: CopyParams = {}): string {
  return COPY[key][lang](params);
}
