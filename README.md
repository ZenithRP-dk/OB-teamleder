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

Vælg **Opret kamp**, og udfyld modstander og dato. Mødetid er valgfri og kan tilføjes eller ændres ved redigering. Den første tilgængelige arrangementstype er **Fodboldkamp · Hjemmebane (hovedindgang)**. Den indeholder blandt andet to pladser til spillerbussen og ansigtsgenkendelse, to runderingsgrupper og en plads til fanobservation ved målet i hver halvleg. Klik på en post med **Opgavebeskrivelse** for at åbne eller lukke beskrivelsen.

Skriv navnene på dem, der er på arbejde, ét navn pr. linje, og vælg **Tilføj navne**. Træk navnene til pladserne på computer, eller vælg dem i felterne; samme person kan have flere poster. Listen gemmes separat for hver kamp og kan indeholde op til 50 forskellige navne. Fjernes en person fra listen, fjernes personen også fra sine poster efter bekræftelse. Vælg **Gem kamp** for at gemme listen og bemandingen.

Tomme pladser vises som «Ikke bemandet». Vælg en kamp i listen for at se eller redigere den. Eksisterende kampe vises som hjemmebanekampe med deres navne bevaret; nye pladser er tomme. Eksisterende kampes bemandede navne tilføjes automatisk til deres navneliste. Ændringer ses af andre, når de genindlæser siden. Hvis en anden redigering er gemt imens, skal siden genindlæses, før du kan gemme igen.

Bemandingsoverblikket viser besatte og ledige pladser samt antal navne på holdet. Tallene opdateres også under redigering, men ændringerne gemmes først, når du vælger **Gem kamp**. Brug genvejene til at gå direkte til en fase; ved hver fase vises dens bemanding.

Under kampen kan du vælge **Skift** ved en plads for at vælge en anden fra navnelisten, gøre pladsen ledig eller bytte med en anden bemandet plads. Valg af en person ændrer kun den valgte plads; vælg en plads under **Byt med en anden plads**, hvis begge personer skal bytte plads. Vælg **Gem ændring** for at opdatere bemandingen med det samme. Tidligere bemanding gemmes ikke som historik. Hvis en anden har gemt ændringer imens, skal siden genindlæses, før du prøver igen.

Kampe bliver i databasen, indtil de fjernes af en administrator via Cloudflare D1; der er ikke en slettefunktion på hjemmesiden. Tjek organisationens regler for offentliggørelse og opbevaring af personoplysninger.

## Kontrol

```powershell
npm test
npm run check
```

Læs mere i Cloudflares dokumentation om [D1](https://developers.cloudflare.com/d1/get-started/).
