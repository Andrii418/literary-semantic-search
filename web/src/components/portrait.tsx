import { initialsOf, portraitOf } from "../portraits";
import { Quill } from "./icons";

export function Portrait({ authors }: { authors: string }) {
  const picture = portraitOf(authors);
  if (picture) {
    return <img className="portrait" src={picture} width="72" height="90" alt="" loading="lazy" decoding="async" />;
  }
  return (
    <span className="portrait portrait-letters" aria-hidden="true">
      {initialsOf(authors) || <Quill />}
    </span>
  );
}
