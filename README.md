# Kampoverblik

En fælles kampplan til Cloudflare Workers og D1. Alle besøgende kan se, oprette og ændre kampe uden login. Ændringer gemmes i D1 og er tilgængelige på tværs af enheder. Ved samtidige redigeringer afvises den sidste, hvis kampens version er forældet.

**Siden er offentlig:** Alle med adressen kan se og ændre navnene. Gem kun oplysninger, der må være offentligt tilgængelige.

## Opsætning

Du skal bruge en Cloudflare-konto og Node.js.

1. Åbn en terminal i projektmappen, og kør:

   ```powershell
   npm install
   npx wrangler login
   npx wrangler d1 create kampoverblik
   ```

2. Indsæt databasens `database_id` fra kommandoens output i `wrangler.jsonc`. Kør derefter:

   ```powershell
   npx wrangler d1 execute kampoverblik --remote --file=.\schema.sql
   ```

3. Udgiv:

   ```powershell
   npm run deploy
   ```

   Workerens navn i `wrangler.jsonc` skal passe til den Worker, du vil udgive til. Hvis en Cloudflare Access-applikation beskytter adressen, skal den fjernes, før siden kan åbnes uden login. Dækningen skal også fjernes for eventuelle andre adresser, som skal være offentlige.

## Brug

Vælg **Opret kamp**, udfyld modstander, dato og relevante navne, og vælg **Gem kamp**. Tomme pladser vises som «Ikke bemandet». Vælg en kamp i listen for at se eller redigere den. Ændringer ses af andre, når de genindlæser siden. Hvis en anden redigering er gemt imens, skal siden genindlæses, før du kan gemme igen.

Kampe bliver i databasen, indtil de fjernes af en administrator via Cloudflare D1; der er ikke en slettefunktion på hjemmesiden. Tjek organisationens regler for offentliggørelse og opbevaring af personoplysninger.

## Kontrol

```powershell
npm test
npm run check
```

Læs mere i Cloudflares dokumentation om [D1](https://developers.cloudflare.com/d1/get-started/).
