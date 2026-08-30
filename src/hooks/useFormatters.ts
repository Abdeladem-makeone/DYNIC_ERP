import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';

/**
 * Retourne des fonctions de formatage (montant, date)
 * basées sur la devise et la locale de la société.
 */
export function useFormatters() {
  const { data: company } = useQuery({
    queryKey: ['company'],
    queryFn: () => apiGet('/api/company'),
    staleTime: 5 * 60_000,
  });

  const locale  = (company?.formatMontant as string)  ?? 'fr-MA';
  const devise  = (company?.devise as string)          ?? 'MAD';
  const fuseau  = (company?.fuseau as string)          ?? 'Africa/Casablanca';

  const formatMontant = (value: number | null | undefined, opts?: Intl.NumberFormatOptions) => {
    if (value == null) return '—';
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: devise,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      ...opts,
    }).format(value);
  };

  const formatDate = (value: string | Date | null | undefined, opts?: Intl.DateTimeFormatOptions) => {
    if (!value) return '—';
    try {
      return new Intl.DateTimeFormat(locale, {
        timeZone: fuseau,
        day:   '2-digit',
        month: '2-digit',
        year:  'numeric',
        ...opts,
      }).format(new Date(value));
    } catch {
      return String(value);
    }
  };

  const formatDatetime = (value: string | Date | null | undefined) =>
    formatDate(value, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return { formatMontant, formatDate, formatDatetime, devise, locale };
}
