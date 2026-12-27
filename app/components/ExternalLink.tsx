// shows only the site of a link, such as arxiv.org, because full links are long
export const ExternalLink = ({ link, title }: { link: string; title: string }) => (
  <a href={link} target="_blank" rel="noreferrer" className="link max-w-full wrap-anywhere">{link.replace(/^https?:\/\/(www\.)?/i, "").split(/[/?#]/)[0]} (external)<span className="sr-only">, {title}</span></a>
);

// opens a restaurant on Google Maps
export const MapLink = ({ location, title }: { location: string; title: string }) => (
  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${title}, ${location}`)}`} target="_blank" rel="noreferrer" className="link max-w-full wrap-anywhere">{location} (map)<span className="sr-only">, {title}</span></a>
);
