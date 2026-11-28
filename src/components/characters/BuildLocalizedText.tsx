export function BuildLocalizedText({
  texts,
  lang,
}: {
  texts: Record<string, string>;
  lang: string;
}) {
  // Repli : langue demandée, puis EN, puis FR. L'anglais d'abord, sinon un
  // lecteur DE/ES/JP/KR/TC tombe sur du français.
  const value =
    texts[lang.toUpperCase()] ??
    texts.EN ??
    texts.FR ??
    Object.values(texts)[0] ??
    null;
  return value ? <>{value}</> : null;
}
