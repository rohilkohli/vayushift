declare module "tz-lookup" {
  /** Maps a coordinate to an IANA time zone name, offline. Throws for an invalid coordinate. */
  export default function tzLookup(lat: number, lng: number): string;
}
