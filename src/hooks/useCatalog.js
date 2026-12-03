import { useLiveShared } from '../lib/useLive';

export function useCatalog() {
  const { data, loading } = useLiveShared('makes', { order: 'name' });
  const makes = Array.isArray(data) ? data : [];
  const modelsFor = (makeName) => {
    const row = makes.find((m) => m.name === makeName);
    return Array.isArray(row?.models) ? row.models : [];
  };
  return { makes, modelsFor, loading };
}
