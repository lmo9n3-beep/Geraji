import { useLiveShared } from '../lib/useLive';
import { useLang } from './lang';

// Fallback list, used only while the collection is empty or still loading.
// The catalogue in the database is what admins edit and providers pick from.
export const FALLBACK_CATS = [
  { key: 'engine', nameAr: 'المحرك', nameFr: 'Moteur', groups: ['mechanics'] },
  { key: 'transmission', nameAr: 'ناقل الحركة', nameFr: 'Boîte de vitesses', groups: ['mechanics'] },
  { key: 'electrical', nameAr: 'الكهرباء', nameFr: 'Électricité', groups: ['mechanics', 'garages'] },
  { key: 'diagnostics', nameAr: 'التشخيص الإلكتروني', nameFr: 'Diagnostic électronique', groups: ['mechanics', 'garages'] },
  { key: 'ecu', nameAr: 'برمجة الكمبيوتر (ECU)', nameFr: 'Programmation ECU', groups: ['mechanics'] },
  { key: 'ac', nameAr: 'التكييف', nameFr: 'Climatisation', groups: ['mechanics', 'garages'] },
  { key: 'bodywork', nameAr: 'الهيكل والصباغة', nameFr: 'Carrosserie & peinture', groups: ['mechanics'] },
  { key: 'suspension', nameAr: 'التعليق', nameFr: 'Suspension', groups: ['mechanics'] },
  { key: 'brakes', nameAr: 'الفرامل', nameFr: 'Freins', groups: ['mechanics'] },
  { key: 'tires', nameAr: 'الإطارات', nameFr: 'Pneus', groups: ['mechanics', 'garages', 'specialized'] },
  { key: 'batteries', nameAr: 'البطاريات', nameFr: 'Batteries', groups: ['mechanics', 'specialized'] },
  { key: 'fourbyfour', nameAr: 'سيارات الدفع الرباعي 4×4', nameFr: '4×4', groups: ['mechanics'] },
  { key: 'general_maintenance', nameAr: 'الصيانة العامة', nameFr: 'Entretien général', groups: ['mechanics'] },
  { key: 'periodic_maintenance', nameAr: 'الصيانة الدورية', nameFr: 'Entretien périodique', groups: ['garages'] },
  { key: 'oil_change', nameAr: 'تغيير الزيت', nameFr: 'Vidange', groups: ['garages', 'specialized'] },
  { key: 'mechanical', nameAr: 'الميكانيك', nameFr: 'Mécanique', groups: ['garages'] },
  { key: 'inspections', nameAr: 'الفحص الفني', nameFr: 'Contrôle technique', groups: ['garages', 'specialized'] },
  { key: 'pre_purchase', nameAr: 'فحص ما قبل الشراء', nameFr: 'Inspection avant achat', groups: ['specialized'] },
  { key: 'oils_lubricants', nameAr: 'الزيوت والشحوم', nameFr: 'Huiles & lubrifiants', groups: ['specialized'] },
  { key: 'car_wash', nameAr: 'غسيل السيارات', nameFr: 'Lavage auto', groups: ['specialized'] },
  { key: 'car_keys', nameAr: 'المفاتيح والبرمجة', nameFr: 'Clés & programmation', groups: ['specialized'] },
  { key: 'other', nameAr: 'أخرى', nameFr: 'Autre', groups: ['specialized'] },
];

export function catName(cat, lang) {
  if (!cat) return '';
  const ar = cat.nameAr || cat.name || '';
  const fr = cat.nameFr || cat.name || '';
  if (lang === 'ar') return ar || fr;
  return fr || ar;
}

export function useServiceCats() {
  const { data, loading } = useLiveShared('service_categories', { order: 'order' });
  const rows = Array.isArray(data) ? data : [];
  const cats = rows.length ? rows : FALLBACK_CATS;

  const forGroup = (group) =>
    cats.filter((c) => Array.isArray(c.groups) && c.groups.includes(group));

  const byKey = (key) => cats.find((c) => c.key === key) || null;

  return { cats, forGroup, byKey, loading, seeded: rows.length > 0 };
}

// Live read for pages that only need the helper functions.
export function useCatLookup() {
  const { lang } = useLang();
  const { byKey, cats, forGroup, loading } = useServiceCats();
  const name = (key) => catName(byKey(key), lang);
  return { name, cats, forGroup, loading, byKey };
}
