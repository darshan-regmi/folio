function slugifyLabel(name: string, fallback: string, maxLength: number): string {
  const base = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength);

  return base.length > 0 ? base : fallback;
}

export function slugifyShelfName(name: string): string {
  return slugifyLabel(name, 'shelf', 60);
}

export function slugifySubjectName(name: string): string {
  return slugifyLabel(name, 'subject', 80);
}

export function withSlugSuffix(slug: string, attempt: number): string {
  if (attempt === 0) return slug;
  const suffix = `-${attempt + 1}`;
  return `${slug.slice(0, 60 - suffix.length)}${suffix}`;
}
