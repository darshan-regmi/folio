export function slugifyShelfName(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  return base.length > 0 ? base : 'shelf';
}

export function withSlugSuffix(slug: string, attempt: number): string {
  if (attempt === 0) return slug;
  const suffix = `-${attempt + 1}`;
  return `${slug.slice(0, 60 - suffix.length)}${suffix}`;
}
