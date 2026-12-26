// shows only the site of a link, such as arxiv.org, because full links are long
export const ExternalLink = ({ link, title }: { link: string; title: string }) => (
  <a href={link} target="_blank" rel="noreferrer" className="link max-w-full wrap-anywhere">{link.replace(/^https?:\/\/(www\.)?/i, "").split(/[/?#]/)[0]} (external)<span className="sr-only">, {title}</span></a>
);
