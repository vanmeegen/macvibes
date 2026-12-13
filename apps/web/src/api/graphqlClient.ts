interface GraphQLResponse<T> {
  data?: T;
  errors?: ReadonlyArray<{ message: string }>;
}

/**
 * Kleiner typisierter GraphQL-Client. Sendet immer Cookies mit
 * (Session-Auth via httpOnly-Cookie) und wirft bei GraphQL-Fehlern
 * einen Error mit der ersten (deutschsprachigen) Fehlermeldung.
 */
export async function gqlRequest<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch('/graphql', {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`GraphQL-Anfrage fehlgeschlagen: ${response.status} ${response.statusText}`);
  }

  const body = (await response.json()) as GraphQLResponse<T>;
  if (body.errors && body.errors.length > 0) {
    const first = body.errors[0];
    throw new Error(first?.message ?? 'Unbekannter GraphQL-Fehler');
  }
  if (body.data === undefined) {
    throw new Error('GraphQL-Antwort enthielt keine Daten');
  }
  return body.data;
}

/**
 * GraphQL-Mutation mit EINER Datei (GraphQL-Multipart-Spezifikation): die
 * Datei füllt die Variable `file`. Fehler kommen wie bei `gqlRequest` als
 * Error mit der (deutschsprachigen) Meldung des Servers — bei einer
 * abgelehnten Datei ist das der Ablehnungsgrund.
 */
export async function gqlUpload<T>(
  query: string,
  variables: Record<string, unknown>,
  file: File,
): Promise<T> {
  const form = new FormData();
  form.set('operations', JSON.stringify({ query, variables: { ...variables, file: null } }));
  form.set('map', JSON.stringify({ 0: ['variables.file'] }));
  form.set('0', file);
  // Kein content-type-Header: der Browser setzt ihn samt Trenner selbst.
  const response = await fetch('/graphql', { method: 'POST', credentials: 'include', body: form });

  // Keine JSON-Antwort (z. B. von einem Proxy davor) → null; unten als HTTP-Fehler gemeldet.
  const body = await response
    .json()
    .then((parsed) => parsed as GraphQLResponse<T>)
    .catch(() => null);
  const first = body?.errors?.[0];
  if (first) throw new Error(first.message);
  if (!response.ok) {
    throw new Error(`Hochladen fehlgeschlagen: ${response.status} ${response.statusText}`);
  }
  if (body?.data === undefined) throw new Error('GraphQL-Antwort enthielt keine Daten');
  return body.data;
}
