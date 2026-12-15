/** Searching for any place in the world. */
export const places = {
  searchPlace: "Search place",
  searchTitle: "Choose a place",
  searchHint: "Any city, town or neighbourhood in the world, or coordinates such as 19.07, 72.88.",
  searchLabel: "Place or coordinates",
  searchPlaceholder: "e.g. Pune, Lagos, London",
  searchButton: "Search",
  searching: "Searching…",
  searchClose: "Close",
  searchTooShort: "Type at least 2 characters.",
  searchFound: (n: number) => `${n} ${n === 1 ? "place" : "places"} found. Choose one.`,
  searchNone: "No place found. Try a larger city, or enter coordinates like 19.07, 72.88.",
  searchUnavailable: "Place search is unavailable right now. You can still type coordinates like 19.07, 72.88.",
  searchResults: "Matching places",
};
