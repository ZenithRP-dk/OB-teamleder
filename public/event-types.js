export const defaultEventType = "football_home";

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
        { title: "Ansigtsgenkendelse", subtitle: "Spotter", keys: ["spotter", "spotter2"] },
      ] },
      { title: "Poster under kampen", caption: "UNDER KAMPEN", icon: "◷", posts: [
        { title: "Hovedindgang", subtitle: "1. halvleg", keys: ["entrance1"] },
        { title: "Hovedindgang", subtitle: "2. halvleg", keys: ["entrance2"] },
        { title: "B1", keys: ["b1a", "b1b"] },
        { title: "Albani-tribunen", keys: ["albani1", "albani2"] },
        { title: "Rundering bag Richard Møller", subtitle: "Gruppe 1", keys: ["richard1a", "richard1b"] },
        { title: "Rundering bag Richard Møller", subtitle: "Gruppe 2", keys: ["richard2a", "richard2b"] },
      ] },
    ],
  },
};

export function assignmentKeys(eventType) {
  return eventTypes[eventType].groups.flatMap((group) => group.posts.flatMap((post) => post.keys));
}
