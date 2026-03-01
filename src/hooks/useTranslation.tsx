import * as Localization from 'expo-localization';
import { I18N } from '../configs/configs';

// Get the device language (e.g., 'fr', 'en', 'es')
// We take the first 2 characters to handle 'fr-CA' or 'en-US'
const getDeviceLanguage = () => {
  const locales = Localization.getLocales();
  const deviceCode = locales[0]?.languageCode ?? 'en';
  
  // Check if we have translations for this language, otherwise fallback to English
  return Object.keys(I18N).includes(deviceCode) ? deviceCode : 'en';
};

export function useTranslation() {
  const lang = getDeviceLanguage();
  
  // Typescript helper for keys
  type TranslationKey = keyof typeof I18N['en'];

  // The translation function
  const t = (key: TranslationKey | string) => {
    // @ts-ignore
    return I18N[lang][key] || I18N['en'][key] || key;
  };

  return { t, lang };
}