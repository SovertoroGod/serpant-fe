import { translate, type Language } from '@/shared/i18n/i18n';
import type { MessageKey } from '@/shared/i18n/messages/en';
import type { PredictedClass } from './prediction-types';

const CLASS_KEYS: Record<PredictedClass, MessageKey> = {
  banded_krait: 'class.banded_krait',
  burmese_python: 'class.burmese_python',
  cobra: 'class.cobra',
  oriental_rat_snake: 'class.oriental_rat_snake',
  reticulated_python: 'class.reticulated_python',
  russell_viper: 'class.russell_viper',
  unknown: 'class.unknown',
};

export function predictionClassLabel(label: PredictedClass, language: Language = 'en'): string {
  return translate(language, CLASS_KEYS[label]);
}
