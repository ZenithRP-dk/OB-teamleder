export const defaultEventType = "football_home";

const entranceDescription = "Du står alene i hovedindgangen i den valgte halvleg. Visitér nytilkomne, kontrollér, at de har en gyldig billet, og scan billetten. Når den håndholdte scanner bliver hentet, er det muligt at bruge en af møllerne. Mellem 80. og 90. minut skal indgangene åbnes: Tryk på den store røde knap på væggen til venstre, så møllerne falder sammen. Åbn derefter alle lågerne og den store port til højre.";
const patrolDescription = "Rundér synligt på hele pladsen bag Richard Møller-tribunen. Tjek ID, hvis du ser personer, der ser ud til at være under 18 år, drikke øl. Ifølge vores alkoholbevilling skal man være 18 år eller derover for at drikke øl.";
const fanObservationDescription = "Stå ved siden af målet og kig op mod fansene for at observere.";

export const eventTypes = {
  football_home: {
    label: "Fodboldkamp · Hjemmebane (hovedindgang)",
    groups: [
      { title: "Spillerbussen", caption: "ANKOMST", icon: "↗", posts: [
        {
          title: "Spillerbussen",
          keys: ["bus", "bus2"],
          description: "Efter briefing og opsætning af hegn går I til spillerbussen. Bliv, til alle spillere og hele staben har forladt bussen, og returnér derefter til hovedindgangen. I 85. minut går I tilbage og bliver, til spillerbussen er kørt.",
        },
      ] },
      { title: "Indgangsfasen", caption: "FØR KAMPEN", icon: "◫", posts: [
        { title: "Visitation post 1", keys: ["visitation1a", "visitation1b"] },
        { title: "Visitation post 2", keys: ["visitation2a", "visitation2b"] },
        { title: "Visitation post 3", keys: ["visitation3a", "visitation3b"] },
        { title: "Ansigtsgenkendelse", subtitle: "Spotter", keys: ["spotter", "spotter2"], description: "Du bliver kaldt, hvis der er et match i ansigtsgenkendelsen. Der bliver meldt visitationspost 1, 2 eller 3. Det er dit ansvar at få fat i den konkrete person, som videooperatøren udpeger. Teamlederen kommer og assisterer hurtigst muligt." },
      ] },
      { title: "Poster under kampen", caption: "UNDER KAMPEN", icon: "◷", posts: [
        { title: "Hovedindgang", subtitle: "1. halvleg", keys: ["entrance1"], description: entranceDescription },
        { title: "Hovedindgang", subtitle: "2. halvleg", keys: ["entrance2"], description: entranceDescription },
        { title: "B1", keys: ["b1a", "b1b"], description: "Stå på Richard Møller-tribunen ud for B1-indgangen. Vær synlige, skab tryghed, og svar på spørgsmål og dilemmaer. Forlad ikke posten, medmindre I får anden besked." },
        { title: "Albani-tribunen", keys: ["albani1", "albani2"] },
        { title: "Rundering bag Richard Møller", subtitle: "Gruppe 1", keys: ["richard1a", "richard1b"], description: patrolDescription },
        { title: "Rundering bag Richard Møller", subtitle: "Gruppe 2", keys: ["richard2a", "richard2b"], description: patrolDescription },
        { title: "Fanobservation ved målet", subtitle: "1. halvleg", keys: ["fan1"], description: fanObservationDescription },
        { title: "Fanobservation ved målet", subtitle: "2. halvleg", keys: ["fan2"], description: fanObservationDescription },
      ] },
    ],
  },
};

export function assignmentKeys(eventType) {
  return eventTypes[eventType].groups.flatMap((group) => group.posts.flatMap((post) => post.keys));
}
