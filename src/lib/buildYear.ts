export function buildYearText(buildYear: number | null, descriptionYear: number | null, listedYear: number | null): string {
  if (!buildYear) return ''
  const year = `${buildYear} г.`
  if (descriptionYear === null || listedYear === null || descriptionYear === Number(listedYear)) return year
  return buildYear === descriptionYear ? `${year} (в поле ${listedYear})` : `${year} (в описании ${descriptionYear})`
}
