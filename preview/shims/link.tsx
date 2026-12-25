import { go } from "./navigation";
export default function Link({ href, prefetch, scroll, ...rest }: any) {
  return <a {...rest} href="#" onClick={(e) => { rest.onClick?.(e); e.preventDefault(); go(href, scroll !== false); }} />;
}
